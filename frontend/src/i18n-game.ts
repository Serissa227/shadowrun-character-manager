/**
 * 游戏术语中文翻译 + 功能性描述
 * Chinese translations and functional descriptions for SR5 game terms
 */
import { CHUMMER_ZH } from './i18n-chummer'
import { EXTRA_ZH } from './i18n-extra-zh'
import * as _DESC from './i18n-descriptions'

/** Strip (Rating X) suffix to get base item name */
function stripRating(name: string): string {
  return name.replace(/\s*\(Rating \d+\)$/, '')
}

/** Lookup Chummer official translation, with EXTRA_ZH as fallback.
 *  Automatically strips "(Rating X)" suffix and tries base name. */
function _chummer(table: string, name: string): string | undefined {
  // Direct match first
  const direct = CHUMMER_ZH[table]?.[name] ?? EXTRA_ZH[table]?.[name]
  if (direct) return direct
  // Try base name (without Rating suffix)
  const base = stripRating(name)
  if (base !== name) {
    const baseZh = CHUMMER_ZH[table]?.[base] ?? EXTRA_ZH[table]?.[base]
    if (baseZh) {
      // Extract rating part and append
      const ratingMatch = name.match(/\(Rating \d+\)$/)
      return ratingMatch ? `${baseZh} (${ratingMatch[0]})` : baseZh
    }
  }
  return undefined
}

// ── 属性描述 / Attribute Descriptions ──
export const ATTR_DESC: Record<string, { zh: string; desc: string }> = {
  body:      { zh: '体质', desc: '代表角色的身体强韧度和抗伤能力。影响物理伤害承受、毒素抵抗和负重能力。体质高的角色更能挨打，在街头火拼中活下来的概率更大。' },
  agility:   { zh: '敏捷', desc: '代表角色的身体协调性和精细动作能力。影响所有射击、近战攻击的命中率，以及潜行、开锁等需要灵巧手指的技能。敏捷是战斗型角色的核心属性。' },
  reaction:  { zh: '反应', desc: '代表角色的反应速度和本能闪避能力。影响先攻值（决定战斗中谁先动手）和闪避骰。反应高意味着更快出手、更难被打中。' },
  strength:  { zh: '力量', desc: '代表角色的肌肉力量。影响近战伤害加成、负重上限和攀爬/游泳等体力活动。对近战战士至关重要，对射手则相对次要。' },
  willpower: { zh: '意志', desc: '代表角色的精神韧性和决心。影响精神伤害承受（精神监控器）、法术耗竭抵抗和对精神攻击的防御。法师和任何需要扛精神压力的角色都需要高意志。' },
  logic:     { zh: '逻辑', desc: '代表角色的理性思维和分析能力。影响所有技术技能、矩阵骇入、医疗和学术知识。骇客和技术型角色的核心属性。也是密宗法师的耗竭抵抗属性之一。' },
  intuition: { zh: '直觉', desc: '代表角色的第六感和本能判断力。影响感知（发现隐藏事物）、先攻值和灵视能力。直觉高的角色更难被偷袭，也更擅长在星界中感知魔法活动。' },
  charisma:  { zh: '魅力', desc: '代表角色的社交影响力和个人气场。影响所有社交技能——谈判、欺骗、威吓、领导。脸面人的核心属性。也影响社交极限和萨满传统的耗竭抵抗。' },
}

// ── 特殊属性描述 ──
export const SPECIAL_ATTR_DESC: Record<string, { zh: string; desc: string }> = {
  edge:      { zh: '极限', desc: '代表角色的运气和"主角光环"。可以在关键时刻花费来重骰失败的骰子、额外行动、或在濒死时幸存。极限是唯一所有角色都需要的特殊属性，越高越有保命手段。' },
  magic:     { zh: '魔力', desc: '觉醒者的核心属性。决定施法的骰池、法术的最大力度和武道家的力量点数。魔力越高，法术越强大。安装义体会永久降低魔力上限。' },
  resonance: { zh: '共鸣', desc: '超链者的核心属性。决定编译复合程式和召唤网精的能力。类似法师的魔力，但作用于矩阵而非魔法。' },
  essence:   { zh: '精粹', desc: '代表角色的"灵魂完整度"，初始6.0。安装义体和生体改造会消耗精粹。精粹归零角色死亡。觉醒者的魔力上限 = 精粹整数部分，所以法师装义体要三思。' },
}

// ── 派生数值描述 ──
export const DERIVED_DESC: Record<string, { zh: string; desc: string }> = {
  physicalLimit:  { zh: '肉体极限', desc: '物理行动的成功上限。无论骰出多少成功，都不能超过这个数值。由力量、体质、反应决定。' },
  mentalLimit:    { zh: '精神极限', desc: '精神行动的成功上限。影响骇入、施法、感知等精神类骰的成功上限。由逻辑、直觉、意志决定。' },
  socialLimit:    { zh: '社交极限', desc: '社交行动的成功上限。影响谈判、欺骗、威吓等社交骰的成功上限。由魅力、意志、精粹决定。装太多义体会降低你的社交极限。' },
  initiative:     { zh: '先攻值', desc: '战斗开始时决定行动顺序。先攻值 = 反应 + 直觉 + 先攻骰(1d6起)。接线反射等义体会增加先攻骰数。' },
  physicalMonitor:{ zh: '物理监控器', desc: '能承受多少格物理伤害。填满 = 倒地不起（可能死亡）。= ⌈体质/2⌉ + 8。' },
  stunMonitor:    { zh: '精神监控器', desc: '能承受多少格精神伤害（眩晕弹、法术耗竭等）。填满 = 昏迷。= ⌈意志/2⌉ + 8。' },
}

