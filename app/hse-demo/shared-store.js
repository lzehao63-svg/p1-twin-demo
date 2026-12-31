import { records } from './data.js';
export const visibleOnMap = row => row.enabled !== false;
export const readRecords = () => records;
export const watchRecords = () => {};
