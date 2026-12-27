// Downloads the two sprite sheets the UI needs from nipperlug.com.
// They are not committed to git (see .gitignore), so run this after cloning.
// Usage: node scripts/fetch-assets.mjs   (or: npm run fetch-assets)
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const FILES = [
  ['https://nipperlug.com/images/skills/spritesheet.webp', 'public/assets/skills/spritesheet.webp'],
  ['https://nipperlug.com/images/classes/class_icons_spritesheet.webp', 'public/assets/classes/class_icons_spritesheet.webp'],
];

for (const [url, dest] of FILES) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  await mkdir(join(root, dirname(dest)), { recursive: true });
  await writeFile(join(root, dest), data);
  console.log(`saved ${dest} (${data.length} bytes)`);
}

console.log('\nDone. Sounds are optional: put skill_<ID>.ogg files in public/SkillSounds/ (see README.txt there).');
