/**
 * 20261006-chenweihua
 * 办事通（BanShiTong）业务逻辑 composable：
 * 单一职责 —— 只管「配置合并 / 展示派生 / 动态统计 / 交互动作」，
 * 不含任何模板与样式，供 BanShiTongViewer 及区块子组件复用。
 */
import { computed, onBeforeUnmount, shallowRef } from 'vue';
import { request } from '@/service/request';
import { useGuard } from '../../../composables/biz/useFetchGuard';

export interface BanShiTongDynamicStat {
  id: string;
  name: string;
  apiUrl: string;
  fallbackValue: string;
}
export interface BanShiTongFooterLink {
  id: string;
  label: string;
  url: string;
  anchor: '' | 'hot' | 'things' | 'track';
}
export interface BanShiTongHeroBackground {
  type: 'preset' | 'color' | 'image';
  presetId: string;
  color: string;
  customColors?: {
    linearStart?: string;
    linearMid?: string;
    linearEnd?: string;
    radialTop?: string;
    radialBottom?: string;
  };
  imageUrl: string;
}
export interface SectionColors {
  tag: string;
  title: string;
  intro: string;
  tagColor: string;
  titleColor: string;
  introColor: string;
  appIds: string[];
}
export interface BanShiTongFooterConfig {
  background: string;
  desc: string;
  quickTitle: string;
  quickLinks: BanShiTongFooterLink[];
  supportTitle: string;
  supportLinks: BanShiTongFooterLink[];
  hotlineLabel: string;
  hotlineNumber: string;
  brandColor: string;
  descColor: string;
  colTitleColor: string;
  linkColor: string;
  hotlineLabelColor: string;
  hotlineNumberColor: string;
}
export interface BanShiTongConfig {
  logoUrl: string;
  systemName: string;
  platformName: string;
  slogan: string;
  intro: string;
  sloganColor: string;
  introColor: string;
  searchPlaceholder: string;
  searchInputColor: string;
  searchPlaceholderColor: string;
  hotTagsLabel: string;
  hotTagsLabelColor: string;
  hotTagColor: string;
  heroBackground: BanShiTongHeroBackground;
  themeCategory: SectionColors;
  hotMatters: SectionColors;
  integrated: SectionColors;
  hotMattersMoreText: string;
  hotMattersMoreColor: string;
  hotMattersMoreUrl: string;
  hotAppsMode: 'recent' | 'specified';
  hotAppIds: string[];
  contentBackground: string;
  showFooter: boolean;
  footer: BanShiTongFooterConfig;
  progressQueryLabel: string;
  progressQueryLabelColor: string;
  progressQueryPlaceholder: string;
  progressQueryPlaceholderColor: string;
  progressQueryButtonText: string;
  dynamicStats: BanShiTongDynamicStat[];
}

/* ---------------- 静态模拟数据 ---------------- */
const CARD_BGS = ['#E7F0FF', '#FDEBE7', '#EAF6F0', '#FDF1DC', '#F1EAFE', '#E7F5F7', '#FCEAF3', '#EAF6EA'];

/**
 * 20261006-chenweihua
 * 应用库（与 design/mocks/businessContainer.mockAppList 同源，id 语义一致）。
 * 供配置面板多选与 viewer 按 id 解析，保证配置数据跨端可复用。
 */
export const BST_MOCK_APPS: Array<{ id: string; name: string }> = [
  { id: '1', name: 'OA办公系统' },
  { id: '2', name: '企业邮箱' },
  { id: '3', name: '在线文档' },
  { id: '4', name: '视频会议' },
  { id: '5', name: '数据报表' },
  { id: '6', name: '项目看板' },
  { id: '7', name: '考勤系统' }
];

