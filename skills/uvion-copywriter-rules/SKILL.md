---
name: uvion-copywriter-rules
description: Use when modifying, reviewing, or extending Uvion's copywriter assistant. Covers prompt rules, UI options, structured output, Tag formatting, risk detection, deterministic rewriting, API settings, and result behavior.
---

# Uvion Copywriter Rules Skill

Use this skill before changing the 文案助手 module. It captures the product rules repeatedly refined in the current Uvion project and the implementation contract in `index.html`, `scripts/app.js`, and `styles/app.css`.

## Source Files

Primary implementation:
- `index.html`: section `#copywriter`, controls, result panel, risk buttons.
- `scripts/app.js`: prompt construction, option persistence, API request, risk detection, one-click rewrite, copy/clear behavior.
- `styles/app.css`: `.tool-layout`, `.control-panel`, `.result-panel`, `.switch-row`, `.copy-page-control`, `.risk-badge`, `.risk-rewrite-action`, `#copyOutput`.
- `styles/tokens.css`: design tokens shared with the rest of Uvion.

When editing 文案助手, preserve behavior first, then adjust copy/UI. Do not change the prompt contract accidentally.

## Product Goal

文案助手 generates publish-ready Chinese operational copy for content teams, especially education, art education, study-abroad, institution services, and social content marketing.

The assistant should:
- Produce credible, restrained, directly usable copy.
- Avoid false promises, absolute claims, guaranteed outcomes, and competitor disparagement.
- Support multiple publishing contexts without making the UI complex.
- Keep non-technical users focused on content input, not model or prompt mechanics.

## UI Structure

Current page structure:
```html
<section class="page" id="copywriter">
  <div class="section-heading">...</div>
  <div class="tool-layout">
    <form class="control-panel">...</form>
    <div class="result-panel" id="copyResultPanel">...</div>
  </div>
</section>
```

Control panel fields:
- `category` custom select: `小红书`, `抖音`, `公众号`, `字幕文案`
- `style` custom select: `活泼网感`, `专业干货`
- `#copyTopic`: required topic/keyword input
- `#copyNotes`: optional notes, such as target school, major, tone limits
- `#useStructured`: checkbox, structured output
- `#useEmoji`: checkbox, emoji permission
- `#useTags`: checkbox, high-frequency Tag output
- `#copyPageControl`: structured page count stepper, shown only when structured output is checked
- `#structuredPageCount`: hidden numeric input, range 1-12
- `#copyReference`: optional reference copy/tone material
- `#copyStatus`: status text
- `#generateCopy`: primary generate button

Result panel elements:
- `#resultMeta`: word count or copy status
- `#riskBadge`: risk level label
- `#copyResult`: copy button
- `#rewriteRiskCopy`: one-click rewrite button, hidden unless high risk appears
- `#clearResult`: created by JS next to copy button
- `#copyOutput`: generated copy
- `#resultEmpty`: empty state

## Visual Rules

Use the global Uvion design skill for broader UI. Specific 文案助手 rules:
- Keep two-column tool layout: controls left, result right.
- Empty result panel should visually align with generated result toolbar position.
- When empty, result panel height should track the control panel height via `syncEmptyResultHeight()`.
- Use `.custom-select`, not native selects.
- Use `.copy-page-control`, `.copy-page-stepper`, `.copy-page-step` for page count control.
- The structured page count row appears below the option checkboxes, not as a loud standalone form block.
- Checkboxes should be simple inline options inside `.switch-row`.
- `高频 Tag` and `包含 Emoji` must not be checked by default, but user choice should persist after being changed.

## Option Persistence

Storage key:
- `uvion-copy-options`

Persisted option IDs:
- `useStructured`
- `useEmoji`
- `useTags`
- `structuredPageCount`

Rules:
- Load saved options on startup with `loadCopyOptions()`.
- Save on checkbox `input` and `change`.
- Save page count after stepper changes.
- Normalize page count with `normalizePageCount(value)`.
- Page count range is `1-12`.
- Default structured page count is `3`.
- If `结构化输出` is unchecked, the page control must be hidden and disabled.

## API And Settings Rules

