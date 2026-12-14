# Coda · 读到最后再讨论

[English](README.md) · **简体中文**　|　[安装](#安装) · [隐私说明（英文）](PRIVACY.md) · [反馈问题](https://github.com/Eli-Ven/coda-reader/issues)

读到一句没想明白的话，划下来，在批注里写：“为什么隔着一座桥，要多走这么久？”保存，继续读。Coda 会在后台处理问题，但不弹出答案。等你读到文章末尾，点开 **Discussion**，再一起看答案、跳回原文、接着追问，或者把讨论导出成 Markdown。

![左边是正在读的网页，右边是围绕图书馆步行距离的讨论](docs/media/discussion-zh.png)

*Chromium 中的插件实拍。示例文章和答复为演示准备；插件界面目前为英文。*

## 安装

适用于桌面版 **Chrome 和 Vivaldi**。当前提供本地加载版，**还没上 Chrome Web Store**。不用注册 Coda 账号；要获得 AI 回答，需自带兼容的模型服务，API 费用由该服务收取。

1. 在 [Releases](https://github.com/Eli-Ven/coda-reader/releases) 下载**插件压缩包** `coda-reader-0.5.0.zip`，不是 GitHub 自动生成的 *Source code*。解压到打算长期保留的文件夹。也可以[从源码构建](#从源码构建)。
2. 打开 `chrome://extensions` 或 `vivaldi://extensions`，开启 **Developer mode（开发者模式）**。点 **Load unpacked（加载已解压的扩展程序）**，选择含 `manifest.json` 的那层目录。如果是自己构建的，就选 `dist/`。
3. 打开一篇文章，点 **Coda → Enable on this site**，就可以划线、写普通笔记了。第一次写带问号的批注前，先配好模型。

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
- **Request details** 能看模型是否要求搜索，以及服务商报告的缓存读取和写入量。“没报告”不等于“0”。Thinking effort 和显式缓存标记可选，不保证每个 endpoint 都支持，也不保证能省多少 token。

### 关掉网页，讨论还在吗？

在。批注和讨论按文章 URL（忽略 `#` 后的片段）保存在当前浏览器 profile，重启后还在。重新打开时仍是安静的阅读界面。卸载插件或清理扩展数据可能会丢失记录；导出的 Markdown 可独立阅读，但不能还原整个数据库。支持正文位于 `article` 或 `main` 的普通 HTML 文章，不支持 PDF 或无限信息流。原文改动后，划线有时无法重新定位。正文超过 24 万字符时会提示失败，不会悄悄截断。

<details><summary>更新本地加载版或从旧版 webReader 升级</summary>

保留原浏览器 profile、原插件条目和原目录，把新文件覆盖到原目录，在扩展页点 **Reload**，再刷新文章。**不要先卸载。** 笔记数据库没有改名。旧版学校用户可以选 **Model options & developer presets → Use University of Arizona preset**，保存后原先持久化的 key 才会迁出；旧 key 不会发给别的 endpoint。以前没有绑定目标服务的排队问题，需要手动 **Retry**。不同的扩展 ID 不会自动继承原来的笔记。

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
