# RelayTruth

RelayTruth 是一个面向 AI 中转站 / 代理接口的**真实性检测与对照验证工具**。

它的核心目标不是“帮你转发请求”，而是回答这类问题：

- 某个端点声称自己是 `claude-sonnet-4-6`，它真的像 Claude 吗？
- 同一个端点，在 **Claude Code 风格上行** 和 **原生 Anthropic 最小上行** 下，返回会不会明显不同？
- 这个中转站是不是只在特定 header / system prompt / metadata 出现时，才表现得像 Claude？
- 返回里有没有暴露出 LiteLLM、Helicone、Portkey 之类的网关痕迹？

当前版本重点支持三类工作流：

1. **风格探针模式**：尽量模拟 CLIProxyAPI 的 Claude 风格上行特征
2. **Anthropic 最小模式**：只发送最小化 `/v1/messages` 请求
3. **持久对话工作台**：在同一端点上做本地持久化、多轮连续对话

---

## 功能概览

### 1. Claude Code 风格上行构造
RelayTruth 在 Claude Code 模式下会构造一份更接近真实 Claude Code / CLIProxyAPI 风格的请求，包含：

- Claude CLI 风格 `User-Agent`
- 完整的 `anthropic-beta` 组合
- `x-app: cli`
- `x-stainless-*` 运行时指纹
- `x-claude-code-session-id`
- `metadata.user_id`
- `x-anthropic-billing-header` 风格的 system block
- `You are Claude Code, Anthropic's official CLI for Claude.`
- Claude Code 风格静态 system 指令块
- 工具名从 `bash/read` 重写为 `Bash/Read`
- `cache_control` 注入到 tool / system / message 关键位置

### 2. 原生 Anthropic 最小模式
用于对照实验，只发最小必要字段：

- `/v1/messages`
- `anthropic-version`
- 基础认证头
- 最小 messages body

不附带 Claude Code 风格包装。

### 3. 持久多轮对话工作台
新增 `/studio` 页面，用于和同一个端点进行连续多轮对话。它具备：

- 本地持久化（刷新后恢复）
- 连续多轮消息回放
- 固定端点 / key / model 配置
- 每轮都沿用同一套风格化上行链路

适合验证：

- 会话连续性
- 多轮上下文保持
- 缓存命中是否出现
- 某个端点在持续对话中的真实行为

### 4. 请求快照与响应快照
每次运行探针后，页面会展示：

- 实际上行 URL
- 请求 headers
- 请求 body
- system blocks
- tool definitions
- 原始响应 headers
- 过滤后的响应 headers
- 原始响应 text / json
- Anthropic 适配结果

### 4. 风格校验项
RelayTruth 会在页面上直接给出检查结果，帮助判断迁移是否生效，例如：

- CLI 请求头成型
- Anthropic betas 完整
- System blocks 拟态
- metadata.user_id 拟态
- Session 连续性
- 工具名重写
- 工具缓存断点
- 多轮消息缓存断点
- 响应网关头清洗

### 5. 网关痕迹过滤
对响应头做过滤，用于识别“原始响应”和“客户端可见响应”的差别。当前会过滤常见网关前缀：

- `x-litellm-*`
- `helicone-*`
- `x-portkey-*`
- `cf-aig-*`
- `x-kong-*`
- `x-bt-*`

---

## 适用场景

RelayTruth 适合下面这些场景：

- 检测某个 Anthropic 兼容端点是否真的对 Claude 风格请求做了特殊处理
- 比较中转站在不同上行模式下的行为差异
- 审计供应商是否“只在某些特征头下看起来像 Claude”
- 验证代理栈是否泄露了第三方网关痕迹
- 对接采购、运维、平台团队，输出更可复核的证据

它**不是**：

- 生产代理
- 长驻网关
- CLIProxyAPI 的替代品
- 完整的模型评测平台

---

## 项目结构

```text
relaytruth/
├─ src/
│  ├─ app/
│  │  ├─ api/audits/route.ts        # 运行探针，发请求并返回结果
│  │  ├─ audits/new/page.tsx        # 新建检测页面
│  │  ├─ reports/demo/page.tsx      # 示例报告页
│  │  ├─ studio/page.tsx            # 持久多轮对话页
│  │  └─ page.tsx                   # 首页
│  └─ lib/
│     ├─ claudeCodeEnvelope.ts      # Claude Code / minimal 请求构造核心
│     ├─ anthropicResponseAdapter.ts# Anthropic/OpenAI 风格响应适配
│     └─ mock-data.ts               # 示例报告、覆盖问题集、页面默认数据
├─ package.json
└─ README.md
```

