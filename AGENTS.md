# AGENTS.md - AI 桌游副官

## 项目概览

AI 桌游副官 — 基于 Next.js 的桌游辅助 Web 应用，提供规则智能问答（RAG）、游戏状态记录、AI 策略建议三大核心功能。用户输入桌游名称后，系统自动从网上搜索规则并导入知识库，并根据不同桌游加载专属游戏状态模板。

### 版本技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19
- **Language**: TypeScript 5
- **UI 组件**: shadcn/ui (基于 Radix UI)
- **Styling**: Tailwind CSS 4
- **AI**: coze-coding-dev-sdk (LLMClient + KnowledgeClient + SearchClient + FetchUrlClient)
- **Storage**: coze-coding-dev-sdk (S3Storage)

## 目录结构

```
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── chat/route.ts        # RAG 规则问答（SSE 流式）
│   │   │   ├── strategy/route.ts    # AI 策略建议（SSE 流式），格式化游戏专属状态
│   │   │   ├── fetch-rules/route.ts # 自动搜索并导入规则（Web Search + Fetch URL + Knowledge）
│   │   │   ├── upload/route.ts      # PDF/文件上传 → S3 + FetchUrl解析 + LLM提取状态结构 → 动态GameConfig + 知识库导入
│   │   │   ├── knowledge/route.ts   # 知识库语义搜索
│   │   │   ├── story/route.ts       # 沉浸式故事生成（SSE 流式），基于 StorySave 存档的世界观一致续写
│   │   │   └── story/summary/route.ts # 故事记忆压缩，生成 StorySummary 摘要
│   │   ├── globals.css             # 全局样式 + 主题变量
│   │   ├── layout.tsx              # 根布局
│   │   ├── page.tsx                # 主页面（三栏/双栏/Tab 响应式）
│   │   └── story/page.tsx          # "故事还在继续"沉浸式故事阅读页面（全屏展示，支持回主页面）
│   ├── components/
│   │   ├── ui/                     # shadcn/ui 组件库
│   │   ├── chat-panel.tsx          # 规则问答聊天面板
│   │   ├── game-selector.tsx       # 桌游名称输入 + 自动规则搜索 + 状态模板信息展示
│   │   ├── game-state-panel.tsx    # 动态游戏状态面板（按 GameConfig 渲染字段），集成故事模式开关
│   │   ├── strategy-panel.tsx      # AI 策略建议面板
│   │   └── story-panel.tsx         # 故事展示面板（导入故事 + 进展片段，滚动浏览）
│   ├── hooks/
│   │   └── use-mobile.ts           # 移动端检测 Hook
│   └── lib/
│       ├── types.ts                # 核心类型 + GameConfig 注册表 + 10款桌游配置 + 状态构建器 + StorySave 类型
│       ├── game-rules.ts           # 结构化规则库 (GAME_RULES_MAP)，10款桌游的规则JSON
│       ├── story-save.ts           # 故事存档管理工具（load/save/autoSave/summary/compress）
│       └── utils.ts                # 通用工具函数 (cn)
```

## 核心数据流

1. **规则自动搜索**: 用户输入桌游名称 → `/api/fetch-rules` → 结构化规则导入知识库 + SearchClient 网上搜索 → FetchUrlClient 抓取网页内容 → KnowledgeClient.addDocuments() 导入**桌游专属 dataset**（`game_rules_<name>`）
2. **规则书上传解析**: 用户上传规则书文件 → `/api/upload` → S3Storage 存储 → FetchUrlClient 解析文本 → LLM 分析提取游戏状态结构（玩家字段/全局字段/阶段/胜利条件）→ 返回**动态 GameConfig** → 同时导入知识库
3. **游戏状态模板切换**: 选择桌游 → `findGameConfig(name)` 匹配配置（或接收动态配置）→ `buildDefaultGameState(config)` 生成专属状态 → GameStatePanel 动态渲染
3. **规则问答（State-aware RAG）**: 用户提问 → `/api/chat`（携带 gameName + gameState）→ **Query Rewrite**（口语→标准规则查询）→ **Hybrid Search**（改写查询+原始查询双路检索）→ 注入当前游戏状态到 Prompt → LLM 严格基于规则生成回复（引用规则、禁止编造）→ SSE 流式返回
4. **策略建议（State-aware RAG）**: 游戏专属状态 + 问题 + gameName → `/api/strategy` → KnowledgeClient.search() **按桌游 dataset 过滤** + 结构化规则库 + 游戏状态注入 → LLMClient.stream() → SSE 流式返回
5. **游戏状态**: 客户端 React useState 管理，按 GameConfig 的 FieldDef 动态渲染，支持 number/boolean/select 三种字段类型，按 group 分组展示
6. **故事模式（Persistent Memory）**: 游戏状态面板中的 Switch 开关控制 `gameState.story.enabled`。每个桌游拥有**独立 StorySave 存档**（localStorage key: `boardgame-story-save-<gameId>`），包含：世界状态、角色关系、历史剧情、重要事件、玩家选择、故事摘要。开启时：游戏开始时自动生成导入故事（intro，~300字）；玩家每次修改状态（600ms 防抖）自动生成进展故事（progress，~50字），并自动保存到存档。`/story` 页面支持断点续写、手动生成摘要、玩家选择分支、存档导入导出。当 `storyHistory` 超过 20 条时，自动调用 `/api/story/summary` 压缩为 StorySummary，保证上下文长度可控。故事生成基于完整的 StorySave 存档，确保世界观一致、人物关系连贯、已死亡角色不再次出现。

