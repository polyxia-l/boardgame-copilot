import type { StructuredRule } from "./types";

/**
 * Structured rules for each supported board game.
 * These are imported into the knowledge base alongside web-scraped content
 * to provide high-quality, machine-readable rule data for RAG.
 */

export const CATAN_RULES: StructuredRule[] = [
  // ── 胜利条件 ──
  { type: "win_condition", category: "胜利条件", name: "胜利点数", rule: "首先达到10点胜利点数(VP)的玩家获胜", condition: "VP=聚落数+城市数×2+VP卡+最长道路+最大骑士力" },
  // ── 阶段规则 ──
  { type: "phase_rule", category: "阶段", name: "资源产出阶段", rule: "掷两枚骰子，所有玩家根据骰子点数从对应的地形格获得资源", condition: "只有产出数字与骰子点数一致的地形格才产出资源" },
  { type: "phase_rule", category: "阶段", name: "7点规则", rule: "骰子掷出7时，手牌超过7张的玩家需丢弃一半（向下取整），然后移动强盗", condition: "强盗移动到某地形格后，该格不再产出资源，且移动者可从该格相邻的某位玩家随机偷取1张资源" },
  { type: "phase_rule", category: "阶段", name: "交易阶段", rule: "当前玩家可与其他玩家交易资源，或以4:1与银行交易任意资源，或通过港口以3:1或2:1交易", condition: "只有当前活跃玩家可以发起交易" },
  { type: "phase_rule", category: "阶段", name: "建设阶段", rule: "当前玩家可花费资源建造道路、聚落、城市或购买发展卡，建造次数不限", condition: "必须满足资源要求才能建造" },
  // ── 建筑规则 ──
  { type: "action_rule", category: "建筑", name: "道路", rule: "花费1木材+1砖块建造1条道路", condition: "道路必须连接到已有的道路、聚落或城市；道路不能穿过其他玩家的建筑" },
  { type: "action_rule", category: "建筑", name: "聚落", rule: "花费1木材+1砖块+1小麦+1羊毛建造1个聚落", condition: "聚落必须建在己方道路的端点，且与所有现有聚落/城市至少相隔1条边；每个聚落值1VP" },
  { type: "action_rule", category: "建筑", name: "城市", rule: "花费2小麦+3矿石将1个聚落升级为城市", condition: "只能升级已有的聚落，不能直接建造城市；城市值2VP，产出2份资源" },
  { type: "action_rule", category: "建筑", name: "购买发展卡", rule: "花费1小麦+1羊毛+1矿石购买1张发展卡", condition: "发展卡从牌堆顶抽取；本回合购买的卡牌不能立即使用" },
  // ── 卡牌规则 ──
  { type: "card_rule", category: "发展卡", name: "骑士卡", rule: "打出骑士卡可移动强盗并从相邻玩家偷取1张资源", condition: "每回合最多打出1张发展卡；打出不占出牌阶段" },
  { type: "card_rule", category: "发展卡", name: "最大骑士力", rule: "最先打出3张骑士卡的玩家获得最大骑士力标记，得2VP", condition: "若被其他玩家超越(打出更多骑士卡)则失去标记" },
  { type: "card_rule", category: "发展卡", name: "最长道路", rule: "拥有最长连续道路(至少5段)的玩家获得最长道路标记，得2VP", condition: "道路被其他玩家建筑截断或被超越时失去标记；连续道路不能穿过其他玩家的聚落/城市" },
  { type: "card_rule", category: "发展卡", name: "进步卡", rule: "进步卡包括道路建设(免费建2条路)、发明(免费取2资源)、垄断(从所有玩家夺取指定资源)", condition: "打出后立即执行效果" },
  { type: "card_rule", category: "发展卡", name: "VP卡", rule: "VP卡直接增加1点胜利点数", condition: "VP卡不需打出，在手牌中即计分；但VP不公开" },
  // ── 港口 ──
  { type: "resource_rule", category: "港口", name: "通用港口", rule: "3:1比例与银行交易任意资源", condition: "必须在港口旁建有聚落才能使用" },
  { type: "resource_rule", category: "港口", name: "专用港口", rule: "2:1比例交易指定资源", condition: "每种专用港口只接受特定资源的2:1交易" },
];

