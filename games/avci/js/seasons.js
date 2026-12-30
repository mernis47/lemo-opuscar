// What each season changes: light, colours, snow, plants, sounds, animals' coats.
export const SEASONS = {
  spring: {
    id: 'spring', name: 'İlkbahar', noonEl: 50, dayLen: 13.6, startHour: 7.2, turb: 1,
    snowLine: 430, snow: 0, wet: 0.12, litter: 0,
    grass: [0.92, 1.28, 0.62], dry: [0.86, 1.02, 0.60], forest: [0.86, 1.05, 0.70], canopy: [0.045, 0.072, 0.022],
    ground: [0.09, 0.115, 0.05], leaf: [0.95, 1.2, 0.62], blade: [0.075, 0.125, 0.026], bladeTip: [0.16, 0.23, 0.06], bladeH: 0.82, flowers: 1, stalks: 0.10, roof: [0.64, 0.72, 0.52],
    temp: [4, 15], sat: 1.12, grade: [1.0, 1.01, 0.99], cool: [0.95, 1.0, 1.06], warm: [1.025, 1.0, 0.955], punch: 0.30
  },
  summer: {
    id: 'summer', name: 'Yaz', noonEl: 64, dayLen: 15.6, startHour: 6.4, turb: 1.15,
    snowLine: 640, snow: 0, wet: 0, litter: 0,
    grass: [0.98, 1.12, 0.60], dry: [1.12, 1.08, 0.62], forest: [0.90, 1.0, 0.72], canopy: [0.032, 0.055, 0.017],
    ground: [0.105, 0.115, 0.05], leaf: [0.86, 1.0, 0.62], blade: [0.085, 0.110, 0.028], bladeTip: [0.23, 0.225, 0.085], bladeH: 1.0, flowers: 0.45, stalks: 0.42, roof: [0.60, 0.68, 0.48],
    temp: [14, 28], sat: 1.10, grade: [1.01, 1.0, 0.985], cool: [0.94, 1.0, 1.07], warm: [1.04, 1.0, 0.94], punch: 0.32
  },
  autumn: {
    id: 'autumn', name: 'Sonbahar', noonEl: 36, dayLen: 11.0, startHour: 7.6, turb: 1.3,
    snowLine: 520, snow: 0, wet: 0.22, litter: 1,
    grass: [1.06, 1.0, 0.62], dry: [1.08, 0.97, 0.68], forest: [0.98, 0.92, 0.78], canopy: [0.085, 0.056, 0.016],
    ground: [0.12, 0.095, 0.05], leaf: [1, 1, 1], blade: [0.095, 0.086, 0.034], bladeTip: [0.235, 0.195, 0.090], bladeH: 0.95, flowers: 0, stalks: 0.40, roof: [0.94, 0.74, 0.50],
    temp: [2, 13], sat: 1.10, grade: [1.01, 1.0, 0.985], cool: [0.95, 0.99, 1.07], warm: [1.045, 1.0, 0.925], punch: 0.32
  },
  winter: {
    id: 'winter', name: 'Kış', noonEl: 24, dayLen: 9.2, startHour: 8.4, turb: 0.9,
    snowLine: -900, snow: 1, wet: 0, litter: 0,
    grass: [1.0, 0.95, 0.72], dry: [1.05, 0.96, 0.75], forest: [0.92, 0.88, 0.80], canopy: [0.10, 0.115, 0.12],
    ground: [0.55, 0.58, 0.62], leaf: [0.7, 0.62, 0.5], blade: [0.26, 0.225, 0.15], bladeTip: [0.44, 0.39, 0.28], bladeH: 0.62, flowers: 0, stalks: 0.45, roof: [0.78, 0.80, 0.82],
    temp: [-14, -2], sat: 1.06, grade: [0.985, 1.0, 1.02], cool: [0.93, 0.99, 1.10], warm: [1.04, 1.0, 0.95], punch: 0.26
  }
};
export const SEASON_IDS = ['spring', 'summer', 'autumn', 'winter'];