## GameConfig 注册表（types.ts）

支持 10 款桌游的专属状态模板：

| 配置 ID | 桌游 | 玩家数 | 玩家字段数 | 全局字段数 | 特色 |
|---------|------|--------|-----------|-----------|------|
| catan | 卡坦岛 | 3-4 | 15 | 3 | 5种资源+建筑+发展卡+特殊成就 |
| splendor | 璀璨宝石 | 2-4 | 15 | 9 | 5种宝石+永久折扣+贵族板块+银行状态 |
| agricola | 农场主 | 1-5 | 21 | 1 | 4种建材+食物作物+3种家畜+农场+职业卡 |
| sanguosha | 三国杀 | 2-10 | 13 | 3 | 体力+身份+装备区+判定区+技能 |
| monopoly | 大富翁 | 2-6 | 11 | 1 | 现金+总资产+地产+房屋酒店+监狱 |
| werewolf | 狼人杀 | 6-18 | 11 | 5 | 身份+存活+夜间状态+女巫药水 |
| seven-wonders | 七大奇迹 | 3-7 | 22 | 2 | 7种资源+金币+军事+建筑+3种科技符号 |
| ticket-to-ride | 车票之旅 | 2-5 | 19 | 2 | 9色车票卡+路线+目的地票+得分 |
| pandemic | 瘟疫危机 | 2-4 | 5 | 14 | 角色+位置+4色疾病治愈/根除+爆发计数 |
| avalon | 阿瓦隆 | 5-10 | 5 | 6 | 身份+阵营+任务进度+投票+湖中仙女 |
| generic | 通用桌游 | 2-8 | 6 | 0 | 基础血量/得分/资源 |

## RAG 系统架构

### 规则来源优先级（从高到低）
1. **本地规则库(RAG)** — 已导入知识库的官方规则、说明书
2. **结构化规则库** — 预置的结构化规则数据（game-rules.ts）
3. **联网搜索** — FAQ、Wiki、社区讨论（仅在前两级无结果/不完整时使用）

### 完整检索流程（chat/strategy API 共用）

```
用户问题 → Query Rewrite(口语→标准规则查询) → Hybrid Search(改写+原始双路检索)
  → 判断本地规则是否充分(hitCount ≥ 2)?
    → 是: 仅使用本地规则 + 结构化规则
    → 否: 自动联网搜索(SearchClient)补充 FAQ/Wiki/社区讨论
  → 合并所有来源 + 游戏状态注入 → LLM 生成回答(标注来源类型)
```

### Query Rewrite + 语义查询扩展（LLM Multi-Variant）
- 用户口语化问题 → LLM (mini模型) 改写为**多个语义变体查询**
- 不仅生成标准规则术语改写，还生成语义等价表述和相关规则扩展
- 示例："我现在还能砍他吗？" → 生成 3 个变体查询：
  1. "出牌阶段是否还能使用杀,每回合使用杀次数限制"
  2. "当前回合已使用杀,是否还能再次使用杀"
  3. "攻击次数限制,杀的使用条件"
- 改写时注入当前游戏状态，补充隐含条件

