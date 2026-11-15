// 20261115-mavis：门户首页与资讯页的演示内容层（行业动态 / 制度文件 / 帮助中心 / 联系方式 / 平台统计 / 投诉建议）。
// 依赖：demo/procurement（pdb 计数与品类字典）、demo/store（pushToast）。
// 被依赖：site/home.vue 及其分区组件、site/news.vue、site/feedback.vue、site/contact.vue、site/rules.vue。
// 约束：① 只读内容直接导出；投诉建议的状态推进一律走 submitFeedback 动作函数，失败提示恰好一条；
//       ② 平台统计只暴露计数，不出现预算/限价/报价等内部金额；③ 联系方式为演示占位，不冒充真实主体信息。
import { reactive } from 'vue';
import { PROJECT_CATEGORIES, pdb, projectCategoryLabel } from './procurement';
import { pushToast } from './store';

// ============================================================
// 行业动态（资讯动态）
// ============================================================

export type NewsTag = 'policy' | 'platform' | 'industry';

export const NEWS_TAG_LABEL: Record<NewsTag, string> = {
  policy: '政策动态',
  platform: '平台公告',
  industry: '行业观察'
};

export interface PortalNewsItem {
  id: string;
  title: string;
  tag: NewsTag;
  publishAt: string;
  summary: string;
}

export const portalNews: PortalNewsItem[] = [
  {
    id: 'nw01',
    title: '招标投标领域公平竞争审查规则落地，平台同步更新资格审查要点',
    tag: 'policy',
    publishAt: '2026-11-12',
    summary:
      '新版审查规则明确不得以注册地、所有制形式等设置不合理门槛。平台已同步更新注册准入与资格审查要点，供应商可按新口径自查资质材料。'
  },
  {
    id: 'nw02',
    title: '采购门户新版上线：比价与竞价出售公告纳入统一发布渠道',
    tag: 'platform',
    publishAt: '2026-11-10',
    summary:
      '首页新增比价公告、竞价出售公告与询比价公告分类，公告列表支持按类型直达；报名截止时间在列表与详情统一展示。'
  },
  {
    id: 'nw03',
    title: '观察：集中采购目录扩容，通用办公耗材进入比价快车道',
    tag: 'industry',
    publishAt: '2026-11-06',
    summary:
      '多地集中采购目录将通用办公耗材、劳保用品纳入小额快速采购范围，比价与询比价成为主流方式，供应商响应时效成为成交关键。'
  },
  {
    id: 'nw04',
    title: '保证金形式再放宽：电子保函与保险保单接入核验通道',
    tag: 'policy',
    publishAt: '2026-11-02',
    summary:
      '投标保证金支持现金、转账、电子保函与保险保单四种形式，平台核验通道已接入保函真伪查询，缴纳上限仍按估算价 2% 执行。'
  },
  {
    id: 'nw05',
    title: '统一注册中心升级：一次提交覆盖四类身份',
    tag: 'platform',
    publishAt: '2026-10-28',
    summary: '供应商、渠道商、生态伙伴与评审专家共用一套注册资料，审核通过后按身份开通对应工作台，减少重复填报。'
  },
  {
    id: 'nw06',
    title: '绿色采购占比持续上升，评审办法新增节能环保加分项',
    tag: 'industry',
    publishAt: '2026-10-22',
    summary: '综合评分法项目中，节能环保认证、绿色包装与回收方案逐步纳入技术评分项，建议投标人在技术标中单独成章响应。'
  },
  {
    id: 'nw07',
    title: '中标候选人公示口径统一：公示期不少于 3 日，异议在线受理',
    tag: 'policy',
    publishAt: '2026-10-16',
    summary: '公示期内异议通过平台在线提交并全程留痕，采购人须在规定时限内答复；公示期满无异议方可发出中标通知书。'
  },
  {
    id: 'nw08',
    title: '评标专家库完成年度复核，随机抽取与回避声明全程留痕',
    tag: 'platform',
    publishAt: '2026-10-10',
    summary: '专家库年度复核完成，抽取过程按品类回避规则执行，评审打分与偏离说明自动归档，支持事后审计追溯。'
  }
];

