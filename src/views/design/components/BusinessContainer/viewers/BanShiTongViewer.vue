<script lang="ts" setup>
/**
 * 20260915-chenweihua-办事通 Viewer：配置驱动文案 + 模拟应用卡片；动态数据预览态拉接口
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { ElMessage } from 'element-plus';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type {
  BanShiTongConfig,
  BanShiTongDynamicStat,
  BanShiTongFooterLink
} from '@/views/design/types/businessContainer';
import { defaultBanShiTongConfig, resolveBanShiTongHeroBgStyle } from '@/views/design/types/businessContainer';
import { mockAppList } from '@/views/design/mocks/businessContainer';
import NoticeColumnViewer from './NoticeColumnViewer.vue';

const props = withDefaults(
  defineProps<{
    config: BanShiTongConfig;
    width: number;
    height: number;
    /** 预览 true 可点；画布编辑 false 只看效果 */
    interactive?: boolean;
  }>(),
  { interactive: false }
);

const cfg = computed(() => {
  const src = props.config || ({} as BanShiTongConfig);
  const d = defaultBanShiTongConfig;
  return {
    ...d,
    ...src,
    heroBackground: {
      ...d.heroBackground,
      ...(src.heroBackground || {}),
      customColors: {
        ...d.heroBackground.customColors,
        ...(src.heroBackground?.customColors || {})
      }
    },
    themeCategory: {
      ...d.themeCategory,
      ...(src.themeCategory || {}),
      appIds: Array.isArray(src.themeCategory?.appIds) ? src.themeCategory.appIds : d.themeCategory.appIds
    },
    hotMatters: {
      ...d.hotMatters,
      ...(src.hotMatters || {}),
      appIds: Array.isArray(src.hotMatters?.appIds) ? src.hotMatters.appIds : d.hotMatters.appIds
    },
    integrated: {
      ...d.integrated,
      ...(src.integrated || {}),
      appIds: Array.isArray(src.integrated?.appIds) ? src.integrated.appIds : d.integrated.appIds
    },
    hotAppIds: Array.isArray(src.hotAppIds) ? src.hotAppIds : d.hotAppIds,
    hotMattersMoreText: src.hotMattersMoreText ?? d.hotMattersMoreText,
    hotMattersMoreColor: src.hotMattersMoreColor || d.hotMattersMoreColor,
    hotMattersMoreUrl: src.hotMattersMoreUrl ?? d.hotMattersMoreUrl,
    contentBackground: src.contentBackground || d.contentBackground,
    showFooter: typeof src.showFooter === 'boolean' ? src.showFooter : d.showFooter,
    sloganColor: src.sloganColor || d.sloganColor,
    introColor: src.introColor || d.introColor,
    searchPlaceholder: src.searchPlaceholder || d.searchPlaceholder,
    searchInputColor: src.searchInputColor || d.searchInputColor,
    searchPlaceholderColor: src.searchPlaceholderColor || d.searchPlaceholderColor,
    hotTagsLabel: src.hotTagsLabel ?? d.hotTagsLabel,
    hotTagsLabelColor: src.hotTagsLabelColor || d.hotTagsLabelColor,
    hotTagColor: src.hotTagColor || d.hotTagColor,
    progressQueryLabelColor: src.progressQueryLabelColor || d.progressQueryLabelColor,
    progressQueryPlaceholderColor: src.progressQueryPlaceholderColor || d.progressQueryPlaceholderColor,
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
  } as BanShiTongConfig;
});

const heroBgStyle = computed(() => resolveBanShiTongHeroBgStyle(cfg.value.heroBackground));

const namePrefix = computed(() => {
  const n = (cfg.value.systemName || '办事通').trim();
  return n.length > 1 ? n.slice(0, -1) : n;
});
const nameAccent = computed(() => {
  const n = (cfg.value.systemName || '办事通').trim();
  return n.length > 1 ? n.slice(-1) : '';
});

const searchKeyword = ref('');
const trackNum = ref('');
const trackCode = ref('');