// ── 觉醒类型描述 ──
export const AWAKENED_DESC: Record<string, { zh: string; desc: string; karma: number }> = {
  mundane:          { zh: '凡俗', desc: '普通人。没有魔法能力，但也不受魔力限制，可以自由安装义体。大多数街头武士、骇客、机师和脸面人都是凡俗。', karma: 0 },
  Adept:            { zh: '武道家', desc: '用魔力强化自身身体的觉醒者。不会施法，但能用"武道力量"让自己跑得比车快、拳头打穿装甲板。力量点数 = 魔力值，免费获得。', karma: 20 },
  AspectedMagician: { zh: '专精法师', desc: '只精通魔法三大分支之一（巫术/咒术/附魔）的觉醒者。比完全法师便宜，但能力受限——比如只会施法不会召唤，或只会召唤不会施法。', karma: 15 },
  FullMagician:     { zh: '完全法师', desc: '掌握全部魔法能力的觉醒者。能施法、召唤精魂、星界投射（灵魂出体）、反制法术。最全能但也最贵。是团队的万能工具箱。', karma: 30 },
  MysticAdept:      { zh: '奥术修士', desc: '同时掌握法术和武道力量的觉醒者。能施法也能用武道力量，但不能星界投射，且武道力量需要额外花业力购买（5业力/点）。', karma: 35 },
  Technomancer:     { zh: '超链者', desc: '能用意念直接与矩阵连接的共鸣者。不需要赛博甲板就能骇入系统，能编译复合程式和召唤网精。矩阵世界的"法师"。', karma: 15 },
}

// ── 技能分类翻译 ──
export const SKILL_CATEGORY_ZH: Record<string, string> = {
  'Combat Active': '战斗技能',
  'Physical Active': '体能技能',
  'Social Active': '社交技能',
  'Magical Active': '魔法技能',
  'Pseudo-Magical Active': '类魔法技能',
  'Resonance Active': '共鸣技能',
  'Technical Active': '技术技能',
  'Vehicle Active': '载具技能',
}

