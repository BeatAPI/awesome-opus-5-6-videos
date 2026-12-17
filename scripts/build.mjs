import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('..', import.meta.url);
const rootPath = root.pathname;
const pack = JSON.parse(await readFile(new URL('data/x-sightings.json', root), 'utf8'));
const sightings = pack.sightings || [];
const promptsDir = new URL('prompts/', root);

const UTM = 'utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos';
const URLS = {
  opus56Api: `https://beatapi.io/claude-opus-5-6-api?${UTM}`,
  opus56Gallery: `https://beatapi.io/claude-opus-5-6-prompts?${UTM}`,
  opusApi: `https://beatapi.io/claude-opus-5-5-api?${UTM}`,
  videoBlog: `https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5?${UTM}`,
  pricing: `https://beatapi.io/pricing?${UTM}`,
  docs: `https://docs.beatapi.io?${UTM}`,
};

const CATEGORIES = [
  { id: '3d-webgpu', en: '3D & WebGPU Worlds', zh: '3D 世界与 WebGPU 渲染' },
  { id: 'svg-motion-film', en: 'SVG Motion & Pure-Code Films', zh: 'SVG 动效与纯代码短片' },
  { id: 'interactive-apps-games', en: 'Interactive Apps & Playable Games', zh: '交互应用与可玩游戏' },
  { id: 'coding-agent', en: 'Coding Agents, MCP & 3D Pipelines', zh: '编码 Agent、MCP 与 3D 管线' },
  { id: 'side-by-side', en: 'Side-by-Side Comparisons', zh: '同题实测对比' },
  { id: 'speed-efficiency', en: 'Speed & Token Efficiency', zh: '推理速度与 Token 效率' },
  { id: 'verification', en: 'Verification, Diffs & Skepticism', zh: '盲测验证、源码差异与证伪' },
];

// Top-visual showcase priority order inside key visual categories (guarantees zero duplicate frames & stunning top fold)
const PRIORITY_ORDER = {
  '3d-webgpu': ['x-30', 'x-29', 'x-03', 'x-27', 'x-36', 'x-28', 'x-31', 'x-32', 'x-34', 'x-35', 'x-33', 'x-01'],
  'svg-motion-film': ['x-07', 'x-50', 'x-41', 'x-48', 'x-54', 'x-53', 'x-43', 'x-38', 'x-45', 'x-49', 'x-40', 'x-39'],
  'coding-agent': ['x-62', 'x-66', 'x-65', 'x-61', 'x-63', 'x-64', 'x-21', 'x-19', 'x-20'],
  'side-by-side': ['x-87', 'x-85', 'x-86', 'x-79', 'x-80', 'x-77', 'x-78', 'x-10', 'x-11'],
};

// Curated crisp <=7-word titles for top showcase cards; fallback smart-trims cleanly to <=7 words / <=40 chars
const SHORT_TITLES_EN = {
  'x-01': 'Custom WebGPU Renderer From Scratch',
  'x-02': '100m Tidal Wave WebGPU Sequence',
  'x-03': 'The Tea Ride: 81.6s 3D Film',
  'x-06': 'Pure-Code Anime With Procedural Audio',
  'x-07': 'Phoenix Pure-Code Particle Animation',
  'x-27': 'Sunset Pirate Ship 3D Scene',
  'x-28': 'Entire 3D Sci-Fi World in 2h',
  'x-29': 'Saturn Asteroid Portal 3D Film',
  'x-30': 'Cloud Pagoda Floating 3D Island',
  'x-31': 'One-Shot Three.js Live 3D City',
  'x-32': 'Single-HTML Voxel World Clone',
  'x-33': 'Leopard 2A7 3D Tank Build',
  'x-34': 'First-Person 3D Windmill Meadow',
  'x-35': 'WWII B-25 Bomber Engine 3D',
  'x-36': 'Dodge Tomahawk 3D Concept Render',
  'x-38': 'Pelican Riding a Bicycle Animation',
  'x-39': 'Pure-Code Raindrop & Anime Short',
  'x-40': 'Painterly Pure-Code Emotional Short',
  'x-41': 'Aurora Glacial Lake Procedural Art',
  'x-43': 'Editing Reality: Sunset 3D Skyline',
  'x-45': '78s Three.js Multi-Agent Anime Fight',
  'x-48': 'Xbox Controller in Pure SVG',
  'x-49': '7-Agent Painterly Cave Short Film',
  'x-50': 'Whale Cloud Harbor Vector Triptych',
  'x-53': 'Coastal Pelican Bicycle Vector Art',
  'x-54': 'Cyberpunk Neon Rain Action Short',
  'x-56': 'Desert Gas Station UI & Scene',
  'x-57': 'Iron Meridian Playable Space Game',
  'x-58': '20-Word Prompt Tower Defense Game',
  'x-62': 'Clockwork Victorian Street 3D Scene',
  'x-65': 'Studio Emerald SUV 3D Render',
  'x-66': 'Blender Pixar-Style Roller Robot',
  'x-87': 'Dark Studio Orange Supercar 3D',
};