const ICO = {
  book: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z"/></svg>`,
  heart: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z"/></svg>`,
  med: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="2.5"/><line x1="3" y1="11" x2="21" y2="11"/></svg>`,
  home: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/></svg>`,
  bus: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="15" rx="2.5"/><path d="M4 11h16"/><path d="M8 20h8"/></svg>`,
  user: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>`,
  bag: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="7" width="20" height="13" rx="2.5"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>`,
  doc: `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`
};

const ICO_LIST = [ICO.book, ICO.heart, ICO.med, ICO.home, ICO.bus, ICO.user, ICO.bag, ICO.doc];

const CARD_BGS = [
  'linear-gradient(135deg,#6C4FE0,#9B87F5)',
  'linear-gradient(135deg,#0E7A5F,#5EE2A0)',
  'linear-gradient(135deg,#E0A84C,#F0C878)',
  'linear-gradient(135deg,#4A33B8,#6C4FE0)',
  'linear-gradient(135deg,#0284c7,#38bdf8)',
  'linear-gradient(135deg,#0f766e,#2dd4bf)',
  'linear-gradient(135deg,#5b21b6,#a78bfa)'
];

const mockThemes = [
  { title: '教育就业', desc: '学籍证明、就业创业补贴', count: '286 项', icon: ICO.book },
  { title: '社会保障', desc: '社保、医保、养老待遇', count: '342 项', icon: ICO.heart },
  { title: '医疗卫生', desc: '预约挂号、医保结算', count: '215 项', icon: ICO.med },
  { title: '住房服务', desc: '公积金、不动产、公租房', count: '178 项', icon: ICO.home },
  { title: '交通出行', desc: '驾驶证、行驶证、客运', count: '126 项', icon: ICO.bus },
  { title: '户籍户政', desc: '身份证、户口迁移、居住证', count: '154 项', icon: ICO.user },
  { title: '企业开办', desc: '设立登记、刻章、开户', count: '98 项', icon: ICO.bag },
  { title: '司法公证', desc: '公证、法律援助、调解', count: '76 项', icon: ICO.doc }
];

const mockHotCards = [
  {
    title: '社保卡申领（含电子社保卡）',
    tag: '社会保障',
    provider: '人社部门',
    rate: '全网通办',
    price: '3个工作日',
    priceHint: '承诺时限',
    bg: 'linear-gradient(135deg,#6C4FE0,#9B87F5)'
  },
  {
    title: '住房公积金查询与提取',
    tag: '住房服务',
    provider: '公积金中心',
    rate: '即时办理',
    price: '即时',
    priceHint: '办结',
    bg: 'linear-gradient(135deg,#0E7A5F,#5EE2A0)'
  },
  {
    title: '营业执照办理（含电子执照）',
    tag: '企业开办',
    provider: '市场监管',
    rate: '全程网办',
    price: '1个工作日',
    priceHint: '承诺时限',
    bg: 'linear-gradient(135deg,#E0A84C,#F0C878)'
  },
  {
    title: '老年人办事帮办代办',
    tag: '适老服务',
    provider: '综合窗口',
    rate: '关怀模式',
    price: '即时',
    priceHint: '响应',
    bg: 'linear-gradient(135deg,#4A33B8,#6C4FE0)'
  }
];

const mockIntegrated = [
  {
    title: '出生一件事',
    desc: '出生医学证明、户口登记、医保参保、预防接种，一次申请同步办。',
    foot: '已整合 4 个事项 · 材料精简 60%'
  },
  {
    title: '企业开办一件事',
    desc: '执照、刻章、发票、社保开户、银行预约，一次提交全部办结。',
    foot: '已整合 5 个事项 · 办理提速 70%'
  },
  {
    title: '退休一件事',
    desc: '养老金申领、医保在职转退休、公积金提取，一个入口一并办理。',
    foot: '已整合 3 个事项 · 减少提交材料 8 份'
  },
  {
    title: '入学一件事',
    desc: '户籍、居住、社保信息自动核验，线上报名审核，免开纸质证明。',
    foot: '信息自动核验 · 报名零跑腿'
  }
];

function resolveAppsByIds(ids: string[]) {
  return ids.map(id => mockAppList.find(a => a.id === id)).filter((a): a is (typeof mockAppList)[number] => Boolean(a));
}

const displayHotTags = computed(() => {
  if (cfg.value.hotAppsMode === 'specified' && cfg.value.hotAppIds?.length) {
    return resolveAppsByIds(cfg.value.hotAppIds).map(a => a.name);
  }
  return ['社保卡申领', '公积金查询', '营业执照', '出生证明'];
});

const displayThemes = computed(() => {
  const ids = cfg.value.themeCategory.appIds || [];
  if (!ids.length) return mockThemes;
  return resolveAppsByIds(ids).map((a, i) => ({
    title: a.name,
    desc: '在线办理入口',
    count: '',
    icon: ICO_LIST[i % ICO_LIST.length]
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
  return resolveAppsByIds(ids).map(a => ({
    title: a.name,
    desc: '跨部门联办入口，材料一次提交。',
    foot: '一件事集成办'
  }));
});

type StatView = BanShiTongDynamicStat & { display: string };
const displayStats = shallowRef<StatView[]>([]);
let abortCtrl: AbortController | null = null;

const statsGridStyle = computed(() => {
  const n = Math.max(1, displayStats.value.length || 4);
  const cols = Math.min(n, 4);
  return { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` };
});

function parseStatValue(raw: unknown, fallback: string): string {
  if (raw == null) return fallback;
  if (typeof raw === 'string' || typeof raw === 'number') return String(raw);
  if (typeof raw === 'object') {
    const o = raw as Record<string, unknown>;
    const v = o.value ?? o.data ?? o.num ?? o.count ?? o.result;
    if (v != null && (typeof v === 'string' || typeof v === 'number')) return String(v);
    if (v && typeof v === 'object' && 'value' in (v as object)) return String((v as any).value);
  }
  return fallback;
}

