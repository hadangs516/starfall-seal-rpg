const sprites = {};
for (const [kind, count, size] of [['slash',10,61],['hit',7,37],['fire',48,92],['frost',42,102]]) {
  const image = new Image();
  image.src = new URL(kind + '.png', import.meta.url).href;
  sprites[kind] = { image, count, size };
}
export function playEffect(ctx, kind, x, y, age) {
  const sheet = sprites[kind];
  if (!sheet || !sheet.image.complete || !sheet.image.naturalWidth || age < 0 || age >= .55) return;
  const idx = Math.min(sheet.count - 1, Math.floor(age / .55 * sheet.count));
  ctx.drawImage(sheet.image, idx * 64, 0, 64, 64, Math.round(x-sheet.size/2), Math.round(y-sheet.size/2), sheet.size, sheet.size);
}