const mockThemes = [
  {
    title: '社会保障',
    desc: '社保卡申领、参保证明、养老资格认证',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><rect x="7" y="10" width="34" height="28" rx="5" fill="#3B82F6"/><rect x="14" y="19" width="20" height="3" rx="1.5" fill="#fff"/><rect x="14" y="25" width="20" height="3" rx="1.5" fill="#fff"/><rect x="14" y="31" width="12" height="3" rx="1.5" fill="#fff"/></svg>',
    count: '36 项'
  },
  {
    title: '医疗健康',
    desc: '异地就医备案、医保报销、门诊预约',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><path d="M14 14h20v26H14z" fill="#F59E0B"/><path d="M20 22v8m4-4v8m4-4v8" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M18 10h12v4H18z" fill="#B45309"/></svg>',
    count: '24 项'
  },
  {
    title: '住房保障',
    desc: '公积金提取、租房补贴、保障房申请',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><path d="M10 22l14-12 14 12v16H10z" fill="#10B981"/><rect x="20" y="30" width="8" height="8" rx="1.5" fill="#fff"/></svg>',
    count: '18 项'
  },
  {
    title: '婚姻家庭',
    desc: '婚姻登记预约、出生医学证明',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><path d="M24 38c-8-5-13-10-13-16a6 6 0 0 1 11-3.5A6 6 0 0 1 37 22c0 6-5 11-13 16z" fill="#EC4899"/></svg>',
    count: '12 项'
  },
  {
    title: '交通出行',
    desc: '驾驶证补换、车辆年检、ETC 申办',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><path d="M10 30v6h28v-6l-3-10H13z" fill="#8B5CF6"/><circle cx="17" cy="30" r="3" fill="#fff"/><circle cx="31" cy="30" r="3" fill="#fff"/></svg>',
    count: '27 项'
  },
  {
    title: '教育就业',
    desc: '教师资格认定、技能补贴申领',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><path d="M24 10l18 8-18 8-18-8z" fill="#06B6D4"/><path d="M14 20v9c4 4 20 4 20 0v-9" stroke="#06B6D4" stroke-width="2" fill="none"/></svg>',
    count: '20 项'
  },
  {
    title: '企业开办',
    desc: '营业执照申领、刻章备案、银行开户',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><rect x="10" y="14" width="28" height="22" rx="4" fill="#6366F1"/><path d="M10 21l14 8 14-8" stroke="#fff" stroke-width="2.4" fill="none"/></svg>',
    count: '41 项'
  },
  {
    title: '困难救助',
    desc: '低保申请、临时救助、残疾人补贴',
    icon: '<svg viewBox="0 0 48 48" width="30" height="30" fill="none"><path d="M24 13l4 7h-8z" fill="#F97316"/><rect x="18" y="22" width="12" height="14" rx="3" fill="#F97316"/></svg>',
    count: '9 项'
  }
];

const mockHotCards = [
  {
    title: '社保卡申领',
    tag: '支持网办',
    provider: '市人社局',
    rate: '好评率 99.2%',
    price: '0 元',
    priceHint: '全程网办',
    bg: CARD_BGS[0]
  },
  {
    title: '异地就医备案',
    tag: '跨省通办',
    provider: '市医保局',
    rate: '好评率 98.7%',
    price: '0 元',
    priceHint: '当日办结',
    bg: CARD_BGS[1]
  },
  {
    title: '公积金提取',
    tag: '秒批秒办',
    provider: '公积金中心',
    rate: '好评率 99.5%',
    price: '0 元',
    priceHint: '实时到账',
    bg: CARD_BGS[2]
  },
  {
    title: '驾驶证补换',
    tag: '智能审批',
    provider: '市公安局',
    rate: '好评率 98.1%',
    price: '0 元',
    priceHint: '快递到家',
    bg: CARD_BGS[3]
  },
  {
    title: '生育登记',
    tag: '一网通办',
    provider: '市卫健委',
    rate: '好评率 99.0%',
    price: '0 元',
    priceHint: '一次申报',
    bg: CARD_BGS[4]
  },
  {
    title: '企业执照申领',
    tag: '照章联办',
    provider: '市市场监管局',
    rate: '好评率 97.6%',
    price: '0 元',
    priceHint: '0.5 个工作日',
    bg: CARD_BGS[5]
  }
];

const mockIntegrated = [
  {
    title: '新生入学一件事',
    desc: '户籍、疫苗接种、学籍信息一表联办，家长免于多头跑动。',
    foot: '办理时限 3 个工作日'
  },
  { title: '退休一件事', desc: '养老待遇、医保衔接、公积金提取一次申请，并行办理。', foot: '办理时限 10 个工作日' },
  { title: '员工入职一件事', desc: '社保增员、公积金开户、用工备案三合一申报。', foot: '办理时限 1 个工作日' },
  { title: '开办餐饮店一件事', desc: '营业执照、食品经营许可、消防安全检查并联审批。', foot: '办理时限 7 个工作日' },
  { title: '二手房过户一件事', desc: '不动产登记、税费缴纳、水电气过户一窗联办。', foot: '办理时限 5 个工作日' },
  { title: '惠企补贴一件事', desc: '稳岗返还、社保补贴、就业补贴统一申领口径。', foot: '办理时限 15 个工作日' }
];

