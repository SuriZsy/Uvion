---
name: uvion-design-system
description: Use when creating, modifying, or reviewing Uvion frontend UI. Apply the existing Uvion design system, component classes, layout patterns, and repeated product decisions from the current project.
---

# Uvion Design System Skill

Use this skill before changing Uvion pages, components, modals, tools, or static prototypes. The goal is to keep new UI consistent with the current app instead of introducing one-off visual patterns.

## Source Of Truth

Primary files:
- `styles/tokens.css`: design tokens, color system, fonts, spacing, radii, dark mode variables.
- `styles/app.css`: component classes, page layouts, module-specific UI.
- `index.html`: actual page/component structure and class usage.
- `scripts/app.js`: state classes and interaction hooks such as `.is-active`, `[hidden]`, `data-select`, `data-page`.

When adding UI, reuse existing class families first. Add new CSS only when the existing class cannot express the needed structure.

## Visual Direction

Uvion is a quiet, operational creative tool. It should feel minimal, precise, and tool-like.

Core style:
- Mostly white/light surfaces with restrained borders.
- Brand color used as small hierarchy markers or clear actions, not large decorative blocks.
- Rounded corners are restrained: panels and cards usually `12px`; active nav uses `8px`; pills use `999px`.
- Shadows are minimal or disabled. Prefer borders, spacing, and contrast for hierarchy.
- Avoid decorative blobs, heavy gradients, nested cards, excessive brand-color areas, and marketing-page composition inside tools.
- Use actual previews/assets where possible. Template library cards should use corresponding PNG previews when available.
- Text should not be instructional unless needed for status, field labels, or empty states. Avoid explanatory paragraphs inside modals and tools when the workflow is obvious.

Repeated decisions from the project:
- Black UI text and components should use `#0F1115`, not pure `#000000`, except inside exported template artwork where original template styling may require black.
- Global settings belong in a clean modal from the sidebar, not as a homepage card.
- The home page should not expose global settings as a product capability card.
- Disabled download buttons are gray; enabled download buttons may use the brand/action color.
- Brand-color hover states must not turn black unless the component is intentionally a primary black workflow button.
- Simple users/operators should not see technical model or LoRA parameters. Hide model mechanics behind fixed workflow choices.
- IP image generation is a simple input workflow: prompt, count, resolution/format, preview, thumbnails, export actions. No scene selector, no favorite materials, no technical Tag panel.

## Tokens

Use token variables from `styles/tokens.css`.

Light theme:
- `--bg-page: #fefefe`
- `--bg-surface: #ffffff`
- `--bg-elevated: #fafafa`
- `--bg-muted: #f4f5f6`
- `--bg-active: #f3f4f5`
- `--border: #d2d4d7`
- `--border-strong: #bdbdbd`
- `--text-primary: #0f1115`
- `--text-secondary: #2d2d2d`
- `--text-tertiary: #8a8f98`
- `--accent: #5f3fff`
- `--accent-hover: #4b35e8`
- `--action-blue: #5551ff`
- `--accent-rare: #ffd21f`
- `--success: #10b981`
- `--warning: #f59e0b`
- `--error: #ef4444`

Dark theme overrides:
- `--bg-page: #10131a`
- `--bg-surface: #171b24`
- `--bg-elevated: #202632`
- `--bg-muted: #262d3a`
- `--bg-active: #323a48`
- `--border: #303746`
- `--border-strong: #424b5d`
- `--text-primary: #f3f4f6`
- `--text-secondary: #b6beca`
- `--text-tertiary: #848d9c`
- `--accent: #6f8cff`
- `--accent-hover: #8aa1ff`

Spacing scale:
- `--space-xs: 4px`
- `--space-sm: 8px`
- `--space-md: 16px`
- `--space-lg: 24px`
- `--space-xl: 32px`
- `--space-2xl: 48px`
- `--space-3xl: 64px`

Radius scale:
- `--radius-sm: 4px`
- `--radius-md: 6px`
- `--radius-lg: 8px`
- `--radius-pill: 999px`
- Most app panels/cards use explicit `12px`.

Fonts:
- Chinese/product UI: `--font-cn: "OPPO Sans", system-ui, sans-serif`
- Latin metadata: `--font-latin: "Outfit", system-ui, sans-serif`
- Korean/brand template support: `--font-kr: "Kakao Big Sans", "OPPO Sans", system-ui, sans-serif`

