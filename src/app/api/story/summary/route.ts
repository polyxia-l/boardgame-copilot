import { NextRequest } from "next/server";
import { chatCompletion, getLLMModel } from "@/lib/llm";
import type { StorySave } from "@/lib/types";

interface SummaryRequest {
  storySave: StorySave;
}

export async function POST(req: NextRequest) {
  try {
    const { storySave }: SummaryRequest = await req.json();

    const historyText = storySave.storyHistory
      .map((e, i) => `【片段${i + 1}】${e.content}`)
      .join("\n\n");

    const prompt = `你是一位桌游叙事设计师。请根据以下故事历史，生成3-5条简洁的故事摘要，用于长期记忆。每条摘要应是一句完整的话，概括一个重要事件或状态。

桌游: ${storySave.gameName}
当前章节: ${storySave.currentChapter || "序章"}

完整故事历史:
${historyText}

已有重要事件:
${storySave.importantEvents.join("\n") || "（无）"}

玩家关键选择:
${storySave.playerChoices.map((c) => `- ${c.description} (后果: ${c.consequence})`).join("\n") || "（无）"}

已死亡角色:
${Object.values(storySave.characters)
  .filter((c) => !c.alive)
  .map((c) => `- ${c.name}`)
  .join("\n") || "（无）"}

要求:
1. 摘要必须包含：关键事件、角色命运、阵营变化、玩家选择的影响
2. 已死亡角色必须标注死亡
3. 玩家做出的重要选择必须记录
4. 世界状态的变化必须记录
5. 摘要必须精炼，每条不超过30字
6. 仅输出摘要列表，每行一条，不要添加编号或额外说明`;

    const content = await chatCompletion(
      [
        {
          role: "system",
          content:
            "你是一位擅长提炼故事摘要的专家。请严格遵循用户要求，仅输出摘要列表，每行一条，不添加编号或额外说明。",
        },
        { role: "user", content: prompt },
      ],
      { model: getLLMModel("small") }
    );

    const summary = content
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .slice(0, 8);

    return Response.json({ summary });
  } catch (error) {
    console.error("Story summary error:", error);
    return Response.json({ error: "摘要生成失败", summary: [] }, { status: 500 });
  }
}