// ── 常用技能中文名 ──
export const SKILL_ZH: Record<string, { zh: string; desc: string }> = {
  'Pistols':          { zh: '手枪', desc: '使用半自动和左轮手枪的能力。最通用的战斗技能，几乎所有暗影狂奔者都会带一把。' },
  'Automatics':       { zh: '自动武器', desc: '使用冲锋枪和突击步枪的能力。全自动压制火力的核心技能。' },
  'Longarms':         { zh: '长管武器', desc: '使用步枪和霰弹枪的能力。适合远距离精确射击或近距离散弹清场。' },
  'Blades':           { zh: '刀剑', desc: '使用刀、剑等刃器近战的能力。武道家和街头武士的近战首选。' },
  'Clubs':            { zh: '棍棒', desc: '使用钝器近战的能力。包括警棍、球棒和电击棍。' },
  'Unarmed Combat':   { zh: '徒手格斗', desc: '拳脚功夫。武道家配合武道力量可以徒手打出惊人伤害。' },
  'Sneaking':         { zh: '潜行', desc: '不被发现地移动的能力。渗透型角色必备。' },
  'Perception':       { zh: '感知', desc: '发现隐藏事物的能力——注意到伏击、找到隐藏的摄像头、听到低语。每个角色都应该有。' },
  'Gymnastics':       { zh: '体操', desc: '翻滚、攀爬、平衡和闪避的能力。战斗中用于全防御。' },
  'Running':          { zh: '奔跑', desc: '长距离奔跑和冲刺的能力。逃跑或追击时用到。' },
  'Swimming':         { zh: '游泳', desc: '水中移动的能力。所在城市是港口城市，偶尔会用到。' },
  'Etiquette':        { zh: '礼仪', desc: '在不同社交场合表现得体的能力。企业宴会、街头交易、黑市拍卖各有不同规矩。' },
  'Negotiation':      { zh: '谈判', desc: '讨价还价和说服他人的能力。脸面人跟约翰逊先生谈报酬的核心技能。' },
  'Con':              { zh: '欺骗', desc: '撒谎和伪装意图的能力。让别人相信你说的鬼话。' },
  'Intimidation':     { zh: '威吓', desc: '用威胁和气场让人害怕的能力。巨魔天然+2。' },
  'Leadership':       { zh: '领导', desc: '指挥和激励团队的能力。在小队战术行动中给队友加骰。' },
  'Impersonation':    { zh: '模仿', desc: '扮演他人的能力。配合伪装可以冒充企业员工混进大楼。' },
  'Performance':      { zh: '表演', desc: '娱乐表演的能力。演戏、唱歌、演奏乐器。' },
  'Spellcasting':     { zh: '施法', desc: '施放法术的能力。法师的核心技能。施法骰 = 施法等级 + 魔力。' },
  'Summoning':        { zh: '召唤', desc: '召唤和控制精魂的能力。召来的精魂可以为你战斗、侦察或执行任务。' },
  'Counterspelling':  { zh: '反制法术', desc: '干扰和解除他人法术的能力。保护团队免受敌方法师攻击。' },
  'Banishing':        { zh: '驱散', desc: '驱逐精魂的能力。遇到敌方召唤的精魂时救命用。' },
  'Binding':          { zh: '束缚', desc: '将召唤的精魂永久绑定服务的能力。束缚的精魂不会自动消散。' },
  'Ritual Spellcasting': { zh: '仪式施法', desc: '进行复杂魔法仪式的能力。需要时间和材料，但效果更持久。' },
  'Assensing':        { zh: '灵视', desc: '在星界观察魔法光环的能力。能看出目标的情绪、是否觉醒、是否被附身。' },
  'Astral Combat':    { zh: '星界战斗', desc: '在星界中战斗的能力。灵魂出体时遇到敌对精魂就靠这个。' },
  'Hacking':          { zh: '骇入', desc: '入侵计算机系统和矩阵节点的能力。骇客的核心技能。' },
  'Cybercombat':      { zh: '矩阵战斗', desc: '在矩阵中与IC（入侵对抗程序）和其他骇客战斗的能力。' },
  'Electronic Warfare': { zh: '电子战', desc: '干扰通讯、截取信号和反追踪的能力。' },
  'Computer':         { zh: '计算机', desc: '日常使用计算机和矩阵检索的能力。搜索信息、编辑文件。' },
  'Software':         { zh: '软件', desc: '编程和修改矩阵程序的能力。' },
  'Hardware':         { zh: '硬件', desc: '修理和改装电子设备的能力。修赛博甲板、装数据插口。' },
  'Compiling':        { zh: '编译', desc: '超链者编译复合程式的能力。类似法师的施法。' },
  'Registering':      { zh: '注册', desc: '超链者注册网精的能力。类似法师的束缚精魂。' },
  'Decompiling':      { zh: '反编译', desc: '超链者解除复合程式和驱逐网精的能力。' },
  'Pilot Ground Craft': { zh: '驾驶地面载具', desc: '驾驶汽车、摩托车和坦克的能力。飙车逃跑时用。' },
  'Pilot Aircraft':   { zh: '驾驶飞行器', desc: '驾驶直升机、飞机和飞行无人机的能力。' },
  'Pilot Watercraft':  { zh: '驾驶水上载具', desc: '驾驶快艇和船只的能力。港口城市，很实用。' },
  'Gunnery':          { zh: '车载武器', desc: '使用载具和无人机上安装的武器的能力。' },
  'First Aid':        { zh: '急救', desc: '现场紧急医疗处理的能力。战斗后稳定伤势。' },
  'Medicine':         { zh: '医疗', desc: '专业医疗治疗的能力。需要设备，但效果比急救好得多。' },
  'Archery':          { zh: '弓箭', desc: '使用弓和弩的能力。安静，不触发金属探测器。' },
  'Throwing Weapons':  { zh: '投掷武器', desc: '投掷手里剑、飞刀和手榴弹的能力。' },
  'Palming':          { zh: '手法', desc: '偷窃、藏匿小物品和扒窃的能力。' },
  'Locksmith':        { zh: '开锁', desc: '撬锁和破解机械/电子锁的能力。' },
  'Demolitions':      { zh: '爆破', desc: '使用炸药和处理爆炸物的能力。开门、拆弹。' },
  'Disguise':         { zh: '伪装', desc: '改变外貌和装扮的能力。配合模仿技能效果拔群。' },
  'Survival':         { zh: '生存', desc: '在野外求生的能力。找食物、搭庇护所、辨别方向。' },
  'Tracking':         { zh: '追踪', desc: '追踪目标的能力。循着脚印、气味或线索找人。' },
  'Navigation':       { zh: '导航', desc: '在陌生地形找路的能力。' },
  'Forgery':          { zh: '伪造', desc: '伪造文件和假证件的能力。' },
  'Armorer':          { zh: '军械', desc: '维修和改装武器护甲的能力。' },
  'Alchemy':          { zh: '炼金术', desc: '将法术效果灌注到物品中的能力。制作法术炸弹和魔药。' },
  'Artificing':       { zh: '造器', desc: '制造永久魔法物品（法器）的能力。' },
  'Disenchanting':    { zh: '祛魔', desc: '解除物品上的魔法效果的能力。' },
  'Escape Artist':    { zh: '脱逃术', desc: '从绳索、手铐和束缚中挣脱的能力。' },
  'Free-Fall':        { zh: '自由落体', desc: '从高处坠落时减轻伤害的能力。跳伞和高空跳跃。' },
  'Heavy Weapons':    { zh: '重武器', desc: '使用火箭筒、榴弹发射器和机关枪等重型武器的能力。' },
  'Instruction':      { zh: '教导', desc: '教授他人技能的能力。可以帮队友训练。' },
  'Pilot Aerospace':  { zh: '驾驶航天器', desc: '驾驶亚轨道飞行器和太空载具的能力。' },
  'Pilot Walker':     { zh: '驾驶步行机', desc: '驾驶双足步行战斗机甲的能力。' },
  'Biotechnology':    { zh: '生物技术', desc: '操作和维护生体改造设备的能力。' },
  'Cybertechnology':  { zh: '义体技术', desc: '安装和维护义体改造的能力。' },
  'Aeronautics Mechanic': { zh: '航空机械', desc: '维修飞行器的能力。' },
  'Automotive Mechanic':  { zh: '汽车机械', desc: '维修地面载具的能力。' },
  'Industrial Mechanic':  { zh: '工业机械', desc: '维修工业设备和重型机械的能力。' },
  'Nautical Mechanic':    { zh: '航海机械', desc: '维修船只和水上载具的能力。' },
  'Animal Handling':  { zh: '驯兽', desc: '训练和控制动物的能力。' },
  'Chemistry':        { zh: '化学', desc: '制造药剂和化学品的能力。可以合成毒素和药物。' },
  'Diving':           { zh: '潜水', desc: '水下活动和深潜的能力。' },
  'Flight':           { zh: '飞行', desc: '有翅膀或飞行能力的角色在空中的机动性。' },
  'Artisan':          { zh: '工匠', desc: '手工制作艺术品和精细物品的能力。' },
  'Exotic Melee Weapon':  { zh: '异型近战武器', desc: '使用特殊近战武器（链锯、单分子鞭等）的能力。' },
  'Exotic Ranged Weapon': { zh: '异型远程武器', desc: '使用特殊远程武器（激光枪、飞镖枪等）的能力。' },
  'Pilot Exotic Vehicle': { zh: '驾驶异型载具', desc: '驾驶非常规载具的能力。' },
  'Arcana':           { zh: '秘法学', desc: '魔法理论和魔法研究的知识。分析法术和魔法现象。' },
}

