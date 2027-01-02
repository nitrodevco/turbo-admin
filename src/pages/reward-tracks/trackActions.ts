import type { RewardTrackImportChange } from '#/api/rewardTracks';

/** What an import does with a track, as its badge says it. */
export const ACTIONS: Record<RewardTrackImportChange['action'], { label: string; tone: 'accent' | 'amber' | 'neutral' }> = {
    added: { label: 'add', tone: 'accent' },
    changed: { label: 'change', tone: 'amber' },
    unchanged: { label: 'same', tone: 'neutral' },
};
