# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `0.1.x` | Yes       |

## Threat Model

`fsrsdeck` parses local Markdown files and compiles them into static offline HTML, SVG, JSON, and Anki TSV artifacts. Because study notes may contain arbitrary text or pasted HTML/code snippets:

- All embedded JSON inside generated `<script id="fsrsdeck-data">` blocks escapes `<`, `>`, `&`, `\u2028`, and `\u2029`.
- All rendered card prompts, answers, note titles, tags, wikilinks, and lint messages pass through HTML escaping before DOM insertion.
- `fsrsdeck` makes **no network requests** from the CLI and requires **no backend server**; only optional Google Font stylesheet links exist in the HTML `<head>`, with full offline system font fallbacks.
- Review state is stored solely in the user's browser `localStorage`.

## Reporting a Vulnerability

Please report security issues privately by emailing `2521800398@qq.com` with the subject line `[fsrsdeck security]`, or by opening a private GitHub Security Advisory on `yokelyaooooo/fsrsdeck`. Do not post unpatched exploit payloads in public issues.