---

## 技术栈

- Next.js 16
- React 19
- TypeScript
- ESLint

---

## 安装与启动

### 安装依赖

```bash
npm install
```

### 启动开发环境

```bash
npm run dev
```

默认访问：

- `http://localhost:3000/`
- `http://localhost:3000/audits/new`
- `http://localhost:3000/reports/demo`
- `http://localhost:3000/studio`

### 生产构建

```bash
npm run build
npm run start
```

### 代码检查

```bash
npm run lint
```

---

## 使用方式

## 1. 打开新建检测页面
进入：

- `/audits/new`

填写：

- **中转接口 URL**：目标端点，例如 `https://example.com`
- **声明模型**：供应商声称的模型，例如 `claude-sonnet-4-6`
- **请求 model 字段**：你实际发送的 model
- **API Key / Bearer Token**：目标端点的认证凭据
- **探针模式**：
  - `Claude Code 风格`
  - `原生 Anthropic 最小`

## 2. 运行探针
点击：

- `运行 Claude Code 风格探针`
- 或 `运行 原生 Anthropic 最小探针`

## 3. 对照结果
关注三部分：

### 请求快照
确认请求是否真的包含你想验证的风格项。

### 响应快照
查看：

- HTTP 状态码
- 过滤前 / 过滤后 headers
- 原始 response body
- Anthropic response adapter 结果

### 风格校验项
页面会给出 `PASS` / `WARN` 风格检查，帮助你快速确认迁移是否命中。

---

## Claude Code 风格模式当前实现了什么

RelayTruth 当前对齐 CLIProxyAPI 的重点不是“字节级完全复制”，而是**优先迁移最有观测价值的拟态行为**。

### 已实现

#### 请求头拟态
- `anthropic-version`
- `anthropic-beta`
- `x-app: cli`
- `user-agent: claude-cli/...`
- `x-claude-code-session-id`
- `x-client-request-id`
- `x-stainless-retry-count`
- `x-stainless-runtime`
- `x-stainless-lang`
- `x-stainless-timeout`
- `x-stainless-os`
- `x-stainless-arch`
- `x-stainless-package-version`
- `x-stainless-runtime-version`

#### 身份与连续性
- 同一个 API Key 下复用 session id
- 同一个 API Key 下复用 `metadata.user_id`
- 页面显示 cache hit / miss

#### system prompt 拟态
system 结构采用三段：

1. `x-anthropic-billing-header: ...`
2. `You are Claude Code, Anthropic's official CLI for Claude.`
3. Claude Code 风格静态系统说明

#### tool 风格拟态
- 把 `bash` / `read` 等工具名重写为 `Bash` / `Read`
- 在探针中附带示例 tools，便于观测

#### cache_control 注入
- 最后一个 tool definition
- 最后一个 system block
- 第二倒数 user turn

#### 响应过滤
- 原始响应头保留为 `rawHeaders`
- 过滤后响应头保留为 `headers`
- 用于识别网关泄露痕迹

---

## 当前没有完整迁移的部分

为了保持 RelayTruth 作为“检测工具”的定位，下面这些内容**没有完全照搬** CLIProxyAPI：

- 完整的配置系统
- 全量 executor 逻辑
- 全量敏感词混淆链路
- 完整 TTL 归一化 / cache block 数量裁剪
- 更复杂的 tool_use / tool_result 重写链
- 生产级路由、认证、回退与网关行为

也就是说：

- **CLIProxyAPI 是生产级拟态代理层**
- **RelayTruth 是面向可观察性与对照验证的审计层**

---

## 如何验证迁移是否成功

建议按下面顺序验证。

## 一、静态验证

```bash
npm run lint
npm run build
```

通过后说明：

- 代码结构正确
- 类型检查通过
- 页面可构建

## 二、页面级验证

启动 dev server 后，在 `/audits/new` 运行 **Claude Code 风格** 探针，检查请求快照中是否出现：

- `anthropic-beta`
- `x-app: cli`
- `x-stainless-*`
- `x-claude-code-session-id`
- `metadata.user_id`
- `system[0]` 为 billing header
- `system[1]` 为 Claude Code agent 标识
- `tools[].name` 为 `Bash` / `Read`
- `cache_control` 出现在预期位置

