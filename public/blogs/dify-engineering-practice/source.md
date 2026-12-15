# Dify AI 应用平台建设实战

业务人员问我：“昨天多发了电，为什么反而少赚了钱？”要回答这个问题，助手首先得给出两行能核对的数：比较的是哪两个统计日，各自发了多少电、实现多少利润。第二个要求来自看日报的人：每天早上能拿到报告，几天后换到手机上，还能打开历史消息里的同一份附件。

我独立负责这套平台的建设和维护。开发从 Windows 上的源码和 Docker 环境开始，交付面向不能依赖公网下载的 Linux 服务器。下文选取三个能复查的结果：厂站经营流程能用合成响应复算量利变化，聚合入口能在子助手结束前转发正文，旧库副本升级后能在新版本执行向量检索。三个结果的验证环境不同，我会在案例中分别说明。

## 01　业务问题从“一天”开始

同一句“昨天怎么样”，在厂站经营里可能指利润，在市场复盘里可能指出清量价。再往下，**日报日期、实际统计日、最近一个有完整数据的日期**也可能是三天。接口没有返回某个分项、当天实际为零、取错了累计值，三者生成的表格都可能看起来很整齐，但业务解释完全不同。

原有工作方式要跨表格、业务接口、规则文件和多个入口核对。我的目标是让使用者用自然语言进来，最后拿到能复算的答案、能追溯的条款，或能下载的报告。最早的记录还提出一条组织边界：不同单位的知识材料应有各自的管理范围。Dify 的 Workspace 和 Dataset 已提供租户归属，适合承载这个要求；现存资料无法还原每个单位实际采用的权限配置。[项目事实与会话索引](project-evidence.md)

## 02　为什么选 Dify，哪些判断留给自己的代码

项目记录没有保存最初评估所有候选平台的决策稿。从后来实际用到的能力看，选择 Dify 给我省下了三项基础工作：画布能把业务路径交给同事阅读，模型供应商和工具能在同一平台配置，Chatflow 又保留了追问所需的会话状态。已有模型可经兼容 provider 接入，规则知识库与结构化经营工具可以分开演进。

但画布不会告诉我哪个“电量”字段能和利润配对，流式开关不会让阻塞 HTTP 节点自动转发片段，插件包也不能自动解决断网后的 Python 依赖。我的分工原则由这些问题决定。可复算的业务判断写 Python，可枚举的协议结果用代码校验，需要解释和追问的地方交给模型。从交付面看，React 负责浏览器状态，Flask 和工作流运行时负责协议边界，Docker Compose 把它们带到目标主机。

## 03　平台架构的取舍：五个业务助手共用什么，各自负责什么？

把市场复盘、交易规则、厂站经营、分公司经营和办公指南接到一起时，我先定了一个边界：**用户可以从同一个窗口提问，每个业务仍要对自己的答案负责。** “日前电价怎么形成”要凭规则条款回答，“昨天的日前电价是多少”要查市场数据。两个问题只有几个字的差别，答错其中任何一个，即使措辞很专业，业务人员也没法拿去用。

**第一项取舍是统一入口，保留独立的业务应用。** 我把意图识别、歧义澄清和流式转发集中到主 Chatflow，让五个子助手各自管理工具、知识来源和对话上下文。这样，调整交易规则的检索策略时，厂站利润的计算口径可以独立维护。代价是多了一层调用：主入口必须处理子应用中途断流、用户切换业务，以及切回来后继续追问。这也是我专门开发流式工具、按分支保存会话 ID 的原因。

![综合助手的意图路由与五条业务分支](images/assistant-routing.png)

*沿市场复盘一行从左向右读，可以看到流式工具、回答节点和会话保存节点。下方的向量检索分支处理规则未能判定的问题。*

```mermaid
flowchart TD
    U["用户提问"] --> C["统一入口：识别业务、澄清歧义"]
    C --> M["市场与经营助手"]
    C --> K["交易规则与办公指南"]
    M --> F["业务接口、指标与计算口径"]
    K --> E["知识检索与原文依据"]
    S["定时触发"] --> W["日报 Workflow"]
    W --> T["取数、校验并构建原表"]
    T --> P["生成附件并检查投递结果"]
```

**第二项取舍是按业务后果决定模型的权限。** 经营人员临时追问利润变化，Agent 可以根据问题选工具；一份会被分发和核对的日报，厂站范围、统计日、单位及表中数值则由代码确定。模型读取限定范围的证据写短评。即使某次短评为空，原始表格仍然可用；接口缺了利润分项，助手就只能确认量利变化，不能替业务人员断定成本上升。定时出报采用独立 Workflow，因此没有人打开聊天窗口也能触发。

