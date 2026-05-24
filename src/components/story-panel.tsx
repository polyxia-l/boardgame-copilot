"use client";

import { ScrollArea } from "@/components/ui/scroll-area";
import { BookOpen, Loader2 } from "lucide-react";
import type { StoryEntry } from "@/lib/types";

interface StoryPanelProps {
  entries: StoryEntry[];
  loading?: boolean;
  gameName: string;
}

export function StoryPanel({ entries, loading, gameName }: StoryPanelProps) {
  return (
    <div className="flex flex-col h-full">
      <div className="px-4 py-3 border-b border-border/40 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">故事还在继续</span>
        </div>
        {loading && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="w-3 h-3 animate-spin" />
            <span>正在书写...</span>
          </div>
        )}
      </div>

      <ScrollArea className="flex-1 px-4 py-3">
        {entries.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm space-y-2">
            <BookOpen className="w-8 h-8 mx-auto opacity-30" />
            <p>尚未开启故事模式</p>
            <p className="text-xs opacity-60">
              在游戏状态面板中打开开关，<br />AI 将根据规则背景为你编织叙事
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {entries.map((entry, idx) => (
              <div key={idx} className="relative">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-mono text-muted-foreground/50 uppercase tracking-wider">
                    {entry.type === "intro" ? "序章" : `第 ${entry.round} 回合 · ${entry.phase}`}
                  </span>
                  <span className="text-[10px] text-muted-foreground/30">
                    {new Date(entry.timestamp).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
                <p
                  className={`text-sm leading-relaxed ${
                    entry.type === "intro"
                      ? "text-foreground/90 italic"
                      : "text-foreground/80"
                  }`}
                >
                  {entry.content}
                </p>
                {idx < entries.length - 1 && (
                  <div className="mt-3 border-b border-border/20" />
                )}
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
