import { NextRequest, NextResponse } from "next/server";
import { chatCompletion, getLLMModel, sanitizeLLMError } from "@/lib/llm";
import { addKnowledgeDocuments, gameNameToDataset } from "@/lib/local-knowledge";
import type { FieldDef } from "@/lib/types";

type KnowledgeDocument = { raw_data: string };

interface AnalyzeRulebookResponse {
  gameName: string;
  aliases: string[];
  minPlayers: number;
  maxPlayers: number;
  defaultPlayers: number;
  description: string;
  phases: { label: string; options: string[]; default: string };
  playerFields: FieldDef[];
  globalFields: FieldDef[];
  victoryCondition: string;
  specialMechanics: string[];
}

function extractLocalText(file: File, buffer: Buffer): string {
  const fileName = file.name.toLowerCase();
  if (
    file.type.startsWith("text/") ||
    fileName.endsWith(".txt") ||
    fileName.endsWith(".md")
  ) {
    return buffer.toString("utf-8");
  }

  // Best-effort fallback for PDFs or Word files that contain readable text.
  return buffer
    .toString("utf-8")
    .replace(/\0/g, " ")
    .replace(/[^\x09\x0a\x0d\x20-\x7e\u00a0-\uffff]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "请选择要上传的文件" }, { status: 400 });
    }

    const validTypes = [
      "application/pdf",
      "text/plain",
      "text/markdown",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ];
    const ext = file.name.toLowerCase();
    const isValidExt =
      ext.endsWith(".pdf") ||
      ext.endsWith(".txt") ||
      ext.endsWith(".md") ||
      ext.endsWith(".docx") ||
      ext.endsWith(".doc");
    if (!validTypes.includes(file.type) && !isValidExt) {
      return NextResponse.json(
        { error: "仅支持 PDF、TXT、MD、DOCX 格式的文件" },
        { status: 400 }
      );
    }

    const fileBuffer = Buffer.from(await file.arrayBuffer());
    const storageKey = `local://${Date.now()}-${file.name}`;

    // === Step 2: Extract text content ===
    const textContent = extractLocalText(file, fileBuffer);

    if (!textContent || textContent.length < 50) {
      return NextResponse.json(
        { error: "无法从文件中提取有效文本内容，请上传可读的文本/PDF文件" },
        { status: 400 }
      );
    }

    // Truncate for LLM analysis (first 8000 chars is usually enough)
    const analysisText = textContent.slice(0, 8000);

    // === Step 3: LLM Analyze — Extract game structure from rulebook ===

    const analyzePrompt = `你是一位桌游规则分析专家。请仔细阅读以下规则书内容，提取游戏的核心结构信息，并输出为严格JSON格式。

规则书内容（前8000字）：
---
${analysisText}
---

请提取以下信息，输出严格JSON（不要包含markdown代码块标记，所有字符串必须用双引号包裹）：

{
  "gameName": "游戏的标准中文名称",
  "aliases": ["别名1", "别名2"],
  "minPlayers": 2,
  "maxPlayers": 4,
  "defaultPlayers": 4,
  "description": "游戏一句话简介",
  "phases": {
    "label": "阶段",
    "options": ["阶段1", "阶段2"],
    "default": "阶段1"
  },
  "playerFields": [
    {"key": "health", "label": "体力", "type": "number", "min": 0, "max": 10, "default": 3, "group": "基础"},
    {"key": "isAlive", "label": "是否存活", "type": "boolean", "default": true, "group": "基础"}
  ],
  "globalFields": [
    {"key": "round", "label": "当前轮次", "type": "number", "min": 1, "max": 99, "default": 1, "group": "全局"}
  ],
  "victoryCondition": "胜利条件描述",
  "specialMechanics": ["特殊机制1"]
}

提取原则：
1. 仔细阅读规则书，提取所有玩家可追踪的状态数据（资源、分数、卡牌、角色等）
2. 每个字段必须设置合理的 min/max/default 范围
3. type 只能是 "number" / "boolean" / "select" 之一
4. 尽量提取所有可变量，不要遗漏
5. 如果规则书内容不足，基于常见桌游经验合理推断
6. 输出必须是合法JSON：所有键和字符串值必须用英文双引号包裹，不能用单引号，不能缺少逗号`;

    // Robust JSON parser that tries to fix common LLM JSON errors
    function robustJsonParse(raw: string): unknown {
      // Try direct parse first
      try {
        return JSON.parse(raw);
      } catch { /* continue */ }

      // Extract JSON block
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      const jsonStr = jsonMatch ? jsonMatch[0] : raw;

      try {
        return JSON.parse(jsonStr);
      } catch { /* continue */ }

      let fixed = jsonStr;

      // Fix 1: Remove trailing commas before } or ]
      fixed = fixed.replace(/,(\s*[}\]])/g, '$1');

      // Fix 2: Replace single quotes with double quotes (but not inside strings)
      fixed = fixed.replace(/(?<!\\)'/g, '"');

      // Fix 3: Add quotes around unquoted Chinese/non-ASCII string values
      // This handles: "key": 中文内容,  →  "key": "中文内容",
      fixed = fixed.replace(/(:\s*)([^"\d\[\]{},\s\n][^,}\]\n]*?)(\s*[,}\]])/g, (_m, p1, p2, p3) => {
        const trimmed = p2.trim();
        if (trimmed === 'true' || trimmed === 'false' || trimmed === 'null' || /^-?\d+(\.\d+)?$/.test(trimmed)) {
          return p1 + trimmed + p3;
        }
        // Escape internal double quotes
        const escaped = trimmed.replace(/"/g, '\\"');
        return p1 + '"' + escaped + '"' + p3;
      });

      try {
        return JSON.parse(fixed);
      } catch { /* continue */ }

      // Fix 4: Add quotes around keys that lack them
      fixed = fixed.replace(/(\s*)([a-zA-Z0-9_\u4e00-\u9fa5]+)(\s*:)/g, '$1"$2"$3');

      try {
        return JSON.parse(fixed);
      } catch { /* continue */ }

      // Fix 5: Escape unescaped newlines in string values
      fixed = fixed.replace(/(:")([^"]*)"/g, (_m, p1, p2) => {
        return p1 + p2.replace(/\n/g, '\\n').replace(/\r/g, '') + '"';
      });

      try {
        return JSON.parse(fixed);
      } catch (finalErr) {
        console.error("[robustJsonParse] All fixes failed. Raw snippet (first 500 chars):", raw.substring(0, 500));
        console.error("[robustJsonParse] Fixed snippet (first 500 chars):", fixed.substring(0, 500));
        throw finalErr;
      }
    }

    const analyzeContent = await chatCompletion([
      { role: "system", content: "你是一个专业的桌游规则分析助手。" },
      { role: "user", content: analyzePrompt },
    ], { model: getLLMModel("default") });

    let dynamicConfig: AnalyzeRulebookResponse;
    try {
      dynamicConfig = robustJsonParse(analyzeContent) as AnalyzeRulebookResponse;
    } catch (e) {
      console.error("LLM analyze parse failed:", e);
      return NextResponse.json(
        { error: "规则书解析失败，请上传更清晰的规则书文件" },
        { status: 500 }
      );
    }

    // === Step 4: Import into knowledge base ===
    const datasetName = gameNameToDataset(dynamicConfig.gameName);

    const chunkSize = 2000;
    const chunks: string[] = [];
    if (textContent.length > chunkSize) {
      for (let i = 0; i < textContent.length; i += chunkSize) {
        chunks.push(textContent.slice(i, i + chunkSize));
      }
    } else {
      chunks.push(textContent);
    }

    const documents: KnowledgeDocument[] = chunks.map((chunk) => ({ raw_data: chunk }));

    const addResponse = await addKnowledgeDocuments(documents, datasetName, { maxChars: 1000 });

    if (addResponse.code !== 0) {
      console.error("Knowledge base ingestion failed:", addResponse.msg);
    }

    return NextResponse.json({
      success: true,
      fileName: file.name,
      storageKey,
      gameName: dynamicConfig.gameName,
      dynamicConfig: {
        id: `dynamic_${Date.now()}`,
        name: dynamicConfig.gameName,
        minPlayers: dynamicConfig.minPlayers || 2,
        maxPlayers: dynamicConfig.maxPlayers || 4,
        defaultPlayers: dynamicConfig.defaultPlayers || 2,
        hasScore: dynamicConfig.playerFields.some((f) => f.key === "vp" || f.key === "score"),
        scoreLabel: "得分",
        scoreMax: 100,
        rounds: { label: "回合", default: 1, max: 99 },
        phases: dynamicConfig.phases || { label: "阶段", options: ["游戏进行中"], default: "游戏进行中" },
        description: dynamicConfig.description || `${dynamicConfig.gameName}是一款桌游`,
        playerTemplate: { fields: dynamicConfig.playerFields || [] },
        globalFields: dynamicConfig.globalFields || [],
        structuredRules: [],
      },
      docIds: addResponse.doc_ids,
      chunkCount: chunks.length,
      message: `规则书 "${file.name}" 已解析并导入知识库。识别游戏：${dynamicConfig.gameName}，提取了 ${dynamicConfig.playerFields.length} 个玩家字段、${dynamicConfig.globalFields.length} 个全局字段。`,
    });
  } catch (error) {
    const errorMessage = sanitizeLLMError(error);
    console.error("Upload error:", error);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
