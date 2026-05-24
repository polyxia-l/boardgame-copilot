import { NextRequest } from "next/server";
import { getLLMModel, sanitizeLLMError, streamChatCompletion } from "@/lib/llm";
import { searchKnowledge as searchLocalKnowledge } from "@/lib/local-knowledge";
import { GAME_RULES_MAP } from "@/lib/game-rules";
import type { StructuredRule, GameState } from "@/lib/types";

/** Convert a game name to a safe dataset name */
function gameNameToDataset(name: string): string {
  return `game_rules_${name.replace(/[^a-zA-Z0-9\u4e00-\u9fff]/g, "_")}`;
}

/** Find config ID by game name (fuzzy) */
function findConfigId(gameName: string): string {
  const map: Record<string, string> = {
    "卡坦岛": "catan", "catan": "catan",
    "三国杀": "sanguosha", "sanguosha": "sanguosha",
    "狼人杀": "werewolf", "werewolf": "werewolf",
    "璀璨宝石": "splendor", "splendor": "splendor",
    "农场主": "agricola", "agricola": "agricola",
    "大富翁": "monopoly", "monopoly": "monopoly",
    "七大奇迹": "seven-wonders", "seven-wonders": "seven-wonders",
    "车票之旅": "ticket-to-ride", "ticket-to-ride": "ticket-to-ride",
    "瘟疫危机": "pandemic", "pandemic": "pandemic",
    "阿瓦隆": "avalon", "avalon": "avalon",
  };
  const lower = gameName.toLowerCase();
  for (const [key, id] of Object.entries(map)) {
    if (lower.includes(key.toLowerCase()) || key.toLowerCase().includes(lower)) return id;
  }
  return "generic";
}

/** Format structured rules as readable text */
function formatStructuredRules(rules: StructuredRule[]): string {
  if (!rules.length) return "";
  const grouped: Record<string, StructuredRule[]> = {};
  for (const r of rules) {
    (grouped[r.category] ??= []).push(r);
  }
  let out = "";
  for (const [cat, items] of Object.entries(grouped)) {
    out += `\n### ${cat}\n`;
    for (const r of items) {
      out += `- **${r.name}**: ${r.rule}`;
      if (r.condition) out += ` (条件: ${r.condition})`;
      out += "\n";
    }
  }
  return out;
}

/** Format game state for LLM prompt */
function formatGameState(state: GameState): string {
  const lines: string[] = [];
  lines.push(`当前游戏: ${state.gameName}`);
  if (state.configId) lines.push(`配置ID: ${state.configId}`);
  if (state.phase) lines.push(`当前阶段: ${state.phase}`);
  if (state.currentRound) lines.push(`当前回合: ${state.currentRound}/${state.maxRounds || "?"}`);

  if (state.players?.length) {
    lines.push(`\n### 玩家状态`);
    for (const p of state.players) {
      const fieldLines: string[] = [];
      if (p.fields) {
        for (const [k, v] of Object.entries(p.fields)) {
          if (v !== undefined && v !== null && v !== "" && v !== false) {
            fieldLines.push(`${k}=${v}`);
          }
        }
      }
      const activeTag = p.isActive ? "活跃" : "非活跃";
      lines.push(`- **${p.name}** [${activeTag}]: ${fieldLines.join(", ") || "无状态"}`);
    }
  }

  if (state.globalFields) {
    const globalLines: string[] = [];
    for (const [k, v] of Object.entries(state.globalFields)) {
      if (v !== undefined && v !== null && v !== "" && v !== 0 && v !== false) {
        globalLines.push(`${k}=${v}`);
      }
    }
    if (globalLines.length) lines.push(`\n### 全局状态\n${globalLines.join(", ")}`);
  }

  if (state.log?.length) {
    lines.push(`\n### 近期事件\n${state.log.slice(-5).join("\n")}`);
  }

  return lines.join("\n");
}

/** Search local knowledge base */
async function searchKnowledge(
  query: string,
  datasetName: string,
  topK: number
): Promise<{ text: string; hitCount: number }> {
  try {
    const response = await searchLocalKnowledge(query, [datasetName], topK, 0.01);
    if (response.code === 0 && response.chunks?.length > 0) {
      const text = response.chunks
        .map((chunk: { content?: string; score?: number }, i: number) =>
          `[规则片段${i + 1}](相关度:${(chunk.score ?? 0).toFixed(2)}): ${chunk.content}`)
        .join("\n\n");
      return { text, hitCount: response.chunks.length };
    }
  } catch {
    // knowledge search failed
  }
  return { text: "", hitCount: 0 };
}

