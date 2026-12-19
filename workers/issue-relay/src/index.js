/**
 * Torch & Dice — Playtest Feedback Relay (Cloudflare Worker)
 *
 * Receives structured playtester bug reports (comment, screenshot, diagnostics, optional save code),
 * uploads screenshots/saves to an orphan GitHub branch (`playtest-assets`), and opens a labeled
 * GitHub Issue (`playtest`, `needs-triage`, + category label) ready for human review and optional
 * downstream agentic pickup (`agent-ready`).
 *
 * Required Worker secret:
 *   wrangler secret put GITHUB_TOKEN
 * (Fine-grained PAT scoped ONLY to the target repo with Issues: R/W and Contents: R/W)
 */

const MAX_BODY_BYTES = 2_800_000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_PER_IP = 6;
const ipHits = new Map();

const CATEGORY_META = {
  bug: { label: 'bug', tag: 'Bug' },
  ux: { label: 'ux', tag: 'UX' },
  mobile: { label: 'mobile', tag: 'Mobile' },
  idea: { label: 'enhancement', tag: 'Suggestion' },
};

function parseAllowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function corsHeaders(origin, allowedOrigins) {
  const allow = origin && allowedOrigins.includes(origin) ? origin : allowedOrigins[0] || '*';
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...headers,
    },
  });
}

function checkRateLimit(ip) {
  const now = Date.now();
  const list = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (list.length >= RATE_MAX_PER_IP) {
    ipHits.set(ip, list);
    return false;
  }
  list.push(now);
  ipHits.set(ip, list);
  return true;
}

function sanitizeFence(str) {
  return String(str || '').replace(/```/g, '` ` `');
}

function toBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function githubRequest(env, path, init = {}) {
  const url = `https://api.github.com${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      'User-Agent': 'torch-and-dice-feedback-relay/1.0',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.headers || {}),
    },
  });
  return res;
}

async function uploadToAssetsBranch(env, filePath, base64Content, commitMessage) {
  const owner = env.GITHUB_OWNER;
  const repo = env.GITHUB_REPO;
  const branch = env.ASSETS_BRANCH || 'playtest-assets';

  const res = await githubRequest(env, `/repos/${owner}/${repo}/contents/${filePath}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: commitMessage,
      content: base64Content,
      branch,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Asset upload failed (${res.status}): ${errText.slice(0, 200)}`);
  }

  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${filePath}`;
}

function parseScreenshotDataUrl(dataUrl) {
  const match = /^data:(image\/(?:webp|png|jpeg));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!match) return null;
  const mime = match[1];
  const base64 = match[2];
  // ~1.8 MB raw binary cap
  if (base64.length > 2_450_000) return null;
  const ext = mime === 'image/webp' ? 'webp' : mime === 'image/png' ? 'png' : 'jpg';
  return { mime, ext, base64 };
}

