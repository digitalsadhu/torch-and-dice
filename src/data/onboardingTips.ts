export type OnboardingTipId =
  | 'first_combat'
  | 'first_door'
  | 'first_low_torch'
  | 'first_overworld'
  | 'first_unidentified'
  | 'first_level_ready';

export interface OnboardingTipDef {
  id: OnboardingTipId;
  title: string;
  body: string;
}

export const ONBOARDING_TIPS: Record<OnboardingTipId, OnboardingTipDef> = {
  first_combat: {
    id: 'first_combat',
    title: '⚔️ Tactical Combat Tip',
    body: 'Keep armored Fighters in front (+1 ATK per adjacent ally flanking!). Keep your Magic-User behind them, and use Sleep to neutralize enemy groups!',
  },
  first_door: {
    id: 'first_door',
    title: '🚪 Dungeon Door Tip',
    body: 'Press [L] to Listen at closed doors before opening — or [K] to Spike doors shut so wandering monsters cannot ambush your camp.',
  },
  first_low_torch: {
    id: 'first_low_torch',
    title: '🔥 Torch Running Low!',
    body: 'Total darkness inflicts -2 ATK and -2 AC! Click Light Torch, cast Light, or retreat to Town before your last flame dies.',
  },
  first_overworld: {
    id: 'first_overworld',
    title: '🗺️ Overworld Hexcrawl Tip',
    body: 'Stick to King’s Highways (=) for 2× march speed and zero chance of Getting Lost. Click any distant town or dungeon to auto-march!',
  },
  first_unidentified: {
    id: 'first_unidentified',
    title: '✨ Unidentified Magic Item',
    body: 'Mystery relics sell for a pittance and may be cursed! Cast Detect Magic or visit a Town Chapel Sage to Identify them safely.',
  },
  first_level_ready: {
    id: 'first_level_ready',
    title: '⬆️ Hero Ready to Level Up!',
    body: 'A hero has earned enough XP to advance! Click the golden LVL UP! button on their card in Town to roll new HP, Mastery & Spells.',
  },
};