### Hybrid Search（多路变体混合检索）
- **多路变体并行检索**: 用 LLM 生成的多个语义变体查询**并行**搜索知识库
- **Embedding Vector Search**: 每个变体独立做向量检索
- **去重合并**: 合并多路结果，去重后按相关性分数排序，取 top-8
- 每个结果标注来源查询变体，保留相关性分数

### Web Search Fallback（联网搜索回退）
- **触发条件**: 本地 RAG 命中数 < 2（规则不完整/存在歧义/未命中）
- **搜索策略**: 使用 SearchClient 联网搜索 FAQ/Wiki/社区讨论
- **来源分类**: 根据URL和标题自动分类为 `官方规则`/`FAQ`/`Wiki百科`/`社区讨论`/`策略攻略`
- **补充导入**: 搜索结果作为 Prompt 上下文使用，标记为[来源优先级2]

### LLM 增强模糊搜索（fetch-rules 名称识别）
- **桌游名称识别**: 用户输入任意名称（如 "Catan"）→ LLM 识别标准化中文名称（"卡坦岛"）
- **别名扩展**: LLM 生成中英文别名列表（如 `["Catan", "卡坦岛", "卡坦"]`）
- **多别名搜索**: 用每个别名分别搜索，扩大召回范围
- **LLM 相关性评分**: 对每个搜索结果，LLM 打分(1-10)，自动筛选高分来源
- **测试验证**: 输入 "Catan" → 识别为 "卡坦岛" → 搜索到 5 个来源，LLM 评分 7-8 分

### State-aware Retrieval（状态感知检索）
- Prompt 中注入当前完整游戏状态：阶段、玩家资源/血量/装备等
- LLM 结合状态判断可行性（如已用过杀则不能再出杀）

### 结构化规则库（game-rules.ts）
- 每款桌游预置结构化规则 JSON（`GAME_RULES_MAP`）
- 规则类型：`card_rule`(卡牌规则)、`action_rule`(行动规则)、`phase_rule`(阶段规则)、`resource_rule`(资源规则)、`special_rule`(特殊规则)、`victory_rule`(胜利规则)
- 随 fetch-rules 一起导入知识库，确保基础规则始终可用

### 来源标注与争议处理
- **来源标注**: 每条规则引用必须标注来源类型：[官方规则]/[结构化规则]/[FAQ]/[Wiki]/[社区解释]
- **争议规则**: 若存在多种解释 → 明确指出"此规则存在争议" → 列出所有不同解释及来源 → 标注官方解释 vs 社区共识
- **禁止编造**: 规则未明确且联网搜索也无结果 → 必须说"规则中未明确说明"
- **信息不足**: 明确告知用户已搜索了哪些来源但仍无结果
- **多查询来源**: 每条规则片段标注其来源查询变体，可追溯检索路径

### 完整检索流程（chat/strategy API 共用）

```
用户问题 → LLM 语义查询扩展(生成3-5个变体查询)
  → 多路变体并行检索知识库(Vector Search)
  → 去重合并 + 按相关性排序
  → 判断本地规则是否充分(hitCount ≥ 2)?
    → 是: 仅使用本地规则 + 结构化规则
    → 否: 自动联网搜索(SearchClient)补充 FAQ/Wiki/社区讨论
  → 合并所有来源 + 游戏状态注入 → LLM 生成回答(标注来源类型)
```

### fetch-rules 完整流程

```
用户输入桌游名称 → LLM 名称识别(标准化名称+别名扩展)
  → 多别名并行搜索网页
  → LLM 相关性评分(筛选高分来源)
  → 抓取网页内容 + 导入知识库(game_rules_<name> dataset)
  → 返回标准化名称+别名+来源列表
```

### 规则书上传解析流程

```
用户上传规则书文件(PDF/TXT/MD) → S3Storage 存储文件
  → FetchUrlClient 解析获取文本内容（或 txt/md 直接读取）
  → LLM 分析规则书内容，提取结构化信息：
    - 游戏名称、描述、目标、胜利条件
    - 玩家数量范围
    - 游戏阶段列表
    - 玩家可追踪字段（字段类型/默认值/取值范围）
    - 全局状态字段
  → 返回动态 GameConfig（包含 playerTemplate + globalFields）
  → 同时将规则内容导入知识库(game_rules_<name> dataset)
  → 前端用动态配置渲染 GameStatePanel
```