/* ---------------- 默认配置 ---------------- */
/** 20261006-chenweihua-首屏预设背景（label/swatch 供配置面板，css 供渲染，单一数据源） */
export const BST_HERO_PRESETS: Array<{ id: string; label: string; swatch: string; css: string }> = [
  {
    id: 'blue',
    label: '政务蓝',
    swatch: 'linear-gradient(135deg, #007eff 0%, #004aff 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(124, 96, 255, 0.34), transparent 62%), radial-gradient(760px 460px at 8% 118%, rgba(224, 168, 76, 0.14), transparent 60%), linear-gradient(168deg, #007eff 0%, #004aff 55%, #0066ff 100%)'
  },
  {
    id: 'indigo',
    label: '靛蓝',
    swatch: 'linear-gradient(135deg, #5b6cff 0%, #3b1fa8 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(167, 139, 255, 0.32), transparent 62%), linear-gradient(168deg, #6c7bff 0%, #3b1fa8 55%, #2a1580 100%)'
  },
  {
    id: 'cyan',
    label: '青蓝',
    swatch: 'linear-gradient(135deg, #22d3ee 0%, #0369a1 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(34, 211, 238, 0.28), transparent 62%), linear-gradient(168deg, #38bdf8 0%, #0284c7 55%, #0c4a6e 100%)'
  },
  {
    id: 'teal',
    label: '青绿',
    swatch: 'linear-gradient(135deg, #2dd4bf 0%, #0f766e 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(45, 212, 191, 0.28), transparent 62%), linear-gradient(168deg, #14b8a6 0%, #0f766e 55%, #115e59 100%)'
  },
  {
    id: 'violet',
    label: '紫韵',
    swatch: 'linear-gradient(135deg, #a78bfa 0%, #5b21b6 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(196, 181, 253, 0.3), transparent 62%), linear-gradient(168deg, #8b5cf6 0%, #5b21b6 55%, #4c1d95 100%)'
  },
  {
    id: 'navy',
    label: '深蓝',
    swatch: 'linear-gradient(135deg, #3b82f6 0%, #0f172a 100%)',
    css: 'radial-gradient(900px 520px at 82% -10%, rgba(59, 130, 246, 0.28), transparent 62%), linear-gradient(168deg, #1e40af 0%, #0f172a 60%, #020617 100%)'
  }
];

const PRESET_BG = BST_HERO_PRESETS;