// ── 武器中文名 ──
export const WEAPON_ZH: Record<string, { zh: string; desc: string }> = {
  // 手枪
  'Ares Predator V':          { zh: 'Ares 掠食者V', desc: '暗影狂奔者的标配重型手枪。可靠、威力大、弹容量充足。SR5世界的"沙漠之鹰"。' },
  'Ares Predator IV':         { zh: 'Ares 掠食者IV', desc: '经典的重型手枪，掠食者系列的上一代。仍然在街头广泛流通。' },
  'Ares Predator III':        { zh: 'Ares 掠食者III', desc: '掠食者系列的老型号，性能稍逊但价格便宜。' },
  'Ares Light Fire 75':       { zh: 'Ares 轻火75', desc: '紧凑型轻手枪，便于隐藏。适合需要低调携带武器的场合。' },
  'Ares Light Fire 70':       { zh: 'Ares 轻火70', desc: '迷你型轻手枪，极易隐藏。伤害较低但胜在隐蔽。' },
  'Browning Ultra-Power':     { zh: 'Browning 超能', desc: '中型重手枪，性能均衡。许多安保人员的标配。' },
  'Colt America L36':         { zh: 'Colt 美洲L36', desc: '经典轻手枪，美国制造。便宜可靠。' },
  'Colt Government 2066':     { zh: 'Colt 政府2066', desc: '大口径重手枪，源自经典1911设计。威力出色。' },
  'Cavalier Deputy':          { zh: 'Cavalier 执法者', desc: '左轮手枪，大口径。适合喜欢复古风格的暗影狂奔者。' },
  'Fichetti Security 600':    { zh: 'Fichetti 安保600', desc: '可折叠的轻手枪，极致便携。通过安检的好帮手。' },
  'Hammerli 620S':            { zh: 'Hammerli 620S', desc: '竞赛级精准手枪。精度极高但弹容量小。' },
  'Ruger Super Warhawk':      { zh: 'Ruger 超级战鹰', desc: '最大口径左轮手枪之一。一发入魂，但后坐力巨大。' },
  'Remington Roomsweeper':    { zh: 'Remington 扫房者', desc: '手枪型霰弹枪。近距离毁灭性武器。' },
  'Taurus Omni-6':            { zh: 'Taurus 全能6', desc: '多口径左轮手枪，可以发射不同类型的弹药。' },
  'Streetline Special':       { zh: '街头特种', desc: '最小最便宜的手枪。几乎人手一把的街头防身武器。' },
  'Walther Palm Pistol':      { zh: 'Walther 掌心枪', desc: '能藏在手掌里的微型手枪。最后的底牌。' },
  // 冲锋枪
  'Ares Crusader II':         { zh: 'Ares 十字军II', desc: '紧凑型冲锋枪，可以单手射击。内置消音器。' },
  'FN P93 Praetor':           { zh: 'FN P93 执政官', desc: '高端冲锋枪，精准度出色。企业安保的最爱。' },
  'HK-227':                   { zh: 'HK-227', desc: '经典冲锋枪，性能均衡。可靠的全自动武器。' },
  'Ingram Smartgun X':        { zh: 'Ingram 智能枪X', desc: '内置智能瞄准系统的冲锋枪。对着开就行，系统帮你瞄。' },
  'SCK Model 100':            { zh: 'SCK 100型', desc: '廉价冲锋枪，黑市常见。便宜但容易卡壳。' },
  'Uzi IV':                   { zh: 'Uzi IV', desc: '经典乌兹冲锋枪的现代版本。紧凑可靠。' },
  // 步枪
  'AK-97':                    { zh: 'AK-97', desc: 'AK系列突击步枪的现代版。全世界最流行的步枪，便宜耐操。' },
  'Ares Alpha':               { zh: 'Ares 阿尔法', desc: '高端突击步枪，内置榴弹发射器。军用级武器。' },
  'Ares HVAR':                { zh: 'Ares HVAR', desc: '超高射速突击步枪。弹药消耗极快但火力密度惊人。' },
  'Colt M23':                 { zh: 'Colt M23', desc: '标准军用突击步枪。性能均衡，许多佣兵组织的制式装备。' },
  'FN HAR':                   { zh: 'FN HAR', desc: '重型突击步枪，火力强大。比标准突击步枪更重但更猛。' },
  'Yamaha Raiden':            { zh: 'Yamaha 雷电', desc: '日制突击步枪，轻量化设计。适合需要高机动性的场合。' },
  // 霰弹枪
  'Defiance T-250':           { zh: 'Defiance T-250', desc: '标准泵动霰弹枪。近距离清场的经典选择。' },
  'Enfield AS-7':             { zh: 'Enfield AS-7', desc: '半自动霰弹枪。比泵动射速更快。' },
  'PJSS Model 55':            { zh: 'PJSS 55型', desc: '双管霰弹枪。两管齐射的暴力美学。' },
  // 狙击枪
  'Ares Desert Strike':       { zh: 'Ares 沙漠打击', desc: '模块化狙击步枪，可拆解隐藏。暗杀者的首选。' },
  'Cavalier Arms Crockett EBR': { zh: 'Cavalier EBR', desc: '精确射手步枪，介于突击步枪和狙击枪之间。' },
  'Ranger Arms SM-5':         { zh: 'Ranger SM-5', desc: '远距离狙击步枪，极远射程和精度。一公里外取人性命。' },
  'Barret Model 122':         { zh: 'Barret 122', desc: '反器材大口径狙击步枪。能打穿轻装甲车辆。' },
  // 近战
  'Combat Knife':              { zh: '战斗刀', desc: '标准战术刀。每个暗影狂奔者都应该带一把。' },
  'Katana':                    { zh: '武士刀', desc: '传统日式长刀。优秀的斩切武器。' },
  'Survival Knife':            { zh: '求生刀', desc: '多功能求生刀。战斗和野外生存兼用。' },
  'Sword':                     { zh: '长剑', desc: '标准单手长剑。经典近战武器。' },
  'Combat Axe':                { zh: '战斧', desc: '重型斧头。伤害极高但笨重。' },
  'Stun Baton':                { zh: '电击棍', desc: '非致命武器。释放电击造成精神伤害。安保人员常用。' },
  'Extendable Baton':          { zh: '伸缩警棍', desc: '可伸缩的金属警棍。便于携带和隐藏。' },
  'Monofilament Whip':         { zh: '单分子鞭', desc: '用单分子丝制成的战斗鞭。能切割几乎任何物质，但对使用者也很危险。' },
  'Shock Gloves':              { zh: '电击手套', desc: '内置电击装置的手套。徒手格斗时附加电击伤害。' },
  'Forearm Snap Blades':       { zh: '弹簧臂刃', desc: '隐藏在前臂的弹出式刀刃。义体武器。' },
  'Spur':                      { zh: '骨刺', desc: '从指关节弹出的义体刀刃。永远不会被缴械的武器。' },
  'Knucks':                    { zh: '指虎', desc: '拳套/指节铜环。增加徒手伤害。' },
  'Telescoping Staff':         { zh: '伸缩棍', desc: '可伸缩的金属长棍。折叠后便于携带。' },
  // 重武器
  'Panther XXL':               { zh: 'Panther XXL 突击炮', desc: '肩扛式突击炮。对载具和建筑物毁灭性武器。' },
  'Ares Vigorous Assault Cannon': { zh: 'Ares 猛烈突击炮', desc: '重型突击炮。能把巨魔打飞。' },
  'Ingram Valiant':            { zh: 'Ingram 勇者', desc: '轻机枪。持续压制火力。' },
  'Stoner-Ares M202':         { zh: 'Stoner-Ares M202', desc: '通用机枪。中型持续火力支援。' },
}

