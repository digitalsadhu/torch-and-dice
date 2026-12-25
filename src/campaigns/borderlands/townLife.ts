import type { CampaignState, TimeOfDay, TownState, WeatherId } from '../../engine/types';
import { getCalendarDate } from '../../core/calendar';
import { getTownEconomy } from './worldPack';
import { getHelixStreetBarks } from './modules/barrowmazeData';

/**
 * Generates contextual, reactive 1-line street barks & Town Crier calls
 * reacting to hero epithets, weather, time of day, faction renown, festivals & town specialty!
 */
export function getTownStreetBarks(
  state: CampaignState,
  town: TownState,
  tod: TimeOfDay,
  weather: WeatherId
): string[] {
  const barks: string[] = [];
  const cal = getCalendarDate(state.world.day);
  const eco = getTownEconomy(town.id);
  const leader = state.party.find((m) => m.alive && m.kind === 'hero');

  // 0b. Helix (Barrowmaze) Reactive Frontier Village Atmosphere!
  if (town.id === 'helix') {
    return getHelixStreetBarks(state, tod, weather);
  }

  // 0. Orlane (N1) Reactive Village Atmosphere: Paranoid Cult Infiltration vs. Post-Liberation Joy!
  if (town.id === 'orlane') {
    const nagaDefeated =
      state.world.dungeons.reptile_god_cult?.bossDefeated ||
      state.world.quests.quest_n1_reptile_god?.status === 'claimed' ||
      state.world.quests.quest_n1_reptile_god?.status === 'completed';
    if (!nagaDefeated) {
      barks.push('Psst — stay at the Slumbering Serpent, NOT the Golden Grain!');
      barks.push('Did you see him touch his right palm to his forehead...?');
      barks.push('Stray crocodiles spotted near the Rushmoors road again...');
      barks.push('Bar the shutters after sundown — folks vanish in the dark.');
      if (tod === 'night' || tod === 'dusk') {
        barks.push('Wolves howling up on the Temple of Merikka hill...');
      }
      return barks;
    } else {
      barks.push('The Naga’s trance is broken — Orlane is free!');
      barks.push('Orlane Special wine on the house at the Slumbering Serpent!');
      barks.push('Merikka’s true light shines on the hill again!');
    }
  }

  // 1. Hero Epithet & Fame reactions
  if (leader?.epithet) {
    barks.push(`Hail ${leader.name} ${leader.epithet}!`);
    barks.push(`Look — ${leader.epithet} walks our square!`);
  }

  // 2. Boss Victory / Pacified Dungeon reactions
  const pacified = Object.values(state.world.dungeons).filter((d) => d.bossDefeated);
  if (pacified.length > 0) {
    const recent = pacified[pacified.length - 1];
    barks.push(`Hear ye! ${recent.name} stands cleared!`);
  }

  // 3. Festival reactions
  if (cal.activeFestival) {
    barks.push(`${cal.activeFestival.icon} Happy ${cal.activeFestival.name}!`);
    barks.push(`Tourney wagers open in the square!`);
  }

  // 4. Weather reactions
  if (weather === 'rain') barks.push(`Miserable rain — tavern fire’s warm!`);
  else if (weather === 'blizzard') barks.push(`Bitter frost! Double wool cloaks today!`);
  else if (weather === 'fog' || weather === 'eerie_mist') barks.push(`Strange mist off the hills...`);
  else if (weather === 'heatwave') barks.push(`Scorching sun — cool ale inside!`);

  // 5. Time of day schedule flavor
  if (tod === 'dawn') {
    barks.push(`Dawn bells! Fresh loaves out of the oven!`);
    barks.push(`Sweep the cobbles — shutters up!`);
  } else if (tod === 'day') {
    barks.push(`${eco.specialty} — ${eco.badge}!`);
    barks.push(`Good steel and fair scales at ${town.name}!`);
  } else if (tod === 'dusk') {
    barks.push(`Dusk falls — first pint at the Tavern!`);
    barks.push(`Light the street-lamps, lads!`);
  } else {
    barks.push(`Watch patrol! All’s quiet on the square.`);
    barks.push(`Keep to the lantern-light, traveler.`);
  }

  // 6. Faction renown reactions
  const rep = state.world.reputation ?? {};
  if ((rep.crown ?? 0) >= 50) barks.push(`Duke Stefan’s court praises your banner!`);
  if ((rep.merchants ?? 0) >= 50) barks.push(`Guild discounts for friends of the road!`);
  if ((rep.dawn_church ?? 0) >= 50) barks.push(`Dawn’s light walk with you, champions!`);

  // 7. Employer Reputation (Retainer treatment & Wergild) reactions
  const empRep = state.employerRep;
  const unpaid = empRep?.unpaidWergild ?? [];
  if (unpaid.length >= 3) {
    barks.push(`“Torchbearer’s grave,” they call that band — not a soul will carry their light!`);
    barks.push(`Pay the kin’s wergild at the Chapel before asking for hirelings!`);
  } else if (unpaid.length >= 1) {
    const recentFallen = unpaid[0];
    barks.push(`Heard poor ${recentFallen.name} never walked out of the dark with them...`);
    barks.push(`Demand hazard pay if you sign on with that crew!`);
  } else if ((empRep?.delvesSurvived ?? 0) >= 3) {
    barks.push(`Fair Captain! Their torchbearers always come home whole and paid!`);
    barks.push(`Good coin and steady shields — folks line up to serve that band!`);
  }

  return barks;
}
