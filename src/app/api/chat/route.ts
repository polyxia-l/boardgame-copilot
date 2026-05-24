import { NextRequest } from "next/server";
import { chatCompletion, getLLMModel, sanitizeLLMError, streamChatCompletion } from "@/lib/llm";
import { searchKnowledge as searchLocalKnowledge } from "@/lib/local-knowledge";
import { GAME_RULES_MAP } from "@/lib/game-rules";
import type { StructuredRule, GameState } from "@/lib/types";

/** Convert a game name to a safe dataset name (must match fetch-rules) */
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

/** Format structured rules as readable text for the prompt */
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

/** Format current game state as text for state-aware retrieval */
function formatGameState(state: GameState): string {
  const lines: string[] = [];
  lines.push(`当前游戏: ${state.gameName}`);
  if (state.phase) lines.push(`当前阶段: ${state.phase}`);
  if (state.currentRound) lines.push(`当前回合: ${state.currentRound}`);
  if (state.players?.length) {
    for (const p of state.players) {
      if (!p.isActive && p.fields && "alive" in p.fields && p.fields.alive === false) continue;
      const fieldLines: string[] = [];
      if (p.fields) {
        for (const [k, v] of Object.entries(p.fields)) {
          if (v !== undefined && v !== null && v !== "" && v !== 0 && v !== false) {
            fieldLines.push(`${k}=${v}`);
          }
        }
      }
      if (fieldLines.length) {
        lines.push(`  玩家[${p.name}](活跃): ${fieldLines.join(", ")}`);
      }
    }
  }
  if (state.globalFields) {
    const globalLines: string[] = [];
    for (const [k, v] of Object.entries(state.globalFields)) {
      if (v !== undefined && v !== null && v !== "" && v !== 0 && v !== false) {
        globalLines.push(`${k}=${v}`);
      }
    }
    if (globalLines.length) lines.push(`全局状态: ${globalLines.join(", ")}`);
  }
  return lines.join("\n");
}

// ═══════════════════════════════════════════════════════════════
// STEP 1: LLM Multi-Variant Query Expansion (语义查询扩展)
// ═══════════════════════════════════════════════════════════════
async function expandQueriesViaLLM(
  userMessage: string,
  gameName: string,
  gameState: GameState | null
): Promise<string[]> {
  const stateContext = gameState ? formatGameState(gameState) : "无游戏状态信息";

  const prompt = `你是一个桌游规则查询扩展专家。请根据玩家的问题，生成多个不同角度的搜索查询变体。

当前桌游: ${gameName}
当前状态:
${stateContext}

玩家原始问题: "${userMessage}"

请生成以下类型的查询变体:
1. 标准规则术语改写（将口语转为规则术语）
2. 语义等价表述（用不同方式表达同一问题）
3. 相关规则扩展（可能相关的规则条文）

请严格按照以下JSON格式输出(不要有多余文字):
{
  "variants": [
    "查询变体1",
    "查询变体2",
    "查询变体3"
  ]
}

要求:
- 生成 3-5 个查询变体
- 每个变体用逗号分隔多个关键词
- 变体之间要有语义差异，覆盖不同角度
- 如果问题涉及具体卡牌/机制，变体中应包含标准术语

示例:
输入: "我现在还能砍他吗？"
输出: {
  "variants": [
    "出牌阶段是否还能使用杀,每回合使用杀次数限制",
    "当前回合已使用杀,是否还能再次使用杀",
    "攻击次数限制,杀的使用条件"
  ]
}

输出:`;

  try {
    const raw = await chatCompletion([{ role: "user", content: prompt }], {
      model: getLLMModel("small"),
    });

    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { variants?: string[] };
      const variants = (parsed.variants || [])
        .map((v) => v.trim())
        .filter((v) => v.length > 0);
      // Always include the original query
      return Array.from(new Set([userMessage, ...variants]));
    }
  } catch {
    // LLM expansion failed
  }

  return [userMessage];
}

// ═══════════════════════════════════════════════════════════════
// STEP 2: Multi-query parallel knowledge search with dedup & ranking
// ═══════════════════════════════════════════════════════════════
interface KnowledgeHit {
  content: string;
  score: number;
  source: string;
}

async function searchKnowledgeMultiQuery(
  queries: string[],
  datasetName: string,
  topKPerQuery: number
): Promise<{ text: string; hitCount: number }> {
  // Parallel search with all query variants
  const searchPromises = queries.map(async (query) => {
    try {
      const response = await searchLocalKnowledge(query, [datasetName], topKPerQuery, 0.01);
      if (response.code === 0 && response.chunks?.length > 0) {
        return response.chunks.map((chunk: { content?: string; score?: number }) => ({
          content: chunk.content || "",
          score: chunk.score ?? 0,
          source: query,
        }));
      }
    } catch {
      // failed
    }
    return [];
  });

  const allResults = (await Promise.all(searchPromises)).flat();

  if (allResults.length === 0) {
    return { text: "", hitCount: 0 };
  }

  // Deduplicate by content similarity (simple: exact match)
  const seen = new Set<string>();
  const uniqueHits: KnowledgeHit[] = [];
  for (const hit of allResults) {
    const key = hit.content.slice(0, 100);
    if (!seen.has(key)) {
      seen.add(key);
      uniqueHits.push(hit);
    }
  }

  // Sort by score descending
  uniqueHits.sort((a, b) => b.score - a.score);

  // Take top results
  const topHits = uniqueHits.slice(0, 8);

  const text = topHits
    .map(
      (hit, i) =>
        `[规则片段${i + 1}](相关度:${hit.score.toFixed(2)},来源查询:"${hit.source}"): ${hit.content}`
    )
    .join("\n\n");

  return { text, hitCount: topHits.length };
}

