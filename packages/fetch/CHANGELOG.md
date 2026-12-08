# @pi-dstools/fetch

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

- [#11](https://github.com/YogiLiu/pi-dstools/pull/11) [`08a1a30`](https://github.com/YogiLiu/pi-dstools/commit/08a1a303a19b2445c187440dd5e14e6be6d52fc8) Thanks [@YogiLiu](https://github.com/YogiLiu)! - Add the `ds_ocr` Pi tool backed by DeepSeek's OCR API and share generic content helpers through the runtime library.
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

- Initial release of `@pi-dstools/fetch`: the `ds_fetch` tool for Pi, backed by DeepSeek's official Fetch API.
- Fetches an HTTP or HTTPS page by URL and returns its title and Markdown content.
- Short pages are shown inline; longer pages are saved to a temporary Markdown file whose path and total line count are listed in the result, so Pi can read the full page.
- Longer pages include a heading-to-line-number table of contents when the page has Markdown headings, or a bounded preview when it does not.
- Terminal call and result views show the requested URL, page title, inline content, or saved file path with Pi's Markdown theme.
- Invalid URLs, missing or rejected credentials, non-official DeepSeek endpoints, API and network failures, and cancellation are reported as tool errors; retryable API responses are retried with visible progress.
- Remote text is sanitized for display, and requests honor Pi's cancellation signal; fetched content is treated as untrusted external text.
