// Shared types for AI Board Game Assistant

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: number;
}

// ─── Game Config Registry ───

/** A single editable field in the game state */
export interface FieldDef {
  key: string;
  label: string;
  icon?: string;
  type: "number" | "boolean" | "text" | "select";
  min?: number;
  max?: number;
  step?: number;
  default: number | boolean | string;
  options?: { label: string; value: string }[];
  /** Group this field belongs to for UI rendering */
  group: string;
}

/** Template for one player in a specific game */
export interface PlayerTemplate {
  fields: FieldDef[];
  options?: { label: string; value: string }[];
}

/** Structured rule entry for RAG */
export interface StructuredRule {
  type: "card_rule" | "phase_rule" | "action_rule" | "win_condition" | "resource_rule" | "combat_rule" | "special_rule" | "general";
  category: string;
  name: string;
  rule: string;
  condition?: string;
  example?: string;
}

/** Full game configuration template */
export interface GameConfig {
  id: string;
  name: string;
  minPlayers: number;
  maxPlayers: number;
  defaultPlayers: number;
  rounds?: { label: string; default: number; max: number };
  phases?: { label: string; options: string[]; default: string };
  playerTemplate: PlayerTemplate;
  /** Global (non-player) fields */
  globalFields: FieldDef[];
  /** Whether this game uses score / victory points */
  hasScore: boolean;
  scoreLabel?: string;
  scoreMax?: number;
  /** Whether this config was dynamically generated from a rulebook upload */
  isDynamic?: boolean;
}

// ─── Runtime State ───

export interface PlayerState {
  id: string;
  name: string;
  isActive: boolean;
  fields: Record<string, number | boolean | string>;
}

export interface StoryEntry {
  type: "intro" | "progress";
  content: string;
  timestamp: number;
  round: number;
  phase: string;
}

export interface StoryState {
  enabled: boolean;
  entries: StoryEntry[];
  loading: boolean;
}

// ─── Story Save System (Persistent Memory) ───

/** Character state in the story world */
export interface CharacterState {
  name: string;
  description: string;
  alive: boolean;
  faction?: string;
  relationship: Record<string, string>;
  attributes: Record<string, string | number | boolean>;
}

/** A player choice that affects the story */
export interface PlayerChoice {
  id: string;
  description: string;
  consequence: string;
  timestamp: number;
  round: number;
}

/** Persistent story save for a single game */
export interface StorySave {
  gameId: string;
  gameName: string;
  worldState: Record<string, unknown>;
  characters: Record<string, CharacterState>;
  storyHistory: StoryEntry[];
  currentChapter: string;
  importantEvents: string[];
  playerChoices: PlayerChoice[];
  storySummary: string[];
  lastUpdated: number;
}

/** Request body for story generation with save data */
export interface StoryGenerateRequest {
  gameName: string;
  gameState: GameState;
  storySave: StorySave;
  mode: "intro" | "progress" | "summary" | "choice";
  playerChoice?: string;
}

export interface GameState {
  gameName: string;
  configId: string;
  currentRound: number;
  maxRounds: number;
  phase: string;
  players: PlayerState[];
  globalFields: Record<string, number | boolean | string>;
  log: string[];
  story: StoryState;
}

export interface StrategySuggestion {
  type: "action" | "warning" | "insight";
  content: string;
  priority: "high" | "medium" | "low";
}

// ─── Game Configs ───

const numField = (
  key: string,
  label: string,
  opts: {
    icon?: string;
    min?: number;
    max?: number;
    step?: number;
    default?: number;
    group: string;
  }
): FieldDef => ({
  key,
  label,
  icon: opts.icon,
  type: "number",
  min: opts.min ?? 0,
  max: opts.max,
  step: opts.step ?? 1,
  default: opts.default ?? 0,
  group: opts.group,
});

const boolField = (
  key: string,
  label: string,
  opts: { icon?: string; default?: boolean; group: string }
): FieldDef => ({
  key,
  label,
  icon: opts.icon,
  type: "boolean",
  default: opts.default ?? false,
  group: opts.group,
});

const selectField = (
  key: string,
  label: string,
  opts: {
    icon?: string;
    options: { label: string; value: string }[];
    default?: string;
    group: string;
  }
): FieldDef => ({
  key,
  label,
  icon: opts.icon,
  type: "select",
  options: opts.options,
  default: opts.default ?? opts.options[0]?.value ?? "",
  group: opts.group,
});

// ── 卡坦岛 (Catan) ──
const CATAN_CONFIG: GameConfig = {
  id: "catan",
  name: "卡坦岛",
  minPlayers: 3,
  maxPlayers: 4,
  defaultPlayers: 4,
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["资源产出", "交易阶段", "建设阶段"],
    default: "资源产出",
  },
  hasScore: true,
  scoreLabel: "胜利点数",
  scoreMax: 10,
  playerTemplate: {
    fields: [
      // 资源
      numField("wood", "木材", { icon: "🪵", group: "资源" }),
      numField("brick", "砖块", { icon: "🧱", group: "资源" }),
      numField("wheat", "小麦", { icon: "🌾", group: "资源" }),
      numField("ore", "矿石", { icon: "⛏️", group: "资源" }),
      numField("wool", "羊毛", { icon: "🐑", group: "资源" }),
      // 建筑
      numField("roads", "道路", { icon: "🛤️", default: 2, max: 15, group: "建筑" }),
      numField("settlements", "聚落", { icon: "🏠", default: 2, max: 5, group: "建筑" }),
      numField("cities", "城市", { icon: "🏙️", max: 4, group: "建筑" }),
      // 卡牌
      numField("devCards", "发展卡(手牌)", { icon: "🃏", max: 20, group: "卡牌" }),
      numField("knightCards", "已使用骑士卡", { icon: "⚔️", max: 14, group: "卡牌" }),
      numField("vpCards", "胜利点卡(隐藏)", { icon: "🌟", max: 5, group: "卡牌" }),
      // 特殊
      boolField("longestRoad", "最长道路(2VP)", { icon: "🛤️", group: "特殊成就" }),
      boolField("largestArmy", "最大骑士力(2VP)", { icon: "🗡️", group: "特殊成就" }),
      numField("ports", "港口数", { icon: "⚓", max: 9, group: "特殊成就" }),
      // 得分
      numField("vp", "胜利点数", { icon: "🏆", max: 10, default: 0, group: "得分" }),
    ],
  },
  globalFields: [
    numField("robberHex", "强盗位置(hex编号)", { max: 19, group: "全局" }),
    numField("diceValue", "骰子点数", { min: 2, max: 12, group: "全局" }),
    selectField("diceResult", "骰子结果", {
      options: [
        { label: "2", value: "2" },
        { label: "3", value: "3" },
        { label: "4", value: "4" },
        { label: "5", value: "5" },
        { label: "6", value: "6" },
        { label: "7", value: "7" },
        { label: "8", value: "8" },
        { label: "9", value: "9" },
        { label: "10", value: "10" },
        { label: "11", value: "11" },
        { label: "12", value: "12" },
      ],
      group: "全局",
    }),
  ],
};

