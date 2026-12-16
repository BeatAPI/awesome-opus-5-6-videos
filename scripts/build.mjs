import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const root = new URL('..', import.meta.url);
const cases = JSON.parse(await readFile(new URL('data/cases.json', root), 'utf8'));
const sightingsPack = JSON.parse(await readFile(new URL('data/x-sightings.json', root), 'utf8'));
const sightings = sightingsPack.sightings || [];
const promptsDir = new URL('prompts/', root);

const UTM = 'utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos';
const URLS = {
  opusApi: `https://beatapi.io/claude-opus-5-5-api?${UTM}`,
  videoBlog: `https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5?${UTM}`,
  pricing: `https://beatapi.io/pricing?${UTM}`,
  docs: `https://docs.beatapi.io?${UTM}`,
};

const CATEGORIES = [
  { id: 'motion-graphics', en: 'Motion Graphics & Animation (Live Baseline)', zh: '动效与代码动画（现网基线）' },
  { id: 'explainers', en: 'Explainers & Visualizations (Live Baseline)', zh: '原理讲解与可视化（现网基线）' },
  { id: '3d-scenes', en: '3D Worlds & Three.js (Live Baseline)', zh: '3D 场景与 Three.js（现网基线）' },
  { id: 'games-interactive', en: 'Games & Interactive Demos (Live Baseline)', zh: '小游戏与交互演示（现网基线）' },
];

const SIGHTING_CATS = {
  '3d-webgpu': { en: '3D & WebGPU', zh: '3D 与 WebGPU' },
  'svg-motion-film': { en: 'SVG Motion & Film', zh: 'SVG 动效与短片' },
  'side-by-side': { en: 'Side-by-Side vs 5.5', zh: '同题对比 5.5' },
  'speed-efficiency': { en: 'Speed & Token Efficiency', zh: '速度与 Token 效率' },
  'coding-agent': { en: 'Coding Agents & MCP', zh: '编码 Agent 与 MCP' },
  'verification': { en: 'Verification & Skepticism', zh: '盲测验证与证伪' },
};