/** Fallback: Search the web when local RAG is insufficient */
async function webSearchFallback(
  query: string,
  gameName: string
): Promise<{ text: string; sources: { title: string; url: string; sourceType: string }[] }> {
  void query;
  void gameName;
  return { text: "", sources: [] };
}

export async function POST(request: NextRequest) {
  const { gameState, question, gameName } = (await request.json()) as {
    gameState: GameState;
    question: string;
    gameName?: string;
  };

  const effectiveGameName = gameName || gameState.gameName;

  // ── Step 1: Local Knowledge Retrieval ──
  let localKnowledgeContext = "";
  let localHitCount = 0;

  if (effectiveGameName) {
    const datasetName = gameNameToDataset(effectiveGameName);
    const results = await searchKnowledge(question, datasetName, 3);
    if (results.text) {
      localKnowledgeContext = results.text;
      localHitCount = results.hitCount;
    }
  }

  // ── Step 2: Web Search Fallback ──
  let webKnowledgeContext = "";

  if (effectiveGameName && localHitCount < 2) {
    const webResults = await webSearchFallback(question, effectiveGameName);
    if (webResults.text) {
      webKnowledgeContext = webResults.text;
    }
  }

  // ── Step 3: Structured rules ──
  const configId = effectiveGameName ? findConfigId(effectiveGameName) : "generic";
  const structuredRules = GAME_RULES_MAP[configId] ?? GAME_RULES_MAP.generic ?? [];
  const structuredRulesText = formatStructuredRules(structuredRules);

  // ── Step 4: Build prompt with source hierarchy ──
  const stateSection = formatGameState(gameState);

  const localSection = localKnowledgeContext
    ? `## [来源优先级1] 本地规则库 (RAG检索)\n${localKnowledgeContext}`
    : "";

  const structuredSection = structuredRulesText
    ? `## [来源优先级1] 结构化规则库 (官方整理)\n${structuredRulesText}`
    : "";

  const webSection = webKnowledgeContext
    ? `## [来源优先级2] 联网搜索补充\n本地规则库信息不足，以下为联网搜索的策略参考：\n${webKnowledgeContext}`
    : "";

  const noRulesSection = !localKnowledgeContext && !structuredRulesText && !webKnowledgeContext
    ? "\n⚠️ 未检索到任何规则内容，请仅基于游戏状态做通用策略分析，并告知用户建议先搜索导入规则。"
    : "";

  const systemPrompt = `你是「AI桌游副官」的策略分析模块。你基于当前游戏状态和规则为玩家提供策略建议。

### 规则来源优先级（从高到低）
1. **本地规则库(RAG)** — 已导入知识库的官方规则
2. **结构化规则库** — 预置的结构化规则数据
3. **联网搜索** — FAQ、Wiki、社区攻略（仅在前两级无结果时使用）

### 核心原则
1. **优先基于本地规则** — 本地规则库和结构化规则库是最可靠的来源
2. **联网搜索为补充** — 仅当本地规则不完整或未命中时，引用联网搜索结果
3. **标注信息来源** — 每条建议必须标注来源类型：
   - [官方规则] — 来自本地知识库
   - [结构化规则] — 来自预置规则库
   - [FAQ] — 来自常见问题
   - [社区攻略] — 来自社区讨论
4. **争议规则处理** — 若规则有不同解释，列出所有观点并标注来源
5. **禁止编造规则** — 若规则未明确说明，需标注"规则未明确"
6. **状态感知** — 结合当前游戏状态给出可行建议
7. **合规性** — 确保建议的操作在规则上是合法的

### 输出格式
## 局势分析
[基于当前状态和规则的整体分析]

## 可行行动
[列出符合规则的可行行动，每项引用规则来源]
- [来源类型] 行动描述 — 规则依据

## 推荐策略
[最优策略建议及理由，引用规则来源]

## 风险提示
[潜在风险和规则限制]

## 信息来源
[说明本建议依赖了哪些来源]

---

## 当前游戏状态
${stateSection}

${localSection}

${structuredSection}

${webSection}

${noRulesSection}

---

玩家问题: ${question}`;

  const messages = [{ role: "user" as const, content: systemPrompt }];
  const stream = streamChatCompletion(messages, { model: getLLMModel("reasoning") });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const content of stream) {
          if (content) {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ content })}\n\n`));
          }
        }
        controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
        controller.close();
      } catch (err) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: sanitizeLLMError(err) })}\n\n`));
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