async function loadStats() {
  abortCtrl?.abort();
  abortCtrl = new AbortController();
  const signal = abortCtrl.signal;
  const list = cfg.value.dynamicStats || [];
  const next: StatView[] = list.map(s => ({
    ...s,
    display: s.fallbackValue || '—'
  }));
  displayStats.value = next;

  if (!props.interactive) return;

  await Promise.all(
    next.map(async (item, idx) => {
      const url = (item.apiUrl || '').trim();
      if (!url) return;
      try {
        const res = await fetch(url, { signal, credentials: 'omit' });
        if (!res.ok) return;
        const ct = res.headers.get('content-type') || '';
        let display = item.fallbackValue;
        if (ct.includes('json')) {
          display = parseStatValue(await res.json(), item.fallbackValue);
        } else {
          const text = (await res.text()).trim();
          if (text) display = text;
        }
        if (signal.aborted) return;
        const copy = displayStats.value.slice();
        if (copy[idx]) copy[idx] = { ...copy[idx], display };
        displayStats.value = copy;
      } catch {
        /* 失败保留 fallback */
      }
    })
  );
}

watch(
  () => [props.config?.dynamicStats, props.interactive] as const,
  () => {
    void loadStats();
  },
  { deep: true, immediate: true }
);

onBeforeUnmount(() => {
  abortCtrl?.abort();
});

