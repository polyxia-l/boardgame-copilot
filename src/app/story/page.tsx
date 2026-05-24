"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  BookOpen,
  RefreshCw,
  Trash2,
  Users,
  Globe,
  CalendarDays,
  ScrollText,
  Sparkles,
  Loader2,
  ChevronRight,
  Save,
  AlertTriangle,
  Lightbulb,
} from "lucide-react";
import type { StorySave, StoryEntry, GameState, PlayerChoice } from "@/lib/types";
import {
  loadStorySave,
  persistStorySave,
  createDefaultStorySave,
  addPlayerChoice,
  addImportantEvent,
  updateCharacter,
  updateWorldState,
  setCurrentChapter,
  updateStorySummary,
  deleteStorySave,
} from "@/lib/story-save";

export default function StoryPage() {
  const [save, setSave] = useState<StorySave | null>(null);
  const [loading, setLoading] = useState(false);
  const [generatingMode, setGeneratingMode] = useState<string | null>(null);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [currentGame, setCurrentGame] = useState<string>("");
  const [choiceInput, setChoiceInput] = useState("");
  const [chapterInput, setChapterInput] = useState("");
  const [worldKey, setWorldKey] = useState("");
  const [worldValue, setWorldValue] = useState("");
  const [charName, setCharName] = useState("");
  const [charFaction, setCharFaction] = useState("");
  const [charDesc, setCharDesc] = useState("");
  const [showSummary, setShowSummary] = useState(false);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const storyEndRef = useRef<HTMLDivElement>(null);

  // Load save from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem("boardgame-state");
      let parsedGameState: GameState | null = null;
      let parsedGameName = "";

      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.gameState && typeof parsed.currentGame === "string") {
          parsedGameState = parsed.gameState as GameState;
          parsedGameName = parsed.currentGame;
        } else if (parsed.players && parsed.configId) {
          parsedGameState = parsed as GameState;
          parsedGameName =
            localStorage.getItem("boardgame-currentGame") || parsed.gameName || "未知游戏";
        }
      }

      if (parsedGameState) {
        setGameState(parsedGameState);
        setCurrentGame(parsedGameName || parsedGameState.gameName);
        const existing = loadStorySave(parsedGameState.configId);
        if (existing) {
          setSave(existing);
        } else {
          const fresh = createDefaultStorySave(
            parsedGameState.configId,
            parsedGameName || parsedGameState.gameName
          );
          fresh.storyHistory = parsedGameState.story.entries.map((e) => ({ ...e }));
          setSave(fresh);
          persistStorySave(fresh);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  // Auto-scroll to bottom when new entries added
  useEffect(() => {
    if (save && save.storyHistory.length > 0) {
      storyEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [save?.storyHistory.length]);

  const generateStory = useCallback(
    async (mode: "intro" | "progress" | "choice", playerChoiceText?: string) => {
      if (!save || !gameState || loading) return;
      setLoading(true);
      setGeneratingMode(mode);

      try {
        const res = await fetch("/api/story", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameName: currentGame || save.gameName,
            gameState,
            storySave: save,
            mode,
            playerChoice: playerChoiceText,
          }),
        });

        const reader = res.body?.getReader();
        if (!reader) {
          setLoading(false);
          setGeneratingMode(null);
          return;
        }

        let content = "";
        const decoder = new TextDecoder();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n").filter((l) => l.startsWith("data: "));
          for (const line of lines) {
            const chunk = line.slice(6).trim();
            if (chunk === "[DONE]") continue;
            content += chunk;
          }
        }

        if (content.trim()) {
          const newEntry: StoryEntry = {
            type: mode === "intro" ? "intro" : "progress",
            content: content.trim(),
            timestamp: Date.now(),
            round: gameState?.currentRound ?? 0,
            phase: gameState?.phase ?? "",
          };

          const updatedSave: StorySave = {
            ...save,
            storyHistory: [...save.storyHistory, newEntry],
            lastUpdated: Date.now(),
          };

          setSave(updatedSave);
          persistStorySave(updatedSave);

          // Also sync back to game state
          if (gameState) {
            const updatedGameState: GameState = {
              ...gameState,
              story: {
                ...gameState.story,
                entries: [...gameState.story.entries, newEntry],
              },
            };
            localStorage.setItem(
              "boardgame-state",
              JSON.stringify({ gameState: updatedGameState, currentGame })
            );
          }
        }
      } catch (e) {
        console.error("Generate story failed:", e);
      } finally {
        setLoading(false);
        setGeneratingMode(null);
      }
    },
    [save, gameState, loading, currentGame]
  );

  const handlePlayerChoice = useCallback(
    (description: string) => {
      if (!save || !gameState) return;
      const choice: PlayerChoice = {
        id: `choice_${Date.now()}`,
        description,
        consequence: "待生成...",
        timestamp: Date.now(),
        round: gameState.currentRound,
      };
      const updated = addPlayerChoice(save, choice);
      setSave(updated);
      generateStory("choice", description);
    },
    [save, gameState, generateStory]
  );

  const handleAddEvent = useCallback(
    (event: string) => {
      if (!save) return;
      const updated = addImportantEvent(save, event);
      setSave(updated);
    },
    [save]
  );

  const handleSetChapter = useCallback(() => {
    if (!save || !chapterInput.trim()) return;
    const updated = setCurrentChapter(save, chapterInput.trim());
    setSave(updated);
    setChapterInput("");
  }, [save, chapterInput]);

  const handleUpdateWorldState = useCallback(() => {
    if (!save || !worldKey.trim()) return;
    const updated = updateWorldState(save, worldKey.trim(), worldValue.trim());
    setSave(updated);
    setWorldKey("");
    setWorldValue("");
  }, [save, worldKey, worldValue]);

  const handleAddCharacter = useCallback(() => {
    if (!save || !charName.trim()) return;
    const updated = updateCharacter(save, {
      name: charName.trim(),
      description: charDesc.trim() || `角色 ${charName.trim()}`,
      alive: true,
      faction: charFaction.trim() || undefined,
      relationship: {},
      attributes: {},
    });
    setSave(updated);
    setCharName("");
    setCharFaction("");
    setCharDesc("");
  }, [save, charName, charFaction, charDesc]);

  const handleMarkDead = useCallback(
    (name: string) => {
      if (!save) return;
      const char = save.characters[name];
      if (!char) return;
      const updated = updateCharacter(save, { ...char, alive: false });
      setSave(updated);
      handleAddEvent(`${name} 死亡`);
    },
    [save, handleAddEvent]
  );

  const handleGenerateSummary = useCallback(async () => {
    if (!save || summaryLoading) return;
    setSummaryLoading(true);
    try {
      const res = await fetch("/api/story/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storySave: save }),
      });
      const data = await res.json();
      if (data.summary && Array.isArray(data.summary)) {
        const updated = updateStorySummary(save, data.summary);
        setSave(updated);
      }
    } catch (e) {
      console.error("Summary generation failed:", e);
    } finally {
      setSummaryLoading(false);
    }
  }, [save, summaryLoading]);

  const handleDeleteSave = useCallback(() => {
    if (!save) return;
    if (confirm(`确定要删除《${save.gameName}》的故事存档吗？此操作不可恢复。`)) {
      deleteStorySave(save.gameId);
      setSave(null);
    }
  }, [save]);

  const handleExportSave = useCallback(() => {
    if (!save) return;
    const blob = new Blob([JSON.stringify(save, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `story-save-${save.gameId}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [save]);

  const handleImportSave = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const imported = JSON.parse(e.target?.result as string) as StorySave;
        if (imported.gameId && imported.gameName) {
          persistStorySave(imported);
          setSave(imported);
        }
      } catch {
        alert("导入失败：文件格式不正确");
      }
    };
    reader.readAsText(file);
  }, []);

  if (!save) {
    return (
      <div className="min-h-screen bg-warm-off-white flex flex-col items-center justify-center p-6">
        <BookOpen className="w-12 h-12 text-muted-foreground mb-4" />
        <h1 className="text-2xl font-serif text-foreground mb-2">还没有故事存档</h1>
        <p className="text-sm text-muted-foreground max-w-md text-center mb-6">
          回到主页面选择一个桌游并开启故事模式后，AI 会根据游戏状态为你编织一段独特的冒险。
        </p>
        <Link href="/">
          <Button variant="outline" className="gap-2">
            <ArrowLeft className="w-4 h-4" />
            返回主页面
          </Button>
        </Link>
      </div>
    );
  }

  const aliveCharacters = Object.values(save.characters).filter((c) => c.alive);
  const deadCharacters = Object.values(save.characters).filter((c) => !c.alive);

  return (
    <div className="min-h-screen bg-warm-off-white">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-warm-off-white/95 backdrop-blur-sm border-b border-amber-200/60">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="sm" className="gap-1.5 h-8">
                <ArrowLeft className="w-4 h-4" />
                返回
              </Button>
            </Link>
            <h1 className="text-lg font-serif text-foreground">{save.gameName} — 故事模式</h1>
            <Badge variant="outline" className="text-xs">
              {save.currentChapter}
            </Badge>
          </div>
          <div className="flex items-center gap-2">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1 h-8 text-muted-foreground">
                  <Save className="w-3.5 h-3.5" />
                  存档
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>存档管理</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 py-2">
                  <Button variant="outline" className="w-full gap-2" onClick={handleExportSave}>
                    <Save className="w-4 h-4" />
                    导出存档 (JSON)
                  </Button>
                  <label className="flex items-center justify-center w-full h-9 px-4 rounded-md border border-input bg-background text-sm font-medium cursor-pointer hover:bg-accent transition-colors gap-2">
                    <Save className="w-4 h-4" />
                    导入存档
                    <input
                      type="file"
                      accept=".json"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleImportSave(e.target.files[0])}
                    />
                  </label>
                  <Separator />
                  <Button
                    variant="destructive"
                    className="w-full gap-2"
                    onClick={handleDeleteSave}
                  >
                    <Trash2 className="w-4 h-4" />
                    删除存档
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left sidebar: World state, characters, events */}
        <div className="lg:col-span-1 space-y-4">
          {/* World State */}
          <Card className="bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-amber-600" />
                世界状态
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {Object.keys(save.worldState).length === 0 ? (
                <p className="text-xs text-muted-foreground">暂无世界状态记录</p>
              ) : (
                <div className="space-y-1.5">
                  {Object.entries(save.worldState).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{k}</span>
                      <span className="font-medium">{String(v)}</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="状态名"
                  value={worldKey}
                  onChange={(e) => setWorldKey(e.target.value)}
                  className="flex-1 h-8 px-2 text-xs rounded-md border border-input bg-background"
                />
                <input
                  type="text"
                  placeholder="值"
                  value={worldValue}
                  onChange={(e) => setWorldValue(e.target.value)}
                  className="flex-1 h-8 px-2 text-xs rounded-md border border-input bg-background"
                />
                <Button size="sm" className="h-8 px-2 text-xs" onClick={handleUpdateWorldState}>
                  添加
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Characters */}
          <Card className="bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <Users className="w-4 h-4 text-amber-600" />
                角色 ({aliveCharacters.length} 存活 / {deadCharacters.length} 死亡)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {aliveCharacters.length === 0 && deadCharacters.length === 0 ? (
                <p className="text-xs text-muted-foreground">暂无角色记录</p>
              ) : (
                <div className="space-y-1.5">
                  {aliveCharacters.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between text-xs py-1 px-2 rounded bg-green-50/50"
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="font-medium">{c.name}</span>
                        {c.faction && (
                          <Badge variant="secondary" className="text-[10px] h-4 px-1">
                            {c.faction}
                          </Badge>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-5 px-1.5 text-[10px] text-red-500 hover:text-red-600"
                        onClick={() => handleMarkDead(c.name)}
                      >
                        死亡
                      </Button>
                    </div>
                  ))}
                  {deadCharacters.map((c) => (
                    <div
                      key={c.name}
                      className="flex items-center justify-between text-xs py-1 px-2 rounded bg-red-50/50 opacity-60"
                    >
                      <span className="font-medium line-through">{c.name}</span>
                      <span className="text-red-500 text-[10px]">已死亡</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="space-y-2">
                <input
                  type="text"
                  placeholder="角色名"
                  value={charName}
                  onChange={(e) => setCharName(e.target.value)}
                  className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background"
                />
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="阵营（可选）"
                    value={charFaction}
                    onChange={(e) => setCharFaction(e.target.value)}
                    className="flex-1 h-8 px-2 text-xs rounded-md border border-input bg-background"
                  />
                  <Button size="sm" className="h-8 px-2 text-xs" onClick={handleAddCharacter}>
                    添加角色
                  </Button>
                </div>
                <input
                  type="text"
                  placeholder="描述（可选）"
                  value={charDesc}
                  onChange={(e) => setCharDesc(e.target.value)}
                  className="w-full h-8 px-2 text-xs rounded-md border border-input bg-background"
                />
              </div>
            </CardContent>
          </Card>

          {/* Important Events */}
          <Card className="bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <CalendarDays className="w-4 h-4 text-amber-600" />
                重要事件 ({save.importantEvents.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {save.importantEvents.length === 0 ? (
                <p className="text-xs text-muted-foreground">暂无重要事件</p>
              ) : (
                <div className="space-y-1">
                  {save.importantEvents.map((e, i) => (
                    <div key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                      <ChevronRight className="w-3 h-3 shrink-0 mt-0.5 text-amber-500" />
                      {e}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Story Summary */}
          <Card className="bg-card/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <ScrollText className="w-4 h-4 text-amber-600" />
                故事摘要
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {save.storySummary.length === 0 ? (
                <p className="text-xs text-muted-foreground">暂无摘要</p>
              ) : (
                <div className="space-y-1">
                  {save.storySummary.map((s, i) => (
                    <div key={i} className="text-xs text-muted-foreground flex items-start gap-1">
                      <Sparkles className="w-3 h-3 shrink-0 mt-0.5 text-amber-500" />
                      {s}
                    </div>
                  ))}
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                className="w-full gap-1 text-xs h-8"
                onClick={handleGenerateSummary}
                disabled={summaryLoading || save.storyHistory.length < 5}
              >
                {summaryLoading ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {summaryLoading ? "生成中..." : "生成摘要"}
              </Button>
              {save.storyHistory.length < 5 && (
                <p className="text-[10px] text-muted-foreground text-center">
                  至少5条故事后可生成摘要
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Main story area */}
        <div className="lg:col-span-2 space-y-4">
          {/* Chapter selector */}
          <Card className="bg-card/60">
            <CardContent className="py-3 flex items-center gap-3">
              <CalendarDays className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-sm text-muted-foreground shrink-0">当前章节:</span>
              <input
                type="text"
                value={chapterInput || save.currentChapter}
                onChange={(e) => setChapterInput(e.target.value)}
                onBlur={handleSetChapter}
                onKeyDown={(e) => e.key === "Enter" && handleSetChapter()}
                className="flex-1 h-8 px-2 text-sm rounded-md border border-input bg-background"
              />
            </CardContent>
          </Card>

          {/* Story history */}
          <Card className="bg-card/60 min-h-[400px]">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-amber-600" />
                故事历程 ({save.storyHistory.length} 条)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {save.storyHistory.length === 0 ? (
                <div className="text-center py-12 space-y-3">
                  <Lightbulb className="w-8 h-8 text-muted-foreground mx-auto" />
                  <p className="text-sm text-muted-foreground">故事还未开始</p>
                  <Button
                    onClick={() => generateStory("intro")}
                    disabled={loading}
                    className="gap-2"
                  >
                    {loading && generatingMode === "intro" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    生成导入故事
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
                  {save.storyHistory.map((entry, index) => (
                    <div key={entry.timestamp + index} className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={entry.type === "intro" ? "default" : "secondary"}
                          className="text-[10px] h-4 px-1.5"
                        >
                          {entry.type === "intro" ? "导入" : "进展"}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {new Date(entry.timestamp).toLocaleString("zh-CN", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      <p className="text-sm leading-relaxed text-foreground whitespace-pre-wrap">
                        {entry.content}
                      </p>
                      {index < save.storyHistory.length - 1 && (
                        <Separator className="mt-3" />
                      )}
                    </div>
                  ))}
                  <div ref={storyEndRef} />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Player choices */}
          {save.storyHistory.length > 0 && (
            <Card className="bg-card/60">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  做出选择
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Textarea
                  placeholder="描述你的选择...（例如：帮助曹操、背叛盟友、探索未知区域）"
                  value={choiceInput}
                  onChange={(e) => setChoiceInput(e.target.value)}
                  className="min-h-[60px] text-sm"
                />
                <div className="flex gap-2 flex-wrap">
                  <Button
                    onClick={() => {
                      if (choiceInput.trim()) {
                        handlePlayerChoice(choiceInput.trim());
                        setChoiceInput("");
                      }
                    }}
                    disabled={loading || !choiceInput.trim()}
                    className="gap-2"
                  >
                    {loading && generatingMode === "choice" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ChevronRight className="w-4 h-4" />
                    )}
                    确认选择
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => generateStory("progress")}
                    disabled={loading}
                    className="gap-2"
                  >
                    {loading && generatingMode === "progress" ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    续写故事
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