function escHtml(s = '') {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function escPipe(s = '') {
  return String(s).replaceAll('|', '\\|').replaceAll('\n', ' ');
}

function anchorId(s) {
  return String(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s+/g, '-');
}

function isOwnedBeatApiMedia(url = '') {
  return url.startsWith('https://media.beatapi.io/') || url.startsWith('https://cdn.beatapi.io/');
}

function renderVisualGrid(items, lang) {
  const rows = [];
  for (let i = 0; i < items.length; i += 3) {
    const chunk = items.slice(i, i + 3);
    const tds = chunk.map((item) => {
      const title = lang === 'zh' ? (item.titleZh || item.title) : item.title;
      const preview = item.mediaUrl || item.localPreview;
      const ownedVideo = isOwnedBeatApiMedia(item.videoUrl || '') ? item.videoUrl : '';
      const clickTarget = ownedVideo || `./prompts/${item.slug}.md`;
      const imgTag = preview
        ? `<a href="${escHtml(clickTarget)}"><img src="${escHtml(preview)}" alt="${escHtml(title)}" width="100%"></a><br>`
        : '';
      const creditText = escHtml(item.author || 'Community Creator');
      const promptLink = `<a href="./prompts/${item.slug}.md">${lang === 'zh' ? '完整提示词' : 'Full prompt'}</a>`;
      const videoLink = ownedVideo
        ? ` · <a href="${escHtml(ownedVideo)}">${lang === 'zh' ? '播放视频' : 'Video'}</a>`
        : '';
      const metaParts = [item.modelTag, item.duration, item.aspectRatio, ...(item.tags || []).slice(0, 2)].filter(Boolean);
      const metaLine = metaParts.length ? `<br><sub>${escHtml(metaParts.join(' · '))}</sub>` : '';
      return `<td width="33%" valign="top">\n${imgTag}<a href="./prompts/${item.slug}.md"><strong>${escHtml(title)}</strong></a><br>\n${creditText} · ${promptLink}${videoLink}${metaLine}\n</td>`;
    });
    while (tds.length < 3) tds.push('<td width="33%" valign="top"></td>');
    rows.push(`<tr>\n${tds.join('\n')}\n</tr>`);
  }
  return `<table>\n${rows.join('\n')}\n</table>`;
}

function renderSightingsTable(lang) {
  const isZh = lang === 'zh';
  const headers = isZh
    ? ['编号', '日期', '类别', '原作者与 X 原帖（未官宣）', '技术栈', '实测亮点与观察指标']
    : ['ID', 'Date', 'Track', 'Creator & X Post (Unconfirmed)', 'Tech Stack', 'Observed Signal & Metrics'];
  const lines = [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
  ];
  for (const s of sightings) {
    const cat = (SIGHTING_CATS[s.category] || { en: s.category, zh: s.category })[isZh ? 'zh' : 'en'];
    const desc = isZh ? s.summary_zh : s.summary_en;
    const creatorCell = `[${escPipe(s.author_handle)}](${s.post_url}) — **${escPipe(s.title)}**`;
    const stack = (s.tech_stack || []).map((t) => `\`${escPipe(t)}\``).join(', ');
    const signal = `${escPipe(desc)} _(${escPipe(s.metrics_note)})_`;
    lines.push(`| \`${s.id}\` | ${s.posted_date} | ${escPipe(cat)} | ${creatorCell} | ${stack} | ${signal} |`);
  }
  return lines.join('\n');
}

function buildPromptFile(item) {
  const ownedVideo = isOwnedBeatApiMedia(item.videoUrl || '') ? item.videoUrl : '';
  const relPreview = item.mediaUrl || (item.localPreview ? `../${item.localPreview.replace(/^\.\//, '')}` : '');
  const lines = [`# ${item.title}`, ''];
  if (item.titleZh && item.titleZh !== item.title) {
    lines.push(`> ${item.titleZh}`, '');
  }
  if (relPreview) {
    if (ownedVideo) {
      lines.push(`<a href="${ownedVideo}"><img src="${relPreview}" alt="${escHtml(item.title)}" width="720" /></a>`, '');
    } else {
      lines.push(`<img src="${relPreview}" alt="${escHtml(item.title)}" width="720" />`, '');
    }
  }
  lines.push('## Metadata', '');
  lines.push('- **Collection:** Awesome Opus 5.6 Videos (Opus 5.5 & Fable 5.2 Live Baselines)');
  lines.push(`- **Category:** ${item.category}`);
  lines.push(`- **Model / Baseline:** ${item.modelTag}`);
  if (item.duration) lines.push(`- **Duration:** ${item.duration}`);
  if (item.aspectRatio) lines.push(`- **Aspect Ratio:** ${item.aspectRatio}`);
  if (item.tags?.length) lines.push(`- **Tags:** ${item.tags.join(', ')}`);
  if (item.author) lines.push(`- **Creator Credit:** ${item.author}`);
  if (ownedVideo) lines.push(`- **BeatAPI Video:** [Watch WebM](${ownedVideo})`);
  if (item.summary) lines.push('', '## Notes', '', item.summary);
  lines.push('', '## Prompt', '', '~~~~text', item.prompt || 'Prompt excerpt archived from creator post.', '~~~~', '');
  lines.push(
    '---',
    '',
    `Run today on [Claude Opus 5.5 API (65% off on BeatAPI)](${URLS.opusApi}) · [Pure-Code Video Guide](${URLS.videoBlog}) · [Live Pricing](${URLS.pricing}) · [API Docs](${URLS.docs}) · [Back to gallery](../README.md)`,
    '',
  );
  return lines.join('\n');
}

function buildReadme(lang) {
  const isZh = lang === 'zh';
  const altLink = isZh ? '[English](./README.md) · **简体中文**' : '**English** · [简体中文](./README.zh-CN.md)';
  const catOrder = CATEGORIES.map((x) => x.id);
  const byCat = new Map(catOrder.map((id) => [id, []]));
  for (const item of cases) {
    const cid = byCat.has(item.categoryId) ? item.categoryId : catOrder[0];
    byCat.get(cid).push(item);
  }

  const navLine = isZh
    ? `[Claude Opus 5.5 API（省 65%）](${URLS.opusApi}) · [纯代码视频实战指南](${URLS.videoBlog}) · [实时透明定价](${URLS.pricing}) · [API 文档](${URLS.docs}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n 节点与工作流](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6)`
    : `[Claude Opus 5.5 API (65% Off)](${URLS.opusApi}) · [Pure-Code Video Guide](${URLS.videoBlog}) · [Live Pricing](${URLS.pricing}) · [API Docs](${URLS.docs}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n Workflows](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6)`;

  const sections = [
    '<!-- Generated by scripts/build.mjs. Edit data/cases.json or data/x-sightings.json and run `node scripts/build.mjs`. -->',
    '',
    `<p align="center"><a href="${URLS.opusApi}"><img src="./assets/readme-hero.webp" alt="Claude Opus 5.6 API and Creative Coding Video Gallery by BeatAPI" width="100%" /></a></p>`,
    '',
    isZh
      ? '# Claude Opus 5.6 API 追踪与创意编程视频画廊（Awesome Opus 5.6 Videos）'
      : '# Claude Opus 5.6 API & Creative Coding Video Gallery (Awesome Opus 5.6 Videos)',
    '',
    altLink,
    '',
    isZh
      ? '追踪 **Claude Opus 5.6 API** 社区一手灰度实测（26 条已核验 X 原帖 · `Community-Reported · Unconfirmed`），并保留 60 条 BeatAPI 自托管 **Claude Opus 5.5 / Fable 5.2** 现网创意编程视频基线。截至 **2026-12-16**，Anthropic 尚未官宣 Claude Opus 5.6（无官方 model ID、无官价）；开发者今天即可经 [BeatAPI Claude Opus 5.5 API](${URLS.opusApi}) 以官方 35% 价格（立省 65%）跑通全部管线。'.replace('${URLS.opusApi}', URLS.opusApi)
      : `Curated **Claude Opus 5.6 API** release tracker featuring **26 verified first-party X stealth sightings** (\`Community-Reported · Unconfirmed\`) plus **60 BeatAPI self-hosted Claude Opus 5.5 & Fable 5.2 live creative-coding video baselines**. As of **2026-12-16**, Anthropic has not announced Claude Opus 5.6 (no official model ID or pricing); developers can run the exact same Messages API and Prompt Caching pipeline today on [Claude Opus 5.5 API on BeatAPI](${URLS.opusApi}) at 65% off official list rates.`,
    '',
    navLine,
    '',
  ];

  // TL;DR + Evidence Boundary
  if (isZh) {
    sections.push(
      '## TL;DR 与事实边界（2026-12-16 核验）',
      '',
      '- **官方最新现网旗舰仍是 `claude-opus-5-5`**（2026-09-22 发布，1M 上下文 / 128K 输出，Anthropic 官价 `$4.00 / $20.00` per 1M tokens）。',
      '- **Claude Opus 5.6 尚未官宣**：目前无官方 model ID、无官方定价、无正式发布日期；11 月 24 日至 12 月 15 日流出的 `Opus 5.6 / Opus-next / Opus 5.5 Extra` 均标注为 `Community-Reported · Unconfirmed`。',
      '- **今天就能落地的低成本基线**：BeatAPI 现网实测 `claude-opus-5-5` 价格为 **Input `$1.40` / Cached Read `$0.07` / Output `$7.00` per 1M tokens（立省 65%）**，`claude-fable-5-2` 为 `$2.80 / $14.00`。',
      `- **Day-1 平滑切流**：先用现网 \`claude-opus-5-5\` 固化评测集、Prompt Caching 与 \`window.seek(t)\` 渲染管线（详见[纯代码视频实战指南](${URLS.videoBlog})），官宣上线后仅切一行 \`CLAUDE_MODEL\`。`,
      '',
      '### Claude Opus 5.6 灰度与发布状态表（2026-12-16）',
      '',
      '| 核验维度 | 当前状态（2026-12-16） | 说明 |',
      '| --- | --- | --- |',
      '| Anthropic 官方现役旗舰 | `claude-opus-5-5`（2026-09-22）& `claude-fable-5-2` | BeatAPI 现网可用，`claude-opus-5-5` 支持 1M context / 128K output |',
      '| 社区灰度信号窗口 | 2026-11-24 至 2026-12-15（`Community-Reported · Unconfirmed`） | 下方收录 26 条一手 X 原作者实测链接，含 3D/WebGPU、SVG、测速与盲测证伪 |',
      '| 官方 `claude-opus-5-6` API | 未官宣（无 model ID / 无官价 / 无发布日） | 官宣后第一时间在 `BeatAPI/claude-opus-5-6-api` 探测脚本与本库切为 Verified 实测 |',
      '',
    );
  } else {
    sections.push(
      '## TL;DR & Evidence Boundary (Verified 2026-12-16)',
      '',
      '- **Current official flagship is `claude-opus-5-5`** (released 2026-09-22, 1M context / 128K max output, Anthropic list `$4.00` input / `$20.00` output per 1M tokens).',
      '- **Claude Opus 5.6 is unannounced**: no official model ID, pricing, or release date exists as of 2026-12-16. All Nov 24–Dec 15 `Opus 5.6 / Opus-next / Opus 5.5 Extra` sightings below are strictly labeled **`Community-Reported · Unconfirmed`**.',
      '- **Run the live pipeline today at 65% off**: on BeatAPI, live `claude-opus-5-5` is **$1.40 input / $0.07 cached read / $7.00 output per 1M tokens** (65% below official list); `claude-fable-5-2` is `$2.80 / $14.00`.',
      `- **Day-1 one-line swap**: lock your deterministic \`window.seek(t)\` renderer, Prompt Caching, and visual evaluation loop on \`claude-opus-5-5\` today (see our [Pure-Code Video Guide](${URLS.videoBlog})), then flip \`CLAUDE_MODEL\` on Day 1.`,
      '',
      '### Claude Opus 5.6 Release & Stealth Watchlist (as of 2026-12-16)',
      '',
      '| Signal | Verified Status (2026-12-16) | Notes |',
      '| --- | --- | --- |',
      '| Official Anthropic flagship | `claude-opus-5-5` (Sep 22, 2026) & `claude-fable-5-2` | Both live on BeatAPI (`claude-opus-5-5`: 1M context / 128K output) |',
      '| Community stealth sightings | Nov 24 – Dec 15, 2026 (`Community-Reported · Unconfirmed`) | 26 verified first-party X author posts archived below + `data/x-sightings.json` |',
      '| Official `claude-opus-5-6` API | Unannounced (no model ID, no official pricing, no launch date) | Tracked via `GET /v1/models` probe in `BeatAPI/claude-opus-5-6-api` |',
      '',
    );
  }

  // Pinned Section: 26 X Sightings
  if (isZh) {
    sections.push(
      '## 置顶专区：Reported Claude Opus 5.6 / Opus-Next X Sightings (Nov–Dec 2026 · Community-Reported)',
      '',
      '> **证据边界声明**：以下 **26 条** 全部为 2026-11-24 至 2026-12-15 期间经核实的 X 原作者本人一手帖文（机器可读版见 [`data/x-sightings.json`](./data/x-sightings.json)），状态统一标为 `Community-Reported · Unconfirmed`。社区同时对无开源源码的视频保持审慎（见 `x-25`、`x-26`）。',
      '',
      renderSightingsTable('zh'),
      '',
      '### 基于 26 条 X 实测与开发者社区（`r/ClaudeAI`、`r/ClaudeCode`、`r/singularity`、`r/Anthropic`）提炼的 5 大潜在演进方向',
      '',
      '1. **原生底层图形与纯代码视听跃迁（Zero-Asset WebGPU / Three.js / SVG / Procedural Audio）**：出现多起 2 小时自主编码从零手写 WebGPU 渲染器（`x-01`、`x-02`）、单 HTML 81.6 秒 Three.js 短片《The Tea Ride》（`x-03`）与纯代码 2D 动漫/无 TTS 程序化配乐（`x-06`、`x-08`）。',
      '2. **自主审美判断与叙事闭环（Unprompted Taste & Self-Editing Polish）**：如 12.8M 浏览的自编辑演示《The Last Boring Slide》（`x-05`）与空中巨龟体素宝塔（`x-04`），在极简指令下展现出跨页伏笔呼应与构图审美。',
      '3. **工具调用批量化与长程 Agent Token 效率抬升（Tool-Call Batching & Token Efficiency）**：单用户实测报告 291 tok/s 峰值与 1–1.5s TTFT（`x-16`），44 小时生产 Claude Code 遥测记录调用次数由 358–842 降至 57–114、总 Token 下降 5–8 倍（`x-17`）；同时开放式 3D 任务出现 47–75 分钟“更久思考换更高上限”的分化（`x-11`、`x-13`、`x-18`）。',
      '4. **多轮视觉回读与 Blender/Unreal MCP 管线纠错**：在官方 Blender Connector 与 Unreal 5.8 MCP 实战中，灰度节点在“粗糙首稿 → 2–3 轮视觉批评修正”闭环内遵循度高（`x-19`、`x-20`、`x-22`）。',
      '5. **更晚的知识截止窗口与“降噪克制”工程诉求**：无联网盲测显示 24/24 vs 现网 API Opus 5.5 0/42 命中 2026 年 5 月事件（`x-24`，另见 `x-25` 关于刷新快照的证伪边界）；同时 `r/ClaudeCode` 与 `r/ClaudeAI` 开发者最迫切的呼声是解决“Token Monster + 缓存占账单 66%+ + 过度工程”，要求在保持 Messages API 零改造兼容的前提下做到更克制的 minimal diff 与更低总成本。',
      '',
    );
  } else {
    sections.push(
      '## Reported Claude Opus 5.6 / Opus-Next X Sightings (Nov–Dec 2026 · Community-Reported)',
      '',
      '> **Evidence notice:** All **26 entries** below link directly to verified first-party X author posts from 2026-11-24 through 2026-12-15 (machine-readable JSON: [`data/x-sightings.json`](./data/x-sightings.json)). Every sighting is **`Community-Reported · Unconfirmed`** until Anthropic publishes an official release. See `x-25` and `x-26` for critical verification caveats.',
      '',
      renderSightingsTable('en'),
      '',
      '### 5 Potential Upgrades & Engineering Signals (X Sightings + `r/ClaudeAI` / `r/ClaudeCode` / `r/singularity` / `r/Anthropic`)',
      '',
      '1. **Zero-Asset WebGPU, Three.js, SVG & Procedural Audio**: multiple 2-hour autonomous builds writing raw WebGPU renderers from scratch (`x-01`, `x-02`), an 81.6s single-HTML Three.js film *The Tea Ride* (`x-03`), and pure-code 2D anime with procedural Web Audio synthesis (`x-06`, `x-08`).',
      '2. **Unprompted Aesthetic Taste & Self-Editing Polish**: exemplified by the 12.8M-view *The Last Boring Slide* (`x-05`, with a subtle 1-degree tilted-arrow callback) and the spontaneous sky-turtle voxel pagoda framing (`x-04`).',
      '3. **Tool-Call Batching & Long-Horizon Token Efficiency**: one single-user benchmark reported 291 tok/s peak and 1–1.5s TTFT (`x-16`), and a 44-hour Dec 3–5 Claude Code telemetry log recorded 57–114 calls / 4.5–9.3M tokens vs. 358–842 calls / 27.8–65.1M tokens (`x-17`), while open-ended 3D runs showed 47–75 minute compute-for-quality divergence (`x-11`, `x-13`, `x-18`).',
      '4. **Multi-Turn Visual Critique & MCP / Blender Scene Recovery**: strong adherence across 2–3 critique-and-patch turns in official Blender Connector and Unreal Engine 5.8 MCP pipelines (`x-19`, `x-20`, `x-22`).',
      '5. **Post-May-2026 Cutoff & Minimal-Diff Engineering Demand**: no-search probes hit 24/24 on routed Claude Code vs. 0/42 on public Opus 5.5 API (`x-24`, with refreshed-snapshot caveats in `x-25`). Meanwhile, developers in `r/ClaudeCode` and `r/ClaudeAI` emphasize practical TCO over flashy demos: cutting "Token Monster" over-engineering, keeping Messages API / Tool Use / Prompt Caching drop-in compatible, and lowering Prompt Cache Read costs that often exceed **66% of heavy agent bills**.',
      '',
    );
  }

  // Live 60-Case Baseline Gallery
  const tocLines = CATEGORIES.filter((cat) => (byCat.get(cat.id) || []).length > 0).map((cat) => {
    const label = isZh ? cat.zh : cat.en;
    return `- [${label}](#${anchorId(label)}) (${byCat.get(cat.id).length})`;
  });

  if (isZh) {
    sections.push(
      '---',
      '',
      '## 60 条现网可复现基线画廊（BeatAPI 自托管 Claude Opus 5.5 & Fable 5.2）',
      '',
      '下方 **60 张视觉卡片** 全部由 BeatAPI 永久自托管预览图与 WebM 样片，代表现网立刻可跑的基线水平，供 Opus 5.6 官宣当天逐题对照复测。',
      '',
      ...tocLines,
      `- [查看 60 条完整提示词索引表](./prompts/README.md) (${cases.length})`,
      '',
    );
  } else {
    sections.push(
      '---',
      '',
      '## 60 Self-Hosted Live Baselines (Claude Opus 5.5 & Fable 5.2)',
      '',
      'All **60 visual cards** below are self-hosted by BeatAPI with permanent preview frames and WebM clips—giving you reproducible live baselines on `claude-opus-5-5` and `claude-fable-5-2` today for Day-1 Opus 5.6 A/B comparisons.',
      '',
      ...tocLines,
      `- [Browse all ${cases.length} prompts table](./prompts/README.md) (${cases.length})`,
      '',
    );
  }

  for (const cat of CATEGORIES) {
    const list = byCat.get(cat.id) || [];
    if (!list.length) continue;
    const label = isZh ? cat.zh : cat.en;
    sections.push(`### ${label}`, '', renderVisualGrid(list, lang), '');
  }

  // Real Cost Math + Limitations + FAQ (aligned with official blog structure)
  if (isZh) {
    sections.push(
      '## 真实成本算例（2026-12-16 现网 `/v1/pricing` 核验）',
      '',
      '重度 Claude Code 与多轮纯代码视频迭代中，社区账单审计显示 **Prompt Cache Read 常占总费用 66% 以上**。对比现网 `claude-opus-5-5` 单价：',
      '',
      '| 模型 | Anthropic 官价（每百万 Token） | BeatAPI 现网价（每百万 Token） | 对比官价节省 | 状态 |',
      '| --- | --- | --- | --- | --- |',
      '| `claude-opus-5-5` | Input `$4.00` / Output `$20.00` | **Input `$1.40` / Cached `$0.07` / Output `$7.00`** | **立省 65%** | Live 现网可用 |',
      '| `claude-fable-5-2` | — | Input `$2.80` / Output `$14.00` | — | Live 现网可用 |',
      '| Claude Opus 5.6 | 未官宣（无官价） | 未官宣（官宣后 Day-1 跟进接入） | 待官宣更新 | Pre-launch Watch |',
      '',
      '**透明算账示例（单次 60 秒纯代码视频 8 轮迭代）**：假设每轮发送 `15,000` 非缓存输入 + `100,000` 缓存命中输入 + `6,000` 输出 Token（8 轮合计 `120K` 非缓存输入、`800K` 缓存读取、`48K` 输出）：',
      '- **BeatAPI 现网 `claude-opus-5-5`**：`0.12 × $1.40 + 0.80 × $0.07 + 0.048 × $7.00 = $0.168 + $0.056 + $0.336 = $0.56`。',
      '- **Anthropic 官方标准估算**（按官方 `$4.00` 输入 / `$0.40` 缓存读取 / `$20.00` 输出）：`0.12 × $4.00 + 0.80 × $0.40 + 0.048 × $20.00 = $0.48 + $0.32 + $0.96 = $1.76`（BeatAPI 实测节省约 68%，标准非缓存口径严格立省 65%）。',
      `- 更多实时费率见 [BeatAPI 透明定价页](${URLS.pricing}) 与 [API 文档](${URLS.docs})。`,
      '',
      '## 局限与核验边界（Limitations）',
      '',
      '- **无官方 Opus 5.6 参数**：截至 2026-12-16 尚无任何官方 `claude-opus-5-6` model ID 或官价，所有灰度实测不得等同于最终正式版表现。',
      '- **无源码演示不作为能力证明**：社区（`x-26`、`r/ClaudeAI`）已发现多起疑似混入非纯代码素材的病毒视频；仅以可本地运行的单文件 HTML / Python 源码为准。',
      '- **测速与耗时分化**：低并发灰度池可能拉高瞬时 tok/s（`x-16`），而开放式 3D 任务在不同 checkpoint 下曾出现 47–75 分钟长耗时（`x-11`、`x-18`），生产环境务必配置超时与预算上限。',
      '- **知识截止探测的边界**：答对 2026 年 5 月事件仅证明较新知识截止点，不能单凭此确认底层架构已升级为 5.6（`x-25`）。',
      '',
      '## 常见问题（FAQ）',
      '',
      '1. **Claude Opus 5.6 API 现在能调用了吗？**  \n   不能。截至 2026-12-16 Anthropic 尚未官宣 Opus 5.6，不存在官方 model ID。现在可直接用 `claude-opus-5-5` 搭好完整管线，并运行 `BeatAPI/claude-opus-5-6-api` 里的 `/v1/models` 探测脚本等待上线。',
      '2. **纯代码生成的 HTML 动画如何稳定转成 60fps MP4？**  \n   关键是让模型暴露确定性时间轴接口 `window.seek(t)`（严禁只依赖 `requestAnimationFrame` 实时录屏），由无头浏览器逐帧渲染再交给 FFmpeg 合成。完整脚手架见 [`BeatAPI/claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) 与[纯代码视频实战指南](https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5?utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos)。',
      '3. **如何在 Claude Code / Cursor 中无缝复用 BeatAPI 并为 5.6 做好 Day-1 准备？**  \n   使用标准 Anthropic Messages 协议指向 `https://api.beatapi.io`，或安装配套 [`BeatAPI/claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp)，默认跑 `claude-opus-5-5`，待官宣后修改一个环境变量 `CLAUDE_MODEL` 即可切流。',
      '4. **为什么说 Prompt Caching 对编码 Agent 最关键？**  \n   多轮代码修改反复发送长系统提示与仓库上下文，开启 `cache_control: {"type": "ephemeral"}` 后，BeatAPI 上 `claude-opus-5-5` 缓存读取仅 `$0.07 / 1M tokens`，大幅压缩长程 Agent 账单。',
      '',
      '## 配套 Claude Opus 5.6 开发者生态仓',
      '',
      '- [`BeatAPI/awesome-opus-5-6-videos`](https://github.com/BeatAPI/awesome-opus-5-6-videos) — 本仓：26 条 X 一手灰度追踪 + 60 条自托管现网视频基线',
      '- [`BeatAPI/claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) — Python / Node.js / TypeScript / cURL Starter Kit、`/v1/models` 上线探测脚本与 `window.seek(t)` 转 MP4 脚手架',
      '- [`BeatAPI/claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp) — 面向 Claude Code / Cursor / Windsurf 的轻量 MCP Server（`@beatapi/claude-opus-5-6-mcp`）',
      '- [`BeatAPI/n8n-nodes-claude-opus-5-6`](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) — n8n 社区节点与免安装原生 HTTP 工作流（Messages API / Prompt Caching / Day-1 切换）',
      '',
      '## 版权与署名说明',
      '',
      '26 条 X 灰度追踪均直接链接至经核实的原作者本人 X 帖文；60 条自托管基线预览由 BeatAPI 托管并保留原作者署名，不含任何第三方聚合平台链接。详见 [LICENSE.md](./LICENSE.md)。',
      '',
    );
  } else {
    sections.push(
      '## Real Cost Math (Verified 2026-12-16 via Live `/v1/pricing`)',
      '',
      'In heavy Claude Code and multi-pass pure-code video workflows, developer audits consistently show **Prompt Cache Read accounts for 66%+ of total spend**. Compare live rates:',
      '',
      '| Model ID | Anthropic Official (per 1M tokens) | BeatAPI Live (per 1M tokens) | Savings vs. Official | Status |',
      '| --- | --- | --- | --- | --- |',
      '| `claude-opus-5-5` | Input `$4.00` / Output `$20.00` | **Input `$1.40` / Cached `$0.07` / Output `$7.00`** | **65% off** | Live today |',
      '| `claude-fable-5-2` | — | Input `$2.80` / Output `$14.00` | — | Live today |',
      '| Claude Opus 5.6 | Unannounced (no official price) | Unannounced (Day-1 support on release) | TBD on launch | Pre-launch watch |',
      '',
      '**Worked Example (8-pass pure-code video iteration)**: assume each pass sends `15,000` uncached input tokens, reads `100,000` cached repo/brief tokens, and generates `6,000` output tokens (`120K` uncached input, `800K` cached read, `48K` output total):',
      '- **BeatAPI live `claude-opus-5-5`**: `0.12 × $1.40 + 0.80 × $0.07 + 0.048 × $7.00 = $0.168 + $0.056 + $0.336 = $0.56`.',
      '- **Anthropic standard estimate** (`$4.00` input / `$0.40` cache read / `$20.00` output): `0.12 × $4.00 + 0.80 × $0.40 + 0.048 × $20.00 = $0.48 + $0.32 + $0.96 = $1.76` (65% off base input/output and even stronger effective savings with heavy `$0.07/1M` cache reads).',
      `- Check live rates on [BeatAPI Pricing](${URLS.pricing}) or jump into the [API Docs](${URLS.docs}).`,
      '',
      '## Limitations & Epistemic Boundaries',
      '',
      '- **Unannounced release**: as of 2026-12-16, Anthropic has not published an official `claude-opus-5-6` model ID, rate card, or release date. Stealth sightings do not guarantee final GA behavior.',
      '- **No-source clips are not proof**: community scrutiny (`x-26`, `r/ClaudeAI`) flagged viral clips with non-code artifacts; always verify against reproducible single-file HTML or Python source.',
      '- **Latency & checkpoint variance**: low-concurrency stealth pools can inflate peak tok/s (`x-16`), while open-ended 3D runs spanned 47–75 minutes (`x-11`, `x-18`). Always enforce client timeouts and call budgets.',
      '- **Knowledge-cutoff caveat**: answering a May 2026 event proves a newer training cutoff, not necessarily a brand-new architecture (`x-25`).',
      '',
      '## FAQ',
      '',
      '1. **Is the Claude Opus 5.6 API live yet?**  \n   No. As of 2026-12-16, Anthropic has not announced Claude Opus 5.6 or published an official model ID. You can run the live flagship `claude-opus-5-5` today on BeatAPI at 65% off and monitor `/v1/models` with the probe script in `BeatAPI/claude-opus-5-6-api`.',
      '2. **How do I render Claude-generated HTML animations to deterministic 60fps MP4?**  \n   Require a deterministic `window.seek(t)` hook instead of real-time screen capture, step frame-by-frame in headless Chromium, and encode with FFmpeg. See [`BeatAPI/claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) and our [Pure-Code Video Guide](https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5?utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos).',
      '3. **How do I prepare Claude Code, Cursor, or Windsurf for a Day-1 Opus 5.6 switch?**  \n   Point your Anthropic Messages client at `https://api.beatapi.io` (or install [`BeatAPI/claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp)) using `CLAUDE_MODEL=claude-opus-5-5` today, then swap the single environment variable when Anthropic publishes the official ID.',
      '4. **Why does Prompt Caching matter so much for Opus coding workflows?**  \n   Iterative code edits resend long system prompts and repository context on every turn. Enabling `cache_control: {"type": "ephemeral"}` drops BeatAPI cache reads on `claude-opus-5-5` to **$0.07 per 1M tokens**.',
      '',
      '## Claude Opus 5.6 API Developer Ecosystem by BeatAPI',
      '',
      '- [`BeatAPI/awesome-opus-5-6-videos`](https://github.com/BeatAPI/awesome-opus-5-6-videos) — This repository: 26 verified X stealth sightings + 60 self-hosted live baseline videos',
      '- [`BeatAPI/claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) — Python, Node.js, TypeScript & cURL starter kit, `/v1/models` release probe, Prompt Caching math & `window.seek(t)` HTML-to-MP4 renderer',
      '- [`BeatAPI/claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp) — Lightweight MCP server (`@beatapi/claude-opus-5-6-mcp`) for Claude Code, Cursor & Windsurf',
      '- [`BeatAPI/n8n-nodes-claude-opus-5-6`](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) — n8n community node + zero-install native HTTP workflows for Messages API, Prompt Caching & Day-1 model swap',
      '',
      '## Credits & License',
      '',
      'All 26 X sightings link directly to verified first-party creator posts on `x.com`. All 60 baseline previews are self-hosted by BeatAPI with creator handle attribution and zero third-party aggregator links. See [LICENSE.md](./LICENSE.md).',
      '',
    );
  }

  return sections.join('\n');
}

function buildPromptsIndex() {
  const lines = [
    `# All ${cases.length} Live Baseline Prompts — Awesome Opus 5.6 Videos`,
    '',
    `Machine-readable catalogs: [\`data/cases.json\`](../data/cases.json) (60 live baselines) · [\`data/x-sightings.json\`](../data/x-sightings.json) (26 community-reported X sightings) · [Back to README](../README.md)`,
    '',
    '| # | Title | Category | Model / Baseline | Creator Credit | File |',
    '| --- | --- | --- | --- | --- | --- |',
  ];
  cases.forEach((item, i) => {
    lines.push(`| ${i + 1} | ${escPipe(item.title)} | ${item.category} | ${item.modelTag} | ${item.author || 'Creator'} | [Prompt](./${item.slug}.md) |`);
  });
  lines.push('');
  return lines.join('\n');
}

await rm(promptsDir, { recursive: true, force: true });
await mkdir(promptsDir, { recursive: true });

for (const item of cases) {
  await writeFile(new URL(`${item.slug}.md`, promptsDir), buildPromptFile(item), 'utf8');
}
await writeFile(new URL('README.md', promptsDir), buildPromptsIndex(), 'utf8');
await writeFile(new URL('README.md', root), buildReadme('en'), 'utf8');
await writeFile(new URL('README.zh-CN.md', root), buildReadme('zh'), 'utf8');

console.log(`Built awesome-opus-5-6-videos: ${sightings.length} X sightings + ${cases.length} live baselines`);
