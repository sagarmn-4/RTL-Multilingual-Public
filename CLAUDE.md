# RTL Multilingual Public — Figma Plugin

## What this is
A public Figma Community plugin that translates text and adapts layouts for RTL/LTR languages. It creates non-destructive preview copies of selected frames with translated text and mirrored layouts.

Published at: https://www.figma.com/community/plugin/1702964392482262792/rtl-multilingual

## Repo
- GitHub: sagarmn-4/RTL-Multilingual-Public
- Local: OneDrive/.../Figma/PluginDevemopment/RTL/RTL Multilingual Public

## File structure
- `code.ts` — main plugin logic (TypeScript source)
- `code.js` — compiled output, embedded with ui.html (DO NOT edit directly)
- `ui.html` — plugin UI (HTML/CSS/JS, no framework)
- `build.mjs` — esbuild build script
- `manifest.json` — Figma plugin manifest (ID: 1702964392482262792)

## Build
```bash
npm run build
```
Compiles `code.ts` → `code.js` and embeds `ui.html` as a template literal via esbuild `define`.

Always edit `code.ts` and `ui.html`, then build. Never edit `code.js` directly.

## Architecture

### Flow
1. User selects frames → clicks "Create translated preview"
2. UI posts `translate` message to plugin
3. Plugin (`code.ts`) creates preview copies via `createPreviewCopies`:
   - Clones selected nodes
   - Detaches all instances (`detachInstancesDeep`)
   - Calls `adaptLayout` on each copy (mirrors layout, flips text alignment)
4. Plugin posts `translate-items` to UI with text node IDs + text content
5. UI (`ui.html`) calls Google Translate API for each line, posts `translation-results` back
6. Plugin calls `applyTranslations`: replaces text, swaps fonts if needed

### Key functions in code.ts
- `detectDirection(nodes)` — auto-detects source direction from Unicode code points
- `adaptLayout(node, direction, shouldMirror, report)` — recursively mirrors layout and text alignment
- `setTextDirection(node, shouldMirror)` — flips LEFT↔RIGHT alignment (toggle, not setter)
- `replaceTextPreservingTypography(node, text, language)` — replaces text while preserving per-segment font styles
- `isProtectedVisual(node)` — detects logos/photos/illustrations to skip mirroring
- `isDirectionalIcon(node)` — detects arrows/chevrons to horizontally mirror

### shouldMirror flag
`shouldMirror = sourceDirection !== targetDirection`
- `true` → LTR→RTL or RTL→LTR: flip layout and text alignment
- `false` → LTR→LTR or RTL→RTL: preserve designer's original alignment

**Critical**: `setTextDirection` is called ONLY in `adaptLayout`. Do NOT call it again in `applyTranslations` — doing so causes a double-flip that cancels the mirroring.

### Line breaks
Figma uses two line break types:
- Enter = `\n` (U+000A) — paragraph break
- Shift+Enter = U+2028 (LINE SEPARATOR) — soft return

U+2028 is a JavaScript line terminator — writing it as a literal character in a regex literal causes `SyntaxError`. Always use ` ` as an escape sequence in regex literals, or build it at runtime with `String.fromCharCode(0x2028)`.

In `ui.html`, the split pattern is:
```javascript
const normalized = text.replace(/\r\n|\r| | /g, '\n')
const lines = normalized.split('\n')
```

Multi-line text (`text.includes('\n')`) uses `node.characters = text` for assignment (not `insertCharacters`) to preserve line breaks.

### Font replacement
When a font doesn't support the target script, `automaticFont()` finds a matching Noto family. Font weight mappings are in `mappedStyle()` — currently maps Roboto and PP Right Grotesk weights.

## Conventions
- Never call `figma.notify` for debug output — remove before committing
- `code.js` is always the build artifact — commit it alongside `code.ts` changes
- Keep `manifest.json` ID as `1702964392482262792` (matches live Community plugin)
- Translation happens in the UI sandbox (network access), not in `code.ts`
- Google Translate API: `https://translate.googleapis.com/translate_a/single?client=gtx`
- Text is split line-by-line before translation to preserve structure
- Currency codes (ISO 4217) are never translated — detected by `isStandaloneCurrencyCode()`

## Languages supported
20 languages: English, French, German, Spanish, Arabic, Hebrew, Persian, Urdu, Russian, Ukrainian, Bulgarian, Hindi, Bengali, Tamil, Telugu, Chinese Simplified/Traditional, Japanese, Korean, Thai.

RTL languages: Arabic, Hebrew, Persian, Urdu.

## Version history
- v2.1 (Dec 2026): Fix line break preservation (U+2028), fix text alignment preservation for same-direction translations, fix double-flip bug in cross-direction alignment mirroring