**第三项取舍是按业务动作验收平台。** 我把验收落在三条可重复的路径上：切换助手再追问，检查是否接续原业务；选一笔经营数据，从源值复算到日报单元格；升级后重新打开已有应用，用已知向量查询迁移后的知识库。前两条分别有图模拟和数据回归，第三条在本地数据副本上完成。内网正式切流还要验证真实身份、模型和报告接收方。这些边界让我能说清一次测试究竟证明了平台的哪一部分。[功能与验证依据](project-evidence.md)

## 04　架构里有三条不同的路

```mermaid
flowchart TB
  U["浏览器或移动入口"] --> N["Nginx"]
  N --> W["Dify Web / 本机附加 WebApp"]
  N --> A["Flask API 与图运行时"]
  A --> P["PostgreSQL"]
  A --> R["Redis"]
  B["Celery Beat"] --> R --> C["Celery Worker"]
  C --> P
  A --> V["Weaviate"]
  A --> S["代码 Sandbox"]
  A --> X["Squid 代理"]
  A --> D["Plugin Daemon"]
  C --> D
  D --> M["模型供应商 / 内网模型服务"]
  D --> G["Gotenberg"]
  X --> E["允许访问的业务端点"]
  A --> F["挂载的文件存储"]
  C --> F
```

**交互请求**从入口到 API，进入 Chatflow 并返回 SSE。**定时任务**经调度、队列和 Worker 启动，结束时交付文件和状态。**插件请求**由 daemon 提供运行环境，在工具契约里往返模型数据、文本片段或文件。图表示项目中出现的角色集合，本机附加 WebApp 和 Gotenberg 是特定部署的扩展。

| 服务 | 我用它解决的事 | 缺失时能观察到什么 |
|---|---|---|
| Nginx / Web | 统一入口、静态界面、API 与文件分流；扩展 WebApp 支持另一个业务入口 | 前端可能还显示页面，初始化、静态资源或文件却单独 404/502 |
| API / PostgreSQL | 校验应用凭据，加载图、业务配置和会话，持久化运行数据 | API 不通则无法生成；数据库未就绪时应用和变量不能正确初始化 |
| Beat / Redis / Worker | 到期任务分派，Redis 作消息代理并承担缓存，Worker 执行异步任务 | 手动聊天能用，定时报表却可能没触发、已入队但无人处理 |
| Weaviate | 规则与意图样例的向量检索 | 普通问数仍有机会工作，检索分支会失败或得不到证据 |
| Plugin Daemon / 模型服务 | 装载 provider、工具和策略，执行模型调用 | 能看到模型配置不等于运行实例可用；无模型时解释与分类会失败 |
| Sandbox / Squid | 隔离执行 Code，控制经代理出站的网络请求 | 简单日期代码也可能因沙箱不可达失败；代理拒绝时 HTTP 节点拿不到业务数据 |
| 文件卷 / Gotenberg / 业务系统 | 保存附件，渲染 PDF，供给真实指标和接收投递 | 正文和文件可部分成功；应单独报告哪个步骤缺失 |

这张通信图只画有区分价值的协议。Sandbox 的代码执行、工具插件调用、工作流的 HTTP 节点各有自己的调用者，不能从“容器能访问”推导三条路径都能访问。

```mermaid
flowchart LR
  Browser["浏览器"] -->|HTTP 或 SSE| Entry["Nginx"]
  Entry -->|API 路由| API["API"]
  Entry -->|页面| Web["Web"]
  API -->|执行代码| Box["Sandbox"]
  API -->|受代理的 HTTP 请求| Proxy["Squid"]
  Proxy -->|业务请求| Biz["业务系统"]
  API -->|工具或模型协议| Daemon["Plugin Daemon"]
  Daemon -->|模型请求| Model["模型提供方"]
  Daemon -->|HTML multipart| Pdf["Gotenberg"]
  Poll["调度任务"] -->|投递| Queue["Redis broker"]
  Queue -->|消费| Worker["Worker"]
```

## 05　沿一次真实类型的请求读源码

以公开服务 API 的 `POST /v1/chat-messages` 为例。`ChatApi.post` 使用 `validate_app_token` 得到应用和终端用户。`AppGenerateService` 按应用模式选择生成器；advanced-chat 进入 `AdvancedChatAppGenerator`，纯 Workflow 走 `WorkflowAppGenerator`。`AdvancedChatAppRunner` 准备对话变量及 `VariablePool`，`WorkflowAppRunner` 准备该次工作流输入，二者都建立 `WorkflowEntry`。这些都是平台原生能力。[控制器](../../api/controllers/service_api/app/completion.py) · [生成分派](../../api/services/app_generate_service.py) · [Chatflow Runner](../../api/core/app/apps/advanced_chat/app_runner.py) · [Workflow Runner](../../api/core/app/apps/workflow/app_runner.py)

