import { NextRequest } from "next/server";
import { getLLMModel, sanitizeLLMError, streamChatCompletion } from "@/lib/llm";
import { gameNameToDataset, searchKnowledge } from "@/lib/local-knowledge";
import type { GameState, StorySave } from "@/lib/types";

interface StoryRequest {
  gameName: string;
  gameState: GameState;
  storySave: StorySave;
  mode: "intro" | "progress" | "summary" | "choice";
  playerChoice?: string;
}

function serializeStateForStory(state: GameState): string {
  const lines: string[] = [];
  lines.push(`游戏: ${state.gameName}`);
  lines.push(`回合: ${state.currentRound}${state.maxRounds < 99 ? "/" + state.maxRounds : ""}`);
  if (state.phase) lines.push(`阶段: ${state.phase}`);

  if (Object.keys(state.globalFields).length > 0) {
    lines.push("全局状态:");
    for (const [k, v] of Object.entries(state.globalFields)) {
      lines.push(`  ${k}: ${v}`);
    }
  }

  state.players.forEach((p) => {
    lines.push(`玩家 ${p.name}${p.isActive ? " (当前行动)" : ""}:`);
    for (const [k, v] of Object.entries(p.fields)) {
      lines.push(`  ${k}: ${v}`);
    }
  });

  return lines.join("\n");
}

function serializeSaveForStory(save: StorySave): string {
  const lines: string[] = [];

  if (save.currentChapter) {
    lines.push(`当前章节: ${save.currentChapter}`);
  }

  if (save.storySummary.length > 0) {
    lines.push("故事摘要:");
    save.storySummary.forEach((s) => lines.push(`  - ${s}`));
  }

  if (save.importantEvents.length > 0) {
    lines.push("重要事件:");
    save.importantEvents.forEach((e) => lines.push(`  - ${e}`));
  }

  if (save.playerChoices.length > 0) {
    lines.push("玩家关键选择:");
    save.playerChoices.slice(-5).forEach((c) => {
      lines.push(`  - ${c.description} (后果: ${c.consequence})`);
    });
  }

  const aliveChars = Object.values(save.characters).filter((c) => c.alive);
  if (aliveChars.length > 0) {
    lines.push("存活角色:");
    aliveChars.forEach((c) => {
      const rels = Object.entries(c.relationship)
        .map(([k, v]) => `${k}:${v}`)
        .join(", ");
      lines.push(`  - ${c.name}${c.faction ? ` [${c.faction}]` : ""}${rels ? ` (关系: ${rels})` : ""}`);
    });
  }

  const deadChars = Object.values(save.characters).filter((c) => !c.alive);
  if (deadChars.length > 0) {
    lines.push("已死亡角色:");
    deadChars.forEach((c) => lines.push(`  - ${c.name}`));
  }

  if (Object.keys(save.worldState).length > 0) {
    lines.push("世界状态:");
    for (const [k, v] of Object.entries(save.worldState)) {
      lines.push(`  - ${k}: ${JSON.stringify(v)}`);
    }
  }

  return lines.join("\n");
}

function buildRecentStoryText(save: StorySave, maxEntries: number = 3): string {
  const recent = save.storyHistory.slice(-maxEntries);
  if (recent.length === 0) return "（尚无故事）";
  return recent.map((e, i) => `【${i + 1}】${e.content}`).join("\n");
}

