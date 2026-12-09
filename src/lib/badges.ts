import type { Spot, SpotCategory } from '@/data/types';

export type Badge = {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  current: number;
  target: number;
  earned: boolean;
};

type Input = { spots: Spot[]; discoveredIds: Set<string>; posts: number; saved: number };

function category(spots: Spot[], ids: Set<string>, c: SpotCategory) {
  const all = spots.filter((s) => s.category === c);
  return { have: all.filter((s) => ids.has(s.id)).length, total: all.length };
}

/** Achievements, in display order. Progress is capped at the target. */
export function computeBadges({ spots, discoveredIds, posts, saved }: Input): Badge[] {
  const found = spots.filter((s) => discoveredIds.has(s.id)).length;
  const total = spots.length;
  const wf = category(spots, discoveredIds, 'waterfall');
  const beach = category(spots, discoveredIds, 'beach');
  const hike = category(spots, discoveredIds, 'hike');
  const heritage = category(spots, discoveredIds, 'heritage');
  const view = category(spots, discoveredIds, 'viewpoint');

  const defs: Omit<Badge, 'earned'>[] = [
    { id: 'first', title: 'First steps', description: 'Discover your first spot', icon: 'footsteps', color: '#0FB5AE', current: found, target: 1 },
    { id: 'five', title: 'Explorer', description: 'Discover 5 spots', icon: 'compass', color: '#08797A', current: found, target: 5 },
    { id: 'storyteller', title: 'Storyteller', description: 'Share your first photo', icon: 'camera', color: '#FF6F59', current: posts, target: 1 },
    { id: 'summit', title: 'Summit', description: 'Complete a hike', icon: 'trail-sign', color: '#1F5C46', current: hike.have, target: 1 },
    { id: 'waterfalls', title: 'Waterfall hunter', description: 'Discover every waterfall', icon: 'water', color: '#2D9CDB', current: wf.have, target: wf.total || 1 },
    { id: 'beaches', title: 'Lagoon life', description: 'Discover every beach', icon: 'sunny', color: '#F2A541', current: beach.have, target: beach.total || 1 },
    { id: 'views', title: 'Eagle eye', description: 'Discover every viewpoint', icon: 'eye', color: '#6C5CE7', current: view.have, target: view.total || 1 },
    { id: 'heritage', title: 'Heritage keeper', description: 'Discover every heritage site', icon: 'library', color: '#B5654A', current: heritage.have, target: heritage.total || 1 },
    { id: 'peaks', title: 'Peak bagger', description: 'Complete every hike', icon: 'triangle', color: '#2E8B57', current: hike.have, target: hike.total || 1 },
    { id: 'curator', title: 'Dreamer', description: 'Save 5 spots for later', icon: 'bookmark', color: '#D63384', current: saved, target: 5 },
    { id: 'half', title: 'Half the island', description: 'Discover half of all spots', icon: 'pie-chart', color: '#E17055', current: found, target: Math.ceil(total / 2) || 1 },
    { id: 'all', title: 'Laventirye', description: 'Discover every spot in Mauritius', icon: 'trophy', color: '#C9A227', current: found, target: total || 1 },
  ];
  return defs.map((d) => ({ ...d, current: Math.min(d.current, d.target), earned: d.current >= d.target }));
}

/** Explorer level from the number of discoveries: a friendlier number than a raw count. */
export function explorerLevel(found: number): { level: number; title: string; next: number | null } {
  const steps = [
    { at: 0, title: 'Newcomer' },
    { at: 1, title: 'Wanderer' },
    { at: 3, title: 'Explorer' },
    { at: 6, title: 'Trailblazer' },
    { at: 10, title: 'Island expert' },
    { at: 15, title: 'Legend of Moris' },
  ];
  let i = 0;
  while (i + 1 < steps.length && found >= steps[i + 1].at) i++;
  return { level: i + 1, title: steps[i].title, next: steps[i + 1]?.at ?? null };
}