export function getWeaponZh(name: string): string {
  return WEAPON_ZH[name]?.zh || _chummer('weapons', name) || _chummer('armor', name) || _chummer('cyberware', name) || _chummer('bioware', name) || _chummer('vehicles', name) || _chummer('gear', name) || name
}

export function getWeaponDesc(name: string): string {
  return _DESC.WEAPON_DESCRIPTIONS[name] || WEAPON_ZH[name]?.desc || ''
}

// ── 常用优劣势中文名 ──
export const QUALITY_ZH: Record<string, { zh: string; desc: string }> = {
  // 正面
  'Ambidextrous':    { zh: '双手灵巧', desc: '双手同样灵活，双持武器不受罚。' },
  'Analytical Mind':  { zh: '分析头脑', desc: '逻辑类技能+2骰。适合骇客和技术员。' },
  'Aptitude':         { zh: '天赋', desc: '选择一项技能，该技能等级上限+1（超过6）。' },
  'Catlike':          { zh: '猫般敏捷', desc: '潜行+2骰。天生的隐秘行动者。' },
  'Codeslinger':      { zh: '代码高手', desc: '选择一个矩阵动作，该动作+2骰。骇客专用。' },
  'Double Jointed':   { zh: '关节过伸', desc: '逃脱束缚+2骰。被捆绑时更容易挣脱。' },
  'Exceptional Attribute': { zh: '卓越属性', desc: '选择一项属性，其种族上限+1。突破种族天花板。' },
  'First Impression': { zh: '第一印象', desc: '初次社交+2骰。第一次见面时格外有魅力。' },
  'Guts':             { zh: '胆量', desc: '恐惧抵抗+2骰。面对恐怖场景不会慌。' },
  'High Pain Tolerance': { zh: '高痛阈', desc: '减少伤势对骰池的惩罚。被打了还能继续战斗。' },
  'Lucky':            { zh: '幸运', desc: 'Edge上限+1。比别人多一份运气。' },
  'Natural Athlete':  { zh: '天生运动员', desc: '体能技能组+2骰。跑跳游泳样样行。' },
  'Quick Healer':     { zh: '快速愈合', desc: '自然恢复速度翻倍。伤口好得快。' },
  'Toughness':        { zh: '坚韧', desc: '物理伤害承受+1格。多挨一发子弹。' },
  'Will to Live':     { zh: '求生意志', desc: '溢出伤害致死阈值+1。更难被一击毙命。' },
  // 负面
  'Accident Prone':    { zh: '事故体质', desc: '容易出各种意外事故。GM可以在环境中制造额外的麻烦给你。' },
  'Addiction':         { zh: '成瘾', desc: '对某种物质（BTL、酒精、药物等）上瘾。定期需要满足瘾头，否则受罚。' },
  'Aged':              { zh: '年迈', desc: '角色年事已高。身体属性受限，但可能有丰富的人生经验和人脉。' },
  'Allergy':           { zh: '过敏', desc: '对某种常见物质过敏。接触时受伤或受罚。越常见越严重越值钱。' },
  'Astral Beacon':     { zh: '星界信标', desc: '你的星界信号异常明亮，觉醒者和精魂很容易就能注意到你。' },
  'Bad Luck':          { zh: '霉运', desc: 'GM可以在关键时刻强制你重骰成功的骰子。命运的诅咒。' },
  'Bad Rep':           { zh: '恶名', desc: '你在暗影界名声很差。社交场合受罚，找活更难。' },
  'Code of Honor':     { zh: '荣誉准则', desc: '你恪守一套道德准则（武士道、街头义气等），不能违背，即使这会让任务更难。' },
  'Codeblock':         { zh: '代码盲区', desc: '选择一个矩阵动作，你永远无法正常执行该动作。骇客的噩梦。' },
  'Combat Paralysis':  { zh: '战斗麻痹', desc: '战斗开始时冻住，第一轮先攻-3。对新手暗影狂奔者来说很致命。' },
  'Dependents':        { zh: '家属', desc: '你有需要照顾的家人。他们可能被敌人利用来威胁你。' },
  'Distinctive Style': { zh: '显眼外表', desc: '你有某种非常显眼的外貌特征，别人很容易记住和辨认你。对暗影工作来说很危险。' },
  'Elf Poser':         { zh: '精灵痴', desc: '你不是精灵，但拼命装成精灵的样子。被真精灵发现会很尴尬。' },
  'Gremlins':          { zh: '科技克星', desc: '使用电子设备时有概率故障。手机会莫名死机，枪会卡壳。' },
  'Incompetent':       { zh: '无能', desc: '选择一项技能组，你永远无法学习该组技能。天生的短板。' },
  'Insomnia':          { zh: '失眠症', desc: '难以入睡，休息效果差。长期疲劳影响骰池。' },
  'Loss of Confidence': { zh: '信心丧失', desc: '选择一项技能，使用时必须额外花极限才能正常投骰。心理阴影。' },
  'Low Pain Tolerance': { zh: '低痛阈', desc: '比正常人更怕疼。伤势对骰池的惩罚加倍。' },
  'Ork Poser':         { zh: '兽人痴', desc: '你不是兽人，但拼命装成兽人。通常是人类对兽人文化的过度崇拜。' },
  'Prejudiced':        { zh: '偏见', desc: '你对某个群体有严重偏见。社交中可能引发冲突。' },
  'Scorched':          { zh: '矩阵灼伤', desc: '曾经在矩阵中被严重伤害。面对IC时更容易恐慌。' },
  'Sensitive System':  { zh: '敏感体质', desc: '身体对义体排斥反应强烈。安装义体的精粹消耗翻倍。' },
  'SINner':            { zh: '持有SIN', desc: '你有合法身份（国籍/企业员工证），意味着你在系统里有记录，更容易被追踪。暗影狂奔者通常是黑户。' },
  'Social Stress':     { zh: '社交压力', desc: '特定社交场合下你会紧张失常，社交技能受罚。' },
  'Spirit Bane':       { zh: '精魂宿敌', desc: '某一类精魂敌视你。它们会优先攻击你，且对你更难控制。' },
  'Uncouth':           { zh: '粗鲁', desc: '严重缺乏社交技巧。所有社交技能不能默认使用且受罚。' },
  'Uneducated':        { zh: '未受教育', desc: '缺乏正规教育。技术和学术类技能不能默认使用且受罚。' },
  'Unsteady Hands':    { zh: '手抖', desc: '精细动作困难。射击和开锁等精细技能受罚。' },
  'Weak Immune System': { zh: '免疫力低下', desc: '抵抗疾病和毒素-2骰。在城市的脏街道上很危险。' },
  // 更多正面
  'Bilingual':         { zh: '双语者', desc: '天生掌握两种语言到母语级别。' },
  'Blandness':         { zh: '路人脸', desc: '长相极其普通，不容易被记住。做完事离开后，目击者很难描述你的长相。' },
  'Focused Concentration': { zh: '集中意念', desc: '维持法术时不受骰池惩罚。让法师在维持增益法术的同时还能正常战斗。' },
  'Homegrown':         { zh: '本地人', desc: '你是本地长大的，了解这片土地的每个角落。' },
  'Juryrigger':        { zh: '临时拼凑大师', desc: '用手边材料临时修理设备的能力+2。在资源匮乏时特别有用。' },
  'Magic Resistance':  { zh: '魔法抗性', desc: '天生抵抗法术效果。好处是不容易被敌方法师控制，坏处是队友的增益法术也不好使。' },
  'Mentor Spirit':     { zh: '导师精魂', desc: '你有一个精神导师（狼、鹰、猫等图腾）。获得特定领域的加成，但也有相应的行为约束。' },
  'Natural Hardening': { zh: '天生硬化', desc: '你的矩阵化身天生带有额外防护。对IC的伤害有天然抗性。' },
  'Photographic Memory': { zh: '过目不忘', desc: '记忆力惊人，知识技能+2骰。看过的东西都能记住。' },
  'Resistance to Pathogens': { zh: '病原抗性', desc: '抵抗疾病和毒素+2骰。在霓虹城的环境里很实用。' },
  'Spirit Affinity':   { zh: '精魂亲和', desc: '某类精魂对你天然友好。召唤和控制它们更容易。' },
  'Tough as Nails':    { zh: '铁打不动', desc: '物理或精神监控器+1格。比一般人更能扛。' },
  'Adiposis':          { zh: '肥胖症', desc: '体型过胖，影响敏捷和体能类动作。但体质可能更高。' },
  'AIPS':              { zh: 'AI人格分裂', desc: '矩阵相关的精神疾病。在矩阵中可能突然失控。' },
  'AVRse':             { zh: '虚拟现实恐惧', desc: '对VR虚拟现实有恐惧症。进入全沉浸式矩阵时严重受罚。' },
  "'Ware Intolerance": { zh: '改造不耐', desc: '身体对义体和生体改造有严重排斥反应。安装改造的风险更高。' },
}

