import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
const pack=JSON.parse(read('data/x-sightings.json')), rows=pack.sightings;
// Source evidence pins are separate from the README generator.
const digest = value => createHash('sha256').update(value).digest('hex');
const evidence = JSON.parse(read('scripts/source-checks.json'));
const video = read('scripts/x153-media.json');
assert.equal(digest(video),'6ac916a366cddc03a9af80030fb3ae4a1f89145c15977d11e3f17314493c62fe');
assert.deepEqual(rows.map(c=>c.id),Object.keys(evidence));
assert.equal(pack.breakdown.original_prompts,23);
for (const c of rows) {
 assert.deepEqual([c.sourceUrl,c.postedAt,c.category,c.techStack,c.thumbnail,digest(c.promptHint),c.mediaType],evidence[c.id],c.id+' differs from the reviewed post');
}
assert.equal(rows.filter(c=>c.sourceRole==='opus-5-6-ga').length,192);
assert.deepEqual(pack.breakdown,{post_launch_ga:201,official_claudeai:9,community_post_launch_ga:192,visual_r2_webp:201,categories:7,original_prompts:23});
assert.equal(new Set(rows.map(c=>c.category)).size,7);
assert.deepEqual(pack.prompt_replies,{
  "x-617": "https://x.com/mika_systems/status/2135398957144563842",
  "x-618": "https://x.com/0xMitto/status/2135384828975382656",
  "x-620": "https://x.com/azygod/status/2135382734008660372",
  "x-624": "https://x.com/mayank0324/status/2135356683329397234"
});
for (const [id, url] of Object.entries(pack.prompt_replies)) {
 const c=rows.find(c=>c.id===id);
 assert(c.promptHint && url.startsWith('https://x.com/'+c.authorHandle.slice(1)+'/status/'));
 assert(read('prompts/'+id+'.md').includes(']('+url+')'));
}
// Any change to the previously reviewed rows must be explicitly reconciled.
// The five replacement previews and one leading space are the only approved legacy field changes.
const legacyImages = {
  "x-104": "https://cdn.beatapi.io/prompt-gallery/claude-opus-5-6/x-104-12e37e479aa2.webp",
  "x-120": "https://cdn.beatapi.io/prompt-gallery/claude-opus-5-6/x-120-5beb9e669e3d.webp",
  "x-159": "https://cdn.beatapi.io/prompt-gallery/claude-opus-5-6/x-159-9babf2be9bad.webp",
  "x-237": "https://cdn.beatapi.io/prompt-gallery/claude-opus-5-6/x-237-daa1e211d89b.webp",
  "x-253": "https://cdn.beatapi.io/prompt-gallery/claude-opus-5-6/x-253-8c39e0cbccec.webp"
};
const historical = rows.slice(0,151).map(c => {
 if (legacyImages[c.id]) return {...c, thumbnail:legacyImages[c.id]};
 if (c.id==='x-291') {
  assert.equal(c.promptHint.length,88);
  assert.equal(c.promptHint.charCodeAt(0),32);
  return {...c,promptHint:c.promptHint.slice(1)};
 }
 return c;
});
assert.equal(digest(JSON.stringify(rows.slice(0,151))),'42cbb3bbbee8d5cbff960bdcd021d31ef2a090c1909b13dcaf8f474af24f4a77');
assert.equal(digest(JSON.stringify(rows.slice(151))),'3936ab0e9b7940fc7fcf79c0a975d18c91b6896ea6a2f8b43142ddb5635a88eb');
assert.equal(digest(JSON.stringify(pack.prompt_sources)),'3b5c00a99192e62738b48680175330143340d1255c20db9b2aef55b2ec34d733');
assert.equal(digest(JSON.stringify(historical)),'7a399c1562981f1ee89b911fb72a7af65f92fe1c4d3208df00680a35b4d727c3');
assert.deepEqual(rows.slice(151).map(c=>c.id),Array.from({length:50},(_,i)=>'x-'+(615+i)));
for (const c of rows) {
 for (const field of ['title','titleZh','titleJa','titleKo','summaryEn','summaryZh','summaryJa','summaryKo']) assert(c[field].trim());
 assert.equal(c.sourceRole,c.authorHandle.toLowerCase()==='@claudeai'?'opus-5-6-official':'opus-5-6-ga');
}
const sources=pack.prompt_sources;
assert.equal(Object.keys(sources).length,25);
assert.equal(Object.values(sources).filter(x=>x.copyable && x.availability==='online-at-review').length,22);
assert.equal(sources['x-286'].availability,'archive-only');
assert.equal(sources['x-622'].url,'https://x.com/ImaginzeRoblox/status/2135370855979061561');
assert.equal(sources['x-652'].kind,'video-multiturn');
assert(rows.find(c=>c.id==='x-621').promptHint.includes('@viktor_com  year'));
assert.equal(rows.find(c=>c.id==='x-286').promptHint,'build a cool infinite canvas ADE.');
for (const c of rows) {
 const src=sources[c.id];
 assert.equal(!!src?.copyable,!!c.promptHint);
 if (!src) continue;
 if(c.id!=='x-622') assert.equal(src.url,pack.prompt_replies[c.id]||c.sourceUrl);
 const detail=read('prompts/'+c.id+'.md');
 if (['x-286','x-622','x-650','x-652'].includes(c.id)) {
  for (const value of [src.notes.en,src.notes.zh,src.url]) assert(detail.includes(value));
 }
 if(!src.copyable) assert(!detail.includes('~~~text'));
}
const filmed=rows.find(c=>c.id==='x-153');
assert.equal(filmed.promptHint,JSON.parse(video).transcript);
assert.equal(filmed.sourceUrl,JSON.parse(video).post);
assert(!/46[.,]5|Canvas/i.test(JSON.stringify(rows.find(c=>c.id==='x-307'))));
assert(!rows.find(c=>c.id==='x-220').summaryKo.includes('두 도시'));
assert.equal(rows.length,pack.total_count);
assert.equal(rows.length,201);
assert.equal(rows.filter(c=>c.promptHint).length,23);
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
 assert.equal(s.split('\n')[2],lang==='README.md'?"# Claude Opus 5.6 Prompts & API Gallery \u2014 201 Verified Official & Community Showcases (BeatAPI)":"# Claude Opus 5.6 提示词与 API 画廊 — 201 个已核实来源的官方与社区作品（BeatAPI）");
 assert(s.includes('200+') && s.includes('201') && s.includes('192') && s.includes('23'));
 assert.equal((s.split('\n')[4].match(/\]\(/g)||[]).length,2);
 const index = s.split('\n')[8];
 assert.equal(index.match(/#original-prompt--原提示词/g).length,23);
 for(const c of rows) assert.equal(index.includes('./prompts/'+c.id+'.md#original-prompt--原提示词'),!!c.promptHint);
 for(const category of new Set(rows.map(c=>c.category))) {
  assert(s.includes('](#'+category+')') && s.includes('<a id="'+category+'"></a>'));
 }
 assert(s.includes(lang==='README.md'?'22 online and one from a saved copy':'22 段在核查时可在线核对，1 段仅能核对原帖存档'));
 assert(index.includes(lang==='README.md'?'(saved copy)':'（存档）'));
 for(const id of ['x-622','x-652']) assert(s.split('\n')[10].includes('./prompts/'+id+'.md'));
 const sections=[s.split('<table>')[0],s.split('</table>').at(-1)];
 for(const part of sections) {
  for(const repo of ['claude-opus-5-6-api','claude-opus-5-6-mcp','n8n-nodes-claude-opus-5-6'])
   assert(part.includes('(https://github.com/BeatAPI/'+repo+')'), lang+' missing '+repo);
  for(const path of ['api','prompts'])
   assert(part.includes('https://beatapi.io/claude-opus-5-6-'+path+'?utm_source=github&utm_medium=referral&utm_campaign=awesome-opus-5-6-videos'));
 }
 const locales = sections[0].split('\n').find(line => line.includes('[中文画廊]'));
 assert(locales, lang+' missing gallery navigation');
 for (const [prefix, label] of [['', 'English gallery'], ['/zh', '中文画廊'], ['/ja', '日本語の作例集'], ['/ko', '한국어 갤러리']]) {
  const url = 'https://beatapi.io'+prefix+'/claude-opus-5-6-prompts?utm_source=github&utm_medium=referral&utm_campaign=awesome-opus-5-6-videos';
  assert(locales.includes('['+label+']('+url+')'), lang+' missing '+label);
 }
 for(const url of s.match(/https:\/\/(?:docs\.)?beatapi\.io\/[^")]+/g))
  assert(url.replaceAll('&amp;','&').endsWith('?utm_source=github&utm_medium=referral&utm_campaign=awesome-opus-5-6-videos'),url);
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
