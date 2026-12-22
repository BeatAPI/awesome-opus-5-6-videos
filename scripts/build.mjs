import { mkdir, readFile, writeFile, readdir, unlink } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const pack = JSON.parse(await readFile(new URL('data/x-sightings.json',root), 'utf8'));
const cases = pack.sightings;
const check = process.argv.includes('--check');
const campaign = '?utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos';
const site = 'https://beatapi.io';
const path = '/claude-opus-5-6-prompts';
const api = site + '/claude-opus-5-6-api' + campaign;
const gallery = site + path + campaign;
const siblings = '[API starter](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6)';
const groups = {
 '3d-webgpu': ['3D Projects', '3D 作品'],
 'physics-simulation': ['Physics simulation','物理模拟'],
 'svg-motion-film': ['Code Art & Animation','代码艺术与动画'],
 'frontend-ui-design': ['Frontend UI','前端界面'],
 'coding-agent': ['Coding agents and automation','编程代理与自动化'],
 'interactive-apps-games': ['Interactive apps and games','互动应用与游戏'],
 'docs-research-dataviz': ['Data visualization','数据可视化'],
};
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const promptCount = cases.filter(c => c.promptHint).length;
function cta(zh) {
 return zh ? '[浏览全部作品]('+gallery+') · [调用 Claude Opus 5.6 API]('+api+')' : '[Explore the gallery]('+gallery+') · [Try the Claude Opus 5.6 API]('+api+')';
}
function readme(zh) {
 const text=(en,cn)=>zh?cn:en;
 const n=cases.length;
 const lines=[
 '<p align="center"><a href="'+esc(gallery)+'"><img src="./assets/readme-hero.webp" width="100%" alt="Claude Opus 5.6 · BeatAPI" /></a></p>',
 text('# Claude Opus 5.6 Prompts & API Gallery — '+n+' Verified Official & Community Showcases (BeatAPI)', '# Claude Opus 5.6 提示词与 API 画廊 — '+n+' 个已核实来源的官方与社区作品（BeatAPI）'),
 cta(zh)+' · [Sonnet 5.6 API]('+site+'/claude-sonnet-5-6-api'+campaign+') · ['+text('Messages docs','调用文档')+'](https://docs.beatapi.io/api-reference/text-api/claude-messages'+campaign+') · ['+text('Pricing','价格')+']('+site+'/pricing'+campaign+') · ['+text('Release guide','发布说明')+']('+site+'/blog/claude-opus-5-6-release-date'+campaign+')',
 text('[中文说明](./README.zh-CN.md)','[English README](./README.md)')+' · [English gallery]('+gallery+') · [中文画廊]('+site+'/zh'+path+campaign+') · [日本語の作例集]('+site+'/ja'+path+campaign+') · [한국어 갤러리]('+site+'/ko'+path+campaign+')',
 siblings,
 text('Click a preview for the project and its original X post. '+promptCount+' entries include the creator’s verbatim prompt (11 in post text, one on video). Verification covers the source and attribution. We did not rerun the projects.', '点击预览图查看作品和作者的 X 原帖。其中 '+promptCount+' 个作品附作者公开的提示词原文，11 条来自正文，1 条来自视频。核验范围为原帖及作品归属，未重新运行项目。'),
 text('Opus 5.6 costs **$1.40 input / $7.00 output per million tokens** on BeatAPI, 65% below the standard Anthropic rate as of December 22, 2026.', '截至 2026 年 12 月 22 日，BeatAPI 上的 Opus 5.6 每百万 token **输入 $1.40，输出 $7.00**，比 Anthropic 标准价省 65%。'),
 Object.entries(groups).map(([k,v])=>'['+text(...v)+' ('+cases.filter(c=>c.category===k).length+')](#'+k+')').join(' · ')
 ];
 for(const [k,v] of Object.entries(groups)) {
  const rows=cases.filter(c=>c.category===k);
  lines.push('<a id="'+k+'"></a>','## '+text(...v));
  const table=['<table>'];
  for(let i=0;i<rows.length;i+=3) {
   table.push('<tr>');
   for(const c of rows.slice(i,i+3)) {
    const title=esc(text(c.title,c.titleZh)), href='./prompts/'+c.id+'.md';
    table.push('<td width="33%" valign="top"><a href="'+href+'"><img src="'+c.thumbnail+'" width="100%" alt="'+title+'" /><br /><b>'+title+'</b></a><br /><a href="'+c.sourceUrl+'">'+c.authorHandle+'</a>'+(c.promptHint?text(' · Prompt',' · 附提示词'):'')+'</td>');
   }
   table.push('</tr>');
  }
  table.push('</table>');lines.push(table.join('\n'));
 }
 return lines.concat(cta(zh), siblings).join('\n\n')+'\n';
}
async function emit(file,body) {
 const dest=new URL(file,root);
 if(check) {
  if(await readFile(dest,'utf8')!==body) throw Error('Outdated '+file);
 } else await writeFile(dest,body);
}
if(!check) await mkdir(new URL('prompts/',root),{recursive:true});
const expected=new Set(cases.map(c=>c.id+'.md'));
for(const name of await readdir(new URL('prompts/',root))) {
 if(!/^x-\d+\.md$/.test(name)||expected.has(name)) continue;
 if(check) throw Error('Obsolete '+name);
 await unlink(new URL('prompts/'+name,root));
}
for(const c of cases) {
 const prompt=c.promptHint?'~~~text\n'+c.promptHint+'\n~~~':'No verbatim prompt is quoted here. · 未收录完整提示词原文。';
 await emit('prompts/'+c.id+'.md',['# '+c.title+' · '+c.titleZh,'['+c.authorHandle+']('+c.sourceUrl+') · '+c.postedDate+' UTC · Claude Opus 5.6','Creator-reported project, not independently rerun. · 作品由作者自述，未独立复跑。',...(c.techStack.length?['Tools credited by the creator · 作者注明的工具 — '+c.techStack.join(', ')]:[]),'[!['+c.title+']('+c.thumbnail+')]('+c.sourceUrl+')',c.summaryEn,c.summaryZh,'## Original prompt · 原提示词',...(c.id==='x-153'?['Transcribed from the Prompt field in the original video at 0.5 and 1.5 seconds. · 逐字转录自原视频 0.5 秒和 1.5 秒的 Prompt 栏。']:[]),prompt,'[Gallery index](../README.md) · [中文目录](../README.zh-CN.md)',cta(false)].join('\n\n')+'\n');
}
await emit('README.md',readme(false));
await emit('README.zh-CN.md',readme(true));
