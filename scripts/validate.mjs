import { readFile, readdir } from 'node:fs/promises';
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
  'https://media.beatapi.io/',
  'https://cdn.beatapi.io/',
];

const files = [
  'README.md',
  'README.zh-CN.md',
  'data/cases.json',
  'data/x-sightings.json',
  'prompts/README.md',
];
const promptFiles = (await readdir(join(root, 'prompts'))).filter((f) => f.endsWith('.md') && f !== 'README.md');
for (const f of promptFiles) files.push(`prompts/${f}`);

let errors = 0;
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
  if (rel.endsWith('.md') && txt.includes('\\n')) {
    // Allow escaped \n only inside code fences? check README
    if (rel.startsWith('README')) {
      console.error(`LITERAL \\n DETECTED in ${rel}`);
      errors++;
    }
  }
}

const cases = JSON.parse(await readFile(join(root, 'data/cases.json'), 'utf8'));
const sightings = JSON.parse(await readFile(join(root, 'data/x-sightings.json'), 'utf8')).sightings;
if (cases.length !== 60) {
  console.error(`Expected 60 baseline cases, got ${cases.length}`);
  errors++;
}
if (sightings.length !== 26) {
  console.error(`Expected 26 X sightings, got ${sightings.length}`);
  errors++;
}
if (errors > 0) {
  process.exit(1);
}
console.log(`VALIDATE PASS: ${files.length} files, 26 X sightings, 60 live baselines, 0 blocklist hits, 0 disallowed URLs.`);
