import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const pack = JSON.parse(await readFile(new URL('data/x-sightings.json',root), 'utf8'));
const cases = pack.sightings;
const check = process.argv.includes('--check');
const campaign = '?utm_source=github&utm_medium=referral&utm_campaign=awesome-opus-5-6-videos';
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
// Add layout opportunities without changing the copied author handle.
const wrap = value => esc(value).replace(/[@A-Za-z0-9_]{9,}/g,
 word => word.match(/.{1,6}/g).join('<wbr>'));
const sources = pack.prompt_sources;
function attribution(id) {
 const { notes, url } = sources[id];
 const label = id === 'x-622' ? 'Four prompt images · 四图原文' : 'Original post · 作者原帖';
 return notes.en+' '+notes.zh+' ['+label+']('+url+')';
}
const prompts = cases.filter(c => c.promptHint);
const replies = pack.prompt_replies;
const promptCount = prompts.length;
const official = cases.filter(c => c.sourceRole === 'opus-5-6-official').length;
const frozen = ["# Claude Opus 5.6 Prompts & API Gallery — 201 Verified Official & Community Showcases (BeatAPI)", "# Claude Opus 5.6 提示词与 API 画廊 — 201 个已核实来源的官方与社区作品（BeatAPI）"];
if (cases.length !== 201 || promptCount !== 23 || official !== 9) throw Error('Insufficient verified projects');
for (const [idx, file] of ['README.md','README.zh-CN.md'].entries()) {
 const current = await readFile(new URL(file, root), 'utf8');
 if (current.split('\n')[2] !== frozen[idx]) throw Error('Review frozen title before building '+file);
}
function cta(zh) {
 return zh ? '[浏览全部作品]('+gallery+') · [调用 Claude Opus 5.6 API]('+api+')' : '[Explore the gallery]('+gallery+') · [Try the Claude Opus 5.6 API]('+api+')';
}
function mainCta(zh) {
 return zh ? '[调用 Claude Opus 5.6 API]('+api+') · [浏览全部作品]('+gallery+')' : '[Try the Claude Opus 5.6 API]('+api+') · [Explore the gallery]('+gallery+')';
}
function readme(zh) {
 const text=(en,cn)=>zh?cn:en;
 const n=cases.length;
 const lines=[
 '<p align="center"><a href="'+esc(api)+'"><img src="./assets/readme-hero.webp" width="100%" alt="Claude Opus 5.6 · BeatAPI" /></a></p>',
 frozen[Number(zh)],
 mainCta(zh),
 text('**200+ projects** · '+n+' in this repository ('+official+' official, '+(n-official)+' community). **'+promptCount+' verbatim prompts** from the creators. We verified 22 online and one from a saved copy of the original post. Click a preview for the project and its original X post. We checked attribution and did not rerun the projects.', '**200+ 件作品** · 本仓库现收录 '+n+' 件（官方 '+official+' 件，社区 '+(n-official)+' 件），其中 **'+promptCount+' 件附作者公开的提示词原文**。其中 22 段在核查时可在线核对，1 段仅能核对原帖存档。点击预览图查看详情和 X 原帖。已核对出处与作者，未复跑项目。'),
 text('**Copy a prompt**','**直接查看原文**')+' · '+prompts.map(c=>'['+text(c.shortTitle,c.shortTitleZh)+(c.id==='x-286'?text(' (saved copy)','（存档）'):'')+'](./prompts/'+c.id+'.md#original-prompt--原提示词)').join(' · '),
 text('Other sources · [Four prompt images](./prompts/x-622.md) · [Multi-turn video with photos](./prompts/x-652.md)', '其他来源 · [四图提示词](./prompts/x-622.md) · [含照片的多轮对话视频](./prompts/x-652.md)'),
 text('[中文说明](./README.zh-CN.md)','[English README](./README.md)')+' · [English gallery]('+gallery+') · [中文画廊]('+site+'/zh'+path+campaign+') · [日本語の作例集]('+site+'/ja'+path+campaign+') · [한국어 갤러리]('+site+'/ko'+path+campaign+')',
 siblings,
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
    table.push('<td width="33%" valign="top"><a href="'+href+'"><img src="'+c.thumbnail+'" width="100%" alt="'+title+'" /><br /><b>'+wrap(text(c.title,c.titleZh))+'</b></a><br /><a href="'+c.sourceUrl+'">'+wrap(c.authorHandle)+'</a>'+(c.promptHint?text(' · Prompt',' · 附提示词'):'')+'</td>');
   }
   table.push('</tr>');
  }
  table.push('</table>');lines.push(table.join('\n'));
 }
 return lines.concat(mainCta(zh), '[Sonnet 5.6 API]('+site+'/claude-sonnet-5-6-api'+campaign+') · ['+text('Messages docs','调用文档')+'](https://beatapi.io/docs/api-reference/text-api/claude-messages'+campaign+') · ['+text('Pricing','价格')+']('+site+'/pricing'+campaign+') · ['+text('Release guide','发布说明')+']('+site+'/blog/claude-opus-5-6-release-date'+campaign+')', siblings).join('\n\n')+'\n';
}
async function emit(file,body) {
 const dest=new URL(file,root);
 const detail = /^prompts\/x-(\d+)\.md$/.exec(file);
 // The initial 151 details are frozen. Check them even in write mode.
 if(check || (detail && Number(detail[1]) < 615)) {
  if(await readFile(dest,'utf8')!==body) throw Error('Outdated '+file);
 } else await writeFile(dest,body);
}
if(!check) await mkdir(new URL('prompts/',root),{recursive:true});
for(const c of cases) {
 const prompt=c.promptHint?'~~~text\n'+c.promptHint+'\n~~~':['x-622','x-652'].includes(c.id)?attribution(c.id):'No verbatim prompt is quoted here. · 未收录完整提示词原文。';
 await emit('prompts/'+c.id+'.md',['# '+c.title+' · '+c.titleZh,'['+c.authorHandle+']('+c.sourceUrl+') · '+c.postedDate+' UTC · Claude Opus 5.6','Creator-reported project, not independently rerun. · 作品由作者自述，未独立复跑。',...(c.techStack.length?['Tools credited by the creator · 作者注明的工具 — '+c.techStack.join(', ')]:[]),'[!['+c.title+']('+c.thumbnail+')]('+c.sourceUrl+')',c.summaryEn,c.summaryZh,'## Original prompt · 原提示词',...(['x-286','x-650'].includes(c.id)?[attribution(c.id)]:[]),...(c.id==='x-153'?['Transcribed from the Prompt field in the original video at 0.5 and 1.5 seconds. · 逐字转录自原视频 0.5 秒和 1.5 秒的 Prompt 栏。']:[]),...(replies[c.id]?['[Creator’s prompt in the same thread · 作者在同一讨论串公开的提示词]('+replies[c.id]+')']:[]),prompt,'[Gallery index](../README.md) · [中文目录](../README.zh-CN.md)',cta(false)].join('\n\n')+'\n');
}
await emit('README.md',readme(false));
await emit('README.zh-CN.md',readme(true));