```mermaid
sequenceDiagram
  participant U as 客户端
  participant A as ChatApi
  participant R as 生成器与 Runner
  participant E as WorkflowEntry / GraphEngine
  participant N as 节点
  participant O as GenerateTaskPipeline
  U->>A: 应用凭据与当前问题
  A->>R: 选择 advanced-chat
  R->>E: 图、变量池与运行上下文
  E->>N: 以 data.type 和 version 创建并运行
  N-->>E: 片段、输出或失败事件
  E-->>R: 图执行事件
  R-->>O: 经应用事件队列转换
  O-->>U: 回答片段与终态
```

**节点如何被找到。** 1.13.3 归档里的 `register_nodes()` 导入 `dify_graph.nodes` 和 `core.workflow.nodes`，基类 `Node.__init_subclass__` 参与注册。`DifyNodeFactory.create_node` 按图配置找到节点类，验证数据并注入模型、工具或代码执行依赖。当前目录对应实现导入 `graphon.nodes`；1.20.0 归档还注册知识检索扩展。直接在当前目录搜索 1.13.3 的文件名，很容易把依赖拆分误判成“旧版缺功能”。[工作区节点工厂](../../api/core/workflow/node_factory.py) · [归档对照方法](project-evidence.md)

**值与事件分别传递。** 旧版 `api/dify_graph/runtime/variable_pool.py` 的 `add/get` 按选择器存取变量。例如定时图用 `["daily_report_query","report_date"]` 读业务日，主 Chatflow 用 `["conversation","pending_intent_query"]` 跨轮保存问题。边控制哪个节点获得执行机会，选择器决定节点读什么值。`LLMNode._run / invoke_llm` 准备消息并消费模型结果，`ToolNode._run / _transform_message` 将工具输出变为节点事件。流式 Answer 可以先收到片段；若引用的是下游 Code 的最终文本，就必须等 Code 运行完。

**失败也在协议里。** `WorkflowEntry.run` 从 `graph_engine.run()` 迭代事件；显式停止和意外异常有不同处理，未分类异常可转为 `GraphRunFailedEvent`。接口即使已发出 HTTP 200，后续 SSE 仍可能带失败。部署时我看最后一个节点事件和最后一个业务事件，而不只看 HTTP 状态。[图入口](../../api/core/workflow/workflow_entry.py) · [模型客户端](../../api/core/plugin/impl/model.py)

**调度不等于每个节点都走 Celery。** 在当前源码，`poll_workflow_schedules` 查到期且启用的计划，用 `with_for_update(skip_locked=True)` 取一批，更新 `next_run_at` 并分派 `run_schedule_trigger`。若复制生产数据启动演练，让新旧两套调度同时消费，就有重复投递的业务风险。这正是我暂停演练 Worker 和 Beat 的原因。[计划扫描](../../api/schedule/workflow_schedule_task.py) · [触发任务](../../api/tasks/workflow_schedule_tasks.py)

## 06　四项直接改变使用体验的二次开发

### 6.1　聚合入口为什么需要一个流式工具

早期五个分支通过 HTTP 节点调用子应用。用户已经在子助手看到逐字输出的能力，放到聚合页却只能等完整响应。打开外层 SSE 也无济于事：内层请求用 `blocking`，HTTP 节点交出去的是最终 body。我在工具 SDK 层实现 `PowerChatStreamTool._invoke`，让事件能从子应用一直传到主画布。

```mermaid
flowchart LR
  subgraph Before["早期阻塞版"]
    H["HTTP 节点"] --> W["等子应用完成"] --> J["解析完整 JSON"] --> A["整段回答"]
  end
  subgraph After["插件版"]
    T["Tool"] --> R["读取一条 SSE"] --> P["发送正文片段"]
    R --> F["结束时交付子会话 ID"]
  end
```

下例沿用实现中的请求键，文本与会话标识已替换，省略凭据。首次请求可没有 `conversation_id`。

```json
{"inputs":{},"query":"昨天的出清价是多少？","user":"unified-entry","response_mode":"streaming","conversation_id":"<市场分支会话>"}
```

```text
data: {"event":"message","answer":"先看目标统计日，","conversation_id":"<市场分支会话>"}

data: {"event":"message","answer":"再核对分时价格。"}

data: {"event":"message_end","conversation_id":"<市场分支会话>"}
```

`read_chat_events` 按 SSE 空行分帧，合并同一帧的 `data` 行，辨认 `message`、`agent_message`、`message_replace`、`message_end` 和错误。更正事件发生在文字已经显示之后时，工具明确提示以下文为准。连接异常或流提前结束会显示“回答中断”，不把半段文本包装成成功结果。代码按 route 取受控凭据，终态输出变量，画布分别保存各分支会话。[事件解码](../../tmp/power-assistant-chatflow/stream_plugin/relay.py) · [工具实现](../../tmp/power-assistant-chatflow/stream_plugin/tool.py)