// ── 常用法术中文名 ──
export const SPELL_ZH: Record<string, { zh: string; desc: string }> = {
  'Acid Stream':     { zh: '酸液喷射', desc: '喷出一道腐蚀性酸液，造成物理伤害并腐蚀护甲。' },
  'Toxic Wave':      { zh: '毒潮', desc: '范围版酸液攻击，覆盖一片区域。' },
  'Fireball':        { zh: '火球术', desc: '经典范围攻击法术。在目标区域引爆一个火球，对范围内所有目标造成物理伤害。' },
  'Flamethrower':    { zh: '烈焰喷射', desc: '单体火焰攻击，比火球精准但只打一个目标。' },
  'Lightning Bolt':  { zh: '闪电束', desc: '释放一道闪电，造成物理伤害并可能短路电子设备。' },
  'Ball Lightning':  { zh: '球状闪电', desc: '范围版闪电攻击。' },
  'Manabolt':        { zh: '法力箭', desc: '纯魔力攻击，无视物理护甲，直接造成精神伤害。对觉醒目标特别有效。' },
  'Manaball':        { zh: '法力弹', desc: '范围版法力箭。' },
  'Powerbolt':       { zh: '力量箭', desc: '物理魔力攻击，造成物理伤害。可以被护甲抵挡。' },
  'Powerball':       { zh: '力量弹', desc: '范围版力量箭。' },
  'Stunbolt':        { zh: '眩晕箭', desc: '非致命魔力攻击，造成精神伤害。用来击晕而不是杀死目标。' },
  'Stunball':        { zh: '眩晕弹', desc: '范围版眩晕箭。' },
  'Heal':            { zh: '治疗术', desc: '修复物理伤害。暗影狂奔者没有医保，法师就是最好的医生。' },
  'Increase Reflexes': { zh: '加速反射', desc: '提升目标的反应和先攻骰。让队友先手行动。' },
  'Invisibility':    { zh: '隐身术', desc: '让目标在视觉上消失。对普通人完美隐身，但觉醒者可以用灵视看穿。' },
  'Improved Invisibility': { zh: '高等隐身术', desc: '增强版隐身，连电子传感器和摄像头都骗过。潜入任务的神技。' },
  'Physical Barrier': { zh: '物理屏障', desc: '创造一面可以阻挡物理攻击和移动的魔法墙壁。' },
  'Mana Barrier':     { zh: '法力屏障', desc: '创造一面阻挡法术和精魂的魔法屏障。保护区域不受魔法侵入。' },
  'Levitate':         { zh: '浮空术', desc: '让目标漂浮在空中。可以飞行或把敌人举到高处再放手。' },
  'Armor':            { zh: '魔法护甲', desc: '为目标附加一层魔法护甲，提高伤害抵抗。' },
  'Detect Life':      { zh: '侦测生命', desc: '感知范围内所有生命体的位置。找人、反伏击。' },
  'Clairvoyance':     { zh: '千里眼', desc: '远程观察某个地点发生的事情。不需要物理接近。' },
  'Confusion':        { zh: '混乱术', desc: '让目标精神混乱，无法正常行动。社交和战斗都好用。' },
  'Control Thoughts':  { zh: '操控思维', desc: '控制目标的想法和行为。极其强大但道德灰色区域很大。' },
}

