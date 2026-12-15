# Coda · 读到最后再讨论

**简体中文** · [English](README.en.md)　|　[安装](#安装) · [隐私说明（英文）](PRIVACY.md) · [反馈问题](https://github.com/Eli-Ven/coda-reader/issues)

读论文和长文时，我常常读到一半就有了问题。停下来问 AI，回到原文又得重新找思路。把问题攒到最后，又要从第一个回答开始等。我做 Coda，是想在问题冒出来的时候就问，等自己读完了再聊。

**Coda 0.6.1**　[下载浏览器扩展（ZIP）](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip)　·　[在 Greasy Fork 安装油猴版](https://greasyfork.org/zh-CN/scripts/610944-coda-discuss-after-reading)

1. **边读边问，不打断阅读。** 划下原句，在批注里写个带问号的问题，保存后继续读。Coda 在后台准备答案，不弹提示。没有问号的批注就是普通笔记，不调用模型。
2. **读到最后再讨论。** 到文末，自己点开 **Discussion**，已经答好的问题就在那里。打开其中一条，可以回到当时划的句子，也可以接着追问。
3. **把讨论带走。** 点 **Export .md**，把问题、引文和回答存成 Markdown，接着写进自己的读书笔记。
4. **开源免费使用。** 云端问答需要自备 API key，当前版本不附送模型额度。无偿赞助将全部用于未来为用户提供免费服务。

![左侧原文用黄色高亮标出关于五百米步行距离的句子，右侧展开对应的问题与回答](docs/media/discussion-zh.png)

*左边是提问时划下的原句，右边是读到文末后打开的讨论。截图来自 Chromium 扩展版，文章和回答均为演示样例。界面目前为英文。*

## 安装

[浏览器扩展](#浏览器扩展)和[油猴脚本](#油猴脚本)都能直接划线、写笔记，无需账号或密钥。两版的笔记分开保存。

### 浏览器扩展

Chrome Web Store 版待审核。桌面 Chrome、Edge 或 Vivaldi 可以手动加载同一个扩展包。

1. 下载 [`coda-reader-0.6.1.zip`](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip)，解压到准备长期保留的文件夹。无需 Node.js。也可以[从源码构建](#从源码构建)。
2. 打开 `chrome://extensions`、`edge://extensions` 或 `vivaldi://extensions`。开启 **开发者模式**，点 **加载已解压的扩展程序**，选择含 `manifest.json` 的文件夹。从源码构建时选 `dist/`。
3. 打开一篇文章，点浏览器工具栏里的 **Coda → Enable on this site**，确认后即可划线。

### 油猴脚本

适用于桌面 Chromium 系浏览器和 Tampermonkey 5.5+，需要隔离的 DOM 环境。建议使用独立的浏览器配置，只安装 Coda 这一个脚本。

1. 打开 [Greasy Fork 上的 Coda](https://greasyfork.org/zh-CN/scripts/610944-coda-discuss-after-reading)，点 **安装此脚本**。在 Tampermonkey 中核对作者 Eli-Ven 和版本 0.6.1，再点 **Install**。
2. 打开一篇 HTTPS 文章，在油猴菜单中选 **Coda · Enable / disable on this site**。如果只看到 **Setup required**，请先看[隔离环境设置](docs/userscript.md)，不要更改日常多脚本环境的全局设置。
3. 提问后保持文章标签页打开。关闭或刷新会中断尚未完成的回答，重新打开后可以手动点 **Retry**。

### 连接模型

第一次提问前，准备一个兼容 OpenAI **Chat Completions** 的服务。填写服务地址（API base URL）和模型 ID。地址可以是 `https://api.openai.com/v1` 或本机的 `http://localhost:1234/v1`，末尾不要加 `/chat/completions`。只有本机回环地址允许使用 HTTP 和留空密钥。

**从 0.6.1 起，保存一次密钥即可。** 刷新文章、换标签页或重启浏览器后仍可使用。升级前只保存在内存里的密钥需要重新输入一次。更换 API 地址会清除旧密钥，切换同一地址下的模型可以保留它。

| 版本 | 在哪里设置 | 存储与清除 |
| --- | --- | --- |
| 扩展 | 打开 **Coda → Settings**，填写地址、模型和密钥，点 **Save settings** 并确认服务权限。保存时不会发送测试问题。 | 加密保存在当前浏览器配置的扩展数据库中。点 **Disconnect model** 清除。 |
| 油猴 | 在油猴菜单中选 **Model connection…**，填写地址和模型。需要密钥时再选 **API key…**。输入时字符可见，请勿投屏。 | 保存在 Tampermonkey 脚本存储中，备份可能包含明文密钥。在密钥对话框留空并确认即可清除。 |

密钥只用于你指定的模型地址。建议使用本地服务或设限额的专用密钥。ChatGPT 和 Claude 的个人订阅无法代替 API key。暂不支持只提供 Responses API 的模型或原生 Anthropic Messages API。

## 怎么读

| 你的操作 | Coda 的反应 |
| --- | --- |
| 选中原文，点一个颜色 | 只划线，不调用模型。 |
| 点 **Add note** 写批注 | **⌘/Ctrl + Enter**、**Save note**、点击编辑框外都能保存；**Esc** 放弃修改。 |
| 保存修改过的批注，里面有 `?` 或 `？` | 问题才会排队。问号只在原文里、只改颜色、重复保存，都不会触发。阅读时不会出现答案或进度提示。 |
| 到文章末尾，点 **Discussion** | 展开问题，查看原句和回答。**Reply** 原地追问，**Go to passage** 回到对应段落。右侧分栏可以拖宽；窄窗口会改为上下分栏。 |
| 点 **Export .md** | Markdown 默认存到下载目录。扩展版还可以在 **Settings** 选择文件夹。 |

**保存问题后，Coda 就会在后台把提取出的文章正文发给你选择的模型。** 同时发送的还有标题、引文、问题和最多 12 轮已回答的讨论。点 **Discussion** 才会显示答案。浏览器直连模型服务，数据不经过 Coda 服务器。服务商按自己的政策处理请求，可能收费。联网搜索默认关闭。[完整隐私说明 →](PRIVACY.md)

### 搜索、调用次数和缓存

- 如需联网，填入自己的 SearXNG `/search` 地址。扩展版在 **Settings → External search** 选 **My SearXNG instance**，油猴版在 **Model connection…** 中填写。实例要[启用 JSON](https://docs.searxng.org/dev/search_api.html)，模型要支持 function calling。搜索服务只收到短查询，模型会收到结果的标题、链接和摘要。Coda 不会自动打开结果页。
- 每次回答**最多 2 次模型请求、1 次搜索，不自动重试**。新问题、手动 **Reply** 或 **Retry** 各算一次新尝试，这不是每日消费上限。
- 同一篇文章问第二个问题时，Coda 仍把正文放在请求开头，把变化的问题和讨论放在后面。如果服务商支持 **prompt caching**，它就有机会复用这段相同的正文。**Request details** 显示服务商报告的缓存读写量和搜索记录；没报告不等于 0，也不保证每次命中。

### 关掉网页，讨论还在吗？

在。批注和讨论按文章 URL（忽略 `#` 后的片段）保存在当前浏览器 profile，重启后还在。重新打开时仍是安静的阅读界面。卸载插件或清理扩展数据可能会丢失记录；导出的 Markdown 可独立阅读，但不能还原整个数据库。支持正文位于 `article` 或 `main` 的普通 HTML 文章，不支持 PDF 或无限信息流。原文改动后，划线有时无法重新定位。正文超过 24 万字符时会提示失败，不会悄悄截断。

<details><summary>更新本地加载版或从旧版 webReader 升级</summary>

保留原浏览器 profile、原插件条目和原目录，把新文件覆盖到原目录，在扩展页点 **Reload**，再刷新文章。**不要先卸载。** 如果点插件图标看到 `ERR_FILE_NOT_FOUND`，先确认原加载目录里还有 `manifest.json` 和 `popup.html`。如果移动或改名了，把文件恢复到原路径，在原条目上点 **Reload**；从另一目录重新安装可能会换扩展 ID，看不到原笔记。

笔记数据库没有改名。旧版学校用户可以选 **Model options & developer presets → Use University of Arizona preset**，点击保存后才会将旧密钥加密并绑定到该地址。以前没有绑定目标服务的排队问题，需要手动 **Retry**。不同的扩展 ID 不会自动继承原来的笔记。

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
