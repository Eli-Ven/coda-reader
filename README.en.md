# Coda · Discuss after reading

[简体中文](README.md) · **English**　|　[Install](#install) · [Privacy](PRIVACY.md) · [Report a bug](https://github.com/Eli-Ven/coda-reader/issues)

When I stop halfway through a paper to ask an AI about a passage, I lose the thread. If I save every question for the end, that’s when the waiting starts. I built Coda so I could ask a question when it occurs to me and read the answer when I’m ready.

**Coda 0.6.1**　[Download the extension (ZIP)](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip)　·　[Install the userscript from Greasy Fork](https://greasyfork.org/en/scripts/610944-coda-discuss-after-reading)

1. **Ask in the margin.** Highlight a sentence and save a note with a question mark. Coda works on it in the background without showing an answer or a notification. Plain notes stay local and make no model requests.
2. **Discuss after reading.** At the end of the article, open **Discussion**. The answers that are ready are waiting beside the text. Jump back to the sentence that prompted a question or ask a follow-up right there.
3. **Keep the conversation.** Choose **Export .md** to save your questions, quotations and answers as Markdown for your reading notes.
4. **Free and open source.** Bring your own API key for a cloud model. All voluntary sponsorship funds will go toward providing free services to readers in the future. This version does not include model credits.

![A sentence about walking distance highlighted in yellow on the left and its question and answer on the right](docs/media/discussion-en.png)

*The highlighted passage appears beside the discussion opened at the end of the article. Captured in Chromium with a sample article and answer.*

## Install

The [browser extension](#browser-extension) and [Tampermonkey userscript](#tampermonkey-userscript) both let you highlight and take notes without an account or API key. Each stores its own notes.

### Browser extension

The Chrome Web Store submission for 0.6.1 is pending review. You can load the same ZIP on desktop Chrome, Edge or Vivaldi.

1. Download [`coda-reader-0.6.1.zip`](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip) and extract it into a folder you won’t move. You don’t need Node.js. You can also [build from source](#build-from-source).
2. Go to `chrome://extensions`, `edge://extensions` or `vivaldi://extensions`, enable **Developer mode**, then **Load unpacked**. Select the extracted folder that contains `manifest.json` (the `dist/` folder if you built from source).
3. Open an article. In the browser toolbar, choose **Coda → Enable on this site** and confirm. You can start highlighting immediately.

### Tampermonkey userscript

Use a desktop Chromium browser with Tampermonkey 5.5+ and an isolated DOM sandbox. I recommend a dedicated browser profile with Coda as the only userscript.

1. Open [Coda on Greasy Fork](https://greasyfork.org/en/scripts/610944-coda-discuss-after-reading) and click **Install this script**. Check the author (Eli-Ven) and version (0.6.1) in Tampermonkey, then click **Install**.
2. Open an HTTPS article and choose **Coda · Enable / disable on this site** in the Tampermonkey menu. If you only see **Setup required**, follow the [sandbox setup guide](docs/userscript.md#english-quick-start). Leave global settings unchanged in profiles with other scripts.
3. Keep the article tab open while answers are pending. Closing or refreshing the page interrupts unfinished requests. You can choose **Retry** when you return.

### Connect a model

Before asking your first question, choose an OpenAI-compatible **Chat Completions** service. Enter its API base URL and model ID. For example, use `https://api.openai.com/v1` for OpenAI or `http://localhost:1234/v1` for a local server. Omit the trailing `/chat/completions`. Only loopback addresses allow HTTP and a blank key.

**Starting with 0.6.1, enter your key once.** It survives page reloads, new tabs and browser restarts. Enter older memory-only keys once after updating. Changing the API base URL clears the previous key. Switching models at the same address keeps it.

| Edition | Where to connect | Where the key stays and how to erase it |
| --- | --- | --- |
| Extension | In **Coda → Settings**, enter the URL, model and key. Click **Save settings** and confirm host access. Saving sends no test prompt. | Encrypted in the extension database in this browser profile. Choose **Disconnect model** to clear it. |
| Userscript | In the Tampermonkey menu, choose **Model connection…** and enter the URL and model. If needed, choose **API key…**. The key is visible as you type, so stop screen sharing first. | Tampermonkey script storage. Backups may include the plaintext key. Submit a blank key to erase it. |

Coda sends the key only to the configured model endpoint. Prefer a local server or a scoped, spend-limited key. ChatGPT and Claude consumer subscriptions cannot replace API keys. Responses-only and native Anthropic Messages APIs are unsupported.

## Reading with Coda

| While reading | What happens |
| --- | --- |
| Select text and pick a color | A plain highlight. No model request. |
| Choose **Add note** | Save with **⌘/Ctrl + Enter**, **Save note**, or a click outside the editor. **Esc** discards the edit. |
| Save changed note text containing `?` or `？` | Coda queues a question. Punctuation in the quoted article, a color change or saving the same note again does not count. There is no answer pop-up or progress badge. |
| Reach the end and open **Discussion** | Expand a question to see its answer and quotation. **Reply** continues there; **Go to passage** jumps back to the text. Drag the divider to resize. On narrow screens the discussion sits below the article. |
| Choose **Export .md** | Save the discussion as Markdown in Downloads. The extension also lets you select a folder in **Settings**. |

**Saving a question sends the extracted article text to your chosen model in the background.** The request includes the title, quote, question and up to 12 prior answered turns. Answers stay hidden until you open **Discussion**. Your browser contacts the provider directly. The provider may charge for requests and handles data under its own terms. Search is off by default. [What leaves the browser →](PRIVACY.md)

### Optional search and request limits

- For web lookups, select **My SearXNG instance** under **Settings → External search** in the extension or choose **Model connection…** in the Tampermonkey menu. Enter your SearXNG `/search` URL. Use a model that supports function calling and an instance with [JSON search enabled](https://docs.searxng.org/dev/search_api.html). Search receives a short query. Coda sends titles, links and snippets to the model without opening result pages.
- One attempt makes **at most two model requests and one search**, with **no automatic retries**. A new question, explicit **Reply** or **Retry** starts another attempt. This is not a daily spending cap.
- For a second question on the same article, Coda puts the article first again and the new question and conversation after it. Providers that support **prompt caching** can reuse that unchanged text. **Request details** shows search activity and any cache reads or writes the provider reports. A hit isn’t guaranteed, and “not reported” isn’t the same as zero.

### What gets saved?

Notes and discussions are stored in this browser profile, by article URL (ignoring `#fragments`). They survive a restart. Reopening the page starts in quiet mode. Uninstalling Coda or clearing extension data can erase them; exported Markdown is readable on its own, not a restorable database backup. Coda works on finite HTML articles with semantic prose in `article` or `main`, not PDFs or infinite feeds. A changed passage may not anchor again. Text over 240,000 characters is rejected, not silently truncated.

<details><summary>Updating an unpacked install or upgrading from webReader</summary>

Keep the same browser profile, extension entry and unpacked directory; replace the files there, click **Reload** in the extensions page, then refresh the article tab. **Do not uninstall to update.** If the toolbar popup shows `ERR_FILE_NOT_FOUND`, check for `manifest.json` and `popup.html` at the original unpacked path. If the folder moved, restore the files to that path and reload the existing entry. Loading a different directory as a new extension can give it a different ID and leave your old notes out of reach.

The extension hasn't changed its notes database. For an old university connection, choose **Model options & developer presets → Use University of Arizona preset** and save to encrypt the old key for that service. No old key is sent to a different endpoint. Previously queued questions without a bound destination require manual **Retry**. A different extension ID won't automatically inherit your notes.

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