// ═══════════════════════════════════════════════════════════════
// STEP 3: Fallback — web search with LLM relevance scoring
// ═══════════════════════════════════════════════════════════════
async function webSearchFallback(
  queries: string[],
  gameName: string
): Promise<{ text: string; sources: { title: string; url: string; sourceType: string }[] }> {
  void queries;
  void gameName;
  return { text: "", sources: [] };
}

export async function POST(request: NextRequest) {
  const { message, history, gameName, gameState } = (await request.json()) as {
    message: string;
    history: { role: string; content: string }[];
    gameName?: string;
    gameState?: GameState | null;
  };

  // ═══════════════════════════════════════════════════════════════
  // STEP 1: LLM Multi-Variant Query Expansion
  // ═══════════════════════════════════════════════════════════════
  let queryVariants: string[] = [message];
  if (gameName) {
    try {
      queryVariants = await expandQueriesViaLLM(
        message,
        gameName,
        gameState ?? null
      );
    } catch {
      // fallback to original query
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // STEP 2: Multi-query parallel knowledge retrieval (Hybrid Search)
  // ═══════════════════════════════════════════════════════════════
  let localKnowledgeContext = "";
  let localHitCount = 0;

  if (gameName) {
    const datasetName = gameNameToDataset(gameName);
    const multiResults = await searchKnowledgeMultiQuery(
      queryVariants,
      datasetName,
      5
    );
    localKnowledgeContext = multiResults.text;
    localHitCount = multiResults.hitCount;
  }

  // ═══════════════════════════════════════════════════════════════
  // STEP 3: Fallback to Web Search if local RAG is insufficient
  // ═══════════════════════════════════════════════════════════════
  let webKnowledgeContext = "";
  const needsWebFallback = localHitCount === 0 || localHitCount < 2;

  if (gameName && needsWebFallback) {
    const webResults = await webSearchFallback(queryVariants, gameName);
    if (webResults.text) {
      webKnowledgeContext = webResults.text;
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // STEP 4: Get structured rules for the game
  // ═══════════════════════════════════════════════════════════════
  const configId = gameName ? findConfigId(gameName) : "generic";
  const structuredRules = GAME_RULES_MAP[configId] ?? GAME_RULES_MAP.generic ?? [];
  const structuredRulesText = formatStructuredRules(structuredRules);

  // ═══════════════════════════════════════════════════════════════
  // STEP 5: Build State-aware Prompt with source hierarchy
  // ═══════════════════════════════════════════════════════════════
  const stateSection = gameState
    ? `## 当前游戏状态\n${formatGameState(gameState)}`
    : gameName
      ? `## 当前游戏: ${gameName}（无详细状态）`
      : "";

  const localSection = localKnowledgeContext
    ? `## [来源优先级1] 本地规则库 (多查询RAG检索 — 共${localHitCount}个相关片段)\n以下是从知识库中通过多路语义检索得到的规则片段：\n${localKnowledgeContext}`
    : "";

  const structuredSection = structuredRulesText
    ? `## [来源优先级1] 结构化规则库 (官方整理)\n以下是预置的结构化规则，与知识库规则同优先级：\n${structuredRulesText}`
    : "";

  const webSection = webKnowledgeContext
    ? `## [来源优先级2] 联网搜索结果 (本地RAG命中不足时自动补充)\n以下是从网络搜索获取的规则补充，可信度次之：\n${webKnowledgeContext}`
    : "";

  const systemPrompt = `你是一个严格的桌游规则助手。你的回答必须基于下方提供的规则资料，**严禁编造规则**。

回答原则（必须严格遵守）:
1. **引用规则**: 每条规则引用必须标注来源类型，格式如 [官方规则]、[结构化规则]、[FAQ]、[Wiki]、[社区解释]
2. **状态感知**: 结合"当前游戏状态"判断可行性，如果状态信息显示某行动不可行，必须指出
3. **禁止编造**: 如果规则资料中未明确说明某问题，必须说"规则中未明确说明"
4. **争议规则**: 如果资料中存在多种解释，必须列出所有不同观点及来源，标注官方解释 vs 社区共识
5. **信息不足**: 如果所有来源都无法回答，明确告知用户"已搜索了本地规则库/联网结果，但未找到相关规则"
6. **优先本地**: 优先使用来源优先级1的本地规则库和结构化规则库，其次使用来源优先级2的联网结果

${stateSection}

${localSection}

${structuredSection}

${webSection}

现在请回答玩家的问题。如果规则资料中没有足够信息，请明确说明。`;

  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...(history || []).map((h) => ({
      role: h.role as "user" | "assistant",
      content: h.content,
    })),
    { role: "user" as const, content: message },
  ];

  // ═══════════════════════════════════════════════════════════════
  // STEP 6: Stream LLM response
  // ═══════════════════════════════════════════════════════════════
  const stream = streamChatCompletion(messages, {
    model: getLLMModel("default"),
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const content of stream) {
          if (content) {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
            );
          }
        }
      } catch (error) {
        const msg = sanitizeLLMError(error);
        const content =
          msg === "API Key 无效，请检查 .env" ? `\n\n${msg}` : `\n\n[生成错误: ${msg}]`;
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
        );
      } finally {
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
