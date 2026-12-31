// File stem, dark accent, light accent for type, and the denser print ink.
export const prints = [
  ['orbit', '#00b3ff', '#1246d8', '#124aff'],
  ['links', '#5af2b9', '#007451', '#00956b'],
  ['slices', '#ff8743', '#b83804', '#f4450d'],
  ['bore', '#ff628f', '#c01550', '#e60d60'],
  ['gear', '#e8eb4d', '#816000', '#c18d00'],
  ['blocks', '#8daaff', '#5841c9', '#6847fa'],
  ['iris', '#54edf2', '#006e83', '#0092ad'],
  ['waves', '#ff8650', '#b5380a', '#ef4e0b'],
] as const;

export function themeColors(accent: string) {
  const [, , ink] = prints.find((p) => p[1] === accent) ?? prints[0];
  return '--night:' + accent + ';--day:' + ink;
}

export function printColors(index: number) {
  const [, night, day, pigment] = prints[index] ?? prints[0];
  return '--neon:' + night + ';--dye:' + day + ';--pigment:' + pigment;
}
