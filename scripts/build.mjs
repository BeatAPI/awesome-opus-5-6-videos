import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const checkMode = process.argv.includes('--check');
const root = new URL('..', import.meta.url);
const rootPath = root.pathname;
const pack = JSON.parse(await readFile(new URL('data/x-sightings.json', root), 'utf8'));
const sightings = pack.sightings || [];
const promptsDir = new URL('prompts/', root);

const UTM = 'utm_source=github&utm_medium=readme&utm_campaign=awesome-opus-5-6-videos';
const URLS = {
  opus56Api: `https://beatapi.io/claude-opus-5-6-api?${UTM}`,
  sonnet56Api: `https://beatapi.io/claude-sonnet-5-6-api?${UTM}`,
  opus56Gallery: `https://beatapi.io/claude-opus-5-6-prompts?${UTM}`,
  docs: `https://docs.beatapi.io/api-reference/text-api/claude-messages?${UTM}`,
  pricing: `https://beatapi.io/pricing?${UTM}`,
  videoBlog: `https://beatapi.io/blog/how-to-make-videos-with-claude-opus-5-5?${UTM}`,
  releaseBlog: `https://beatapi.io/blog/claude-opus-5-6-release-date?${UTM}`,
};

const CATEGORIES = [
  { id: '3d-webgpu', en: 'Claude 3D Builds and WebGPU Worlds', zh: 'Claude 3D 构建与 WebGPU 世界' },
  { id: 'physics-simulation', en: 'Physics Simulation', zh: '物理模拟' },
  { id: 'svg-motion-film', en: 'Animation, SVG, Canvas and WebGPU Films', zh: '动画解说、SVG、Canvas 与纯代码短片' },
  { id: 'frontend-ui-design', en: 'Frontend and UI Design', zh: '前端界面与交互设计' },
  { id: 'coding-agent', en: 'Agentic Coding, MCP and Hardware Labs', zh: 'Agentic Coding、MCP 与硬件实验室' },
  { id: 'interactive-apps-games', en: 'Interactive Apps and Playable Games', zh: '交互应用与可玩游戏' },
  { id: 'docs-research-dataviz', en: 'Complex Docs, Research and Data Viz', zh: '复杂文档、投研与数据可视化' },
  { id: 'claude-duet', en: 'Claude Duet', zh: 'Claude Duet 多通道协作' },
  { id: 'side-by-side', en: 'Side-by-Side Comparisons (Pre-Launch Archive)', zh: '同题实测对比（发布前归档）' },
  { id: 'speed-efficiency', en: 'Speed and Token Efficiency (Pre-Launch Archive)', zh: '推理速度与 Token 效率（发布前归档）' },
  { id: 'verification', en: 'Verification, Diffs and Telemetry (Pre-Launch Archive)', zh: '盲测验证、源码差异与遥测（发布前归档）' },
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

function makeShortTitle(s) {
  const raw = String(s.short_title || s.title || '').replace(/\s+/g, ' ').trim();
  if (raw.length <= 54) return raw;
  const trimmed = raw.slice(0, 51).replace(/\s+\S*$/, '').replace(/[:;,—.-]+$/, '').trim();
  return `${trimmed}...`;
}

function phaseBadge(s, lang) {
  const isZh = lang === 'zh';
  if (s.source_role === 'opus-5-6-official') return isZh ? '官方' : 'Official';
  if (s.release_phase === 'post-launch-ga') return 'GA';
  if (s.source_role === 'duet-context') return isZh ? 'Duet 背景' : 'Duet Context';
  return isZh ? '归档' : 'Archive';
}

function makeShortSub(s, lang) {
  const badge = phaseBadge(s, lang);
  const stack = (s.tech_stack || [])[0] || s.category;
  const m = String(s.metrics_note || '');
  const viewMatch = m.match(/(\d+(?:\.\d+)?[KM]\+?\s*views|\d+\s*tok\/s|\d+(?:\.\d+)?s\b|\d+h\b|\d+\s*min|\d+\/\d+)/i);
  const tag2 = viewMatch ? viewMatch[1] : s.posted_date;
  return `${badge} · ${stack} · ${tag2}`;
}

function sortCategoryItems(list) {
  const rank = (s) => {
    if (s.source_role === 'opus-5-6-official') return 0;
    if (s.release_phase === 'post-launch-ga') return 1;
    if (s.source_role === 'duet-context') return 2;
    return 3;
  };
  return list
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const ra = rank(a.item);
      const rb = rank(b.item);
      if (ra !== rb) return ra - rb;
      return a.idx - b.idx;
    })
    .map((x) => x.item);
}

