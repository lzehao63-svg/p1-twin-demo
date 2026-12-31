import { floors as existingFloors, viewBounds } from '../p1-three-floors/floors.js';

export { viewBounds };
export const planView = { heading: 0, pitch: -80 };

export const floors = Object.fromEntries(Object.entries(existingFloors).map(([level, floor]) => [
  level, {
    ...floor,
    plan: new URL('./assets/' + level + '/a170-projection.json', import.meta.url).href,
    planImage: new URL('./assets/' + level + '/a170-full.png', import.meta.url).href,
  },
]));
