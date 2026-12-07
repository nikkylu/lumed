// Adds a subtle "lu-med.com" watermark to product photos in the build output.
// Source images in src/ are never modified. Usage:
//   node scripts/watermark.js            -> watermark build/static/media in place
//   node scripts/watermark.js in.jpg out.jpg  -> one file (for previews)
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const TEXT = "lu-med.com";
const SKIP = /^(logo|favicon)\b/i; // brand assets stay clean

async function mark(input, output) {
  const buf = fs.readFileSync(input);
  const img = sharp(buf);
  const { width, height, format } = await img.metadata();
  if (!width || width < 160) return false; // icons / tiny images
  const size = Math.round(Math.max(14, width * 0.042));
  const pad = Math.round(size * 0.7);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <text x="${width - pad}" y="${height - pad}" text-anchor="end"
      font-family="Inter, Helvetica, Arial, sans-serif" font-weight="600" font-size="${size}"
      fill="#ffffff" fill-opacity="0.6" stroke="#0B3D5C" stroke-opacity="0.35"
      stroke-width="${Math.max(1, size / 14)}" paint-order="stroke">${TEXT}</text>
  </svg>`;
  let out = img.composite([{ input: Buffer.from(svg), top: 0, left: 0 }]);
  out = format === "png" ? out.png({ compressionLevel: 9 }) : out.jpeg({ quality: 86, mozjpeg: true });
  fs.writeFileSync(output, await out.toBuffer());
  return true;
}

async function main() {
  const [, , inFile, outFile] = process.argv;
  if (inFile) return void (await mark(inFile, outFile || inFile));
  const dir = path.join(__dirname, "..", "build", "static", "media");
  if (!fs.existsSync(dir)) return;
  let n = 0;
  for (const f of fs.readdirSync(dir)) {
    if (!/\.(jpe?g|png)$/i.test(f) || SKIP.test(f)) continue;
    if (await mark(path.join(dir, f), path.join(dir, f))) n++;
  }
  console.log(`Watermarked ${n} images`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