export const SANGUOSHA_RULES: StructuredRule[] = [
  // ── 胜利条件 ──
  { type: "win_condition", category: "胜利条件", name: "主公胜利", rule: "主公和忠臣存活，所有反贼和内奸死亡", condition: "主公方获胜" },
  { type: "win_condition", category: "胜利条件", name: "反贼胜利", rule: "主公死亡且内奸不是最后杀手", condition: "反贼方获胜" },
  { type: "win_condition", category: "胜利条件", name: "内奸胜利", rule: "主公死亡，且内奸是最后存活的角色（或在最后杀死主公时其他角色已全部阵亡）", condition: "内奸单独获胜" },
  // ── 回合流程 ──
  { type: "phase_rule", category: "回合流程", name: "回合结构", rule: "准备阶段→判定阶段→摸牌阶段→出牌阶段→弃牌阶段→结束阶段" },
  { type: "phase_rule", category: "回合流程", name: "摸牌阶段", rule: "从牌堆摸2张牌", condition: "若牌堆不足则洗入弃牌堆" },
  { type: "phase_rule", category: "回合流程", name: "弃牌阶段", rule: "手牌数超过当前体力值时必须弃至等于体力值", condition: "体力为0时进入濒死状态" },
  // ── 基本牌 ──
  { type: "card_rule", category: "基本牌", name: "杀", rule: "每回合通常只能使用一次【杀】，对攻击范围内的一名角色造成1点伤害", condition: "目标必须在攻击范围内(默认1，装备武器后按武器距离计算)；可用【闪】抵消" },
  { type: "card_rule", category: "基本牌", name: "闪", rule: "抵消一张【杀】的效果", condition: "不能主动使用，只能被动打出" },
  { type: "card_rule", category: "基本牌", name: "桃", rule: "回复1点体力，或对濒死角色使用使其回复1点体力", condition: "自己回合可主动使用回复体力；非自己回合只能在有人濒死时使用" },
  // ── 锦囊牌 ──
  { type: "card_rule", category: "锦囊牌", name: "无中生有", rule: "摸2张牌", condition: "即时锦囊，自己回合使用" },
  { type: "card_rule", category: "锦囊牌", name: "决斗", rule: "目标角色与你轮流出【杀】，先不出者受到1点伤害", condition: "由目标角色先出【杀】" },
  { type: "card_rule", category: "锦囊牌", name: "南蛮入侵", rule: "所有其他角色需出1张【杀】，否则受到1点伤害", condition: "从使用者的下家开始依次结算" },
  { type: "card_rule", category: "锦囊牌", name: "万箭齐发", rule: "所有其他角色需出1张【闪】，否则受到1点伤害", condition: "从使用者的下家开始依次结算" },
  { type: "card_rule", category: "锦囊牌", name: "乐不思蜀", rule: "放置于目标判定区，判定阶段进行判定，若为红桃则跳过出牌阶段", condition: "延时锦囊；判定后移入弃牌堆" },
  { type: "card_rule", category: "锦囊牌", name: "闪电", rule: "放置于目标判定区，判定阶段若判定为黑桃2-9则受到3点雷电伤害，否则传给下家", condition: "延时锦囊；伤害不可被【桃】以外的牌抵消" },
  { type: "card_rule", category: "锦囊牌", name: "过河拆桥", rule: "弃置目标1张牌(手牌、装备或判定区)", condition: "即时锦囊" },
  { type: "card_rule", category: "锦囊牌", name: "顺手牵羊", rule: "获得攻击范围内一名角色1张牌(手牌、装备或判定区)", condition: "目标必须在攻击范围内" },
  // ── 装备牌 ──
  { type: "card_rule", category: "装备", name: "武器", rule: "装备武器后攻击范围变为武器标注值，同时可能附加武器技能", condition: "同时只能装备1把武器，新武器替换旧武器" },
  { type: "card_rule", category: "装备", name: "诸葛连弩", rule: "攻击范围1，技能：你可以连续使用任意数量的【杀】", condition: "唯一可突破每回合1杀限制的武器" },
  { type: "card_rule", category: "装备", name: "防具", rule: "装备防具后在受到【杀】时可能触发防御效果", condition: "同时只能装备1件防具" },
  { type: "card_rule", category: "装备", name: "八卦阵", rule: "当你需要使用或打出【闪】时，可判定：若为红色则视为【闪】", condition: "判定失败仍需出【闪】" },
  { type: "card_rule", category: "装备", name: "+1马(防御马)", rule: "其他角色计算与你的距离+1", condition: "不影响你计算与别人的距离" },
  { type: "card_rule", category: "装备", name: "-1马(攻击马)", rule: "你计算与其他角色的距离-1", condition: "不影响别人计算与你的距离" },
  // ── 濒死与死亡 ──
  { type: "combat_rule", category: "濒死", name: "濒死状态", rule: "体力降至0时进入濒死状态，可使用【桃】或发动技能回复体力", condition: "若无人使用【桃】拯救，角色死亡" },
  { type: "combat_rule", category: "死亡", name: "死亡结算", rule: "阵亡角色展示身份牌，弃置所有手牌和装备", condition: "杀死反贼的玩家摸3张牌" },
];