function escHtml(s = '') {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escPipe(s = '') {
  return String(s).replaceAll('|', '\\|').replaceAll('\r', ' ').replaceAll('\n', ' ').trim();
}

function anchorId(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

function makeShortTitle(s) {
  if (SHORT_TITLES_EN[s.id]) return SHORT_TITLES_EN[s.id];
  const raw = String(s.title || '').replace(/['"]/g, '').trim();
  const words = raw.split(/\s+/);
  let out = words.slice(0, 6).join(' ');
  if (out.length > 42) {
    out = words.slice(0, 5).join(' ');
  }
  out = out.replace(/[:;,—-]+$/, '').trim();
  return out;
}

function makeShortSub(s) {
  const stack = (s.tech_stack || [])[0] || s.category;
  const m = String(s.metrics_note || '');
  const viewMatch = m.match(/(\d+(?:\.\d+)?[KM]\+?\s*views|\d+\s*tok\/s|\d+(?:\.\d+)?s\b|\d+h\b|\d+\s*min|\d+\/\d+)/i);
  const tag2 = viewMatch ? viewMatch[1] : s.posted_date;
  return `${stack} · ${tag2}`;
}

async function hasLocalThumb(id) {
  try {
    await access(join(rootPath, 'assets', 'thumbs', `${id}.webp`));
    return true;
  } catch {
    return false;
  }
}

function sortByPriority(list, catId) {
  const prio = PRIORITY_ORDER[catId] || [];
  const rank = new Map(prio.map((id, i) => [id, i]));
  return [...list].sort((a, b) => {
    const ra = rank.has(a.id) ? rank.get(a.id) : 999;
    const rb = rank.has(b.id) ? rank.get(b.id) : 999;
    if (ra !== rb) return ra - rb;
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });
}

function renderVisualGrid(items, lang) {
  const isZh = lang === 'zh';
  const detailsWord = isZh ? '详情' : 'Details';
  const rows = [];
  for (let i = 0; i < items.length; i += 3) {
    const chunk = items.slice(i, i + 3);
    const tds = chunk.map((s) => {
      const shortT = makeShortTitle(s);
      const sub = makeShortSub(s);
      const thumb = `./assets/thumbs/${s.id}.webp`;
      return [
        `<td width="33%" valign="top">`,
        `<a href="./prompts/${s.id}.md"><img src="${thumb}" alt="${escHtml(shortT)}" width="100%"></a><br>`,
        `<a href="./prompts/${s.id}.md"><strong>${escHtml(shortT)}</strong></a><br>`,
        `<a href="${escHtml(s.post_url)}">${escHtml(s.author_handle)}</a> · <a href="./prompts/${s.id}.md">${detailsWord}</a><br>`,
        `<sub>${escHtml(sub)}</sub>`,
        `</td>`,
      ].join('\n');
    });
    while (tds.length < 3) tds.push('<td width="33%" valign="top"></td>');
    rows.push(`<tr>\n${tds.join('\n')}\n</tr>`);
  }
  return `<table>\n${rows.join('\n')}\n</table>`;
}

function renderTextTable(items, lang) {
  const isZh = lang === 'zh';
  const headers = isZh
    ? ['编号', '日期', '原作者与条目', '技术栈', '详情']
    : ['ID', 'Date', 'Creator & Sighting', 'Tech Stack', 'Details'];
  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
  ];
  for (const s of items) {
    const stack = (s.tech_stack || []).slice(0, 3).map((t) => `\`${escPipe(t)}\``).join(', ');
    lines.push(
      `| \`${s.id}\` | ${s.posted_date} | [${escPipe(s.author_handle)}](${s.post_url}) — **${escPipe(makeShortTitle(s))}** | ${stack} | [${isZh ? '详情' : 'Details'}](./prompts/${s.id}.md) |`
    );
  }
  return lines.join('\n');
}

function buildDetailPage(s, hasThumb) {
  const lines = [
    `# ${s.title}`,
    '',
    `> Status: \`Community-Reported · Unconfirmed\` · Date: \`${s.posted_date}\` · Track: \`${s.category}\``,
    '',
  ];
  if (hasThumb) {
    lines.push(`<a href="${s.post_url}"><img src="../assets/thumbs/${s.id}.webp" alt="${escHtml(s.title)}" width="720" /></a>`, '');
  }
  lines.push(
    '## Source & Metadata',
    '',
    `- **ID:** \`${s.id}\``,
    `- **Creator:** [${s.author_handle}](${s.post_url}) (${s.author_name || s.author_handle})`,
    `- **Original X Post:** ${s.post_url}`,
    `- **Tech Stack:** ${(s.tech_stack || []).map((t) => `\`${t}\``).join(', ') || 'N/A'}`,
    `- **Observed Upgrade:** ${s.observed_upgrade || 'N/A'}`,
    `- **Metrics / Context:** ${s.metrics_note || 'N/A'}`,
    '',
    '## Summary (EN)',
    '',
    s.summary_en || '',
    '',
  );
  if (s.summary_zh) {
    lines.push('## 中文摘要', '', s.summary_zh, '');
  }
  if (s.prompt_hint) {
    lines.push('## Prompt / Reproduction Hint', '', '```text', s.prompt_hint, '```', '');
  }
  lines.push(
    '---',
    '',
    `Track Day-1 access on [Claude Opus 5.6 API](${URLS.opus56Api}) · [Interactive Gallery](${URLS.opus56Gallery}) · Run live today on [Claude Opus 5.5 API (65% Off on BeatAPI)](${URLS.opusApi}) · [Pure-Code Video Guide](${URLS.videoBlog}) · [Live Pricing](${URLS.pricing}) · [API Docs](${URLS.docs}) · [Back to Gallery](../README.md)`,
    '',
  );
  return lines.join('\n');
}

async function buildReadme(lang, thumbSet) {
  const isZh = lang === 'zh';
  const altLink = isZh ? '[English](./README.md) · **简体中文**' : '**English** · [简体中文](./README.zh-CN.md)';

  const byCat = new Map(CATEGORIES.map((c) => [c.id, []]));
  for (const s of sightings) {
    const cid = byCat.has(s.category) ? s.category : 'verification';
    byCat.get(cid).push(s);
  }

  const navLine = isZh
    ? `[Claude Opus 5.6 API](${URLS.opus56Api}) · [在线 Opus 5.6 交互画廊](${URLS.opus56Gallery}) · [Claude Opus 5.5 API（立省 65%）](${URLS.opusApi}) · [纯代码视频实战指南](${URLS.videoBlog}) · [实时透明定价](${URLS.pricing}) · [API 文档](${URLS.docs}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n 工作流](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) · [YouTube 实战视频](https://www.youtube.com/watch?v=UwExuYZVuOM) · [播客 EP08](https://open.spotify.com/episode/1OjXVWVs8wOvpNYVQay7Dy) · [GitBook 追踪专页](https://wmhub.gitbook.io/beatapi/model-guides/claude-opus-5-6-api-preview-guide) · [完整索引表](./prompts/README.md)`
    : `[Claude Opus 5.6 API](${URLS.opus56Api}) · [Live Opus 5.6 Prompt Gallery](${URLS.opus56Gallery}) · [Claude Opus 5.5 API (65% Off)](${URLS.opusApi}) · [Pure-Code Video Guide](${URLS.videoBlog}) · [Live Pricing](${URLS.pricing}) · [API Docs](${URLS.docs}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n Workflows](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) · [YouTube Walkthrough](https://www.youtube.com/watch?v=UwExuYZVuOM) · [Podcast EP08](https://open.spotify.com/episode/1OjXVWVs8wOvpNYVQay7Dy) · [GitBook Guide](https://wmhub.gitbook.io/beatapi/model-guides/claude-opus-5-6-api-preview-guide) · [Full Catalog](./prompts/README.md)`;

  const catLinks = CATEGORIES.map((c) => {
    const label = isZh ? c.zh : c.en;
    const count = (byCat.get(c.id) || []).length;
    return `[${label} (${count})](#${anchorId(label)})`;
  }).join(' · ');

  const sections = [
    '<!-- Generated by scripts/build.mjs from data/x-sightings.json. -->',
    '',
    `<p align="center"><a href="${URLS.opus56Api}"><img src="./assets/readme-hero.webp" alt="Claude Opus 5.6 API — Awesome Opus 5.6 Videos" width="100%" /></a></p>`,
    '',
    isZh
      ? '# Claude Opus 5.6 API — 社区纯代码视频与实测画廊（Awesome Opus 5.6 Videos）'
      : '# Claude Opus 5.6 API — Community Video & Code Sightings (Awesome Opus 5.6 Videos)',
    '',
    altLink,
    '',
    isZh
      ? `精选全网一手 X 原作者分享的 **Claude Opus 5.6 / Opus-next / Opus 5.5 Extra** 纯代码视频、3D/WebGPU 与编码实测（截至 2026-12-16 Anthropic 尚未官宣，以下全部条目均为 \`Community-Reported · Unconfirmed\` 并直链原作者 \`x.com\` 原帖）。开发者今天即可经 [BeatAPI Claude Opus 5.5 API](${URLS.opusApi}) 以官方 35% 价格（立省 65%、缓存读 \`$0.07/1M\`）跑通同等管线，上线日一行切流。`
      : `Curated first-party X community sightings of **Claude Opus 5.6 / Opus-next / Opus 5.5 Extra** pure-code videos, 3D/WebGPU demos, and coding-agent runs (as of 2026-12-16 Anthropic has not officially announced Opus 5.6; every entry below is \`Community-Reported · Unconfirmed\` and links directly to its creator on \`x.com\`). Run the same Messages API and \`$0.07/1M\` Prompt Caching pipeline today on [BeatAPI Claude Opus 5.5 API](${URLS.opusApi}) at 65% off official rates.`,
    '',
    navLine,
    '',
    catLinks,
    '',
  ];

  for (const cat of CATEGORIES) {
    const rawList = byCat.get(cat.id) || [];
    if (!rawList.length) continue;
    const list = sortByPriority(rawList, cat.id);
    const label = isZh ? cat.zh : cat.en;
    const withThumb = list.filter((s) => thumbSet.has(s.id));
    const withoutThumb = list.filter((s) => !thumbSet.has(s.id));

    sections.push(`## ${label}`, '');
    if (withThumb.length) {
      sections.push(renderVisualGrid(withThumb, lang), '');
    }
    if (withoutThumb.length) {
      sections.push(renderTextTable(withoutThumb, lang), '');
    }
  }

  if (isZh) {
    sections.push(
      '---',
      '',
      '<details>',
      '<summary><strong>事实边界、成本算例（$0.56 vs $1.76）与配套生态仓</strong></summary>',
      '',
      '- **官方最新现网旗舰仍是 `claude-opus-5-5`**（BeatAPI 现网 Input `$1.40` / Cached `$0.07` / Output `$7.00` per 1M tokens，对比官价 `$4.00 / $20.00` 立省 65%）。',
      `- **8 轮纯代码视频迭代算账**（120K 非缓存输入 + 800K 缓存读 + 48K 输出）：BeatAPI **$0.56** vs 官方标准估算 **$1.76**。详见 [实时定价](${URLS.pricing})、[API 文档](${URLS.docs}) 与 [纯代码视频实战指南](${URLS.videoBlog})。`,
      '- **配套 4 仓**：[`awesome-opus-5-6-videos`](https://github.com/BeatAPI/awesome-opus-5-6-videos) · [`claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) · [`claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [`n8n-nodes-claude-opus-5-6`](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6)。',
      '',
      '</details>',
      '',
      '<sub>全部条目直链原作者 `x.com` 公开帖文，不含第三方聚合平台链接。详见 [LICENSE.md](./LICENSE.md)。</sub>',
      '',
      '## 现已上线 BeatAPI：Muse Video 2（$0.01/秒）与 Muse Image 2（$0.008/张）',
      '',
      '- **Muse Video 2 API（$0.01/秒 · 对比 Meta 官价省 87.5%）：** [beatapi.io/muse-video-2-api](https://beatapi.io/muse-video-2-api)（[API 文档](https://docs.beatapi.io/api-reference/video-api/muse-video-2)） — 4–30 秒 720p 原生同步音频，支持 1–10 张 `reference_images`',
      '- **Muse Image 2 API（$0.008/张 全画幅同价）：** [beatapi.io/muse-image-2-api](https://beatapi.io/muse-image-2-api)（[API 文档](https://docs.beatapi.io/api-reference/image-api/muse-image-2)） — 高清生图与多轮 `images` 精准编辑',
      '- **开源画廊与 API 起步包：** [BeatAPI/awesome-muse-video-2-prompts](https://github.com/BeatAPI/awesome-muse-video-2-prompts) · [BeatAPI/muse-video-2-api](https://github.com/BeatAPI/muse-video-2-api)',
      '- **ComfyUI 自定义节点：** [BeatAPI/comfyui-muse-video-2](https://github.com/BeatAPI/comfyui-muse-video-2) — Muse Image 2 -> Muse Video 2 多图参考链路',
      '',
    );
  } else {
    sections.push(
      '---',
      '',
      '<details>',
      '<summary><strong>Evidence Boundaries, Real Cost Math ($0.56 vs $1.76) &amp; Ecosystem Repos</strong></summary>',
      '',
      '- **Current official flagship is `claude-opus-5-5`** (BeatAPI live rates: `$1.40` input / `$0.07` cached read / `$7.00` output per 1M tokens — 65% off `$4.00 / $20.00` official list).',
      `- **8-pass pure-code video math** (120K uncached input + 800K cached read + 48K output): **$0.56** on BeatAPI vs **$1.76** standard official estimate. See [Live Pricing](${URLS.pricing}), [API Docs](${URLS.docs}), and [Pure-Code Video Guide](${URLS.videoBlog}).`,
      '- **4-Repo Ecosystem**: [`awesome-opus-5-6-videos`](https://github.com/BeatAPI/awesome-opus-5-6-videos) · [`claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) · [`claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [`n8n-nodes-claude-opus-5-6`](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6).',
      '',
      '</details>',
      '',
      '<sub>Every entry links directly to the verified first-party creator post on `x.com`, with zero third-party aggregator links. See [LICENSE.md](./LICENSE.md).</sub>',
      '',
      '## Live Now on BeatAPI: Muse Video 2 ($0.01/s) & Muse Image 2 ($0.008/img)',
      '',
      '- **Muse Video 2 API ($0.01/s · 87.5% off Meta official):** [beatapi.io/muse-video-2-api](https://beatapi.io/muse-video-2-api) ([API Docs](https://docs.beatapi.io/api-reference/video-api/muse-video-2)) — 4–30s 720p with native synced audio & up to 10 `reference_images`',
      '- **Muse Image 2 API ($0.008/img flat):** [beatapi.io/muse-image-2-api](https://beatapi.io/muse-image-2-api) ([API Docs](https://docs.beatapi.io/api-reference/image-api/muse-image-2)) — high-res generation & multi-turn editing via `images`',
      '- **Prompt Gallery & Starter Kit:** [BeatAPI/awesome-muse-video-2-prompts](https://github.com/BeatAPI/awesome-muse-video-2-prompts) · [BeatAPI/muse-video-2-api](https://github.com/BeatAPI/muse-video-2-api)',
      '- **ComfyUI Custom Nodes:** [BeatAPI/comfyui-muse-video-2](https://github.com/BeatAPI/comfyui-muse-video-2) — Muse Image 2 -> Muse Video 2 multi-reference workflows',
      '',
    );
  }

  return sections.join('\n');
}

function buildCatalogIndex() {
  const lines = [
    '# Full Claude Opus 5.6 Community Sightings Index',
    '',
    'Machine-readable JSON: [`data/x-sightings.json`](../data/x-sightings.json) · Status: `Community-Reported · Unconfirmed` · [Back to Gallery](../README.md)',
    '',
    '| ID | Date | Track | Creator & X Post | Tech Stack | Details |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  for (const s of sightings) {
    const stack = (s.tech_stack || []).slice(0, 3).map((t) => `\`${escPipe(t)}\``).join(', ');
    lines.push(
      `| \`${s.id}\` | ${s.posted_date} | \`${escPipe(s.category)}\` | [${escPipe(s.author_handle)}](${s.post_url}) — **${escPipe(s.title)}** | ${stack} | [Details](./${s.id}.md) |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

const thumbSet = new Set();
for (const s of sightings) {
  if (await hasLocalThumb(s.id)) thumbSet.add(s.id);
}

await rm(promptsDir, { recursive: true, force: true });
await mkdir(promptsDir, { recursive: true });

for (const s of sightings) {
  await writeFile(new URL(`${s.id}.md`, promptsDir), buildDetailPage(s, thumbSet.has(s.id)), 'utf8');
}
await writeFile(new URL('README.md', promptsDir), buildCatalogIndex(), 'utf8');
await writeFile(new URL('README.md', root), await buildReadme('en', thumbSet), 'utf8');
await writeFile(new URL('README.zh-CN.md', root), await buildReadme('zh', thumbSet), 'utf8');

console.log(`Built clean 3-line gallery: ${sightings.length} sightings (${thumbSet.size} unique 16:9 visual cards + ${sightings.length - thumbSet.size} text-table rows + ${sightings.length} detail pages).`);
