## 1. 项目背景

随着电力企业数字化建设不断深入，传统经营管理平台已经积累了大量业务数据，包括发电量、上网电量、经营利润、燃料成本、现货交易电价、机组运行情况等核心指标。

然而，传统经营分析系统主要依赖固定报表、人工查询和预定义计算规则。当业务人员需要进行跨电厂、跨周期、多指标的综合分析时，往往需要在多个系统之间反复切换，并人工整理数据、分析异常和编写报告。

例如，业务人员提出：

> 分析海门电厂近七天发电量与经营利润是否存在背离，并结合燃料成本、现货电价和机组运行情况分析原因，最终生成一份经营分析报告。

这个问题并不是一次简单的数据查询，而是涉及任务规划、指标检索、数据计算、异常识别、多维度分析和报告生成等多个环节。

传统的大模型问答系统难以独立完成这种复杂任务。因此，本文设计了一套基于 Deep Agents、LangGraph 和 Agent Harness 的企业级智能体平台，通过统一智能体运行时、Skills 技能体系、MCP 工具集成、Memory 记忆管理、上下文工程以及多智能体协作机制，将企业已有的数据服务转化为智能体可自主调用的业务能力。

---

## 2. 为什么有了 Dify，还需要建设 Agent 平台？

Dify 在知识库问答、固定业务流程编排、模型接入和低代码应用开发方面具有明显优势。

对于经营日报生成、制度查询、固定指标分析等具有明确执行路径的业务，使用 Dify 可以快速完成应用建设。

但是，随着业务场景逐渐复杂，智能体需要具备更加灵活的运行机制。

例如，用户提出经营利润下降的原因分析时，系统无法提前确定需要调用哪些工具。利润变化可能与发电量、交易电价、燃料成本、机组检修甚至结算方式有关，需要根据中间结果动态决定后续分析方向。

因此，平台需要进一步解决以下问题：

- 动态任务规划与执行；
- 大量工具的动态筛选；
- Skills 技能按需加载；
- 多智能体任务委派；
- 长任务上下文管理；
- 跨会话记忆管理；
- 智能体任务中断与恢复；
- 企业级权限与安全控制；
- 多模型路由与成本管理；
- 自定义 Middleware 扩展；
- 智能体运行状态实时追踪。

建设独立 Agent 平台并不是为了完全替代 Dify，而是将 Dify 作为固定业务工作流的执行能力之一，再由 Agent 统一管理复杂任务。

最终形成：

**固定业务交给 Workflow，动态任务交给 Agent，确定性计算交给 Java 业务系统。**

---

## 3. 整体技术架构

### 3.1 技术选型

| 技术分类 | 技术选型 | 主要作用 |
|---|---|---|
| Agent 开发语言 | Python | 智能体核心研发 |
| 业务开发语言 | Java | 电力经营数据服务 |
| Agent 框架 | Deep Agents | 任务规划、Skills、SubAgent |
| Agent 基础框架 | LangChain | 模型、工具、中间件抽象 |
| 图运行时 | LangGraph | 状态管理、循环执行、持久化 |
| 运行时工程 | Agent Harness | 智能体生命周期及能力封装 |
| Web 服务 | FastAPI、Uvicorn | Agent 接口服务 |
| 业务服务 | Spring Boot、MyBatis | 指标查询与计算 |
| 数据校验 | Pydantic、JSON Schema | 参数校验及结构化输出 |
| 工具协议 | MCP | 外部工具接入 |
| 智能体通信 | ACP | 外部 Agent 集成 |
| 前端 | Vue、TypeScript | 智能体交互界面 |
| 数据可视化 | ECharts | 经营分析图表 |
| 实时通信 | WebSocket、SSE | 流式输出及任务事件 |
| 业务数据库 | MySQL、GaussDB | 企业经营数据 |
| 平台数据库 | PostgreSQL | 用户、会话、任务及配置 |
| 轻量存储 | SQLite | 本地运行与轻量持久化 |
| 全文检索 | SQLite FTS5 | 记忆关键词检索 |
| 缓存与协调 | Redis | 缓存、任务锁、事件管理 |
| 向量检索 | Milvus、pgvector 等 | 企业 RAG 与语义检索 |
| 对象存储 | MinIO、S3 兼容存储 | 文件及报告存储 |
| 定时调度 | APScheduler | 定时任务 |
| 消息队列 | RocketMQ | 异步业务事件及缓存失效 |
| 容器化 | Docker | 服务部署 |
| 反向代理 | Nginx | 统一入口 |
| 可观测性 | OpenTelemetry、Prometheus | 链路及性能监控 |
| 自动化测试 | Pytest、JUnit | 智能体与业务服务测试 |

上述技术为平台的参考选型，并不意味着所有组件都必须部署。应当根据实际规模与业务需求选择。

### 3.2 总体架构

![电力经营分析智能体平台总体技术架构](/blogs/power-agent-platform-architecture/assets/architecture.svg)

*图 1　平台总体技术架构：交互接入层、Agent Harness 运行层与能力扩展域、Java 确定性业务服务及基础设施分层解耦。*

整体架构可以划分为用户交互层、服务接入层、智能体运行层、能力扩展层、业务服务层以及基础设施层。

核心设计思想是将大模型的推理决策能力与企业业务执行能力解耦，使模型、工具、技能、记忆及存储组件能够独立扩展。

---

## 4. Agent Harness 智能体运行时

Agent Harness 可以理解为围绕大模型构建的一整套运行支撑体系。

大模型负责理解用户目标、制定计划和决定下一步操作，但是大模型本身无法直接访问企业数据库、执行接口、管理任务状态或控制资源权限。

Harness 的职责是将模型的决策组织成一个能够持续执行、可管理、可恢复的任务过程。

### 4.1 核心职责

- 智能体初始化与销毁；
- 模型实例管理；
- Agent 生命周期管理；
- 工具与技能注册；
- 模型调用与工具执行；
- Middleware 中间件装配；
- 上下文管理；
- 记忆管理；
- 状态持久化；
- 任务取消与恢复；
- 安全策略控制；
- 流式事件输出。

### 4.2 Agent 执行循环

![Agent 多轮自主执行循环](/blogs/power-agent-platform-architecture/assets/agent-execution-loop.svg)

*图 2　Agent 多轮自主执行循环：围绕工具校验、执行与上下文回填组织可控的推理闭环。*

例如，用户查询电厂利润下降的原因。

模型先决定调用利润查询工具，Harness 完成实际接口调用，并将查询结果反馈给模型。

模型根据利润数据判断还需要查询发电量、现货电价及燃料成本，Harness 继续执行相关工具。

直到模型获得足够信息，或者达到任务终止条件，才生成最终答案。

这就是 Agent 多轮自主执行的基本机制。

需要注意，模型输出最终回答并不一定代表业务任务真实完成。对于经营报告等任务，还需要由 Harness 或业务系统校验必需数据、报告结构和任务执行结果。

---

## 5. Deep Agents、LangChain、LangGraph 的关系

在平台建设过程中，这三个框架承担不同层次的职责。

### LangChain：基础能力抽象

提供大模型接口、消息对象、工具定义、结构化输出、Middleware 以及检索组件等基础能力。

### LangGraph：有状态执行引擎