function buildStoryPrompt(
  mode: "intro" | "progress" | "summary" | "choice",
  gameName: string,
  stateText: string,
  saveText: string,
  recentStory: string,
  rulesContext: string,
  playerChoice?: string
): string {
  const worldContext = `
规则背景信息：
${rulesContext || "（暂无详细背景信息，请基于游戏名称和状态自由创作）"}

故事存档信息：
${saveText || "（暂无存档信息）"}

当前游戏状态：
${stateText}

最近的故事片段：
${recentStory}
`.trim();

  if (mode === "intro") {
    return `你是一位桌游叙事设计师。请根据以下桌游的规则背景/世界观，结合当前游戏初始状态和已有存档信息，创作一段约300字的沉浸式导入故事。

${worldContext}

要求：
1. 故事要有画面感和沉浸感，让玩家感觉置身于游戏世界中
2. 必须基于规则中提到的历史背景或架空世界观
3. 自然地引出当前的游戏局势，但不要过度解释规则
4. 文风根据游戏主题而定（战争题材可厚重悲壮，奇幻题材可瑰丽史诗）
5. 仅输出故事正文，不要添加标题、编号或"以下是故事"之类的引导语`;
  }

  if (mode === "summary") {
    return `你是一位桌游叙事设计师。请根据以下故事历史，生成3-5条简洁的故事摘要，用于长期记忆。每条摘要应是一句完整的话，概括一个重要事件或状态。

${worldContext}

要求：
1. 摘要必须包含：关键事件、角色命运、阵营变化、玩家选择的影响
2. 已死亡角色必须标注死亡
3. 玩家做出的重要选择必须记录
4. 世界状态的变化必须记录
5. 仅输出摘要列表，每行一条，不要添加编号或额外说明`;
  }

  if (mode === "choice") {
    return `你是一位桌游叙事设计师。玩家在当前故事中做出了选择："${playerChoice || "继续前进"}"。

请根据这个选择，续写一段约80字的故事进展，描述选择带来的直接后果。

${worldContext}

要求：
1. 选择后果必须合理且影响深远
2. 已死亡角色不能再次出现
3. 已发生事件必须影响后续剧情
4. 仅输出故事正文，不要添加标题、编号或任何引导语`;
  }

  // progress mode
  return `你是一位桌游叙事设计师。请根据当前游戏状态的变化和已有故事存档，在之前故事的基础上，续写一段约50字的故事进展。

${worldContext}

要求：
1. 续写要自然衔接之前的剧情，保持世界观一致
2. 聚焦最近发生的关键变化（如资源变动、阶段转换、玩家行动等）
3. 已死亡角色不能再次出现
4. 已发生事件必须影响后续剧情
5. 仅输出新的一段进展文字，不要重复之前的内容
6. 不要添加标题、编号或任何引导语`;
}

export async function POST(req: NextRequest) {
  try {
    const body: StoryRequest = await req.json();
    const { gameName, gameState, storySave, mode, playerChoice } = body;

    // 1. 搜索规则背景信息
    let rulesContext = "";
    try {
      const searchQuery = `${gameName} 背景 世界观 历史 设定 故事`;
      const results = await searchKnowledge(searchQuery, [gameNameToDataset(gameName)], 3);
      if (results.chunks.length > 0) {
        rulesContext = results.chunks.map((r) => r.content || "").join("\n\n").slice(0, 2000);
      }
    } catch {
      // 知识库搜索失败不影响主流程
    }

    const stateText = serializeStateForStory(gameState);
    const saveText = serializeSaveForStory(storySave);
    const recentStory = buildRecentStoryText(storySave);
    const prompt = buildStoryPrompt(mode, gameName, stateText, saveText, recentStory, rulesContext, playerChoice);

    const stream = streamChatCompletion(
      [
        {
          role: "system",
          content:
            "你是一位擅长桌游沉浸式叙事的作家。请严格遵循用户的要求：保持世界观一致、人物关系一致、已死亡角色不再出现、已发生事件影响后续剧情。仅输出故事正文，不添加任何额外说明。",
        },
        { role: "user", content: prompt },
      ],
      { model: getLLMModel("reasoning") }
    );

    const encoder = new TextEncoder();
    return new Response(
      new ReadableStream({
        async start(controller) {
          try {
            for await (const text of stream) {
              if (text) {
                controller.enqueue(encoder.encode(`data: ${text}\n\n`));
              }
            }
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          } catch (e) {
            controller.enqueue(encoder.encode(`data: ${sanitizeLLMError(e)}\n\n`));
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          }
        },
      }),
      {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      }
    );
  } catch (error) {
    console.error("Story generation error:", error);
    return Response.json({ error: "故事生成失败" }, { status: 500 });
  }
}