export const WEREWOLF_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "狼人胜利", rule: "狼人数量≥好人数量时狼人获胜", condition: "无需全灭好人" },
  { type: "win_condition", category: "胜利条件", name: "好人胜利", rule: "所有狼人被淘汰", condition: "好人方(村民+神职)全部存活或狼人全灭" },
  { type: "phase_rule", category: "夜晚", name: "狼人行动", rule: "夜晚所有狼人睁眼，共同选择一名玩家杀害", condition: "狼人之间可商议但不能暴露白天身份" },
  { type: "phase_rule", category: "夜晚", name: "预言家行动", rule: "夜晚预言家可查验一名玩家的身份(好人/狼人)", condition: "只能知道阵营，不能知道具体身份" },
  { type: "phase_rule", category: "夜晚", name: "女巫行动", rule: "女巫有1瓶解药(救活被杀者)和1瓶毒药(毒杀1人)，每种各用1次", condition: "同一晚不能同时使用解药和毒药；女巫可自救(首夜)" },
  { type: "phase_rule", category: "夜晚", name: "守卫行动", rule: "守卫每晚可守护1人，被守护者免受狼人杀害", condition: "不能连续两晚守护同一人；守卫与女巫解药冲突时被守护者死" },
  { type: "phase_rule", category: "白天", name: "发言", rule: "存活玩家依次发言，可陈述观点、怀疑他人", condition: "发言顺序由法官决定，通常从死者的下一位开始" },
  { type: "phase_rule", category: "白天", name: "投票", rule: "发言后所有存活玩家同时投票，得票最多者出局", condition: "平票时通常由警长决定是否再投或无人出局" },
  { type: "special_rule", category: "警长", name: "警长", rule: "警长票算1.5票，发言时最后发言，被杀时可移交警长徽章", condition: "第一天白天选举产生" },
  { type: "card_rule", category: "猎人", name: "猎人技能", rule: "猎人死亡时可开枪带走1名玩家", condition: "被女巫毒死时不能开枪；主动选择是否开枪" },
  { type: "card_rule", category: "白痴", name: "白痴技能", rule: "被投票出局时可翻牌免死，此后失去投票权但可发言", condition: "仅限投票出局触发，被狼杀或毒杀无效" },
];

export const SPLENDOR_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "首先达到15点声望的玩家触发最后一轮，该轮结束后声望最高者获胜" },
  { type: "phase_rule", category: "行动", name: "取宝石", rule: "从银行取3种不同颜色宝石各1个，或取2个同色宝石(银行该色≥4时)", condition: "手牌宝石总数不能超过10" },
  { type: "phase_rule", category: "行动", name: "购买发展卡", rule: "支付发展卡所需的宝石费用，获得该卡和其声望值", condition: "永久折扣可抵扣对应颜色的费用" },
  { type: "phase_rule", category: "行动", name: "预留发展卡", rule: "从展示区或牌堆顶预留1张卡，获得1个黄金(百搭)", condition: "每人最多预留3张卡" },
  { type: "resource_rule", category: "永久折扣", name: "永久折扣", rule: "每张已购买的发展卡提供1个对应颜色的永久折扣", condition: "购买新卡时每有1张同色折扣卡，该颜色费用-1" },
  { type: "special_rule", category: "贵族", name: "贵族板块", rule: "回合结束时若拥有足够数量的对应发展卡，自动获得1个贵族(3声望)", condition: "不需消耗发展卡；每回合最多获得1个贵族" },
];

