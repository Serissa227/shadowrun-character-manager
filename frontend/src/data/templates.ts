/**
 * 预设角色模板 — 500 Karma 基础
 * 每个模板预分配约400-450K，留50-100K自由调配
 * 每个职业有独特的免费奖励池
 * 统一设定：茶馆的陈生是霓虹城的约翰逊先生（固定NPC，不随机）
 */
import { type CharacterDraft, type MetatypeSelection } from '../types/character'

// ── Random name pools for template contacts ──
const SURNAMES = ['王', '李', '张', '刘', '杨', '赵', '黄', '周', '吴', '何', '林', '郑', '罗', '梁', '曾', '谢', '邓', '冯', '叶', '蔡']
const NICKNAMES = ['肥佬', '阿明', '阿强', '老鬼', '细佬', '大头', '阿杰', '四眼', '阿龙', '阿虎', '黑仔', '阿豪', '老六', '二哥', '三叔']
const TITLES_CORP = ['经理', '主管', '总监', '组长', '顾问']
const TITLES_ACADEMIC = ['教授', '讲师', '博士', '副教授', '导师']
function pickRandom<T>(arr: T[]): T { return arr[Math.floor(Math.random() * arr.length)] }

/** Randomize contact names in a template (except 茶馆陈生 which is a fixed NPC) */
export function randomizeContactNames(contacts: { name: string; loyalty: number; connection: number; description: string }[]): typeof contacts {
  return contacts.map(c => {
    if (c.name === '茶馆陈生') return c // Fixed NPC

    // Pattern: "前同事 李经理" → "前同事 赵主管"  (姓+职称)
    if (c.name.startsWith('前同事')) return { ...c, name: `前同事 ${pickRandom(SURNAMES)}${pickRandom(TITLES_CORP)}` }
    // Pattern: "导师 陈教授" → "导师 王教授"  (姓+学衔)
    if (c.name.startsWith('导师') || c.name.includes('教授')) return { ...c, name: `导师 ${pickRandom(SURNAMES)}${pickRandom(TITLES_ACADEMIC)}` }
    // Pattern: "前搭档 阿杰" → "前搭档 阿龙"  (昵称)
    if (c.name.startsWith('前搭档')) return { ...c, name: `前搭档 ${pickRandom(NICKNAMES)}` }
    // Pattern: "药剂供应商 王婆" → "药剂供应商 赵婆"  (姓+婆)
    if (c.name.includes('药剂') || c.name.includes('供应商')) return { ...c, name: `药剂供应商 ${pickRandom(SURNAMES)}婆` }
    // Pattern: "码头管事 肥佬" → "码头管事 大头"  (昵称)
    if (c.name.includes('码头') || c.name.includes('管事')) return { ...c, name: `码头管事 ${pickRandom(NICKNAMES)}` }
    // Pattern: "海关 陈sir" → "海关 黄sir"  (姓+sir)
    if (c.name.includes('海关')) return { ...c, name: `海关 ${pickRandom(SURNAMES)}sir` }
    // Pattern: "师父 无名道人" → "师父 叶道人"  (姓+道人)
    if (c.name.includes('师父') || c.name.includes('道人')) return { ...c, name: `师父 ${pickRandom(SURNAMES)}道人` }

    // Fallback: 姓+昵称
    return { ...c, name: `${pickRandom(NICKNAMES)}` }
  })
}

// Metatype shorthand
const HUMAN: MetatypeSelection = {
  id: 'mt-human', name: 'Human 人类', karma_cost: 0,
  body:{min:1,max:6,aug:10}, agility:{min:1,max:6,aug:10}, reaction:{min:1,max:6,aug:10}, strength:{min:1,max:6,aug:10},
  willpower:{min:1,max:6,aug:10}, logic:{min:1,max:6,aug:10}, intuition:{min:1,max:6,aug:10}, charisma:{min:1,max:6,aug:10},
  edge:{min:2,max:7,aug:7}, magic:{min:0,max:6,aug:6}, resonance:{min:0,max:6,aug:6},
}

export interface CharacterTemplate {
  id: string
  name: string
  subtitle: string
  /** 职业介绍（不是个人故事） */
  description: string
  bonuses: string[]
  draft: Partial<CharacterDraft>
  karmaUsed: number
}