// ── 获取翻译函数 ──
export function getSkillZh(name: string): string {
  return SKILL_ZH[name]?.zh || _chummer('skills', name) || name
}

export function getSkillDesc(name: string): string {
  return SKILL_ZH[name]?.desc || ''
}

export function getQualityZh(name: string): string {
  if (QUALITY_ZH[name]) return QUALITY_ZH[name].zh
  const ch = _chummer('qualities', name)
  if (ch) return ch
  for (const [key, val] of Object.entries(QUALITY_ZH)) {
    if (name.startsWith(key)) return val.zh
  }
  return name
}

export function getQualityDesc(name: string): string {
  // Check new descriptions first (most complete)
  if (_DESC.QUALITY_DESCRIPTIONS[name]) return _DESC.QUALITY_DESCRIPTIONS[name]
  if (QUALITY_ZH[name]) return QUALITY_ZH[name].desc
  for (const [key, val] of Object.entries(_DESC.QUALITY_DESCRIPTIONS)) {
    if (name.startsWith(key)) return val
  }
  for (const [key, val] of Object.entries(QUALITY_ZH)) {
    if (name.startsWith(key)) return val.desc
  }
  return ''
}

export function getSpellZh(name: string): string {
  return SPELL_ZH[name]?.zh || _chummer('spells', name) || name
}