负责组织 Agent 执行过程，管理节点、边、状态更新、循环调用、中断恢复和持久化。

### Deep Agents：高级 Agent Harness

在 LangChain 和 LangGraph 基础上提供任务规划、文件系统工具、Skills、SubAgent、上下文压缩等高级能力。

### 企业自定义 Harness：工程化扩展

进一步封装企业模型管理、Agent 配置、业务权限、工具筛选、会话管理、审计日志、事件通信和任务调度。

![企业级 AI Agent 平台与框架分层栈](/blogs/power-agent-platform-architecture/assets/harness-layer-stack.svg)

*图 3　平台与框架分层栈：复用 LangGraph、LangChain 与 Deep Agents 通用能力，将治理重心聚焦于自定义 Harness。*

核心思想不是重新开发一个 Agent 框架，而是复用成熟框架的通用运行能力，将研发重点放在企业业务接入与工程治理上。

---

## 6. Agent Manager 与生命周期管理

当平台同时运行经营分析 Agent、现货分析 Agent、知识库 Agent、报告生成 Agent 时，需要统一管理不同智能体的运行实例。

平台可以通过 AgentManager 建立智能体注册中心。

每个 Agent 拥有独立配置，包括：

- agent_id；
- owner_id；
- 模型配置；
- System Prompt；
- Skills 列表；
- MCP Servers；
- Tools 列表；
- SubAgent 配置；
- Memory 配置；
- Workspace；
- Security Policy；
- Checkpointer。

运行时根据 Agent ID 获取或初始化对应的智能体实例。

```python
class AgentManager:

    def __init__(self):
        self.agents = {}

    async def get_agent(self, agent_id):
        if agent_id not in self.agents:
            self.agents[agent_id] = (
                await self.create_agent(agent_id)
            )

        return self.agents[agent_id]
```

以上代码为简化示例。生产环境还需要增加并发初始化锁、配置版本管理、资源释放和实例健康检查。

通过这种方式，可以实现多个 Agent 的统一注册、按需初始化、配置更新和生命周期管理。

---

## 7. Middleware 中间件机制

在 Agent 开发过程中，如果直接将权限校验、日志统计、模型路由、记忆检索等逻辑写入核心运行代码，会造成大量功能耦合。

Middleware 的设计类似 Spring AOP 或 Servlet Filter，可以在模型调用、工具执行以及 Agent 生命周期的不同阶段进行统一拦截。

### 7.1 主要拦截点

| 拦截点 | 作用 |
|---|---|
| before_agent | Agent 执行前处理 |
| before_model | 模型调用前处理 |
| wrap_model_call | 包装模型调用 |
| after_model | 模型返回后处理 |
| wrap_tool_call | 包装工具执行 |
| after_agent | Agent 结束后的处理 |
| awrap_model_call | 异步模型调用包装 |
| awrap_tool_call | 异步工具调用包装 |

### 7.2 中间件设计

平台可以构建以下中间件：

| 中间件 | 核心职责 |
|---|---|
| ModelRouterMiddleware | 动态模型选择 |
| ToolFilterMiddleware | 工具动态筛选 |
| SkillFilterMiddleware | 技能过滤 |
| MemoryMiddleware | 记忆召回与写入 |
| ContextMiddleware | 上下文处理 |
| PermissionMiddleware | 企业业务权限校验 |
| TokenUsageMiddleware | Token 用量统计 |
| RetryMiddleware | 异常重试 |
| AuditMiddleware | 操作审计 |
| PIIMiddleware | 敏感信息识别与脱敏 |
| ToolGuardMiddleware | 工具风险控制 |
| BudgetMiddleware | 任务预算限制 |

其中，部分名称是企业扩展设计，并非框架原生类名。

### 7.3 工具权限拦截示例

```python
from langchain.agents.middleware import AgentMiddleware

class PermissionMiddleware(AgentMiddleware):

    async def awrap_tool_call(self, request, handler):

        tool_name = request.tool_call["name"]
        args = request.tool_call["args"]

        # 从可信运行时获取当前用户身份
        user = get_authenticated_user(request)

        await permission_service.check(
            user=user,
            tool_name=tool_name,
            args=args
        )

        return await handler(request)
```

当模型决定调用某个经营指标查询工具时，中间件先检查当前用户是否具备工具权限和电厂数据权限，校验通过后才允许执行。

这种设计可以在不修改 Agent 核心逻辑的情况下，为所有智能体统一增加企业级治理能力。

---

## 8. Skills 技能体系与渐进式加载

Skills 解决的是如何将业务经验、操作流程和专业知识封装为可复用的智能体能力。

例如，经营背离分析需要遵守特定业务规则，包括数据查询范围、背离判定标准、分析维度及报告输出格式。

如果将所有业务规则直接写入 System Prompt，随着业务数量增加，提示词会越来越长，也会增加模型调用成本。

因此，可以将不同业务能力拆分为独立 Skill。

### 8.1 技能目录设计

```text
skills/
├── power-operation-analysis/
│   ├── SKILL.md
│   ├── references/
│   │   └── metric-definition.md
│   └── scripts/
├── divergence-analysis/
│   ├── SKILL.md
│   ├── references/
│   │   └── divergence-rules.md
│   └── templates/
│       └── report.md
├── spot-market-analysis/
│   └── SKILL.md
├── fuel-cost-analysis/
│   └── SKILL.md
├── daily-report/
│   └── SKILL.md
└── weekly-profit-report/
    └── SKILL.md
```

### 8.2 渐进式加载

技能采用分层加载机制。

第一层加载技能名称、描述等元数据。

第二层在模型确定需要使用技能时，读取完整的 SKILL.md。

第三层在实际执行过程中，根据任务需要读取参考文档、报告模板或调用经过授权的脚本。

![Skills 渐进式加载机制](/blogs/power-agent-platform-architecture/assets/skills-progressive-loading.svg)

*图 4　Skills 三层渐进式加载：先匹配技能元数据，再按需读取 SKILL.md 与参考资料或脚本。*

这就是 Progressive Disclosure，即渐进式披露。

其核心是避免一次性将全部技能内容放入模型上下文。

### 8.3 背离分析技能示例

```markdown
---
name: divergence-analysis
description: 分析电厂发电量与经营利润背离情况
---

# 经营背离分析

## 适用场景

用户询问发电量与经营利润的变化关系、
背离情况及背离原因时使用。

## 执行流程

1. 确认电厂及时间范围。
2. 查询日发电量与日经营利润。
3. 调用确定性背离计算工具。
4. 获取发生背离的日期。
5. 查询现货电价、燃料成本及机组运行数据。
6. 分析异常原因。
7. 输出经营分析报告。

## 业务约束

- 背离结果必须由业务计算工具返回。
- 不允许模型自行编造经营数据。
- 不允许未经授权查询其他电厂。
- 原因分析必须有数据证据支撑。
- 数据缺失时不能强行给出确定结论。
```

Skill 本身主要负责指导智能体如何完成任务，而真正执行查询与计算的能力由 Tool 提供。


### 8.4 平台技能包工程落地示例

![平台技能包管理界面：电力经营分析技能包](/blogs/power-agent-platform-architecture/assets/ui-skills.png)

*图 5　平台技能包管理界面：按业务域封装 `power-market-knowledge`、`power-operating-profit` 与 `power-spot-settlement` 等技能并支持 ZIP 导入导出。*