```mermaid
sequenceDiagram
  participant P as 主 Chatflow
  participant T as 流式插件
  participant C as 子应用
  participant U as Answer / 客户端
  P->>T: route、query、该分支上次会话
  T->>C: chat-messages，streaming
  loop 正文事件
    C-->>T: message 或 agent_message
    T-->>U: 工具 text 片段经图转发
  end
  C-->>T: message_end
  T-->>P: conversation_id 变量
  P->>P: 保存到相应会话变量
```

早期流式版只改四条对话分支，日志仍是检索。最新导出把办公指南纳入五个子应用，规则和办公也走各自的子助手。图模拟验证了先见首段、再完成工具的顺序。演练实现里的固定 `user` 仍需接可信用户身份；五个对话变量解决分支串话，不能替代多人授权。

### 6.2　相似问题有两个好答案时，先保住用户原话

“日前电价怎么形成”需要查规则，“昨天的日前电价是多少”需要查行情。如果每轮都让分类模型读整段规则，付出了额外模型调用，还不一定解决模糊短句。我把入口改成确定规则优先，难例再检索带标签意图样例。`choose_vector_intent.main` 对相同样例去重，每类取最高分；最高分至少 0.65、与第二类差至少 0.08，还需要两个足够接近的不同支持样例，或单条达到 0.80。没有测得线上分类准确率，这些是当前实现的门槛。

本次用真实函数重跑两条合成命中，输出如下。标成 `other` 后，画布先保留 `pending_intent_query`；下一轮用户答“厂站经营”，子助手仍然收到原问题。成功接续再清空变量。[评分函数](../../tmp/power-assistant-chatflow/choose_vector_intent.py) · [跨轮图验证](../../tmp/power-assistant-chatflow/verify_layered_dsl.py)

```json
{"route":"other","score":0.86,"score_margin":0.05,"clarification":"你的需求更接近「厂站经营」还是「分公司经营」？请回复业务名。"}
```

### 6.3　语音已经合成，为什么用户还是听不见

第一次，我处理的是协议顺序。1.13.3 自动播放原本就存在，但客户端可能在 `workflow_finished` 到达时收尾，而合成器还有音频没发。我在 advanced-chat 与 workflow 两条管线中，只对启用了 TTS 的请求暂存图结束事件，待音频收尾后发送。第二次，我处理的是时限：即使顺序对了，5 秒上限仍会丢掉慢首包。改为 30 秒后，一次本机实流记录如下，首包耗时是该次观测值。

```json
{"passed":true,"audio_bytes":10111,"audio_events":10,"first_audio_seconds":20.26,"total_seconds":21.88,"audio_before_workflow_finished":true}
```

正常、延迟、错误、超时都必须有终点；无限等音频会让文本已经完成的请求一直占用连接。离线包同时更新 API 与 Worker 并留有回滚配置。另一个“语音太慢”的需求指播放速度，我把 `tts_speed` 加在已有供应商的合成请求上，使自动和手动朗读使用同一倍速。它不会缩短上面观测到的网络等待。[顺序补丁](../../docker/hotfixes/tts-autoplay/apply_patch.py) · [音频实测](../../output/dify-tts-autoplay-20261105/verification.json)

### 6.4　让一个文件可以从两个入口和历史消息打开

工作流立即回复的附件改成相对路径之后，故障仍能在“刷新历史”复现。第二条路径会在后端 `Message.re_sign_file_url_answer` 中重签。签名过期必须更新，但原链接若是 `/files/…`，重签不应把访问者固定到另一个主机。Web 和 API 因而分别打包：前者负责新消息的 URL 处理，后者保留历史链接的寻址方式。示意为 `/files/tools/report.pdf?timestamp=<旧>&…` → `/files/tools/report.pdf?timestamp=<新>&…`。历史里的绝对链接仍按既有绝对链接逻辑刷新，附件标记保留。

我这次重跑了旧版打包源码的三个测试方法，包括混合链接和 `as_attachment=true`。完整业务验收还需要在两个真实入口分别新建消息、刷新、再下载。另一个前端补丁处理新建草稿时特定 HTML 404，二者是不同问题；代码与环境边界见[功能清单](feature-development.md)和[历史签名测试](../../output/dify-api-relative-history-20261102/verify.py)。


## 07　“写了一个节点”，实际上写在哪一层

日报画布里有个节点负责归一化业务接口结果。这段 Python 是我维护的业务代码，但执行它的是 Dify 原生 Code 节点。我做的 PDF 与流式转发则是自定义插件工具，由通用 Tool 节点调用。还有一些名称带“Agent”的日报节点，导出的 `data.type` 实际是 `llm`，查询工作在之前的迭代中已经做完。我没有把这三种交付都算成新增内核节点。

下面是日报留存样本的**实际响应结构摘录**。字段名和嵌套层级来自已保存的 JSON，日期、名称、编码和数值统一换成演示值。接口的 `value` 为数值。取数任务另携带厂站和业务日期，因此解析器还能核对这批数据是否属于本次请求。

