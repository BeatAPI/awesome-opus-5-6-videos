import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const pack = JSON.parse(await readFile(new URL('data/x-sightings.json', root), 'utf8'));
const sightings = pack.sightings || [];
const promptsDir = new URL('prompts/', root);

const UTM = 'utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos';
const URLS = {
  opusApi: `https://beatapi.io/claude-opus-5-5-api?${UTM}`,
  videoBlog: `https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5?${UTM}`,
  pricing: `https://beatapi.io/pricing?${UTM}`,
  docs: `https://docs.beatapi.io?${UTM}`,
};

const CATEGORIES = [
  { id: '3d-webgpu', en: '3D & WebGPU Renderers', zh: '3D 世界与 WebGPU 渲染' },
  { id: 'svg-motion-film', en: 'SVG Motion & Pure-Code Films', zh: 'SVG 动效与纯代码短片' },
  { id: 'interactive-apps-games', en: 'Interactive Apps & Playable Games', zh: '交互应用与可玩游戏' },
  { id: 'coding-agent', en: 'Coding Agents, MCP & Workflows', zh: '编码 Agent、MCP 与工作流' },
  { id: 'side-by-side', en: 'Side-by-Side Comparisons', zh: '同题实测对比' },
  { id: 'speed-efficiency', en: 'Speed & Token Efficiency', zh: '推理速度与 Token 效率' },
  { id: 'verification', en: 'Verification, Diffs & Skepticism', zh: '盲测验证、源码差异与证伪' },
];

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

function renderVisualGrid(items, lang) {
  const isZh = lang === 'zh';
  const rows = [];
  for (let i = 0; i < items.length; i += 3) {
    const chunk = items.slice(i, i + 3);
    const tds = chunk.map((s) => {
      const summary = isZh ? (s.summary_zh || s.summary_en) : s.summary_en;
      const shortSummary = summary.length > 135 ? `${summary.slice(0, 132).trim()}…` : summary;
      const stack = (s.tech_stack || []).slice(0, 3).join(' · ');
      const imgTag = `<a href="${escHtml(s.post_url)}"><img src="${escHtml(s.media_preview_url)}" alt="${escHtml(s.title)}" width="100%"></a><br>`;
      const meta = [s.id, s.posted_date, stack, 'Community-Reported · Unconfirmed'].filter(Boolean).join(' · ');
      return `<td width="33%" valign="top">\n${imgTag}<a href="${escHtml(s.post_url)}"><strong>${escHtml(s.title)}</strong></a><br>\n<a href="${escHtml(s.post_url)}">${escHtml(s.author_handle)}</a> · ${escHtml(s.metrics_note || '')}<br>\n<sub>${escHtml(shortSummary)}</sub><br>\n<sub><code>${escHtml(meta)}</code></sub>\n</td>`;
    });
    while (tds.length < 3) tds.push('<td width="33%" valign="top"></td>');
    rows.push(`<tr>\n${tds.join('\n')}\n</tr>`);
  }
  return `<table>\n${rows.join('\n')}\n</table>`;
}

function renderTextTable(items, lang) {
  const isZh = lang === 'zh';
  const headers = isZh
    ? ['编号', '日期', '原作者与 X 原帖（未官宣）', '技术栈', '实测观察与指标']
    : ['ID', 'Date', 'Creator & X Post (Community-Reported · Unconfirmed)', 'Tech Stack', 'Observed Signal & Metrics'];
  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
  ];
  for (const s of items) {
    const desc = isZh ? (s.summary_zh || s.summary_en) : s.summary_en;
    const creator = `[${escPipe(s.author_handle)}](${s.post_url}) — **${escPipe(s.title)}**`;
    const stack = (s.tech_stack || []).map((t) => `\`${escPipe(t)}\``).join(', ');
    const note = `${escPipe(desc)} _(${escPipe(s.metrics_note)} · Community-Reported · Unconfirmed)_`;
    lines.push(`| \`${s.id}\` | ${s.posted_date} | ${creator} | ${stack} | ${note} |`);
  }
  return lines.join('\n');
}

