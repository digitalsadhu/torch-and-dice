import { initActiveCampaignFromStorage, registerCampaignPack } from '../engine/campaignPack';
import { BORDERLANDS_CAMPAIGN } from './borderlands';
import { SHIFTING_SANDS_CAMPAIGN } from './shifting-sands';

let initialized = false;

/** Registers all built-in and custom campaign packs and activates the last selected campaign. */
export function registerAllCampaigns(): void {
  if (initialized) return;
  initialized = true;
  registerCampaignPack(BORDERLANDS_CAMPAIGN);
  registerCampaignPack(SHIFTING_SANDS_CAMPAIGN);
  initActiveCampaignFromStorage('borderlands');
}

export { BORDERLANDS_CAMPAIGN, SHIFTING_SANDS_CAMPAIGN };