文案助手 uses global API settings:
- provider
- base URL
- API key
- model name

API request:
- Use `getActiveSettings()`.
- Build request through `buildChatRequest(settings, messages, options)`.
- On `localhost` or `127.0.0.1`, call local proxy endpoint `/api/chat/completions` and include `baseUrl` and `apiKey` in the body.
- On non-localhost, call `${settings.baseUrl}/chat/completions` with Authorization header.

Generation blocking rules:
- If topic is empty, status is `请先输入主题或关键词。`
- If API config is missing, status is `缺少 API 配置，请先到全局设置保存。` and settings modal opens.
- Button text changes to `生成中...` during request and resets to `生成文案`.

Temperature rule:
- `专业干货`: `temperature: 0.55`
- Other style, currently `活泼网感`: `temperature: 0.8`

## Prompt Contract

System prompt starts from a fixed identity:
- Chinese creative operations copy expert.
- Strong at study abroad, art education, institution services, and content marketing.
- Copy must be real, clear, publish-ready, and credible.
- Avoid false promises, absolute claims, and competitor disparagement.

User prompt fields:
```text
主题/关键词：{topic}
补充说明：{notes || "无"}
参考文案/语气参考：{reference || "无"}
```

Final system rule:
- Output only final copy.
- Do not explain the creative process.

## Category Rules

`小红书`:
- Default category if category is empty.
- Needs cover-title feeling, save value, and high information density.
- Suitable for graphic notes.
- Structured output uses exact P-page format.

`抖音`:
- Copy should be short and direct.
- Needs an opening hook and interaction CTA.
- Structured output uses `【开头钩子】`, `【正文】`, `【互动引导】`.
- Body can be split into the selected number of short segments or shot points.

`公众号`:
- Clear, professional, credible.
- Suitable for longer reading.
- Structured output uses Markdown hierarchy with title, intro, and selected number of main sections.

`字幕文案`:
- One sentence per line.
- Formal and concise.
- Each line should generally stay under 20 Chinese characters.
- Structured output should be pure text only: no labels, numbering, or explanations.

## Style Rules

`专业干货`:
- Professional, objective, high information density.
- Use facts and clear reasoning.
- Lower temperature.

`活泼网感`:
- Lively, direct, social-platform aware.
- Use short sentences.
- Higher temperature.

## Structured Output Rules

When `useStructured` is true:
- Use `structuredPageCount`.
- Must honor exact count for Xiaohongshu:
  - Output `P1` to `P{N}`.
  - Must be exactly `N` pages.
  - No extra pages and no missing pages.
  - `P1` is cover title and hook.
  - Final page is summary or lead-generation.
  - Middle pages carry concrete points.

When `useStructured` is false:
- Do not use structure labels.
- Output natural paragraphs.

Page count UI:
- Label format: `{count} 页`
- Min: `1`
- Max: `12`
- Minus disabled at 1.
- Plus disabled at 12.

## Emoji Rules

If `useEmoji` is true:
- Emoji are allowed but must be sparse.
- Do not stack emoji.

If `useEmoji` is false:
- Emoji are forbidden.

Default:
- `包含 Emoji` should not be checked initially unless the user previously enabled it and local storage remembers it.

## 高频 Tag Rules

If `useTags` is false:
- Do not output Tag or search keywords.

If `useTags` is true:
- End with one standalone line titled `【高频 Tag】`.
- After `【高频 Tag】`, output only 8-12 long-tail search terms.
- Every Tag must start with `#`.
- Tags are separated by exactly one space.
- No commas, enumeration symbols, bullets, sequence numbers, explanations, or untagged words.
- Each Tag should be 4-14 Chinese characters.
- Tags should focus on specific:
  - school
  - major
  - application condition
  - city
  - time
  - pain point
  - audience
- Avoid broad generic terms such as:
  - `#留学`
  - `#艺术留学`
  - `#韩国留学`

Example format:
```text
【高频 Tag】#延世大学本科申请 #无TOPIK申请韩国 #韩国艺术专业择校
```

Default:
- `高频 Tag` should not be checked initially unless remembered by local storage.

## Risk Detection