```json
{"list":[{"date":"<业务日期>","data":[{"unit":"万千瓦时","name":"日发电量","fullName":"示例厂日发电量","indexCode":"DEMO_DAY_ENERGY","selfName":"日发电量","value":0.0}]}]}
```

如果 `data` 中这一项不存在，渲染写缺数；当前输入返回 `0.0`，渲染就应保留零。`normalize` 负责从工具文本或 JSON 中取有效结构；`collect` 把不同任务的结果汇入同一业务日的表和有界证据；`editor_context` 与 `merge` 再处理短评。不把 HTML 文件对象塞入普通文本变量，也不让模型生成的 Markdown 回写源指标。[数据处理](../../市场日报节点/multi_agent_data.py) · [文字合并](../../市场日报节点/multi_agent_narrative.py)

| 实际节点 | 配置与输入输出 | 需要专门处理的分支 |
|---|---|---|
| 日期与任务规划 Code | 北京时间、查询、当前场站 → 业务日期、迭代任务数组 | 定时版的 T−2 和即时查询的“昨天”分开计算 |
| Iteration + Tool | 每次取一个厂站日，传 OpenAPI 所需的编码、日期；返回 text/json | 参数枚举、单位和返回日都要校验；缺项保留原因 |
| 检索 + Code | 问题送入已绑定知识库，读取 `result` 的片段、标签及分数 | 规则检索按文档条款去重，意图检索按不同样例计支持票，两种分数不可混用 |
| 聚合、条件、赋值 | 分支汇合后选相同契约的变量，跨轮信息用 `conversation` 持久化 | 上轮问题、当前路由、各子会话分别保存；无把握走澄清 |
| LLM / Agent | 总编读短评；做开放式查询的 Agent 另挂允许的工具 | 最终解释需指向数据，缺少成本明细就只回答已观察到的背离 |
| Answer / End | Answer 接收实时文本；End 明确列出 report_date、push_status 等 | 业务失败与已生成的文件可同时存在 |

以 PDF 工具为例，从头接入一个自定义能力，需要在 provider/tool 的 YAML 声明参数和入口，实现 SDK 的 `_invoke`，打包签名，安装到目标 daemon，然后在画布绑定参数及文件输出。我在实现中提取安全的文件名、发送 HTML、检查状态和 `%PDF-` 文件头，最后生成 blob。下游从 `files` 取得文件；只引用 `text` 会看见“PDF 已生成”却没有附件。

```python
yield self.create_blob_message(
    blob=pdf, meta={"mime_type": "application/pdf", "filename": filename}
)
```

```mermaid
sequenceDiagram
  participant G as 图中的 ToolNode
  participant C as PluginToolManager
  participant D as Plugin Daemon
  participant P as HtmlToPdfTool
  participant R as Gotenberg
  G->>C: 已解析的工具参数
  C->>D: invoke
  D->>P: 调用已安装运行实例
  P->>R: 发送 index.html
  R-->>P: PDF 字节
  P-->>D: 文件 blob 及文字说明
  D-->>C: 工具消息
  C-->>G: files 与 text
```

参数优先级也是工具的边界。指标问数先有独立 Python 服务，后来按需求改成原生 Agent 调数据库工具。本机插件补丁把合并顺序改为 `{**tool_call_args, **tool_instance.runtime_parameters}`，固定连接配置由后者覆盖；记录工具调用时把这些字段换成占位符，数据库工具也不再记录完整连接 URL。这样仍需数据库端真实权限约束。旧服务的指标公式、别名与缺数处理，和原生插件版的执行依据分别保留。[PDF 工具](../../output/local-html-to-pdf-offline-linux-amd64/source/html_to_pdf.py) · [SQL 插件差异](../../outputs/indicator-agent-native/plugin-fixes) · [节点清单](feature-development.md)

## 08　两条业务链：追问一笔账，按时交一张表

### 厂站经营：先证明“背离”再讨论原因

用户选一个厂站和一个统计日。流程在同厂找目标日之前最近一个电量、利润都有效的日期。两项差值一正一负，才标为量利背离。四组比较——前一日、后一日、去年同日、此前七天均值——用于解释变化。两项变动之一为零不满足方向相反，未来日不能提前查，缺失值不能补成零。

![厂站经营工作流中的问题解析与分流](images/operations-flow.png)

*厂站经营画布局部。沿主线完成问题解析和参数整理后，普通问答进入 Agent，经营分析进入专门的取数流程。*

以本地合成回归为例，上一有效日电量 200 万千瓦时、利润 30 万元，目标日电量 300、利润 15，差值是 +100 和 −15。**这能证明多发少赚，仍不足以证明是燃料成本上升。** 下一步要对同口径利润分项取差，把有证据的分项交给原因分析 Agent。若明细没有成本，回答里就要写“当前只能确认现象”。

