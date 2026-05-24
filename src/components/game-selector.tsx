"use client";

import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { POPULAR_GAMES, GAME_CONFIGS, GAME_NAME_TO_ID, type GameConfig } from "@/lib/types";

interface GameSelectorProps {
  currentGame: string;
  onGameChange: (name: string) => void;
  onRulesLoaded: (gameName: string, sources: { title: string; url: string }[]) => void;
  onDynamicConfig?: (config: GameConfig) => void;
}

export function GameSelector({ currentGame, onGameChange, onRulesLoaded, onDynamicConfig }: GameSelectorProps) {
  const [inputValue, setInputValue] = useState(currentGame === "通用桌游" ? "" : currentGame);
  const [isLoading, setIsLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [loadedGames, setLoadedGames] = useState<
    { name: string; sources: number; chunks: number; time: string }[]
  >([]);
  const [uploadMode, setUploadMode] = useState<"search" | "upload">("search");
  const [uploadStatus, setUploadStatus] = useState<"idle" | "uploading" | "parsing" | "ready" | "error">("idle");
  const [uploadMessage, setUploadMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchRules = useCallback(
    async (name: string) => {
      if (!name.trim() || isLoading) return;

      setIsLoading(true);
      setStatus("loading");
      setStatusMessage(`正在搜索 "${name}" 的规则...`);
      onGameChange(name);

      try {
        const response = await fetch("/api/fetch-rules", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gameName: name.trim() }),
        });

        const result = await response.json();

        if (result.success) {
          setStatus("success");
          setStatusMessage(result.message);
          setLoadedGames((prev) => {
            const filtered = prev.filter((g) => g.name !== name);
            return [
              ...filtered,
              {
                name,
                sources: result.sourceCount,
                chunks: result.chunkCount,
                time: new Date().toLocaleTimeString("zh-CN", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
            ];
          });
          onRulesLoaded(name, result.sources || []);
        } else {
          setStatus("error");
          setStatusMessage(result.message || `搜索 "${name}" 的规则失败`);
        }
      } catch (error) {
        setStatus("error");
        setStatusMessage(error instanceof Error ? error.message : "网络错误");
      } finally {
        setIsLoading(false);
      }
    },
    [isLoading, onGameChange, onRulesLoaded]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") {
        fetchRules(inputValue);
      }
    },
    [fetchRules, inputValue]
  );

  const handleGameSelect = useCallback(
    (name: string) => {
      setInputValue(name);
      fetchRules(name);
    },
    [fetchRules]
  );

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setUploadStatus("uploading");
      setUploadMessage(`正在上传 "${file.name}"...`);

      try {
        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        const result = await response.json();

        if (result.success && result.dynamicConfig) {
          setUploadStatus("ready");
          setUploadMessage(
            `"${result.fileName}" 已解析！识别为《${result.gameName}》，生成 ${result.dynamicConfig.playerTemplate.fields.length} 个玩家字段 + ${result.dynamicConfig.globalFields.length} 个全局字段`
          );

          // Notify parent with dynamic config
          if (onDynamicConfig) {
            onDynamicConfig(result.dynamicConfig as GameConfig);
          }

          // Also add to loaded games list
          setLoadedGames((prev) => {
            const filtered = prev.filter((g) => g.name !== result.gameName);
            return [
              ...filtered,
              {
                name: result.gameName,
                sources: 1,
                chunks: result.chunkCount || 0,
                time: new Date().toLocaleTimeString("zh-CN", {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              },
            ];
          });

          // 上传成功：通过 onDynamicConfig 已完整设置游戏状态和配置
          // 不再调用 onGameChange，避免 handleGameChange 用 generic 配置覆盖动态状态
          // 但仍需要通知规则已加载
          onRulesLoaded(result.gameName, [
            { title: result.fileName, url: "本地上传" },
          ]);
        } else if (result.success) {
          setUploadStatus("ready");
          setUploadMessage(result.message || `"${result.fileName}" 已上传`);
        } else {
          setUploadStatus("error");
          setUploadMessage(result.message || "上传失败");
        }
      } catch (error) {
        setUploadStatus("error");
        setUploadMessage(error instanceof Error ? error.message : "上传失败");
      }

      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    },
    [onDynamicConfig, onGameChange, onRulesLoaded]
  );

  return (
    <Card className="border-border/60 bg-card/80 backdrop-blur-sm">
      <div className="px-4 py-3 border-b border-border/40">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">选择桌游</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              {uploadMode === "search"
                ? "输入桌游名称或点击热门桌游，自动搜索规则"
                : "上传规则书 PDF/TXT，AI 自动解析并生成状态模板"}
            </p>
          </div>
          <div className="flex bg-muted/60 rounded-md p-0.5">
            <button
              onClick={() => setUploadMode("search")}
              className={`px-2.5 py-1 text-xs rounded transition-colors ${
                uploadMode === "search"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              搜索规则
            </button>
            <button
              onClick={() => setUploadMode("upload")}
              className={`px-2.5 py-1 text-xs rounded transition-colors ${
                uploadMode === "upload"
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              上传规则
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-3">
        {uploadMode === "search" ? (
          <>
            {/* Search input */}
            <div className="flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="输入桌游名称后回车，如：卡坦岛"
                className="h-9 text-sm"
                disabled={isLoading}
              />
              <Button
                onClick={() => fetchRules(inputValue)}
                disabled={isLoading || !inputValue.trim()}
                size="default"
                className="shrink-0 px-4"
              >
                {isLoading ? "搜索中..." : "搜索规则"}
              </Button>
            </div>

            {/* Status display */}
            {status !== "idle" && (
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  status === "loading"
                    ? "bg-primary/5 text-primary"
                    : status === "success"
                      ? "bg-primary/10 text-primary"
                      : "bg-destructive/5 text-destructive"
                }`}
              >
                {status === "loading" ? (
                  <span className="flex items-center gap-2">
                    <span className="animate-spin">⟳</span>
                    {statusMessage}
                  </span>
                ) : (
                  statusMessage
                )}
              </div>
            )}

            {/* Quick game selection */}
            <div className="space-y-1.5">
              <span className="text-xs text-muted-foreground">热门桌游（点击自动搜索规则）</span>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_GAMES.map((name) => {
                  const configId = GAME_NAME_TO_ID[name];
                  const config = configId ? GAME_CONFIGS[configId] : null;
                  const isLoaded = loadedGames.some((g) => g.name === name);
                  return (
                    <Badge
                      key={name}
                      variant={currentGame === name ? "default" : "secondary"}
                      className={`cursor-pointer hover:bg-primary/20 transition-colors text-xs ${
                        isLoaded ? "ring-1 ring-primary/40" : ""
                      }`}
                      onClick={() => handleGameSelect(name)}
                      title={
                        config
                          ? `${config.minPlayers}-${config.maxPlayers}人 | ${config.playerTemplate.fields.length}项状态${isLoaded ? " | 规则已加载" : ""}`
                          : name
                      }
                    >
                      {name}
                      {isLoaded && <span className="ml-1 text-[10px]">✓</span>}
                    </Badge>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <>
            {/* File upload area */}
            <div
              className="border-2 border-dashed border-border/60 rounded-lg px-4 py-6 text-center cursor-pointer hover:border-primary/40 hover:bg-primary/[0.02] transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.txt,.md,.doc,.docx"
                className="hidden"
                onChange={handleFileSelect}
              />
              <div className="text-2xl mb-2">📄</div>
              <p className="text-sm text-foreground font-medium">点击上传规则书</p>
              <p className="text-xs text-muted-foreground mt-1">
                支持 PDF、TXT、MD、Word 文档
              </p>
              <p className="text-xs text-muted-foreground/60 mt-0.5">
                AI 将自动解析内容，提取游戏状态字段并生成专属模板
              </p>
            </div>

            {/* Upload status */}
            {uploadStatus !== "idle" && (
              <div
                className={`rounded-lg px-3 py-2 text-sm ${
                  uploadStatus === "uploading" || uploadStatus === "parsing"
                    ? "bg-primary/5 text-primary"
                    : uploadStatus === "ready"
                      ? "bg-primary/10 text-primary"
                      : "bg-destructive/5 text-destructive"
                }`}
              >
                {uploadStatus === "uploading" || uploadStatus === "parsing" ? (
                  <span className="flex items-center gap-2">
                    <span className="animate-spin">⟳</span>
                    {uploadMessage}
                  </span>
                ) : (
                  uploadMessage
                )}
              </div>
            )}
          </>
        )}

        {/* Current game info */}
        {(() => {
          const configId = GAME_NAME_TO_ID[currentGame];
          const config = configId ? GAME_CONFIGS[configId] : null;
          const loadedInfo = loadedGames.find((g) => g.name === currentGame);
          if (!config && !loadedInfo) return null;
          return (
            <div className="bg-muted/30 rounded-lg px-3 py-2 text-xs space-y-1">
              {config && (
                <>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">玩家数</span>
                    <span className="font-medium">
                      {config.minPlayers}-{config.maxPlayers}人
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground">状态字段</span>
                    <span className="font-medium">
                      {config.playerTemplate.fields.length}项/人 + {config.globalFields.length}项全局
                    </span>
                  </div>
                  {config.phases && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">游戏阶段</span>
                      <span className="font-medium">{config.phases.options.join(" → ")}</span>
                    </div>
                  )}
                  {config.hasScore && (
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">胜利条件</span>
                      <span className="font-medium">
                        {config.scoreMax ? `${config.scoreMax}${config.scoreLabel || "分"}` : "目标分"}
                      </span>
                    </div>
                  )}
                </>
              )}
              {loadedInfo && (
                <div className="flex items-center justify-between pt-1 border-t border-border/20">
                  <span className="text-muted-foreground">已加载规则</span>
                  <span className="font-medium text-primary">
                    {loadedInfo.sources}个来源 / {loadedInfo.chunks}个分块
                  </span>
                </div>
              )}
            </div>
          );
        })()}

        {/* Loaded games history */}
        {loadedGames.length > 1 && (
          <div className="space-y-1.5">
            <span className="text-xs text-muted-foreground">已加载规则</span>
            <div className="space-y-1">
              {loadedGames.map((game) => (
                <div
                  key={game.name}
                  className={`flex items-center justify-between rounded-md px-2.5 py-1.5 cursor-pointer hover:bg-muted/60 transition-colors ${
                    currentGame === game.name ? "bg-primary/10 border border-primary/20" : "bg-muted/40"
                  }`}
                  onClick={() => {
                    setInputValue(game.name);
                    onGameChange(game.name);
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                    <span className="text-sm text-foreground">{game.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>{game.sources}个来源</span>
                    <span>{game.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {loadedGames.length === 0 && status === "idle" && uploadMode === "search" && (
          <p className="text-xs text-muted-foreground/60 text-center">
            输入桌游名称后回车，或点击热门桌游，AI 将自动从网上搜索并导入规则
          </p>
        )}
      </div>
    </Card>
  );
}