export const AGRICOLA_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "14回合结束后，农场分数最高的玩家获胜" },
  { type: "phase_rule", category: "回合流程", name: "回合结构", rule: "翻出回合行动卡→轮流出工人→收回工人→收获(特定回合)" },
  { type: "phase_rule", category: "回合流程", name: "放置工人", rule: "每回合每名家庭成员可执行1个行动，每人轮流放置1个工人", condition: "已被占用的行动格不能再放工人" },
  { type: "phase_rule", category: "收获", name: "丰收节", rule: "在第4/7/9/11/13/14回合末执行收获：从农田收获谷物/蔬菜、动物繁殖、喂食", condition: "每个家庭成员需消耗2食物，不足则获得乞讨标记(-3分)" },
  { type: "resource_rule", category: "食物", name: "喂食", rule: "丰收节时每名家庭成员需2食物，可用谷物(1食物)或蔬菜(1食物)或烤面包(谷物→食物)", condition: "食物不足时每缺1食物获得1个乞讨标记" },
  { type: "action_rule", category: "建设", name: "建造房间", rule: "花费5木材+2芦苇(木屋)或5粘土+2芦苇(砖房)或5石头+2芦苇(石屋)", condition: "新建房间必须与已有房间相邻" },
  { type: "action_rule", category: "建设", name: "改建", rule: "花费1芦苇+木材/粘土/石头将木屋升级为砖房或石房", condition: "每改建1个房间消耗对应材料" },
  { type: "action_rule", category: "动物", name: "动物繁殖", rule: "丰收节时，若某类动物≥2只则+1只(前提是有空间)", condition: "动物需放入牧场或房间(每种动物每牧场/房间最多容纳)" },
];

export const MONOPOLY_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "其他所有玩家破产后，最后存活的玩家获胜" },
  { type: "phase_rule", category: "回合", name: "掷骰移动", rule: "掷2枚骰子按点数前进，到达后执行对应格效果", condition: "掷出双数可再掷一次，连续3次双数进监狱" },
  { type: "phase_rule", category: "回合", name: "监狱规则", rule: "在监狱中可尝试掷双数出狱、使用免狱卡或支付50元出狱", condition: "3回合后强制支付50元出狱" },
  { type: "action_rule", category: "地产", name: "购买地产", rule: "到达无主地产时可以标价购买", condition: "不购买则拍卖" },
  { type: "action_rule", category: "地产", name: "建造房屋", rule: "拥有完整色组时可建造房屋，租金随房屋数量增加", condition: "必须均匀建造(同一色组内房屋数差值不超过1)；房屋总数有限(32栋)" },
  { type: "action_rule", category: "地产", name: "升级酒店", rule: "1色组4栋房屋可升级为1间酒店", condition: "酒店总数有限(12间)；需归还4栋房屋到银行" },
  { type: "resource_rule", category: "租金", name: "租金计算", rule: "租金=地产基础租金×(1+房屋/酒店加成)，有完整色组无房屋时租金×2", condition: "抵押的地产不收租金" },
];

export const SEVEN_WONDERS_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "3个时代结束后总分最高者获胜", condition: "总分=军事+金币(3枚=1分)+民用+科技+商业+公会+奇迹" },
  { type: "phase_rule", category: "回合", name: "传牌", rule: "时代I/III向左传，时代II向右传，每回合选1张牌执行后传剩余手牌", condition: "每时代共6回合" },
  { type: "action_rule", category: "行动", name: "建造建筑", rule: "支付资源费用建造卡牌所示建筑", condition: "可用自己资源或向邻居购买(2金币/资源)" },
  { type: "action_rule", category: "行动", name: "建造奇迹", rule: "将1张手牌面朝下放在奇迹板上，支付资源费用，获得奇迹阶段奖励", condition: "每人最多建3个奇迹阶段" },
  { type: "action_rule", category: "行动", name: "弃牌换金币", rule: "将1张手牌弃掉获得3金币", condition: "不获得其他效果" },
  { type: "resource_rule", category: "科技", name: "科技计分", rule: "相同符号集齐N个得N²分(如3罗盘=9分)，每种不同符号各1个得7分", condition: "科技符号有罗盘、泥板、齿轮三种" },
];

