# Coda · Discuss after reading

**English** · [简体中文](README.zh-CN.md)　|　[Install](#install) · [Privacy](PRIVACY.md) · [Report a bug](https://github.com/Eli-Ven/coda-reader/issues)

Highlight a sentence, write “Why would the bridge make the walk longer?”, and keep reading. Coda starts working on your question when you save the note. It doesn't show the answer until you reach the end of the article and open **Discussion**. You can turn back to the passage, ask a follow-up or export the exchange as Markdown.

![The original article on the left and a discussion of the walk to the library on the right](docs/media/discussion-en.png)

*The extension running in Chromium. The example article and reply are prepared for this screenshot.*

## Install

Coda is an **unpacked extension for desktop Chrome and Vivaldi**, not a Chrome Web Store listing. No Coda account or subscription is required. For AI answers you supply a compatible model; any API charges are yours.

1. Get the **extension ZIP** (`coda-reader-0.5.0.zip`, not GitHub's *Source code*) from [Releases](https://github.com/Eli-Ven/coda-reader/releases). Extract it into a folder you intend to keep. Alternatively, [build from source](#build-from-source).
2. Go to `chrome://extensions` or `vivaldi://extensions`, enable **Developer mode**, then **Load unpacked**. Select the extracted folder that contains `manifest.json` (the `dist/` folder if you built from source).
3. On an article, open **Coda → Enable on this site**. You can already highlight and save plain notes. To get an answer, set up a model **before** saving your first question.

### Connect a model

In **Coda → Settings**, enter the **API base URL**, **model ID** and **API key** for an OpenAI-compatible **Chat Completions** endpoint. For OpenAI, the base URL is `https://api.openai.com/v1`; enter a model your API account can use. For a local server, an example is `http://localhost:1234/v1` with the model ID it serves. Only loopback allows HTTP and a keyless connection. Don't append `/chat/completions` to the base URL.

**Save settings** asks for access to that host. It sends no test prompt. A key is bound to that endpoint and kept for this browser session; re-enter it after restarting the browser or reloading the extension. Prefer a local server or a scoped, spend-limited key. A ChatGPT or Claude **consumer subscription** is not an API key. Responses-only and native Anthropic Messages APIs aren't supported.

## Reading with Coda

| While reading | What happens |
| --- | --- |
| Select text and pick a color | A plain highlight. No model request. |
| Choose **Add note** | Save with **⌘/Ctrl + Enter**, **Save note**, or a click outside the editor. **Esc** discards the edit. |
| Save changed note text containing `?` or `？` | Coda queues a question. Punctuation in the quoted article, a color change or saving the same note again does not count. There is no answer pop-up or progress badge. |
| Reach the end and open **Discussion** | Expand a question to see its answer and quotation. **Reply** continues there; **Go to passage** jumps back to the text. Drag the divider to resize. On narrow screens the discussion sits below the article. |
| Choose **Export .md** | Save the discussion to Downloads or a folder you select in Settings. Open the file in your notes app, editor or research workflow. |

A question sends the **extracted article text**, not just the highlighted sentence, directly to the model you selected. The request includes the title, quote, question and up to 12 prior answered turns. **There is no Coda relay or funded trial.** The provider can read and retain requests under its own terms. Search is off by default. [What leaves the browser →](PRIVACY.md)

### Optional search and request limits

- For web lookups, choose **My SearXNG instance**, enter its `/search` URL and use a model that supports function calling. The instance must have [JSON search enabled](https://docs.searxng.org/dev/search_api.html). Only a short query goes to search; Coda returns titles, links and snippets to the model, not full result pages. No university account is needed. The University of Arizona preset is optional, under **Model options & developer presets**.
- One attempt makes **at most two model requests and one search**, with **no automatic retries**. A new question, explicit **Reply** or **Retry** starts another attempt. This is not a daily spending cap.
- **Request details** shows whether the model requested search and any reported cache reads/writes. Zero and “not reported” are different. Thinking effort and explicit cache checkpoints are optional; support and savings depend on the endpoint.

### What gets saved?

Notes and discussions are stored in this browser profile, by article URL (ignoring `#fragments`). They survive a restart. Reopening the page starts in quiet mode. Uninstalling Coda or clearing extension data can erase them; exported Markdown is readable on its own, not a restorable database backup. Coda works on finite HTML articles with semantic prose in `article` or `main`, not PDFs or infinite feeds. A changed passage may not anchor again. Text over 240,000 characters is rejected, not silently truncated.

<details><summary>Updating an unpacked install or upgrading from webReader</summary>

Keep the same browser profile, extension entry and unpacked directory; replace the files there, click **Reload** in the extensions page, then refresh the article tab. **Do not uninstall to update.** The extension hasn't changed its notes database. For an old university connection, choose **Model options & developer presets → Use University of Arizona preset** and save to move the old key out of persistent storage. No old key is sent to a different endpoint. Previously queued questions without a bound destination require manual **Retry**. A different extension ID won't automatically inherit your notes.

</details>

## Build from source

With Node.js 24 and npm:

```sh
git clone https://github.com/Eli-Ven/coda-reader.git
cd coda-reader
npm ci && npm run build
```

Load `dist/` as described above. To run the checks: `npm test`; for the isolated browser test, `npx playwright install chromium && npm run test:browser`. Tests use a local fixture, not a paid API. See [Contributing](CONTRIBUTING.md). Please use a public or synthetic article in bug reports; never attach an API key, private article or private discussion.

## Support

A bug report with a reproducible example helps. If you’d like to leave a tip, [buy me a coffee on Ko-fi](https://ko-fi.com/eliventh) or use Afdian below. Tips are optional and don’t buy features or model credits.

<details><summary>Show the Ko-fi QR code</summary>

<a href="https://ko-fi.com/eliventh"><img src="docs/media/kofi.webp" width="200" alt="Scan to open the maintainer’s Ko-fi page"></a>

</details>

<details><summary>Show the Afdian QR code</summary>

<a href="docs/media/afdian.jpeg"><img src="docs/media/afdian.jpeg" width="230" alt="Afdian support QR code for 曲折"></a>

</details>

[MIT](LICENSE) for Coda's code. The extension ZIP includes `THIRD-PARTY-NOTICES.txt` for bundled libraries. This project is not affiliated with Coda.io.
