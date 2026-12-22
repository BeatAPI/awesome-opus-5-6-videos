import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const pack=JSON.parse(read('data/x-sightings.json')), rows=pack.sightings;
// Independent review ledger. Never derive these pins in the README generator.
const digest = value => createHash('sha256').update(value).digest('hex');
const evidence = JSON.parse(read('scripts/source-checks.json'));
const video = read('scripts/x153-media.json');
assert.equal(digest(video),'6ac916a366cddc03a9af80030fb3ae4a1f89145c15977d11e3f17314493c62fe');
assert.deepEqual(rows.map(c=>c.id),Object.keys(evidence));
assert.equal(pack.breakdown.original_prompts,12);
for (const c of rows) {
 assert.deepEqual([c.sourceUrl,c.postedAt,c.category,c.techStack,c.thumbnail,digest(c.promptHint),c.mediaType],evidence[c.id],c.id+' differs from the reviewed post');
}
const filmed=rows.find(c=>c.id==='x-153');
assert.equal(filmed.promptHint,JSON.parse(video).transcript);
assert.equal(filmed.sourceUrl,JSON.parse(video).post);
assert(!/46[.,]5|Canvas/i.test(JSON.stringify(rows.find(c=>c.id==='x-307'))));
assert(!rows.find(c=>c.id==='x-220').summaryKo.includes('두 도시'));
assert.equal(rows.length,pack.total_count);
assert.equal(rows.length,151);
assert.equal(rows.filter(c=>c.promptHint).length,12);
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
 const sections=[s.split('<table>')[0],s.split('</table>').at(-1)];
 for(const part of sections) {
  for(const repo of ['claude-opus-5-6-api','claude-opus-5-6-mcp','n8n-nodes-claude-opus-5-6'])
   assert(part.includes('(https://github.com/BeatAPI/'+repo+')'), lang+' missing '+repo);
  for(const path of ['api','prompts'])
   assert(part.includes('https://beatapi.io/claude-opus-5-6-'+path+'?utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos'));
 }
 const locales = sections[0].split('\n').find(line => line.includes('[中文画廊]'));
 assert(locales, lang+' missing gallery navigation');
 for (const [prefix, label] of [['', 'English gallery'], ['/zh', '中文画廊'], ['/ja', '日本語の作例集'], ['/ko', '한국어 갤러리']]) {
  const url = 'https://beatapi.io'+prefix+'/claude-opus-5-6-prompts?utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos';
  assert(locales.includes('['+label+']('+url+')'), lang+' missing '+label);
 }
 for(const url of s.match(/https:\/\/(?:docs\.)?beatapi\.io\/[^")]+/g))
  assert(url.replaceAll('&amp;','&').endsWith('?utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos'),url);
 assert.equal(s.match(/<td /g).length,rows.length);
 assert(!/duet|archive|stealth|opus-5-5|reddit|openrouter/i.test(s));
 for(const c of rows) assert(s.includes(c.thumbnail)&&s.includes('./prompts/'+c.id+'.md'));
}
for(const [id,tags] of Object.entries({
 120:['FreeCAD'],220:['Blender'],254:[],270:[],275:['Blender'],496:[],188:[],307:[],384:['Blender','Unreal Engine'],
 252:[],271:[],286:[],245:[],168:[],454:['Blender'],596:[]
})) assert.deepEqual(rows.find(c=>c.id==='x-'+id).techStack,tags,'x-'+id);
assert.match(rows.find(c=>c.id==='x-289').thumbnail,/x-289-a4ec500553bf\.webp$/);
for(const c of rows) {
 const body=read('prompts/'+c.id+'.md');
 assert.equal(body.includes('Tools credited by the creator'),c.techStack.length>0);
 assert(body.includes('Creator-reported project'));
 if(c.promptHint) assert(body.includes('~~~text\n'+c.promptHint+'\n~~~'));
}
console.log('Verified '+rows.length+' source-linked pages and both grids');
