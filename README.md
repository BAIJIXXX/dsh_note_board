# dsh-note-board

**DSH 便签板插件** — 在 DeepSeek Harness (`dsh`) 右侧边栏里放一块多板便签工作台：随手记下灵感、接口约定、调试草稿，再让 Agent 在需要的时候**按需**读到它们。

围绕「人机协作工作台」设计，而不是一个孤立的便签应用：

- **多便签板（分板）+ 极简单板两种模式**：多板主页网格、子板内可折叠快捷切换栏、双击原地重命名、误删撤销。
- **每张便签独立的 Markdown / 纯文本双模式编辑**：Markdown 阅读渲染态双击可编辑，代码块自带一键复制；纯文本模式是自适应高度的直接输入框。
- **两级 AI 锁（板块级 + 单卡级）**：加锁内容在**数据源头**被过滤，既不进入工具返回值，也不进入提示词上下文——不是「发给模型后让它自己忽略」。
- **两个 Agent 工具 + 可选上下文注入**：`note_board_list_boards` / `note_board_read_notes` 让模型按需读取；「AI 上下文」开关打开后，未加锁便签会以结构化 XML 块随每轮对话自动挂载（带 8000 字符预算截断）。
- **整卡 / 划词「向 DSH 提问」**：把整张便签或选中的片段作为 Markdown 引用填入对话输入框并聚焦，已加锁时按钮置灰、划词浮窗不出现。
- **零动画、跟随宿主主题**：不使用任何过渡/动画；颜色全部来自宿主 `--dsw-alias-*` 主题变量，自动适配 Dark / Light。

仓库：<https://github.com/BAIJIXXX/dsh_note_board>

---

## 目录