// ── 璀璨宝石 (Splendor) ──
const SPLENDOR_CONFIG: GameConfig = {
  id: "splendor",
  name: "璀璨宝石",
  minPlayers: 2,
  maxPlayers: 4,
  defaultPlayers: 4,
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["取宝石", "购买发展卡", "预留发展卡"],
    default: "取宝石",
  },
  hasScore: true,
  scoreLabel: "声望点数",
  scoreMax: 15,
  playerTemplate: {
    fields: [
      // 手牌宝石
      numField("diamond", "钻石", { icon: "💎", max: 7, group: "手牌宝石" }),
      numField("sapphire", "蓝宝石", { icon: "💠", max: 7, group: "手牌宝石" }),
      numField("emerald", "翡翠", { icon: "🟢", max: 7, group: "手牌宝石" }),
      numField("ruby", "红宝石", { icon: "🔴", max: 7, group: "手牌宝石" }),
      numField("onyx", "缟玛瑙", { icon: "⚫", max: 7, group: "手牌宝石" }),
      numField("gold", "黄金(百搭)", { icon: "🥇", max: 5, group: "手牌宝石" }),
      // 永久宝石(发展卡提供)
      numField("permDiamond", "💎 永久折扣", { group: "永久折扣" }),
      numField("permSapphire", "💠 永久折扣", { group: "永久折扣" }),
      numField("permEmerald", "🟢 永久折扣", { group: "永久折扣" }),
      numField("permRuby", "🔴 永久折扣", { group: "永久折扣" }),
      numField("permOnyx", "⚫ 永久折扣", { group: "永久折扣" }),
      // 卡牌
      numField("devCardCount", "发展卡数量", { icon: "🃏", max: 30, group: "卡牌" }),
      numField("reservedCards", "预留卡数量", { icon: "🤚", max: 3, group: "卡牌" }),
      numField("nobleTiles", "贵族板块", { icon: "👑", max: 5, group: "卡牌" }),
      // 得分
      numField("prestige", "声望点数", { icon: "🏆", max: 15, group: "得分" }),
    ],
  },
  globalFields: [
    numField("bankDiamond", "银行💎", { max: 7, default: 4, group: "银行宝石" }),
    numField("bankSapphire", "银行💠", { max: 7, default: 4, group: "银行宝石" }),
    numField("bankEmerald", "银行🟢", { max: 7, default: 4, group: "银行宝石" }),
    numField("bankRuby", "银行🔴", { max: 7, default: 4, group: "银行宝石" }),
    numField("bankOnyx", "银行⚫", { max: 7, default: 4, group: "银行宝石" }),
    numField("bankGold", "银行🥇", { max: 5, default: 5, group: "银行宝石" }),
    numField("level1Deck", "I级卡堆剩余", { max: 40, default: 40, group: "卡堆" }),
    numField("level2Deck", "II级卡堆剩余", { max: 30, default: 30, group: "卡堆" }),
    numField("level3Deck", "III级卡堆剩余", { max: 20, default: 20, group: "卡堆" }),
  ],
};

// ── 农场主 (Agricola) ──
const AGRICOLA_CONFIG: GameConfig = {
  id: "agricola",
  name: "农场主",
  minPlayers: 1,
  maxPlayers: 5,
  defaultPlayers: 4,
  rounds: { label: "回合", default: 1, max: 14 },
  phases: {
    label: "阶段",
    options: ["播种", "面粉出炉", "新生家畜", "整地", "丰收节"],
    default: "播种",
  },
  hasScore: true,
  scoreLabel: "农场分数",
  scoreMax: 80,
  playerTemplate: {
    fields: [
      // 建材
      numField("wood", "木材", { icon: "🪵", max: 30, group: "建材" }),
      numField("clay", "粘土", { icon: "🧱", max: 30, group: "建材" }),
      numField("reed", "芦苇", { icon: "🌾", max: 20, group: "建材" }),
      numField("stone", "石头", { icon: "🪨", max: 20, group: "建材" }),
      // 食物与作物
      numField("food", "食物", { icon: "🍞", max: 30, group: "食物与作物" }),
      numField("grain", "谷物", { icon: "🌾", max: 20, group: "食物与作物" }),
      numField("vegetable", "蔬菜", { icon: "🥬", max: 20, group: "食物与作物" }),
      // 动物
      numField("sheep", "羊", { icon: "🐑", max: 15, group: "家畜" }),
      numField("boar", "野猪", { icon: "🐗", max: 10, group: "家畜" }),
      numField("cattle", "牛", { icon: "🐄", max: 10, group: "家畜" }),
      // 农场
      numField("fields", "农田", { icon: "🌱", max: 10, group: "农场" }),
      numField("pastures", "牧场", { icon: "🐂", max: 8, group: "农场" }),
      numField("rooms", "房间", { icon: "🏠", default: 2, max: 10, group: "农场" }),
      numField("familyMembers", "家庭成员", { icon: "👨‍👩‍👧", default: 2, max: 5, group: "农场" }),
      numField("stables", "马厩", { icon: "🏇", max: 4, group: "农场" }),
      // 改建
      selectField("roomType", "房间类型", {
        options: [
          { label: "木屋", value: "wood" },
          { label: "砖房", value: "clay" },
          { label: "石屋", value: "stone" },
        ],
        default: "wood",
        group: "农场",
      }),
      // 职业&次要改良
      numField("occupationCards", "职业卡(手牌)", { icon: "📜", max: 7, group: "卡牌" }),
      numField("minorImprovementCards", "小改良卡(手牌)", { icon: "📋", max: 7, group: "卡牌" }),
      numField("playedOccupations", "已打出职业", { icon: "📜", max: 7, group: "卡牌" }),
      numField("playedImprovements", "已打出改良", { icon: "📋", max: 7, group: "卡牌" }),
      // 乞讨标记
      numField("beggingMarkers", "乞讨标记", { icon: "🥺", max: 5, group: "惩罚" }),
      // 得分
      numField("farmScore", "农场分数", { icon: "🏆", max: 80, group: "得分" }),
    ],
  },
  globalFields: [
    selectField("roundCard", "当前回合行动卡", {
      options: [
        { label: "第1回合", value: "r1" },
        { label: "第2回合", value: "r2" },
        { label: "第3回合", value: "r3" },
        { label: "第4回合", value: "r4" },
        { label: "第5回合", value: "r5" },
        { label: "第6回合", value: "r6" },
        { label: "第7回合", value: "r7" },
        { label: "第8回合", value: "r8" },
        { label: "第9回合", value: "r9" },
        { label: "第10回合", value: "r10" },
        { label: "第11回合", value: "r11" },
        { label: "第12回合", value: "r12" },
        { label: "第13回合", value: "r13" },
        { label: "第14回合", value: "r14" },
      ],
      group: "回合信息",
    }),
  ],
};

