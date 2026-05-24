"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import Link from "next/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChatPanel } from "@/components/chat-panel";
import { GameSelector } from "@/components/game-selector";
import { GameStatePanel } from "@/components/game-state-panel";
import { StrategyPanel } from "@/components/strategy-panel";
import { BookOpen } from "lucide-react";
import type { GameState, GameConfig, StorySave, StoryEntry } from "@/lib/types";
import { findGameConfig, buildDefaultGameState } from "@/lib/types";
import {
  loadStorySave,
  persistStorySave,
  createDefaultStorySave,
  buildStorySaveFromGameState,
  updateWorldState,
  updateStorySummary,
  needsSummaryCompression,
} from "@/lib/story-save";

export default function Home() {
  const [gameState, setGameState] = useState<GameState>(buildDefaultGameState(findGameConfig("卡坦岛")));
  const [strategyQuestion, setStrategyQuestion] = useState<string>();
  const [activeTab, setActiveTab] = useState("chat");
  const [currentGame, setCurrentGame] = useState("卡坦岛");
  const [rulesSources, setRulesSources] = useState<{ title: string; url: string }[]>([]);
  const [dynamicConfig, setDynamicConfig] = useState<GameConfig | null>(null);

  const handleGameChange = useCallback((name: string) => {
    setCurrentGame(name);
    setDynamicConfig(null);
    const config = findGameConfig(name);
    const newState = buildDefaultGameState(config);
    setGameState(newState);
    prevGameRef.current = null;
    // Load or create story save for this game
    const existingSave = loadStorySave(newState.configId);
    storySaveRef.current = existingSave || createDefaultStorySave(newState.configId, name);
  }, []);

  const handleRulesLoaded = useCallback(
    (gameName: string, sources: { title: string; url: string }[]) => {
      setRulesSources(sources);
      // 不修改 currentGame/gameState/dynamicConfig，这些由 handleGameChange / handleDynamicConfig 管理
    },
    []
  );

  const handleDynamicConfig = useCallback((config: GameConfig) => {
    setDynamicConfig(config);
    setCurrentGame(config.name);
    const newState = buildDefaultGameState(config);
    setGameState(newState);
    prevGameRef.current = null;
    const existingSave = loadStorySave(newState.configId);
    storySaveRef.current = existingSave || createDefaultStorySave(newState.configId, config.name);
  }, []);

  const handleStrategyRequest = useCallback((question: string) => {
    setStrategyQuestion(question);
    setActiveTab("strategy");
  }, []);

  // Story generation refs
  const prevGameRef = useRef<GameState | null>(null);
  const storyTimerRef = useRef<NodeJS.Timeout | null>(null);
  const storySaveRef = useRef<StorySave | null>(null);
  const summaryTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Init story save on mount
  useEffect(() => {
    const existing = loadStorySave(gameState.configId);
    storySaveRef.current = existing || createDefaultStorySave(gameState.configId, gameState.gameName);
  }, []);

  // Save state to localStorage for story page sync
  useEffect(() => {
    try {
      localStorage.setItem(
        "boardgame-state",
        JSON.stringify({ gameState, currentGame })
      );
    } catch {
      // ignore
    }
  }, [gameState, currentGame]);

  // Story mode: auto-generate on state changes
  useEffect(() => {
    if (!gameState.story.enabled) {
      if (storyTimerRef.current) {
        clearTimeout(storyTimerRef.current);
        storyTimerRef.current = null;
      }
      return;
    }
    if (gameState.story.loading) return;

    // Ensure story save exists
    if (!storySaveRef.current || storySaveRef.current.gameId !== gameState.configId) {
      const existing = loadStorySave(gameState.configId);
      storySaveRef.current = existing || createDefaultStorySave(gameState.configId, gameState.gameName);
    }

    // Sync world state from game changes
    const save = storySaveRef.current;
    if (save) {
      save.worldState = {
        ...save.worldState,
        round: gameState.currentRound,
        phase: gameState.phase,
        ...gameState.globalFields,
      };
      // Sync players as characters if not already present
      gameState.players.forEach((p) => {
        if (!save.characters[p.name]) {
          save.characters[p.name] = {
            name: p.name,
            description: `玩家 ${p.name}`,
            alive: true,
            relationship: {},
            attributes: { ...p.fields },
          };
        }
      });
    }

    const prev = prevGameRef.current;

    // First time enable or game switch -> intro story
    if (!prev || gameState.configId !== prev.configId) {
      if (gameState.story.entries.length === 0) {
        prevGameRef.current = gameState;
        generateStory("intro");
        return;
      }
    }

    // Detect substantive changes
    if (prev && gameState.configId === prev.configId) {
      const hasChange =
        JSON.stringify(prev.players) !== JSON.stringify(gameState.players) ||
        JSON.stringify(prev.globalFields) !== JSON.stringify(gameState.globalFields) ||
        prev.phase !== gameState.phase ||
        prev.currentRound !== gameState.currentRound;

      if (hasChange && gameState.story.entries.length > 0) {
        if (storyTimerRef.current) clearTimeout(storyTimerRef.current);
        prevGameRef.current = gameState;
        storyTimerRef.current = setTimeout(() => {
          storyTimerRef.current = null;
          generateStory("progress");
        }, 600);
        return () => {
          if (storyTimerRef.current) clearTimeout(storyTimerRef.current);
        };
      }
    }

    prevGameRef.current = gameState;

    // Auto summary generation when history gets long
    if (save && needsSummaryCompression(save) && !summaryTimerRef.current) {
      summaryTimerRef.current = setTimeout(() => {
        summaryTimerRef.current = null;
        generateSummary(save);
      }, 2000);
    }

    async function generateStory(mode: "intro" | "progress") {
      const storySave = storySaveRef.current;
      if (!storySave) return;

      setGameState((prev) => ({
        ...prev,
        story: { ...prev.story, loading: true },
      }));
      try {
        const response = await fetch("/api/story", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameName: gameState.gameName,
            gameState,
            storySave,
            mode,
          }),
        });

        const reader = response.body?.getReader();
        if (!reader) {
          setGameState((prev) => ({
            ...prev,
            story: { ...prev.story, loading: false },
          }));
          return;
        }

        const decoder = new TextDecoder();
        let content = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") break;
              content += data;
            }
          }
        }

        const newEntry: StoryEntry = {
          type: mode,
          content,
          timestamp: Date.now(),
          round: gameState.currentRound,
          phase: gameState.phase,
        };

        setGameState((prev) => ({
          ...prev,
          story: {
            ...prev.story,
            loading: false,
            entries: [...prev.story.entries, newEntry],
          },
        }));

        // Update story save
        storySave.storyHistory = [...storySave.storyHistory, newEntry];
        storySave.lastUpdated = Date.now();
        persistStorySave(storySave);
      } catch {
        setGameState((prev) => ({
          ...prev,
          story: { ...prev.story, loading: false },
        }));
      }
    }

    async function generateSummary(save: typeof storySaveRef.current) {
      if (!save) return;
      try {
        const res = await fetch("/api/story/summary", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ storySave: save }),
        });
        const data = await res.json();
        if (data.summary && Array.isArray(data.summary)) {
          updateStorySummary(save, data.summary);
        }
      } catch (e) {
        console.error("Auto summary failed:", e);
      }
    }
  }, [gameState]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/40 bg-card/60 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-4 py-2 sm:py-3 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-primary/10 flex items-center justify-center text-base sm:text-lg">
              🎲
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                AI 桌游副官
              </h1>
              <p className="text-[10px] sm:text-xs text-muted-foreground hidden sm:block">
                智能规则搜索 · 状态记录 · 策略建议
              </p>
            </div>
          </div>
          {/* Desktop meta */}
          <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
            <span className="bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
              {currentGame}
            </span>
            {dynamicConfig && (
              <span className="bg-amber-500/10 text-amber-600 px-2 py-0.5 rounded-full font-medium text-[10px]">
                自定义模板
              </span>
            )}
            {rulesSources.length > 0 && (
              <span className="text-muted-foreground/60">
                {rulesSources.length} 个规则来源
              </span>
            )}
            <span className="text-muted-foreground/40">|</span>
            <span>
              {gameState.configId !== "generic"
                ? `${gameState.currentRound}/${gameState.maxRounds < 99 ? gameState.maxRounds : "∞"} 回合`
                : `第 ${gameState.currentRound} 回合`}
            </span>
            <Link
              href="/story"
              className="ml-1 inline-flex items-center gap-1 text-amber-700 hover:text-amber-800 transition-colors font-medium"
              title="沉浸式故事"
            >
              <BookOpen className="w-3.5 h-3.5" />
              故事
              {gameState.story.entries.length > 0 && (
                <span className="bg-amber-100 text-amber-700 text-[10px] px-1.5 py-0 rounded-full">
                  {gameState.story.entries.length}
                </span>
              )}
            </Link>
            <span className="text-muted-foreground/40">|</span>
            <span>
              {gameState.players.length} 名玩家
            </span>
          </div>

          {/* Mobile meta */}
          <div className="flex sm:hidden items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-medium">
              {currentGame}
            </span>
            <Link
              href="/story"
              className="inline-flex items-center gap-0.5 text-amber-700 hover:text-amber-800 transition-colors"
              title="沉浸式故事"
            >
              <BookOpen className="w-3 h-3" />
              {gameState.story.entries.length > 0 && (
                <span className="bg-amber-100 text-amber-700 px-1 py-0 rounded-full">
                  {gameState.story.entries.length}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Desktop layout: 3 columns */}
      <div className="hidden lg:block">
        <div className="max-w-[1600px] mx-auto p-3 lg:p-4">
          <div className="grid grid-cols-12 gap-3 lg:gap-4" style={{ minHeight: "calc(100vh - 76px)" }}>
            {/* Left column: Game selector + Chat */}
            <div className="col-span-4 flex flex-col gap-4">
              <div className="shrink-0">
                <GameSelector
                  currentGame={currentGame}
                  onGameChange={handleGameChange}
                  onRulesLoaded={handleRulesLoaded}
                  onDynamicConfig={handleDynamicConfig}
                />
              </div>
              <div className="flex-1 min-h-0">
                <ChatPanel gameName={currentGame} gameState={gameState} onStrategyRequest={handleStrategyRequest} />
              </div>
            </div>

            {/* Middle column: Game state */}
            <div className="col-span-4">
              <GameStatePanel 
                  key={dynamicConfig?.id || gameState.configId}
                  gameState={gameState} 
                  onGameStateChange={setGameState} 
                  externalConfig={dynamicConfig || undefined} 
                />
            </div>

            {/* Right column: Strategy */}
            <div className="col-span-4">
              <StrategyPanel gameState={gameState} gameName={currentGame} question={strategyQuestion} />
            </div>
          </div>
        </div>
      </div>

      {/* Tablet layout: 2 columns */}
      <div className="hidden md:block lg:hidden">
        <div className="max-w-[1200px] mx-auto p-3">
          <div className="grid grid-cols-2 gap-3" style={{ minHeight: "calc(100vh - 72px)" }}>
            {/* Left: Selector + Chat */}
            <div className="flex flex-col gap-3">
              <div className="shrink-0">
                <GameSelector
                  currentGame={currentGame}
                  onGameChange={handleGameChange}
                  onRulesLoaded={handleRulesLoaded}
                  onDynamicConfig={handleDynamicConfig}
                />
              </div>
              <div className="flex-1 min-h-0">
                <ChatPanel gameName={currentGame} gameState={gameState} onStrategyRequest={handleStrategyRequest} />
              </div>
            </div>
            {/* Right: Game state + Strategy */}
            <div className="flex flex-col gap-3">
              <div className="flex-1 min-h-0">
                <GameStatePanel 
                  key={dynamicConfig?.id || gameState.configId}
                  gameState={gameState} 
                  onGameStateChange={setGameState} 
                  externalConfig={dynamicConfig || undefined} 
                />
              </div>
              <div className="flex-1 min-h-0">
                <StrategyPanel gameState={gameState} gameName={currentGame} question={strategyQuestion} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile layout: Tabs */}
      <div className="block md:hidden">
        <div className="p-2 sm:p-3" style={{ minHeight: "calc(100vh - 68px)" }}>
          <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full">
            <TabsList className="w-full grid grid-cols-3 mb-2 sm:mb-3 h-8 sm:h-9">
              <TabsTrigger value="chat" className="text-[10px] sm:text-xs px-1 sm:px-3">
                📖 规则
              </TabsTrigger>
              <TabsTrigger value="state" className="text-[10px] sm:text-xs px-1 sm:px-3">
                ⚔️ 状态
              </TabsTrigger>
              <TabsTrigger value="strategy" className="text-[10px] sm:text-xs px-1 sm:px-3">
                ♟ 策略
              </TabsTrigger>
            </TabsList>

            <TabsContent value="chat" className="mt-0">
              <div className="space-y-2 sm:space-y-3">
                <GameSelector
                  currentGame={currentGame}
                  onGameChange={handleGameChange}
                  onRulesLoaded={handleRulesLoaded}
                  onDynamicConfig={handleDynamicConfig}
                />
                <div style={{ height: "calc(100vh - 180px)" }}>
                  <ChatPanel gameName={currentGame} gameState={gameState} onStrategyRequest={handleStrategyRequest} />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="state" className="mt-0">
              <div style={{ height: "calc(100vh - 130px)" }}>
                <GameStatePanel 
                  key={dynamicConfig?.id || gameState.configId}
                  gameState={gameState} 
                  onGameStateChange={setGameState} 
                  externalConfig={dynamicConfig || undefined} 
                />
              </div>
            </TabsContent>

            <TabsContent value="strategy" className="mt-0">
              <div style={{ height: "calc(100vh - 130px)" }}>
                <StrategyPanel gameState={gameState} gameName={currentGame} question={strategyQuestion} />
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