export const TICKET_TO_RIDE_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "游戏结束时总分最高者获胜", condition: "总分=路线分+目的地票(完成)-目的地票(未完成)+最长路线奖励" },
  { type: "phase_rule", category: "行动", name: "声明路线", rule: "支付对应颜色和数量的车票卡来占领路线", condition: "灰色路线可用任意颜色但必须同色；长途路线分值更高" },
  { type: "phase_rule", category: "行动", name: "抽车票卡", rule: "从5张明牌或牌堆中抽取车票卡，抽2张(明牌中的机车只算1张)", condition: "每回合只能执行1种行动" },
  { type: "phase_rule", category: "行动", name: "抽目的地票", rule: "抽取3张目的地票，至少保留1张", condition: "未完成的目的地票在游戏结束时扣分" },
  { type: "special_rule", category: "特殊", name: "最长路线", rule: "拥有最长连续路线的玩家额外获得10分", condition: "连续路线不能重复经过同一段" },
];

export const PANDEMIC_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "发现所有4种疾病的解药即获胜", condition: "不需根除，只需发现解药" },
  { type: "win_condition", category: "失败条件", name: "失败条件", rule: "任一条件即失败：8次爆发/某种疾病方块不足需放置时/玩家牌堆抽完", condition: "三种失败条件任一触发" },
  { type: "phase_rule", category: "回合", name: "行动阶段", rule: "每回合4个行动点，可执行：移动/治疗/建造研究所/发现解药/共享知识", condition: "可混合使用不同行动" },
  { type: "phase_rule", category: "回合", name: "抽牌阶段", rule: "从玩家牌堆抽2张牌，抽到流行病牌时执行4步效果", condition: "手牌上限7张，超出需弃牌" },
  { type: "phase_rule", category: "回合", name: "传染阶段", rule: "从传染牌堆抽2张(城市牌数随传染速率增加)，对应城市各放1个疾病方块", condition: "已有方块的城市再放会导致爆发" },
  { type: "action_rule", category: "发现解药", name: "发现解药", rule: "在同一研究所城市，消耗5张同色城市牌发现该色解药", condition: "发现解药后该色疾病可直接治疗(不再传播)但方块不自动移除" },
  { type: "special_rule", category: "爆发", name: "爆发", rule: "某城市已有3个同色方块时再放1个，不放置而是向所有相邻城市各传播1个", condition: "连锁爆发(相邻城市也超3个)时继续传播，但同一城市同一次爆发只传播1次" },
];

export const CARCASSONNE_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "游戏结束时(所有板块放完后)得分最高者获胜", condition: "最终计分含未完成的道路/城市/修道院/农田" },
  { type: "phase_rule", category: "回合", name: "放置板块", rule: "从供应堆抽取1个地形板块，放置到与已有板块边缘匹配的合法位置", condition: "道路对道路、城市对城市、草地相邻；若无法放置则放回堆底重抽" },
  { type: "phase_rule", category: "回合", name: "派遣随从", rule: "放置板块后可将1名随从部署到该板块的道路/城市/修道院/农田区域", condition: "该区域已有其他玩家随从时不可放置；每人共7名随从" },
  { type: "phase_rule", category: "回合", name: "召回随从", rule: "当某区域(道路/城市/修道院)完全封闭时，该区域的所有随从立即返回玩家手中", condition: "农田只能在游戏结束时收回" },
  { type: "action_rule", category: "计分", name: "道路", rule: "封闭的道路每板块1分；含旅店图标则翻倍", condition: "道路两端必须有交叉路口或城市/修道院" },
  { type: "action_rule", category: "计分", name: "城市", rule: "封闭的城市每板块2分，每面盾标额外+2分", condition: "城市必须完全闭合(无开放边缘)" },
  { type: "action_rule", category: "计分", name: "修道院", rule: "修道院及周围8个格子全部放满板块时得9分", condition: "修道院周围每有1个相邻板块+1分" },
  { type: "action_rule", category: "计分", name: "农田", rule: "游戏结束时，占领农田的玩家获得该农田连接的所有完整城市每城3分", condition: "农田只在终局计分" },
];

