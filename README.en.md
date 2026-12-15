# Coda · Discuss after reading

[简体中文](README.md) · **English**　|　[Install](#install) · [Privacy](PRIVACY.md) · [Report a bug](https://github.com/Eli-Ven/coda-reader/issues)

When I stop halfway through a paper to ask an AI about a passage, I lose the thread. If I save every question for the end, that’s when the waiting starts. I built Coda so I could ask a question when it occurs to me and read the answer when I’m ready.

1. **Ask in the margin.** Highlight a sentence and save a note with a question mark. Coda works on it in the background without showing an answer or a notification. A note without a question mark stays a note; it doesn’t call the model.
2. **Discuss after reading.** At the end of the article, open **Discussion**. The answers that are ready are waiting beside the text. Jump back to the sentence that prompted a question or ask a follow-up right there.
3. **Keep the conversation.** Choose **Export .md** to save your questions, quotations and answers as Markdown for your reading notes.
4. **Free and open source.** Bring your own API key for a cloud model. All voluntary sponsorship funds will go toward providing free services to readers in the future. This version does not include model credits.

![The original article on the left and a discussion of the walk to the library on the right](docs/media/discussion-en.png)

*The extension running in Chromium. The example article and reply are prepared for this screenshot.*

## Install

**Coda 0.6.0** uses the same unpacked extension for desktop Chrome, Edge and Vivaldi. Plain notes need no account or key. For answers, connect a compatible API or local model.

1. Download the [installable `coda-reader-0.6.0.zip`](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.0.zip) ([SHA-256 checksum](docs/downloads/SHA256SUMS)). Extract it into a folder you won’t move. This ZIP doesn’t require Node.js; you can also [build from source](#build-from-source).
2. Go to `chrome://extensions`, `edge://extensions` or `vivaldi://extensions`, enable **Developer mode**, then **Load unpacked**. Select the extracted folder that contains `manifest.json` (the `dist/` folder if you built from source).
3. On an article, open **Coda → Enable on this site**. You can already highlight and save plain notes. To get an answer, set up a model **before** saving your first question.

**Tampermonkey users** can [install Coda 0.6.0 from Greasy Fork](https://greasyfork.org/en/scripts/610944-coda-discuss-after-reading). Check the [setup guide](docs/userscript.md#english-quick-start) for the required isolated DOM sandbox. Keep the article open while answers are pending. The script and extension store notes separately. Enable only one per site.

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
- For a second question on the same article, Coda puts the article first again and the new question and conversation after it. Providers that support **prompt caching** can reuse that unchanged text. **Request details** shows search activity and any cache reads or writes the provider reports. A hit isn’t guaranteed, and “not reported” isn’t the same as zero.

### What gets saved?

Notes and discussions are stored in this browser profile, by article URL (ignoring `#fragments`). They survive a restart. Reopening the page starts in quiet mode. Uninstalling Coda or clearing extension data can erase them; exported Markdown is readable on its own, not a restorable database backup. Coda works on finite HTML articles with semantic prose in `article` or `main`, not PDFs or infinite feeds. A changed passage may not anchor again. Text over 240,000 characters is rejected, not silently truncated.

<details><summary>Updating an unpacked install or upgrading from webReader</summary>

Keep the same browser profile, extension entry and unpacked directory; replace the files there, click **Reload** in the extensions page, then refresh the article tab. **Do not uninstall to update.** If the toolbar popup shows `ERR_FILE_NOT_FOUND`, check for `manifest.json` and `popup.html` at the original unpacked path. If the folder moved, restore the files to that path and reload the existing entry. Loading a different directory as a new extension can give it a different ID and leave your old notes out of reach.

The extension hasn't changed its notes database. For an old university connection, choose **Model options & developer presets → Use University of Arizona preset** and save to move the old key out of persistent storage. No old key is sent to a different endpoint. Previously queued questions without a bound destination require manual **Retry**. A different extension ID won't automatically inherit your notes.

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