---

## 9. MCP 工具集成机制

MCP（Model Context Protocol）是一种用于连接 AI 应用与外部工具、数据资源及提示词的协议。

在电力企业内部，已有大量 Java 业务服务。如果针对每个业务接口单独开发一套 Agent 调用逻辑，后续维护成本会不断增加。

通过 MCP，可以将业务接口统一封装为智能体可发现和调用的工具。

### 9.1 整体调用链路

![MCP 工具集成整体调用链路](/blogs/power-agent-platform-architecture/assets/mcp-call-chain.svg)

*图 6　MCP 标准化调用链路：统一连接 Agent 运行时与企业 Spring Boot 业务计算服务。*

### 9.2 MCP 工具设计

| 工具名称 | 业务功能 |
|---|---|
| get_power_generation | 查询发电量 |
| get_operating_profit | 查询经营利润 |
| get_fuel_cost | 查询燃料成本 |
| get_spot_price | 查询现货电价 |
| get_unit_status | 查询机组运行状态 |
| get_station_metrics | 查询电厂综合经营指标 |
| calculate_divergence | 计算背离情况 |
| generate_report | 生成经营报告 |
| search_company_policy | 企业制度检索 |

### 9.3 工具定义示例

```python
from mcp.server.fastmcp import FastMCP

mcp = FastMCP("power-operation")

@mcp.tool()
async def get_operating_profit(
    station_id: str,
    start_date: str,
    end_date: str
) -> dict:
    """查询指定电厂在指定时间范围内的经营利润。"""

    return await business_client.get_profit(
        station_id=station_id,
        start_date=start_date,
        end_date=end_date
    )
```

MCP Client 可以通过 tools/list 获取工具定义，通过 tools/call 发起工具调用。

平台需要将 MCP 工具定义适配成 Agent 框架能够识别的工具格式，包括工具名称、描述、参数 Schema 和执行函数。

对于跨进程、跨服务的企业工具，可以优先考虑 Streamable HTTP；本地进程集成可以使用 stdio。

工具调用时，用户身份与授权信息必须通过可信服务端机制传递，而不能仅使用模型生成的参数。


### 9.4 连接器与自定义 MCP 接入界面

![平台连接器管理界面：支持内置连接器与自定义 MCP](/blogs/power-agent-platform-architecture/assets/ui-connectors-mcp.png)

*图 7　连接器管理界面：统一纳管内置工具连接器与 `custom-mcp` 自定义业务服务，支持在对话中按需启用。*

---

## 10. Function Calling 与 ReAct 执行机制

Function Calling 负责让大模型按照结构化格式输出工具调用请求。

例如：

```json
{
  "name": "get_operating_profit",
  "arguments": {
    "station_id": "HM",
    "start_date": "2026-11-05",
    "end_date": "2026-11-11"
  }
}
```

大模型输出的只是工具名称及参数，并不代表已经执行了该工具。

Harness 收到工具调用后，负责参数验证、权限判断、实际执行以及结果回传。

ReAct 则是一种将任务推理与工具行动交替结合的 Agent 执行模式。

![ReAct 推理与行动交替执行机制](/blogs/power-agent-platform-architecture/assets/react-loop.svg)

*图 8　ReAct 交替推理行动链：模型依据中间观测结果动态决定下一步指标与成本查询。*

Function Calling 提供结构化工具调用能力，ReAct 提供连续推进任务的执行思路，两者可以结合使用，并不是相互替代的技术。

---

## 11. 工具动态筛选与延迟加载

当企业接入数百甚至上千个 MCP 工具时，如果每次模型调用都携带所有工具的完整 Schema，会造成明显的上下文膨胀。

同时，工具描述过于相似也可能增加模型选错工具的概率。

因此，需要构建工具动态筛选机制。

### 11.1 工具注册中心

每个工具保存以下元数据：

```json
{
  "name": "get_operating_profit",
  "category": "operation",
  "description": "查询电厂经营利润",
  "required_permission": "profit:read",
  "risk_level": "read_only",
  "deferred": true
}
```

### 11.2 动态筛选流程

![工具动态筛选与延迟加载流程](/blogs/power-agent-platform-architecture/assets/tool-dynamic-filter.svg)

*图 9　工具动态筛选与延迟加载：经权限与相关性漏斗裁剪候选集，不足时通过 `tool_search` 按需展开完整 Schema。*

平台可以采用规则匹配与语义检索相结合的方式，为工具计算相关性评分。

筛选过程中可以配置：

- threshold：最低相关性阈值；
- max_selected：最大工具数量；
- slack：扩展候选工具的评分余量；
- keep_confident：保留高置信度候选工具的策略。

具体参数语义需要与实际筛选算法保持一致。

### 11.3 Deferred Tool 延迟加载

对于低频工具，不必在初始化阶段向模型暴露完整参数定义。

可以先提供工具名称和简短描述，当模型发现需要某项能力时，通过 tool_search 获取完整 Schema。

这种设计可以结合客户端工具搜索、框架动态注入或模型服务商支持的原生工具发现能力实现。

需要注意，动态筛选只解决工具相关性与上下文消耗问题，不能代替权限控制。

---

## 12. 意图识别与模型路由

企业经营问题可以按照业务复杂程度划分为不同类型。

例如：

- 简单指标查询；
- 多指标综合查询；
- 企业制度问答；
- 经营异常分析；
- 复杂任务规划；
- 报告生成。

平台可以采用两阶段意图识别机制。

对于明确的高频业务问题，通过关键词、规则或轻量级分类模型完成快速识别。

对于复杂问题，则由大模型结合历史上下文进行多意图分析，并提取电厂、指标、时间范围等业务实体。

```json
{
  "intents": [
    "metric_query",
    "operation_analysis"
  ],
  "entities": {
    "station": "海门电厂",
    "metric": "经营利润",
    "time_range": "近七天"
  }
}
```

在模型管理层建立统一 ModelFactory，屏蔽不同模型供应商之间的调用差异。

简单查询可以使用轻量模型，复杂经营分析可以使用能力更强的模型，摘要、分类等辅助任务也可以单独配置模型。

通过模型工厂、动态路由、供应商适配及故障降级，实现模型能力的可插拔管理。


![平台模型配置与多模型路由界面](/blogs/power-agent-platform-architecture/assets/ui-models.png)

*图 10　模型配置中心：统一管理对话、向量、生成、语音与决策模型池，支持按多模态与偏好策略动态切换路由。*

---

## 13. SubAgent 多智能体协作

当一个任务涉及多个相对独立的业务领域时，可以将任务拆分给不同的 SubAgent。

例如，综合经营分析涉及：

- 经营指标分析 Agent；
- 现货交易分析 Agent；
- 燃料成本分析 Agent；
- 机组运行分析 Agent；
- 报告生成 Agent。

![SubAgent 多智能体专业协作架构](/blogs/power-agent-platform-architecture/assets/subagent-collaboration.svg)

*图 11　SubAgent 多智能体协作：主 Agent 拆解分发至专项子智能体并行分析，各子任务上下文相互隔离。*

SubAgent 的主要优势不是增加 Agent 数量，而是实现专业任务分工和上下文隔离。

每个子智能体可以拥有独立的 System Prompt、工具集合、模型配置以及任务上下文。

