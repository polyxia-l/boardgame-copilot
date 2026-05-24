"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import type { GameState } from "@/lib/types";

interface StrategyPanelProps {
  gameState: GameState;
  gameName?: string;
  question?: string;
}

export function StrategyPanel({ gameState, gameName, question: externalQuestion }: StrategyPanelProps) {
  const [strategy, setStrategy] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [customQuestion, setCustomQuestion] = useState("");
  const prevQuestionRef = useRef<string | undefined>(undefined);

  const fetchStrategy = useCallback(
    async (question?: string) => {
      setIsLoading(true);
      setStrategy("");

      try {
        const response = await fetch("/api/strategy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameState,
            question: question || customQuestion || undefined,
            gameName,
          }),
        });

        if (!response.ok) {
          throw new Error("请求失败");
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("无法读取响应流");

        const decoder = new TextDecoder();
        let accumulated = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") continue;

              try {
                const parsed = JSON.parse(data);
                if (parsed.error) {
                  accumulated +=
                    parsed.error === "API Key 无效，请检查 .env"
                      ? `\n\n${parsed.error}`
                      : `\n\n❌ 错误: ${parsed.error}`;
                } else if (parsed.content) {
                  accumulated += parsed.content;
                }
              } catch {
                // Skip
              }
            }
          }

          setStrategy(accumulated);
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "未知错误";
        setStrategy(`❌ 策略分析出错: ${errorMsg}，请稍后重试。`);
      } finally {
        setIsLoading(false);
      }
    },
    [gameState, customQuestion, gameName]
  );

  // Auto-fetch when external question changes
  useEffect(() => {
    if (externalQuestion && externalQuestion !== prevQuestionRef.current) {
      prevQuestionRef.current = externalQuestion;
      fetchStrategy(externalQuestion);
    }
  }, [externalQuestion, fetchStrategy]);

  return (
    <Card className="flex flex-col h-full border-border/60 bg-card/80 backdrop-blur-sm">
      <div className="px-4 py-3 border-b border-border/40">
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <span className="text-primary">♟</span>
          AI 策略建议
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          基于当前局势和规则，获取行动建议
        </p>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {strategy ? (
          <div className="prose prose-sm max-w-none">
            <div className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90">
              {strategy}
            </div>
          </div>
        ) : isLoading ? (
          <div className="flex items-center justify-center h-32">
            <div className="flex items-center gap-2 text-muted-foreground">
              <span className="animate-pulse">●</span>
              <span className="animate-pulse delay-100">●</span>
              <span className="animate-pulse delay-200">●</span>
              <span className="text-sm ml-1">分析局势中...</span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-32 text-center">
            <div className="text-3xl mb-2 opacity-30">♟</div>
            <p className="text-sm text-muted-foreground">
              点击下方按钮获取策略建议
            </p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              AI 将基于当前游戏状态和规则书给出分析
            </p>
          </div>
        )}
      </div>

      <div className="px-4 py-3 border-t border-border/40 space-y-2">
        <div className="flex gap-2">
          <Textarea
            value={customQuestion}
            onChange={(e) => setCustomQuestion(e.target.value)}
            placeholder="自定义问题（可选）..."
            className="min-h-[36px] max-h-[80px] resize-none text-sm"
            rows={1}
            disabled={isLoading}
          />
          <Button
            onClick={() => fetchStrategy()}
            disabled={isLoading}
            className="shrink-0 px-4"
          >
            {isLoading ? "..." : "分析"}
          </Button>
        </div>
        <div className="flex gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="text-xs h-7"
            onClick={() => fetchStrategy("当前回合我该采取什么行动？")}
            disabled={isLoading}
          >
            行动建议
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-xs h-7"
            onClick={() => fetchStrategy("当前局势有哪些风险？")}
            disabled={isLoading}
          >
            风险分析
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="text-xs h-7"
            onClick={() => fetchStrategy("分析当前各玩家的优劣势")}
            disabled={isLoading}
          >
            局势对比
          </Button>
        </div>
      </div>
    </Card>
  );
}
