import { NextRequest, NextResponse } from "next/server";
import { chatCompletion, getLLMModel } from "@/lib/llm";
import { addKnowledgeDocuments } from "@/lib/local-knowledge";
import { GAME_RULES_MAP } from "@/lib/game-rules";

type KnowledgeDocument = { raw_data: string };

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

/** Step 1: LLM-based game name recognition — normalize + generate aliases */
async function expandGameNameViaLLM(
  rawName: string
): Promise<{ canonicalName: string; aliases: string[] }> {
  const prompt = `你是一个桌游名称识别专家。请根据用户输入的桌游名称，识别出标准中文名称，并生成所有可能的搜索别名。

用户输入: "${rawName}"

请严格按照以下JSON格式输出(不要有多余文字):
{
  "canonicalName": "标准中文名称",
  "aliases": ["别名1", "别名2", "英文名", "缩写"]
}

要求:
1. canonicalName 必须是最标准的中文桌游名称
2. aliases 包含: 中文别名、英文原名、英文缩写、常见误写
3. 如果输入本身就是标准名称，aliases 可包含该名称本身
4. 如果无法识别，canonicalName 返回原输入

输出:`;

  try {
    const raw = await chatCompletion([{ role: "user", content: prompt }], {
      model: getLLMModel("small"),
    });

    // Extract JSON from the response
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as { canonicalName?: string; aliases?: string[] };
      const canonical = parsed.canonicalName?.trim() || rawName;
      const aliases = (parsed.aliases || [])
        .map((a) => a.trim())
        .filter((a) => a.length > 0);
      // Always include the original input and canonical name
      const allAliases = Array.from(new Set([rawName, canonical, ...aliases]));
      return { canonicalName: canonical, aliases: allAliases };
    }
  } catch {
    // LLM failed, fallback to basic approach
  }

  return { canonicalName: rawName, aliases: [rawName] };
}

/** Step 2: LLM-based search result relevance scoring */
async function scoreSearchResultsViaLLM(
  gameName: string,
  results: Array<{ title: string; url: string; snippet: string }>
): Promise<Array<{ title: string; url: string; snippet: string; score: number }>> {
  if (results.length === 0) return [];

  const resultsText = results
    .map((r, i) => `[${i}] 标题: ${r.title}\n摘要: ${r.snippet}`)
    .join("\n\n");

  const prompt = `你是一个搜索结果相关性评估专家。请评估以下搜索结果与桌游"${gameName}"规则的相关性。

搜索结果:
${resultsText}

请对每个结果给出 0-10 的相关性评分，并说明理由。
评分标准:
- 10分: 官方规则书、完整说明书
- 7-9分: 详细规则解析、攻略教程
- 4-6分: 一般性介绍、相关讨论
- 1-3分: 仅提及名称、不相关
- 0分: 完全无关

请严格按照以下JSON数组格式输出(不要有多余文字):
[
  {"index": 0, "score": 8, "reason": "详细规则说明"},
  {"index": 1, "score": 5, "reason": "一般介绍"}
]

输出:`;

  try {
    const raw = await chatCompletion([{ role: "user", content: prompt }], {
      model: getLLMModel("small"),
    });

    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      const scores = JSON.parse(jsonMatch[0]) as Array<{
        index: number;
        score: number;
        reason: string;
      }>;
      const scored = results.map((r, i) => {
        const s = scores.find((s) => s.index === i);
        return { ...r, score: s?.score ?? 5 };
      });
      return scored.sort((a, b) => b.score - a.score);
    }
  } catch {
    // LLM scoring failed, return with default scores
  }

  return results.map((r) => ({ ...r, score: 5 }));
}

/** Format structured rules as searchable text for knowledge base */
function formatRulesForKnowledge(
  gameName: string,
  rules: (typeof GAME_RULES_MAP)[string]
): string {
  const lines: string[] = [`[桌游: ${gameName}][来源: 结构化规则库(官方整理)]\n`];
  const grouped: Record<string, typeof rules> = {};
  for (const r of rules) {
    (grouped[r.category] ??= []).push(r);
  }
  for (const [cat, items] of Object.entries(grouped)) {
    lines.push(`\n## ${cat}`);
    for (const r of items) {
      lines.push(`- ${r.name}: ${r.rule}`);
      if (r.condition) lines.push(`  条件: ${r.condition}`);
    }
  }
  return lines.join("\n");
}

function htmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function extractHtmlTitle(html: string, fallback: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return htmlToText(match?.[1] || fallback);
}

async function fetchUrlContent(url: string): Promise<{
  status_code: number;
  title: string;
  content: Array<{ type: "text"; text: string }>;
}> {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 compatible; BoardgameCopilot/1.0",
    },
  });
  const raw = await response.text();
  return {
    status_code: response.ok ? 0 : response.status,
    title: extractHtmlTitle(raw, url),
    content: [{ type: "text", text: htmlToText(raw) }],
  };
}

export async function POST(request: NextRequest) {
  const { gameName } = (await request.json()) as { gameName: string };

  if (!gameName?.trim()) {
    return NextResponse.json({ error: "请输入桌游名称" }, { status: 400 });
  }

  const rawInput = gameName.trim();

  // ═══════════════════════════════════════════
  // STEP 1: LLM-based game name expansion
  // ═══════════════════════════════════════════
  let canonicalName = rawInput;
  let searchAliases: string[] = [rawInput];

  try {
    const expanded = await expandGameNameViaLLM(rawInput);
    canonicalName = expanded.canonicalName;
    searchAliases = expanded.aliases;
  } catch {
    // LLM expansion failed, use original
  }

  const datasetName = gameNameToDataset(canonicalName);

  // ═══════════════════════════════════════════
  // STEP 2: Import structured rules into knowledge base
  // ═══════════════════════════════════════════
  const configId = findConfigId(canonicalName);
  const structuredRules = GAME_RULES_MAP[configId] ?? GAME_RULES_MAP.generic ?? [];
  let structuredChunkCount = 0;

  if (structuredRules.length > 0) {
    const rulesText = formatRulesForKnowledge(canonicalName, structuredRules);

    const chunkSize = 3000;
    const chunks: string[] = [];
    if (rulesText.length > chunkSize) {
      for (let i = 0; i < rulesText.length; i += chunkSize) {
        chunks.push(rulesText.slice(i, i + chunkSize));
      }
    } else {
      chunks.push(rulesText);
    }

    const documents: KnowledgeDocument[] = chunks.map((chunk) => ({ raw_data: chunk }));

    try {
      const addResponse = await addKnowledgeDocuments(documents, datasetName, { maxChars: 800 });
      if (addResponse.code === 0) {
        structuredChunkCount = chunks.length;
      }
    } catch {
      // Continue even if structured rules import fails
    }
  }

  // ═══════════════════════════════════════════
  // STEP 3: Multi-alias web search with LLM relevance scoring
  // ═══════════════════════════════════════════
  const searchClient = {
    advancedSearch: async (query: string, options: unknown) => {
      void query;
      void options;
      return {
        web_items: [] as Array<{ title?: string; url?: string; snippet?: string }>,
      };
    },
  };

  // Generate search queries from aliases
  const searchQueries: string[] = [];
  for (const alias of searchAliases.slice(0, 4)) {
    searchQueries.push(`${alias} 桌游规则 说明书`);
    searchQueries.push(`${alias} 规则详解`);
  }

  // Deduplicate
  const uniqueQueries = Array.from(new Set(searchQueries)).slice(0, 6);

  interface RawResult {
    title: string;
    url: string;
    snippet: string;
  }
  const allRawResults: RawResult[] = [];
  const seenUrls = new Set<string>();

  for (const query of uniqueQueries) {
    try {
      const response = await searchClient.advancedSearch(query, {
        searchType: "web",
        count: 5,
        needContent: true,
        needUrl: true,
        needSummary: false,
      });

      if (response.web_items) {
        for (const item of response.web_items) {
          if (!item.url || seenUrls.has(item.url)) continue;
          seenUrls.add(item.url);
          allRawResults.push({
            title: item.title || "",
            url: item.url,
            snippet: item.snippet || "",
          });
        }
      }
    } catch {
      // Skip failed searches
    }
  }

  if (allRawResults.length === 0) {
    return NextResponse.json({
      success: structuredChunkCount > 0,
      gameName: canonicalName,
      originalInput: rawInput,
      message:
        structuredChunkCount > 0
          ? `未找到 "${canonicalName}" 的网络规则，但已导入结构化规则（${structuredChunkCount} 块）`
          : `未找到 "${canonicalName}" 的规则信息，请检查桌游名称是否正确`,
      sourceCount: 0,
      chunkCount: structuredChunkCount,
      datasetName,
    });
  }

  // ═══════════════════════════════════════════
  // STEP 4: LLM-based relevance scoring
  // ═══════════════════════════════════════════
  const scoredResults = await scoreSearchResultsViaLLM(canonicalName, allRawResults);

  // Filter: only keep results with score >= 5
  const relevantResults = scoredResults.filter((r) => r.score >= 5).slice(0, 5);

  if (relevantResults.length === 0) {
    // Fallback: use top 3 regardless of score
    relevantResults.push(...scoredResults.slice(0, 3));
  }

  // ═══════════════════════════════════════════
  // STEP 5: Fetch content from top-scored results
  // ═══════════════════════════════════════════
  const fetchClient = { fetch: fetchUrlContent };
  const allTexts: { title: string; url: string; text: string; score: number }[] = [];

  for (const item of relevantResults) {
    try {
      const fetchResponse = await fetchClient.fetch(item.url);
      if (fetchResponse.status_code !== 0) continue;

      const textContent = fetchResponse.content
        .filter((c) => c.type === "text" && c.text?.trim())
        .map((c) => c.text!.trim())
        .join("\n\n");

      if (textContent.length > 100) {
        allTexts.push({
          title: fetchResponse.title || item.title,
          url: item.url,
          text: textContent,
          score: item.score,
        });
      }
    } catch {
      // Skip failed fetches
    }
  }

  if (allTexts.length === 0) {
    // Fallback: use search snippets from top results
    const snippetContent = relevantResults
      .filter((item) => item.snippet?.trim())
      .map((item) => `[${item.title}]: ${item.snippet}`)
      .join("\n\n");

    if (snippetContent.length < 50) {
      return NextResponse.json({
        success: structuredChunkCount > 0,
        gameName: canonicalName,
        originalInput: rawInput,
        message:
          structuredChunkCount > 0
            ? `找到搜索结果但未能获取详细内容，已导入结构化规则（${structuredChunkCount} 块）`
            : `找到搜索结果但未能获取 "${canonicalName}" 的详细规则内容`,
        sourceCount: 0,
        chunkCount: structuredChunkCount,
        datasetName,
      });
    }

    allTexts.push({
      title: `${canonicalName} 规则摘要`,
      url: "web-search-snippets",
      text: snippetContent,
      score: 5,
    });
  }

  // ═══════════════════════════════════════════
  // STEP 6: Ingest fetched content into the GAME-SPECIFIC dataset
  // ═══════════════════════════════════════════
  let webChunks = 0;

  for (const doc of allTexts) {
    const chunkSize = 2000;
    const chunks: string[] = [];
    const text = doc.text;

    if (text.length > chunkSize) {
      for (let i = 0; i < text.length; i += chunkSize) {
        chunks.push(text.slice(i, i + chunkSize));
      }
    } else {
      chunks.push(text);
    }

    const documents: KnowledgeDocument[] = chunks.map((chunk) => ({
      raw_data: `[桌游: ${canonicalName}][来源: ${doc.title} (${doc.url})][LLM相关性评分: ${doc.score}/10]\n\n${chunk}`,
    }));

    try {
      const addResponse = await addKnowledgeDocuments(documents, datasetName, { maxChars: 1000 });

      if (addResponse.code === 0) {
        webChunks += chunks.length;
      }
    } catch {
      // Continue even if one doc fails to ingest
    }
  }

  const totalChunks = structuredChunkCount + webChunks;

  return NextResponse.json({
    success: true,
    gameName: canonicalName,
    originalInput: rawInput,
    recognizedAliases: searchAliases,
    message: `已自动搜索并导入 "${canonicalName}" 的规则内容（结构化规则 ${structuredChunkCount} 块 + 网页来源 ${allTexts.length} 个/${webChunks} 块，LLM相关性评分筛选）`,
    sourceCount: allTexts.length,
    chunkCount: totalChunks,
    structuredChunks: structuredChunkCount,
    webChunks,
    sources: allTexts.map((d) => ({
      title: d.title,
      url: d.url,
      llmScore: d.score,
    })),
    datasetName,
  });
}