function scrollTo(id: string) {
  if (!props.interactive) return;
  const root = document.getElementById(id);
  root?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function onDemo(msg: string) {
  if (!props.interactive) return;
  ElMessage.info(`${msg}（演示）`);
}

function onHotMattersMore() {
  if (!props.interactive) return;
  const url = (cfg.value.hotMattersMoreUrl || '').trim();
  if (url) {
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    window.open(href, '_blank');
    return;
  }
  ElMessage.info(`${cfg.value.hotMattersMoreText || '查看全部事项'}（未配置 URL，演示）`);
}

function onFooterLink(link: BanShiTongFooterLink) {
  if (!props.interactive) return;
  const url = (link.url || '').trim();
  if (url) {
    const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    window.open(href, '_blank');
    return;
  }
  const map: Record<string, string> = {
    hot: 'bst-hot',
    things: 'bst-things',
    track: 'bst-track'
  };
  const id = map[link.anchor || ''];
  if (id) {
    scrollTo(id);
    return;
  }
  ElMessage.info(`${link.label || '链接'}（演示）`);
}

function onSearch() {
  if (!props.interactive) return;
  const kw = searchKeyword.value.trim() || '事项';
  ElMessage.info(`已为你找到「${kw}」相关事项（演示）`);
}

function onHotTag(tag: string) {
  if (!props.interactive) return;
  searchKeyword.value = tag;
  ElMessage.info(`已为你找到「${tag}」相关事项（演示）`);
}

function onTrack() {
  if (!props.interactive) return;
  const num = trackNum.value.trim();
  if (!num) {
    ElMessage.warning('请输入办件编号');
    return;
  }
  ElMessage.success(`办件 ${num} 查询结果将在正式版对接（演示）`);
}
</script>

<template>
  <!--
    20260915-chenweihua-办事通画布/预览渲染
    编辑态 interactive=false 只看效果；预览态完整可点
  -->
  <div
    class="bst-root"
    :class="{ 'bst-interactive': interactive }"
    :style="{
      width: width + 'px',
      height: height + 'px',
      '--bst-content-bg': cfg.contentBackground || '#FAF9F6'
    }"
  >
    <div class="bst-scroll">
      <!-- 顶栏：无「无障碍」入口 -->
      <header class="bst-nav">
        <div class="bst-nav-inner">
          <a class="bst-logo" href="#bst-top" @click.prevent="scrollTo('bst-top')">
            <img v-if="cfg.logoUrl" class="bst-logo-img" :src="cfg.logoUrl" alt="" />
            <svg v-else class="bst-logo-mark" width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="1" y="1" width="30" height="30" rx="9" fill="#181C24" stroke="rgba(255,255,255,.14)" />
              <path
                d="M9 17.5l5 5L23 11"
                stroke="#6C4FE0"
                stroke-width="3"
                fill="none"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <path d="M9 24h14" stroke="#6C4FE0" stroke-width="2.4" stroke-linecap="round" />
            </svg>
            <span>
              <template v-if="namePrefix">{{ namePrefix }}</template>
              <em v-if="nameAccent">{{ nameAccent }}</em>
            </span>
          </a>
          <span v-if="cfg.platformName" class="bst-badge">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" />
            </svg>
            {{ cfg.platformName }}
          </span>
          <nav class="bst-nav-links" aria-label="主导航">
            <a href="#bst-categories" @click.prevent="scrollTo('bst-categories')">
              {{ cfg.themeCategory.tag || '主题分类' }}
            </a>
            <a href="#bst-hot" @click.prevent="scrollTo('bst-hot')">{{ cfg.hotMatters.tag || '高频事项' }}</a>
            <a href="#bst-things" @click.prevent="scrollTo('bst-things')">{{ cfg.integrated.tag || '集成办' }}</a>
            <a href="#bst-track" @click.prevent="scrollTo('bst-track')">进度查询</a>
          </nav>
          <div class="bst-nav-actions">
            <button type="button" class="bst-link-btn" @click="onDemo('统一身份认证登录将在正式版开放')">登录</button>
            <button type="button" class="bst-btn bst-btn-accent bst-btn-nav" @click="onDemo('注册将在正式版开放')">
              注册
            </button>
          </div>
        </div>
      </header>

      <!-- Hero -->
      <section id="bst-top" class="bst-hero" :style="heroBgStyle">
        <div class="bst-container bst-hero-grid">
          <div class="bst-hero-copy">
            <h1 :style="{ color: cfg.sloganColor }">{{ cfg.slogan || '高效办成一件事' }}</h1>
            <p class="bst-hero-sub" :style="{ color: cfg.introColor }">{{ cfg.intro }}</p>
            <form class="bst-hero-search" @submit.prevent="onSearch">
              <svg
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.9"
                stroke-linecap="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
              <input
                v-model="searchKeyword"
                type="text"
                :placeholder="cfg.searchPlaceholder"
                :style="{
                  color: cfg.searchInputColor,
                  '--bst-ph': cfg.searchPlaceholderColor
                }"
              />
              <button class="bst-btn bst-btn-accent" type="submit">搜索</button>
            </form>
            <div class="bst-hero-tags">
              <b :style="{ color: cfg.hotTagsLabelColor }">{{ cfg.hotTagsLabel }}</b>
              <button
                v-for="tag in displayHotTags"
                :key="tag"
                type="button"
                class="bst-tag"
                :style="{ color: cfg.hotTagColor }"
                @click="onHotTag(tag)"
              >
                {{ tag }}
              </button>
            </div>
          </div>
          <div class="bst-hero-vis">
            <!-- 20260915-chenweihua-首屏右侧：工作台轮播+文章列表，左右排 -->
            <NoticeColumnViewer layout="row" class="bst-hero-notice" />
          </div>
        </div>
      </section>

      <!-- 动态数据（统计条） -->
      <section class="bst-stats">
        <div class="bst-container">
          <div class="bst-stats-grid" :style="statsGridStyle">
            <div v-for="item in displayStats" :key="item.id" class="bst-stat">
              <div class="bst-stat-num">{{ item.display }}</div>
              <div class="bst-stat-label">{{ item.name }}</div>
            </div>
          </div>
        </div>
      </section>

      <!-- 主题分类 -->
      <section id="bst-categories" class="bst-section">
        <div class="bst-container">
          <div class="bst-sec-head">
            <span class="bst-sec-tag" :style="{ color: cfg.themeCategory.tagColor }">{{ cfg.themeCategory.tag }}</span>
            <h2 class="bst-sec-title" :style="{ color: cfg.themeCategory.titleColor }">
              {{ cfg.themeCategory.title }}
            </h2>
            <p class="bst-sec-sub" :style="{ color: cfg.themeCategory.introColor }">{{ cfg.themeCategory.intro }}</p>
          </div>
          <div class="bst-cats">
            <button
              v-for="cat in displayThemes"
              :key="cat.title"
              type="button"
              class="bst-cat"
              @click="onDemo(`主题分类 · ${cat.title}`)"
            >
              <div class="bst-cat-icon" v-html="sanitizeRichTextHtml(cat.icon)" />
              <h3>{{ cat.title }}</h3>
              <p>{{ cat.desc }}</p>
              <span v-if="cat.count" class="bst-count">{{ cat.count }}</span>
            </button>
          </div>
        </div>
      </section>

      <!-- 高频事项 -->
      <section id="bst-hot" class="bst-section bst-featured">
        <div class="bst-container">
          <div class="bst-sec-head-row">
            <div class="bst-sec-head bst-sec-head-inline">
              <span class="bst-sec-tag" :style="{ color: cfg.hotMatters.tagColor }">{{ cfg.hotMatters.tag }}</span>
              <h2 class="bst-sec-title" :style="{ color: cfg.hotMatters.titleColor }">
                {{ cfg.hotMatters.title }}
              </h2>
              <p class="bst-sec-sub" :style="{ color: cfg.hotMatters.introColor }">
                {{ cfg.hotMatters.intro }}
              </p>
            </div>
            <button
              type="button"
              class="bst-sec-more"
              :style="{ color: cfg.hotMattersMoreColor }"
              @click="onHotMattersMore"
            >
              {{ cfg.hotMattersMoreText || '查看全部事项' }}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <line x1="4" y1="12" x2="20" y2="12" />
                <polyline points="13 5 20 12 13 19" />
              </svg>
            </button>
          </div>
          <div class="bst-cards">
            <article
              v-for="card in displayHotCards"
              :key="card.title"
              class="bst-card"
              @click="onDemo(`「${card.title}」在线办理`)"
            >
              <div class="bst-card-img" :style="{ background: card.bg }">
                <span class="bst-card-tag">{{ card.tag }}</span>
              </div>
              <div class="bst-card-body">
                <h3 class="bst-card-title">{{ card.title }}</h3>
                <div class="bst-card-provider">
                  <span class="bst-p-name">{{ card.provider }}</span>
                  <span class="bst-p-rate">{{ card.rate }}</span>
                </div>
                <div class="bst-card-foot">
                  <div class="bst-card-price">
                    {{ card.price }}
                    <small>{{ card.priceHint }}</small>
                  </div>
                  <span class="bst-card-arrow" aria-hidden="true">↗</span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- 集成办 -->
      <section id="bst-things" class="bst-section">
        <div class="bst-container">
          <div class="bst-sec-head">
            <span class="bst-sec-tag" :style="{ color: cfg.integrated.tagColor }">{{ cfg.integrated.tag }}</span>
            <h2 class="bst-sec-title" :style="{ color: cfg.integrated.titleColor }">
              {{ cfg.integrated.title }}
            </h2>
            <p class="bst-sec-sub" :style="{ color: cfg.integrated.introColor }">
              {{ cfg.integrated.intro }}
            </p>
          </div>
          <div class="bst-things">
            <button
              v-for="item in displayIntegrated"
              :key="item.title"
              type="button"
              class="bst-thing"
              @click="onDemo(`「${item.title}」联办服务建设中`)"
            >
              <span class="bst-th-tag">一件事集成办</span>
              <h3>{{ item.title }}</h3>
              <p>{{ item.desc }}</p>
              <div class="bst-th-foot">{{ item.foot }}</div>
            </button>
          </div>
        </div>
      </section>

      <!-- 办件进度查询 -->
      <section id="bst-track" class="bst-section" :class="{ 'bst-track-tail': !cfg.showFooter }">
        <div class="bst-container">
          <div class="bst-track-inner">
            <div class="bst-track-title" :style="{ color: cfg.progressQueryLabelColor }">
              <span class="bst-t-ico">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.8"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3.5 2" />
                </svg>
              </span>
              {{ cfg.progressQueryLabel }}
            </div>
            <form class="bst-track-form" @submit.prevent="onTrack">
              <input
                v-model="trackNum"
                class="bst-t-num"
                type="text"
                :placeholder="cfg.progressQueryPlaceholder"
                :style="{ '--bst-track-ph': cfg.progressQueryPlaceholderColor }"
              />
              <input v-model="trackCode" class="bst-t-code" type="text" placeholder="验证码" maxlength="4" />
              <button class="bst-btn bst-btn-accent" type="submit">{{ cfg.progressQueryButtonText }}</button>
            </form>
            <div class="bst-track-side">
              <span class="bst-track-divider" />
              <div class="bst-ts-txt">
                <b>办件结果评价</b>
                每一件都能评，差评必整改
              </div>
              <button type="button" class="bst-btn bst-btn-line" @click="onDemo('好差评功能建设中')">去评价</button>
            </div>
          </div>
        </div>
      </section>

      <!-- 页脚 -->
      <footer v-if="cfg.showFooter" class="bst-footer" :style="{ background: cfg.footer.background || '#171824' }">
        <div class="bst-container bst-footer-grid">
          <div>
            <div class="bst-logo bst-footer-brand" :style="{ color: cfg.footer.brandColor }">
              <img v-if="cfg.logoUrl" class="bst-logo-img" :src="cfg.logoUrl" alt="" />
              <span>
                <template v-if="namePrefix">{{ namePrefix }}</template>
                <em v-if="nameAccent">{{ nameAccent }}</em>
              </span>
            </div>
            <p class="bst-footer-desc" :style="{ color: cfg.footer.descColor }">{{ cfg.footer.desc }}</p>
            <!-- 20260915-chenweihua-热线固定在页脚左栏介绍下方 -->
            <div v-if="cfg.footer.hotlineLabel || cfg.footer.hotlineNumber" class="bst-hotline">
              <svg
                class="bst-hl-ico"
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
                <rect x="3" y="14" width="4" height="6" rx="1.5" />
                <rect x="17" y="14" width="4" height="6" rx="1.5" />
                <path d="M20 20a3 3 0 0 1-3 2h-3" />
              </svg>
              <div>
                <div v-if="cfg.footer.hotlineLabel" class="bst-hl-txt" :style="{ color: cfg.footer.hotlineLabelColor }">
                  {{ cfg.footer.hotlineLabel }}
                </div>
                <div
                  v-if="cfg.footer.hotlineNumber"
                  class="bst-hl-num"
                  :style="{ color: cfg.footer.hotlineNumberColor }"
                >
                  {{ cfg.footer.hotlineNumber }}
                </div>
              </div>
            </div>
          </div>
          <div class="bst-footer-col">
            <h4 :style="{ color: cfg.footer.colTitleColor }">{{ cfg.footer.quickTitle }}</h4>
            <button
              v-for="link in cfg.footer.quickLinks"
              :key="link.id"
              type="button"
              :style="{ color: cfg.footer.linkColor }"
              @click="onFooterLink(link)"
            >
              {{ link.label }}
            </button>
          </div>
          <div class="bst-footer-col">
            <h4 :style="{ color: cfg.footer.colTitleColor }">{{ cfg.footer.supportTitle }}</h4>
            <button
              v-for="link in cfg.footer.supportLinks"
              :key="link.id"
              type="button"
              :style="{ color: cfg.footer.linkColor }"
              @click="onFooterLink(link)"
            >
              {{ link.label }}
            </button>
          </div>
        </div>
      </footer>
    </div>
  </div>
