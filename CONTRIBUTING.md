# Contributing to awesome-opus-5-6-videos

Thank you for helping build the most reliable, source-backed prompt and demo library for **Claude Opus 5.6**!

## What we accept

1. **Verified Claude Opus 5.6 & Sonnet 5.6 showcases** — Pure-code videos, 3D/WebGPU scenes, SVG animations, playable apps, and coding-agent runs using `claude-opus-5-6` or `claude-sonnet-5-6`.
2. **Side-by-side comparisons** — Same-prompt comparisons against earlier Claude releases (`claude-opus-5-5`, `claude-sonnet-5-5`) with clear model labels.
3. **Honest provenance** — Every submission must include:
   - Primary creator link (first-party X post, GitHub repo, official doc, or demo URL)
   - Accurate model label
   - Exact prompt text (or a concise note when the creator did not publish the full prompt)

## How to submit

- **Fastest:** Open an issue on [BeatAPI/awesome-opus-5-6-videos](https://github.com/BeatAPI/awesome-opus-5-6-videos/issues) with the primary creator link and summary.
- **Pull Request:**
  1. Add your entry to `data/x-sightings.json`.
  2. Run `npm run build && npm run check` to regenerate and verify `README.md`, `README.zh-CN.md`, and `prompts/`.
  3. Open a PR with a link to the primary source.