export const CHARACTER_TEMPLATES: CharacterTemplate[] = [
  // ═══════════════════════════════════════
  // 1. 前公司员工
  // ═══════════════════════════════════════
  {
    id: 'ex-corp',
    name: '前公司员工',
    subtitle: 'Ex-Corporate Employee',
    description: '企业的前中层——项目经理、技术主管或安保顾问。熟悉企业运作和黑暗面，擅长社交和技术。离开企业后通过茶馆的陈生接触到暗影界，用专业技能在地下世界谋生。适合喜欢社交/技术定位的玩家。',
    bonuses: ['🆓 免费中档假SIN(评级3)', '🆓 免费企业人脉（忠诚2/关系3）', '🆓 免费通讯链(Sony Emperor)'],
    karmaUsed: 420,
    draft: {
      metatype: HUMAN,
      attributes: { body: 2, agility: 3, reaction: 3, strength: 2, willpower: 3, logic: 5, intuition: 4, charisma: 4 },
      edge: 3,
      skills: [
        { skill_id: '', name: 'Computer', level: 4, specialization: null },
        { skill_id: '', name: 'Etiquette', level: 4, specialization: 'Corporate' },
        { skill_id: '', name: 'Negotiation', level: 3, specialization: null },
        { skill_id: '', name: 'Perception', level: 3, specialization: null },
        { skill_id: '', name: 'Pistols', level: 2, specialization: null },
        { skill_id: '', name: 'Con', level: 3, specialization: null },
      ],
      qualities: [
        { quality_id: '', name: 'Analytical Mind', karma_cost: 5, category: 'Positive', notes: null },
        { quality_id: '', name: 'First Impression', karma_cost: 11, category: 'Positive', notes: null },
        { quality_id: '', name: 'SINner (Corporate)', karma_cost: -25, category: 'Negative', notes: '前雇主企业SIN' },
      ],
      contacts: [
        { name: '茶馆陈生', loyalty: 2, connection: 4, description: '本地暗影界的掮客，在老城区茶馆接头' },
        { name: '前同事 李经理', loyalty: 2, connection: 3, description: '还在企业里的中层' },
      ],
      gear: [
        { item_id: 'da8417e8-3489-4448-8e14-457d939dfaa4', name: 'Fake SIN (Rating 3)', category: 'ID/Credsticks', nuyen_cost: 0, quantity: 1 },
        { item_id: 'd808ba12-db93-4a7b-85a1-9e9f6229087f', name: 'Sony Emperor', category: 'Commlinks', nuyen_cost: 0, quantity: 1 },
      ],
      nuyen_from_karma: 30,
    },
  },

  // ═══════════════════════════════════════
  // 2. 大学生
  // ═══════════════════════════════════════
  {
    id: 'student',
    name: '大学生',
    subtitle: 'University Student',
    description: '本地某大学的在校生，聪明有学识但缺乏实战经验。通过茶馆陈生的介绍接触暗影工作来赚学费。知识面广但战斗力弱，是团队的信息和技术支援。适合喜欢智力型/辅助定位的玩家。',
    bonuses: ['🆓 免费知识技能+4点', '🆓 免费图书馆访问权', '🆓 额外1个母语级语言', '🆓 免费通讯链(Meta Link)'],
    karmaUsed: 380,
    draft: {
      metatype: HUMAN,
      attributes: { body: 2, agility: 2, reaction: 3, strength: 2, willpower: 3, logic: 5, intuition: 4, charisma: 3 },
      edge: 3,
      skills: [
        { skill_id: '', name: 'Computer', level: 4, specialization: null },
        { skill_id: '', name: 'Perception', level: 3, specialization: null },
        { skill_id: '', name: 'First Aid', level: 3, specialization: null },
        { skill_id: '', name: 'Etiquette', level: 2, specialization: null },
        { skill_id: '', name: 'Sneaking', level: 2, specialization: null },
        { skill_id: '', name: 'Software', level: 3, specialization: null },
      ],
      qualities: [
        { quality_id: '', name: 'Analytical Mind', karma_cost: 5, category: 'Positive', notes: null },
        { quality_id: '', name: 'Photographic Memory', karma_cost: 10, category: 'Positive', notes: null },
        { quality_id: '', name: 'SINner (National)', karma_cost: -5, category: 'Negative', notes: '合法公民身份' },
        { quality_id: '', name: 'Dependents', karma_cost: -3, category: 'Negative', notes: '需要照顾的家人' },
      ],
      contacts: [
        { name: '茶馆陈生', loyalty: 1, connection: 4, description: '本地暗影界的掮客，你的入行介绍人' },
        { name: '导师 陈教授', loyalty: 3, connection: 2, description: '大学教授' },
      ],
      gear: [
        { item_id: '89a0f3c9-5ef6-41cd-981f-4ac690ee2ab3', name: 'Meta Link', category: 'Commlinks', nuyen_cost: 0, quantity: 1 },
      ],
      nuyen_from_karma: 15,
    },
  },

  // ═══════════════════════════════════════
  // 3. 前孤星警员
  // ═══════════════════════════════════════
  {
    id: 'ex-cop',
    name: '前孤星警员',
    subtitle: 'Ex-Lone Star Officer',
    description: '前执法人员，接受过正规战术训练，熟悉执法系统的运作和漏洞。因腐败或理想幻灭离开警队，通过茶馆陈生的渠道在暗影界用同样的技能谋生。战斗和调查能力突出。适合喜欢战斗/侦探定位的玩家。',
    bonuses: ['🆓 免费护甲外套（护甲12）', '🆓 免费Ares Predator V + 弹药', '🆓 免费执法人脉（忠诚1/关系3）'],
    karmaUsed: 440,
    draft: {
      metatype: HUMAN,
      attributes: { body: 4, agility: 4, reaction: 4, strength: 3, willpower: 3, logic: 3, intuition: 4, charisma: 3 },
      edge: 3,
      skills: [
        { skill_id: '', name: 'Pistols', level: 5, specialization: 'Semi-Automatics' },
        { skill_id: '', name: 'Perception', level: 4, specialization: null },
        { skill_id: '', name: 'Sneaking', level: 3, specialization: null },
        { skill_id: '', name: 'Intimidation', level: 3, specialization: null },
        { skill_id: '', name: 'Unarmed Combat', level: 3, specialization: null },
        { skill_id: '', name: 'Tracking', level: 2, specialization: null },
        { skill_id: '', name: 'Gymnastics', level: 2, specialization: null },
      ],
      qualities: [
        { quality_id: '', name: 'Guts', karma_cost: 10, category: 'Positive', notes: null },
        { quality_id: '', name: 'Toughness', karma_cost: 9, category: 'Positive', notes: null },
        { quality_id: '', name: 'Code of Honor', karma_cost: -15, category: 'Negative', notes: '不伤无辜' },
        { quality_id: '', name: 'Distinctive Style', karma_cost: -5, category: 'Negative', notes: '前警员气质' },
      ],
      contacts: [
        { name: '茶馆陈生', loyalty: 2, connection: 4, description: '本地暗影界的掮客' },
        { name: '前搭档 阿杰', loyalty: 3, connection: 3, description: '还在孤星的老搭档' },
      ],
      weapons: [
        { item_id: '971c711b-db32-4339-9203-865ef38f350e', name: 'Ares Predator V', category: 'Heavy Pistols', nuyen_cost: 0, quantity: 1 },
      ],
      armor: [
        { item_id: '36a4cd30-c32c-44d0-847a-0c15fb51072a', name: 'Armor Jacket', category: 'Armor', nuyen_cost: 0, quantity: 1 },
      ],
      gear: [
        { item_id: 'b2a0b340-c793-4322-8422-8b03d18a6fae', name: 'Ammo: Regular Ammo', category: 'Ammunition', nuyen_cost: 0, quantity: 3 },
      ],
      nuyen_from_karma: 35,
    },
  },

  // ═══════════════════════════════════════
  // 4. 诊所医生
  // ═══════════════════════════════════════
  {
    id: 'doctor',
    name: '诊所医生',
    subtitle: 'Street Clinic Doctor',
    description: '地下诊所医生，专治那些不能去正规医院的人——暗影狂奔者、SIN黑户、逃犯。医术精湛但战斗力有限。是团队存活的核心保障。通过茶馆陈生的介绍为暗影团队提供医疗支援。适合喜欢辅助/后勤定位的玩家。',
    bonuses: ['🆓 免费急救箱（评级6）', '🆓 免费医疗包补给', '🆓 免费诊所安全屋'],
    karmaUsed: 410,
    draft: {
      metatype: HUMAN,
      attributes: { body: 2, agility: 3, reaction: 3, strength: 2, willpower: 4, logic: 6, intuition: 4, charisma: 3 },
      edge: 2,
      skills: [
        { skill_id: '', name: 'Medicine', level: 5, specialization: 'Trauma Surgery' },
        { skill_id: '', name: 'First Aid', level: 4, specialization: null },
        { skill_id: '', name: 'Biotechnology', level: 3, specialization: null },
        { skill_id: '', name: 'Perception', level: 3, specialization: null },
        { skill_id: '', name: 'Negotiation', level: 2, specialization: null },
        { skill_id: '', name: 'Pistols', level: 2, specialization: null },
        { skill_id: '', name: 'Chemistry', level: 3, specialization: null },
      ],
      qualities: [
        { quality_id: '', name: 'Quick Healer', karma_cost: 3, category: 'Positive', notes: null },
        { quality_id: '', name: 'Analytical Mind', karma_cost: 5, category: 'Positive', notes: null },
        { quality_id: '', name: 'Code of Honor', karma_cost: -15, category: 'Negative', notes: '医者仁心——不会见死不救' },
        { quality_id: '', name: 'SINner (National)', karma_cost: -5, category: 'Negative', notes: '合法医师执照' },
      ],
      contacts: [
        { name: '茶馆陈生', loyalty: 2, connection: 4, description: '本地暗影界的掮客' },
        { name: '药剂供应商 王婆', loyalty: 2, connection: 3, description: '不问用途的药物供应' },
      ],
      gear: [
        { item_id: '500b069c-9358-4ea2-b72f-571f13916d8a', name: 'Medkit (Rating 6)', category: 'Biotech', nuyen_cost: 0, quantity: 1 },
        { item_id: '76aca45d-0d4f-45a3-a532-c47ac0b26b89', name: 'Medkit Supplies', category: 'Biotech', nuyen_cost: 0, quantity: 3 },
      ],
      nuyen_from_karma: 25,
    },
  },

  // ═══════════════════════════════════════
  // 5. 码头走私商
  // ═══════════════════════════════════════
  {
    id: 'smuggler',
    name: '码头走私商',
    subtitle: 'Dock Smuggler',
    description: '珠江三角洲水路走私的老手，认识每一条水道和每个码头管事。擅长驾驶、谈判和隐匿。让东西从A到B不被发现是你的特长。通过茶馆陈生的关系网承接物流和渗透类任务。适合喜欢驾驶/社交定位的玩家。',
    bonuses: ['🆓 免费快艇使用权', '🆓 免费码头安全屋', '🆓 免费走私人脉（忠诚2/关系4）', '🆓 免费通讯链(Meta Link)'],
    karmaUsed: 430,
    draft: {
      metatype: HUMAN,
      attributes: { body: 3, agility: 4, reaction: 4, strength: 3, willpower: 3, logic: 3, intuition: 4, charisma: 4 },
      edge: 3,
      skills: [
        { skill_id: '', name: 'Pilot Watercraft', level: 4, specialization: 'Motorboat' },
        { skill_id: '', name: 'Negotiation', level: 4, specialization: null },
        { skill_id: '', name: 'Sneaking', level: 4, specialization: null },
        { skill_id: '', name: 'Navigation', level: 3, specialization: null },
        { skill_id: '', name: 'Perception', level: 3, specialization: null },
        { skill_id: '', name: 'Con', level: 3, specialization: null },
        { skill_id: '', name: 'Pistols', level: 3, specialization: null },
        { skill_id: '', name: 'Etiquette', level: 2, specialization: 'Street' },
      ],
      qualities: [
        { quality_id: '', name: 'Blandness', karma_cost: 8, category: 'Positive', notes: null },
        { quality_id: '', name: 'Home Ground', karma_cost: 10, category: 'Positive', notes: '码头区' },
        { quality_id: '', name: 'Prejudiced', karma_cost: -3, category: 'Negative', notes: '不信任企业人' },
        { quality_id: '', name: 'Addiction (Mild)', karma_cost: -4, category: 'Negative', notes: '烟瘾' },
      ],
      contacts: [
        { name: '茶馆陈生', loyalty: 2, connection: 4, description: '本地暗影界的掮客' },
        { name: '码头管事 肥佬', loyalty: 3, connection: 3, description: '码头上的实权人物' },
        { name: '海关 陈sir', loyalty: 1, connection: 4, description: '腐败的海关官员' },
      ],
      gear: [
        { item_id: '89a0f3c9-5ef6-41cd-981f-4ac690ee2ab3', name: 'Meta Link', category: 'Commlinks', nuyen_cost: 0, quantity: 1 },
      ],
      nuyen_from_karma: 30,
    },
  },

  // ═══════════════════════════════════════
  // 6. 散修道士
  // ═══════════════════════════════════════
  {
    id: 'daoist-mage',
    name: '散修道士',
    subtitle: 'Wandering Daoist Mage',
    description: '觉醒的道家法修，以道术和符箓行走江湖。继承了道家灵脉修行的传统，能施法、召唤精魂、灵视。不属于任何道观或门派，靠自身悟性修道。通过茶馆陈生的引荐承接需要超自然力量解决的暗影任务。适合喜欢法师/灵修定位的玩家。',
    bonuses: ['🆓 免费法术2个（治疗术+侦测生命）', '🆓 免费师父人脉（忠诚3/关系2）'],
    karmaUsed: 440,
    draft: {
      metatype: HUMAN,
      attributes: { body: 2, agility: 2, reaction: 3, strength: 2, willpower: 5, logic: 4, intuition: 5, charisma: 3 },
      edge: 2,
      magic: 4,
      awakened_type: 'FullMagician',
      tradition_name: 'Wuxia (道教 Daoism)',
      skills: [
        { skill_id: '', name: 'Spellcasting', level: 5, specialization: null },
        { skill_id: '', name: 'Summoning', level: 3, specialization: null },
        { skill_id: '', name: 'Counterspelling', level: 3, specialization: null },
        { skill_id: '', name: 'Assensing', level: 3, specialization: null },
        { skill_id: '', name: 'Perception', level: 3, specialization: null },
        { skill_id: '', name: 'Arcana', level: 2, specialization: null },
      ],
      spells: [
        { id: '', name: 'Heal', category: 'Health', spell_type: 'Physical', range: 'T', damage: '', duration: 'P', drain: 'F-4' },
        { id: '', name: 'Detect Life', category: 'Detection', spell_type: 'Mana', range: 'T', damage: '', duration: 'S', drain: 'F-2' },
        { id: '', name: 'Stunbolt', category: 'Combat', spell_type: 'Mana', range: 'LOS', damage: 'S', duration: 'I', drain: 'F-3' },
        { id: '', name: 'Armor', category: 'Manipulation', spell_type: 'Physical', range: 'LOS', damage: '', duration: 'S', drain: 'F-2' },
        { id: '', name: 'Invisibility', category: 'Illusion', spell_type: 'Mana', range: 'LOS', damage: '', duration: 'S', drain: 'F-1' },
      ],
      qualities: [
        { quality_id: '', name: 'Mentor Spirit', karma_cost: 5, category: 'Positive', notes: '道祖——施法+2，社交-1' },
        { quality_id: '', name: 'Focused Concentration', karma_cost: 4, category: 'Positive', notes: '维持1个法术不受罚' },
        { quality_id: '', name: 'SINner (National)', karma_cost: -5, category: 'Negative', notes: '有户籍的普通人身份' },
        { quality_id: '', name: 'Social Stress', karma_cost: -3, category: 'Negative', notes: '现代社交场合不自在' },
      ],
      contacts: [
        { name: '茶馆陈生', loyalty: 2, connection: 4, description: '本地暗影界的掮客' },
        { name: '师父 无名道人', loyalty: 4, connection: 1, description: '教你道术的隐世道士，行踪不定' },
      ],
      gear: [
        { item_id: '89a0f3c9-5ef6-41cd-981f-4ac690ee2ab3', name: 'Meta Link', category: 'Commlinks', nuyen_cost: 0, quantity: 1 },
      ],
      nuyen_from_karma: 10,
    },
  },
]