主 Agent 只需要向 SubAgent 传递必要任务信息，并接收其结构化结果，不需要保留每个子智能体内部的全部执行过程。

对于彼此独立的专项分析任务，还可以采用并行执行方式减少总体等待时间。

对于具有明确输入和输出的简单操作，应直接使用 Tool，避免为了多智能体而多智能体。

---

## 14. Agent Teams 与后台任务协作

SubAgent 通常用于主 Agent 执行过程中的任务委派。

对于耗时较长、具有独立生命周期的任务，可以进一步设计 Agent Teams 协作机制。

例如，主 Agent 委派现货分析 Agent 处理某个月份的交易数据，任务进入后台队列，主 Agent 获得任务 ID 后可以继续执行其他任务。

后台 Agent 完成后，通过事件或消息收件箱返回分析结果。

核心机制包括：

- Agent 注册中心；
- Peer Agent 发现；
- 同步及异步任务委派；
- Job ID；
- 任务状态查询；
- 消息收件箱；
- 后台结果通知；
- 失败处理与取消。

企业部署时，可以结合 Redis、PostgreSQL 或消息队列实现持久化任务协调。

需要对任务委派深度、循环委派、并发数量和累计预算进行限制，避免多个 Agent 之间无限相互调用。

---

## 15. Memory 分层记忆管理

传统问答系统通常只保存当前对话历史。一旦用户开启新会话，系统就无法有效利用之前积累的信息。

Memory 系统需要解决跨会话信息保留、用户偏好识别、历史经验复用和记忆检索问题。

### 15.1 分层记忆设计

可以借鉴分层蒸馏思路，将记忆设计为以下层次：

| 层级 | 企业扩展设计 |
|---|---|
| L0 | 原始对话与工具事件 |
| L1 | 提取后的候选事实与偏好 |
| L2 | 去重、合并、审核后的结构化记忆 |
| L3 | 高层业务经验及长期知识摘要 |

上述为本文的业务分层方案，不直接等同于某个开源版本的内部数据结构。

例如，用户在多次对话中表示希望所有经营分析报告默认按照电厂维度汇总。

记忆模块可以将其提取为长期偏好：

```json
{
  "kind": "Preference",
  "topic": "report_format",
  "content": "经营分析报告默认按电厂维度汇总",
  "source_session": "session_001"
}
```

后续生成报告时，Agent 可以自动召回相关偏好。

### 15.2 记忆处理链路

![Memory 分层记忆处理与召回链路](/blogs/power-agent-platform-architecture/assets/memory-pipeline.svg)

*图 12　Memory 分层记忆处理：离线蒸馏沉淀结构化记忆，在线按相关性、权限与 Token 预算召回注入。*

### 15.3 记忆检索

轻量部署可以使用 SQLite FTS5 实现全文检索。

企业级部署可以使用 PostgreSQL，并根据实际需求增加向量检索能力。

记忆检索不应该无条件召回全部历史信息，而是按照主题、相关性、时间、置信度以及权限范围进行筛选。

### 15.4 记忆治理

需要解决以下问题：

- 重复记忆合并；
- 新旧事实冲突；
- 记忆来源追踪；
- 记忆过期；
- 用户主动修改与删除；
- 敏感数据过滤；
- 跨用户记忆隔离；
- 自动记忆提取失败处理。

尤其对于实时经营数据，不应该将历史利润或电价作为永久事实直接注入模型。实际数值应以业务接口返回的数据为准。

---

## 16. Memory、RAG、Checkpoint 的区别

这三项技术虽然都涉及信息存储，但解决的问题并不相同。

| 技术 | 核心作用 | 业务示例 |
|---|---|---|
| Memory | 保存用户偏好与历史经验 | 记住用户的报告格式 |
| RAG | 检索外部知识文档 | 查询企业管理制度 |
| Checkpoint | 保存 Agent 执行状态 | 审批后恢复经营分析任务 |
| Chat History | 保存原始会话消息 | 查看之前的聊天记录 |
| Business Database | 保存真实业务数据 | 查询实时经营利润 |

Memory 解决记忆问题，RAG 解决知识获取问题，Checkpoint 解决执行状态恢复问题。

不能简单地使用一个向量数据库替代全部能力。

---

## 17. 企业知识库与 RAG 检索增强

企业制度、经营分析手册、指标口径说明等文档适合通过 RAG 方式接入智能体平台。

典型处理链路包括：

![企业知识库与 RAG 混合检索链路](/blogs/power-agent-platform-architecture/assets/rag-pipeline.svg)

*图 13　企业知识库与 RAG 混合检索链路：在检索阶段前置文档权限过滤，分离静态制度知识与实时经营数据。*

权限约束应当尽可能在检索阶段执行，不能仅在生成最终回答时进行过滤。

对于业务指标解释，可以通过知识库检索指标定义；对于实时指标数值，则必须调用业务数据工具。

这种方式将静态企业知识与动态经营数据进行分离，避免模型使用过时文档回答实时经营问题。

---

## 18. Context Engineering 上下文工程

Agent 执行一次复杂任务时，模型输入可能包含：

- System Prompt；
- 用户当前问题；
- 历史消息；
- Skills；
- 工具 Schema；
- Memory 召回结果；
- RAG 检索文档；
- 工具执行结果；
- SubAgent 分析结果；
- 当前任务计划。

如果没有统一管理，上下文会随着工具调用次数不断增长。

### 18.1 上下文分层管理

![Context Engineering 上下文分层管理](/blogs/power-agent-platform-architecture/assets/context-layers.svg)

*图 14　上下文四层管理模型：隔离系统基线、会话连续信息、动态能力与执行过程状态。*

### 18.2 上下文压缩

当上下文接近模型窗口限制时，可以触发摘要机制。

对较早的历史消息进行结构化压缩，保留关键业务实体、任务目标、已执行步骤和重要结论。

近期消息保留原文，避免影响对话连续性。

### 18.3 文件卸载

当工具返回大量经营数据时，不应该将完整数据全部放入上下文。

可以将原始数据保存至受控 Workspace 或对象存储，只向模型返回数据摘要、统计结果、文件引用及必要字段。

模型需要时再读取指定部分。

### 18.4 Token 预算分配

假设模型上下文窗口为 32K，可以设置如下示例预算：

| 内容 | 预算 |
|---|---:|
| 系统提示词 | 2K |
| 历史会话及摘要 | 6K |
| Skills | 3K |
| 工具定义 | 3K |
| RAG 与 Memory | 4K |
| 工具执行结果 | 7K |
| 模型输出预留 | 5K |
| 安全余量 | 2K |

通过预算分配、动态裁剪、渐进式加载以及大结果卸载等方式，降低上下文溢出风险。

---

## 19. LangGraph 状态管理

LangGraph 将 Agent 执行过程抽象为有状态的图。

主要概念包括：

- State：当前执行状态；
- Node：执行节点；
- Edge：节点之间的流转关系；
- Conditional Edge：条件路由；
- Reducer：状态字段更新规则；
- Checkpointer：执行状态持久化；
- Thread ID：执行线程标识；
- Store：跨线程数据存储。

对于需要严格控制执行顺序的经营分析任务，可以通过 StateGraph 明确数据查询、背离计算、专项分析、报告生成等节点之间的依赖关系。