## App Structure

Base shell:
```html
<div class="app-shell">
  <aside class="sidebar">...</aside>
  <main class="workspace">
    <header class="topbar">...</header>
    <section class="page is-visible" id="...">...</section>
  </main>
</div>
```

Main classes:
- `.app-shell`: fixed two-column app frame, `220px` sidebar plus fluid workspace.
- `.sidebar`: sticky full-height left rail.
- `.brand`, `.brand-mark`, `.brand-name`, `.brand-desc`: product identity.
- `.nav-list`, `.nav-item`, `.nav-icon`, `.nav-item.is-active`: module navigation.
- `.sidebar-settings-trigger`: settings entry near sidebar footer.
- `.sidebar-foot`, `.mini-label`, `.version`: version block.
- `.workspace`: centered max-width content area, currently `min(100%, 1136px)`.
- `.topbar`, `.theme-toggle`, `.theme-dot`: page heading and theme switch.
- `.page`, `.page.is-visible`: page visibility state.

Responsive rules:
- At `max-width: 1024px`, major two-column grids collapse to one column.
- At narrow mobile widths, sidebar becomes a compact icon rail and repeated grids collapse.

## Typography And Section Hierarchy

Headings:
- `h1`: `28px`, weight `700`, page title.
- `h2`: `22px`, weight `700`, section/tool heading.
- `h3`: `18px`, weight `600`, card/tool subheading.
- `.eyebrow`: uppercase metadata, `12px`, Outfit, `text-tertiary`, no negative letter spacing.

Section header:
```html
<div class="section-heading">
  <h2>...</h2>
  <p>...</p>
</div>
```

Rules:
- `.section-heading h2::before` is the recurring brand marker: `4px × 18px`, pill, `--accent`.
- Keep section descriptions short. Remove decorative/explanatory paragraphs when user asked for a minimal modal/tool surface.
- Use visual hierarchy through spacing, labels, and border strength, not large colored areas.

## Buttons

Primary button:
- Class: `.primary-action`
- Pill radius, min-height `42px`.
- Default app primary uses `--action-blue`; form/workflow primary buttons often use `--text-primary` black.
- Hover: `--accent-hover` for brand buttons; black workflow buttons stay `#0f1115`.
- Use for main actions: generate, export, process, enter module.

Secondary/ghost button:
- Class: `.ghost-action`
- Currently still brand-filled in hero contexts; do not create a new weak ghost style unless the surrounding UI needs it.

Small action:
- Class: `.small-action`
- Min-height `32px`, pill, border `--border`, background `--bg-surface`.
- Use for copy, clear, return, download secondary actions, modal secondary actions.

Download buttons:
- Reuse `.small-action` plus contextual classes such as `.video-download-action`.
- Disabled state must be gray and inert.
- Enabled state can use `--action-blue`.

Do not invent `.btn-primary` / `.btn-stepper` if working in this codebase. Use the actual existing classes: `.primary-action`, `.small-action`, `.copy-page-stepper`, `.copy-page-step`.

## Forms

Field wrapper:
```html
<div class="field">
  <span class="field-label">...</span>
  ...
</div>
```

Labels:
- `label` uses grid with `--space-xs`.
- Field label color is `--text-secondary`, `13px`.

Text inputs and textareas:
- Use existing global form styling from `app.css`.
- Rounded pill for single-line fields; larger radius for textareas.
- Do not use viewport-scaled font sizes.

Notes/status:
- `.form-note`: copywriter status.
- `.ip-status`, `.video-status`, `.template-limit-note`, `.panel-note`: muted status boxes, `--bg-elevated`, tertiary/secondary text.

## Dropdowns

Use custom dropdowns, not native selects, when matching the rest of the app.

Structure:
```html
<div class="custom-select" data-select data-select-name="...">
  <button class="select-trigger" type="button" aria-haspopup="listbox" aria-expanded="false">
    <span data-select-value>PNG</span>
    <span class="select-arrow" aria-hidden="true"></span>
  </button>
  <div class="select-menu" role="listbox">
    <button class="select-option is-selected" type="button" role="option" aria-selected="true">PNG</button>
  </div>
</div>
```

Classes:
- `.custom-select`
- `.select-trigger`
- `.select-arrow`
- `.select-menu`
- `.select-option`
- `.select-option.is-selected`
- `.custom-select.is-open`