export function getSpellDesc(name: string): string {
  return _DESC.SPELL_DESCRIPTIONS[name] || SPELL_ZH[name]?.desc || ''
}

/** Normalize table aliases so both 'adept_powers'/'powers' and 'complex_forms'/'complexforms' work */
function _normalizeTable(table: string): string {
  if (table === 'adept_powers') return 'powers'
  if (table === 'complex_forms') return 'complexforms'
  return table
}

/** Universal getter: try custom desc first, then Chummer official, then original */
export function getZh(table: string, name: string): string {
  const t = _normalizeTable(table)
  // Check custom translations first
  if (t === 'skills' && SKILL_ZH[name]) return SKILL_ZH[name].zh
  if (t === 'qualities' && QUALITY_ZH[name]) return QUALITY_ZH[name].zh
  if (t === 'spells' && SPELL_ZH[name]) return SPELL_ZH[name].zh
  if (t === 'weapons' && WEAPON_ZH[name]) return WEAPON_ZH[name].zh
  // Then Chummer official
  const chummer = _chummer(t, name)
  if (chummer) return chummer
  // Partial match for custom
  if (t === 'qualities') {
    for (const [key, val] of Object.entries(QUALITY_ZH)) {
      if (name.startsWith(key)) return val.zh
    }
  }
  return name
}

/** Get description for any item (auto-strips Rating suffix for lookup) */
export function getDesc(table: string, name: string): string {
  const t = _normalizeTable(table)
  const base = stripRating(name) // try base name too
  if (t === 'skills') return SKILL_ZH[name]?.desc || ''
  if (t === 'qualities') return getQualityDesc(name)
  if (t === 'spells') return getSpellDesc(name)
  if (t === 'weapons') return getWeaponDesc(name)
  if (t === 'cyberware') return (_DESC as any).CYBERWARE_DESCRIPTIONS?.[name] || (_DESC as any).CYBERWARE_DESCRIPTIONS?.[base] || ''
  if (t === 'bioware') return (_DESC as any).BIOWARE_DESCRIPTIONS?.[name] || (_DESC as any).BIOWARE_DESCRIPTIONS?.[base] || ''
  if (t === 'powers') return (_DESC as any).ADEPT_POWER_DESCRIPTIONS?.[name] || (_DESC as any).ADEPT_POWER_DESCRIPTIONS?.[base] || ''
  if (t === 'vehicles') return (_DESC as any).VEHICLE_DESCRIPTIONS?.[name] || (_DESC as any).VEHICLE_DESCRIPTIONS?.[base] || ''
  if (t === 'armor') return (_DESC as any).ARMOR_DESCRIPTIONS?.[name] || (_DESC as any).ARMOR_DESCRIPTIONS?.[base] || ''
  if (t === 'gear') return (_DESC as any).GEAR_DESCRIPTIONS?.[name] || (_DESC as any).GEAR_DESCRIPTIONS?.[base] || ''
  if (t === 'complexforms') return _DESC.SPELL_DESCRIPTIONS[name] || ''
  // Fallback: try all description tables
  return (_DESC as any).ARMOR_DESCRIPTIONS?.[name]
    || (_DESC as any).GEAR_DESCRIPTIONS?.[name]
    || (_DESC as any).CYBERWARE_DESCRIPTIONS?.[name]
    || (_DESC as any).BIOWARE_DESCRIPTIONS?.[name]
    || _DESC.WEAPON_DESCRIPTIONS[name]
    || ''
}