function buildReadme(lang) {
  const isZh = lang === 'zh';
  const altLink = isZh ? '[English](./README.md) · **简体中文**' : '**English** · [简体中文](./README.zh-CN.md)';

  const byCat = new Map(CATEGORIES.map((c) => [c.id, []]));
  for (const s of sightings) {
    const cid = byCat.has(s.category) ? s.category : 'verification';
    byCat.get(cid).push(s);
  }

  const navLine = isZh
    ? `[Claude Opus 5.5 API（立省 65%）](${URLS.opusApi}) · [纯代码视频实战指南](${URLS.videoBlog}) · [实时透明定价](${URLS.pricing}) · [API 文档](${URLS.docs}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n 工作流](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) · [完整索引表](./prompts/README.md)`
    : `[Claude Opus 5.5 API (65% Off)](${URLS.opusApi}) · [Pure-Code Video Guide](${URLS.videoBlog}) · [Live Pricing](${URLS.pricing}) · [API Docs](${URLS.docs}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n Workflows](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) · [Full Catalog](./prompts/README.md)`;

  const catLinks = CATEGORIES.map((c) => {
    const label = isZh ? c.zh : c.en;
    const count = (byCat.get(c.id) || []).length;
    return `[${label} (${count})](#${anchorId(label)})`;
  }).join(' · ');

  const sections = [
    '<!-- Generated by scripts/build.mjs from data/x-sightings.json. -->',
    '',
    `<p align="center"><a href="${URLS.opusApi}"><img src="./assets/readme-hero.webp" alt="Claude Opus 5.6 API — Awesome Opus 5.6 Videos by BeatAPI" width="100%" /></a></p>`,
    '',
    isZh
      ? '# Claude Opus 5.6 API — 社区纯代码视频与实测画廊（Awesome Opus 5.6 Videos）'
      : '# Claude Opus 5.6 API — Community Video & Code Sightings (Awesome Opus 5.6 Videos)',
    '',
    altLink,
    '',
    isZh
      ? `收录全网经核验的 **Claude Opus 5.6 / Opus-next / Opus 5.5 Extra** 一手 X 原作者视觉与编码实测（全部直链原作者 \`x.com\` 原帖，统一标为 \`Community-Reported · Unconfirmed\`）。截至 **2026-12-16**，Anthropic 尚未官宣 Claude Opus 5.6（无官方 model ID 与官价）；开发者今天即可经 [BeatAPI Claude Opus 5.5 API](${URLS.opusApi}) 以官方 35% 价格（立省 65%、缓存读 \`$0.07/1M\`）跑通全部管线并做好 Day-1 切换。`
      : `Curated first-party X visual and coding sightings for **Claude Opus 5.6 / Opus-next / Opus 5.5 Extra** (every entry links directly to the verified creator post on \`x.com\` and is labeled \`Community-Reported · Unconfirmed\`). As of **2026-12-16**, Anthropic has not announced Claude Opus 5.6; run the same Messages API and Prompt Caching pipeline today on [BeatAPI Claude Opus 5.5 API](${URLS.opusApi}) at 65% off official list rates (\`$0.07/1M\` cached read) for a single-env Day-1 swap.`,
    '',
    navLine,
    '',
    catLinks,
    '',
  ];

  // Immediately enter visual gallery by 7 categories (visual cards first, text-only entries cleanly tabled below within category)
  for (const cat of CATEGORIES) {
    const list = byCat.get(cat.id) || [];
    if (!list.length) continue;
    const label = isZh ? cat.zh : cat.en;
    const withImg = list.filter((s) => Boolean(s.media_preview_url));
    const withoutImg = list.filter((s) => !s.media_preview_url);

    sections.push(`## ${label}`, '');
    if (withImg.length) {
      sections.push(renderVisualGrid(withImg, lang), '');
    }
    if (withoutImg.length) {
      sections.push(renderTextTable(withoutImg, lang), '');
    }
  }

  // Collapsible footer blocks (keeps top gallery ultra-clean while preserving full GEO/SEO & cost math signals)
  if (isZh) {
    sections.push(
      '---',
      '',
      '<details>',
      '<summary><strong>事实边界、成本算例（$0.56 vs $1.76）与 Day-1 接入速查</strong></summary>',
      '',
      '### 1. 事实与证据边界（2026-12-16 核验）',
      '- **官方最新现网旗舰仍是 `claude-opus-5-5`**（2026-09-22 发布，1M 上下文 / 128K 输出，Anthropic 官价 `$4.00 / $20.00` per 1M tokens）。',
      '- **Claude Opus 5.6 尚未官宣**：无官方 model ID、无官方定价、无正式发布日；本仓全部原帖按 `Community-Reported · Unconfirmed` 归档，无源码视频不作为能力证明，测速与知识截止测试均存在灰度池与快照边界。',
      '- 机器可读完整数据见 [`data/x-sightings.json`](./data/x-sightings.json) 与 [完整表格索引](./prompts/README.md)。',
      '',
      '### 2. 真实成本算例（2026-12-16 现网 `/v1/pricing` 核验）',
      '',
      '| 模型 | Anthropic 官价（每百万 Token） | BeatAPI 现网价（每百万 Token） | 对比官价节省 | 状态 |',
      '| --- | --- | --- | --- | --- |',
      '| `claude-opus-5-5` | Input `$4.00` / Output `$20.00` | **Input `$1.40` / Cached `$0.07` / Output `$7.00`** | **立省 65%** | Live 现网可用 |',
      '| `claude-fable-5-2` | — | Input `$2.80` / Output `$14.00` | — | Live 现网可用 |',
      '| Claude Opus 5.6 | 未官宣 | 未官宣（官宣后 Day-1 跟进接入） | 待官宣 | Pre-launch Watch |',
      '',
      '**8 轮纯代码视频迭代算账**（合计 `120K` 非缓存输入 + `800K` 缓存读取 + `48K` 输出）：BeatAPI 现网 `claude-opus-5-5` 为 **$0.56**，对照 Anthropic 官方标准估算 **$1.76**。实时费率见 [BeatAPI 定价页](${URLS.pricing}) 与 [API 文档](${URLS.docs})。'.replace('${URLS.pricing}', URLS.pricing).replace('${URLS.docs}', URLS.docs),
      '',
      '### 3. 配套 Claude Opus 5.6 开发者生态仓',
      '- [`BeatAPI/awesome-opus-5-6-videos`](https://github.com/BeatAPI/awesome-opus-5-6-videos) — 本仓：纯 Opus 5.6 社区一手视觉与编码实测画廊',
      '- [`BeatAPI/claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) — Python/Node/TS/cURL Starter Kit、`GET /v1/models` 上线探测脚本、Agent `SKILL.md` 与 `window.seek(t)` 60fps MP4 脚手架',
      '- [`BeatAPI/claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp) — 面向 Claude Code / Cursor / Windsurf 的 MCP Server（`@beatapi/claude-opus-5-6-mcp`）',
      '- [`BeatAPI/n8n-nodes-claude-opus-5-6`](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) — n8n 社区节点与免安装原生 HTTP 工作流',
      '',
      '</details>',
      '',
      '<sub>版权与署名：全部条目均直链原作者本人 `x.com` 公开帖文，不含任何第三方聚合平台链接。详见 [LICENSE.md](./LICENSE.md)。</sub>',
      '',
    );
  } else {
    sections.push(
      '---',
      '',
      '<details>',
      '<summary><strong>Evidence Boundaries, Real Cost Math ($0.56 vs $1.76) &amp; Day-1 Setup</strong></summary>',
      '',
      '### 1. Evidence & Epistemic Boundaries (Verified 2026-12-16)',
      '- **Current official flagship is `claude-opus-5-5`** (released 2026-09-22, 1M context / 128K max output, Anthropic list `$4.00` input / `$20.00` output per 1M tokens).',
      '- **Claude Opus 5.6 is unannounced**: no official model ID, rate card, or release date exists as of 2026-12-16. Every entry in this repository is archived strictly as **`Community-Reported · Unconfirmed`**; no-source clips are not treated as proof, and stealth-pool speed or cutoff checks carry caveat boundaries.',
      '- Machine-readable dataset: [`data/x-sightings.json`](./data/x-sightings.json) · [Full Markdown Catalog](./prompts/README.md).',
      '',
      '### 2. Real Cost Math (Verified 2026-12-16 via Live `/v1/pricing`)',
      '',
      '| Model ID | Anthropic Official (per 1M tokens) | BeatAPI Live (per 1M tokens) | Savings vs. Official | Status |',
      '| --- | --- | --- | --- | --- |',
      '| `claude-opus-5-5` | Input `$4.00` / Output `$20.00` | **Input `$1.40` / Cached `$0.07` / Output `$7.00`** | **65% off** | Live today |',
      '| `claude-fable-5-2` | — | Input `$2.80` / Output `$14.00` | — | Live today |',
      '| Claude Opus 5.6 | Unannounced | Unannounced (Day-1 support on launch) | TBD on launch | Pre-launch watch |',
      '',
      `**Worked Example (8-pass pure-code video iteration)**: \`120K\` uncached input + \`800K\` cached read + \`48K\` output costs **$0.56** on BeatAPI live \`claude-opus-5-5\` vs. **$1.76** at standard official rates. See [BeatAPI Pricing](${URLS.pricing}), [API Docs](${URLS.docs}), and the [Pure-Code Video Guide](${URLS.videoBlog}).`,
      '',
      '### 3. Claude Opus 5.6 API Developer Ecosystem by BeatAPI',
      '- [`BeatAPI/awesome-opus-5-6-videos`](https://github.com/BeatAPI/awesome-opus-5-6-videos) — This repository: pure Claude Opus 5.6 community visual & coding sightings gallery',
      '- [`BeatAPI/claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) — Python, Node.js, TypeScript & cURL starter kit, `GET /v1/models` probe, Agent `SKILL.md` & `window.seek(t)` HTML-to-MP4 renderer',
      '- [`BeatAPI/claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp) — Lightweight MCP server (`@beatapi/claude-opus-5-6-mcp`) for Claude Code, Cursor & Windsurf',
      '- [`BeatAPI/n8n-nodes-claude-opus-5-6`](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) — n8n community node + zero-install native HTTP workflows for Messages API & Prompt Caching',
      '',
      '</details>',
      '',
      '<sub>Attribution & License: every entry links directly to the verified first-party creator post on `x.com`, with zero third-party aggregator links. See [LICENSE.md](./LICENSE.md).</sub>',
      '',
    );
  }

  return sections.join('\n');
}