原来的 55 节点版本分批查询看板和利润，后续精简到 21 节点，让同一个利润接口返回两项指标。对一个历史目标日，七日窗口、目标日、次日和去年同日合计 10 个不同日期，前一天复用窗口结果。最多 30 个厂站日，超出时要求缩范围。单位不兼容或日值有多个候选要提示，不能任取第一项。本地四组合成链路通过，目标接口补齐带单位日电量是实际落地条件。[案例依据 E13](project-evidence.md)

![厂站利润问答界面的脱敏示例](images/profit-comparison.png)

*厂站经营问答实录（厂名与标识已隐去）。用户问利润为何下降，助手对照两个统计日的利润总额，指出实际环比上升，并列出收益和成本的变化。*

```mermaid
flowchart TD
  Q["用户问题"] --> I["识别厂站、日期和意图"]
  I --> K{"普通问数或背离分析"}
  K -->|普通| A["Agent 选利润工具"]
  K -->|背离| P["构造去重厂站日任务"]
  P --> T["迭代查同源利润明细"]
  T --> C["筛周期、对单位、验证唯一值"]
  C --> M{"有效日数据成对"}
  M -->|是| D["算差值和四组比较"]
  M -->|否| N["列缺失项"]
  D --> L["按分项证据解释"]
  A --> O["回复"]
  L --> O
  N --> O
```

### 市场日报：保住表格，允许短评和投递分别失败

定时 HTML 版在北京时间 08:00 触发。`schedule_query` 以触发当天为 T，取 T−2 作为报告的业务日。后续 PDF 版本对日前、实时两栏分别计算基准日。手动 Chatflow 改成原生定时 Workflow 时，我把读取 `sys.query` 的选择器换成日期节点的 `query`，消除了对前一轮聊天的依赖，并在 End 声明文件和投递状态。

```mermaid
flowchart LR
  S["原生定时触发"] --> D["业务日和取数任务"]
  D --> I["分组迭代取数"]
  I --> V["按厂站日归一化"]
  V --> T["原始表格"]
  V --> L["分主题有界证据与短评"]
  T --> H["模板合并"]
  L --> H
  H --> F["生成 HTML 或 PDF 文件"]
  F --> B["业务登录与推送"]
  B --> E["校验业务回执并输出状态"]
  F --> E
```

此前一次故障中，仅清理工具输出便产生 462,530 字符，而该环境代码变量上限为 400,000。后继模板还设了独立上限。我把明细保留在代码构表路径，把用于解释的证据压到各主题所需范围。这让“短评这一轮没生成”和“交易明细不可用”成为不同状态。分时表里没返回的时段留空或写“—”，真实负价和零价原样保留。财务读者最关心的那一格，不能因为模型写得顺就被改掉。[原生调度构建](../../outputs/daily-report-center/native_schedule.py) · [推送构建](../../outputs/daily-report-center/workflow_push.py)

规则问答是第三类数据。在增强版里，我把综合问题拆给四个检索通道，每路最多 10 段，再去重到最多 28 段、总计 24,000 字符。来源、适用日和条款用于解释规则；日期或证据不足就说明缺什么。工作流模板交付时目标库留空，7 项本地验证不能推广成已测得的检索准确率。

## 09　私有化部署：我带进内网的究竟是什么

开发机上的一个正常容器，并不能直接变成离线交付包。需要分别准备目标架构镜像、Compose 和配置模板、需要迁移的数据卷、插件与其解释器依赖，以及内网可访问的模型服务。项目中研究过 EL8 ARM64 的 Docker 安装依赖，后面的生产形态与 1.20.0 迁移包按 Linux x86_64 准备；把 amd64 的归档带到 ARM64 是两个不同的交付目标。

![Docker 容器镜像与运行状态节选](images/deployment-containers.png)

*部署实例的 docker ps 截图节选，保留部分镜像与状态列。Gotenberg、Redis 和 Sandbox 在截图时显示为 healthy。*

```mermaid
flowchart TB
  subgraph DEV["Windows 开发与打包"]
    Code["源码、热修复与测试"] --> Img["目标架构镜像归档"]
    Source["插件与运行依赖"] --> Pkg["签名包、wheel、校验文件"]
  end
  subgraph LAN["Linux 单机 Compose"]
    Ng["Nginx"] --> Api["API / Web"]
    Api --> DB["PostgreSQL 15 / Redis"]
    Api --> Vec["Weaviate"]
    Api --> Pl["插件运行时"]
    Pl --> Render["按需部署 Gotenberg"]
    Vol["持久卷：数据库、向量、插件、文件"] --- Api
    DB --- Vol
    Vec --- Vol
    Pl --- Vol
  end
  Img -->|离线导入| LAN
  Pkg -->|本地安装| Pl
```

