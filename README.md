# Coda · 读到最后再讨论

**简体中文** · [English](README.en.md)　|　[安装](#安装) · [隐私说明（英文）](PRIVACY.md) · [反馈问题](https://github.com/Eli-Ven/coda-reader/issues)

我读论文、读长文时，经常卡在同一个选择上：现在去问 AI，回来看原文时又得找回刚才的思路；把问题都攒到最后，又要从第一个回答开始等。我做 Coda，是想在问题冒出来的时候就问，等自己读完了再聊。

1. **边读边问，不打断阅读。** 划下原句，在批注里写个带问号的问题，保存后继续读。Coda 在后台准备答案，不弹提示。没有问号的批注就是普通笔记，不调用模型。
2. **读到最后再讨论。** 到文末，自己点开 **Discussion**，已经答好的问题就在那里。打开其中一条，可以回到当时划的句子，也可以接着追问。
3. **把讨论带走。** 点 **Export .md**，把问题、引文和回答存成 Markdown，接着写进自己的读书笔记。
4. **开源免费使用。** 云端问答需要自备 API key。无偿赞助将全部用于未来为用户提供免费服务；当前版本不附送模型额度。

![左边是正在读的网页，右边是围绕图书馆步行距离的讨论](docs/media/discussion-zh.png)

*Chromium 中的插件实拍。示例文章和答复为演示准备；插件界面目前为英文。*

## 安装

**Coda 0.6.0** 支持桌面 Chrome、Edge 和 Vivaldi。三个浏览器共用同一个扩展包，目前手动加载。普通笔记无需账号或 key，问答可连接自选的 API 或本地模型。

1. 直接下载[插件安装包 `coda-reader-0.6.0.zip`](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.0.zip)（[SHA-256 校验值](docs/downloads/SHA256SUMS)）。解压到打算长期保留的文件夹，不要移动。这个包不需要 Node.js；也可以[从源码构建](#从源码构建)。
2. 打开 `chrome://extensions`、`edge://extensions` 或 `vivaldi://extensions`，开启 **Developer mode（开发者模式）**。点 **Load unpacked（加载已解压的扩展程序）**，选择含 `manifest.json` 的那层目录。如果是自己构建的，就选 `dist/`。
3. 打开一篇文章，点 **Coda → Enable on this site**，就可以划线、写普通笔记了。第一次写带问号的批注前，先配好模型。

**Tampermonkey 用户**可以从 [Greasy Fork 安装 Coda 0.6.0](https://greasyfork.org/zh-CN/scripts/610944-coda-discuss-after-reading)。请先看[安装说明](docs/userscript.md)，确认脚本运行在隔离的 DOM 环境中。答题期间要保持文章打开。脚本和扩展不共享笔记，同一站点只启用一种。

### 连接模型

在 **Coda → Settings** 填入支持 OpenAI **Chat Completions** 格式的 **API base URL、model ID 和 API key**。例如，OpenAI 的地址是 `https://api.openai.com/v1`，模型填你的 API 账号能调用的 ID。本地服务的地址可以是 `http://localhost:1234/v1`，模型名以本地服务显示的为准。只有回环地址允许 HTTP 和不填 key。地址末尾不要加 `/chat/completions`。

点 **Save settings** 会请求访问所选服务的权限，不会发送测试问题。Key 只绑定这个 endpoint，在这次浏览器会话里有效；重启浏览器或重新加载插件后要再填一次。建议用本地服务或设限额的专用 key。ChatGPT 或 Claude 的**个人订阅**不能当 API key 用；暂不支持仅提供 Responses API 的模型或原生 Anthropic Messages API。

## 怎么读

| 你的操作 | Coda 的反应 |
| --- | --- |
| 选中原文，点一个颜色 | 只划线，不调用模型。 |
| 点 **Add note** 写批注 | **⌘/Ctrl + Enter**、**Save note**、点击编辑框外都能保存；**Esc** 放弃修改。 |
| 保存修改过的批注，里面有 `?` 或 `？` | 问题才会排队。问号只在原文里、只改颜色、重复保存，都不会触发。阅读时不会出现答案或进度提示。 |
| 到文章末尾，点 **Discussion** | 展开问题，查看原句和回答。**Reply** 原地追问，**Go to passage** 回到对应段落。右侧分栏可以拖宽；窄窗口会改为上下分栏。 |
| 点 **Export .md** | 默认存到下载目录，也可以在 Settings 选文件夹。导出的 Markdown 能直接用笔记软件、编辑器或自己的研究工具打开。 |

提问时，**发送的是提取出的文章正文，不只是划线的那一句**。浏览器直连你选的模型服务，还会发送标题、引文、问题和最多 12 轮已回答的讨论。**没有 Coda 中转服务器，也不附送试用额度。** 模型服务商能看到请求，并按自己的政策处理数据。联网搜索默认关闭。[完整隐私说明 →](PRIVACY.md)

### 搜索、调用次数和缓存

- 如需联网，选择 **My SearXNG instance**，填自己的 `/search` 地址。实例要[启用 JSON](https://docs.searxng.org/dev/search_api.html)，模型要支持 function calling。Coda 只把一个短查询发给搜索服务，再把标题、链接和摘要交给模型，不自动打开结果页。通用配置不需要任何学校账号。亚利桑那大学的专用预设放在 **Model options & developer presets**，默认不用。
- 每次回答**最多 2 次模型请求、1 次搜索，不自动重试**。新问题、手动 **Reply** 或 **Retry** 各算一次新尝试，这不是每日消费上限。
- 同一篇文章问第二个问题时，Coda 仍把正文放在请求开头，把变化的问题和讨论放在后面。如果服务商支持 **prompt caching**，它就有机会复用这段相同的正文。**Request details** 显示服务商报告的缓存读写量和搜索记录；没报告不等于 0，也不保证每次命中。

### 关掉网页，讨论还在吗？

在。批注和讨论按文章 URL（忽略 `#` 后的片段）保存在当前浏览器 profile，重启后还在。重新打开时仍是安静的阅读界面。卸载插件或清理扩展数据可能会丢失记录；导出的 Markdown 可独立阅读，但不能还原整个数据库。支持正文位于 `article` 或 `main` 的普通 HTML 文章，不支持 PDF 或无限信息流。原文改动后，划线有时无法重新定位。正文超过 24 万字符时会提示失败，不会悄悄截断。

<details><summary>更新本地加载版或从旧版 webReader 升级</summary>

保留原浏览器 profile、原插件条目和原目录，把新文件覆盖到原目录，在扩展页点 **Reload**，再刷新文章。**不要先卸载。** 如果点插件图标看到 `ERR_FILE_NOT_FOUND`，先确认原加载目录里还有 `manifest.json` 和 `popup.html`。如果移动或改名了，把文件恢复到原路径，在原条目上点 **Reload**；从另一目录重新安装可能会换扩展 ID，看不到原笔记。

笔记数据库没有改名。旧版学校用户可以选 **Model options & developer presets → Use University of Arizona preset**，保存后原先持久化的 key 才会迁出；旧 key 不会发给别的 endpoint。以前没有绑定目标服务的排队问题，需要手动 **Retry**。不同的扩展 ID 不会自动继承原来的笔记。

</details>

## 从源码构建

需要 Node.js 24 和 npm：

```sh
git clone https://github.com/Eli-Ven/coda-reader.git
cd coda-reader
npm ci && npm run build
```

按上面的步骤加载 `dist/`。单元测试用 `npm test`；隔离浏览器测试用 `npx playwright install chromium && npm run test:browser`，不用真实 API key。详见[贡献指南](CONTRIBUTING.md)。反馈问题请用公开文章或自编的例子，不要附上 key、私人文章或讨论记录。

## 支持项目

遇到问题，可以留一个能复现的例子。如果想赞赏作者，可以[在 Ko-fi 请我喝杯咖啡](https://ko-fi.com/eliventh)，也可以扫下面的爱发电码。赞赏完全自愿，不解锁功能，也不购买模型额度。

<details><summary>查看 Ko-fi 二维码</summary>

<a href="https://ko-fi.com/eliventh"><img src="docs/media/kofi.webp" width="200" alt="扫码打开作者的 Ko-fi 主页"></a>

</details>

<details><summary>查看爱发电二维码</summary>

<a href="docs/media/afdian.jpeg"><img src="docs/media/afdian.jpeg" width="230" alt="曲折的爱发电赞赏码"></a>

</details>

Coda 代码使用 [MIT License](LICENSE)。插件压缩包中的 `THIRD-PARTY-NOTICES.txt` 列出了依赖的许可证。本项目与 Coda.io 无关。