function buildCatalogIndex() {
  const lines = [
    '# Full Claude Opus 5.6 Community Sightings Index',
    '',
    `Machine-readable JSON: [\`data/x-sightings.json\`](../data/x-sightings.json) · Status: \`Community-Reported · Unconfirmed\` · [Back to Gallery](../README.md)`,
    '',
    '| ID | Date | Track | Creator & X Post | Tech Stack | Observed Signal |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  for (const s of sightings) {
    const stack = (s.tech_stack || []).map((t) => `\`${escPipe(t)}\``).join(', ');
    lines.push(
      `| \`${s.id}\` | ${s.posted_date} | \`${escPipe(s.category)}\` | [${escPipe(s.author_handle)}](${s.post_url}) — **${escPipe(s.title)}** | ${stack} | ${escPipe(s.summary_en)} _(${escPipe(s.metrics_note)})_ |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

await rm(promptsDir, { recursive: true, force: true });
await mkdir(promptsDir, { recursive: true });
await writeFile(new URL('README.md', promptsDir), buildCatalogIndex(), 'utf8');
await writeFile(new URL('README.md', root), buildReadme('en'), 'utf8');
await writeFile(new URL('README.zh-CN.md', root), buildReadme('zh'), 'utf8');

console.log(`Built pure Opus 5.6 awesome-opus-5-6-videos: ${sightings.length} sightings (${sightings.filter((s) => s.media_preview_url).length} with media previews).`);