</template>

<style scoped>
.bst-root {
  --ink: #1a1b23;
  /* 20260915-chenweihua-内容区统一底色，可由设置改 */
  --bst-content-bg: #faf9f6;
  --paper: var(--bst-content-bg);
  --paper-2: #f2f0ea;
  --accent: #6c4fe0;
  --accent-deep: #5b3fd4;
  --accent-ink: #4a33b8;
  --accent-soft: rgba(108, 79, 224, 0.1);
  --amber: #e0a84c;
  --text: #26272e;
  --text-2: #5e6370;
  --text-3: #969ba8;
  --line: rgba(26, 27, 35, 0.09);
  --radius: 20px;
  --ease: cubic-bezier(0.22, 1, 0.36, 1);
  --shadow-card: 0 1px 2px rgba(26, 27, 35, 0.05), 0 14px 34px -16px rgba(26, 27, 35, 0.14);
  /* 20260915-chenweihua-区块之间统一留白（英雄区下方到页脚前） */
  --bst-gap: 48px;
  box-sizing: border-box;
  overflow: hidden;
  background: var(--paper);
  color: var(--text);
  font-family: 'PingFang SC', 'Microsoft YaHei', 'Noto Sans SC', sans-serif;
  font-size: 14px;
  line-height: 1.6;
  /* 20260915-chenweihua-编辑态不可点，与指南一致 */
  pointer-events: none;
  user-select: none;
}
.bst-root.bst-interactive {
  pointer-events: auto;
  user-select: auto;
}
.bst-root *,
.bst-root *::before,
.bst-root *::after {
  box-sizing: border-box;
}
.bst-scroll {
  width: 100%;
  height: 100%;
  overflow: auto;
  overscroll-behavior: contain;
}
.bst-container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px;
}
.bst-nav {
  position: sticky;
  top: 0;
  z-index: 10;
  background: rgba(23, 24, 36, 0.92);
  backdrop-filter: blur(12px);
}
.bst-nav-inner {
  max-width: 1200px;
  margin: 0 auto;
  padding: 12px 24px;
  display: flex;
  align-items: center;
  gap: 18px;
}
.bst-logo {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: #fff;
  font-weight: 800;
  font-size: 18px;
  text-decoration: none;
  flex: none;
}
.bst-logo em {
  font-style: normal;
  color: var(--accent);
}
.bst-footer-brand {
  color: #fff;
}
.bst-footer-brand em {
  color: var(--accent);
}
.bst-logo-img {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  object-fit: cover;
}
.bst-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.88);
  white-space: nowrap;
}
.bst-badge svg {
  color: var(--amber);
  flex: none;
}
.bst-nav-links {
  display: flex;
  align-items: center;
  gap: 20px;
  margin-left: 4px;
}
.bst-nav-links a {
  color: rgba(255, 255, 255, 0.82);
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
}
.bst-nav-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 12px;
}
.bst-link-btn {
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.88);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
}
.bst-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 14px;
  font-weight: 600;
  font-size: 14px;
  line-height: 1;
  padding: 12px 22px;
  border: 1px solid transparent;
  white-space: nowrap;
  cursor: pointer;
  font-family: inherit;
  transition:
    transform 0.2s var(--ease),
    background-color 0.2s,
    color 0.2s,
    border-color 0.2s;
}
.bst-btn-accent {
  background: var(--accent-deep);
  color: #fff;
  box-shadow: 0 10px 26px -10px rgba(91, 63, 212, 0.55);
}
.bst-btn-nav {
  padding: 10px 18px;
  font-size: 13px;
}
.bst-btn-line {
  background: transparent;
  border-color: var(--line);
  color: var(--text-2);
}
.bst-hero {
  color: #fff;
  /* 背景由 heroBackground 配置注入 */
  padding: 48px 0 40px;
}
.bst-hero-grid {
  display: grid;
  /* 20260915-chenweihua-右侧轮播+文章加宽，左侧搜索略收 */
  grid-template-columns: 0.88fr 1.12fr;
  gap: 32px;
  align-items: center;
}
.bst-hero h1 {
  margin: 0 0 16px;
  font-size: clamp(32px, 4.2vw, 52px);
  font-weight: 800;
  line-height: 1.2;
  color: #fff;
}
.bst-hero-sub {
  font-size: 15px;
  line-height: 1.85;
  color: rgba(255, 255, 255, 0.72);
  max-width: 520px;
  margin: 0;
}
.bst-hero-search {
  margin-top: 24px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 16px;
  padding: 7px 7px 7px 18px;
  max-width: 560px;
}
.bst-hero-search svg {
  flex: none;
  color: rgba(255, 255, 255, 0.55);
}
.bst-hero-search input {
  flex: 1;
  min-width: 0;
  background: none;
  border: none;
  outline: none;
  color: #fff;
  font-family: inherit;
  font-size: 14.5px;
  padding: 10px 8px;
}
.bst-hero-search input::placeholder {
  color: var(--bst-ph, rgba(255, 255, 255, 0.45));
}
.bst-hero-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 16px;
  font-size: 13px;
}
.bst-hero-tags b {
  color: rgba(255, 255, 255, 0.5);
  font-weight: 500;
}
.bst-tag {
  color: rgba(255, 255, 255, 0.8);
  padding: 6px 13px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.1);
  cursor: pointer;
  font-family: inherit;
  font-size: 13px;
}
.bst-hero-vis {
  position: relative;
  min-height: 280px;
  align-self: stretch;
  display: flex;
}
.bst-hero-notice {
  width: 100%;
  min-height: 280px;
}
.bst-stats {
  /* 20260915-chenweihua-仅顶部留白，与下方 section 同一套 --bst-gap */
  padding: var(--bst-gap) 0 0;
  background: var(--paper);
}
.bst-stats-grid {
  display: grid;
  gap: 16px;
}
.bst-stat {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 20px 22px;
  text-align: center;
  transition:
    transform 0.3s var(--ease),
    box-shadow 0.3s var(--ease);
}
.bst-interactive .bst-stat:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-card);
}
.bst-stat-num {
  font-size: 28px;
  font-weight: 800;
  color: var(--ink);
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.bst-stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 6px;
}
.bst-section {
  /* 20260915-chenweihua-区块只垫顶，相邻间距=--bst-gap，避免上下叠成双倍 */
  padding: var(--bst-gap) 0 0;
}
.bst-section#bst-track {
  /* 进度查询与页脚之间同样用 --bst-gap */
  padding-bottom: var(--bst-gap);
}
/* 20260915-chenweihua-隐藏页脚时进度条下方仍留底距，避免贴边 */
.bst-section#bst-track.bst-track-tail {
  padding-bottom: calc(var(--bst-gap) + 32px);
}
.bst-featured {
  /* 20260915-chenweihua-与其它区块同用内容底色，不再单独渐变 */
  background: var(--bst-content-bg);
}
.bst-sec-head {
  margin-bottom: 28px;
}
.bst-sec-head-inline {
  margin-bottom: 0;
}
.bst-sec-head-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 28px;
}
.bst-sec-tag {
  display: inline-flex;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--accent-ink);
  background: var(--accent-soft);
  padding: 5px 12px;
  border-radius: 999px;
}
.bst-sec-title {
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 800;
  color: var(--ink);
  line-height: 1.25;
  margin: 12px 0 0;
}
.bst-sec-sub {
  font-size: 14.5px;
  color: var(--text-2);
  margin: 10px 0 0;
  max-width: 600px;
}
.bst-sec-more {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 14px;
  font-weight: 600;
  color: var(--accent-ink);
  background: none;
  border: none;
  cursor: pointer;
  font-family: inherit;
  white-space: nowrap;
  flex: none;
}
.bst-cats {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.bst-cat {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 18px;
  padding: 22px 20px;
  text-align: left;
  cursor: pointer;
  font-family: inherit;
  transition:
    transform 0.3s var(--ease),
    box-shadow 0.3s var(--ease),
    border-color 0.3s;
}
.bst-interactive .bst-cat:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-card);
  border-color: rgba(108, 79, 224, 0.3);
}
.bst-cat-icon {
  width: 46px;
  height: 46px;
  border-radius: 14px;
  background: var(--accent-soft);
  color: var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
}
.bst-cat h3 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 700;
  color: var(--ink);
}
.bst-cat p {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--text-3);
}
.bst-count {
  display: inline-block;
  margin-top: 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-ink);
  background: var(--accent-soft);
  padding: 3px 10px;
  border-radius: 999px;
}
.bst-cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.bst-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 20px;
  overflow: hidden;
  cursor: pointer;
  transition:
    transform 0.3s var(--ease),
    box-shadow 0.3s var(--ease);
}
.bst-interactive .bst-card:hover {
  transform: translateY(-5px);
  box-shadow: var(--shadow-card);
}
.bst-card-img {
  position: relative;
  height: 120px;
}
.bst-card-tag {
  position: absolute;
  left: 12px;
  top: 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-ink);
  background: rgba(255, 255, 255, 0.92);
  padding: 4px 10px;
  border-radius: 999px;
}
.bst-card-body {
  padding: 16px 18px 18px;
}
.bst-card-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
  color: var(--ink);
  line-height: 1.45;
}
.bst-card-provider {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}
.bst-p-name {
  font-size: 12px;
  color: var(--text-2);
}
.bst-p-rate {
  margin-left: auto;
  font-size: 11px;
  font-weight: 600;
  color: #0e7a5f;
  background: rgba(14, 122, 95, 0.09);
  padding: 3px 8px;
  border-radius: 999px;
}
.bst-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
.bst-card-price {
  font-size: 14px;
  font-weight: 800;
  color: var(--accent-ink);
}
.bst-card-price small {
  font-size: 11px;
  color: var(--text-3);
  font-weight: 500;
}
.bst-card-arrow {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--accent-soft);
  color: var(--accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
}
.bst-things {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16px;
}
.bst-thing {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 20px;
  padding: 22px 20px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  text-align: left;
  font-family: inherit;
  transition:
    transform 0.3s var(--ease),
    box-shadow 0.3s var(--ease);
}
.bst-interactive .bst-thing:hover {
  transform: translateY(-5px);
  box-shadow: var(--shadow-card);
}
.bst-th-tag {
  font-size: 11px;
  font-weight: 700;
  color: var(--amber);
  letter-spacing: 0.08em;
  margin-bottom: 10px;
}
.bst-thing h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: var(--ink);
}
.bst-thing p {
  margin: 8px 0 0;
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.7;
  flex: 1;
}
.bst-th-foot {
  margin-top: 14px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent-ink);
}
.bst-track-inner {
  display: flex;
  align-items: center;
  gap: 22px;
  flex-wrap: wrap;
  background: linear-gradient(120deg, #f1edfb 0%, #faf9f6 65%);
  border: 1px solid rgba(108, 79, 224, 0.16);
  border-radius: 24px;
  padding: 26px 28px;
}
.bst-track-title {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 17px;
  font-weight: 800;
  color: var(--ink);
  flex: none;
}
.bst-t-ico {
  width: 44px;
  height: 44px;
  border-radius: 14px;
  background: var(--accent);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10px 22px -8px rgba(91, 63, 212, 0.55);
}
.bst-track-form {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
  min-width: 280px;
}
.bst-track-form input {
  font-family: inherit;
  font-size: 14px;
  color: var(--text);
  border: 1px solid var(--line);
  background: #fff;
  border-radius: 12px;
  padding: 12px 14px;
  outline: none;
}
.bst-t-num {
  flex: 1;
  min-width: 140px;
}
.bst-t-num::placeholder {
  color: var(--bst-track-ph, #969ba8);
}
.bst-t-code {
  width: 96px;
  text-align: center;
}
.bst-track-side {
  display: flex;
  align-items: center;
  gap: 14px;
}
.bst-track-divider {
  width: 1px;
  height: 40px;
  background: var(--line);
}
.bst-ts-txt {
  font-size: 12px;
  color: var(--text-2);
}
.bst-ts-txt b {
  display: block;
  font-size: 13.5px;
  font-weight: 700;
  color: var(--ink);
}
.bst-footer {
  color: rgba(255, 255, 255, 0.78);
  /* 20260915-chenweihua-底部多留白；背景由 footer.background 注入 */
  padding: 48px 0 72px;
}
.bst-footer-grid {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr;
  gap: 32px;
}
.bst-footer-desc {
  margin: 14px 0 0;
  font-size: 13.5px;
  line-height: 1.75;
  color: rgba(255, 255, 255, 0.55);
  max-width: 360px;
}
.bst-footer-col h4 {
  margin: 0 0 14px;
  font-size: 14px;
  color: #fff;
}
.bst-footer-col button {
  display: block;
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.65);
  font-size: 13.5px;
  padding: 6px 0;
  cursor: pointer;
  font-family: inherit;
  text-align: left;
}
.bst-hotline {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
  padding-top: 18px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  max-width: 360px;
}
.bst-hl-ico {
  flex: none;
  color: var(--accent);
}
.bst-hl-txt {
  font-size: 12.5px;
  color: rgba(255, 255, 255, 0.55);
}
.bst-hl-num {
  margin-top: 2px;
  font-size: 20px;
  font-weight: 800;
  color: #fff;
  letter-spacing: 0.02em;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 960px) {
  .bst-hero-grid,
  .bst-cats,
  .bst-cards,
  .bst-things,
  .bst-footer-grid {
    grid-template-columns: 1fr 1fr;
  }
  .bst-nav-links {
    display: none;
  }
}
@media (max-width: 640px) {
  .bst-hero-grid,
  .bst-cats,
  .bst-cards,
  .bst-things,
  .bst-footer-grid,
  .bst-stats-grid {
    grid-template-columns: 1fr !important;
  }
}
</style>