// ── 三国杀 ──
const SANGUOSHA_CONFIG: GameConfig = {
  id: "sanguosha",
  name: "三国杀",
  minPlayers: 2,
  maxPlayers: 10,
  defaultPlayers: 8,
  hasScore: false,
  playerTemplate: {
    fields: [
      // 体力
      numField("hp", "体力", { icon: "❤️", min: 0, max: 8, default: 4, group: "体力" }),
      numField("maxHp", "体力上限", { icon: "💗", min: 1, max: 8, default: 4, group: "体力" }),
      // 手牌
      numField("handCards", "手牌数", { icon: "🃏", max: 30, group: "手牌" }),
      // 身份
      selectField("identity", "身份", {
        options: [
          { label: "主公", value: "lord" },
          { label: "忠臣", value: "loyalist" },
          { label: "反贼", value: "rebel" },
          { label: "内奸", value: "spy" },
        ],
        group: "身份",
      }),
      // 存活
      boolField("alive", "存活", { icon: "✅", default: true, group: "状态" }),
      // 装备
      selectField("weapon", "武器", {
        options: [
          { label: "无", value: "none" },
          { label: "诸葛连弩", value: "zhuge" },
          { label: "青釭剑", value: "qinggang" },
          { label: "寒冰剑", value: "ice" },
          { label: "雌雄双股剑", value: "dual" },
          { label: "青龙偃月刀", value: "guanyu" },
          { label: "丈八蛇矛", value: "spear" },
          { label: "贯石斧", value: "axe" },
          { label: "方天画戟", value: "halberd" },
          { label: "麒麟弓", value: "bow" },
        ],
        default: "none",
        group: "装备",
      }),
      selectField("armor", "防具", {
        options: [
          { label: "无", value: "none" },
          { label: "八卦阵", value: "bagua" },
          { label: "仁王盾", value: "renwang" },
        ],
        default: "none",
        group: "装备",
      }),
      selectField("horse", "坐骑", {
        options: [
          { label: "无", value: "none" },
          { label: "+1马(防御)", value: "def" },
          { label: "-1马(攻击)", value: "atk" },
        ],
        default: "none",
        group: "装备",
      }),
      // 判定区
      numField("judgementCards", "判定区牌数", { icon: "⚖️", max: 5, group: "判定" }),
      boolField("lightning", "闪电(判定区)", { icon: "⚡", group: "判定" }),
      boolField("indulgence", "乐不思蜀(判定区)", { icon: "🎵", group: "判定" }),
      boolField("supplyShortage", "兵粮寸断(判定区)", { icon: "🚫", group: "判定" }),
      // 技能相关
      numField("usedSkills", "本回合发动技能次数", { max: 10, group: "技能" }),
    ],
  },
  globalFields: [
    numField("deckRemaining", "牌堆剩余", { icon: "📚", max: 160, default: 104, group: "全局" }),
    numField("discardPile", "弃牌堆", { icon: "🗑️", max: 160, group: "全局" }),
    selectField("currentPhase", "当前阶段", {
      options: ["判定阶段", "摸牌阶段", "出牌阶段", "弃牌阶段", "结束阶段"].map((s) => ({ label: s, value: s })),
      default: "摸牌阶段",
      group: "全局",
    }),
  ],
};

// ── 大富翁 (Monopoly) ──
const MONOPOLY_CONFIG: GameConfig = {
  id: "monopoly",
  name: "大富翁",
  minPlayers: 2,
  maxPlayers: 6,
  defaultPlayers: 4,
  hasScore: false,
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["掷骰", "行动", "交易"],
    default: "掷骰",
  },
  playerTemplate: {
    fields: [
      // 资金
      numField("cash", "现金", { icon: "💰", default: 1500, max: 50000, step: 50, group: "资金" }),
      numField("totalAssets", "总资产", { icon: "🏦", default: 1500, max: 100000, step: 100, group: "资金" }),
      // 地产
      numField("properties", "地产数量", { icon: "🏠", max: 28, group: "地产" }),
      numField("houses", "房屋数量", { icon: "🏡", max: 32, group: "地产" }),
      numField("hotels", "酒店数量", { icon: "🏨", max: 12, group: "地产" }),
      numField("fullSets", "完整色组", { icon: "🎨", max: 8, group: "地产" }),
      // 位置
      numField("position", "当前位置(0-39)", { icon: "📍", max: 39, group: "位置" }),
      // 状态
      boolField("inJail", "在监狱中", { icon: "🔒", group: "状态" }),
      numField("jailTurns", "监狱回合数", { icon: "⛓️", max: 3, group: "状态" }),
      numField("getOutOfJailCards", "免狱卡", { icon: "🃏", max: 2, group: "状态" }),
      numField("doublesCount", "连续双数", { icon: "🎲", max: 3, group: "状态" }),
      boolField("bankrupt", "已破产", { icon: "💔", group: "状态" }),
    ],
  },
  globalFields: [
    numField("freeParkingPool", "免费停车奖金池", { icon: "🅿️", max: 5000, step: 50, group: "全局" }),
  ],
};

// ── 狼人杀 ──
const WEREWOLF_CONFIG: GameConfig = {
  id: "werewolf",
  name: "狼人杀",
  minPlayers: 6,
  maxPlayers: 18,
  defaultPlayers: 12,
  hasScore: false,
  rounds: { label: "天数", default: 1, max: 20 },
  phases: {
    label: "阶段",
    options: ["夜晚-狼人", "夜晚-预言家", "夜晚-女巫", "夜晚-守卫", "白天-发言", "白天-投票"],
    default: "夜晚-狼人",
  },
  playerTemplate: {
    fields: [
      // 身份
      selectField("role", "身份", {
        options: [
          { label: "狼人", value: "werewolf" },
          { label: "村民", value: "villager" },
          { label: "预言家", value: "seer" },
          { label: "女巫", value: "witch" },
          { label: "猎人", value: "hunter" },
          { label: "守卫", value: "guard" },
          { label: "白痴", value: "idiot" },
          { label: "混血儿", value: "halfblood" },
        ],
        group: "身份",
      }),
      // 状态
      boolField("alive", "存活", { icon: "✅", default: true, group: "状态" }),
      boolField("isSheriff", "警长", { icon: "⭐", group: "状态" }),
      boolField("hasVoted", "已投票", { icon: "🗳️", group: "状态" }),
      numField("voteCount", "得票数", { icon: "🗳️", max: 18, group: "状态" }),
      // 夜间行动
      boolField("wasKilled", "被狼杀", { icon: "🐺", group: "夜间" }),
      boolField("wasPoisoned", "被毒杀", { icon: "☠️", group: "夜间" }),
      boolField("wasGuarded", "被守护", { icon: "🛡️", group: "夜间" }),
      boolField("wasSaved", "被救活", { icon: "💊", group: "夜间" }),
      boolField("wasChecked", "被查验", { icon: "🔍", group: "夜间" }),
      selectField("checkResult", "查验结果", {
        options: [
          { label: "未查验", value: "none" },
          { label: "好人", value: "good" },
          { label: "狼人", value: "bad" },
        ],
        default: "none",
        group: "夜间",
      }),
    ],
  },
  globalFields: [
    numField("werewolfCount", "狼人数", { icon: "🐺", max: 6, default: 4, group: "全局配置" }),
    numField("villagerCount", "村民数", { icon: "👨‍🌾", max: 10, default: 4, group: "全局配置" }),
    boolField("witchHasSavePotion", "女巫解药", { icon: "💊", default: true, group: "女巫状态" }),
    boolField("witchHasPoison", "女巫毒药", { icon: "☠️", default: true, group: "女巫状态" }),
    numField("nightKillTarget", "夜晚被杀玩家编号", { icon: "💀", max: 18, group: "夜晚信息" }),
  ],
};