function renderVisualGrid(items, lang) {
  const isZh = lang === 'zh';
  const detailsWord = isZh ? '详情' : 'Details';
  const rows = [];
  for (let i = 0; i < items.length; i += 3) {
    const chunk = items.slice(i, i + 3);
    const tds = chunk.map((s) => {
      const shortT = makeShortTitle(s);
      const sub = makeShortSub(s, lang);
      return [
        `<td width="33%" valign="top">`,
        `<a href="./prompts/${s.id}.md"><img src="${escHtml(s.media_preview_url)}" alt="${escHtml(shortT)}" width="100%"></a><br>`,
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
    : ['ID', 'Date', 'Creator & Case', 'Tech Stack', 'Details'];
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

function buildDetailPage(s) {
  const phaseLabel = s.source_role === 'opus-5-6-official'
    ? 'Official @claudeai Launch Demo · GA LIVE'
    : s.release_phase === 'post-launch-ga'
      ? 'Post-Launch GA Showcase · Opus 5.6 LIVE'
      : s.source_role === 'duet-context'
        ? 'Pre-Launch Claude Duet Context · Verified'
        : 'Pre-Launch Verified Archive · Opus 5.6 LIVE';
  const lines = [
    `# ${s.title}`,
    '',
    `> Phase: \`${phaseLabel}\` · Scenario: \`${s.scenario}\` · Date: \`${s.posted_date}\` · Track: \`${s.category}\``,
    '',
  ];
  if (s.media_preview_url) {
    lines.push(
      `<a href="${escHtml(s.post_url)}"><img src="${escHtml(s.media_preview_url)}" alt="${escHtml(s.title)}" width="720" /></a>`,
      ''
    );
  }
  lines.push(
    '## Source & Metadata',
    '',
    `- **ID:** \`${s.id}\``,
    `- **Release Phase:** \`${s.release_phase}\` (\`${s.source_role}\`)`,
    `- **Scenario:** ${s.scenario}`,
    `- **Media Type:** \`${s.media_type}\``,
    `- **Creator:** [${s.author_handle}](${s.post_url}) (${s.author_name || s.author_handle})`,
    `- **Original X Post:** ${s.post_url}`,
    `- **Tech Stack:** ${(s.tech_stack || []).map((t) => `\`${t}\``).join(', ') || 'N/A'}`,
    `- **Observed Upgrade:** ${s.observed_upgrade || 'N/A'}`,
    `- **Metrics / Context:** ${s.metrics_note || 'N/A'}`,
    '',
    '## Summary',
    '',
    s.summary_en || '',
    '',
  );
  if (s.prompt_hint) {
    lines.push('## Prompt / Reproduction Hint', '', '```text', s.prompt_hint, '```', '');
  }
  lines.push(
    '---',
    '',
    `Run LIVE today on [Claude Opus 5.6 API ($1.40/$7.00 · 65% Off on BeatAPI)](${URLS.opus56Api}) · [Claude Sonnet 5.6 API ($0.70/$3.50 · 65% Off)](${URLS.sonnet56Api}) · [Interactive Gallery](${URLS.opus56Gallery}) · [Claude Messages API Docs](${URLS.docs}) · [Live Pricing](${URLS.pricing}) · [Back to Gallery](../README.md)`,
    '',
  );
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

  const total = sightings.length;
  const gaCount = sightings.filter((s) => s.release_phase === 'post-launch-ga').length;
  const offCount = sightings.filter((s) => s.source_role === 'opus-5-6-official').length;
  const commGaCount = gaCount - offCount;
  const preCount = sightings.filter((s) => s.release_phase === 'pre-launch-archive').length;
  const duetCtxCount = sightings.filter((s) => s.source_role === 'duet-context').length;
  const preObsCount = preCount - duetCtxCount;
  const visualCount = sightings.filter((s) => Boolean(s.media_preview_url)).length;
  const textCount = total - visualCount;

  const navLine = isZh
    ? `[Claude Opus 5.6 API（已上线 · 立省 65%）](${URLS.opus56Api}) · [Claude Sonnet 5.6 API（已上线 · 立省 65%）](${URLS.sonnet56Api}) · [在线 Opus 5.6 交互画廊](${URLS.opus56Gallery}) · [Claude Messages API 文档](${URLS.docs}) · [发布说明博客](${URLS.releaseBlog}) · [实时透明定价](${URLS.pricing}) · [纯代码视频实战指南](${URLS.videoBlog}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n 工作流](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) · [YouTube 实战视频](https://www.youtube.com/watch?v=UwExuYZVuOM) · [播客 EP08](https://open.spotify.com/episode/1OjXVWVs8wOvpNYVQay7Dy) · [GitBook 指南](https://wmhub.gitbook.io/beatapi/model-guides/claude-opus-5-6-api-preview-guide) · [完整 201 条索引表](./prompts/README.md)`
    : `[Claude Opus 5.6 API (LIVE · 65% Off)](${URLS.opus56Api}) · [Claude Sonnet 5.6 API (LIVE · 65% Off)](${URLS.sonnet56Api}) · [Live Opus 5.6 Prompt Gallery](${URLS.opus56Gallery}) · [Claude Messages API Docs](${URLS.docs}) · [Release Guide](${URLS.releaseBlog}) · [Live Pricing](${URLS.pricing}) · [Pure-Code Video Guide](${URLS.videoBlog}) · [API Starter Kit](https://github.com/BeatAPI/claude-opus-5-6-api) · [MCP Server](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [n8n Workflows](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6) · [YouTube Walkthrough](https://www.youtube.com/watch?v=UwExuYZVuOM) · [Podcast EP08](https://open.spotify.com/episode/1OjXVWVs8wOvpNYVQay7Dy) · [GitBook Guide](https://wmhub.gitbook.io/beatapi/model-guides/claude-opus-5-6-api-preview-guide) · [Full 201-Case Catalog](./prompts/README.md)`;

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
      ? `# Claude Opus 5.6 API — ${total} 条纯代码视频与创意编程画廊（Awesome Opus 5.6 Videos）`
      : `# Claude Opus 5.6 API — ${total} Pure-Code Video & Creative Coding Showcases (Awesome Opus 5.6 Videos)`,
    '',
    altLink,
    '',
    isZh
      ? `精选 **${total} 条**全网一手 X 原作者分享的 **Claude Opus 5.6** 实测案例（**${gaCount} 条发布后正式版 GA 案例**含 **${offCount} 条 \`@claudeai\` 官方演示** + **${commGaCount} 条社区正式版**，100% UTC 日期 \`>= 2026-12-21\`；+ **${preCount} 条发布前实测与 Duet 背景资料**，含 **${preObsCount} 条发布前观测** + **${duetCtxCount} 条发布前 Claude Duet 背景**；${visualCount} 张永久 \`cdn.beatapi.io\` WebP 视觉卡 + ${textCount} 条纯文字索引，覆盖 11 个场景分类与 7 大核心方向：Claude 3D 构建、物理模拟、动画解说/SVG/Canvas/WebGPU、前端界面与交互设计、Agentic Coding、复杂文档投研、Claude Duet）。**\`claude-opus-5-6\`**（\`$1.40\` 输入 / \`$0.07\` 缓存读 / \`$7.00\` 输出 per 1M tokens，较官价 \`$4.00/$20.00\` 立省 **65% OFF**）与 **\`claude-sonnet-5-6\`**（\`$0.70\` 输入 / \`$0.07\` 缓存读 / \`$3.50\` 输出，立省 **65% OFF**）现已在 [BeatAPI Claude Opus 5.6 API](${URLS.opus56Api}) 与 [Claude Sonnet 5.6 API](${URLS.sonnet56Api}) 正式 **LIVE**（原生 Anthropic Messages 协议，Base URL \`https://direct.beatapi.io\`）。`
      : `**${total} curated first-party X showcases** of **Claude Opus 5.6** (**${gaCount} post-launch GA cases** — **${offCount} official \`@claudeai\` launch demos** + **${commGaCount} community GA builds**, 100% UTC posted \`>= 2026-12-21\` — plus **${preCount} pre-launch archive & Duet context cases** — **${preObsCount} pre-launch observations** + **${duetCtxCount} pre-launch Claude Duet context posts**; ${visualCount} visual cards on permanent \`cdn.beatapi.io\` R2 WebP + ${textCount} text-only index rows across 11 tracks covering Claude 3D Builds, Physics Simulation, Animation/SVG/Canvas/WebGPU, Frontend & UI Design, Agentic Coding, Complex Docs/Research/Data Viz, and Claude Duet). **\`claude-opus-5-6\`** (\`$1.40\` input / \`$0.07\` cached read / \`$7.00\` output per 1M tokens, **65% off** Anthropic \`$4.00/$20.00\`) and **\`claude-sonnet-5-6\`** (\`$0.70\` input / \`$0.07\` cached read / \`$3.50\` output, **65% off**) are **LIVE** on [BeatAPI Claude Opus 5.6 API](${URLS.opus56Api}) and [Claude Sonnet 5.6 API](${URLS.sonnet56Api}) via native Anthropic Messages (\`https://direct.beatapi.io\`).`,
    '',
    navLine,
    '',
    catLinks,
    '',
  ];

  for (const cat of CATEGORIES) {
    const rawList = byCat.get(cat.id) || [];
    if (!rawList.length) continue;
    const list = sortCategoryItems(rawList);
    const label = isZh ? cat.zh : cat.en;
    const withThumb = list.filter((s) => Boolean(s.media_preview_url));
    const withoutThumb = list.filter((s) => !s.media_preview_url);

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
      '<summary><strong>LIVE 定价表（65% OFF）、成本算例（$0.56 vs $1.76）与配套生态仓</strong></summary>',
      '',
      '| 模型 ID | Input | Cached Input | Cache Write (5m) | Cache Write (1h) | Output | 较官价 |',
      '| :--- | ---: | ---: | ---: | ---: | ---: | :--- |',
      `| **\`claude-opus-5-6\`** ([API](${URLS.opus56Api})) | **\`$1.40\`** | **\`$0.07\`** | **\`$1.75\`** | **\`$2.80\`** | **\`$7.00\`** | **65% OFF**（官价 \`$4.00 / $20.00\`） |`,
      `| **\`claude-sonnet-5-6\`** ([API](${URLS.sonnet56Api})) | **\`$0.70\`** | **\`$0.07\`** | **\`$0.875\`** | **\`$1.40\`** | **\`$3.50\`** | **65% OFF**（官价 \`$2.00 / $10.00\`） |`,
      '',
      `- **Base URL**：\`https://direct.beatapi.io\`（备用 \`https://api.beatapi.io\`）；协议：Anthropic Messages API（详见 [Claude Messages API 文档](${URLS.docs})）。旧代 \`claude-opus-5-5\` 与 \`claude-sonnet-5-5\` 同价并行在线。`,
      `- **8 轮纯代码视频迭代算账**（120K 非缓存输入 + 800K 缓存读 + 48K 输出，使用 \`claude-opus-5-6\`）：BeatAPI **$0.56** vs 官方标准估算 **$1.76**。详见 [实时定价](${URLS.pricing}) 与 [纯代码视频实战指南](${URLS.videoBlog})。`,
      '- **配套 4 仓**：[`awesome-opus-5-6-videos`](https://github.com/BeatAPI/awesome-opus-5-6-videos) · [`claude-opus-5-6-api`](https://github.com/BeatAPI/claude-opus-5-6-api) · [`claude-opus-5-6-mcp`](https://github.com/BeatAPI/claude-opus-5-6-mcp) · [`n8n-nodes-claude-opus-5-6`](https://github.com/BeatAPI/n8n-nodes-claude-opus-5-6)。',
      '',
      '</details>',
      '',
      '<sub>全部 201 条均直链原作者 `x.com` 公开帖文，不含第三方聚合平台链接。详见 [LICENSE.md](./LICENSE.md)。</sub>',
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
      '<summary><strong>LIVE Pricing (65% Off), Real Cost Math ($0.56 vs $1.76) &amp; Ecosystem Repos</strong></summary>',
      '',
      '| Model ID | Input | Cached Input | Cache Write (5m) | Cache Write (1h) | Output | vs. Official |',
      '| :--- | ---: | ---: | ---: | ---: | ---: | :--- |',
      `| **\`claude-opus-5-6\`** ([API](${URLS.opus56Api})) | **\`$1.40\`** | **\`$0.07\`** | **\`$1.75\`** | **\`$2.80\`** | **\`$7.00\`** | **65% OFF** (official \`$4.00 / $20.00\`) |`,
      `| **\`claude-sonnet-5-6\`** ([API](${URLS.sonnet56Api})) | **\`$0.70\`** | **\`$0.07\`** | **\`$0.875\`** | **\`$1.40\`** | **\`$3.50\`** | **65% OFF** (official \`$2.00 / $10.00\`) |`,
      '',
      `- **Base URL**: \`https://direct.beatapi.io\` (fallback \`https://api.beatapi.io\`) via the Anthropic Messages endpoint ([Claude Messages API Docs](${URLS.docs})). \`claude-opus-5-5\` and \`claude-sonnet-5-5\` remain live in parallel at the same rates.`,
      `- **8-pass pure-code video math** (120K uncached input + 800K cached read + 48K output on \`claude-opus-5-6\`): **$0.56** on BeatAPI vs **$1.76** standard official estimate. See [Live Pricing](${URLS.pricing}) and [Pure-Code Video Guide](${URLS.videoBlog}).`,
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
    '# Full Claude Opus 5.6 Community Showcase Index (201 Cases)',
    '',
    `Machine-readable JSON: [\`data/x-sightings.json\`](../data/x-sightings.json) · Status: \`LIVE on BeatAPI\` (97 post-launch GA: 15 official \`@claudeai\` + 82 community; 104 pre-launch archive & Duet context) · [Claude Opus 5.6 API (65% Off)](${URLS.opus56Api}) · [Claude Sonnet 5.6 API (65% Off)](${URLS.sonnet56Api}) · [Back to Gallery](../README.md)`,
    '',
    '| ID | Phase | Date | Track | Creator & X Post | Tech Stack | Details |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const s of sightings) {
    const stack = (s.tech_stack || []).slice(0, 3).map((t) => `\`${escPipe(t)}\``).join(', ');
    lines.push(
      `| \`${s.id}\` | \`${escPipe(s.release_phase)}\` | ${s.posted_date} | \`${escPipe(s.category)}\` | [${escPipe(s.author_handle)}](${s.post_url}) — **${escPipe(s.title)}** | ${stack} | [Details](./${s.id}.md) |`
    );
  }
  lines.push('');
  return lines.join('\n');
}

const expectedFiles = new Map();
for (const s of sightings) {
  expectedFiles.set(`prompts/${s.id}.md`, buildDetailPage(s));
}
expectedFiles.set('prompts/README.md', buildCatalogIndex());
expectedFiles.set('README.md', buildReadme('en'));
expectedFiles.set('README.zh-CN.md', buildReadme('zh'));

if (checkMode) {
  let mismatches = 0;
  for (const [rel, expected] of expectedFiles.entries()) {
    try {
      const actual = await readFile(join(rootPath, rel), 'utf8');
      if (actual !== expected) {
        console.error(`CHECK MISMATCH: ${rel}`);
        mismatches++;
      }
    } catch {
      console.error(`CHECK MISSING: ${rel}`);
      mismatches++;
    }
  }
  try {
    const existingPromptFiles = (await readdir(join(rootPath, 'prompts'))).filter((f) => f.endsWith('.md'));
    for (const f of existingPromptFiles) {
      if (!expectedFiles.has(`prompts/${f}`)) {
        console.error(`CHECK EXTRA STALE FILE: prompts/${f}`);
        mismatches++;
      }
    }
  } catch {
    console.error('CHECK MISSING: prompts/ directory');
    mismatches++;
  }
  if (mismatches > 0) {
    console.error(`BUILD CHECK FAILED: ${mismatches} issue(s) out of sync. Run npm run build.`);
    process.exit(1);
  }
  console.log(`BUILD CHECK PASS (read-only): ${expectedFiles.size} generated files in sync.`);
} else {
  await rm(promptsDir, { recursive: true, force: true });
  await mkdir(promptsDir, { recursive: true });
  for (const [rel, content] of expectedFiles.entries()) {
    await writeFile(join(rootPath, rel), content, 'utf8');
  }
  const visualCount = sightings.filter((s) => Boolean(s.media_preview_url)).length;
  console.log(
    `Built clean 3-column LIVE gallery: ${sightings.length} cases (${visualCount} R2 WebP visual cards + ${sightings.length - visualCount} text-table rows + ${sightings.length} detail pages).`
  );
}
