import { bounds as oneBounds, cuts as oneCuts, floorPlane } from '../v04/section/config.js';

const oneAssets = new URL('../v04/section/assets/', import.meta.url);
const localAssets = new URL('./assets/', import.meta.url);
const walls = [-383.40, -185.20];
const records = {
  '1f': {
    bounds: oneBounds, cuts: oneCuts, floorPlane, address: oneAssets,
    equipment: [[138, -303], [202, -239]], count: 78,
  },
  '2f': {
    bounds: [[53.9772, -387.0224, 16.5763], [247.1845, -181.6149, 25.1126]],
    cuts: { top: 22.45, exteriorHeight: 19.24, exteriorWidth: 1.32 },
    floorPlane: 16.75, equipment: [[70, -334], [139, -262]], count: 108,
  },
  '3f': {
    bounds: [[53.9773, -387.0231, 23.6839], [247.1908, -181.6167, 31.152]],
    cuts: { top: 29.10, exteriorHeight: 26.46, exteriorWidth: 1.32 },
    floorPlane: 23.98, equipment: [[107, -306], [178, -239]], count: 237,
  },
};

export const floors = Object.fromEntries(Object.entries(records).map(([level, record]) => {
  const address = record.address ?? new URL(level + '/', localAssets);
  return [level, {
    ...record, level, label: level.toUpperCase(), floorId: 'DEMO_P1_' + level.toUpperCase(),
    modelEntry: new URL('floor.json', address).href,
    frame: new URL('audit.json', address).href,
    light: new URL('light.json', address).href,
    lightImage: new URL('light.png', address).href,
    plan: new URL(level + '/plan.json', localAssets).href,
    planImage: new URL(level + '/plan.png', localAssets).href,
    wallN: walls,
  }];
}));

export function viewBounds(floor, detail = false) {
  const [min, max] = detail ? floor.equipment : floor.bounds;
  return [[min[0], min[1], floor.bounds[0][2]], [max[0], max[1], floor.cuts.top]];
}