// ── 七大奇迹 (7 Wonders) ──
const SEVEN_WONDERS_CONFIG: GameConfig = {
  id: "seven-wonders",
  name: "七大奇迹",
  minPlayers: 3,
  maxPlayers: 7,
  defaultPlayers: 4,
  rounds: { label: "时代", default: 1, max: 3 },
  phases: {
    label: "阶段",
    options: ["时代I", "时代II", "时代III"],
    default: "时代I",
  },
  hasScore: true,
  scoreLabel: "总分",
  scoreMax: 100,
  playerTemplate: {
    fields: [
      // 资源
      numField("wood", "木材", { icon: "🪵", max: 10, group: "基础资源" }),
      numField("stone", "石头", { icon: "🪨", max: 10, group: "基础资源" }),
      numField("clay", "粘土", { icon: "🧱", max: 10, group: "基础资源" }),
      numField("ore", "矿石", { icon: "⛏️", max: 10, group: "基础资源" }),
      // 制造
      numField("loom", "织布机", { icon: "🧵", max: 5, group: "制造资源" }),
      numField("glass", "玻璃", { icon: "🪟", max: 5, group: "制造资源" }),
      numField("papyrus", "纸莎草", { icon: "📜", max: 5, group: "制造资源" }),
      // 金币
      numField("coins", "金币", { icon: "💰", default: 3, max: 50, group: "金币" }),
      // 军事
      numField("shields", "盾牌", { icon: "🛡️", max: 20, group: "军事" }),
      numField("militaryVP", "军事分数", { icon: "⚔️", min: -6, max: 18, group: "军事" }),
      numField("defeatTokens", "负胜标记", { icon: "💀", max: 3, group: "军事" }),
      // 卡牌类型
      numField("civilianCards", "民用建筑", { icon: "🏛️", max: 10, group: "建筑" }),
      numField("scientificCards", "科技建筑", { icon: "🔬", max: 10, group: "建筑" }),
      numField("commercialCards", "商业建筑", { icon: "🏪", max: 10, group: "建筑" }),
      numField("militaryCards", "军事建筑", { icon: "⚔️", max: 10, group: "建筑" }),
      numField("guildCards", "公会建筑", { icon: "🎭", max: 5, group: "建筑" }),
      // 奇迹
      numField("wonderStages", "已建奇迹阶段", { icon: "🏛️", max: 3, group: "奇迹" }),
      // 科技符号
      numField("compass", "罗盘", { icon: "🧭", max: 5, group: "科技符号" }),
      numField("tablet", "泥板", { icon: "📋", max: 5, group: "科技符号" }),
      numField("gear", "齿轮", { icon: "⚙️", max: 5, group: "科技符号" }),
      // 得分
      numField("totalScore", "总分", { icon: "🏆", max: 100, group: "得分" }),
    ],
  },
  globalFields: [
    selectField("currentAge", "当前时代", {
      options: [
        { label: "时代I", value: "1" },
        { label: "时代II", value: "2" },
        { label: "时代III", value: "3" },
      ],
      default: "1",
      group: "全局",
    }),
    numField("cardsInHand", "手牌数", { icon: "🃏", max: 7, default: 7, group: "全局" }),
  ],
};

// ── 车票之旅 (Ticket to Ride) ──
const TICKET_TO_RIDE_CONFIG: GameConfig = {
  id: "ticket-to-ride",
  name: "车票之旅",
  minPlayers: 2,
  maxPlayers: 5,
  defaultPlayers: 4,
  hasScore: true,
  scoreLabel: "总分",
  scoreMax: 300,
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["抽车票卡", "声明路线", "抽目的地票"],
    default: "抽车票卡",
  },
  playerTemplate: {
    fields: [
      // 车票卡
      numField("trainCards", "车票卡总数", { icon: "🚃", max: 30, group: "车票卡" }),
      numField("redCards", "红色卡", { icon: "🔴", max: 12, group: "车票卡" }),
      numField("blueCards", "蓝色卡", { icon: "🔵", max: 12, group: "车票卡" }),
      numField("greenCards", "绿色卡", { icon: "🟢", max: 12, group: "车票卡" }),
      numField("yellowCards", "黄色卡", { icon: "🟡", max: 12, group: "车票卡" }),
      numField("blackCards", "黑色卡", { icon: "⚫", max: 12, group: "车票卡" }),
      numField("whiteCards", "白色卡", { icon: "⚪", max: 12, group: "车票卡" }),
      numField("orangeCards", "橙色卡", { icon: "🟠", max: 12, group: "车票卡" }),
      numField("purpleCards", "紫色卡", { icon: "🟣", max: 12, group: "车票卡" }),
      numField("wildCards", "万能卡", { icon: "🌈", max: 14, group: "车票卡" }),
      // 路线
      numField("claimedRoutes", "已声明路线数", { icon: "🛤️", max: 45, group: "路线" }),
      numField("trainsLeft", "剩余火车", { icon: "🚂", default: 45, max: 45, group: "路线" }),
      numField("longestRoute", "最长连续路线", { icon: "📏", max: 45, group: "路线" }),
      // 目的地
      numField("destinationTickets", "目的地票数", { icon: "🎫", max: 15, group: "目的地" }),
      numField("completedTickets", "已完成目的地", { icon: "✅", max: 15, group: "目的地" }),
      numField("incompleteTickets", "未完成目的地", { icon: "❌", max: 15, group: "目的地" }),
      // 得分
      numField("routeScore", "路线得分", { icon: "🛤️", max: 200, group: "得分" }),
      numField("destinationScore", "目的地得分", { icon: "🎫", max: 100, group: "得分" }),
      boolField("hasLongestRouteBonus", "最长路线奖励(10分)", { icon: "🏆", group: "得分" }),
      numField("totalScore", "总分", { icon: "🏆", max: 300, group: "得分" }),
    ],
  },
  globalFields: [
    numField("deckRemaining", "牌堆剩余", { icon: "📚", max: 110, default: 96, group: "全局" }),
    numField("faceUpCards", "明牌数", { icon: "🃏", max: 5, default: 5, group: "全局" }),
  ],
};