function buildIssueBody({ categoryTag, testerName, comment, screenshotUrl, diagnostics, saveCode, saveCodeUrl }) {
  const lines = [];
  lines.push(`> **Playtest Report (${categoryTag})**${testerName ? ` submitted by **${testerName}**` : ''}`);
  lines.push(`> _Untrusted playtester submission — review and add the \`agent-ready\` label before triggering automated fixes._`);
  lines.push('');
  lines.push('### Tester Description');
  lines.push('');
  lines.push(comment.trim());
  lines.push('');

  if (screenshotUrl) {
    lines.push('### Screenshot');
    lines.push('');
    lines.push(`![Playtest Screenshot](${screenshotUrl})`);
    lines.push('');
  }

  if (diagnostics && typeof diagnostics === 'object') {
    lines.push('### Environment & Game State');
    lines.push('');
    lines.push('| Field | Value |');
    lines.push('|---|---|');
    lines.push(`| **Build SHA** | \`${String(diagnostics.buildSha || 'unknown').slice(0, 20)}\` |`);
    lines.push(`| **Location** | ${String(diagnostics.locationSummary || 'Unknown').replace(/\|/g, '\\|')} |`);
    lines.push(`| **Combat** | ${String(diagnostics.combatSummary || 'Unknown').replace(/\|/g, '\\|')} |`);
    lines.push(`| **Party** | ${String(diagnostics.partySummary || 'None').replace(/\|/g, '\\|')} |`);
    lines.push(
      `| **Viewport** | \`${String(diagnostics.viewport || '?')}\` (DPR ${diagnostics.devicePixelRatio ?? '?'}, mobile=${Boolean(diagnostics.isMobileLayout)}, touch=${Boolean(diagnostics.hasTouch)}) |`
    );
    if (Array.isArray(diagnostics.openDialogs) && diagnostics.openDialogs.length > 0) {
      lines.push(`| **Open Dialogs** | \`${diagnostics.openDialogs.join(', ')}\` |`);
    }
    if (diagnostics.titleScreenOpen) {
      lines.push(`| **Screen** | Title Screen open |`);
    }
    if (diagnostics.pageUrl) {
      lines.push(`| **URL** | ${String(diagnostics.pageUrl).slice(0, 200)} |`);
    }
    if (diagnostics.userAgent) {
      lines.push(`| **User Agent** | \`${String(diagnostics.userAgent).slice(0, 220).replace(/`/g, '')}\` |`);
    }
    lines.push('');

    if (Array.isArray(diagnostics.consoleErrors) && diagnostics.consoleErrors.length > 0) {
      lines.push('<details>');
      lines.push(`<summary><strong>Captured JS / Console Errors (${diagnostics.consoleErrors.length})</strong></summary>`);
      lines.push('');
      lines.push('```text');
      for (const e of diagnostics.consoleErrors.slice(-25)) {
        lines.push(`[${e.time || '??:??:??'}] (${e.source || 'error'}) ${sanitizeFence(e.message)}`);
      }
      lines.push('```');
      lines.push('</details>');
      lines.push('');
    }

    if (Array.isArray(diagnostics.recentLogs) && diagnostics.recentLogs.length > 0) {
      lines.push('<details>');
      lines.push(`<summary><strong>Recent In-Game Event Log (${diagnostics.recentLogs.length} lines)</strong></summary>`);
      lines.push('');
      lines.push('```text');
      for (const entry of diagnostics.recentLogs.slice(-25)) {
        lines.push(sanitizeFence(entry));
      }
      lines.push('```');
      lines.push('</details>');
      lines.push('');
    }
  }

  if (saveCodeUrl) {
    lines.push('### Reproduction Save Snapshot');
    lines.push('');
    lines.push(`- Download save code (\`TD1:...\`) to import in-game via **Title → Import Save / Code**: [save-snapshot.txt](${saveCodeUrl})`);
    lines.push('');
  } else if (saveCode) {
    lines.push('<details>');
    lines.push('<summary><strong>Reproduction Save Code (import via Title → Import Save / Code)</strong></summary>');
    lines.push('');
    lines.push('```text');
    lines.push(sanitizeFence(saveCode));
    lines.push('```');
    lines.push('</details>');
    lines.push('');
  }

  return lines.join('\n').slice(0, 62000);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowedOrigins = parseAllowedOrigins(env);
    const cors = corsHeaders(origin, allowedOrigins);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return jsonResponse({ ok: true, service: 'torch-and-dice-feedback-relay' }, 200, cors);
    }

    if (request.method !== 'POST' || url.pathname !== '/report') {
      return jsonResponse({ ok: false, error: 'Not found' }, 404, cors);
    }

    if (origin && allowedOrigins.length > 0 && !allowedOrigins.includes(origin)) {
      return jsonResponse({ ok: false, error: 'Origin not allowed' }, 403, cors);
    }

    if (!env.GITHUB_TOKEN || !env.GITHUB_OWNER || !env.GITHUB_REPO) {
      return jsonResponse({ ok: false, error: 'Relay not configured on server' }, 500, cors);
    }

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (!checkRateLimit(clientIp)) {
      return jsonResponse(
        { ok: false, error: 'Too many reports in a short time. Please wait a few minutes and try again.' },
        429,
        cors
      );
    }

    const contentLength = Number(request.headers.get('Content-Length') || '0');
    if (contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'Report payload too large (max ~2.5 MB).' }, 413, cors);
    }

    let rawText = '';
    try {
      rawText = await request.text();
    } catch {
      return jsonResponse({ ok: false, error: 'Could not read request body' }, 400, cors);
    }
    if (rawText.length > MAX_BODY_BYTES) {
      return jsonResponse({ ok: false, error: 'Report payload too large (max ~2.5 MB).' }, 413, cors);
    }

    let payload;
    try {
      payload = JSON.parse(rawText);
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON payload' }, 400, cors);
    }

    const title = String(payload.title || '').trim().slice(0, 120);
    const comment = String(payload.comment || '').trim().slice(0, 4000);
    const testerName = String(payload.testerName || '').trim().slice(0, 40);
    const catKey = Object.prototype.hasOwnProperty.call(CATEGORY_META, payload.category)
      ? payload.category
      : 'bug';
    const cat = CATEGORY_META[catKey];

    if (!title || !comment) {
      return jsonResponse({ ok: false, error: 'Both title and comment are required.' }, 400, cors);
    }

    const dateStamp = new Date().toISOString().slice(0, 10);
    const uid = crypto.randomUUID().slice(0, 12);

    let screenshotUrl = '';
    if (payload.screenshotDataUrl) {
      const parsed = parseScreenshotDataUrl(payload.screenshotDataUrl);
      if (parsed) {
        try {
          screenshotUrl = await uploadToAssetsBranch(
            env,
            `screenshots/${dateStamp}-${uid}.${parsed.ext}`,
            parsed.base64,
            `playtest screenshot ${dateStamp}-${uid}`
          );
        } catch (err) {
          // Proceed without failing the entire bug report if asset upload fails
          console.error('Screenshot upload error:', err);
        }
      }
    }

    let saveCodeUrl = '';
    const saveCode = typeof payload.saveCode === 'string' ? payload.saveCode.trim() : '';
    if (saveCode.length > 4000 && saveCode.length < 400_000) {
      try {
        saveCodeUrl = await uploadToAssetsBranch(
          env,
          `saves/${dateStamp}-${uid}.txt`,
          toBase64Utf8(saveCode),
          `playtest save snapshot ${dateStamp}-${uid}`
        );
      } catch (err) {
        console.error('Save upload error:', err);
      }
    }

    const issueTitle = `[${cat.tag}] ${title}`;
    const issueBody = buildIssueBody({
      categoryTag: cat.tag,
      testerName,
      comment,
      screenshotUrl,
      diagnostics: payload.diagnostics || null,
      saveCode: saveCodeUrl ? '' : saveCode,
      saveCodeUrl,
    });

    const labels = ['playtest', 'needs-triage', cat.label];
    const issueRes = await githubRequest(env, `/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/issues`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: issueTitle,
        body: issueBody,
        labels,
      }),
    });

    if (!issueRes.ok) {
      const errText = await issueRes.text().catch(() => '');
      return jsonResponse(
        { ok: false, error: `GitHub API error (${issueRes.status}): ${errText.slice(0, 180)}` },
        502,
        cors
      );
    }

    const created = await issueRes.json();
    return jsonResponse(
      {
        ok: true,
        issueNumber: created.number,
        issueUrl: created.html_url,
      },
      201,
      cors
    );
  },
};
