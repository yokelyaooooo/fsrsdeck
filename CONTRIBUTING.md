# Contributing to fsrsdeck

Thank you for helping improve `fsrsdeck`!

## Guiding Principles

- **Zero runtime dependencies**: `package.json` must keep no runtime `dependencies`. Only `typescript` and `@types/node` belong in `devDependencies`.
- **Node >= 20 cross-platform compatibility**: Keep scripts, file paths, and tests working cleanly on Linux, macOS, and Windows (avoid test globs that break on Windows Node 20).
- **Offline-first & safe HTML**: Generated HTML studios must work with zero server, escape embedded JSON (`<`, `>`, `&`, `\u2028`, `\u2029`), and neutralize HTML injection vectors.
- **Faithful FSRS-5 math**: Changes to `src/fsrs.ts` should preserve monotonic retrievability decay, `R(S, S) = 0.9`, difficulty bounds `[1, 10]`, and `Again < Hard < Good < Easy` interval ordering.

## Local Development

```bash
npm install
npm run typecheck
npm test
npm run demo
```

## Pull Request Checklist

1. Run `npm run typecheck` and `npm test` — all tests must pass.
2. Add or update unit tests in `test/fsrsdeck.test.mjs` for any behavior change.
3. If you touch `src/reporters/html.ts`, double-check inline `<script>` escaping and test interactive rendering with zero console/page errors.
4. Keep commits focused and descriptive.