// ── 瘟疫危机 (Pandemic) ──
const PANDEMIC_CONFIG: GameConfig = {
  id: "pandemic",
  name: "瘟疫危机",
  minPlayers: 2,
  maxPlayers: 4,
  defaultPlayers: 4,
  hasScore: false,
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["行动(4次)", "抽玩家牌", "抽感染牌"],
    default: "行动(4次)",
  },
  playerTemplate: {
    fields: [
      // 角色
      selectField("role", "角色", {
        options: [
          { label: "调度员", value: "dispatcher" },
          { label: "医疗官", value: "medic" },
          { label: "科学家", value: "scientist" },
          { label: "研究员", value: "researcher" },
          { label: "操作专家", value: "operations" },
          { label: "隔离专家", value: "quarantine" },
          { label: "应急预案官", value: "contingency" },
        ],
        group: "角色",
      }),
      // 位置
      selectField("location", "所在城市", {
        options: [
          { label: "亚特兰大", value: "atlanta" },
          { label: "芝加哥", value: "chicago" },
          { label: "旧金山", value: "sf" },
          { label: "纽约", value: "nyc" },
          { label: "伦敦", value: "london" },
          { label: "巴黎", value: "paris" },
          { label: "东京", value: "tokyo" },
          { label: "北京", value: "beijing" },
          { label: "莫斯科", value: "moscow" },
          { label: "开罗", value: "cairo" },
          { label: "孟买", value: "mumbai" },
          { label: "圣保罗", value: "sao-paulo" },
        ],
        default: "atlanta",
        group: "位置",
      }),
      // 手牌
      numField("cityCards", "城市卡数", { icon: "🏙️", max: 20, group: "手牌" }),
      numField("eventCards", "事件卡数", { icon: "⚡", max: 5, group: "手牌" }),
      // 行动
      numField("actionsLeft", "剩余行动", { icon: "🎯", min: 0, max: 4, default: 4, group: "行动" }),
    ],
  },
  globalFields: [
    // 疾病
    boolField("blueCured", "蓝色已治愈", { icon: "🔵", group: "疾病" }),
    boolField("yellowCured", "黄色已治愈", { icon: "🟡", group: "疾病" }),
    boolField("blackCured", "黑色已治愈", { icon: "⚫", group: "疾病" }),
    boolField("redCured", "红色已治愈", { icon: "🔴", group: "疾病" }),
    boolField("blueEradicated", "蓝色已根除", { icon: "🔵", group: "疾病" }),
    boolField("yellowEradicated", "黄色已根除", { icon: "🟡", group: "疾病" }),
    boolField("blackEradicated", "黑色已根除", { icon: "⚫", group: "疾病" }),
    boolField("redEradicated", "红色已根除", { icon: "🔴", group: "疾病" }),
    // 感染
    numField("infectionRate", "感染速率", { icon: "🦠", min: 1, max: 4, default: 2, group: "感染" }),
    numField("outbreakCount", "爆发次数", { icon: "💥", max: 8, group: "感染" }),
    // 牌堆
    numField("playerDeckRemaining", "玩家牌堆", { icon: "📚", max: 60, default: 40, group: "牌堆" }),
    numField("infectionDeckRemaining", "感染牌堆", { icon: "🦠", max: 48, default: 35, group: "牌堆" }),
    selectField("difficulty", "难度", {
      options: [
        { label: "入门(4张流行病)", value: "easy" },
        { label: "标准(5张流行病)", value: "normal" },
        { label: "英雄(6张流行病)", value: "heroic" },
      ],
      default: "normal",
      group: "牌堆",
    }),
  ],
};

// ── 卡卡颂 (Carcassonne) ──
const CARCASSONNE_CONFIG: GameConfig = {
  id: "carcassonne",
  name: "卡卡颂",
  minPlayers: 2,
  maxPlayers: 5,
  defaultPlayers: 3,
  hasScore: true,
  scoreLabel: "得分",
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["放置板块", "派遣随从", "计分结算"],
    default: "放置板块",
  },
  playerTemplate: {
    fields: [
      numField("score", "得分", { icon: "🏆", default: 0, group: "基础" }),
      numField("followers", "剩余随从", { icon: "👤", default: 7, min: 0, max: 7, group: "随从" }),
      numField("roads", "道路分", { icon: "🛤️", default: 0, group: "领域" }),
      numField("cities", "城市分", { icon: "🏰", default: 0, group: "领域" }),
      numField("farms", "农场分", { icon: "🌾", default: 0, group: "领域" }),
      numField("cloisters", "修道院分", { icon: "⛪", default: 0, group: "领域" }),
    ],
  },
  globalFields: [
    numField("tilesRemaining", "剩余板块", { icon: "🧩", default: 71, min: 0, max: 71, group: "牌堆" }),
    numField("completedCities", "完成城市", { icon: "🏰", default: 0, group: "全局" }),
    numField("completedRoads", "完成道路", { icon: "🛤️", default: 0, group: "全局" }),
    boolField("cathedral", "大教堂扩充", { icon: "⛪", default: false, group: "扩充" }),
    boolField("inns", "旅馆扩充", { icon: "🍺", default: false, group: "扩充" }),
  ],
};

// ── 花砖物语 (Azul) ──
const AZUL_CONFIG: GameConfig = {
  id: "azul",
  name: "花砖物语",
  minPlayers: 2,
  maxPlayers: 4,
  defaultPlayers: 2,
  hasScore: true,
  scoreLabel: "得分",
  rounds: { label: "轮次", default: 1, max: 6 },
  phases: {
    label: "阶段",
    options: ["选砖", "铺砖", "计分"],
    default: "选砖",
  },
  playerTemplate: {
    fields: [
      numField("score", "得分", { icon: "🏆", default: 0, group: "基础" }),
      numField("wallRows", "已完成行数", { icon: "🧱", default: 0, min: 0, max: 5, group: "墙面" }),
      numField("floorTiles", "地板砖数", { icon: "📉", default: 0, min: 0, max: 7, group: "地板" }),
      numField("blueTiles", "蓝色砖", { icon: "🔵", default: 0, group: "预备" }),
      numField("yellowTiles", "黄色砖", { icon: "🟡", default: 0, group: "预备" }),
      numField("redTiles", "红色砖", { icon: "🔴", default: 0, group: "预备" }),
      numField("blackTiles", "黑色砖", { icon: "⚫", default: 0, group: "预备" }),
      numField("tealTiles", "青色砖", { icon: "🟢", default: 0, group: "预备" }),
    ],
  },
  globalFields: [
    numField("factoryDisplays", "工厂显示区", { icon: "🏭", default: 5, min: 1, max: 9, group: "全局" }),
    numField("bagTiles", "袋中砖数", { icon: "🛍️", default: 100, min: 0, max: 100, group: "全局" }),
    numField("currentRound", "当前轮", { icon: "🔄", default: 1, min: 1, max: 6, group: "全局" }),
    boolField("firstPlayerTaken", "首轮玩家标记", { icon: "⭐", default: false, group: "标记" }),
  ],
};