const defaultConfig = (): BanShiTongConfig => ({
  logoUrl: '',
  systemName: '办事通',
  platformName: '一体化在线办事服务平台',
  slogan: '高效办成一件事',
  intro:
    '按事项直接搜索办理，覆盖个人与法人高频服务。材料一次提交、进度全程可查、办结即时评价，让数据多跑路、群众少跑腿。',
  sloganColor: '#FFFFFF',
  introColor: 'rgba(255,255,255,0.72)',
  searchPlaceholder: '输入事项名称，如「社保卡申领」',
  searchInputColor: '#FFFFFF',
  searchPlaceholderColor: 'rgba(255,255,255,0.45)',
  hotTagsLabel: '热门：',
  hotTagsLabelColor: 'rgba(255,255,255,0.5)',
  hotTagColor: 'rgba(255,255,255,0.8)',
  heroBackground: { type: 'preset', presetId: 'blue', color: '#004aff', imageUrl: '' },
  themeCategory: {
    tag: '主题分类',
    title: '按主题找事项',
    intro: '不必知道归哪个部门，按事情本身找入口，跨部门事项也能一次办成。',
    appIds: [],
    tagColor: '#4A33B8',
    titleColor: '#1A1B23',
    introColor: '#5E6370'
  },
  hotMatters: {
    tag: '高频事项',
    title: '大家都在办',
    intro: '按近 30 天办件量排行，承诺时限内办结，进度实时同步。',
    appIds: [],
    tagColor: '#4A33B8',
    titleColor: '#1A1B23',
    introColor: '#5E6370'
  },
  integrated: {
    tag: '集成办',
    title: '一件事，一次办成',
    intro: '跨部门关联事项整合为「一件事」，一套材料、一次告知、一表申请、一次办结。',
    appIds: [],
    tagColor: '#4A33B8',
    titleColor: '#1A1B23',
    introColor: '#5E6370'
  },
  hotMattersMoreText: '查看全部事项',
  hotMattersMoreColor: '#4A33B8',
  hotMattersMoreUrl: '',
  hotAppsMode: 'recent',
  hotAppIds: [],
  contentBackground: '#FAF9F6',
  showFooter: true,
  footer: {
    background: '#171824',
    desc: '高效办成一件事。统一入口汇聚办事事项，让数据多跑路、群众少跑腿。',
    quickTitle: '快捷入口',
    quickLinks: [
      { id: 'q1', label: '高频事项', url: '', anchor: 'hot' },
      { id: 'q2', label: '一件事集成办', url: '', anchor: 'things' },
      { id: 'q3', label: '办件进度查询', url: '', anchor: 'track' }
    ],
    supportTitle: '支持',
    supportLinks: [
      { id: 's1', label: '帮助中心', url: '', anchor: '' },
      { id: 's2', label: '常见问题', url: '', anchor: '' }
    ],
    hotlineLabel: '服务热线（工作日 8:30-17:30）',
    hotlineNumber: '400-600-2026',
    brandColor: '#FFFFFF',
    descColor: 'rgba(255,255,255,0.55)',
    colTitleColor: '#FFFFFF',
    linkColor: 'rgba(255,255,255,0.65)',
    hotlineLabelColor: 'rgba(255,255,255,0.85)',
    hotlineNumberColor: '#FFFFFF'
  },
  progressQueryLabel: '办件进度查询',
  progressQueryLabelColor: '#1A1B23',
  progressQueryPlaceholder: '请输入办件编号，如 BM202609140001',
  progressQueryPlaceholderColor: '#969BA8',
  progressQueryButtonText: '查询进度',
  dynamicStats: [
    { id: '1', name: '事项在线办', apiUrl: '', fallbackValue: '1,200+' },
    { id: '2', name: '网上办件率', apiUrl: '', fallbackValue: '80%+' },
    { id: '3', name: '群众好评率', apiUrl: '', fallbackValue: '96.4%' },
    { id: '4', name: '平均办结时长', apiUrl: '', fallbackValue: '3.2天' }
  ]
});

/** 20261006-chenweihua-默认配置工厂：供配置面板回显默认值（与 viewer 同一来源） */
export const banShiTongDefaults = defaultConfig();

/** 统计卡片视图（display 为展示文案） */
interface StatView {
  id: string;
  name: string;
  display: string;
}

/**
 * 20261006-chenweihua
 * 办事通核心逻辑入口。props 只取逻辑依赖字段（config / interactive）。
 */
