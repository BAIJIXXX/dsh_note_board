# 设计记录（ADR 摘要）

本插件按《DSH 便签板插件需求与技术规格》实现，以下是实现过程中真正做了取舍的地方。每条都写明**决定 / 原因 / 代价**，便于后续维护者理解边界，而不是只看代码。

---

## ADR-1 面板数据走 `ctx.connection.fetch` 的精确路由，而不是自建 HTTP 服务

**决定**：Host 半通过 `ctx.connection.fetch.register({ path: '/api/note-board', methods: ['GET','POST'], requestBody: 'buffered' })` 注册一条精确路由；Client 半用同源 `fetch` 访问它。

**原因**：

1. 宿主的 `/api` 前缀路由已经实现了浏览器 Cookie 认证、`Host`/`Origin` 校验、`sec-fetch-site` 拒绝和请求体上限。插件自己注册一条 `webServer` 前缀路由（如 `/note-board/api`）会绕过这些，把便签内容暴露给任何本机进程。
2. 另一条"正统"通道是 Typert Remote（`@Remote`），但它依赖构建期生成的 strict descriptor（`typert.host.js` / `typert.remote-client.js`），对一个纯手写、零依赖的社区插件来说等于把整个代码生成流水线搬进仓库。

**代价**：

- 需要 Web 载体（`dsh web` / 桌面应用）。没有 `connection` 的组合里面板不可用，工具与上下文注入不受影响。
- 路由必须挂在 `/api` 之下（`endpointFromPath('/api', …)` 校验），因此路径命名被宿主约束。

**验证**：`test/host.test.mjs` 用真实 `Request`/`Response` 驱动 `handlePanelRequest`；另外用宿主同一套 Cookie 签名算法（`dsh-auth-<base64url(sha256(authority))>` + `v1.<body>.<hmac>`）得到一个一次性会话 Cookie，对运行中的宿主做过端到端 GET/POST 200 与 `rev` 冲突验证。该验证脚本会读取本机凭据，因此只用于本地、不入库。

---

## ADR-2 加锁内容在 Store 层过滤，绝不到达模型

**决定**：模型可见数据只有三个出口——`aiBoards()`、`aiNotes(boardId?)`、`contextBlock()`；三者都在返回前完成「板块锁 ∧ 单卡锁」判定。工具与上下文注入没有别的读取路径。

**原因**：需求里最关键的一条是「禁止先发给模型完整列表、再让模型自行忽略」。把过滤放在数据出口，等于把这条约束变成类型/结构约束：新增任何模型通道时，只要走这三个方法就自动安全。指定已加锁 `boardId` 时返回与「不存在」相同的空结果，连存在性都不泄漏。

**代价**：`noteCount` 之类的统计只能是「可见计数」；面板需要全量数据时必须自己读 `snapshot()`（它只供用户侧 UI 使用）。

**验证**：`test/host.test.mjs` 断言锁定便签/板块的 id、标题、正文在工具结果与上下文块中**逐字节不出现**，并断言锁定 `boardId` 的空结果与未知 `boardId` 完全一致。

---

## ADR-3 整文档 `rev` 乐观并发，而不是逐条 CRDT

**决定**：整个文档一次 `POST`，携带读到的 `rev`；Host 只在 `rev` 匹配时写入并把 `rev + 1`，否则回 `409` + 最新文档，由前端整体接管。

**原因**：便签是单用户的低并发场景，逐条合并（CRDT/OT）带来的复杂度和包体积不划算；而"后写覆盖"会造成静默丢字。`rev` 用极小的成本把「丢字」变成「可见的冲突提示」。

**代价**：多窗口同时编辑时，后提交的一方会看到「已载入最新内容」并放弃自己那次写入（不是自动合并）。

---

## ADR-4 前端 400ms 防抖 + 卸载/隐藏时强制 Flush

**决定**：所有编辑先落到 React 状态，再 400ms 后整文档写入；`visibilitychange`（hidden）、`pagehide`、组件卸载都会立即 Flush，`pagehide` 用 `sendBeacon`/`keepalive` 兜底。

**原因**：侧边栏是高频输入区，逐键写盘会卡；但只防抖不兜底会丢最后几个字符。两级保障让「最坏情况」只在进程被强杀时发生。

**代价**：一次写入是整文档，文档极大时（数百条长便签）写放大明显；当前 `MAX_CONTENT_CHARS = 40000`、`MAX_TITLE_CHARS = 200` 已限制单条上限。

---

## ADR-5 零第三方运行时依赖 + 手写单文件 bundle

**决定**：包内只 `import` Node 内置模块与 `react`（平台模块表基线）；客户端用两次 `tsc` + 一个 20 行的模块内联脚本产出 `lib/client.js`（`window.__ModuleLoader__.load({ id, factory })` 惰性 CJS 工厂）。

**原因**：社区插件最容易死在「装不上 / 装上了但 bundle 格式不对」。把构建链压到只剩 TypeScript，既避免了 rollup/tsdown 之类的额外工具链，也让产物可读（每个 `tsc` 模块就是一个工厂内函数）。`lib/` 随仓库提交后，从 git 安装无需任何构建步骤。

**代价**：没有 tree-shaking，`lib/client.js` 约 115 KiB；样式以字符串形式注入 `<style>`，由 `ctx.effect` 在卸载时移除。

---

## ADR-6 零动画、只用宿主主题变量

**决定**：样式表里 `.dnb-root *` 统一 `transition: none !important; animation: none !important`，不写 `@keyframes`；颜色全部映射到 `--dsw-alias-*`（并带回退值）。

**原因**：需求明确要求「瞬时状态切换」与「不硬编码高饱和便利贴色」。统一压制动画还能避免宿主主题切换时的过渡闪烁。

**代价**：没有进入/退出动效；视觉层次只能靠背景色阶（`bg-base` → `bg-layer-1` → `bg-layer-2`）与 1px 边框表达。

**验证**：`test/client-bundle.test.mjs` 断言样式表中不存在 `@keyframes` 与带时长/缓动的 `animation` 声明。

---

## ADR-7 「向 DSH 提问」走 `inputActions.setDraft`，而不是操作 DOM

**决定**：会话作用域槽位体（`sidebar.right.pane.tab`）能拿到宿主注入的 `inputActions: { setDraft(text) }` 与 `useInput`，提问时把引用块**追加**到已有草稿再聚焦；拿不到时退化为复制到剪贴板。

**原因**：输入框是 Lexical 富文本编辑器，直接改 DOM/textarea 会被 React 覆盖且破坏引用 chip。`setDraft` 是宿主公开的 programmatic 写入入口。

**代价**：整体替换草稿语义——追加而不是"在光标处插入"，因为公开面没有插入原语；已加锁便签在按钮与划词浮窗两处都被禁用。

---

## ADR-8 包名与仓库名

**决定**：npm 包名 `dsh-note-board`，仓库 `BAIJIXXX/dsh_note_board`，Tab `kind = dsh-note-board`，数据目录 `$DSH_HOME/plugins/dsh-note-board/`，工具名 `note_board_*`。

**原因**：`dsh-note-board` 与 `dsh-sticky-board` 在 npm registry 上均未被占用（404），社区里也没有同名插件；`note_board_*` 前缀避免与需求草稿里的 `sticky_*` 及未来插件撞名。若将来出现重名，改名只需要同步 `package.json.name`、`cordis.patch.yml` 的 `name` 与 `src/client/index.tsx` 的 `TAB_ID`/`TAB_KIND`（三处），数据目录名建议保持不变以免丢数据。
