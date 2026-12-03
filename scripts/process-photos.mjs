import { readdir, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const rawDirectory = path.join(root, "photos", "raw");
const readyDirectory = path.join(root, "photos", "ready");
const supportedExtensions = new Set([".jpg", ".jpeg"]);

await mkdir(readyDirectory, { recursive: true });
const files = (await readdir(rawDirectory, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && supportedExtensions.has(path.extname(entry.name).toLowerCase()))
  .map((entry) => entry.name)
  .sort((a, b) => a.localeCompare(b, "en"));

if (files.length === 0) {
  throw new Error(`No JPG/JPEG source photos found in ${rawDirectory}`);
}

for (const [index, file] of files.entries()) {
  const output = path.join(readyDirectory, `photo-${String(index + 1).padStart(2, "0")}.webp`);
  await sharp(path.join(rawDirectory, file))
    .rotate()
    .resize(1280, 1600, {
      fit: "contain",
      background: "#F8F6F1",
      withoutEnlargement: true,
    })
    .linear(1.01, -1)
    .webp({ quality: 82 })
    .toFile(output);
  console.log(`Processed ${file} -> ${path.basename(output)}`);
}

console.log(`Processed ${files.length} photo(s).`);
