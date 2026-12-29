// Work stays in the planner. Google only gets to know that the time of a meeting is busy.
export const PRIVATE = 'PRIVATE';
export const WORK = 'WORK';

// The small model is often wrong about what is work (it has called a gym class work), and a mistake
// can send work to Google. So if anything looks like work nothing is chosen, and the person decides.
export const presetArea = (items) => (items.some(item => item.category === WORK) ? null : PRIVATE);
