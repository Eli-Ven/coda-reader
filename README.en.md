# Coda · Discuss after reading

[简体中文](README.md) · **English**　|　[Install](#install) · [Privacy](PRIVACY.md) · [Report a bug](https://github.com/Eli-Ven/coda-reader/issues)

When I stop halfway through a paper to ask an AI about a passage, I lose the thread. If I save every question for the end, that’s when the waiting starts. I built Coda so I could ask a question when it occurs to me and read the answer when I’m ready.

**Coda 0.6.1**　[Download the extension (ZIP)](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip)　·　[Install the userscript from Greasy Fork](https://greasyfork.org/en/scripts/610944-coda-discuss-after-reading)

1. **Ask in the margin.** Highlight a passage and save a note with a question mark. Coda prepares an answer in the background while you keep reading.
2. **Discuss after reading.** Open **Discussion** at the end of the article. Read each answer alongside the original passage and ask a follow-up.
3. **Keep the conversation.** Choose **Export .md** to save your questions, quotations and answers as Markdown.
4. **Free and open source.** Bring your own API key for cloud models. All sponsorship funds will go toward providing free services to readers in the future.

![A sentence about walking distance highlighted in yellow on the left and its question and answer on the right](docs/media/discussion-en.png)

## Install

You can highlight and take notes right away with the [browser extension](#browser-extension) or [Tampermonkey userscript](#tampermonkey-userscript). [Connect a model](#connect-a-model) when you want AI answers.

### Browser extension

Works on desktop Chrome, Edge and Vivaldi. The Chrome Web Store submission is pending review.

1. Download and unzip [Coda 0.6.1](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip).
2. Open `chrome://extensions`, `edge://extensions` or `vivaldi://extensions`. Turn on **Developer mode**, click **Load unpacked** and select the folder containing `manifest.json`.
3. Open an article and choose **Coda → Enable on this site** in the browser toolbar.

### Tampermonkey userscript

Use a desktop Chromium browser with Tampermonkey 5.5+.

1. Click **Install this script** on [Greasy Fork](https://greasyfork.org/en/scripts/610944-coda-discuss-after-reading), then **Install** in Tampermonkey.
2. Open an HTTPS article and choose **Coda · Enable / disable on this site** in the Tampermonkey menu.

### Connect a model

Coda works with services that support the OpenAI **Chat Completions** API. Enter the model ID and API base URL, such as `https://api.openai.com/v1` or `http://localhost:1234/v1`. You can leave the key blank for localhost.

| Edition | Setup | Clear the key |
| --- | --- | --- |
| Extension | Open **Coda → Settings**, enter the URL, model and key, then click **Save settings**. | Click **Disconnect model**. |
| Userscript | In the Tampermonkey menu, choose **Model connection…** for the URL and model, then **API key…** for the key. | Submit a blank value in **API key…**. |

**Save your key once. It survives page reloads and browser restarts.** Changing the API base URL clears it. The extension encrypts the key locally. Tampermonkey script storage and backups may contain the plaintext key.

When you save a question, your browser sends the article text, title, quotation, question and recent discussion directly to your chosen model provider. [Privacy details](PRIVACY.md)

## Reading with Coda

| Action | How |
| --- | --- |
| Highlight | Select a passage and pick a color. |
| Take a note | Click **Add note**. Press **⌘/Ctrl + Enter** to save or **Esc** to discard changes. |
| Ask a question | Include `?` or `？` in your note. Plain notes stay local. |
| Follow up or revisit the text | At the end of the article, open **Discussion** and expand a question. Choose **Reply** to follow up or **Go to passage** to revisit the quotation. |

The extension and userscript each save notes and discussions locally by article URL. With the userscript, keep the tab open while Coda prepares an answer. Choose **Retry** if interrupted.

<details><summary>Web search, request limits and caching</summary>

Web search is off by default. In the extension, select **My SearXNG instance** under **Settings → External search**. In Tampermonkey, open **Model connection…**. Enter your SearXNG `/search` URL. Use a model with tool calling and a SearXNG instance with [JSON search enabled](https://docs.searxng.org/dev/search_api.html).

Each question, follow-up or retry uses at most two model requests and one search. Providers with prompt caching can reuse the article text across questions. Open **Request details** to see search activity and cache usage reported by your provider.

</details>

<details><summary>Update an unpacked extension</summary>

To keep your notes, extract the new files over the old ones in the same folder. Click **Reload** on the existing Coda entry in your extensions page, then refresh the article.

</details>

## Build from source

Use Node.js 24 and npm.

```sh
git clone https://github.com/Eli-Ven/coda-reader.git
cd coda-reader
npm ci && npm run build
```

Load `dist/` using the [browser extension steps](#browser-extension). See [Contributing](CONTRIBUTING.md) for development and testing instructions.

## Support

If you enjoy Coda, you can [buy me a coffee on Ko-fi](https://ko-fi.com/eliventh) or scan the Afdian QR code below.

<details><summary>Show the Ko-fi QR code</summary>

<a href="https://ko-fi.com/eliventh"><img src="docs/media/kofi.webp" width="200" alt="Scan to open the maintainer’s Ko-fi page"></a>

</details>

<details><summary>Show the Afdian QR code</summary>

<a href="docs/media/afdian.jpeg"><img src="docs/media/afdian.jpeg" width="230" alt="Afdian support QR code for 曲折"></a>

</details>

[MIT License](LICENSE)