export const AZUL_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "完成1面5×5墙面(填满1整行)的玩家触发终局，此时总分最高者获胜", condition: "若同时填满多行，终局照常进行" },
  { type: "phase_rule", category: "回合", name: "取瓷砖", rule: "从工厂展示区或中央区域取走所有同色瓷砖，放入预备行", condition: "每回合必须从同一个展示区/中央取1种颜色的全部瓷砖" },
  { type: "phase_rule", category: "回合", name: "铺设墙面", rule: "当某预备行放满后，每回合结束时将该行最右侧1块瓷砖铺到墙面，其余放入弃货区(扣分)", condition: "墙面每行有固定的颜色/位置要求" },
  { type: "resource_rule", category: "计分", name: "行计分", rule: "铺设瓷砖时立即得分：每有1个相邻的横向/纵向瓷砖各得1分", condition: "同时有横向和纵向相邻时两部分分别计算" },
  { type: "special_rule", category: "终局", name: "终局奖励", rule: "填满1整行+2分，填满1整列+7分，集齐5种颜色+10分", condition: "同一玩家可能获得多项奖励" },
  { type: "special_rule", category: "惩罚", name: "弃货扣分", rule: "未铺满的预备行瓷砖被丢弃时，第1块-1分，第2块-1分，第3块-2分，第4块-2分，第5块-3分", condition: "负数可累积" },
];

export const CITADELS_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "某玩家建造8座地区时触发终局，该轮结束后总分最高者获胜", condition: "终局时建造8座地区额外得4分，最先建满得2分(基础版)" },
  { type: "phase_rule", category: "回合", name: "选角色", rule: "从角色牌中按轮次选择1个角色(每轮翻开1张随机角色不选，王冠持有者先选)", condition: "1-4人时翻2张(1张明1张暗)；5人时翻1张暗" },
  { type: "phase_rule", category: "回合", name: "角色行动", rule: "按角色编号(1-8)依次行动：可执行角色技能、抽2张地区牌保留1张(或取2金币)、建造1座地区", condition: "每回合最多建造1座地区" },
  { type: "action_rule", category: "建造", name: "建造地区", rule: "支付金币建造1座手牌中的地区，建造后放置到城市区", condition: "同类型地区每城最多1座；不同颜色对应不同费用" },
  { type: "action_rule", category: "角色", name: "刺客(1)", rule: "选择1个角色暗杀，被暗杀角色本轮不能行动", condition: "不揭示被暗杀者身份" },
  { type: "action_rule", category: "角色", name: "盗贼(2)", rule: "选择1个角色盗窃，该角色行动时需将金币全部交给盗贼", condition: "不能盗窃刺客或被暗杀的角色" },
  { type: "action_rule", category: "角色", name: "魔术师(3)", rule: "可换光手牌(与牌堆换)或交换手牌(与1名玩家)", condition: "二选一" },
  { type: "action_rule", category: "角色", name: "国王(4)", rule: "获得王冠标记(下轮先选角色)；黄色地区每座+1金币", condition: "回合结束时收取" },
  { type: "action_rule", category: "角色", name: "主教(5)", rule: "蓝色地区每座+1金币；建筑不能被军阀摧毁", condition: "回合结束时收取" },
  { type: "action_rule", category: "角色", name: "商人(6)", rule: "回合开始时额外+1金币；绿色地区每座+1金币", condition: "回合开始时+1，结束时收取地区收益" },
  { type: "action_rule", category: "角色", name: "建筑师(7)", rule: "回合开始时抽2张额外地区牌；每回合可建造最多3座地区", condition: "仍需支付费用" },
  { type: "action_rule", category: "角色", name: "军阀/军阀(8)", rule: "红色地区每座+1金币；可支付金币摧毁其他玩家1座地区(不能是主教且有费用上限)", condition: "摧毁费用=地区费用-1(至少1金币)" },
];