Risk detection is local and deterministic.

High-risk words:
- `包录取`
- `百分百录取`
- `100%录取`
- `唯一`
- `最便宜`
- `保过`
- `稳赚`

Medium-risk words:
- `保证`
- `必录`
- `顶级`
- `第一`
- `最低价`
- `无风险`

Risk badge behavior:
- High risk: `.risk-badge.is-high`, label `高风险：...`
- Medium risk: `.risk-badge.is-medium`, label `中风险：...`
- Low risk: `.risk-badge.is-low`, label `低风险：未发现明显违规词`

Rewrite button behavior:
- `#rewriteRiskCopy` is shown only for high risk.
- It is hidden for low and medium risk.
- Earlier product decision: one-click modification should only rewrite high-risk words, not probabilistically rewrite whole copy.

## Deterministic One-Click Rewrite

Current replacement rules:
- `百分百录取` -> `提升录取机会`
- `100%录取` -> `提升录取机会`
- `包录取` -> `协助规划申请`
- `保过` -> `提高通过可能`
- `稳赚` -> `更稳妥`
- `最便宜` -> `更具性价比`
- `唯一` -> `重要`

Rules:
- Must be deterministic.
- Must succeed in one pass when high-risk words are present.
- Must preserve the rest of the copy.
- Must not call AI for this current deterministic rewrite path.
- If no replacement target is found, status is `未找到需要替换的高风险词。`
- After rewrite, call `setResult(rewritten)` so word count and risk badge update immediately.
- Success status is `已替换高风险词。`

There is commented AI rewrite code in `scripts/app.js`; do not reactivate it unless the user explicitly wants full-copy AI rewriting. The current product requirement favors deterministic high-risk term replacement.

## Result Behavior

On generation success:
- `setResult(result)`:
  - writes text to `#copyOutput`
  - shows output
  - sets `#resultMeta` to compact character count excluding whitespace
  - updates risk badge
  - hides empty state
  - syncs panel height
- Status becomes `生成完成。`

On generation failure:
- Status format: `生成失败：{error.message}`

Copy button:
- Copies `#copyOutput`.
- Uses `navigator.clipboard.writeText`.
- Falls back to temporary textarea and `document.execCommand("copy")`.
- Sets `#resultMeta` to `已复制`.

Clear button:
- JS creates `#clearResult` next to copy button.
- Clears output text.
- Hides output.
- Resets count to `0 字`.
- Resets risk badge to `风险：未检测`.
- Hides rewrite button.
- Shows empty state.
- Status becomes `已清空文案。`

## Template Integration

Template editor can use copywriter output:
- `#useCopyForTemplate` reads `#copyOutput`.
- Splits by line.
- Removes leading Markdown heading markers.
- Maps first line to main title.
- Maps second line to lower title.
- Maps remaining lines to subtitle within template limits.

When changing copy output format, consider this downstream template mapping.

## Do Not Break These Decisions

- Do not default-check `结构化输出`, `包含 Emoji`, or `高频 Tag`; only restore remembered user choices.
- Do not output Tag unless Tag option is enabled.
- Do not output Tag as plain words; must be `#XXX #XXX`.
- Do not make page count a bulky or visually loud control.
- Do not make one-click rewrite random or dependent on model chance.
- Do not show rewrite for medium risk unless the product requirement changes.
- Do not expose raw prompt text or model settings inside the copywriter UI.
- Do not let empty-state result toolbar drift away from generated-result alignment.
- Do not change the API proxy/localhost behavior without checking global settings flow.

## Implementation Checklist

Before finalizing 文案助手 changes:
- Verify `node --check scripts/app.js`.
- Test options persistence in local storage.
- Test structure checkbox toggles page stepper visibility.
- Test page count min/max button disabled states.
- Test Tag prompt still enforces `#XXX #XXX`.
- Test empty topic opens no API request.
- Test missing API opens settings modal.
- Test generated copy updates word count and risk badge.
- Test high-risk copy shows one-click rewrite.
- Test deterministic rewrite removes high-risk terms in one click.
- Test copy and clear buttons.
- Check result panel alignment in empty and generated states.