Rules:
- Trigger height `44px`, pill radius `22px`.
- Menu appears below with border and `18px` radius.
- Options are `34px` high.
- Keep options plain and finite. Do not expose technical options to non-technical users.

## Stepper

Use the copywriter page stepper style for compact numeric controls.

Structure:
```html
<div class="copy-page-control">
  <span>生成数量</span>
  <div class="copy-page-stepper">
    <button class="copy-page-step">-</button>
    <strong>3</strong>
    <button class="copy-page-step">+</button>
  </div>
</div>
```

Classes:
- `.copy-page-control`
- `.copy-page-stepper`
- `.copy-page-step`
- Module aliases can be added, e.g. `.ip-count-control`, `.ip-count-stepper`, `.ip-count-step`, but visual style should still come from copy page classes.

Rules:
- Stepper width `136px`, height `36px`.
- Columns: `32px 64px 32px`.
- Center value in a raised white pill.
- Use range limits and disable buttons at min/max.

## Panels And Layouts

General tool layout:
```html
<div class="tool-layout">
  <form class="control-panel">...</form>
  <div class="result-panel">...</div>
</div>
```

Classes:
- `.tool-layout`: `minmax(280px, 380px)` controls plus flexible result panel.
- `.control-panel`, `.result-panel`, `.settings-panel`: bordered `12px` panels, `--bg-surface`, no shadow.
- `.settings-actions`: action row.

IP layout:
```html
<div class="ip-studio">
  <form class="ip-controls">...</form>
  <div class="ip-result-panel">...</div>
</div>
```

Rules:
- `.ip-studio`: `minmax(300px, 360px)` controls plus flexible preview.
- Keep left and right panels visually balanced. If one panel grows, adjust the other via min-height or align stretch only when it does not create awkward blank space.
- Main preview should be visually prominent; thumbnails centered below.
- Thumbnail row uses flex, centered actual thumbnail count.

Template editor layout:
```html
<div class="template-studio">
  <div class="template-editor-head">...</div>
  <div class="template-canvas-panel">...</div>
  <form class="template-controls">...</form>
</div>
```

Rules:
- Header spans both columns.
- Return button sits on the right.
- Canvas panel and controls are sibling panels, not nested cards.

Video layout:
```html
<div class="video-studio">
  <div class="video-preview-panel">...</div>
  <form class="video-controls">...</form>
</div>
```

Rules:
- Preview left, controls right.
- Upload zones are dashed bordered blocks matching template upload UI.

## Result And Empty States

Copy result:
- `.result-panel`
- `.result-content`
- `.result-toolbar`
- `.result-empty`
- `.empty-title`
- `.empty-copy`
- `.risk-badge`, `.risk-badge.is-low`, `.is-medium`, `.is-high`
- `.risk-rewrite-action`

Rules:
- Empty-state toolbar alignment should match generated-result toolbar position.
- High/mid risk shows one-click rewrite next to copy; rewrite should be deterministic for high-risk words, not random.
- Result content must not shift awkwardly between empty and generated states.

IP result:
- `.ip-main-preview`
- `.ip-thumbnail-row`
- `.ip-thumb`, `.ip-thumb.is-active`
- `.ip-image-actions`

Rules:
- Main preview is the visual focus. Current target: large preview area with generated image/placeholder around `430px` max width.
- Thumbnails are square, full-image previews, centered below big preview.
- Do not show a visible technical header like “大图预览 3 张 · 1024 × 1024 · PNG”; metadata may stay hidden for logic.

Video result:
- `.video-output`
- `.video-output-head`
- `.video-output-empty`
- `.video-output-actions`

Rules:
- Keep download controls near clear controls when requested.
- Disabled download is gray; enabled download is brand/action blue.

## Template Library

Filter tabs:
- `.template-size-tabs`
- `.template-size`
- `.template-size.is-active`

Cards:
- `.template-library`
- `.template-masonry-column`
- `.template-library-card`
- `.template-library-card.is-featured`
- `.template-preview-button`
- `.template-preview-button.is-image-preview`
- `.template-preview-image`
- `.template-card-meta`