// ── 荣耀之城 (Citadels) ──
const CITADELS_CONFIG: GameConfig = {
  id: "citadels",
  name: "荣耀之城",
  minPlayers: 2,
  maxPlayers: 8,
  defaultPlayers: 4,
  hasScore: true,
  scoreLabel: "分数",
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["选角色", "执行角色", "建造", "收税"],
    default: "选角色",
  },
  playerTemplate: {
    fields: [
      numField("score", "分数", { icon: "🏆", default: 0, group: "基础" }),
      numField("gold", "金币", { icon: "💰", default: 2, min: 0, max: 30, group: "资源" }),
      numField("districts", "已建区域", { icon: "🏘️", default: 0, min: 0, max: 8, group: "建筑" }),
      numField("handSize", "手牌数", { icon: "🃏", default: 4, min: 0, max: 15, group: "手牌" }),
      selectField("role", "当前角色", {
        options: [
          { label: "刺客", value: "assassin" },
          { label: "盗贼", value: "thief" },
          { label: "魔术师", value: "magician" },
          { label: "国王", value: "king" },
          { label: "主教", value: "bishop" },
          { label: "商人", value: "merchant" },
          { label: "建筑师", value: "architect" },
          { label: "军阀", value: "warlord" },
          { label: "皇后", value: "queen" },
          { label: "无", value: "none" },
        ],
        default: "none",
        group: "角色",
      }),
      boolField("crowned", "皇冠持有者", { icon: "👑", default: false, group: "标记" }),
      boolField("built8Districts", "已建8区", { icon: "🏰", default: false, group: "标记" }),
    ],
  },
  globalFields: [
    numField("districtDeck", "区域牌堆", { icon: "📚", default: 54, min: 0, max: 54, group: "牌堆" }),
    numField("roleDeck", "角色牌堆", { icon: "🎭", default: 8, min: 0, max: 8, group: "牌堆" }),
    numField("buildLimit", "本回合建造上限", { icon: "🏗️", default: 1, min: 1, max: 3, group: "全局" }),
    boolField("gameEnded", "游戏已结束", { icon: "🏁", default: false, group: "全局" }),
  ],
};

// ── 机密代号 (Codenames) ──
const CODENAMES_CONFIG: GameConfig = {
  id: "codenames",
  name: "机密代号",
  minPlayers: 4,
  maxPlayers: 8,
  defaultPlayers: 4,
  hasScore: false,
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["给出线索", "猜测", "结算"],
    default: "给出线索",
  },
  playerTemplate: {
    fields: [
      selectField("team", "队伍", {
        options: [
          { label: "红队", value: "red" },
          { label: "蓝队", value: "blue" },
          { label: "中立", value: "neutral" },
        ],
        group: "身份",
      }),
      selectField("role", "角色", {
        options: [
          { label: "队长", value: "spymaster" },
          { label: "特工", value: "operative" },
        ],
        group: "身份",
      }),
      numField("wordsGuessed", "已猜中词数", { icon: "🎯", default: 0, group: "成绩" }),
      boolField("alive", "在场", { icon: "✅", default: true, group: "状态" }),
    ],
  },
  globalFields: [
    numField("redWordsLeft", "红队剩余词", { icon: "🔴", default: 8, min: 0, max: 9, group: "进度" }),
    numField("blueWordsLeft", "蓝队剩余词", { icon: "🔵", default: 8, min: 0, max: 9, group: "进度" }),
    numField("timerSeconds", "剩余秒数", { icon: "⏱️", default: 0, min: 0, max: 600, group: "计时" }),
    boolField("redStarts", "红队先手", { icon: "🔴", default: true, group: "标记" }),
    boolField("assassinRevealed", "刺客暴露", { icon: "💀", default: false, group: "标记" }),
    selectField("gameMode", "模式", {
      options: [
        { label: "经典", value: "classic" },
        { label: "图片版", value: "pictures" },
        { label: "双人", value: "duet" },
      ],
      default: "classic",
      group: "设置",
    }),
  ],
};

// ── 血染钟楼 (Blood on the Clocktower) ──
const BLOOD_CONFIG: GameConfig = {
  id: "blood-clocktower",
  name: "血染钟楼",
  minPlayers: 5,
  maxPlayers: 15,
  defaultPlayers: 8,
  hasScore: false,
  rounds: { label: "天数", default: 1, max: 10 },
  phases: {
    label: "阶段",
    options: ["夜晚", "黎明", "白天", "提名", "处决"],
    default: "夜晚",
  },
  playerTemplate: {
    fields: [
      selectField("role", "角色", {
        options: [
          { label: "洗衣妇", value: "washerwoman" },
          { label: "图书管理员", value: "librarian" },
          { label: "调查员", value: "investigator" },
          { label: "厨师", value: "chef" },
          { label: "共情者", value: "empath" },
          { label: "送葬者", value: "undertaker" },
          { label: "僧侣", value: "monk" },
          { label: "守鸦人", value: "ravenkeeper" },
          { label: "处女", value: "virgin" },
          { label: "杀手", value: "slayer" },
          { label: "市长", value: "mayor" },
          { label: "投毒者", value: "poisoner" },
          { label: "间谍", value: "spy" },
          { label: "红唇女郎", value: "scarletwoman" },
          { label: "男爵", value: "baron" },
          { label: "小恶魔", value: "imp" },
          { label: "僵怖", value: "zombuul" },
          { label: "普卡", value: "pukka" },
          { label: "沙巴洛斯", value: "shabaloth" },
          { label: "珀", value: "po" },
        ],
        group: "角色",
      }),
      selectField("alignment", "阵营", {
        options: [
          { label: "善良", value: "good" },
          { label: "邪恶", value: "evil" },
          { label: "未知", value: "unknown" },
        ],
        default: "unknown",
        group: "身份",
      }),
      boolField("alive", "存活", { icon: "✅", default: true, group: "状态" }),
      boolField("poisoned", "中毒", { icon: "☠️", default: false, group: "状态" }),
      boolField("drunk", "醉酒", { icon: "🍺", default: false, group: "状态" }),
      boolField("protected", "受保护", { icon: "🛡️", default: false, group: "状态" }),
      boolField("executed", "已被处决", { icon: "⚰️", default: false, group: "状态" }),
    ],
  },
  globalFields: [
    numField("demonCount", "恶魔数量", { icon: "😈", default: 1, min: 0, max: 3, group: "邪恶" }),
    numField("minionCount", "爪牙数量", { icon: "🦇", default: 2, min: 0, max: 5, group: "邪恶" }),
    numField("outsiderCount", "外来者数量", { icon: "🌙", default: 2, min: 0, max: 5, group: "善良" }),
    numField("executionsToday", "今日处决数", { icon: "⚖️", default: 0, min: 0, max: 3, group: "全局" }),
    numField("nomineesToday", "今日被提名数", { icon: "📢", default: 0, min: 0, max: 15, group: "全局" }),
    selectField("script", "剧本", {
      options: [
        { label: "暗流涌动", value: "troubleshooting" },
        { label: "黯月初升", value: "badmoonrising" },
        { label: "梦殒春宵", value: "sectsandviolets" },
      ],
      default: "troubleshooting",
      group: "设置",
    }),
    boolField("gameEnded", "游戏已结束", { icon: "🏁", default: false, group: "全局" }),
  ],
};

