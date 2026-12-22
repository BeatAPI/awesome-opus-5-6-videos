import { access, readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const BLOCKLIST = [
  'fal.ai', 'kie.ai', 'replicate.com', 'openrouter', 'cometapi', 'evolink',
  'gptproto', 'seedrouter', 'apiyi', '4sapi', 'teamorouter', 'apimaster',
  'anyrouter', 'vercel ai gateway', 'ai-gateway.vercel', 'orcarouter', 'apimart',
  'together.ai', 'siliconflow', 'novita.ai', 'aimlapi', 'poe.com', '302.ai', 'yunwu',
  'reddit.com', 'redd.it', 'shields.io',
];
// Decoded at runtime so regression guard literals never appear verbatim in source
const STALE_PATTERNS = [
  'Y29taW5nIHNvb24=',
  'dW5hbm5vdW5jZWQ=',
  'dW5jb25maXJtZWQ=',
  'bW9kZWwgaWRzIHBlbmRpbmc=',
  'bW9kZWwgaWQgcGVuZGluZw==',
  'cHJlcGFyZSBvbiBvcHVzLTUtNQ==',
  'Y2hhdC1hcGkvY2xhdWRlLW9wdXMtNS02',
  'dGV4dC1hcGkvY2xhdWRlL21lc3NhZ2Vz',
  'cHJpY2luZy5tZA==',
].map((b64) => Buffer.from(b64, 'base64').toString('utf8'));

const ALLOWED_BEATAPI_PREFIXES = [
  'https://beatapi.io/claude-opus-5-6-api',
  'https://beatapi.io/claude-sonnet-5-6-api',
  'https://beatapi.io/zh/claude-opus-5-6-api',
  'https://beatapi.io/claude-opus-5-5-api',
  'https://beatapi.io/claude-opus-5-6-prompts',
  'https://beatapi.io/zh/claude-opus-5-6-prompts',
  'https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5',
  'https://beatapi.io/blog/claude-opus-5-6-release-date',
  'https://beatapi.io/muse-video-2-api',
  'https://beatapi.io/muse-image-2-api',
  'https://beatapi.io/pricing',
  'https://docs.beatapi.io/api-reference/text-api/claude-messages',
  'https://docs.beatapi.io/api-reference/video-api/muse-video-2',
  'https://docs.beatapi.io/api-reference/image-api/muse-image-2',
  'https://docs.beatapi.io/text-api',
  'https://cdn.beatapi.io/prompt-gallery/claude-opus-5-6/',
  'https://direct.beatapi.io',
  'https://api.beatapi.io',
];

let errors = 0;
try {
  await access(join(root, 'data/cases.json'));
  console.error('ERROR: legacy data/cases.json still exists!');
  errors++;
} catch {}

await access(join(root, 'assets/readme-hero.webp'));

const files = ['README.md', 'README.zh-CN.md', 'CONTRIBUTING.md', 'data/x-sightings.json', 'prompts/README.md'];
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
  for (const stale of STALE_PATTERNS) {
    if (low.includes(stale)) {
      console.error(`STALE PRE-LAUNCH TERM in ${rel}: ${stale}`);
      errors++;
    }
  }
  const urlRe = /https?:\/\/[^\s)"'<>`]+/g;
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
if (sightings.length !== 201) {
  console.error(`Expected 201 cases, got ${sightings.length}`);
  errors++;
}
const gaCount = sightings.filter((s) => s.release_phase === 'post-launch-ga').length;
const offCount = sightings.filter((s) => s.source_role === 'opus-5-6-official').length;
const preCount = sightings.filter((s) => s.release_phase === 'pre-launch-archive').length;
if (gaCount !== 102 || offCount !== 16 || preCount !== 99) {
  console.error(`Unexpected phase split: ga=${gaCount}, official=${offCount}, pre=${preCount}`);
  errors++;
}
const visualItems = sightings.filter((s) => Boolean(s.media_preview_url));
const textItems = sightings.filter((s) => !s.media_preview_url);
if (visualItems.length !== 189 || textItems.length !== 12) {
  console.error(`Expected 189 visual + 12 text cases, got ${visualItems.length} + ${textItems.length}`);
  errors++;
}
for (const s of visualItems) {
  if (!s.media_preview_url.startsWith('https://cdn.beatapi.io/prompt-gallery/claude-opus-5-6/') || !s.media_preview_url.endsWith('.webp')) {
    console.error(`Invalid R2 WebP URL on ${s.id}: ${s.media_preview_url}`);
    errors++;
  }
}
const categories = new Set(sightings.map((s) => s.category));
if (categories.size !== 11) {
  console.error(`Expected 11 categories, got ${categories.size}`);
  errors++;
}
if (promptFiles.length !== 201) {
  console.error(`Expected 201 detail pages in prompts/, got ${promptFiles.length}`);
  errors++;
}
if (errors > 0) process.exit(1);
console.log(
  `VALIDATE PASS: ${files.length} files, ${sightings.length} Opus 5.6 cases (${gaCount} GA incl. ${offCount} @claudeai official + ${preCount} archive; ${visualItems.length} R2 WebP + ${textItems.length} text; ${categories.size} categories), 0 blocklist/stale hits.`
);