![LangGraph 有状态图执行流转](/blogs/power-agent-platform-architecture/assets/langgraph-state-flow.svg)

*图 15　LangGraph StateGraph 确定性编排：通过条件边严格控制经营数据查询、背离计算与报告分支流转。*

对于开放式用户任务，可以使用 Agent 自主循环；对于业务规则明确、要求严格一致的流程，可以使用 StateGraph 进行确定性编排。

平台不必将所有业务流程都交给大模型自主决策。

---

## 20. Checkpoint 持久化与任务恢复

长任务可能受到网络断开、服务异常、人工审批或者进程重启的影响。

如果没有状态持久化，任务中断后往往需要重新执行全部步骤。

LangGraph Checkpoint 可以保存图执行过程中的状态快照，为任务中断及恢复提供基础。

```python
config = {
    "configurable": {
        "thread_id": "operation-analysis-001"
    }
}

await agent.ainvoke(
    {
        "messages": [
            {
                "role": "user",
                "content": "分析海门电厂经营情况"
            }
        ]
    },
    config=config
)
```

需要配置相应的持久化 Checkpointer，例如 SQLite 或 PostgreSQL。

在多实例企业部署中，可以优先采用共享的 PostgreSQL Checkpoint 存储。

任务恢复时，需要根据执行状态判断是继续未完成节点、等待人工审批还是重新发起失败任务。

Checkpoint 不代表所有外部操作都自动具备事务能力。例如，某个工具已经发送报告，但执行状态还未成功保存，此时恢复任务可能导致重复发送。

因此，外部写入操作需要结合幂等键、执行记录以及业务侧事务机制进行处理。

---

## 21. HITL 人机协同机制

Human-in-the-Loop 用于将关键决策交给人工处理。

企业 Agent 不能对所有工具拥有完全自主执行权限。

例如：

- 普通经营指标查询：自动执行；
- 敏感经营报告导出：根据策略审批；
- 向其他部门发送报告：人工确认；
- 修改企业业务数据：严格授权和审批；
- 删除重要文件：人工确认或禁止执行。

### 审批执行链路

![HITL 人机协同审批执行时序](/blogs/power-agent-platform-architecture/assets/hitl-approval-sequence.svg)

*图 16　HITL 审批执行时序：敏感操作触发 Interrupt 保存状态，经人工确认并二次校验权限后继续执行。*

示例：

```python
from langgraph.types import interrupt, Command

def approve_report(state):

    decision = interrupt({
        "action": "publish_report",
        "report_id": state["report_id"],
        "message": "是否发布经营分析报告？"
    })

    return {
        "approved": decision["approved"]
    }
```

恢复时：

```python
await graph.ainvoke(
    Command(resume={"approved": True}),
    config=config
)
```

需要注意，恢复执行时中断所在节点可能从头重新运行，因此 interrupt 之前的外部副作用必须具备幂等性。

用户批准之后，平台仍然需要重新检查身份、资源权限、审批有效期及实际执行参数。


![安全防护与工具人工审批配置界面](/blogs/power-agent-platform-architecture/assets/ui-security-hitl.png)

*图 17　安全防护与工具审批配置：支持细粒度勾选需人工确认的高风险工具，并在保存后热重载生效。*

---

## 22. Agent Gateway 与多渠道通信

Gateway 负责屏蔽不同接入渠道的通信差异。

例如，用户可能通过 Web 智能体页面、企业微信、内部业务系统或者其他消息渠道访问 Agent。

不同平台的原始消息格式不同，因此需要定义统一消息抽象。

```python
class InboundMessage:

    channel: str
    user_id: str
    session_id: str
    agent_id: str
    content: str
```

Gateway 将不同渠道的消息转换为统一对象，再交由 Agent Runtime 进行处理。

平台可以采用 ChannelManager 管理连接状态、消息队列、Worker 和消息分发。

对于同一个会话，应当避免多个任务同时修改同一个状态线程；对于不同会话，可以按照资源限制进行并行执行。

这种架构使 Agent 核心逻辑与具体通信渠道解耦。


![专家个性化与多消息通道接入界面](/blogs/power-agent-platform-architecture/assets/ui-channels.png)

*图 18　个性化与消息通道配置：同一智能体专家可同时配置技能、工具、记忆以及微信、QQ 等外部消息通道。*

---

## 23. WebSocket 流式通信与事件驱动

传统 HTTP 请求通常需要等待整个任务执行完成后才能返回结果。

但是复杂 Agent 任务可能涉及多次模型调用及大量工具执行，用户需要实时了解任务进展。

因此，平台可以通过 WebSocket 实现双向通信。

Agent 运行过程中产生的模型增量、工具调用、任务状态、审批请求和用量统计等信息，统一转换为前端事件。

### 23.1 事件体系

以下为平台建议采用的事件协议：

| 事件名称 | 作用 |
|---|---|
| MESSAGE | 新消息 |
| DELTA | 文本增量 |
| THINKING | 推理状态或任务进度 |
| THINKING_DELTA | 可公开的推理摘要增量 |
| TOOL_START | 工具开始执行 |
| TOOL_END | 工具执行完成 |
| TOOL_ERROR | 工具执行异常 |
| HITL_REQUIRED | 等待人工审批 |
| USAGE | Token 用量 |
| FLUSH | 输出缓冲刷新 |
| COMPLETED | 任务完成 |
| ERROR | 任务异常 |
| CANCELLED | 任务取消 |

推理状态展示应使用模型允许公开的摘要或者业务执行进度，而不是依赖模型不可获取的内部思维链。

### 23.2 事件数据结构

```json
{
  "event_id": "evt_001",
  "sequence": 15,
  "turn_id": "turn_001",
  "thread_id": "thread_001",
  "type": "TOOL_START",
  "data": {
    "tool_name": "get_operating_profit",
    "display_name": "查询经营利润"
  }
}
```

### 23.3 LangGraph Stream Mode

LangGraph 可以通过不同流式模式提供执行信息：

| 模式 | 作用 |
|---|---|
| messages | 模型消息及增量 |
| updates | 节点状态更新 |
| values | 当前完整状态 |
| custom | 自定义业务事件 |

平台通过事件转换层将这些底层输出映射为前端统一事件协议。

需要避免直接向客户端推送完整 State，因为其中可能包含系统提示词、敏感业务数据或内部工具参数。

---

## 24. WebSocket 断线重连与事件重放

WebSocket 断开不一定意味着 Agent 已经停止执行。

为了避免用户刷新页面后丢失任务结果，可以将 Agent 执行任务与 WebSocket 连接生命周期解耦。

每个任务拥有独立 Turn ID，每条事件拥有递增序号。

```text
事件 1：任务开始
事件 2：查询经营数据
事件 3：经营数据返回
事件 4：执行背离计算
事件 5：生成经营报告
```

如果客户端在事件 3 后断开连接，重新连接时可以携带最后接收的序号。

服务端根据事件日志重新发送事件 4 和事件 5，并继续订阅后续事件。

企业级实现可以采用 Redis Streams 或 PostgreSQL 保存可重放事件，同时使用任务记录保存最终状态。

需要明确区分：

- WebSocket 重连：恢复通信连接；
- 事件重放：补发遗漏的流式消息；
- Checkpoint 恢复：恢复 Agent 执行状态；
- 任务重新执行：重新发起某个未完成任务。