- [安装](#安装)
- [使用](#使用)
- [AI 能力与安全边界](#ai-能力与安全边界)
- [架构](#架构)
- [开发](#开发)
- [已知限制](#已知限制)
- [许可](#许可)

## 安装

包名 `dsh-note-board`（npm registry 上未被占用，无重名冲突）。`lib/` 构建产物随仓库提交，因此**从 git 安装无需本地构建**。

### 方式 A：CLI / 插件面板（推荐）

```bash
# 从 GitHub 安装到某个 profile（桌面应用默认 profile 名为 desktop）
dsh plugin --profile desktop add github:BAIJIXXX/dsh_note_board
```

该命令会把包装进 profile，并把 `dsh-note-board` 追加到 `dsh.profile.bundles`——包内的 `cordis.patch.yml`（`dsh.bundle.patch` 层）随后插入一条插件行，无需再手改任何文件。也可以直接在 DSH 的 **设置 → 插件** 页面按包名/安装规格安装。

安装后刷新页面（或重启 dsh）：右侧边栏的多板"新增标签"入口里会出现 **Note Board**，输入框工具行也会多一个 **便签** 按钮。

### 方式 B：手动挂载

1. 把仓库装到 profile（`~/.dsh/profiles/desktop`，Windows 为 `C:\Users\<you>\.dsh\profiles\desktop`）：

   ```jsonc
   // profile 的 package.json
   {
     "dependencies": { "dsh-note-board": "github:BAIJIXXX/dsh_note_board" },
     "dsh": { "profile": { "bundles": ["@deepseek-ai/dsh-base", "@deepseek-ai/dsh-web-app", "dsh-note-board"] } }
   }
   ```

2. 在 profile 目录执行 `pnpm install`（没有 pnpm 时用 dsh 自带的 pnpm）。

3. 重启 dsh 并刷新 GUI。

> 同一个 profile 只能挂载一次本插件：两条行会重复注册 `/api/note-board` 路由，加载器会拒绝整棵树。若某个聚合包已经挂载了 `dsh-note-board`，请在 profile 自己的 `cordis.patch.yml` 里把这一行 `disabled: true`，而不要在本包补丁里加条件表达式（插入时的表达式只能看到安装顺序，看不到最终树）。

### 方式 C：从本地源码装（离线 / 代理故障时）

`github:` 规格需要 pnpm 能访问 GitHub。如果本机 git 配了一个没有运行的代理，安装会报
`fatal: unable to access 'https://github.com/...': Failed to connect ... over proxy`。两种解法：

```bash
# 1) 让 git 直连（不改全局配置，只本次生效）
git -c http.proxy= -c https.proxy= ls-remote https://github.com/BAIJIXXX/dsh_note_board

# 2) 直接从本地 checkout 装（ASCII 路径，避免某些工具把非 ASCII 路径写坏）
mklink /J C:\Users\<you>\.dsh\dev\dsh-note-board <仓库路径>
dsh plugin --profile desktop add file:C:/Users/<you>/.dsh/dev/dsh-note-board
```

本地 `file:` 安装是**副本**：改完源码执行 `npm run build` 后需要重新安装（或把 `lib/` 重新拷进 profile 的 `node_modules/dsh-note-board`），并重启 dsh 让客户端 bundle 重新快照。

## 使用

| 场景 | 操作 |
|---|---|
| 打开面板 | 右侧边栏标签栏的「+」→ **Note Board**；或输入框左侧的 **便签** 按钮 |
| 极简 / 多板切换 | 顶部工具栏 `极简` / `多板` 分段按钮 |
| 新建子板 | 多板主页右上角「新增子板」（或 `Ctrl/Cmd + N`） |
| 进入 / 返回子板 | 点击子板卡片；子板内左上角返回箭头（或 `Esc`） |
| 子板重命名 | 子板头部标题**双击**原地改名；主页卡片双击标题或「更多 → 重命名」 |
| 子板间跳转 | 子板内左侧可折叠快捷栏（头部按钮开关） |
| 便签排序 | 卡片左侧拖拽柄拖动到目标位置（置顶分组始终在最前） |
| 跨板迁移 | 便签「更多 → 移动到子板 → 目标板」 |
| 删除撤销 | 删除子板/便签后底部提示条 **撤销**（约 6 秒） |
| AI 锁 | 板块卡片/子板头部的锁按钮；便签头部的锁按钮（琥珀色 = 已隔离） |
| 向 DSH 提问 | 便签头部 ✨ 按钮（整卡）或正文划词后浮出的 `✨ 向 DSH 提问` |
| AI 上下文 | 顶部 `AI 上下文: N 张可见` 开关；旁边的方形图标打开上下文预览 |

数据保存在 **`$DSH_HOME/plugins/dsh-note-board/data.json`**（默认 `~/.dsh/plugins/dsh-note-board/data.json`），由 Host 半独占读写；前端输入即时生效，**400ms 防抖**落盘，切换标签页/关闭页面会强制 Flush。多窗口同时编辑时用 `rev` 版本号保护：拿着旧版本号写入会得到 `409` 并载入最新内容，不会互相覆盖。

## AI 能力与安全边界

### 两级锁的判定

```
可见 = (board.aiLocked === false) && (note.aiLocked === false)
```

- **板块级锁**：整个板块对模型隐身，里面所有便签（无论单卡是否加锁）都不可读。
- **单卡级锁**：只隔离这一张便签，同板块其它便签照常可见。
- 默认允许模型**跨板**读取所有未加锁板块里的未加锁便签——多板只是用户的分类方式，不是可见性边界。

### 源头过滤，而不是事后静默

所有面向模型的数据都只从 `NoteBoardStore` 的三个方法流出：`aiBoards()`、`aiNotes()`、`contextBlock()`。锁在**生成结果之前**生效，所以加锁板块/便签的 **id、名称、标题、正文** 都不会出现在任何 payload 里：

- 指定一个已加锁的 `boardId` 去读，返回与「不存在的板块」完全相同的空结果（连"它被锁了"都不透露）。
- 列表里的 `noteCount` 只统计可见便签。

### 通道 A：Agent 工具

| 工具 | 参数 | 行为 |
|---|---|---|
| `note_board_list_boards` | 无 | 只返回未加锁板块 + 各自可见便签数 |
| `note_board_read_notes` | `boardId?`、`keyword?`、`limit?`（1–50，默认 20） | 默认跨所有未加锁板块检索，`keyword` 对标题/正文做大小写不敏感匹配，结果置顶优先、其余按更新时间倒序 |

### 通道 B：上下文注入（可选）

用户打开「AI 上下文」开关后，Host 通过 `ctx.systemPrompt.context(...)` 在**每个模型步**注入一段结构化文本：

```xml
<note_board_context note_count="2">
  <note board="接口约定" title="接口约定" mode="markdown">
    BASE_URL 为 /api/v2，所有错误返回 { code, message }
  </note>
  <note board="调试草稿" title="待排查 Bug" mode="plain">
    登录态过期后未自动触发 refreshToken
  </note>
</note_board_context>
```

- 总字符数超过 **8000** 时按「置顶优先 + 最近更新优先」截断，并在块头标 `truncated="true"`；界面上的「AI 上下文: N 张可见」与预览弹窗显示的正是真实会被注入的内容（同一个预算、同一个顺序）。
- 开关关闭时该上下文返回空串，不产生任何注入。

### 通道 C：「向 DSH 提问」

未加锁时可用：整卡或选中片段 → 生成 `> 【便签 · 板块名】标题` 的引用块 → 通过会话输入框的 `inputActions.setDraft()` 追加到草稿并聚焦，用户补一句指令后回车发送。输入框不可用时退化为「复制到剪贴板」提示。

## 架构

```
src/index.ts                 Host 入口：name / inject / apply
src/server/store.ts          JSON 持久化 + 原子写 + 两级 AI 过滤 + 上下文块
src/server/tools.ts          note_board_list_boards / note_board_read_notes
src/server/context.ts        ctx.systemPrompt.context 注入
src/server/http.ts           /api/note-board（GET 快照 / POST 版本化写）
src/model.ts                 前后端共享的数据模型
src/client/index.tsx         注册样式、右侧边栏 Tab 类型与 Tab 体、输入框入口
src/client/BoardTab.tsx      面板根：单一文档状态 + 400ms 防抖写 + 控制器
src/client/boards.tsx        多板主页 / 子板头部 / 快捷切换栏
src/client/notes.tsx         便签列表与卡片（拖拽、双模式、划词提问）
src/client/markdown.tsx      安全 Markdown 渲染（只造 React 节点，无反序列化 HTML）
src/client/styles.ts         全部基于宿主主题变量的零动画样式
```

前后端各自的公开接口：

| 侧 | 使用的能力 | 说明 |
|---|---|---|
| Host | `ctx.tools.register` | 两个 Agent 工具 |
| Host | `ctx.systemPrompt.context` | 可选上下文注入 |
| Host | `ctx.connection.fetch.register` | 面板数据路由，复用宿主的浏览器 Cookie 认证与 Host/Origin 校验 |
| Client | `ctx.slots.inject` / `ctx.slots.register` | `sidebar.right.pane.tab` 主体与 `conversation.input.left` 入口 |
| Client | `ctx.sidebarRightTabs.register` | 注册 Tab 类型（`kind = dsh-note-board`）与引导页入口 |
| Client | `ctx.effect` | 所有注册随插件卸载/热重载自动释放 |

客户端 bundle 是 DSH 要求的「惰性 CJS 工厂」格式（`window.__ModuleLoader__.load({ id, factory })`），构建脚本把 `tsc` 的 CommonJS 输出内联成单文件，只把 React 留给平台模块表，因此**运行时零第三方依赖**。

## 开发

```bash
npm install          # 仅开发依赖：typescript / @types/react / @types/node
npm run build        # tsc 两次（Host ESM + Client CJS）→ 内联成 lib/client.js
npm run typecheck    # 两份 tsconfig 的类型检查（不产出文件）
npm test             # node --test：Host 行为 + 客户端 bundle 冒烟测试
```

- `lib/` 为构建产物，**随仓库提交**：`dsh` 直接从 git 安装时无需构建工具链。
- 测试覆盖：两级锁在工具结果与上下文块中的过滤、锁定 `boardId` 的空结果不泄漏、关键字/上限、8000 字符预算、路由的 GET/POST 与 `rev` 冲突、损坏文件的降级、孤儿便签清理、bundle 的注册/释放与「无右侧边栏组合仍可加载」。
- 修改插件后，已安装到 profile 的是文件快照：重新执行一次安装（或 `pnpm install` + 刷新页面）才会生效。

## 已知限制

- **面板数据走 Web 传输**：`/api/note-board` 由 `ctx.connection` 提供，需要 `dsh web` / 桌面应用这种带 HTTP 载体的组合。没有 `connection` 的组合里，Host 侧工具与上下文注入仍可用，面板会显示「无法连接便签数据」并提供重试。
- **单实例挂载**：同一 profile 重复挂载会因路由重复注册而失败（见上文）。
- **单文档、非协作**：数据在一个 JSON 文件里，写入按 `rev` 做乐观并发控制；它不是实时协同编辑器，多窗口是「后写者收到冲突提示」而非合并。
- **面板状态以文件为准**：展开/收起、当前子板等偏好随文档一起持久化，但右侧边栏本身是否展开由宿主决定。
- **不使用自定义主题皮肤**：需求明确要求跟随宿主主题，插件不提供皮肤/字体设置。

## 许可

MIT，见 [LICENSE](LICENSE)。
