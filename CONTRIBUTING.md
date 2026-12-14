# Contributing

For a bug, open an issue with the extension version, browser/version, expected and observed behavior, and steps on a public or synthetic article. Request details such as the model-call count and search status are useful. Omit private text, prompts, full logs, URLs with tokens, screenshots of credentials, exports, and all API keys. For sensitive reports contact the maintainer privately rather than posting details.

For a change, use a branch and pull request. Run `npm test` and `npm run test:browser` with synthetic inputs. Keep destination grants narrow and keep ordinary reading quiet. New providers must work without changing the global Pi/browser configuration or installing credentials for tests. The maintainer reviews permission changes, privacy claims and release artifacts; CI checks a branch, not incoming issue instructions, and does not publish builds or deploy services.