// ── 拉密 (Rummikub) ──
const RUMMIKUB_CONFIG: GameConfig = {
  id: "rummikub",
  name: "拉密",
  minPlayers: 2,
  maxPlayers: 4,
  defaultPlayers: 4,
  hasScore: true,
  scoreLabel: "得分",
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["破冰", "出牌", "抽牌", "结算"],
    default: "破冰",
  },
  playerTemplate: {
    fields: [
      numField("score", "得分", { icon: "🏆", default: 0, group: "基础" }),
      numField("handTiles", "手牌数", { icon: "🃏", default: 14, min: 0, max: 30, group: "手牌" }),
      numField("runsPlayed", "顺子数", { icon: "🔢", default: 0, group: "出牌" }),
      numField("groupsPlayed", "群组数", { icon: "🎨", default: 0, group: "出牌" }),
      boolField("hasBrokenIce", "已破冰", { icon: "🧊", default: false, group: "状态" }),
      boolField("winner", "赢家", { icon: "👑", default: false, group: "状态" }),
    ],
  },
  globalFields: [
    numField("poolTiles", "牌池剩余", { icon: "🏊", default: 52, min: 0, max: 52, group: "全局" }),
    numField("tableRuns", "桌面顺子", { icon: "🔢", default: 0, group: "桌面" }),
    numField("tableGroups", "桌面群组", { icon: "🎨", default: 0, group: "桌面" }),
    boolField("jokersUsed", "百搭牌已用", { icon: "🃏", default: false, group: "标记" }),
    selectField("version", "版本", {
      options: [
        { label: "经典", value: "classic" },
        { label: "豪华", value: "deluxe" },
      ],
      default: "classic",
      group: "设置",
    }),
  ],
};

// ── 阿瓦隆 (Avalon) ──
const AVALON_CONFIG: GameConfig = {
  id: "avalon",
  name: "阿瓦隆",
  minPlayers: 5,
  maxPlayers: 10,
  defaultPlayers: 7,
  hasScore: false,
  rounds: { label: "轮次", default: 1, max: 5 },
  phases: {
    label: "阶段",
    options: ["组队", "投票", "执行任务"],
    default: "组队",
  },
  playerTemplate: {
    fields: [
      // 身份
      selectField("role", "身份", {
        options: [
          { label: "梅林", value: "merlin" },
          { label: "派西维尔", value: "percival" },
          { label: "亚瑟忠臣", value: "loyal" },
          { label: "莫甘娜", value: "morgana" },
          { label: "莫德雷德", value: "mordred" },
          { label: "奥伯伦", value: "oberon" },
          { label: "刺客", value: "assassin" },
        ],
        group: "身份",
      }),
      // 阵营
      selectField("faction", "阵营", {
        options: [
          { label: "正义", value: "good" },
          { label: "邪恶", value: "evil" },
        ],
        group: "身份",
      }),
      // 状态
      boolField("alive", "存活", { icon: "✅", default: true, group: "状态" }),
      boolField("wasOnMission", "曾参与任务", { icon: "🗺️", group: "状态" }),
    ],
  },
  globalFields: [
    // 任务结果
    numField("goodWins", "正义方胜场", { icon: "⚔️", max: 3, group: "任务进度" }),
    numField("evilWins", "邪恶方胜场", { icon: "🗡️", max: 3, group: "任务进度" }),
    numField("currentMission", "当前任务轮", { icon: "🗺️", min: 1, max: 5, default: 1, group: "任务进度" }),
    numField("teamSize", "当前任务人数", { icon: "👥", min: 2, max: 5, group: "任务进度" }),
    // 投票
    numField("rejectCount", "连续否决次数", { icon: "❌", max: 5, group: "投票" }),
    // 特殊角色
    boolField("ladyOfLakeUsed", "湖中仙女已用", { icon: "🧚", group: "特殊" }),
  ],
};

// ── 通用模板 (未知游戏) ──
const GENERIC_CONFIG: GameConfig = {
  id: "generic",
  name: "通用桌游",
  minPlayers: 2,
  maxPlayers: 8,
  defaultPlayers: 4,
  hasScore: true,
  scoreLabel: "得分",
  rounds: { label: "回合", default: 1, max: 99 },
  phases: {
    label: "阶段",
    options: ["准备阶段", "行动阶段", "结算阶段"],
    default: "准备阶段",
  },
  playerTemplate: {
    fields: [
      numField("hp", "血量", { icon: "❤️", default: 10, max: 100, group: "基础" }),
      numField("score", "得分", { icon: "🏆", group: "基础" }),
      numField("gold", "金币", { icon: "💰", default: 5, max: 999, group: "资源" }),
      numField("wood", "木材", { icon: "🪵", max: 99, group: "资源" }),
      numField("food", "食物", { icon: "🍞", max: 99, group: "资源" }),
      numField("stone", "石头", { icon: "🪨", max: 99, group: "资源" }),
    ],
  },
  globalFields: [],
};

// ─── Registry ───

export const GAME_CONFIGS: Record<string, GameConfig> = {
  catan: CATAN_CONFIG,
  splendor: SPLENDOR_CONFIG,
  agricola: AGRICOLA_CONFIG,
  sanguosha: SANGUOSHA_CONFIG,
  monopoly: MONOPOLY_CONFIG,
  werewolf: WEREWOLF_CONFIG,
  "seven-wonders": SEVEN_WONDERS_CONFIG,
  "ticket-to-ride": TICKET_TO_RIDE_CONFIG,
  pandemic: PANDEMIC_CONFIG,
  avalon: AVALON_CONFIG,
  carcassonne: CARCASSONNE_CONFIG,
  azul: AZUL_CONFIG,
  citadels: CITADELS_CONFIG,
  codenames: CODENAMES_CONFIG,
  "blood-clocktower": BLOOD_CONFIG,
  rummikub: RUMMIKUB_CONFIG,
  generic: GENERIC_CONFIG,
};

