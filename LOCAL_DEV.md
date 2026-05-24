# 本地运行指南

## 环境要求

- Node.js 18+，推荐 20+
- pnpm 9+

## 安装依赖

```bash
pnpm install
```

## 配置环境变量

复制 `.env.example` 为 `.env`：

```bash
cp .env.example .env
```

然后在 `.env` 中填写 OpenAI、DeepSeek 或其他 OpenAI-compatible API 配置。

DeepSeek 示例：

```bash
LLM_PROVIDER=deepseek
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

OpenAI 示例：

```bash
LLM_PROVIDER=openai
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o-mini
```

通用兼容接口示例：

```bash
LLM_API_KEY=sk-...
LLM_BASE_URL=https://your-provider.example/v1
LLM_MODEL=your-model
LLM_SMALL_MODEL=your-small-model
LLM_REASONING_MODEL=your-reasoning-model
```

本地模式说明：

- AI 问答、策略建议、故事生成、故事摘要会通过标准 `/chat/completions` API 调用。
- 规则知识库会写入本地 `data/knowledge-store.json`。
- 标准 Chat Completions API 不自带网页搜索、S3 存储、PDF/Word 解析能力。
- 上传规则书时，本地模式优先支持 `.txt` / `.md`；PDF/Word 仅做尽力文本提取。

## 开发模式

```bash
pnpm dev
```

服务将启动在 http://localhost:3000

## 生产构建

```bash
pnpm build
pnpm start
```

生产模式启动在 http://localhost:3000

## 技术栈

- Next.js 16 + React 19 + TypeScript 5
- Tailwind CSS 4 + shadcn/ui
- OpenAI-compatible Chat Completions API
- 本地轻量知识库