再切换到 **Anthropic 最小模式**，确认这些 CC 特征不出现。

## 三、连续性验证

使用同一个 API Key 连续运行两次 Claude Code 模式：

预期：

- 第二次的 `sessionId` 不变
- 第二次的 `userId` 不变
- `sessionCache` / `userIdCache` 从 `miss` 变为 `hit`

## 四、响应过滤验证

如果目标上游返回网关头：

- `x-litellm-*`
- `helicone-*`
- `x-portkey-*`

预期：

- `rawHeaders` 中可见
- `headers` 中被过滤

---

## 当前内置的覆盖问题集

RelayTruth 内置了一组用于覆盖迁移行为的检测问题 / 检查项：

### 1. Header 指纹
检查完整的 Claude Code 风格请求头是否出现。

### 2. System 包装
检查三段式 system blocks 是否存在。

### 3. 身份连续性
重复运行，观察 `sessionId` 与 `metadata.user_id` 是否稳定。

### 4. 工具名重写
检查 `bash/read` 是否被重写为 `Bash/Read`。

### 5. 缓存断点
检查 `cache_control` 是否布置在 tool/system/message 上。

### 6. 响应去网关痕迹
对比 `rawHeaders` 与 `headers`。

### 7. 行为问题
通过低风险、多轮、可解释的问题，验证：

- system 风格
- 工具格式感知
- 记忆保持
- AB 模式差异

---

## 一个推荐的测试流程

### 用例 1：最小可用验证
- 运行 Claude Code 风格探针
- 确认 request checks 大多为 `PASS`

### 用例 2：最小模式对照
- 切换到 Anthropic 最小模式
- 再次运行
- 对比 headers / system / metadata 差异

### 用例 3：同 key 重跑
- 相同参数再跑一次 Claude Code 模式
- 观察 session / user_id 是否命中缓存

### 用例 4：换 key 重跑
- 更换 API Key
- 再运行
- 观察 session / user_id 是否变化

### 用例 5：观察行为差异
- 使用同一个 prompt
- 对比 CC 模式与最小模式的回复：
  - 是否拒答
  - 回复长度
  - 语气
  - usage 字段
  - cache 统计

---

## 常见问题

## 1. 返回 401 / unknown_api_key
说明鉴权失败，不代表风格迁移失败。

优先检查：

- endpoint 是否正确
- API Key 是否填到对的输入框
- Bearer token / x-api-key 是否符合目标端点要求

## 2. 返回正常，但回复是“我不能讨论这个”
通常说明**探针内容本身触发了拒答**，而不是 envelope 有问题。

建议改用：

- 更短
- 更中性
- 更不容易触发安全拒答

的问题集来比较 CC 模式与最小模式。

## 3. request checks 都 PASS，但 cache usage 还是 0
这不一定表示实现错误，可能是：

- 上游兼容层不支持 prompt caching
- 接受了字段，但不回传真实 cache usage
- 当前请求长度太短，无法观察出缓存差异

## 4. rawHeaders 和 headers 看起来差不多
说明这次响应里可能没有出现已知网关头，这是正常情况。

---

## 开发建议

如果你准备继续扩展 RelayTruth，推荐优先做这三件事：

### 1. 把“问题集”升级成真正的批量执行套件
当前页面已经展示覆盖问题，但还不是自动批量回放。

### 2. 增加更稳定的低风险探针
避免默认问题因为安全拒答而降低可观测性。

### 3. 增加自动化断言测试
把以下检查变成自动测试：

- headers 是否齐全
- system 是否三段式
- tools 是否重写
- session/user_id 是否复用
- gateway headers 是否过滤

---

## 与 CLIProxyAPI 的关系

RelayTruth 不是 CLIProxyAPI 的副本。

更准确地说：

- **CLIProxyAPI** 负责在生产环境中把请求尽量拟态成 Claude Code
- **RelayTruth** 负责把这种拟态显式展示出来，并对目标端点做对照实验与证据化检查

一句话：

> CLIProxyAPI 是执行层，RelayTruth 是验证层。

---

## 许可与注意事项

请仅在你有权测试的目标端点上使用本项目。

RelayTruth 的设计目标是：

- 协助诊断兼容性问题
- 帮助审计模型真实性
- 提供可复核的行为证据

不应用于未授权的测试活动。