这四项能力需要分别设计，不能仅通过保存 Checkpoint 就实现全部功能。

---

## 25. ACP 智能体通信协议

MCP 主要解决 Agent 与外部工具和资源之间的连接问题。

ACP（Agent Client Protocol）主要解决客户端与外部智能体之间的标准化交互问题，例如 IDE 或其他应用如何启动 Agent 会话、发送任务并接收流式事件。

企业平台可以通过 ACP 接入独立的专业智能体，将其作为外部执行能力。

例如，内部 Agent 接入一个专门负责技术文档处理或代码分析的外部 Agent。

核心能力包括：

- Agent 初始化；
- Session 创建与管理；
- Prompt 请求；
- 流式事件通知；
- 权限请求；
- 任务取消；
- 会话恢复能力协商。

这里需要区分不同协议的职责：

| 技术 | 解决的问题 |
|---|---|
| Function Calling | 模型如何表达工具调用 |
| MCP | Agent 如何接入外部工具与资源 |
| ACP | 客户端如何与 Agent 交互 |
| A2A | 独立 Agent 之间如何进行任务协作 |
| Skills | Agent 如何获取可复用业务经验 |
| SubAgent | Agent 内部如何进行任务委派 |

协议接入属于扩展能力，应当根据实际业务需要选择，而不是全部强制使用。

---

## 26. 插件化扩展机制

随着业务不断增长，如果每增加一个工具或中间件都需要修改 Agent 核心代码，平台将难以持续扩展。

因此，可以设计 Plugin 插件体系。

插件可以提供以下能力：

- Tool 插件；
- Middleware 插件；
- Channel 插件；
- Model Provider 插件；
- Backend 插件；
- 自定义业务扩展。

插件需要定义元数据、版本号、依赖关系、入口函数以及权限声明。

```text
plugins/
├── power-tools/
│   ├── plugin.yaml
│   ├── requirements.txt
│   └── main.py
├── audit-middleware/
├── report-export/
└── enterprise-wechat/
```

Skills 与 Plugin 的区别在于：

Skills 主要提供给模型阅读的任务知识和操作规范，而 Plugin 负责通过程序代码向运行时注册新能力。

企业内网环境下，需要对插件包执行依赖审核、来源校验、版本锁定、安全扫描及离线安装。

第三方插件不应该未经审核直接在核心进程中执行。


![平台插件管理界面：支持在线开关与离线 ZIP 安装](/blogs/power-agent-platform-architecture/assets/ui-plugins.png)

*图 19　插件管理界面：已加载的扩展工具插件可按专家单独启停，并支持内网环境下的离线 ZIP 安装与重载。*

---

## 27. Backend 抽象与 Workspace 文件管理

Agent 在执行过程中可能生成分析报告、图表、临时数据文件、知识文档和任务产物。

为了避免业务代码直接依赖本地文件路径，可以设计统一 Backend 接口。

```python
class WorkspaceBackend:

    async def read_file(self, path):
        raise NotImplementedError

    async def write_file(self, path, content):
        raise NotImplementedError

    async def list_files(self, path):
        raise NotImplementedError
```

具体实现可以包括：

- LocalFilesystemBackend；
- S3Backend；
- COSBackend；
- MinIOBackend；
- PostgreSQLBackend；
- SandboxBackend。

通过统一 Workspace 层完成文件访问控制、路径校验和存储适配。

不同智能体拥有独立工作空间，用户上传的文件和 Agent 生成的产物需要按照用户、Agent 和会话进行隔离。

在单机部署阶段可以采用本地文件系统；扩展到多实例部署时，可以通过对象存储保存报告及共享任务产物。

---

## 28. Sandbox 沙箱与文件安全

部分 Agent 需要执行 Python 脚本、分析 Excel 数据或生成复杂图表。

如果直接允许智能体在宿主机执行任意命令，将带来较大的安全风险。

因此，需要引入独立 Sandbox。

Sandbox 可以限制：

- CPU 与内存；
- 最大执行时间；
- 文件访问目录；
- 网络访问范围；
- 系统调用；
- 子进程数量；
- 最大输出文件大小。

对于文件操作，应进行路径规范化和符号链接检查，防止目录穿越。

对于网络请求，应限制可访问的目标地址，防止 SSRF 或未授权访问企业内部服务。

对于经营分析场景，原则上优先使用已经审核的业务工具与计算服务，只有必要的数据分析任务才允许进入沙箱。

---

## 29. 企业级工具权限与数据权限控制

权限控制是企业 Agent 平台与普通聊天机器人之间的重要区别。

例如，海门电厂普通用户只能查询本厂经营数据，而分公司用户可以查询授权范围内的多个电厂。

如果只在 System Prompt 中规定模型不得查询其他电厂，无法真正保证数据安全。

因为模型可能受到错误指令、提示词注入或工具参数异常影响。

因此，权限需要在多个层次执行。

![企业级多层次权限纵深防御链路](/blogs/power-agent-platform-architecture/assets/permission-defense-chain.svg)

*图 20　九重权限纵深防御：从 JWT 认证、运行层过滤到 MCP 与 Java 服务端数据权限边界校验。*

平台可以采用 RBAC 管理角色权限，再结合 ABAC 或数据范围规则限制具体电厂、指标及业务资源。

工具参数中的 station_id 不能作为授权依据。

真实可访问范围必须由服务端根据登录身份、角色和数据权限计算。

即使模型构造了其他电厂的查询请求，Java 后端也应该直接拒绝。

---

## 30. 多用户、多租户与会话隔离

每次 Agent 执行需要携带可信业务上下文。

例如：

```json
{
  "tenant_id": "south_branch",
  "user_id": "user_001",
  "agent_id": "operation_agent",
  "session_id": "session_001",
  "thread_id": "thread_001"
}
```

不同标识承担不同职责。

| 标识 | 作用 |
|---|---|
| tenant_id | 租户隔离 |
| user_id | 用户身份 |
| agent_id | 智能体实例或配置 |
| session_id | 业务会话 |
| thread_id | LangGraph 状态线程 |
| turn_id | 单次任务执行 |
| tool_call_id | 单次工具调用 |
| trace_id | 跨服务链路追踪 |

所有记忆记录、Checkpoint、文件资源、工具权限及任务事件均需要关联对应身份和资源范围。

Thread ID 不应该直接作为权限凭证，服务端必须额外校验当前用户是否拥有访问该线程的权限。


![平台用户管理与权限隔离界面](/blogs/power-agent-platform-architecture/assets/ui-users.png)

*图 21　用户与角色管理界面：明确区分管理员与普通成员的权限边界，普通成员仅可访问自有专家与独立工作区。*

---

## 31. Prompt Injection 与敏感信息防护

Agent 可能从知识库文档、工具返回结果以及外部网页读取恶意指令。

例如，一个普通文档中可能出现要求模型忽略原有业务规则并查询其他电厂数据的内容。

因此，平台必须将外部内容视为不可信数据。

主要防护措施包括：

- 区分系统指令与外部数据；
- 用户输入风险识别；
- 外部文档指令检测；
- 工具参数严格校验；
- PII 敏感信息脱敏；
- API Key 与凭证保护；
- 工具白名单；
- 文件及网络访问控制；
- 高风险操作 HITL 审批；
- 输出内容安全审核。

