# AGENTS.md — Developer Guide for Coding Agents

## Project Overview

`fsrsdeck` is a zero-runtime-dependency TypeScript CLI that turns Markdown study notes into:
1. A mathematically faithful **FSRS-5** spaced-repetition scheduler (`src/fsrs.ts`).
2. A Markdown card / cloze / wikilink / tag parser, directed Knowledge Graph analyzer, and deck linter (`src/parser.ts`).
3. A single-file, offline, interactive **Tactile Academic Editorial** HTML studio (`src/reporters/html.ts`).
4. Editorial `1200×630` hero card SVG & shield badge SVG (`src/reporters/svg.ts`).
5. Terminal summary, `--lint` report, and Anki-compatible TSV exporter (`src/reporters/terminal.ts`).

## Key Constraints

- **Zero runtime dependencies**: Do not add anything to `dependencies` in `package.json`. Keep `devDependencies` limited to `typescript` and `@types/node`.
- **Node >= 20 / Windows CI**: Use explicit test file paths (`node --test test/fsrsdeck.test.mjs`) with no globs.
- **Template literal escaping in `src/reporters/html.ts`**: Double-escape `\\n`, `\\r`, `\\t`, regex backslashes, and `\\u003c` inside TS template literals. Always keep the `new Function(appScript)` test passing.
- **XSS safety**: Escape `<`, `>`, `&`, `\u2028`, `\u2029` in `escapeJsonForScript()` and `escapeHtml()`. Never inject unescaped Markdown fields into HTML or SVG.

## Commands

- `npm run typecheck` — strict `tsc --noEmit`
- `npm run build` — compiles `src/` to `dist/`
- `npm test` — builds and runs `node --test test/fsrsdeck.test.mjs`
- `node dist/cli.js --demo --html demo-studio.html --svg assets/hero-card.svg --badge assets/badge.svg` — generates demo artifacts
