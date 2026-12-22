import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const pack=JSON.parse(read('data/x-sightings.json')), rows=pack.sightings;
assert.equal(rows.length,pack.total_count);
assert.equal(rows.length,151);
assert.equal(rows.filter(c=>c.promptHint).length,11);
assert.equal(rows.filter(c=>c.sourceRole==='opus-5-6-official').length,9);
assert.equal(readdirSync(new URL('../prompts/',import.meta.url)).filter(x=>x.endsWith('.md')).length,rows.length);
for(const key of ['id','sourceUrl','thumbnail']) assert.equal(new Set(rows.map(c=>c[key])).size,rows.length);
for(const c of rows) {
 assert.match(c.id,/^x-\d+$/);
 assert.match(c.sourceUrl,/^https:\/\/x\.com\/\w+\/status\/\d+$/);
 assert.equal(c.authorHandle,'@'+c.sourceUrl.split('/')[3]);
 const id=BigInt(c.sourceUrl.split('/').at(-1));
 assert(id>2135097185549070631n);
 assert.equal(new Date(Number(id>>22n)+1288834974657).toISOString(),c.postedAt);
 assert.equal(c.postedAt.slice(0,10),c.postedDate);
 assert.match(c.postedDate,/^2026-12-2[12]$/);
 assert.equal(c.releasePhase,'post-launch-ga');
 assert.match(c.thumbnail,/^https:\/\/cdn\.beatapi\.io\/prompt-gallery\/claude-opus-5-6\/x-\d+-[a-f0-9]{12}\.webp$/);
 assert.notEqual(c.promptHint,c.summaryEn);
 const page=read('prompts/'+c.id+'.md');
 for(const s of [c.sourceUrl,c.thumbnail,c.summaryEn,c.summaryZh,'/claude-opus-5-6-api?utm_source=github','/claude-opus-5-6-prompts?utm_source=github']) assert(page.includes(s));
}
for(const lang of ['README.md','README.zh-CN.md']) {
 const s=read(lang);
 assert.equal(s.match(/<td /g).length,rows.length);
 assert(!/duet|archive|stealth|opus-5-5|reddit|openrouter/i.test(s));
 for(const c of rows) assert(s.includes(c.thumbnail)&&s.includes('./prompts/'+c.id+'.md'));
}
console.log('Verified '+rows.length+' source-linked pages and both grids');