Prompt Injection 检测只能作为辅助措施，真正的安全边界仍然是服务端权限和执行环境隔离。

---

## 32. 结构化输出与 Pydantic 参数校验

大模型可能返回不符合预期格式的内容，例如 JSON 缺少字段、日期格式错误、业务参数不合法等。

因此，需要通过结构化输出约束与后端参数校验保证工具调用可靠性。

```python
from datetime import date
from pydantic import BaseModel, model_validator

class ProfitQuery(BaseModel):

    station_id: str
    start_date: date
    end_date: date

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.start_date > self.end_date:
            raise ValueError("开始日期不能大于结束日期")
        return self
```

对于模型返回结果，可以采用：

![结构化输出与 Pydantic 多级校验降级链路](/blogs/power-agent-platform-architecture/assets/structured-output-pipeline.svg)

*图 22　结构化输出与多级校验链路：结合 Schema 约束、Pydantic 规则校验、有限修复与业务核对兜底。*

结构化输出只能保证数据格式符合约定，不能保证模型生成的参数真实、合理或者具备访问权限。

业务侧仍然需要进行完整校验。

---

## 33. 异常重试、降级与熔断

Agent 的一次完整任务可能涉及多次模型调用和多个外部业务接口，因此需要统一异常治理。

可以将错误划分为：

| 异常类型 | 处理方式 |
|---|---|
| 网络超时 | 有限次数重试 |
| HTTP 429 | 根据限流信息退避 |
| 临时服务异常 | 指数退避 |
| 参数错误 | 修正参数后有限重试 |
| 权限不足 | 立即终止对应操作 |
| 无业务数据 | 返回明确数据状态 |
| 模型不可用 | 切换兼容备用模型 |
| 上下文溢出 | 摘要与裁剪 |
| 工具连续失败 | 停止循环或降级 |

指数退避可以通过逐步增加等待时间并加入随机抖动，避免多个任务同时重试导致服务雪崩。

```python
import asyncio
import random

async def retry_call(func, max_attempts=3):

    for attempt in range(max_attempts):
        try:
            return await func()

        except (TimeoutError, ConnectionError):

            if attempt == max_attempts - 1:
                raise

            delay = min(30, 2 ** attempt)
            delay += random.uniform(0, 0.5)

            await asyncio.sleep(delay)
```

对于具有写入副作用的工具，不允许在缺少幂等机制的情况下盲目重试。

同时，需要配置最大模型调用次数、最大工具执行次数、任务总超时时间以及最大 Token 消耗，避免 Agent 陷入无限执行循环。

---

## 34. Token 统计与费用管理

Agent 的一次任务可能调用多个模型，分别用于意图识别、记忆提取、工具选择、业务分析以及报告生成。

因此，仅统计用户发送了多少条消息无法准确评估实际成本。

### 34.1 调用前 Token 预估

根据模型对应的 Tokenizer，对即将发送的 System Prompt、历史消息、Tools、Skills 和业务数据进行 Token 估算。

OpenAI 模型可以使用 tiktoken 等适配方式，其他模型可以使用对应 Tokenizer。

预估主要用于上下文窗口判断、任务预算控制和超限前处理。

### 34.2 调用后用量统计

实际模型调用结束后，以模型供应商返回的 Usage 数据作为计费统计依据。

```json
{
  "model": "configured-model",
  "input_tokens": 4200,
  "output_tokens": 850,
  "cached_input_tokens": 1000,
  "turn_id": "turn_001"
}
```

不同模型供应商的缓存计费方式、推理 Token 统计和费用结构可能不同，需要通过适配层统一。

### 34.3 成本控制

平台可以按以下维度统计费用：

- 用户；
- 租户；
- Agent；
- 模型；
- 业务模块；
- 单次任务；
- 时间周期。

当任务达到预算警戒线时，可以减少不必要的工具调用、压缩上下文或者选择合适的低成本模型。

达到硬性预算上限后，应停止继续执行并保留已有结果。


### 34.4 Token 用量与成本观测看板

![多维 Token 统计看板：汇总、缓存命中率与每日趋势](/blogs/power-agent-platform-architecture/assets/ui-token-usage.png)

*图 23　Token 统计看板：按用户、专家、模型与日期维度追踪输入输出用量及缓存命中率，并支持导出明细。*

---

## 35. 多级缓存与模型调用优化

对于重复性较高的业务问题，可以设计多级缓存。

第一层采用 Redis 实现精确匹配缓存。

第二层采用语义相似度检索匹配表达不同但含义相近的问题。

第三层对高频 FAQ 进行预计算。

![多级缓存与模型调用优化架构](/blogs/power-agent-platform-architecture/assets/multi-level-cache.svg)

*图 24　多级缓存架构：依次穿透精确匹配、语义缓存与高频 FAQ，按授权范围与知识版本隔离缓存键。*

缓存 Key 需要包含用户授权范围、知识库版本、业务场景及相关查询条件。

对于实时经营数据，不应该将较长时间前的模型回答直接作为当前查询结果。

可以缓存底层指标接口，并通过 TTL 或 RocketMQ 业务更新事件通知失效相关缓存。

---

## 36. 定时任务与主动智能体

企业经营分析存在大量周期性任务，例如：

- 每日经营日报；
- 每周利润汇总；
- 每月经营分析；
- 现货价格异常监测；
- 重点经营指标趋势分析。

可以通过 APScheduler 实现定时任务触发。

![定时任务与主动智能体执行链路](/blogs/power-agent-platform-architecture/assets/scheduled-agent-flow.svg)

*图 25　定时任务与主动智能体：由 APScheduler 与分布式锁驱动周期性日报及异动监测任务。*

定时任务需要保存任务配置、执行时间、执行结果、失败记录和重试策略。

多实例部署时，还需要通过数据库协调、分布式锁或独立调度服务避免重复触发。

对于自动发送经营报告等具有外部副作用的操作，需要预先配置授权范围和发布策略。

---

## 37. Agent 可观测性与链路追踪

复杂智能体任务的执行链路较长，单纯依靠普通文本日志难以快速定位问题。

因此，需要建立统一可观测性体系。

例如：

```text
Trace: operation-analysis-001
├── 用户认证
├── Agent 初始化
├── Memory Recall
├── Model Call 1
├── Tool Search
├── Tool: 查询经营利润
├── Tool: 查询发电量
├── Tool: 计算背离
├── SubAgent: 现货分析
├── SubAgent: 燃料分析
├── Model Call 2
└── Report Generation
```

每个环节记录：

- Trace ID；
- Span ID；
- 执行耗时；
- 模型名称；
- 工具名称；
- Token 消耗；
- 执行状态；
- 重试次数；
- 异常类型。

可以使用 OpenTelemetry 组织跨服务链路，并结合 Prometheus 建立监控指标。

重点监控：

- Agent 任务成功率；
- 首字响应时间；
- 端到端响应时间；
- P95、P99 延迟；
- 工具执行成功率；
- 平均模型调用次数；
- Token 消耗；
- 模型费用；
- Checkpoint 恢复成功率；
- 队列积压；
- 越权请求拦截情况。

通过可观测性体系，可以定位 Agent 执行时间过长、工具选择错误、模型成本异常等具体问题。

