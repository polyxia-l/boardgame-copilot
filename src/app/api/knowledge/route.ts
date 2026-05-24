import { NextRequest, NextResponse } from "next/server";
import { searchKnowledge } from "@/lib/local-knowledge";

export async function POST(request: NextRequest) {
  try {
    const { query, topK, minScore } = (await request.json()) as {
      query: string;
      topK?: number;
      minScore?: number;
    };

    if (!query?.trim()) {
      return NextResponse.json({ error: "搜索内容不能为空" }, { status: 400 });
    }

    const response = await searchKnowledge(
      query,
      undefined,
      topK || 5,
      minScore || 0.3
    );

    if (response.code !== 0) {
      return NextResponse.json(
        { error: response.msg || "搜索失败" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      results: response.chunks.map((chunk) => ({
        content: chunk.content,
        score: chunk.score,
        docId: chunk.doc_id,
      })),
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "搜索失败";
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