Placeholder art:
- `.template-art`
- `.template-art-axis`
- `.template-art-note`
- `.template-art-checklist`
- `.template-art-quote`
- `.template-art-poster`
- `.template-art-douyin-title`
- `.template-art-product`
- `.template-art-lesson`
- `.template-art-square`

Rules:
- Use real PNG previews for available templates.
- Preview should be card-width and preserve real aspect ratio:
  - Xiaohongshu: `1242 / 1660`
  - Douyin: `1080 / 1920`
  - Other/square: `1 / 1`
- Masonry should preserve varied card heights; do not force all cards to uniform height.
- Extra item placement should flow naturally from left columns; avoid visually orphaned cards on the far right when masonry order is expected.
- Template text fields use count limits and default placeholder-like muted state until changed.

Template editing decisions:
- User-editable text includes main title lines, subtitle, left corner label, right badge.
- Limits from current decisions:
  - Left corner label: 6 chars
  - Right badge: 8 chars
  - Main title upper line: 10 chars
  - Main title lower line: 10 chars
  - Subtitle: 18 chars
- Export formats: `PNG`, `JPG`, `WebP`. Avoid transparent PNG unless explicitly requested.

## Upload Zones

Template upload:
- `.template-upload-field`
- `.template-upload-icon`
- `.template-upload-copy`

Video upload:
- `.video-dropzone`
- `.video-upload-icon`
- `.video-audio-dropzone`

Rules:
- Use dashed border `--border-strong`, radius `12px`, background `--bg-elevated`.
- Hidden input covers the entire dropzone.
- Hover changes border to `--text-primary` and background to `--bg-surface`.
- Keep upload copy short and operational.

## Modal And Settings

Modal classes:
- `.app-modal`
- `.app-modal-backdrop`
- `.app-modal-panel`
- `.settings-modal`
- `.settings-modal-panel`
- `.settings-modal-header`
- `.settings-card`
- `.settings-card-head`
- `.settings-grid`
- `.settings-modal-footer`
- `.settings-footer-actions`
- `.modal-close`

Rules:
- Settings are modal-based from sidebar.
- Avoid intro/explainer copy in the settings modal except status text in the footer.
- Do not include a “local saved” badge if it crowds the close button.
- Keep hierarchy simple: modal title, compact cards/fields, footer status/actions.
- Close button is top-right, circular, not overlapping other controls.

## Dark Mode

Rules:
- Always use tokens for text, background, and borders.
- Add `[data-theme="dark"]` overrides only when component-specific visual assets or generated preview placeholders need correction.
- Panels with grid backgrounds in dark mode:
  - `.template-canvas-panel`
  - `.ip-controls`
  - `.ip-result-panel`
  - `.video-preview-panel`
  - `.video-controls`
  - `.result-panel`
- Primary action in dark mode becomes light (`#f3f4f6`) on dark background.
- Template artwork dark-mode overrides should not corrupt exported template canvas colors unless targeting preview UI only.

## Interaction State Classes

Common state hooks:
- `.is-active`: selected nav/tab/card/filter state.
- `.is-visible`: active page or visible tab panel.
- `.is-open`: open dropdown.
- `[hidden]`: removed from layout.
- `:hover`, `:focus-visible`: must preserve clear border/background feedback.
- `:disabled`: muted opacity/cursor and no active brand color.

Data hooks:
- `data-page`: navigation target.
- `data-jump`: homepage shortcut target.
- `data-select`, `data-select-name`, `data-select-value`: custom select system.
- `data-template-filter`, `data-template-select`, `data-template-type`: template library.
- `data-ip-count-step`: IP count stepper.
- `data-page-step`: copywriter structured page stepper.
- `data-video-mode`: video tab selection.

## Implementation Checklist

Before finalizing UI changes:
- Reuse existing class names and token variables.
- Check light and dark theme if the changed component has backgrounds, previews, or buttons.
- Verify text does not overflow or overlap at desktop and mobile widths.
- Keep panels as siblings; do not put cards inside cards.
- Keep primary actions full-width only inside tool control panels when that is the established pattern.
- Use custom select instead of native select for visible dropdowns.
- Use `.copy-page-stepper` style for compact numeric steppers.
- Do not expose technical model options to operator-facing workflows.
- Update asset/style cache query string in `index.html` when CSS/JS changes need browser refresh.
- For local preview, open `http://localhost:8765/` or `http://127.0.0.1:8765/` with the relevant `?page=...` query.