本地覆盖文件里，API 与 Worker 选同一 TTS 修复镜像，Web 另选修复文件链接的镜像，两个扩展 WebApp 分别有自己的健康检查。Linux 历史清单没有在每次部署中都出现这两个 WebApp，因此迁移工具按目标旧实例实际服务清单准备，不能直接套用开发机拓扑。[本地覆盖配置](../../docker/docker-compose.override.yaml)

```mermaid
flowchart LR
  U["终端"] -->|统一入口| N["Nginx"]
  subgraph Main["Compose 默认网络"]
    N -->|API 与 files| A["api:5001"]
    N -->|前端| W["web:3000"]
    A --> D["plugin_daemon"]
    D -->|同网络服务名| G["gotenberg:3000"]
  end
  subgraph Iso["内部代理网络"]
    S["sandbox"] --- X["ssrf_proxy"]
  end
  A --- Iso
  X --> B["准许的目的地址"]
```

**启动依赖。** 先让挂载权限初始化完成、PostgreSQL 和 Redis 通过健康检查，再看 API 是否完成数据库迁移并 healthy。随后核对 Worker、Beat、插件运行时、Web 和反代。Compose 的 `depends_on`、`service_healthy` 和初始化任务的 `service_completed_successfully` 约束的是指定依赖关系，不会证明模型、插件或业务接口已能执行。API/Worker 的宿主卷要允许应用实际 UID 写入，尤其是工具附件目录。[部署依赖](../../docker/docker-compose.yaml)

**地址与密钥。** 对用户公开的文件入口、容器内部 API 地址、模型 provider 的 base URL 由不同调用者解析。`FILES_URL` 影响外部下载，自定义 Next.js 在容器里访问 localhost 却会连回自己。Nginx 的模板使用 Docker DNS 重新解析上游，通用代理模板关闭响应缓冲，以便 SSE 向外持续交付。`.env`、数据库凭据、应用密钥和冷备留在部署边界内。[代理模板](../../docker/nginx/proxy.conf.template)

**离线插件。** v2 PDF 插件内嵌与目标 Linux、Python 3.12 匹配的 36 个 wheel，Gotenberg 镜像另行导入。先验证插件断网全新安装，再从内部网络调用转换；渲染成功后还要检查输出文件头和页数。持久化要覆盖插件运行目录、业务文件、PostgreSQL 和 Weaviate，单有镜像归档恢复不了对话或知识库。[离线验证记录](../../output/html-to-pdf-offline-v2-update/VALIDATION-v2.json)

## 10　我怎样判断故障发生在哪一层

**一个 HTTP 404。** 新建工作流第一次查草稿，返回 JSON 的 `draft_workflow_not_exist` 是正常分支，前端应接着 POST 建草稿。出错那台电脑收到的是 `Sorry, Page Not Found` 的 HTML。给正常路由加标识、对比响应体后，我没有证据认定是哪台代理产生 HTML，于是把修复限定为状态 404 且命中特征文本，300 ms 后再试，最多三次，取消挂载时清理。历史有 10 项测试通过。若未来服务改文案，这个窄匹配要跟着重新评估。[前端 Hook](../../web/app/components/workflow-app/hooks/use-workflow-init.ts)

**一个转换 500。** 离线 PDF 故障最容易走错方向的是重写 HTML 模板。服务 `/health` 正常，同一个最小 HTML 却稳定触发 `pthread_create: Operation not permitted`。比较运行时后，故障缩小到旧环境中 Chromium 创建进程/线程时的兼容路径。在本地复现上只调整渲染容器，真实转换从 500 变为 200，得到两页 PDF。这个结果没有覆盖目标机器上的中文字体与业务日报版面。[故障 B06](bug-cases.md)

**一个发生在 Start 之前的 500。** 五条代理路径最初确实有鉴权键、必填参数与请求体展开问题，但预览出错时连第一条节点事件都没有。沿 `AdvancedChatAppRunner` 的会话变量初始化向前追，发现手写 DSL 的变量 ID 不能写入 UUID 列。修 ID 后本地能执行 Start，随后发布器又报八项配置错误。逐项回图，七项来自使用空串清变量，一项来自 LLM 缺 USER 消息。配置修完后，内网还要绑库试发布。[故障 B09](bug-cases.md)

```mermaid
flowchart TD
  O["浏览器看到等待或 500"] --> E{"收到第一条节点事件了吗"}
  E -->|没有| I["查 SSE 错误、应用初始化和会话变量"]
  I --> U["用原 DSL 对照合法 UUID"]
  E -->|有| T["定位最后一个执行节点"]
  T --> H{"外部 HTTP 调用返回了吗"}
  H -->|有| C["检查响应类型、业务状态和流终态"]
  H -->|没有| P["检查发起方网络、代理和超时"]
  U --> V["本地复测 Start，再做发布检查"]
```