// ============================================================
// 制度文件 / 帮助中心 / 联系方式
// ============================================================

export interface PortalDocument {
  no: string;
  name: string;
  scope: string;
  effective: string;
}

/** 制度文件目录：rules.vue 与首页「法律法规」栏共用同一份数据，避免两处维护 */
export const PORTAL_DOCUMENTS: PortalDocument[] = [
  { no: 'CG-2026-001', name: '采购管理办法', scope: '采购组织、方式选择与审批权限', effective: '2026-01-01' },
  { no: 'CG-2026-002', name: '招标投标实施细则', scope: '公告、报名、开标、评标与定标流程', effective: '2026-01-01' },
  { no: 'CG-2026-003', name: '供应商管理办法', scope: '注册准入、品类准入、分级与黑名单', effective: '2026-02-01' },
  { no: 'CG-2026-004', name: '评标专家管理办法', scope: '专家入库、随机抽取、回避与考核', effective: '2026-02-01' },
  { no: 'CG-2026-005', name: '保证金管理细则', scope: '缴纳上限、核验、退还与利息', effective: '2026-03-01' }
];

export interface PortalHelpItem {
  label: string;
  desc: string;
  link: string;
}

export const portalHelp: PortalHelpItem[] = [
  { label: '供应商注册与审核', desc: '注册流程、资料清单与审核进度查询', link: '/procurement/register' },
  { label: '报名与投标指引', desc: '报名、保证金、投标文件递交与撤回', link: '/procurement/rules' },
  { label: '结果公示与异议', desc: '公示期口径与异议受理渠道', link: '/procurement/results' },
  { label: '模板下载', desc: '投标文件封面、授权书与澄清函模板', link: '/procurement/rules' },
  { label: '投诉建议', desc: '对平台服务与采购活动的意见建议', link: '/procurement/feedback' }
];

export const portalContact = {
  hotline: '400-000-0000',
  email: 'procurement@example.com',
  address: '演示市演示区采购大厦 12 层',
  hours: '工作日 9:00–18:00',
  note: '以上为演示占位信息，不构成真实联系方式'
};

// ============================================================
// 首页 Hero 轮播（「左轮播 + 右信息栏目」的演示内容）
// ============================================================

export interface PortalSlide {
  id: string;
  title: string;
  subtitle: string;
  link: string;
  /** 轮播图（演示占位图）；加载失败时组件回退主题色底，不影响文字可读 */
  image: string;
}

/** 20261115-chenweihua：轮播帧点击落到对应站内页面，文案与门户既有演示口径一致 */
export const portalSlides: PortalSlide[] = [
  {
    id: 'slide01',
    title: '阳光采购 · 统一门户',
    subtitle: '公告、报名、投标、公示全流程在线办理',
    link: '/procurement/notices',
    image:
      'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Modern%20corporate%20e-procurement%20platform%20banner%2C%20abstract%20digital%20supply%20chain%20network%20with%20glowing%20connected%20nodes%2C%20deep%20teal%20and%20navy%20gradient%2C%20clean%20minimalist%20business%20style%2C%20no%20text&image_size=landscape_16_9'
  },
  {
    id: 'slide02',
    title: '统一注册中心',
    subtitle: '一次提交覆盖供应商、渠道商、生态伙伴与评审专家四类身份',
    link: '/procurement/register',
    image:
      'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Business%20unified%20registration%20concept%20banner%2C%20four%20floating%20ID%20cards%20with%20shield%20check%20marks%2C%20teal%20green%20and%20amber%20accents%2C%20clean%20flat%20corporate%20illustration%2C%20no%20text&image_size=landscape_16_9'
  },
  {
    id: 'slide03',
    title: '绿色采购',
    subtitle: '节能环保认证纳入评审加分，助力可持续供应链',
    link: '/procurement/news',
    image:
      'https://trae-api-cn.mchost.guru/api/ide/v1/text_to_image?prompt=Green%20sustainable%20procurement%20banner%2C%20leaf%20shapes%20merged%20with%20circuit%20lines%2C%20fresh%20green%20and%20deep%20teal%20gradient%2C%20modern%20clean%20corporate%20illustration%2C%20no%20text&image_size=landscape_16_9'
  }
];

