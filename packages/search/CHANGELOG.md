# @pi-dstools/search

## 0.2.0

### Minor Changes

- [#21](https://github.com/YogiLiu/pi-dstools/pull/21) [`70db43e`](https://github.com/YogiLiu/pi-dstools/commit/70db43ed3077b373d29074060bae5e4820b20b55) Thanks [@YogiLiu](https://github.com/YogiLiu)! - Render model-facing results as Markdown records with fenced, sanitized summaries and an inline page-content line count.

## 0.1.5

### Patch Changes

- Updated dependencies [[`2c4bd97`](https://github.com/YogiLiu/pi-dstools/commit/2c4bd97163d8254ad50ff964a0fe7143821bc6a6)]:
  - @pi-dstools/deepseek@0.4.0

## 0.1.4

### Patch Changes

- Updated dependencies [[`3087c78`](https://github.com/YogiLiu/pi-dstools/commit/3087c78087861fbbc61b486898c8c327474f01e9)]:
  - @pi-dstools/deepseek@0.3.0

## 0.1.3

### Patch Changes

- Updated dependencies [[`08a1a30`](https://github.com/YogiLiu/pi-dstools/commit/08a1a303a19b2445c187440dd5e14e6be6d52fc8)]:
  - @pi-dstools/deepseek@0.2.0

## 0.1.2

### Patch Changes

- Updated dependencies [[`c56b08a`](https://github.com/YogiLiu/pi-dstools/commit/c56b08a8b48e9304c059c4623d340e0f2d456b35)]:
  - @pi-dstools/deepseek@0.1.1

## 0.1.1

### Patch Changes

- [#4](https://github.com/YogiLiu/pi-dstools/pull/4) [`c4b6108`](https://github.com/YogiLiu/pi-dstools/commit/c4b6108d8e60803b5000dd2ff880fdef50f1090e) Thanks [@YogiLiu](https://github.com/YogiLiu)! - Show concise Pi extension labels for the web, search, and fetch packages.

## 0.1.0

### Added

- Initial release of `@pi-dstools/search`: the `ds_search` tool for Pi, backed by DeepSeek's official Search API.
- Web searches with a query, result count, original question, and optional IP-based result localization.
- Structured results with titles, links, site names, dates, snippets, summaries, and quality and authority labels.
- `need_content` saves non-empty page text to temporary Markdown files and lists each path with its total line count, so Pi can read the full pages.
- Terminal results with clickable title links where the terminal supports hyperlinks, expandable to show all results, styled with Pi's Markdown theme.
- Retryable API responses are retried with visible progress, and requests honor Pi's cancellation signal.
- Invalid input, missing or rejected credentials, non-official DeepSeek endpoints, API and network failures, and cancellation are reported as tool errors.
- Remote text is sanitized for display and treated as untrusted external content.