### 模糊搜索测试验证
- 输入 `"Catan"` → LLM 识别 → `"卡坦岛"` → 别名 `["Catan", "卡坦岛", "卡坦"]`
- 搜索到 5 个来源，LLM 评分 7-8 分 → 自动筛选高分来源
- 输入 `"我现在还能砍他吗？"` → LLM 扩展为 3 个变体查询 → 多路检索 → 准确回答杀的使用限制
- 回答结合游戏状态（出牌阶段、skill=1）判断可行性

### 技术说明
- **多路并行检索**: `Promise.all()` 并行执行多个查询变体的知识库搜索，不增加延迟
- **去重策略**: 基于内容前100字符的去重，保留最高相关性分数的结果
- **LLM 评分**: 使用轻量级模型 `doubao-seed-2-0-mini-260215` 做名称识别和评分，不影响主响应速度
- **别名生成**: 自动生成中英文别名、缩写、同义词，覆盖不同用户的输入习惯
- **回退机制**: LLM 扩展失败时自动回退到原始查询，确保功能可用性
- **SSE 流式**: 所有 LLM 调用均为流式或非流式，确保前端响应体验

### API 架构

| API | 文件 | LLM 调用 | 搜索增强 |
|-----|------|----------|----------|
| `/api/fetch-rules` | `src/app/api/fetch-rules/route.ts` | 名称识别 + 别名扩展 + 相关性评分 | 多别名并行搜索 |
| `/api/chat` | `src/app/api/chat/route.ts` | 语义查询扩展(多变体) | 多路并行检索 + 联网回退 |
| `/api/strategy` | `src/app/api/strategy/route.ts` | 语义查询扩展(多变体) | 多路并行检索 + 联网回退 |
| `/api/story` | `src/app/api/story/route.ts` | 故事生成（基于规则背景+状态） | KnowledgeClient 检索世界观/历史背景 |

## 构建与测试命令

- 开发：`pnpm dev`
- 构建：`pnpm build`
- 类型检查：`pnpm ts-check`
- Lint：`pnpm lint`
- 启动生产：`pnpm start`

## 编码规范

- 仅使用 pnpm 管理依赖
- 遵循 TypeScript strict 模式，禁止隐式 any
- 颜色使用 globals.css 中的主题变量（bg-background, text-foreground 等），禁止硬编码
- 圆角使用 rounded-md/lg/xl 等，禁止像素值
- coze-coding-dev-sdk 仅在服务端（API Routes）使用，禁止客户端导入
- SSE 流式输出为默认模式，前后端分离实现
- 使用 HeaderUtils.extractForwardHeaders 转发请求头
- 游戏状态字段通过 GameConfig 注册表管理，新增桌游只需在 types.ts 添加配置
- 知识库按桌游名称使用独立 dataset：`game_rules_<name>`（如 `game_rules_卡坦岛`），确保不同桌游规则互不干扰
- chat/strategy API 在知识检索时传入 gameName 对应的 dataset，实现精准 RAG
- 若知识库中无规则，chat/strategy API 会自动调用 fetch-rules 搜索并导入

## API 接口清单

| 接口 | 方法 | 功能 |
|------|------|------|
| `/api/fetch-rules` | POST | 自动搜索桌游规则（LLM名称识别+别名扩展 → 多别名搜索 → LLM相关性评分 → Fetch → Knowledge），按桌游名称存入独立 dataset |
| `/api/chat` | POST | RAG 规则问答（SSE 流式），Query Rewrite+语义扩展 → 多路变体检索 → State-aware → Web Fallback → 来源标注 |
| `/api/strategy` | POST | AI 策略建议（SSE 流式），接收 GameState+gameName，同上回退链+争议处理 |
| `/api/upload` | POST | 规则书文件上传 → S3存储 → FetchUrl解析 → LLM提取游戏状态结构 → 返回动态GameConfig + 知识库导入 |
| `/api/knowledge` | POST | 知识库语义搜索 |
| `/api/story` | POST | 沉浸式故事生成（SSE 流式），基于 StorySave 存档的世界观一致续写，支持 intro/progress/choice 模式 |
| `/api/story/summary` | POST | 故事记忆压缩，将 storyHistory 压缩为 StorySummary 摘要（5-10 条），用于长期记忆 |
