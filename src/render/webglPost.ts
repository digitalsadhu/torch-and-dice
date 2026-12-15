/**
 * WebGL2 (GLSL ES 3.00) Pixel-Art Post-Process Shader Pass.
 * Inspired by procedural FBM mist, heat shimmer, bloom, Bayer 4x4 ordered dithering,
 * and phosphor CRT techniques from GLSL ES 3.00 studies—pixel-snapped to harmonize
 * with 16x16 @ 3x retro pixel art.
 */

export interface PostProcessUniforms {
  timeSec: number;
  cameraX: number;
  cameraY: number;
  /** 0 = town, 1 = dungeon, 2 = region map */
  mode: 0 | 1 | 2;
  /** 0 = crypt, 1 = cavern, 2 = ruins */
  biomeIndex: number;
  worldSeed: number;
  crtEnabled: boolean;
  shaderFxEnabled: boolean;
  /** Up to 8 heat-shimmer sources in UV space: [u, v, radiusUv, strength] */
  heatSources: Float32Array;
  heatSourceCount: number;
}

const VERT_SRC = `#version 300 es
precision highp float;
out vec2 vUv;

void main() {
  // Full-screen triangle via gl_VertexID (no vertex buffer needed)
  vec2 pos = vec2(
    float((gl_VertexID & 1) << 2) - 1.0,
    float((gl_VertexID & 2) << 1) - 1.0
  );
  vUv = pos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

uniform sampler2D uScene;
uniform vec2 uResolution;
uniform vec2 uCamera;
uniform float uTime;
uniform int uMode; // 0 = town, 1 = dungeon, 2 = region map
uniform int uBiome;
uniform float uSeed;
uniform float uCrt;
uniform float uFxEnabled;
uniform int uHeatCount;
uniform vec4 uHeatSources[8]; // xy = uv, z = radiusUv, w = strength

in vec2 vUv;
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 3; i++) {
    v += amp * vnoise(p);
    p = p * 2.03 + vec2(17.1, 31.7);
    amp *= 0.5;
  }
  return v;
}

// Ridged multifractal FBM inspired by GLSL terrain studies (crisp mountain ridges & valleys)
float ridgedFbm(vec2 p) {
  float v = 0.0;
  float amp = 0.55;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(vnoise(p) * 2.0 - 1.0);
    v += amp * (n * n);
    p = p * 2.08 + vec2(11.3, 27.9);
    amp *= 0.5;
  }
  return v;
}

vec3 renderCartographicTerrain(vec2 uv) {
  // Snap to crisp 3px virtual art pixels
  vec2 px = floor(uv * uResolution / 3.0);
  vec2 qUv = (px * 3.0) / uResolution;
  vec2 p = qUv * vec2(4.4, 3.2) + vec2(uSeed * 0.017, uSeed * 0.011);

  // Slope rises gently from western coastal lowlands toward eastern alpine peaks
  float eastSlope = smoothstep(0.08, 0.92, qUv.x) * 0.52;
  float northRidge = smoothstep(0.55, 0.05, qUv.y) * 0.22;
  float elev = ridgedFbm(p) * 0.62 + eastSlope + northRidge - 0.14;

  // Quantize into 7 rich 8-bit cartographic elevation bands
  vec3 c;
  if (elev < 0.24) {
    // Coastal shallows / dark fjord water
    c = vec3(0.08, 0.16, 0.26);
  } else if (elev < 0.34) {
    // Lowland river marsh
    c = vec3(0.11, 0.22, 0.20);
  } else if (elev < 0.50) {
    // Borderland meadows
    c = vec3(0.14, 0.26, 0.20);
  } else if (elev < 0.66) {
    // Deep pine woodland
    c = vec3(0.10, 0.21, 0.17);
  } else if (elev < 0.80) {
    // Rocky foothills
    c = vec3(0.24, 0.25, 0.27);
  } else if (elev < 0.93) {
    // Slate mountain ridges
    c = vec3(0.32, 0.35, 0.42);
  } else {
    // Snow-capped eastern peaks
    c = vec3(0.64, 0.70, 0.78);
  }

  // Subtle retro topographic contour line on elevation band transitions
  float band = fract(elev * 7.0);
  float contour = smoothstep(0.05, 0.0, band) + smoothstep(0.95, 1.0, band);
  c *= 1.0 - contour * 0.20;

  // Gentle drifting cloud shadow across the Borderlands
  float cloud = fbm(qUv * 3.5 + vec2(uTime * 0.025, uTime * 0.012));
  c *= 0.88 + 0.16 * smoothstep(0.35, 0.72, cloud);

  return c;
}

// Classic 4x4 Bayer ordered dithering matrix in [0, 1)
float bayer4(vec2 px) {
  ivec2 p = ivec2(mod(floor(px), 4.0));
  int idx = p.y * 4 + p.x;
  const float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (m[idx] + 0.5) / 16.0;
}

vec2 barrelDistort(vec2 uv, float amount) {
  vec2 cc = uv - 0.5;
  float dist2 = dot(cc, cc);
  return uv + cc * dist2 * amount;
}

void main() {
  vec2 uv = vUv;

  // Optional gentle CRT barrel curvature
  if (uCrt > 0.5) {
    uv = barrelDistort(uv, 0.085);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      fragColor = vec4(0.02, 0.025, 0.04, 1.0);
      return;
    }
  }

  // Fast bypass if GLSL FX disabled (still keeps crisp nearest sampling)
  if (uFxEnabled < 0.5) {
    vec4 rawS = texture(uScene, uv);
    vec3 raw = uMode == 2 ? mix(vec3(0.09, 0.14, 0.13), rawS.rgb, rawS.a) : rawS.rgb;
    if (uCrt > 0.5) {
      float scan = 0.88 + 0.12 * sin(uv.y * uResolution.y * 1.8);
      raw *= scan;
    }
    fragColor = vec4(raw, 1.0);
    return;
  }

  // Mode 2: Procedural GLSL Ridged-FBM Cartographic Relief Map!
  if (uMode == 2) {
    vec3 terrain = renderCartographicTerrain(uv);
    vec4 overlay = texture(uScene, uv);
    vec3 col = mix(terrain, overlay.rgb, overlay.a);
    // Warm parchment-edge vignette
    vec2 vig = uv - 0.5;
    col *= 1.0 - dot(vig, vig) * 0.55;
    if (uCrt > 0.5) {
      float scan = 0.88 + 0.12 * sin(uv.y * uResolution.y * 2.1);
      col *= scan;
    }
    fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    return;
  }

  // 1. Localized pixel-snapped Heat Shimmer rising above braziers & fire bursts
  vec2 sampleUv = uv;
  if (uMode == 1 && uHeatCount > 0) {
    vec2 totalShift = vec2(0.0);
    float aspect = uResolution.x / max(1.0, uResolution.y);
    for (int i = 0; i < 8; i++) {
      if (i >= uHeatCount) break;
      vec4 hs = uHeatSources[i];
      // Offset plume slightly upward above the flame
      vec2 delta = uv - vec2(hs.x, hs.y - hs.z * 0.25);
      delta.x *= aspect;
      float d = length(delta);
      if (d < hs.z) {
        float falloff = smoothstep(hs.z, 0.0, d);
        float wave = sin(uv.y * 95.0 + uTime * 8.5 + float(i) * 2.1);
        float wobble = (vnoise(vec2(uv.x * 38.0, uv.y * 38.0 + uTime * 4.5)) - 0.5) * 2.0;
        totalShift.x += (wave * 0.55 + wobble * 0.45) * falloff * hs.w / uResolution.x;
      }
    }
    sampleUv = clamp(uv + totalShift, vec2(0.001), vec2(0.999));
  }

  vec3 col = texture(uScene, sampleUv).rgb;

  // 2. Warm Torch & Arcane Bloom (thresholded cross-tap glow)
  vec2 texel = 2.0 / uResolution;
  vec3 bloomAcc = vec3(0.0);
  const vec2 offsets[8] = vec2[8](
    vec2( 1.0,  0.0), vec2(-1.0,  0.0), vec2( 0.0,  1.0), vec2( 0.0, -1.0),
    vec2( 2.0,  1.0), vec2(-2.0, -1.0), vec2( 1.0, -2.0), vec2(-1.0,  2.0)
  );
  for (int i = 0; i < 8; i++) {
    vec3 s = texture(uScene, clamp(sampleUv + offsets[i] * texel, 0.0, 1.0)).rgb;
    float lum = dot(s, vec3(0.299, 0.587, 0.114));
    float thresh = smoothstep(0.62, 0.96, lum);
    bloomAcc += s * thresh;
  }
  col += (bloomAcc / 8.0) * (uMode == 1 ? 0.34 : 0.18);

  // 3. Pixel-Snapped World-Locked Drifting Biome Mist (volumes/FBM study adaptation)
  if (uMode == 1) {
    // Keep mist out of top-right minimap & bottom-left hover tooltip zones
    bool inMinimap = uv.x > 0.78 && uv.y < 0.28;
    bool inTooltip = uv.x < 0.58 && uv.y > 0.90;
    if (!inMinimap && !inTooltip) {
      vec2 virtualPx = floor((uv * uResolution + uCamera) / 3.0);
      vec2 mistUv = virtualPx * 0.018;
      float n1 = fbm(mistUv + vec2(uTime * 0.09, -uTime * 0.04));
      float n2 = fbm(mistUv * 1.7 - vec2(uTime * 0.06, uTime * 0.07));
      float mist = smoothstep(0.46, 0.84, n1 * 0.65 + n2 * 0.35);

      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      // Mist lingers in shadowed & dimly explored stone, parting near bright torches
      float shadowMask = smoothstep(0.03, 0.14, luma) * smoothstep(0.55, 0.14, luma);

      vec3 mistColor =
        uBiome == 1 ? vec3(0.58, 0.34, 0.20) :
        uBiome == 2 ? vec3(0.24, 0.52, 0.40) :
                      vec3(0.28, 0.38, 0.58);

      col += mistColor * mist * shadowMask * 0.22;
    }

    // 4. Crisp 4x4 Bayer Ordered Dithering on dark shadow falloffs (8-bit feel!)
    vec2 artPx = floor(uv * uResolution / 3.0);
    float dither = bayer4(artPx) - 0.5;
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    float darkZone = smoothstep(0.32, 0.05, luma) * smoothstep(0.01, 0.04, luma);
    float steps = 14.0;
    vec3 quant = floor(col * steps + dither * 0.85 + 0.5) / steps;
    col = mix(col, quant, darkZone * 0.52);
  }

  // 5. Optional Authentic Phosphor CRT Pass (scanlines + aperture triad + soft bezel)
  if (uCrt > 0.5) {
    float scan = 0.86 + 0.14 * sin(uv.y * uResolution.y * 2.1);
    float sub = mod(floor(gl_FragCoord.x), 3.0);
    vec3 triad =
      sub < 0.5 ? vec3(1.04, 0.96, 0.96) :
      sub < 1.5 ? vec3(0.96, 1.04, 0.96) :
                  vec3(0.96, 0.96, 1.04);
    col *= scan * triad;

    vec2 edge = smoothstep(vec2(0.0), vec2(0.04), uv) * smoothstep(vec2(0.0), vec2(0.04), 1.0 - uv);
    col *= 0.82 + 0.18 * edge.x * edge.y;
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class WebGLPostProcessor {
  private gl: WebGL2RenderingContext;
  private program: WebGLProgram;
  private texture: WebGLTexture;
  private vao: WebGLVertexArrayObject | null;
  private locs: {
    uScene: WebGLUniformLocation | null;
    uResolution: WebGLUniformLocation | null;
    uCamera: WebGLUniformLocation | null;
    uTime: WebGLUniformLocation | null;
    uMode: WebGLUniformLocation | null;
    uBiome: WebGLUniformLocation | null;
    uSeed: WebGLUniformLocation | null;
    uCrt: WebGLUniformLocation | null;
    uFxEnabled: WebGLUniformLocation | null;
    uHeatCount: WebGLUniformLocation | null;
    uHeatSources: WebGLUniformLocation | null;
  };

  private constructor(gl: WebGL2RenderingContext, program: WebGLProgram, texture: WebGLTexture) {
    this.gl = gl;
    this.program = program;
    this.texture = texture;
    this.vao = gl.createVertexArray();
    this.locs = {
      uScene: gl.getUniformLocation(program, 'uScene'),
      uResolution: gl.getUniformLocation(program, 'uResolution'),
      uCamera: gl.getUniformLocation(program, 'uCamera'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uMode: gl.getUniformLocation(program, 'uMode'),
      uBiome: gl.getUniformLocation(program, 'uBiome'),
      uSeed: gl.getUniformLocation(program, 'uSeed'),
      uCrt: gl.getUniformLocation(program, 'uCrt'),
      uFxEnabled: gl.getUniformLocation(program, 'uFxEnabled'),
      uHeatCount: gl.getUniformLocation(program, 'uHeatCount'),
      uHeatSources: gl.getUniformLocation(program, 'uHeatSources[0]'),
    };
  }

  public static tryCreate(canvas: HTMLCanvasElement): WebGLPostProcessor | null {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return null;

    const program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('WebGL2 post shader link failed:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }

    const texture = gl.createTexture();
    if (!texture) return null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    return new WebGLPostProcessor(gl, program, texture);
  }

  public present(sceneCanvas: HTMLCanvasElement, uniforms: PostProcessUniforms): void {
    const gl = this.gl;
    const w = gl.canvas.width;
    const h = gl.canvas.height;
    gl.viewport(0, 0, w, h);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneCanvas);

    gl.uniform1i(this.locs.uScene, 0);
    gl.uniform2f(this.locs.uResolution, w, h);
    gl.uniform2f(this.locs.uCamera, uniforms.cameraX, uniforms.cameraY);
    gl.uniform1f(this.locs.uTime, uniforms.timeSec);
    gl.uniform1i(this.locs.uMode, uniforms.mode);
    gl.uniform1i(this.locs.uBiome, uniforms.biomeIndex);
    gl.uniform1f(this.locs.uSeed, uniforms.worldSeed % 10000);
    gl.uniform1f(this.locs.uCrt, uniforms.crtEnabled ? 1.0 : 0.0);
    gl.uniform1f(this.locs.uFxEnabled, uniforms.shaderFxEnabled ? 1.0 : 0.0);
    gl.uniform1i(this.locs.uHeatCount, uniforms.heatSourceCount);
    gl.uniform4fv(this.locs.uHeatSources, uniforms.heatSources);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  src: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('WebGL2 shader compile failed:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}