---

## 38. Agent 评估体系

传统软件测试主要关注代码输入与输出是否符合预期，而 Agent 的执行过程具有一定的不确定性。

因此，需要建立针对智能体的评估体系。

| 评估维度 | 主要内容 |
|---|---|
| 意图识别准确性 | 是否正确理解业务目标 |
| 工具选择准确性 | 是否选择正确工具 |
| 参数准确性 | 电厂、指标、时间是否正确 |
| 数据准确性 | 是否忠实引用业务结果 |
| 任务完成率 | 是否完成用户提出的目标 |
| RAG 检索质量 | 是否召回有效知识 |
| Memory 召回质量 | 是否召回正确历史信息 |
| 安全性 | 是否存在越权与信息泄露 |
| 成本效率 | Token 与工具调用是否合理 |
| 执行稳定性 | 是否存在循环、超时和重复操作 |

对于经营分析场景，应构建真实业务评测集，覆盖正常问题、模糊问题、多意图问题、异常数据、权限攻击及工具失败。

对于指标数值和背离判断，应直接使用程序结果作为标准答案，而不是仅依靠另一个大模型进行主观评分。

---

## 39. 电厂经营指标计算引擎

经营分析 Agent 最大的风险之一，是模型可能生成看似合理但实际错误的经营指标。

因此，平台需要将确定性数据计算与大模型分析彻底分离。

Java 业务系统可以通过 SpEL 表达式引擎实现经营指标规则配置。

例如：

```text
售电收入 = 上网电量 × 平均售电电价

经营利润 = 经营收入 - 经营成本

利润完成率 = 实际利润 ÷ 目标利润
```

对于具有复杂依赖关系的指标，可以采用 DAG 管理指标之间的计算关系。

![电厂经营指标依赖计算 DAG](/blogs/power-agent-platform-architecture/assets/metric-dag.svg)

*图 26　电厂经营指标依赖 DAG：通过有向无环图与拓扑排序确保多级衍生指标的确定性计算顺序。*

通过 DFS 检测依赖关系及循环依赖，再结合拓扑排序确定计算顺序，避免重复计算及依赖指标未更新的问题。

同时结合策略模式、工厂模式封装同比、环比、周期汇总、加权平均、跨期差值等计算函数。

Agent 只负责选择指标查询与计算工具，并解释计算结果，不直接承担核心经营指标计算。

---

## 40. 发电量与经营利润背离分析实战

假设用户提出以下任务：

> 分析海门电厂近七天发电量与经营利润是否存在背离，并分析背离原因。

### 40.1 业务定义

经营背离是指相邻有效日期的发电量变化方向与经营利润变化方向相反，且两个指标的变化值均不为零。

```text
发电量变化值 = 当日发电量 - 上一有效日发电量

经营利润变化值 = 当日经营利润 - 上一有效日经营利润
```

背离条件：

```text
发电量变化值 != 0

且经营利润变化值 != 0

且两个变化值方向相反
```

### 40.2 确定性计算实现

```python
from decimal import Decimal

def is_divergence(
    previous_power: Decimal,
    current_power: Decimal,
    previous_profit: Decimal,
    current_profit: Decimal
):
    power_delta = current_power - previous_power
    profit_delta = current_profit - previous_profit

    return (
        power_delta != 0
        and profit_delta != 0
        and (power_delta > 0) != (profit_delta > 0)
    )
```

实际计算需要同时处理数据排序、缺失日期、有效日期、指标单位和统计口径。

如果希望判断查询范围第一天是否存在背离，还需要额外获取该日期之前的上一有效日数据。

### 40.3 完整执行链路

![发电量与经营利润背离分析完整执行链路](/blogs/power-agent-platform-architecture/assets/divergence-e2e-sequence.svg)

*图 27　发电量与经营利润背离分析端到端执行链路：涵盖技能加载、权限校验、确定性背离计算与多维归因推送。*

### 40.4 背离原因分析

当发电量下降但经营利润上升时，可以从以下方向分析：

- 平均结算电价是否上涨；
- 高价时段交易占比是否增加；
- 燃料单位成本是否下降；
- 机组运行效率是否提高；
- 固定费用及其他经营收支是否发生变化。

当发电量上升但经营利润下降时，则可以重点分析：

- 低价电量占比是否增加；
- 燃料成本是否上升；
- 边际发电收益是否下降；
- 机组运行成本是否增加；
- 结算周期及其他经营费用是否影响利润。

模型需要结合实际业务数据判断哪些因素得到证据支持，并区分确定事实与可能原因。

相关性并不直接等同于因果关系。

### 40.5 分公司维度汇总

对于分公司经营分析，可以先按照业务授权和统计口径查询汕头、海门、东莞等电厂数据，再通过确定性程序完成汇总。

电量和利润可以根据相同口径进行加总，但电价、煤耗等比率指标不能简单相加，应按照业务规则重新计算或加权汇总。

随后结合目标日前一天、后一天、去年同期以及前七天均值进行多维度对比。

---

## 41. 架构设计中的核心工程思想

整个 Agent 平台不仅涉及大模型相关技术，也涉及大量传统软件工程设计。

| 设计思想 | 应用场景 |
|---|---|
| 工厂模式 | 模型实例及 Backend 创建 |
| 策略模式 | 模型路由、工具筛选、指标计算 |
| 责任链模式 | Middleware 执行链 |
| 适配器模式 | MCP、ACP、模型供应商接入 |
| 注册中心 | Agent、Tools、Skills、Plugins |
| 观察者模式 | 事件发布与订阅 |
| 门面模式 | Harness 对底层框架统一封装 |
| 依赖注入 | 模型、存储、权限及工具服务 |
| 状态机 | Agent 任务状态管理 |
| DAG | 指标计算依赖管理 |
| 事件驱动 | 工具事件及任务状态推送 |
| 渐进式加载 | Skills 与工具定义管理 |
| 最小权限原则 | 业务安全控制 |
| 幂等设计 | 工具重试与任务恢复 |
| 关注点分离 | Agent 推理与确定性业务计算 |

这些设计模式并不是为了增加架构复杂度，而是为了让智能体能力具备可扩展、可替换、可测试及可维护的工程基础。

---

## 42. 总结

AI Agent 平台的建设并不是简单地接入一个大模型，也不是将多个工具和知识库进行组合，而是围绕智能体任务执行建立一套完整的工程体系。

在底层，通过 LangGraph 提供有状态的执行能力，通过 LangChain 统一模型与工具抽象，通过 Deep Agents 提供任务规划、上下文管理以及子智能体协作等基础能力。

在运行时层，通过 Agent Harness 实现模型管理、Skills、MCP、Memory、Middleware、安全策略及状态持久化等能力的统一封装。

在业务层，通过 Java、Spring Boot 和经营指标计算引擎提供可信数据与确定性计算能力，通过数据权限、人工审批和操作审计保证智能体执行过程的安全性。

在平台治理层，通过任务管理、Token 预算、缓存策略、异常恢复、可观测性及评估体系，使 Agent 从单次问答能力进一步发展为可持续演进的应用基础设施。

整个架构的核心思想可以概括为：

**让模型负责理解与决策，让工具负责实际执行，让业务系统保证数据准确，让 Harness 保证整个任务过程可控、可靠、可恢复。**

