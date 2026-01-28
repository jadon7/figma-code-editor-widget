# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A Figma widget plugin that embeds a code editor with syntax highlighting directly in Figma designs. Code is rendered as native Figma text elements (not images), making it selectable and editable within Figma.

## Setup

Install dependencies across all three folders:

```sh
npm install
cd widget && npm install && cd ..
cd iframe && npm install && cd ..
```

## Build Commands

```sh
# Watch mode (development) - builds both components in parallel
npm run watch

# Production build - builds both components in parallel
npm run build

# Build individual components
npm run build:widget   # Compiles widget TypeScript to code.js
npm run build:iframe   # Bundles iframe with Rollup, generates ui.html
```

## Architecture

### Two-Component System

The plugin consists of two independent components that communicate via `postMessage`:

1. **Widget Component** (`widget/src/code.tsx`)
   - Renders code as positioned Figma text elements
   - Uses Figma Widget API with synced state
   - Displays the visual representation in Figma canvas
   - Output: `code.js` (compiled TypeScript)

2. **Iframe UI** (`iframe/src/ui.ts`)
   - CodeMirror 6 editor for editing code
   - Handles syntax highlighting and tokenization
   - Runs in iframe when user clicks widget
   - Output: `ui.html` (bundled HTML with inlined JavaScript)

### State Injection Mechanism

The widget injects initial state into the iframe HTML at runtime by string replacement:

```typescript
// Widget replaces placeholders in __html__ before showing UI
__html__
  .replace(/['"]\$\$\$INITIAL_DOC\$\$\$['"]/, JSON.stringify(tokens.text))
  .replace(/['"]\$\$\$INITIAL_LANGUAGE\$\$\$['"]/, JSON.stringify(tokens.language))
```

The iframe source contains these placeholders:
- `$$$INITIAL_DOC$$$` → Current code text
- `$$$INITIAL_LANGUAGE$$$` → Selected language name

### Token Processing Pipeline

1. **Iframe**: CodeMirror parses document and generates syntax tree
2. **Iframe**: `highlightTree()` extracts syntax highlighting ranges with CSS classes
3. **Iframe**: Creates token for each character with x/y grid position
4. **Iframe**: Extracts color/weight from computed CSS styles
5. **Iframe**: **Groups consecutive tokens** with identical styling (performance optimization)
6. **Iframe**: Sends `Message` with grouped tokens via `postMessage`
7. **Widget**: Receives message and renders each token as positioned `<Text>` element

### Font Metrics

Monospace positioning uses pre-calculated ratios based on "Source Code Pro":
- Letter width: `fontSize * 0.6`
- Letter height: `(fontSize / 24) * 30`
- Padding: `(fontSize / 24) * 10`
- Corner radius: `(fontSize / 24) * 8`

These ratios ensure consistent character grid alignment without measuring individual glyphs.

### Build Process

The iframe build is non-standard:

1. Rollup bundles `src/ui.ts` → `html.js` (IIFE format, minified)
2. `generate.js` reads `html.js` and wraps it in HTML template
3. Output written to `../ui.html` (root directory)
4. Widget reads `ui.html` at runtime via `__html__` global

The widget build is standard TypeScript compilation to `code.js`.

### Shared Types

`declaration/types.d.ts` defines interfaces shared between widget and iframe:
- `Token`: Character position, text, and style
- `Style`: Color and font weight from syntax highlighting
- `Message`: Complete document state with tokens array

Both components reference this file via triple-slash directives.

## Key Files

- `manifest.json`: Figma plugin configuration (points to `code.js` and `ui.html`)
- `widget/src/code.tsx`: Main widget rendering logic
- `iframe/src/ui.ts`: CodeMirror editor and tokenization
- `iframe/generate.js`: HTML generation script
- `iframe/rollup.config.js`: Bundler config with execute plugin
- `declaration/types.d.ts`: Shared TypeScript interfaces

## Language Support

12 languages supported via CodeMirror 6 packages (see `LANGUAGES` array in `iframe/src/ui.ts`):
JavaScript (with JSX/TypeScript), HTML, CSS, Python, Java, C++, Rust, PHP, SQL, JSON, Markdown, XML

## Performance Considerations

**Token Grouping** (lines 210-258 in `iframe/src/ui.ts`): Consecutive characters with identical color/weight are combined into single tokens before sending to widget. This significantly reduces the number of Figma text elements created.

**Style Caching**: Computed CSS styles are cached by class name to avoid repeated DOM queries during tokenization.
