import sharp from "sharp";
const image = await sharp("public/x-grid.svg").toBuffer();
for (const [size, name, padding] of [
  [192, "192", 0],
  [512, "512", 0],
  [180, "apple", 12],
  [512, "maskable", 86],
]) {
  const mark = await sharp(image)
    .resize(size - padding * 2, size - padding * 2, { fit: "inside" })
    .toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background: "#f3f7f4" },
  })
    .composite([{ input: mark, gravity: "center" }])
    .png()
    .toFile(`public/x-grid-${name}.png`);
}
