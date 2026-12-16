import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const BLOCKLIST = [
  'fal.ai', 'kie.ai', 'replicate.com', 'openrouter', 'cometapi', 'evolink',
  'gptproto', 'seedrouter', 'apiyi', '4sapi', 'teamorouter', 'apimaster',
  'anyrouter', 'vercel ai gateway', 'ai-gateway.vercel', 'orcarouter', 'apimart',
  'reddit.com', 'redd.it'
];
const ALLOWED_BEATAPI_PREFIXES = [
  'https://beatapi.io/claude-opus-5-5-api',
  'https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5',
  'https://beatapi.io/pricing',
  'https://docs.beatapi.io',
  'https://api.beatapi.io',
];

let errors = 0;

// Ensure old 60-case baseline file is gone
try {
  await access(join(root, 'data/cases.json'));
  console.error('ERROR: legacy data/cases.json still exists!');
  errors++;
} catch {}

// Ensure hero cover exists
try {
  await access(join(root, 'assets/readme-hero.webp'));
} catch {
  console.error('ERROR: assets/readme-hero.webp missing!');
  errors++;
}

const files = ['README.md', 'README.zh-CN.md', 'data/x-sightings.json', 'prompts/README.md'];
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
  console.error(`Expected 102 pure Opus 5.6 sightings, got ${sightings.length}`);
  errors++;
}
const nonUnconfirmed = sightings.filter((s) => s.status !== 'community-reported-unconfirmed');
if (nonUnconfirmed.length > 0) {
  console.error(`Found ${nonUnconfirmed.length} entries not labeled community-reported-unconfirmed`);
  errors++;
}
const badPostUrls = sightings.filter((s) => !String(s.post_url || '').startsWith('https://x.com/'));
if (badPostUrls.length > 0) {
  console.error(`Found ${badPostUrls.length} entries with non-x.com post_url`);
  errors++;
}

if (errors > 0) process.exit(1);
console.log(`VALIDATE PASS: ${files.length} files, ${sightings.length} pure Opus 5.6 sightings (0 legacy baselines, 0 blocklist hits, 0 disallowed URLs).`);