/** Map game display names to config IDs */
export const GAME_NAME_TO_ID: Record<string, string> = {
  卡坦岛: "catan",
  "Catan": "catan",
  璀璨宝石: "splendor",
  "Splendor": "splendor",
  农场主: "agricola",
  "Agricola": "agricola",
  三国杀: "sanguosha",
  大富翁: "monopoly",
  "Monopoly": "monopoly",
  狼人杀: "werewolf",
  "Werewolf": "werewolf",
  七大奇迹: "seven-wonders",
  "7 Wonders": "seven-wonders",
  车票之旅: "ticket-to-ride",
  "Ticket to Ride": "ticket-to-ride",
  瘟疫危机: "pandemic",
  "Pandemic": "pandemic",
  阿瓦隆: "avalon",
  "Avalon": "avalon",
  卡卡颂: "carcassonne",
  "Carcassonne": "carcassonne",
  花砖物语: "azul",
  "Azul": "azul",
  荣耀之城: "citadels",
  "Citadels": "citadels",
  机密代号: "codenames",
  "Codenames": "codenames",
  血染钟楼: "blood-clocktower",
  "Blood on the Clocktower": "blood-clocktower",
  拉密: "rummikub",
  "Rummikub": "rummikub",
};

/** List of popular games for the selector */
export const POPULAR_GAMES = [
  "卡坦岛",
  "璀璨宝石",
  "农场主",
  "三国杀",
  "狼人杀",
  "大富翁",
  "七大奇迹",
  "车票之旅",
  "瘟疫危机",
  "阿瓦隆",
  "卡卡颂",
  "花砖物语",
  "荣耀之城",
  "机密代号",
  "血染钟楼",
  "拉密",
];

// ─── State Builders ───

/** Build a default player state from a game config */
export function buildDefaultPlayer(config: GameConfig, index: number): PlayerState {
  const fields: Record<string, number | boolean | string> = {};
  for (const f of config.playerTemplate.fields) {
    fields[f.key] = f.default;
  }
  return {
    id: (index + 1).toString(),
    name: `玩家 ${index + 1}`,
    isActive: index === 0,
    fields,
  };
}

/** Build a default global state from a game config */
export function buildDefaultGlobal(config: GameConfig): Record<string, number | boolean | string> {
  const fields: Record<string, number | boolean | string> = {};
  for (const f of config.globalFields) {
    fields[f.key] = f.default;
  }
  return fields;
}

/** Build a complete default game state from a game config */
export function buildDefaultGameState(config: GameConfig): GameState {
  const players = Array.from({ length: config.defaultPlayers }, (_, i) =>
    buildDefaultPlayer(config, i)
  );
  return {
    gameName: config.name,
    configId: config.id,
    currentRound: 1,
    maxRounds: config.rounds?.max ?? 99,
    phase: config.phases?.default ?? "准备阶段",
    players,
    globalFields: buildDefaultGlobal(config),
    log: [`开始游戏：${config.name}`],
    story: {
      enabled: false,
      entries: [],
      loading: false,
    },
  };
}

/** Find the best matching config for a game name */
export function findGameConfig(gameName: string): GameConfig {
  const configId = GAME_NAME_TO_ID[gameName];
  if (configId && GAME_CONFIGS[configId]) {
    return GAME_CONFIGS[configId];
  }
  // Fuzzy match
  const lowerName = gameName.toLowerCase();
  for (const [name, id] of Object.entries(GAME_NAME_TO_ID)) {
    if (lowerName.includes(name.toLowerCase()) || name.toLowerCase().includes(lowerName)) {
      return GAME_CONFIGS[id];
    }
  }
  return GENERIC_CONFIG;
}

// ─── Legacy compat (for upload status) ───
export interface UploadStatus {
  status: "idle" | "uploading" | "processing" | "ready" | "error";
  fileName: string;
  message: string;
}

// ─── Dynamic Config helpers ───

/** Build a GameConfig from a dynamic config object returned by /api/upload */
export function normalizeDynamicConfig(raw: Record<string, unknown>): GameConfig {
  const extractFields = (arr: unknown[]): FieldDef[] => {
    if (!Array.isArray(arr)) return [];
    return arr.map((f: unknown) => {
      const r = f as Record<string, unknown>;
      return {
        key: String(r.key ?? ""),
        label: String(r.label ?? r.key ?? ""),
        type: (r.type as "number" | "boolean" | "select") ?? "number",
        default: (r.default !== undefined && r.default !== null && typeof r.default !== "object"
          ? r.default
          : r.type === "boolean" ? false : 0) as string | number | boolean,
        group: String(r.group ?? "通用"),
        min: r.min !== undefined ? Number(r.min) : undefined,
        max: r.max !== undefined ? Number(r.max) : undefined,
        step: r.step !== undefined ? Number(r.step) : undefined,
        options: Array.isArray(r.options)
          ? r.options.map((o: unknown) =>
              typeof o === "string" ? { label: o, value: o } : (o as { label: string; value: string })
            )
          : undefined,
      } satisfies FieldDef;
    }).filter((f) => f.key);
  };

  const playerFields = extractFields(raw.playerFields as unknown[]);
  const globalFields = extractFields(raw.globalFields as unknown[]);

  // Build options from playerTemplate if present, else default player names
  const playerNames = Array.isArray(raw.playerNames)
    ? raw.playerNames as string[]
    : Array.from({ length: Number(raw.defaultPlayers ?? 4) }, (_, i) => `玩家${i + 1}`);

  return {
    id: String(raw.id ?? "dynamic"),
    name: String(raw.name ?? "自定义桌游"),
    minPlayers: Number(raw.minPlayers ?? 2),
    maxPlayers: Number(raw.maxPlayers ?? 6),
    defaultPlayers: Number(raw.defaultPlayers ?? 4),
    rounds: raw.rounds
      ? {
          label: String((raw.rounds as Record<string, unknown>).label ?? "回合"),
          default: Number((raw.rounds as Record<string, unknown>).default ?? 1),
          max: Number((raw.rounds as Record<string, unknown>).max ?? 99),
        }
      : undefined,
    phases: raw.phases
      ? {
          label: String((raw.phases as Record<string, unknown>).label ?? "阶段"),
          options: Array.isArray((raw.phases as Record<string, unknown>).options)
            ? (raw.phases as Record<string, unknown>).options as string[]
            : ["准备", "进行中", "结束"],
          default: String((raw.phases as Record<string, unknown>).default ?? "准备"),
        }
      : undefined,
    playerTemplate: {
      fields: playerFields,
      options: playerNames.map((name) => ({ label: name, value: name })),
    },
    globalFields,
    hasScore: Boolean(raw.hasScore ?? false),
    scoreLabel: raw.scoreLabel ? String(raw.scoreLabel) : undefined,
    scoreMax: raw.scoreMax !== undefined ? Number(raw.scoreMax) : undefined,
    isDynamic: true,
  };
}
