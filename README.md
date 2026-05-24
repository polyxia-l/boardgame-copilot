# AI 桌游副官

基于 Next.js 16 + React 19 的桌游辅助应用，支持规则问答、游戏状态追踪、策略建议、规则书上传解析和故事模式。

## 本地运行

```bash
pnpm install
cp .env.example .env
pnpm dev
```

浏览器打开 http://localhost:3000

## AI Provider

服务端 AI 调用使用 OpenAI-compatible Chat Completions API，不再依赖 Coze SDK。

可在 `.env` 中配置 OpenAI、DeepSeek 或其他兼容服务：

```bash
LLM_API_KEY=sk-...
LLM_BASE_URL=https://api.openai.com/v1
LLM_MODEL=gpt-4o-mini
LLM_SMALL_MODEL=gpt-4o-mini
LLM_REASONING_MODEL=gpt-4o-mini
```

DeepSeek 示例：

```bash
LLM_PROVIDER=deepseek
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
```

## 本地知识库

规则导入和上传解析结果会写入：

```text
data/knowledge-store.json
```

标准 Chat Completions API 不包含网页搜索、S3 存储、PDF/Word 解析能力；本地模式优先使用内置结构化规则、上传的 txt/md 文本和 LLM 回答。

## 常用命令

```bash
pnpm dev
pnpm build
pnpm start
pnpm run ts-check
```