export const CODENAMES_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "红队胜利", rule: "所有红色目标词被正确猜出时红队获胜", condition: "抢先猜完己方所有词" },
  { type: "win_condition", category: "胜利条件", name: "蓝队胜利", rule: "所有蓝色目标词被正确猜出时蓝队获胜", condition: "抢先猜完己方所有词" },
  { type: "win_condition", category: "失败条件", name: "失败条件", rule: "猜中黑色暗杀者词的一方立即失败；或某方错误猜中对方词导致对方先完成", condition: "暗杀者词是致命的" },
  { type: "phase_rule", category: "回合", name: "给出线索", rule: "队长说出一个词语和1个数字(表示与线索相关的己方目标词数量)", condition: "线索不能是桌面上的任何词；不能是同音词或部分匹配" },
  { type: "phase_rule", category: "回合", name: "猜测", rule: "队员讨论后选择1个他们认为相关的词，队长用卡片指示正确/错误/中立/暗杀者", condition: "猜对可继续猜(最多N+1次，N为数字)；猜错(中立/对方词)回合结束；猜中暗杀者直接失败" },
  { type: "special_rule", category: "特殊", name: "0或无限", rule: "队长可说'零'或'无限'，表示没有或任意数量的关联词", condition: "此时队员可猜测任意数量(但仍需避免暗杀者和对方词)" },
];

export const BLOOD_ON_THE_CLOCKTOWER_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "好人胜利", rule: "所有恶魔被处决后好人获胜", condition: "恶魔是唯一的坏人(可能存在爪牙)" },
  { type: "win_condition", category: "胜利条件", name: "坏人胜利", rule: "存活好人数量≤存活坏人数量时坏人获胜", condition: "坏人含恶魔和爪牙" },
  { type: "phase_rule", category: "夜晚", name: "恶魔行动", rule: "恶魔选择1名玩家杀害", condition: "被杀害的玩家死亡(但某些角色能力可能阻止)" },
  { type: "phase_rule", category: "夜晚", name: "角色技能", rule: "说书人按顺序唤醒各角色执行夜间技能(查验、保护、信息等)", condition: "技能顺序由说书人控制；部分角色只在特定夜晚行动" },
  { type: "phase_rule", category: "白天", name: "公开讨论", rule: "所有存活玩家自由讨论，分享信息(真话或谎言)", condition: "已死亡玩家仍可发言(但每轮只能发言1次)" },
  { type: "phase_rule", category: "白天", name: "提名", rule: "每名存活玩家每轮可提名1人，被提名者进入投票", condition: "已死亡玩家不能提名但可以投票(每轮1票)" },
  { type: "phase_rule", category: "白天", name: "处决", rule: "得票最高且超过存活玩家半数者被处决", condition: "平票时无人被处决；被处决者死亡并公开身份" },
  { type: "special_rule", category: "死亡", name: "死亡规则", rule: "死亡玩家保留身份但不使用技能，仍可发言和投票(限制次数)", condition: "恶魔能力仍可击杀已死亡玩家(针对某些角色)" },
  { type: "special_rule", category: "疯狂", name: "疯狂", rule: "某些角色会使玩家'疯狂'，若玩家公开违反疯狂规则则触发惩罚", condition: "疯狂是隐藏规则，玩家可能不自知" },
];

