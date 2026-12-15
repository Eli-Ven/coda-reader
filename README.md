# Coda · 读到最后再讨论

**简体中文** · [English](README.en.md)　|　[安装](#安装) · [隐私说明（英文）](PRIVACY.md) · [反馈问题](https://github.com/Eli-Ven/coda-reader/issues)

读论文和长文时，我常常读到一半就有了问题。停下来问 AI，回到原文又得重新找思路。把问题攒到最后，又要从第一个回答开始等。我做 Coda，是想在问题冒出来的时候就问，等自己读完了再聊。

**Coda 0.6.1**　[下载浏览器扩展（ZIP）](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip)　·　[在 Greasy Fork 安装油猴版](https://greasyfork.org/zh-CN/scripts/610944-coda-discuss-after-reading)

1. **边读边问。** 划下原句，在批注里写个带问号的问题。保存后继续读，Coda 在后台准备答案。
2. **读到最后再讨论。** 到文末点开 **Discussion**，对照原句看回答，接着追问。
3. **把讨论带走。** 点 **Export .md**，把问题、引文和回答存成 Markdown，放进自己的读书笔记。
4. **开源免费使用。** 云端问答需要自备 API key。无偿赞助将全部用于未来为用户提供免费服务。

![左侧原文用黄色高亮标出关于五百米步行距离的句子，右侧展开对应的问题与回答](docs/media/discussion-zh.png)

## 安装

[浏览器扩展](#浏览器扩展)和[油猴脚本](#油猴脚本)都可以直接划线、记笔记。用 AI 问答时再[连接模型](#连接模型)。

### 浏览器扩展

适用于桌面版 Chrome、Edge 和 Vivaldi。Chrome Web Store 版待审核。

1. 下载并解压 [Coda 0.6.1](https://github.com/Eli-Ven/coda-reader/raw/refs/heads/main/docs/downloads/coda-reader-0.6.1.zip)。
2. 打开 `chrome://extensions`、`edge://extensions` 或 `vivaldi://extensions`，开启 **开发者模式**，点 **加载已解压的扩展程序**，选择含 `manifest.json` 的文件夹。
3. 打开一篇文章，在浏览器工具栏点 **Coda → Enable on this site**。

### 油猴脚本

适用于桌面 Chromium 系浏览器和 Tampermonkey 5.5+。

1. 在 [Greasy Fork](https://greasyfork.org/zh-CN/scripts/610944-coda-discuss-after-reading) 点 **安装此脚本**，在弹出的 Tampermonkey 页面点 **Install**。
2. 打开一篇 HTTPS 文章，在油猴菜单中选 **Coda · Enable / disable on this site**。

### 连接模型

选择兼容 OpenAI **Chat Completions** 的服务，填写模型 ID 和 API 地址。地址可以是 `https://api.openai.com/v1`，也可以是本机的 `http://localhost:1234/v1`。连接本机服务时，密钥可以留空。

| 版本 | 设置 | 清除密钥 |
| --- | --- | --- |
| 扩展 | 打开 **Coda → Settings**，填入地址、模型和密钥，点 **Save settings**。 | 点 **Disconnect model**。 |
| 油猴 | 在油猴菜单选 **Model connection…** 填地址和模型，再选 **API key…** 输入密钥。 | 在 **API key…** 中留空并确认。 |

**密钥保存一次，刷新页面或重启浏览器后仍可用。** 更换 API 地址会清除旧密钥。扩展在本地加密保存密钥，油猴的脚本存储和备份可能包含明文密钥。

保存问题时，浏览器会把文章正文、标题、引文、问题和近期讨论直接发给你选择的模型服务。[隐私说明](PRIVACY.md)

## 怎么读

| 操作 | 方法 |
| --- | --- |
| 划线 | 选中原文，挑一个颜色。 |
| 记笔记 | 点 **Add note**，写完按 **⌘/Ctrl + Enter** 保存，按 **Esc** 放弃修改。 |
| 提问 | 在批注里写上 `?` 或 `？`。普通笔记留在本地。 |
| 追问或回看原文 | 在文末打开 **Discussion**，展开问题。点 **Reply** 追问，点 **Go to passage** 跳回原句。 |

扩展版和油猴版各自按文章网址在本地保存批注和讨论。用油猴版时，等回答完成再关标签页。中断后可点 **Retry**。

<details><summary>联网搜索、调用次数和缓存</summary>

联网搜索默认关闭。扩展版在 **Settings → External search** 选 **My SearXNG instance**，油猴版打开 **Model connection…**。填入 SearXNG 的 `/search` 地址。模型需支持工具调用，SearXNG 需[启用 JSON](https://docs.searxng.org/dev/search_api.html)。

每次提问、追问或重试最多调用两次模型、搜索一次。同一篇文章的后续提问可复用服务商的提示词缓存。展开 **Request details** 可查看搜索记录和服务商返回的缓存用量。

</details>

<details><summary>更新手动加载的扩展</summary>

把新版文件解压到原目录，覆盖旧文件。在扩展管理页找到原来的 Coda，点 **重新加载**，再刷新文章。这样可以保留原有笔记。

</details>

## 从源码构建

使用 Node.js 24 和 npm。

```sh
git clone https://github.com/Eli-Ven/coda-reader.git
cd coda-reader
npm ci && npm run build
```

按[浏览器扩展](#浏览器扩展)的步骤加载 `dist/`。测试和开发说明见[贡献指南](CONTRIBUTING.md)。

## 支持项目

喜欢 Coda 的话，可以[在 Ko-fi 请我喝杯咖啡](https://ko-fi.com/eliventh)，也可以扫下面的爱发电码。

<details><summary>查看 Ko-fi 二维码</summary>

<a href="https://ko-fi.com/eliventh"><img src="docs/media/kofi.webp" width="200" alt="扫码打开作者的 Ko-fi 主页"></a>

</details>

<details><summary>查看爱发电二维码</summary>

<a href="docs/media/afdian.jpeg"><img src="docs/media/afdian.jpeg" width="230" alt="曲折的爱发电赞赏码"></a>

</details>

[MIT License](LICENSE)