// ============================================================
// 平台统计（只读计数，全部来自 pdb 实时数据）
// ============================================================

export interface PortalStats {
  projects: number;
  publishedNotices: number;
  suppliers: number;
  registrations: number;
  bids: number;
  awards: number;
}

export function portalStats(): PortalStats {
  return {
    projects: pdb.projects.length,
    publishedNotices: pdb.notices.filter(n => n.status === 'published').length,
    suppliers: pdb.suppliers.length,
    registrations: pdb.registrations.length,
    bids: pdb.bids.length,
    awards: pdb.awards.length
  };
}

/** 采购业务数据总览：按品类统计项目数（donut 图数据源） */
export function categoryDistribution(): { label: string; value: number }[] {
  return PROJECT_CATEGORIES.map(category => ({
    label: projectCategoryLabel[category],
    value: pdb.projects.filter(p => p.category === category).length
  }));
}

// ============================================================
// 投诉建议（状态推进只走 submitFeedback 动作函数）
// ============================================================

export type FeedbackKind = 'complaint' | 'suggestion' | 'report' | 'consult';

export const FEEDBACK_KIND_LABEL: Record<FeedbackKind, string> = {
  complaint: '投诉',
  suggestion: '建议',
  report: '举报',
  consult: '咨询'
};

export type FeedbackStatus = 'accepted' | 'processing' | 'replied';

export const FEEDBACK_STATUS_LABEL: Record<FeedbackStatus, string> = {
  accepted: '已受理',
  processing: '处理中',
  replied: '已回复'
};

export interface FeedbackInput {
  kind: FeedbackKind;
  title: string;
  content: string;
  contact: string;
  projectCode: string;
}

export interface FeedbackRecord extends FeedbackInput {
  id: string;
  at: string;
  status: FeedbackStatus;
  reply?: string;
}

const feedbackDb = reactive({
  list: [
    {
      id: 'fb0001',
      kind: 'suggestion',
      title: '建议公告列表增加报名截止倒计时',
      content: '公告列表目前只展示报名截止日期，建议对临近截止的公告增加倒计时标记，避免错过报名。',
      contact: 'supplier-demo@example.com',
      projectCode: '',
      at: '2026-11-08T10:20:00.000Z',
      status: 'replied',
      reply: '感谢建议。首页公告表格已展示报名截至时间，倒计时标记纳入下一迭代评估。'
    },
    {
      id: 'fb0002',
      kind: 'consult',
      title: '咨询电子保函核验时效',
      content: '缴纳投标保证金采用电子保函形式，想确认平台核验一般需要多长时间，是否影响报名资格。',
      contact: '',
      projectCode: 'ZB20260003',
      at: '2026-11-11T03:40:00.000Z',
      status: 'processing'
    }
  ] as FeedbackRecord[]
});

export function feedbackList(): FeedbackRecord[] {
  return feedbackDb.list;
}

let feedbackSeq = 2;

/** 提交投诉建议：校验失败 pushToast 恰好一条并返回 ok:false；成功写入受理队列并返回受理编号 */
export function submitFeedback(input: FeedbackInput): { ok: boolean; message: string } {
  const title = input.title.trim();
  const content = input.content.trim();
  if (title.length < 4 || title.length > 50) {
    const message = '标题需为 4–50 个字，请概括投诉或建议的核心内容';
    pushToast('warning', message);
    return { ok: false, message };
  }
  if (content.length < 10 || content.length > 500) {
    const message = '内容需为 10–500 个字，请说明事实、诉求与相关依据';
    pushToast('warning', message);
    return { ok: false, message };
  }
  feedbackSeq += 1;
  const id = `fb${String(feedbackSeq).padStart(4, '0')}`;
  feedbackDb.list.unshift({
    kind: input.kind,
    title,
    content,
    contact: input.contact.trim(),
    projectCode: input.projectCode.trim(),
    id,
    at: new Date().toISOString(),
    status: 'accepted'
  });
  pushToast('success', `已受理，受理编号 ${id}，处理进展将在本页展示`);
  return { ok: true, message: id };
}
