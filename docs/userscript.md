# Tampermonkey 版 · Userscript edition

**Coda 0.6.0 的脚本版适合使用独立浏览器配置的 Tampermonkey 用户。** 日常使用可选 [Chrome、Edge 或 Vivaldi 扩展](../README.md#安装)。Greasy Fork 尚未上架。

1. 打开 [Coda 0.6.0 油猴脚本](https://raw.githubusercontent.com/Eli-Ven/coda-reader/main/docs/downloads/coda-reader-0.6.0.user.js)。若未出现安装页，在 [GitHub 文件页](downloads/coda-reader-0.6.0.user.js) 点 **Download raw file**，再从 Tampermonkey **Dashboard → Utilities → Import from file** 导入该文件。核对 Coda 名称、版本及权限后点 **Install**。Chromium 138+ 如未许可执行脚本，在扩展详情开启 [Allow User Scripts](https://www.tampermonkey.net/faq.php?q=Q209)。不用在装着扩展版的同一站点同时启用两版。
2. 在某篇 HTTPS 文章（或 HTTP localhost）打开油猴菜单。如果只看到 **Coda · Setup required**，**不要输入 key**。Tampermonkey 5.5.1 实测默认可能是 `raw`（网页 JS 环境）；Coda 此时拒绝读取笔记、key 或发模型请求。建议保留日常设置，改用扩展。若要测试脚本，用**独立、只装本脚本的 profile**：Tampermonkey Dashboard → Settings → Config mode: **Advanced** → Sandbox Mode: **All**，刷新文章。它是**管理器全局**设置：Tampermonkey 警告有 DOM sandbox 的脚本能获得广泛扩展权限。不要为了 Coda 在装有其他脚本的日常 profile 调低隔离要求。[官方 sandbox 说明](https://www.tampermonkey.net/documentation.php?q=sandbox)。
3. 选 **Coda · Enable / disable on this site** 并确认。纯划线/笔记不用模型。需要问答时，从油猴菜单选 **Model connection…**，输入 **API base URL**、**model ID**、可留空的 SearXNG `/search`。再次核对接收地址再保存。云端 key 通过 **API key for this tab…** 的浏览器原生对话框输入，**字符可见，不要投屏**；只在该标签页内存里使用，不写入 GM storage 或网页。刷新或换页后重新输入。本地 loopback 模型可以无 key。请不要在文章里的仿冒输入框输入凭证。
4. 选中文章、写带 `?`/`？` 的批注、继续读；到文末点 **Discussion**。颜色、折叠、Reply、Go to passage、Markdown 渲染与 **Export .md** 使用与扩展相同的界面。普通笔记、只改颜色、仅在引文里出现问号均不调用模型。

**与扩展版的区别：**

- 在 top-level HTTPS / localhost 页面运行小型菜单入口；网站默认不启用，未启用不读文章正文。`@connect *` 是因为每人自选服务；实际只向已保存的 endpoint POST，拒绝重定向，不给搜索服务 API key 或 cookies。管理器若提示目标域名，请核对后再批准。没有学校专属搜索、后台常驻队列或自定义导出目录。
- 批注与讨论保存在本 profile 的 Tampermonkey 脚本存储，按文章 URL（忽略 `#`）关联，**和扩展版互不读取或同步**。关机后已存的讨论仍在。不要删除并重装来升级。卸载、清掉脚本存储或使用管理器同步/备份都有自己的数据影响；不要分享私人的备份。
- **答题时保持文章标签页打开。** 同 URL 同时只有一个标签页可写。如果第二个标签页没控件，回第一个或先关闭它再刷新第二个。离开、刷新、关标签页会中断工作；重开后未完成的尝试标为失败，不会自动补发。已经送出的请求仍可能计费。适合长时间关标签页后继续处理的场景，请用扩展版。
- 每次尝试至多 2 次模型请求、1 次搜索、0 次自动重试。自带 endpoint 的数据发送范围见[隐私说明](../PRIVACY.md)；文章、问题、近期讨论不是端到端加密给你自己的设备。

## English quick start

Use the extension for everyday browsing. For a dedicated Chromium profile with Tampermonkey 5.5+, open the [Coda 0.6.0 script](https://raw.githubusercontent.com/Eli-Ven/coda-reader/main/docs/downloads/coda-reader-0.6.0.user.js) and confirm **Install**. If no installer appears, choose **Download raw file** on the [GitHub file page](downloads/coda-reader-0.6.0.user.js), then **Dashboard → Utilities → Import from file** in Tampermonkey. Allow user scripts in the browser’s extension details if needed. A raw sandbox shows **Setup required** and cannot read notes or keys. **Do not weaken the settings of a profile with other scripts.** In a disposable or dedicated profile with just Coda, Tampermonkey 5.5.1's **Advanced → Sandbox Mode → All** allows the script to request the isolated DOM world. This is a manager-wide trust change; otherwise use the extension instead.

On an article, use the Tampermonkey menu to enable that site, then optionally enter the model connection and the key **for this tab**. The key is visible only in the native entry dialog and held in memory, not stored in the page or in GM storage. Select a passage, save a note containing a question mark, and open Discussion at the end. Search is optional (your own SearXNG). Downloads export only; notes in this script do not migrate to/from the extension. Keep the article open for pending work. A second tab for the same URL does not run the same job; interrupted attempts are not replayed. This package has not been published to Greasy Fork.
