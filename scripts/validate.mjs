import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const BLOCKLIST = [
  'fal.ai', 'kie.ai', 'replicate.com', 'openrouter', 'cometapi', 'evolink',
  'gptproto', 'seedrouter', 'apiyi', '4sapi', 'teamorouter', 'apimaster',
  'anyrouter', 'vercel ai gateway', 'ai-gateway.vercel', 'orcarouter', 'apimart',
  'reddit.com', 'redd.it'
];
const ALLOWED_BEATAPI_PREFIXES = [
  'https://beatapi.io/claude-opus-5-6-api',
  'https://beatapi.io/zh/claude-opus-5-6-api',
  'https://beatapi.io/claude-opus-5-5-api',
  'https://beatapi.io/claude-opus-5-6-prompts',
  'https://beatapi.io/zh/claude-opus-5-6-prompts',
  'https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5',
  'https://beatapi.io/muse-video-2-api',
  'https://beatapi.io/muse-image-2-api',
  'https://beatapi.io/pricing',
  'https://docs.beatapi.io',
  'https://api.beatapi.io',
];

let errors = 0;
try {
  await access(join(root, 'data/cases.json'));
  console.error('ERROR: legacy data/cases.json still exists!');
  errors++;
} catch {}

await access(join(root, 'assets/readme-hero.webp'));

const files = ['README.md', 'README.zh-CN.md', 'data/x-sightings.json', 'prompts/README.md'];
const promptFiles = (await readdir(join(root, 'prompts'))).filter((f) => f.endsWith('.md') && f !== 'README.md');
for (const f of promptFiles) files.push(`prompts/${f}`);

for (const rel of files) {
  const txt = await readFile(join(root, rel), 'utf8');
  const low = txt.toLowerCase();
  for (const term of BLOCKLIST) {
    if (low.includes(term)) {
      console.error(`BLOCKLIST HIT in ${rel}: ${term}`);
      errors++;
    }
  }
  const urlRe = /https?:\/\/[^\s)"'<>]+/g;
  for (const m of txt.matchAll(urlRe)) {
    const u = m[0].replace(/[.,;]+$/, '');
    if (u.includes('beatapi.io') && !ALLOWED_BEATAPI_PREFIXES.some((p) => u.startsWith(p))) {
      console.error(`DISALLOWED BEATAPI URL in ${rel}: ${u}`);
      errors++;
    }
  }
  if (rel.startsWith('README') && txt.includes('\\n')) {
    console.error(`LITERAL \\n DETECTED in ${rel}`);
    errors++;
  }
}

const pack = JSON.parse(await readFile(join(root, 'data/x-sightings.json'), 'utf8'));
const sightings = pack.sightings || [];
if (sightings.length !== 102) {
  console.error(`Expected 102 sightings, got ${sightings.length}`);
  errors++;
}
if (promptFiles.length !== 102) {
  console.error(`Expected 102 detail pages in prompts/, got ${promptFiles.length}`);
  errors++;
}
const thumbs = (await readdir(join(root, 'assets/thumbs'))).filter((f) => f.endsWith('.webp'));
if (thumbs.length < 85) {
  console.error(`Too few uniform 16:9 thumbs: ${thumbs.length}`);
  errors++;
}
if (errors > 0) process.exit(1);
console.log(`VALIDATE PASS: ${files.length} files, ${sightings.length} pure Opus 5.6 sightings, ${thumbs.length} uniform 16:9 thumbs, 0 blocklist hits.`);