export function useBanShiTong(props: { config?: Partial<BanShiTongConfig>; interactive?: boolean }) {
  /* ---------- 配置合并（一次完成，嵌套逐层合并） ---------- */
  const cfg = computed<BanShiTongConfig>(() => {
    const src = props.config || {};
    const d = defaultConfig();
    const sec = (s: SectionColors | undefined): SectionColors => ({
      tag: s?.tag ?? '',
      title: s?.title ?? '',
      intro: s?.intro ?? '',
      tagColor: s?.tagColor ?? '',
      titleColor: s?.titleColor ?? '',
      introColor: s?.introColor ?? '',
      appIds: Array.isArray(s?.appIds) ? s.appIds : []
    });
    return {
      ...d,
      ...src,
      heroBackground: {
        ...d.heroBackground,
        ...(src.heroBackground || {}),
        customColors: { ...d.heroBackground.customColors, ...(src.heroBackground?.customColors || {}) }
      },
      themeCategory: { ...d.themeCategory, ...sec(src.themeCategory) },
      hotMatters: { ...d.hotMatters, ...sec(src.hotMatters) },
      integrated: { ...d.integrated, ...sec(src.integrated) },
      footer: {
        ...d.footer,
        ...(src.footer || {}),
        quickLinks:
          Array.isArray(src.footer?.quickLinks) && src.footer.quickLinks.length
            ? src.footer.quickLinks.map(l => ({ ...l }))
            : d.footer.quickLinks.map(l => ({ ...l })),
        supportLinks:
          Array.isArray(src.footer?.supportLinks) && src.footer.supportLinks.length
            ? src.footer.supportLinks.map(l => ({ ...l }))
            : d.footer.supportLinks.map(l => ({ ...l }))
      },
      dynamicStats: Array.isArray(src.dynamicStats) && src.dynamicStats.length ? src.dynamicStats : d.dynamicStats
    };
  });

  const namePrefix = computed(() => {
    const n = (cfg.value.systemName || '办事通').trim();
    return n.length > 1 ? n.slice(0, -1) : n;
  });
  const nameAccent = computed(() => {
    const n = (cfg.value.systemName || '办事通').trim();
    return n.length > 1 ? n.slice(-1) : '';
  });

  const heroBgStyle = computed(() => resolveHeroBg(cfg.value.heroBackground));

  function resolveHeroBg(bg: BanShiTongHeroBackground): Record<string, string> {
    const type = bg.type || 'preset';
    if (type === 'image' && bg.imageUrl) {
      return {
        backgroundImage: `url(${bg.imageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat'
      };
    }
    if (type === 'color') {
      const c = bg.customColors;
      if (c && (c.linearStart || c.linearMid || c.linearEnd)) {
        return {
          background: `radial-gradient(900px 520px at 82% -10%, ${c.radialTop || '#7c60ff'}26, transparent 62%), radial-gradient(760px 460px at 8% 118%, ${c.radialBottom || '#e0a84c'}24, transparent 60%), linear-gradient(168deg, ${c.linearStart} 0%, ${c.linearMid} 55%, ${c.linearEnd} 100%)`
        };
      }
      const f = bg.color || '#004aff';
      return { background: `linear-gradient(168deg, ${f} 0%, ${f} 55%, ${f} 100%)` };
    }
    const preset = PRESET_BG.find(p => p.id === (bg.presetId || 'blue')) || PRESET_BG[0];
    return { background: preset.css };
  }

  /* ---------- 展示数据 ---------- */
  /** 20261006-chenweihua-热门标签：指定应用时按应用库 id 解析，否则默认模拟标签（与 design 语义一致） */
  const displayHotTags = computed(() => {
    if (cfg.value.hotAppsMode === 'specified' && cfg.value.hotAppIds?.length) {
      return resolveAppsByIds(cfg.value.hotAppIds).map(a => a.name);
    }
    return ['社保卡申领', '异地就医', '公积金', '营业执照'];
  });

  /** 20261006-chenweihua-按 id 解析应用库；与 design resolveAppsByIds 语义一致 */
  function resolveAppsByIds(ids: string[]) {
    return BST_MOCK_APPS.filter(a => ids.includes(a.id));
  }

  /** 主题分类：appIds 为空 → 全量 mock；否则按应用库 id 过滤并映射标题 */
  const displayThemes = computed(() => {
    const ids = cfg.value.themeCategory.appIds || [];
    if (!ids.length) return mockThemes;
    return resolveAppsByIds(ids).map((a, i) => ({
      title: a.name,
      desc: '在线办理入口',
      count: '',
      icon: mockThemes[i % mockThemes.length].icon
    }));
  });

  const displayHotCards = computed(() => {
    const ids = cfg.value.hotMatters.appIds || [];
    if (!ids.length) return mockHotCards;
    return resolveAppsByIds(ids).map((a, i) => ({
      title: a.name,
      tag: '办事应用',
      provider: '在线服务',
      rate: '可办理',
      price: '在线',
      priceHint: '办理',
      bg: CARD_BGS[i % CARD_BGS.length]
    }));
  });

  const displayIntegrated = computed(() => {
    const ids = cfg.value.integrated.appIds || [];
    if (!ids.length) return mockIntegrated;
    return resolveAppsByIds(ids).map((a, i) => ({
      title: a.name,
      desc: '跨部门联办入口，材料一次提交。',
      foot: mockIntegrated[i % mockIntegrated.length].foot
    }));
  });

  /* ---------- 动态统计（AbortController 并发取消） ---------- */
  const displayStats = shallowRef<StatView[]>([]);
  const guard = useGuard();

  const statsGridStyle = computed(() => {
    const n = Math.max(1, displayStats.value.length || 4);
    const cols = Math.min(n, 4);
    return { gridTemplateColumns: `repeat(${cols}, 1fr)` };
  });

  /** 20260915-chenweihua-多字段容错：value > data > num > count > result */
  function parseStatValue(raw: unknown, fallback: string): string {
    if (raw === null || raw === undefined) return fallback;
    if (typeof raw === 'string' || typeof raw === 'number') return String(raw);
    if (typeof raw === 'object') {
      const o = raw as Record<string, unknown>;
      const v = o.value ?? o.data ?? o.num ?? o.count ?? o.result;
      if (v !== undefined && v !== null) return String(v);
    }
    return fallback;
  }

  /**
   * 20261006-chenweihua：逐条拉取动态统计，失败保留 fallback。
   * 统一走 request（编码规范 4.4），不直接用 fetch。
   * 外部非 R 格式接口会 reject 进入 catch，fallback 兜底，不抛错。
   * 竞态防护：新调用自动丢弃旧调用结果。
   */
  /** 20261006-chenweihua-单条统计拉取：空 URL / 已中止直接跳过；失败保留 fallback，不影响其他条 */
  async function fetchStat(s: BanShiTongDynamicStat, next: StatView[], signal: AbortSignal) {
    const url = (s.apiUrl || '').trim();
    if (!url || signal.aborted) return;
    try {
      const res = await request<string>({ url, method: 'get', signal, skipGlobalError: true });
      if (signal.aborted) return;
      const idx = next.findIndex(v => v.id === s.id);
      if (idx < 0) return;
      next[idx] = { ...next[idx], display: parseStatValue(res, s.fallbackValue) };
    } catch {
      if (signal.aborted) return;
      // 单条失败保留 fallback，不影响其他条
    }
    displayStats.value = next.slice();
  }

  function loadStats() {
    guard.run(async signal => {
      const list = cfg.value.dynamicStats || [];
      const next: StatView[] = list.map(s => ({ id: s.id, name: s.name, display: s.fallbackValue }));
      // 逐条顺序拉取：then 链串联避免并发请求风暴，同时保住竞态取消语义
      await list.reduce<Promise<void>>((chain, s) => chain.then(() => fetchStat(s, next, signal)), Promise.resolve());
      displayStats.value = next.slice();
      return next;
    });
  }

  /* ---------- 交互动作 ---------- */
  function scrollTo(id: string) {
    const root = document.getElementById(id);
    if (root) root.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function onDemo(msg: string) {
    // 演示态：预览可点，画布编辑只看效果；此处不弹窗，保持安静
    if (props.interactive) {
      String(msg);
    }
  }
  function onHotMattersMore() {
    const url = (cfg.value.hotMattersMoreUrl || '').trim();
    if (url && props.interactive) window.open(/^https?:\/\//i.test(url) ? url : `https://${url}`, '_blank', 'noopener');
  }
  function onFooterLink(link: BanShiTongFooterLink) {
    const url = (link.url || '').trim();
    if (url && props.interactive) {
      window.open(/^https?:\/\//i.test(url) ? url : `https://${url}`, '_blank', 'noopener');
      return;
    }
    const map: Record<string, string> = { hot: 'bst-hot', things: 'bst-things', track: 'bst-track' };
    const id = map[link.anchor || ''];
    if (id) scrollTo(id);
  }
  function onSearch(raw: string) {
    if (!props.interactive) return;
    const kw = raw.trim() || '事项';
    window.open(`https://www.baidu.com/s?wd=${encodeURIComponent(kw)}`, '_blank', 'noopener');
  }
  function onHotTag(tag: string) {
    if (props.interactive) window.open(`https://www.baidu.com/s?wd=${encodeURIComponent(tag)}`, '_blank', 'noopener');
  }
  function onTrack(raw: string) {
    if (!props.interactive) return;
    const num = raw.trim();
    window.open(`https://www.baidu.com/s?wd=${encodeURIComponent(`办件进度 ${num || '查询'}`)}`, '_blank', 'noopener');
  }

  onBeforeUnmount(() => {
    guard.abort();
  });

  return {
    cfg,
    namePrefix,
    nameAccent,
    heroBgStyle,
    displayHotTags,
    displayThemes,
    displayHotCards,
    displayIntegrated,
    displayStats,
    statsGridStyle,
    loadStats,
    scrollTo,
    onDemo,
    onHotMattersMore,
    onFooterLink,
    onSearch,
    onHotTag,
    onTrack
  };
}
