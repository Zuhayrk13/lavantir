import { nextGoal } from '@/features/map/UnlockCelebration';

test('after a discovery you hear about the level you reached, or the one ahead', () => {
  expect(nextGoal(1)).toBe('Level up! You are now: Wanderer');
  expect(nextGoal(2)).toBe('1 more place to become Explorer');
  expect(nextGoal(7)).toBe('5 more places to become Pathfinder');
  expect(nextGoal(120)).toBe('Legend of Moris');
});