export const RUMMIKUB_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "胜利条件", rule: "首先将手牌全部打出(放满盘面)的玩家宣布'Rummikub!'并获胜", condition: "必须全部打空手牌" },
  { type: "phase_rule", category: "破冰", name: "破冰", rule: "首次出牌时，所出的牌组总和必须≥30分", condition: "可使用多个牌组凑够30分；若失败则收回牌并摸3张惩罚" },
  { type: "phase_rule", category: "回合", name: "出牌", rule: "玩家回合可执行：出1个或多个合法牌组(顺子/同花)到桌面，或从牌堆摸1张牌并结束回合", condition: "出完牌后必须保证桌面上所有牌组始终合法" },
  { type: "action_rule", category: "牌组", name: "顺子", rule: "3张或以上连续数字的牌，颜色可以不同，但必须是连续数字", condition: "如3-4-5红蓝黑；1-13可循环" },
  { type: "action_rule", category: "牌组", name: "同花", rule: "3-4张相同数字的牌，颜色必须各不相同", condition: "如7红+7蓝+7黑；不能使用同一颜色重复" },
  { type: "action_rule", category: "重组", name: "重组", rule: "玩家可拆解、重排桌面上已有的牌组，加入自己的牌后重新组成合法牌组", condition: "重组后所有牌组必须合法，不能有无归属的牌" },
  { type: "special_rule", category: "万能牌", name: "万能牌", rule: "万能牌(Joker)可代替任意数字和颜色，但在同花中颜色必须与同组其他牌不同", condition: "某玩家手牌剩余1张时不能出万能牌作为最后一张" },
  { type: "special_rule", category: "计时", name: "超时惩罚", rule: "若玩家在规定时间内未完成重组/出牌，收回所有移动的牌并摸3张惩罚", condition: "不同版本时间不同(通常60-120秒)" },
];

export const AVALON_RULES: StructuredRule[] = [
  { type: "win_condition", category: "胜利条件", name: "正义方胜利", rule: "成功完成3次任务", condition: "无需全灭邪恶方" },
  { type: "win_condition", category: "胜利条件", name: "邪恶方胜利", rule: "3次任务失败，或5次组队提案被否决后邪恶方直接获胜", condition: "5次否决意味着民心尽失" },
  { type: "phase_rule", category: "任务", name: "组队", rule: "队长选择指定人数的队员组成任务队，全体投票是否批准", condition: "5次否决后邪恶方自动获胜" },
  { type: "phase_rule", category: "任务", name: "执行任务", rule: "被选队员秘密选择成功或失败牌", condition: "正义方只能选成功，邪恶方可选成功或失败；多数失败牌=任务失败" },
  { type: "special_rule", category: "角色", name: "梅林", rule: "知道所有邪恶方成员身份，但不能直接暴露，需隐晦引导正义方", condition: "游戏结束刺客可猜梅林，猜中则邪恶方逆转获胜" },
  { type: "special_rule", category: "角色", name: "刺客", rule: "游戏结束时若正义方胜利，刺客猜测谁是梅林，猜中则邪恶方逆转获胜", condition: "只有正义方胜利时刺客才有猜测机会" },
  { type: "special_rule", category: "角色", name: "派西维尔", rule: "知道梅林和莫甘娜中谁是梅林(但看到两人举手不知哪位是真)", condition: "需保护梅林不被刺客识别" },
  { type: "special_rule", category: "湖中仙女", name: "湖中仙女", rule: "从第2轮起，每轮任务后湖中仙女可查看1名玩家是否为正义方，然后传递仙女标记", condition: "不能对同一人连续使用" },
];

export const GENERIC_RULES: StructuredRule[] = [
  { type: "general", category: "通用", name: "基本规则", rule: "请先搜索具体桌游规则，当前为通用模板，无法提供精确规则解答" },
];

/** Map config ID to structured rules */
export const GAME_RULES_MAP: Record<string, StructuredRule[]> = {
  catan: CATAN_RULES,
  sanguosha: SANGUOSHA_RULES,
  werewolf: WEREWOLF_RULES,
  splendor: SPLENDOR_RULES,
  agricola: AGRICOLA_RULES,
  monopoly: MONOPOLY_RULES,
  "seven-wonders": SEVEN_WONDERS_RULES,
  "ticket-to-ride": TICKET_TO_RIDE_RULES,
  pandemic: PANDEMIC_RULES,
  avalon: AVALON_RULES,
  carcassonne: CARCASSONNE_RULES,
  azul: AZUL_RULES,
  citadels: CITADELS_RULES,
  codenames: CODENAMES_RULES,
  "blood-on-the-clocktower": BLOOD_ON_THE_CLOCKTOWER_RULES,
  rummikub: RUMMIKUB_RULES,
  generic: GENERIC_RULES,
};
