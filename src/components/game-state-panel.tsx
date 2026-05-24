"use client";

import { useCallback, useMemo } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  type GameState,
  type PlayerState,
  type GameConfig,
  type FieldDef,
  GAME_CONFIGS,
} from "@/lib/types";
import { useIsMobile } from "@/hooks/use-mobile";
import { BookOpen, Loader2 } from "lucide-react";

interface GameStatePanelProps {
  gameState: GameState;
  onGameStateChange: (state: GameState) => void;
  externalConfig?: GameConfig;
}

// ─── Field Renderer ───

function FieldControl({
  field,
  value,
  onChange,
  compact,
}: {
  field: FieldDef;
  value: number | boolean | string;
  onChange: (val: number | boolean | string) => void;
  compact?: boolean;
}) {
  if (field.type === "number") {
    const numVal = value as number;
    const step = field.step ?? 1;
    return (
      <div
        className={`flex items-center gap-0.5 bg-background/60 rounded text-xs min-w-0 ${
          compact ? "px-1 py-0.5" : "px-1.5 py-0.5"
        }`}
      >
        {field.icon && <span className="mr-0.5 shrink-0 text-[10px]">{field.icon}</span>}
        <span className={`text-muted-foreground truncate min-w-0 ${compact ? "max-w-[40px] sm:max-w-[56px] md:max-w-[72px]" : "max-w-[56px] sm:max-w-[72px] md:max-w-[90px]"}`} title={field.label}>
          {field.label}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className={`p-0 text-xs shrink-0 ${compact ? "h-3.5 w-3.5" : "h-4 w-4"}`}
          onClick={() => onChange(Math.max(field.min ?? 0, numVal - step))}
          disabled={numVal <= (field.min ?? 0)}
        >
          -
        </Button>
        <span className={`font-mono font-medium text-center shrink-0 ${compact ? "w-4 text-[10px]" : "w-5"}`}>{numVal}</span>
        <Button
          variant="ghost"
          size="sm"
          className={`p-0 text-xs shrink-0 ${compact ? "h-3.5 w-3.5" : "h-4 w-4"}`}
          onClick={() => onChange(Math.min(field.max ?? 9999, numVal + step))}
          disabled={field.max !== undefined && numVal >= field.max}
        >
          +
        </Button>
      </div>
    );
  }

  if (field.type === "boolean") {
    const boolVal = value as boolean;
    return (
      <button
        onClick={() => onChange(!boolVal)}
        className={`flex items-center gap-1 rounded text-xs transition-colors cursor-pointer min-w-0 ${
          compact ? "px-1 py-0.5" : "px-1.5 py-0.5"
        } ${
          boolVal
            ? "bg-primary/15 text-primary border border-primary/30"
            : "bg-muted/30 text-muted-foreground border border-transparent hover:bg-muted/50"
        }`}
      >
        {field.icon && <span className="shrink-0 text-[10px]">{field.icon}</span>}
        <span className={`truncate min-w-0 ${compact ? "max-w-[56px] sm:max-w-[72px] md:max-w-[90px]" : "max-w-[72px] sm:max-w-[90px] md:max-w-[110px]"}`} title={field.label}>
          {field.label}
        </span>
        <span className="text-[10px] ml-0.5 shrink-0">{boolVal ? "✓" : "✗"}</span>
      </button>
    );
  }

  if (field.type === "select" && field.options) {
    const strVal = value as string;
    return (
      <div className="flex items-center gap-1 text-xs min-w-0">
        {field.icon && <span className="shrink-0 text-[10px]">{field.icon}</span>}
        <span className={`text-muted-foreground truncate min-w-0 ${compact ? "max-w-[44px] sm:max-w-[60px] md:max-w-[76px]" : "max-w-[56px] sm:max-w-[72px] md:max-w-[90px]"}`} title={field.label}>
          {field.label}
        </span>
        <select
          value={strVal}
          onChange={(e) => onChange(e.target.value)}
          className={`text-xs bg-background/60 border border-border/40 rounded py-0 ${compact ? "h-5 max-w-[80px] px-0.5 text-[10px]" : "h-5 max-w-[100px] px-1"}`}
        >
          {field.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  // text
  return (
    <Input
      value={value as string}
      onChange={(e) => onChange(e.target.value)}
      className="h-6 text-xs"
      placeholder={field.label}
    />
  );
}

// ─── Grouped Fields Renderer ───

function GroupedFields({
  fields,
  values,
  onFieldChange,
  compact,
}: {
  fields: FieldDef[];
  values: Record<string, number | boolean | string>;
  onFieldChange: (key: string, val: number | boolean | string) => void;
  compact?: boolean;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, FieldDef[]>();
    for (const f of fields) {
      const g = f.group || "其他";
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(f);
    }
    return Array.from(map.entries());
  }, [fields]);

  return (
    <div className={`${compact ? "space-y-1" : "space-y-2"}`}>
      {groups.map(([groupName, groupFields]) => (
        <div key={groupName}>
          <div className={`flex items-center gap-1.5 ${compact ? "mb-0.5" : "mb-1"}`}>
            <span className={`font-semibold uppercase tracking-wider text-primary/70 ${compact ? "text-[9px]" : "text-[10px]"}`}>
              {groupName}
            </span>
            <div className="flex-1 h-px bg-border/30" />
          </div>
          <div className={`flex flex-wrap ${compact ? "gap-0.5" : "gap-1"}`}>
            {groupFields.map((f) => (
              <FieldControl
                key={f.key}
                field={f}
                value={values[f.key] ?? f.default}
                onChange={(val) => onFieldChange(f.key, val)}
                compact={compact}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Player Card ───

function PlayerCard({
  player,
  config,
  onUpdate,
  isActive,
  onActivate,
}: {
  player: PlayerState;
  config: GameConfig;
  onUpdate: (updated: PlayerState) => void;
  isActive: boolean;
  onActivate: () => void;
}) {
  const isMobile = useIsMobile();
  const handleFieldChange = useCallback(
    (key: string, val: number | boolean | string) => {
      onUpdate({ ...player, fields: { ...player.fields, [key]: val } });
    },
    [player, onUpdate]
  );

  return (
    <div
      className={`rounded-lg transition-all duration-200 ${
        isMobile ? "p-2 space-y-1.5" : "p-3 space-y-2"
      } ${
        isActive
          ? "bg-primary/10 border border-primary/30"
          : "bg-muted/30 border border-transparent"
      }`}
    >
      {/* Header: name + active indicator */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={onActivate}
            className={`rounded-full transition-colors ${
              isMobile ? "w-2.5 h-2.5" : "w-3 h-3"
            } ${
              isActive ? "bg-primary" : "bg-muted-foreground/30 hover:bg-muted-foreground/50"
            }`}
            title={isActive ? "当前行动玩家" : "点击设为行动玩家"}
          />
          <Input
            value={player.name}
            onChange={(e) => onUpdate({ ...player, name: e.target.value })}
            className={`font-medium border-0 bg-transparent p-0 focus-visible:ring-0 ${
              isMobile ? "h-6 text-xs" : "h-7 text-sm"
            }`}
          />
        </div>
        {config.hasScore && config.playerTemplate.fields.some((f) => f.key === "vp" || f.key === "score" || f.key === "prestige" || f.key === "totalScore" || f.key === "farmScore" || f.key === "routeScore") && (
          <div className="flex items-center gap-1">
            <span className={`text-muted-foreground ${isMobile ? "text-[10px]" : "text-xs"}`}>{config.scoreLabel || "得分"}:</span>
            <span className={`font-mono font-semibold text-primary ${isMobile ? "text-xs" : "text-sm"}`}>
              {player.fields.vp ?? player.fields.score ?? player.fields.prestige ?? player.fields.totalScore ?? player.fields.farmScore ?? player.fields.routeScore ?? 0}
            </span>
          </div>
        )}
      </div>

      {/* Dynamic fields grouped */}
      <GroupedFields
        fields={config.playerTemplate.fields}
        values={player.fields}
        onFieldChange={handleFieldChange}
        compact={isMobile}
      />
    </div>
  );
}

// ─── Main Panel ───

export function GameStatePanel({
  gameState,
  onGameStateChange,
  externalConfig,
}: GameStatePanelProps) {
  const config = externalConfig ?? GAME_CONFIGS[gameState.configId] ?? GAME_CONFIGS["generic"];

  const updatePlayer = useCallback(
    (playerId: string, updated: PlayerState) => {
      onGameStateChange({
        ...gameState,
        players: gameState.players.map((p) =>
          p.id === playerId ? updated : p
        ),
      });
    },
    [gameState, onGameStateChange]
  );

  const updateGlobalField = useCallback(
    (key: string, val: number | boolean | string) => {
      onGameStateChange({
        ...gameState,
        globalFields: { ...gameState.globalFields, [key]: val },
      });
    },
    [gameState, onGameStateChange]
  );

  const nextRound = useCallback(() => {
    const newRound = gameState.currentRound + 1;
    onGameStateChange({
      ...gameState,
      currentRound: newRound,
      log: [...gameState.log, `进入第 ${newRound} 回合`],
    });
  }, [gameState, onGameStateChange]);

  const addPlayer = useCallback(() => {
    if (gameState.players.length >= config.maxPlayers) return;
    const newId = (gameState.players.length + 1).toString();
    const fields: Record<string, number | boolean | string> = {};
    for (const f of config.playerTemplate.fields) {
      fields[f.key] = f.default;
    }
    onGameStateChange({
      ...gameState,
      players: [
        ...gameState.players,
        { id: newId, name: `玩家 ${gameState.players.length + 1}`, isActive: false, fields },
      ],
    });
  }, [gameState, onGameStateChange, config]);

  const removeLastPlayer = useCallback(() => {
    if (gameState.players.length <= config.minPlayers) return;
    onGameStateChange({
      ...gameState,
      players: gameState.players.slice(0, -1),
    });
  }, [gameState, onGameStateChange, config]);

  const setActivePlayer = useCallback(
    (playerId: string) => {
      onGameStateChange({
        ...gameState,
        players: gameState.players.map((p) => ({
          ...p,
          isActive: p.id === playerId,
        })),
      });
    },
    [gameState, onGameStateChange]
  );

  const addLog = useCallback(() => {
    const msg = prompt("输入日志内容：");
    if (msg?.trim()) {
      onGameStateChange({
        ...gameState,
        log: [...gameState.log, msg.trim()],
      });
    }
  }, [gameState, onGameStateChange]);

  const isMobile = useIsMobile();

  return (
    <Card className="flex flex-col h-full border-border/60 bg-card/80 backdrop-blur-sm">
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 border-b border-border/40">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-semibold text-foreground">游戏状态</h2>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <span className="text-[10px] sm:text-xs bg-primary/10 text-primary px-1.5 sm:px-2 py-0.5 rounded-full">
              {config.name}
            </span>
            {gameState.story.entries.length > 0 && (
              <Link href="/story">
                <Button variant="ghost" size="sm" className="h-6 px-2 text-xs gap-1">
                  <BookOpen className="w-3 h-3" />
                  故事
                </Button>
              </Link>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between mt-2">
          <span className="text-[10px] sm:text-xs text-muted-foreground">故事模式</span>
          <div className="flex items-center gap-1.5 sm:gap-2">
            {gameState.story.loading && (
              <Loader2 className="w-3 h-3 animate-spin text-primary" />
            )}
            <Switch
              checked={gameState.story.enabled}
              onCheckedChange={(checked) =>
                onGameStateChange({
                  ...gameState,
                  story: { ...gameState.story, enabled: checked },
                })
              }
              className="scale-75"
            />
          </div>
        </div>
        {gameState.story.enabled && (
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[10px] text-muted-foreground">
              {gameState.story.entries.length > 0
                ? `已生成 ${gameState.story.entries.length} 条故事`
                : "等待生成导入故事..."}
            </span>
            <Link href="/story">
              <span className="text-[10px] text-amber-600 hover:text-amber-700 transition-colors cursor-pointer">
                管理存档 &rarr;
              </span>
            </Link>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4">
        {/* Round & Phase */}
        <div className="grid grid-cols-2 gap-2 sm:gap-3">
          <div className="flex items-center justify-between bg-muted/30 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2">
            <div className="text-xs sm:text-sm">
              <span className="text-muted-foreground">{config.rounds?.label || "回合"} </span>
              <span className="font-mono font-semibold text-primary">
                {gameState.currentRound}
              </span>
              {gameState.maxRounds < 99 && (
                <span className="text-muted-foreground"> / {gameState.maxRounds}</span>
              )}
            </div>
            <div className="flex gap-1">
              <Button
                variant="outline"
                size="sm"
                className="h-5 sm:h-6 w-5 sm:w-6 p-0 text-[10px] sm:text-xs"
                onClick={() =>
                  onGameStateChange({
                    ...gameState,
                    currentRound: Math.max(1, gameState.currentRound - 1),
                  })
                }
              >
                -
              </Button>
              <Button size="sm" className="h-5 sm:h-6 w-5 sm:w-6 p-0 text-[10px] sm:text-xs" onClick={nextRound}>
                +
              </Button>
            </div>
          </div>
          <div className="space-y-1">
            {config.phases ? (
              <select
                value={gameState.phase}
                onChange={(e) => onGameStateChange({ ...gameState, phase: e.target.value })}
                className="h-8 sm:h-9 w-full text-xs sm:text-sm bg-muted/30 border border-border/40 rounded-lg px-2"
              >
                {config.phases.options.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                value={gameState.phase}
                onChange={(e) => onGameStateChange({ ...gameState, phase: e.target.value })}
                className="h-8 sm:h-9 text-xs sm:text-sm"
                placeholder="当前阶段"
              />
            )}
          </div>
        </div>

        {/* Global fields */}
        {config.globalFields.length > 0 && (
          <>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary/70">
                全局状态
              </span>
              <div className="flex-1 h-px bg-border/30" />
            </div>
            <GroupedFields
              fields={config.globalFields}
              values={gameState.globalFields}
              onFieldChange={updateGlobalField}
              compact={isMobile}
            />
          </>
        )}

        <Separator className="opacity-40" />

        {/* Players */}
        <div className="space-y-1.5 sm:space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-foreground">
              玩家 ({gameState.players.length}/{config.maxPlayers})
            </span>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="sm"
                className="h-5 sm:h-6 text-[10px] sm:text-xs px-1.5 sm:px-2"
                onClick={addPlayer}
                disabled={gameState.players.length >= config.maxPlayers}
              >
                + 玩家
              </Button>
              {gameState.players.length > config.minPlayers && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-5 sm:h-6 text-[10px] sm:text-xs px-1.5 sm:px-2 text-destructive"
                  onClick={removeLastPlayer}
                >
                  - 玩家
                </Button>
              )}
            </div>
          </div>

          <div className="space-y-1.5 sm:space-y-2">
            {gameState.players.map((player) => (
              <PlayerCard
                key={player.id}
                player={player}
                config={config}
                onUpdate={(updated) => updatePlayer(player.id, updated)}
                isActive={player.isActive}
                onActivate={() => setActivePlayer(player.id)}
              />
            ))}
          </div>
        </div>

        <Separator className="opacity-40" />

        {/* Game Log */}
        <div className="space-y-1 sm:space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs sm:text-sm font-medium text-foreground">游戏日志</span>
            <Button variant="ghost" size="sm" className="h-5 text-[10px] sm:text-xs px-1.5" onClick={addLog}>
              + 日志
            </Button>
          </div>
          <div className="max-h-28 sm:max-h-32 overflow-y-auto space-y-0.5">
            {gameState.log.map((entry, idx) => (
              <div key={idx} className="text-[10px] sm:text-xs text-muted-foreground flex gap-1.5 sm:gap-2">
                <span className="text-muted-foreground/40 shrink-0 font-mono">
                  [{idx + 1}]
                </span>
                <span>{entry}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