还有一个我刻意保留为未结案的故障：策略和模型调用分别约 247 秒后断开，日志含 `use of closed network connection`。这些证据支持检查内部回调超时，不能据此宣称模型供应商宕机。完整案例库也记录了文件权限、容器服务名冲突、旧 upstream、插件目录字符映射和运行时参数版本问题。[故障案例库](bug-cases.md)

## 11　升级到 1.20.0，先证明数据仍然可用

1.13.3 与 1.20.0 的上游源码归档都留在本地。根目录没有 Git 对象库，因此我能展示两个固定版本的文件差异、运行镜像和补丁，无法重建个人分支的逐次提交或声称做过某一次上游 merge。此次实际路线是采用官方新镜像、保留旧配置副本、单独安排定制回归。

| 阶段 | 迁移脚本做什么 | 为什么需要这一步 |
|---|---|---|
| `prepare / preflight` | 固定目标版本和独立项目名，读取旧容器配置、卷与端口，准备新目录，核对本地镜像和环境 | 原有凭据、加密密钥及外部 URL 需保留；新环境变量、配置层和 Nginx 模板需按新版生成 |
| `snapshot` | 正常停旧服务，做冷备并展开数据副本；演练模式随后恢复旧栈 | 源目录留作回退，不能用两个版本同时写一份 PostgreSQL 或向量目录 |
| `weaviate` | 1.27.0 经 13 个中间及目标镜像阶段到 1.39.13；等待可用，核对集合对象数及元数据状态，正常停机，再进入下一阶段 | 单纯“容器起来了”无法证明所有集合完成迁移。成功阶段写入状态供恢复 |
| `start / status` | 使用本地镜像，先等 API 和数据库迁移 healthy，再启演练所需服务；演练不启业务 Worker 与时钟 | 核对登录页、初始化状态、关系数据和向量检索，同时避免副本定时推送 |
| `rollback` | 停新栈，正式模式按原容器恢复旧栈 | 新库开始接收的写入需单独处理，旧快照不包含这些增量 |

本地副本的验收包括 PostgreSQL 中 91 条应用记录、Weaviate 中 2 个集合共 1,299 条向量，且两个集合各做过实际向量检索。它们是迁移校验基数。离线 Linux x86_64 包固定 Compose 2.39.4，演练入口仅在本机回环 18080 提供。当前没有新版正式接管用户流量的回执。[迁移脚本](../../outputs/dify-1.20.0-offline/scripts/migrate.py) · [数据检查程序](../../outputs/dify-1.20.0-offline/work/check_data.py)

**兼容验收还剩哪几关？** 新版节点工厂与旧版底层包布局不同，TTS 热修复依赖旧代码片段恰好命中一次；移植时要重新检查事件顺序。历史文件重签、Web 的相对路径、附加 WebApp 路由和自定义签名插件也是独立契约。我要看到三个业务动作：同一笔利润能复算；相同业务日能产文件并被测试接收人收到；换个入口重开旧对话还能追问、下载。数据库迁移通过只覆盖了其中一部分。

这次演练也走过弯路。为了模拟旧 Engine，我在本机固定 Docker API 1.41，创建双网络容器时收到 `Container cannot be created with multiple network endpoints`。这还在容器创建阶段，重跑数据库迁移解决不了。随后用真正的 20.10.10 实例单测双网络，在本机演练中取消强制 API 版本，再启动独立项目。数据验收最终输出 `Near-vector retrieval matched in 2 collections.`。所以我把“离线包可在旧引擎导入”和“整套数据副本在本机迁移通过”记录成两项结果。

## 12　内网安全与稳定性的真实边界

API 的应用 Key 选择子应用，终端用户标识用于对话归属，业务系统还须验证该身份能查哪些单位。流式插件当前固定 `user`，因此多用户身份映射仍是待办。SQL 工具补丁改善了参数覆盖和连接串记录；用户权限是否严格还取决于数据库账户、工具及目标应用。运行日志、`.env`、备份和含连接参数的测试版 DSL 都不适合进入公开作品集。

代码 Sandbox 与 Squid 分担执行隔离和受代理请求的目的地控制。Squid 按顺序匹配 ACL；一次业务放行可能影响共用代理的其他工作流。我会先识别调用者，再检查目标和端口、加载后的配置和实际响应。PDF 插件的转换客户端设置 `trust_env=False`，直接访问同网络的 renderer，不能把 HTTP 节点经 Squid 的策略自动算作这个插件的防线。健康检查、有限等待、失败后仍交付已生成文件、定时副本停调度和保留旧数据，是本项目确有实现依据的稳定性措施。[代理配置](../../docker/ssrf_proxy/squid.conf.template) · [转换实现](../../output/local-html-to-pdf-offline-linux-amd64/source/conversion.py)

