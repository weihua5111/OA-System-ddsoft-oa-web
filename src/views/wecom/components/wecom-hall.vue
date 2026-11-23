<script setup lang="ts">
/**
 * 企业微信 - 办事大厅
 * 100% 完整迁移自 peixun.vue：
 *   - 顶部通栏 / 政府 logo / 头部搜索 / 主导航（10 个栏目）
 *   - 首页：Banner + 4 快捷入口 + 数据统计看板 + 高频办事入口 + 主题专区 + 双栏区块（排行/通知/政策）+ 便民服务矩阵
 *   - 办事大厅页：侧栏分类 + 热门推荐 + 三段筛选器 + 排序 + 事项列表 + 分页
 *   - 详情页：详情头部 + 6 个 Tab + 4 步流程图 + 申请材料表 + 办理条件 + 底部操作栏
 *   - 个人中心页：用户卡 + 3 组菜单 + 数据概览（4 卡）+ 办件列表
 */
import { type Component, computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { type CarouselImage, fetchCarouselById } from '@/service/api/carousel';
import { type MenuItem, fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';
import hallBanner1 from '@/assets/images/hall-banner-1.jpg';
import hallBanner2 from '@/assets/images/hall-banner-2.jpg';
import hallBanner3 from '@/assets/images/hall-banner-3.jpg';
import { $t } from '@/locales';
import WecomIcon from './WecomIcon.vue';

/**
 * 大厅配置数据结构（由 /wecom/edit 编辑保存，configJson 解析后得到）
 * 当作为 prop 传入时，大厅页面的内容会按配置渲染
 */
interface HallConfig {
  welcomeText?: string;
  systemName?: string;
  systemSubtitle?: string;
  themeColor?: string;
  logoUrl?: string;
  menuBinding?: string;
  dynamicData?: boolean;
  bannerCarousel?: string;
  bannerApp?: string;
  bannerNoticeColumn?: string;
  headerLinks?: Array<{ name: string; url: string }>;
  contentRows?: Array<{
    kind: 'app' | 'info';
    title: string;
    app?: string;
    column?: string;
    moreUrl?: string;
    style?: string;
    repeatable?: boolean;
    label?: string;
    appPlaceholder?: string;
    columnPlaceholder?: string;
    titlePlaceholder?: string;
  }>;
}

const props = withDefaults(
  defineProps<{
    /** 来自 /wecom/edit 的配置；字段为空时继续使用大厅默认内容 */
    config?: HallConfig;
    /** 实例配置 ID；用于生成 /wecom/hall/:id/:section 子页面地址 */
    instanceId?: string;
    /**
     * 20261101-chenweihua：作为设计器画布组件使用时置 true。
     * 大厅内部的「立即办理 / 我的办事」等跳转只在本组件内切页，
     * 不改浏览器 URL —— 否则一点就把 studio 预览页换成了大厅路由。
     */
    inlineNavigation?: boolean;
  }>(),
  {
    config: undefined,
    instanceId: '',
    inlineNavigation: false
  }
);

const route = useRoute();
const router = useRouter();

/** URL 中允许直接访问的大厅区域 */
type HallSection = 'home' | 'home-content' | 'personal' | 'mine';

function normalizeSection(value: unknown): HallSection {
  if (value === 'home-content' || value === 'personal' || value === 'mine') return value;
  return 'home';
}

/** 当前大厅实例是否处于嵌入内容模式，由菜单点击控制 */
const embeddedSection = ref<HallSection | null>(null);

/** 实际区域优先使用菜单在当前实例内切换的状态，其次读取 URL */
const activeSection = computed(() => embeddedSection.value || normalizeSection(route.params.section));

/** 将 URL 区域转换为组件内部已有的页面状态 */
function sectionToPage(section: HallSection) {
  if (section === 'personal') return 'hall';
  if (section === 'mine') return 'center';
  // home 与 home-content 共用同一套首页主体，区别仅在是否显示头部和导航。
  return 'home';
}

// 页面状态：home=首页内容，hall=个人事项，center=我的办事，detail=事项详情，custom=配置菜单内联路由
const currentPage = ref<'home' | 'hall' | 'center' | 'detail' | 'custom'>(
  sectionToPage(normalizeSection(route.params.section))
);

/**
 * 配置菜单“内部路由”的动态组件内联渲染。
 * 当菜单节点 URL 是站内相对路径（如 /affair-progress）时，把对应路由的视图组件
 * 动态挂载到 .hall-content 中，保留大厅头部导航，而不是整页跳转到独立路由。
 */
const embeddedComponent = ref<Component | null>(null);

/** 解析站内路由路径对应的视图组件（懒加载），用于 .hall-content 内联渲染 */
async function loadEmbeddedComponent(path: string) {
  embeddedComponent.value = null;
  try {
    const resolved = router.resolve(path);
    const record = resolved.matched[resolved.matched.length - 1];
    const comp = record?.components?.default;
    if (!comp) return;
    const loaded = typeof comp === 'function' ? await (comp as () => Promise<unknown>)() : comp;
    embeddedComponent.value = (loaded as { default?: Component })?.default ?? (loaded as Component);
  } catch (e) {
    console.error('加载内联菜单组件失败:', path, e);
  }
}
const searchKeyword = ref('');
const activeCate = ref(0);
const activeMenu = ref('myApply');

// ==================== 配置驱动的计算属性 ====================

/**
 * 欢迎语：配置中设置了就用配置的，否则用默认值
 * 对应页面顶部通栏的 <span>您好，欢迎来到XX市政务服务网上办事大厅</span>
 */
const welcomeText = computed(() => props.config?.welcomeText || $t('wecom.hallWelcome'));

/**
 * 系统名称：对应政府头部的 <h1>政务办事大厅</h1>
 */
const systemName = computed(() => props.config?.systemName || $t('wecom.hallSystemName'));

/**
 * 系统副标题：对应政府头部的 <p>一网通办 · 在线申报 · 进度查询</p>
 */
const systemSubtitle = computed(() => props.config?.systemSubtitle || $t('wecom.hallSubtitle'));

/**
 * Logo URL：配置了 logo 就显示配置的图片，否则显示默认的 🏛️ emoji
 */
const logoSrc = computed(() => props.config?.logoUrl || '');

/**
 * 头部链接：配置了 headerLinks 就显示配置的链接，否则用默认的 5 个链接
 */
const topBarLinks = computed(() => {
  if (props.config?.headerLinks?.length) {
    return props.config.headerLinks;
  }
  // 默认链接
  return [
    { name: $t('wecom.hallLinkAccessible'), url: '#' },
    { name: $t('wecom.hallLinkTraditional'), url: '#' },
    { name: $t('wecom.hallLinkSmartQa'), url: '#' },
    { name: $t('wecom.hallLinkAppDownload'), url: '#' },
    { name: $t('wecom.hallLinkFollow'), url: '#' }
  ];
});

/**
 * 动态数据开关：打开时显示数据统计看板，关闭时不显示
 */
const showStats = computed(() => props.config?.dynamicData ?? true);

// ==================== 配置轮播图 ====================
const bannerImages = ref<CarouselImage[]>([]);
const bannerLoading = ref(Boolean(props.config?.bannerCarousel));
const activeBannerIndex = ref(0);
const isBannerReady = computed(() => !props.config?.bannerCarousel || !bannerLoading.value);
let bannerTimer: ReturnType<typeof window.setInterval> | null = null;

const currentBannerImage = computed(() => bannerImages.value[activeBannerIndex.value] || null);

function clearBannerTimer() {
  if (bannerTimer !== null) {
    window.clearInterval(bannerTimer);
    bannerTimer = null;
  }
}

function startBannerTimer(autoPlay: boolean, displayTime: number) {
  clearBannerTimer();
  if (!autoPlay || bannerImages.value.length < 2) return;
  bannerTimer = window.setInterval(
    () => {
      activeBannerIndex.value = (activeBannerIndex.value + 1) % bannerImages.value.length;
    },
    Math.max(1000, displayTime || 3000)
  );
}

function selectBanner(index: number) {
  activeBannerIndex.value = index;
}

function openBannerImage(image: CarouselImage | null) {
  if (!image?.linkUrl) return;
  // 20261112-chenweihua：linkUrl 来自后台轮播配置，javascript:/data: 载荷点击即执行，跳转前统一过协议白名单
  if (image.openMode === 'new') {
    if (!safeOpenUrl(image.linkUrl)) window.$message?.warning?.('链接不安全，已拦截');
  } else {
    const safe = resolveSafeUrl(image.linkUrl);
    if (safe) window.location.href = safe;
    else window.$message?.warning?.('链接不安全，已拦截');
  }
}

/**
 * 20261101-chenweihua-默认轮播图。
 * 大厅未绑定后台轮播（config.bannerCarousel 为空）时使用本地三张 Banner 图。
 * 走 Vite 静态资源导入而非 public 目录：开发态新加的 public 图片需要重启 dev server，
 * 而 import 的资源由构建器统一处理并带哈希，开发/生产都能直接生效。
 */
const DEFAULT_BANNER_IMAGES: CarouselImage[] = [
  { id: 'hall-banner-1', imageUrl: hallBanner1 },
  { id: 'hall-banner-2', imageUrl: hallBanner2 },
  { id: 'hall-banner-3', imageUrl: hallBanner3 }
];

/** 默认轮播的切换间隔（毫秒） */
const DEFAULT_BANNER_INTERVAL = 3000;

/** 按编辑器保存的轮播 ID 加载轮播管理详情及图片。 */
async function loadConfiguredCarousel(carouselId?: string) {
  clearBannerTimer();
  bannerImages.value = [];
  activeBannerIndex.value = 0;
  bannerLoading.value = Boolean(carouselId);
  // 未绑定后台轮播时回退到默认三张图并自动轮播
  if (!carouselId) {
    bannerImages.value = DEFAULT_BANNER_IMAGES;
    startBannerTimer(true, DEFAULT_BANNER_INTERVAL);
    return;
  }
  try {
    const detail = await fetchCarouselById(carouselId);
    bannerImages.value = (detail.images || [])
      .filter(image => image.status === undefined || Number(image.status) === 1)
      .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0));
    startBannerTimer(detail.autoPlay !== false, Number(detail.displayTime || 3000));
  } catch (e) {
    console.error('加载大厅配置轮播图失败', e);
  } finally {
    bannerLoading.value = false;
  }
}

watch(
  () => props.config?.bannerCarousel,
  carouselId => loadConfiguredCarousel(carouselId),
  { immediate: true }
);

onBeforeUnmount(clearBannerTimer);

/**
 * 只有首页显示欢迎栏、政府头部和主导航。
 * personal 与 mine 是可嵌入/可独立访问的纯内容页面，不重复渲染大厅头部。
 */
const showHallHeader = computed(() => (props.instanceId ? true : activeSection.value === 'home'));

/**
 * 主题色：配置了就用配置的，否则继承全局主题色
 */
const themeColorStyle = computed(() => {
  if (props.config?.themeColor) {
    return { '--hall-primary': props.config.themeColor };
  }
  return {};
});

/**
 * 内容区分组：按 label 分组，用配置的 tab 名称替换默认的 section 标题
 * 每组包含：title（tab名称）、app（选中的应用）、moreUrl（更多链接）、style（样式）
 */
interface ContentGroup {
  title: string;
  app?: string;
  moreUrl?: string;
  style?: string;
  kind: 'app' | 'info';
  column?: string;
}

const defaultContentGroups: ContentGroup[] = [
  { title: $t('wecom.hallGroupFreq'), kind: 'app', moreUrl: '', style: $t('wecom.optValStyleSquare') },
  { title: $t('wecom.hallGroupTheme'), kind: 'app', moreUrl: '', style: $t('wecom.optValStyleSquare') },
  { title: $t('wecom.hallGroupInfo'), kind: 'info', moreUrl: '', column: '' },
  { title: $t('wecom.hallGroupPolicy'), kind: 'info', moreUrl: '', column: '' },
  { title: $t('wecom.hallGroupConvenience'), kind: 'app', moreUrl: '', style: $t('wecom.optValStyleSquare') }
];

/**
 * 逐区块合并配置与默认值：缺少某一行或某一字段时仅该项使用默认值，
 * 不会因为配置了部分内容而让大厅其他默认区域变空。
 */
const contentGroups = computed<ContentGroup[]>(() =>
  defaultContentGroups.map((fallback, index) => {
    const row = props.config?.contentRows?.[index];
    if (!row) return fallback;
    return {
      title: row.title || fallback.title,
      app: row.app || fallback.app,
      moreUrl: row.moreUrl || fallback.moreUrl,
      style: row.style || fallback.style,
      kind: row.kind || fallback.kind,
      column: row.column || fallback.column
    };
  })
);

/**
 * 横幅区域是否显示通知公告卡片
 * 当配置了 bannerNoticeColumn 时显示
 */
const showBannerNotice = computed(() => Boolean(props.config?.bannerNoticeColumn));

/**
 * 横幅区域是否显示应用入口
 * 当配置了 bannerApp 时显示
 */
const showBannerApp = computed(() => Boolean(props.config?.bannerApp));

// 我的办事菜单（SVG 图标 + 彩色背景风格）
const menuMyApply = ref([
  { key: 'myApply', name: $t('wecom.hallMyApply'), icon: 'file-text', bgColor: '#E8F3FF', color: '#165DFF', badge: 3 },
  { key: 'myAppt', name: $t('wecom.hallMyAppt'), icon: 'calendar', bgColor: '#FFF7E8', color: '#FF7D00' },
  { key: 'myFav', name: $t('wecom.hallMyFav'), icon: 'star', bgColor: '#FFE8E8', color: '#F53F3F' },
  { key: 'myReview', name: $t('wecom.hallMyReview'), icon: 'message', bgColor: '#E8FFFB', color: '#0FC6C2' }
]);

// 我的证照菜单
const menuMyCert = ref([
  { key: 'eCert', name: $t('wecom.hallMyECert'), icon: 'shield', bgColor: '#F3E8FF', color: '#722ED1' },
  { key: 'certMail', name: $t('wecom.hallMyCertMail'), icon: 'package', bgColor: '#FFE8F3', color: '#EB2F96' }
]);

// 账户管理菜单
const menuMyAccount = ref([
  { key: 'profile', name: $t('wecom.basicInfo'), icon: 'user', bgColor: '#E8F3FF', color: '#165DFF' },
  { key: 'security', name: $t('wecom.securitySettings'), icon: 'shield', bgColor: '#E8FFFB', color: '#0FC6C2' },
  { key: 'address', name: $t('wecom.hallMyAddress'), icon: 'globe', bgColor: '#E8FFF3', color: '#00B42A' },
  { key: 'notification', name: $t('wecom.hallMyNotification'), icon: 'phone', bgColor: '#FFFBE8', color: '#FFAA00' }
]);
const currentItem = ref({
  id: 1,
  name: $t('wecom.hallCurItemName'),
  dept: $t('wecom.hallCurItemDept'),
  time: $t('wecom.hallCurItemTime'),
  count: '12,856'
});

// 高频办事入口（用 SVG 图标 + 柔和彩色背景，现代化卡片风）
const entryList = ref([
  {
    icon: 'shield',
    name: $t('wecom.hallEntrySocSec'),
    desc: $t('wecom.hallEntrySocSecDesc'),
    bgColor: '#E8F3FF',
    color: '#165DFF'
  },
  {
    icon: 'briefcase',
    name: $t('wecom.hallEntryHousing'),
    desc: $t('wecom.hallEntryHousingDesc'),
    bgColor: '#E8FFFB',
    color: '#0FC6C2'
  },
  {
    icon: 'file-text',
    name: $t('wecom.hallEntryMarket'),
    desc: $t('wecom.hallEntryMarketDesc'),
    bgColor: '#FFF7E8',
    color: '#FF7D00'
  },
  {
    icon: 'user',
    name: $t('wecom.hallEntryPublicSec'),
    desc: $t('wecom.hallEntryPublicSecDesc'),
    bgColor: '#F3E8FF',
    color: '#722ED1'
  },
  {
    icon: 'heart',
    name: $t('wecom.hallEntryHealth'),
    desc: $t('wecom.hallEntryHealthDesc'),
    bgColor: '#FFE8E8',
    color: '#F53F3F'
  },
  {
    icon: 'book-open',
    name: $t('wecom.hallEntryEducation'),
    desc: $t('wecom.hallEntryEducationDesc'),
    bgColor: '#FFFBE8',
    color: '#FFAA00'
  },
  {
    icon: 'truck',
    name: $t('wecom.hallEntryTransport'),
    desc: $t('wecom.hallEntryTransportDesc'),
    bgColor: '#E8FFF3',
    color: '#00B42A'
  },
  {
    icon: 'credit-card',
    name: $t('wecom.hallEntryTax'),
    desc: $t('wecom.hallEntryTaxDesc'),
    bgColor: '#FFE8F3',
    color: '#EB2F96'
  }
]);

// 20261101-chenweihua-已移除 quickList：Banner 右侧快捷入口现在由配置驱动
// （showBannerNotice / showBannerApp），这份写死的数据模板从未被引用，
// 长期触发 no-unused-vars 告警，顺手清掉死代码。

// 主题专区（用 SVG 图标 + 彩色背景风格，与 entry-icon 统一）
const themeList = ref([
  {
    icon: 'heart',
    name: $t('wecom.hallThemeBirth'),
    desc: $t('wecom.hallThemeBirthDesc'),
    count: 6,
    bgColor: '#FFE8E8',
    color: '#F53F3F'
  },
  {
    icon: 'star',
    name: $t('wecom.hallThemeMarriage'),
    desc: $t('wecom.hallThemeMarriageDesc'),
    count: 5,
    bgColor: '#FFE8F3',
    color: '#EB2F96'
  },
  {
    icon: 'building',
    name: $t('wecom.hallThemeRealEstate'),
    desc: $t('wecom.hallThemeRealEstateDesc'),
    count: 12,
    bgColor: '#E8F3FF',
    color: '#165DFF'
  },
  {
    icon: 'briefcase',
    name: $t('wecom.hallThemeBizStartup'),
    desc: $t('wecom.hallThemeBizStartupDesc'),
    count: 8,
    bgColor: '#FFF7E8',
    color: '#FF7D00'
  },
  {
    icon: 'user',
    name: $t('wecom.hallThemeRetire'),
    desc: $t('wecom.hallThemeRetireDesc'),
    count: 7,
    bgColor: '#E8FFFB',
    color: '#0FC6C2'
  },
  {
    icon: 'file-text',
    name: $t('wecom.hallThemeAfterDeath'),
    desc: $t('wecom.hallThemeAfterDeathDesc'),
    count: 9,
    bgColor: '#F3E8FF',
    color: '#722ED1'
  }
]);

// 便民服务矩阵（用 SVG 图标 + 彩色背景风格，与 entry-icon 统一）
const serviceList = ref([
  {
    icon: 'calendar',
    name: $t('wecom.hallSvcAppt'),
    desc: $t('wecom.hallSvcApptDesc'),
    bgColor: '#E8F3FF',
    color: '#165DFF'
  },
  {
    icon: 'package',
    name: $t('wecom.hallSvcCertExpress'),
    desc: $t('wecom.hallSvcCertExpressDesc'),
    bgColor: '#FFF7E8',
    color: '#FF7D00'
  },
  {
    icon: 'globe',
    name: $t('wecom.hallSvcMap'),
    desc: $t('wecom.hallSvcMapDesc'),
    bgColor: '#E8FFF3',
    color: '#00B42A'
  },
  {
    icon: 'star',
    name: $t('wecom.hallSvcRating'),
    desc: $t('wecom.hallSvcRatingDesc'),
    bgColor: '#FFE8E8',
    color: '#F53F3F'
  },
  {
    icon: 'phone',
    name: $t('wecom.hallSvcComplaint'),
    desc: $t('wecom.hallSvcComplaintDesc'),
    bgColor: '#E8FFFB',
    color: '#0FC6C2'
  },
  {
    icon: 'file-text',
    name: $t('wecom.hallSvcFormDownload'),
    desc: $t('wecom.hallSvcFormDownloadDesc'),
    bgColor: '#FFE8F3',
    color: '#EB2F96'
  },
  {
    icon: 'search',
    name: $t('wecom.hallSvcProgress'),
    desc: $t('wecom.hallSvcProgressDesc'),
    bgColor: '#F3E8FF',
    color: '#722ED1'
  },
  {
    icon: 'message',
    name: $t('wecom.hallSvcConsult'),
    desc: $t('wecom.hallSvcConsultDesc'),
    bgColor: '#FFFBE8',
    color: '#FFAA00'
  }
]);

// 热门排行
const hotRankList = ref([
  { id: 1, name: $t('wecom.hallHot1'), dept: $t('wecom.hallHotDept1') },
  { id: 2, name: $t('wecom.hallHot2'), dept: $t('wecom.hallHotDept2') },
  { id: 3, name: $t('wecom.hallHot3'), dept: $t('wecom.hallHotDept3') },
  { id: 4, name: $t('wecom.hallHot4'), dept: $t('wecom.hallHotDept4') },
  { id: 5, name: $t('wecom.hallHot5'), dept: $t('wecom.hallHotDept5') },
  { id: 6, name: $t('wecom.hallHot6'), dept: $t('wecom.hallHotDept6') },
  { id: 7, name: $t('wecom.hallHot7'), dept: $t('wecom.hallHotDept7') },
  { id: 8, name: $t('wecom.hallHot8'), dept: $t('wecom.hallHotDept8') }
]);

// 事项分类（用 SVG 图标 + 彩色背景风格，与 entry-icon 统一）
const categoryList = ref([
  { name: $t('wecom.hallCatSocSec'), icon: 'shield', count: 128, bgColor: '#E8F3FF', color: '#165DFF' },
  { name: $t('wecom.hallCatHousing'), icon: 'building', count: 86, bgColor: '#E8FFFB', color: '#0FC6C2' },
  { name: $t('wecom.hallCatMarket'), icon: 'file-text', count: 215, bgColor: '#FFF7E8', color: '#FF7D00' },
  { name: $t('wecom.hallCatPublicSec'), icon: 'user', count: 94, bgColor: '#F3E8FF', color: '#722ED1' },
  { name: $t('wecom.hallCatHealth'), icon: 'heart', count: 72, bgColor: '#FFE8E8', color: '#F53F3F' },
  { name: $t('wecom.hallCatEducation'), icon: 'book-open', count: 58, bgColor: '#FFFBE8', color: '#FFAA00' },
  { name: $t('wecom.hallCatTransport'), icon: 'truck', count: 67, bgColor: '#E8FFF3', color: '#00B42A' },
  { name: $t('wecom.hallCatTax'), icon: 'credit-card', count: 112, bgColor: '#FFE8F3', color: '#EB2F96' },
  { name: $t('wecom.hallCatCivil'), icon: 'star', count: 45, bgColor: '#E8F3FF', color: '#165DFF' }
]);

// 事项列表
const itemList = ref([
  {
    id: 1,
    name: $t('wecom.hallCurItemName'),
    dept: $t('wecom.hallCurItemDept'),
    time: $t('wecom.hallCurItemTime'),
    count: '12,856'
  },
  {
    id: 2,
    name: $t('wecom.hallItem2'),
    dept: $t('wecom.hallCurItemDept'),
    time: $t('wecom.hallItemTime2'),
    count: '8,923'
  },
  {
    id: 3,
    name: $t('wecom.hallItem3'),
    dept: $t('wecom.hallCurItemDept'),
    time: $t('wecom.hallItemTime3'),
    count: '25,641'
  },
  {
    id: 4,
    name: $t('wecom.hallItem4'),
    dept: $t('wecom.hallCurItemDept'),
    time: $t('wecom.hallItemTime4'),
    count: '18,752'
  },
  {
    id: 5,
    name: $t('wecom.hallItem5'),
    dept: $t('wecom.hallCurItemDept'),
    time: $t('wecom.hallItemTime5'),
    count: '6,328'
  },
  {
    id: 6,
    name: $t('wecom.hallItem6'),
    dept: $t('wecom.hallCurItemDept'),
    time: $t('wecom.hallItemTime6'),
    count: '2,145'
  }
]);

// ==================== 大厅区域路由 ====================

/**
 * 将大厅区域状态同步到 URL。
 * 实例页使用 /wecom/hall/:id/home|personal|mine；默认大厅使用 /wecom/hall/home|personal|mine。
 */
function navigateSection(section: HallSection) {
  // 20261101-chenweihua：设计器组件（inlineNavigation）只切页不跳路由，
  // 对齐顶部导航 switchPage 的行为 —— 头部留在上方，内容在 .hall-content 内切换。
  if (props.inlineNavigation) {
    switchPage(section);
    return;
  }
  const path = props.instanceId ? `/wecom/hall/${props.instanceId}/${section}` : `/wecom/hall/${section}`;
  // 20261101-大厅可能在应用框架里打开（菜单【tab标签页/当前窗口】带 _nav=1）。
  // 页内跳转必须透传该标记：大厅是独立访问页（meta.standalone），无 _nav 时 BaseLayout 会切回全屏，
  // 顶部菜单与多页签标签栏整块消失；直接访问（无 _nav）时保持原行为。
  const navFlag = route.query._nav; // eslint-disable-line no-underscore-dangle -- URL 查询参数名，不可改名
  if (navFlag) {
    router.push({ path, query: { _nav: String(navFlag) } });
    return;
  }
  router.push(path);
}

function goToHall() {
  navigateSection('personal');
}

function goToCenter() {
  navigateSection('mine');
}

/** 路由变化时更新当前展示区域，支持直接输入 URL 和浏览器前进/后退 */
watch(
  () => route.params.section,
  section => {
    embeddedSection.value = null;
    embeddedComponent.value = null;
    currentPage.value = sectionToPage(normalizeSection(section));
  },
  { immediate: true }
);

interface HallNavItem {
  key: string;
  name: string;
  section?: HallSection | null;
  action: () => void;
}

/**
 * 20261031-chenweihua-大厅顶部菜单的页内切换。
 * 之前菜单直接 router.push('/wecom/hall/xxx')，URL 里的 section 一变，
 * activeSection 就不再是 home，showHallHeader 随之变 false，
 * 顶部欢迎栏、政府头部和主导航整块消失，视觉上等于打开了一个独立路由页。
 * 这里只切 currentPage，URL 保持 /wecom/hall，菜单和头部始终留在上方，
 * 具体内容显示在下方 .hall-content 内。
 */
function switchPage(section: HallSection) {
  // 清掉可能由 URL 深链或旧逻辑留下的区域状态，保证头部重新可见
  embeddedSection.value = null;
  embeddedComponent.value = null;
  currentPage.value = sectionToPage(section);
  // 切换后内容区回到顶部，避免沿用上一个页面的滚动位置
  const content = document.querySelector('.hall-content');
  content?.scrollTo({ top: 0, behavior: 'smooth' });
}

/** 没有绑定菜单或菜单加载失败时继续使用大厅原始默认导航 */
const defaultNavList: HallNavItem[] = [
  { key: 'home', name: $t('wecom.navHome'), action: () => switchPage('home') },
  // 20261031-chenweihua-每项 key 必须唯一：原先 7 个栏目共用 key 'hall'，
  // 头部导航恢复常驻后，选中其中一个会连带把其它同 key 的栏目一起点亮。
  { key: 'personal', name: $t('wecom.navPersonalItems'), action: () => switchPage('personal') },
  { key: 'legal', name: $t('wecom.navLegal'), action: () => switchPage('personal') },
  { key: 'dept', name: $t('wecom.navDept'), action: () => switchPage('personal') },
  { key: 'theme', name: $t('wecom.navTheme'), action: () => switchPage('personal') },
  { key: 'consult', name: $t('wecom.navConsult'), action: () => switchPage('personal') },
  { key: 'supervision', name: $t('wecom.navSupervision'), action: () => switchPage('personal') },
  { key: 'gov-disclosure', name: $t('wecom.navGovDisclosure'), action: () => switchPage('personal') },
  { key: 'my-affairs', name: $t('wecom.navMyAffairs'), action: () => switchPage('mine') },
  { key: 'contact-us', name: $t('wecom.navContactUs'), action: () => switchPage('personal') }
];

const configuredNavList = ref<HallNavItem[]>([]);
const navList = computed(() => (configuredNavList.value.length ? configuredNavList.value : defaultNavList));

/**
 * 当前选中的菜单 key。进入实例根地址时，配置菜单加载完成后默认选中第一项；
 * 后续点击菜单只更新选中 key，不依赖名称或 URL 猜测选中状态。
 */
const activeNavKey = ref('');

/**
 * 从菜单 URL 识别大厅内容类型。点击这类菜单时保留头部导航，
 * 只在 .hall-content 中切换内容；URL 中即使写了其他实例 ID，也归一到当前实例。
 */
function resolveHallSection(url: string): HallSection | null {
  const match = url.match(/^\/wecom\/hall(?:\/\d+)?\/(home|home-content|personal|mine)(?:[/?#]|$)/);
  if (match) return normalizeSection(match[1]);
  // 20261031-chenweihua-菜单直接绑定大厅根地址（/wecom/hall 或 /wecom/hall/:id）时按首页处理。
  // 不识别的话会落到下面的站内路径分支，把整个大厅路由组件又渲染进内容区，等同整页打开了独立路由。
  if (/^\/wecom\/hall(?:\/\d+)?(?:[/?#]|$)/.test(url)) return 'home';
  return null;
}

/**
 * 20261031-chenweihua-把菜单地址归一成站内路径。
 * 菜单管理里配置的地址经常是带域名的绝对地址（如 http://oa.xxx.gov.cn/personal），
 * 旧实现只把以 / 开头的地址当站内菜单，绝对地址一律整页跳走，用户看到的就是「单独路由打开了」。
 * 这里同源绝对地址直接取路径；换域名但路径是大厅栏目（/wecom/hall...）的也按站内处理；
 * 真正的外部站点原样返回，继续走外链逻辑。
 */
function resolveSitePath(rawUrl: string): string {
  const url = rawUrl.trim();
  if (!url || url.startsWith('/') || !/^https?:\/\//i.test(url)) return url;
  try {
    const parsed = new URL(url);
    const isSameOrigin = parsed.origin === window.location.origin;
    if (isSameOrigin || parsed.pathname.startsWith('/wecom/hall')) {
      return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    }
  } catch {
    // 地址不合法时按原值走外链分支
  }
  return url;
}

/** 将菜单管理节点的 URL、打开方式转换为大厅导航动作 */
function createMenuAction(item: MenuItem) {
  return () => {
    const url = resolveSitePath(item.href || item.urlCorresponding || '');
    if (!url) return;

    // 20261031-chenweihua-大厅栏目菜单一律在页内切换，保留顶部导航，内容显示在下方内容区。
    // 原实现要求 props.instanceId 才走内联，默认大厅（/wecom/hall）会落进下面的站内路径分支，
    // 把 /wecom/hall/xxx 整个路由组件塞进 .hall-content，视觉上就是「单独路由打开了」。
    const section = resolveHallSection(url);
    if (section) {
      switchPage(section);
      return;
    }

    // 站内相对路径（如 /affair-progress、/customer-portal 等）：只要是从办事平台访问的菜单，
    // 一律在 .hall-content 内联渲染，保留大厅头部导航，忽略 openWay=newPage 等配置，不再新开窗口。
    if (url.startsWith('/')) {
      embeddedSection.value = null;
      currentPage.value = 'custom';
      loadEmbeddedComponent(url);
      const content = document.querySelector('.hall-content');
      content?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // 外部链接：按 openWay 决定新窗口或当前窗口跳转
    // 兼容：新版 openWay 优先，仅当 openWay 为空时才降级读旧版 urlOpen/target，避免残留字段冲突
    const openWay = String(item.openWay ?? item.open_way ?? '').trim();
    const urlOpen = String(item.urlOpen ?? item.url_open ?? item.openMode ?? '').trim();
    const isNewWindow =
      openWay === 'newPage' ||
      (openWay === '' &&
        (urlOpen === '_blank' || urlOpen === '3' || urlOpen === 'newPage' || item.target === '_blank'));
    // 20261112-chenweihua：菜单 href 由后台配置，javascript:/data: 载荷点击即执行，外链跳转前统一过协议白名单
    if (isNewWindow) {
      if (!safeOpenUrl(url)) window.$message?.warning?.('链接不安全，已拦截');
      return;
    }
    if (/^https?:\/\//i.test(url)) {
      const safe = resolveSafeUrl(url);
      if (safe) window.location.href = safe;
      else window.$message?.warning?.('链接不安全，已拦截');
      return;
    }
    // 兜底：同样内联渲染
    embeddedSection.value = null;
    currentPage.value = 'custom';
    loadEmbeddedComponent(url);
    const content = document.querySelector('.hall-content');
    content?.scrollTo({ top: 0, behavior: 'smooth' });
  };
}

/**
 * 按 /wecom/edit 保存的 menuBinding 加载 /menu-admin/home 中对应的菜单树。
 * 顶部导航只展示一级可见节点；未绑定、返回为空或请求失败时保留默认导航。
 */
async function loadConfiguredMenu(menuTypeId?: string) {
  configuredNavList.value = [];
  activeNavKey.value = '';
  if (!menuTypeId) {
    activeNavKey.value = defaultNavList[0].key;
    return;
  }
  try {
    const res = await fetchGetMenuByMenuType(menuTypeId, { isShow: 1 });
    const payload = (res as any)?.data ?? res;
    const realPayload = payload?.menuList ? payload : (payload?.data ?? payload);
    const nodes: MenuItem[] = Array.isArray(realPayload?.menuList) ? realPayload.menuList : [];
    configuredNavList.value = nodes
      .filter(item => item.isShow === undefined || item.isShow === 1 || item.isShow === '1')
      .map((item, index) => {
        const url = item.href || item.urlCorresponding || '';
        return {
          key: String(item.id || item.name || index),
          name: item.name || item.subNameOne || $t('wecom.menuFallback', { id: index + 1 }),
          section: resolveHallSection(url),
          action: createMenuAction(item)
        };
      });

    // 直接进入 /wecom/hall/:id 时没有点击事件，默认激活并展示配置菜单的第一项。
    const firstItem = configuredNavList.value[0];
    if (firstItem) {
      activeNavKey.value = firstItem.key;
      if (!route.params.section && firstItem.section) {
        embeddedSection.value = firstItem.section;
        currentPage.value = sectionToPage(firstItem.section);
      }
    }
  } catch (e) {
    console.error('加载大厅绑定菜单失败', e);
    configuredNavList.value = [];
    activeNavKey.value = defaultNavList[0].key;
  }
}

watch(
  () => props.config?.menuBinding,
  menuTypeId => loadConfiguredMenu(menuTypeId),
  { immediate: true }
);

function handleNav(item: HallNavItem) {
  activeNavKey.value = item.key;
  item.action();
}

// ==================== 主导航单行横向翻页 ====================
const navContentRef = ref<HTMLElement | null>(null);
const navListRef = ref<HTMLElement | null>(null);
const navHasOverflow = ref(false);
const canNavScrollLeft = ref(false);
const canNavScrollRight = ref(false);
let navResizeObserver: ResizeObserver | null = null;
let observedNavEl: HTMLElement | null = null;

/** 菜单项可压缩到的最窄宽度，必须与 .nav-item 的 min-width 一致 */
const NAV_ITEM_MIN_WIDTH = 120;

/** 头部可能被隐藏后重建，尺寸监听要跟着换到新节点上 */
function ensureNavObserver(el: HTMLElement) {
  if (observedNavEl === el && navResizeObserver) return;
  navResizeObserver?.disconnect();
  navResizeObserver = null;
  observedNavEl = el;
  if (typeof ResizeObserver !== 'undefined') {
    navResizeObserver = new ResizeObserver(updateNavArrows);
    navResizeObserver.observe(el);
  }
}

/**
 * 菜单整体放得下时连箭头都不渲染：用「菜单数 × 最小宽度」对比导航行的可用宽度。
 * 不能用 scrollWidth 判断——箭头本身占 72px，会反过来把菜单挤出可视区造成自证溢出；
 * 浏览器对小数宽度的取整也会产生 1~2px 的假溢出，故留 2px 容差。
 */
function updateNavArrows() {
  const list = navListRef.value;
  const wrap = navContentRef.value;
  if (!list || !wrap) return;
  ensureNavObserver(list);
  const style = getComputedStyle(wrap);
  const available =
    wrap.clientWidth - Number.parseFloat(style.paddingLeft || '0') - Number.parseFloat(style.paddingRight || '0');
  navHasOverflow.value = list.children.length * NAV_ITEM_MIN_WIDTH > available + 2;
  const maxScroll = list.scrollWidth - list.clientWidth;
  canNavScrollLeft.value = navHasOverflow.value && list.scrollLeft > 1;
  canNavScrollRight.value = navHasOverflow.value && list.scrollLeft < maxScroll - 1;
}

/** 一次翻约一屏；direction 为 1 向后、-1 向前 */
function scrollNav(direction: 1 | -1) {
  const el = navListRef.value;
  if (!el) return;
  el.scrollBy({ left: direction * Math.max(el.clientWidth * 0.8, 140), behavior: 'smooth' });
}

onMounted(() => nextTick(updateNavArrows));

// 配置菜单异步加载、头部显隐切换都会改变可滚动范围，等 DOM 更新后重算
watch([navList, showHallHeader], () => nextTick(updateNavArrows));

onBeforeUnmount(() => {
  navResizeObserver?.disconnect();
  navResizeObserver = null;
  observedNavEl = null;
});

/** 打开外部链接（供模板中“更多”按钮调用） */
function openLink(url?: string) {
  if (url) safeOpenUrl(url, '_blank');
}

/** 文件下载地址统一经过后端代理，兼容包含空格和括号的文件名 */
function resolveFileUrl(path?: string) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  // 统一附件目录已有静态资源映射，直接使用 fileHref；img 无需请求受鉴权保护的 API。
  const normalized = path.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function goToDetail(item: { id: number; name: string; dept: string; time: string; count: string }) {
  currentItem.value = item;
  currentPage.value = 'detail';
}

function scrollToTop() {
  // 在 .hall-content 内部滚动（不滚外层 header/tabs/侧边导航）
  const content = document.querySelector('.hall-content');
  if (content) {
    content.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function onKefu() {
  // 政务办事大厅：智能客服 → 后续可接入 IM
  window.$message?.info?.($t('wecom.smartServiceMsg'));
}

function onPhone() {
  // 政务办事大厅：服务热线
  window.$message?.info?.($t('wecom.hotlineMsg'));
}
</script>

<template>
  <!-- 政务办事大厅（完整版：顶部通栏 + 政府头部 + 主导航 + 内容区） -->
  <!-- 当传入 config prop 时，所有内容由 /wecom/edit 的配置驱动 -->
  <div class="hall-shell" :style="themeColorStyle">
    <!--
      顶部公共区域只在大厅首页显示。
      /wecom/hall/personal、/wecom/hall/mine 及实例对应子路由是独立内容页，
      按业务要求不携带欢迎栏、政府头部和主导航。
    -->
    <template v-if="showHallHeader">
      <!-- 顶部通栏（白色） -->
      <div class="top-bar">
        <div class="top-bar-content container">
          <span>{{ welcomeText }}</span>
          <div class="top-bar-right">
            <!--
              20261101-chenweihua-Vue 3 的 key 必须写在 template 上（内部有多段 span），
              项目里的 vue/no-v-for-template-key 是 Vue 2 遗留规则，与 Vue 3 写法互斥，按惯例禁用本行。
            -->
            <!-- eslint-disable-next-line vue/no-v-for-template-key -->
            <template v-for="(link, i) in topBarLinks" :key="i">
              <span
                v-if="link.url && link.url !== '#'"
                style="cursor: pointer"
                role="button"
                tabindex="0"
                @click="openLink(link.url)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ link.name }}
              </span>
              <span v-else>{{ link.name }}</span>
              <span v-if="i < topBarLinks.length - 1" class="divider">|</span>
            </template>
          </div>
        </div>
      </div>

      <!-- 政府头部：政府 logo + 搜索 + 用户区 -->
      <div class="gov-header">
        <div class="header-main container">
          <div class="logo-wrap">
            <!-- Logo：配置了 logoUrl 显示图片，否则显示默认 emoji -->
            <div v-if="!logoSrc" class="logo-icon">🏛️</div>
            <img v-else :src="resolveFileUrl(logoSrc)" class="logo-icon logo-img" alt="logo" />
            <div class="logo-text">
              <h1>{{ systemName }}</h1>
              <p>{{ systemSubtitle }}</p>
            </div>
          </div>
          <div class="header-search-wrap">
            <!--
 暂时不要了，以后可以放在搜索下拉中
          <div class="search-tabs">
            <span class="active">事项</span>
            <span>政策</span>
            <span>公告</span>
          </div>
          -->
            <div class="search-box">
              <input v-model="searchKeyword" type="text" :placeholder="$t('wecom.hallSearchPlaceholder')" />
              <button class="search-btn">{{ $t('common.search') }}</button>
            </div>
            <!--
 20260812-陈伟华-隐藏热门搜索标签栏（业务方要求不要显示）
          <div class="hot-search">
            <span>热门：</span>
            <span class="tag">社保</span>
            <span class="tag">医保</span>
            <span class="tag">公积金</span>
            <span class="tag">营业执照</span>
          </div>
          --></div>
          <div
            class="header-user"
            role="button"
            tabindex="0"
            @click="goToCenter"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="user-avatar">👤</div>
            <div class="user-text">
              <div class="user-name">{{ $t('wecom.hallUser') }}</div>
              <div class="user-level">{{ $t('wecom.hallRegularUser') }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 主导航：菜单始终单行，放不下时才出现左右箭头翻页 -->
      <header class="main-nav">
        <div ref="navContentRef" class="nav-content container">
          <button
            v-if="navHasOverflow"
            class="nav-arrow"
            :class="{ 'is-hidden': !canNavScrollLeft }"
            type="button"
            title="上一组菜单"
            aria-label="上一组菜单"
            @click="scrollNav(-1)"
          >
            <WecomIcon name="chevron-left" :size="18" />
          </button>
          <div ref="navListRef" class="nav-list" @scroll.passive="updateNavArrows">
            <div
              v-for="item in navList"
              :key="item.key"
              class="nav-item"
              :class="{ active: item.key === activeNavKey }"
              role="button"
              tabindex="0"
              @click="handleNav(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              {{ item.name }}
            </div>
          </div>
          <button
            v-if="navHasOverflow"
            class="nav-arrow"
            :class="{ 'is-hidden': !canNavScrollRight }"
            type="button"
            title="下一组菜单"
            aria-label="下一组菜单"
            @click="scrollNav(1)"
          >
            <WecomIcon name="chevron-right" :size="18" />
          </button>
        </div>
      </header>
    </template>

    <!-- 主内容区：可独立滚动；子页面只保留这里的对应页面内容 -->
    <div class="hall-content">
      <!-- ===================== 首页 ===================== -->
      <div v-if="currentPage === 'home'" class="page-home">
        <!-- 已绑定轮播时等待真实轮播加载完成再渲染，避免默认 Banner 短暂闪现。 -->
        <section v-if="isBannerReady" class="banner-section">
          <div class="banner-wrap container">
            <div class="banner-main">
              <div
                class="banner-bg"
                :class="{ 'has-configured-image': Boolean(currentBannerImage) }"
                :style="
                  currentBannerImage
                    ? { backgroundImage: `url('${resolveFileUrl(currentBannerImage.imageUrl)}')` }
                    : undefined
                "
                role="button"
                tabindex="0"
                @click="openBannerImage(currentBannerImage)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              ></div>
              <div v-if="!currentBannerImage" class="banner-content">
                <h2>{{ $t('wecom.hallBannerTitle') }}</h2>
                <p>{{ $t('wecom.hallBannerDesc') }}</p>
                <button class="banner-btn" @click="goToHall">{{ $t('wecom.doNow') }}</button>
              </div>
              <div v-if="bannerImages.length > 1" class="banner-dots">
                <span
                  v-for="(image, index) in bannerImages"
                  :key="String(image.id || index)"
                  :class="{ active: index === activeBannerIndex }"
                  role="button"
                  tabindex="0"
                  @click.stop="selectBanner(index)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                ></span>
              </div>
              <!--
                20261101-chenweihua-在 Banner 右侧叠放一份「资讯信息」卡片，
                内容与下方双栏区块中的同名卡片保持一致。
              -->
              <div class="notice-card banner-side-notice">
                <div class="section-header">
                  <h3 class="section-title">{{ contentGroups[2]?.title || $t('wecom.hallGroupInfo') }}</h3>
                  <span class="section-more">{{ $t('wecom.more') }}</span>
                </div>
                <ul class="notice-list">
                  <li>
                    <span class="tag new">{{ $t('wecom.hallTagNew') }}</span>
                    <span class="notice-title">{{ $t('wecom.hallNotice1') }}</span>
                    <span class="notice-date">08-10</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice2') }}</span>
                    <span class="notice-date">08-05</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice3') }}</span>
                    <span class="notice-date">08-01</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice4') }}</span>
                    <span class="notice-date">07-28</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice5') }}</span>
                    <span class="notice-date">07-20</span>
                  </li>
                </ul>
              </div>
            </div>

            <!--
                横幅右侧默认显示通知公告；配置栏目后替换默认栏目名称。
                同时配置应用时，在同一卡片中增加应用入口，避免两项配置互相覆盖。
              -->
            <div v-if="showBannerNotice || showBannerApp" class="notice-card banner-notice-card">
              <div
                v-if="showBannerApp"
                class="banner-app-entry"
                role="button"
                tabindex="0"
                @click="goToHall"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <WecomIcon name="appstore" :size="22" color="var(--hall-primary)" />
                <div>
                  <div class="banner-app-title">{{ props.config?.bannerApp }}</div>
                  <div class="banner-app-desc">{{ $t('wecom.enterAppService') }}</div>
                </div>
              </div>
              <div v-if="showBannerNotice" class="section-header">
                <h3 class="section-title">{{ props.config?.bannerNoticeColumn || $t('wecom.tabNotice') }}</h3>
                <span class="section-more">{{ $t('wecom.more') }}</span>
              </div>
              <ul v-if="showBannerNotice" class="notice-list">
                <li>
                  <span class="tag new">{{ $t('wecom.hallTagNew') }}</span>
                  <span class="notice-title">{{ $t('wecom.hallNotice1') }}</span>
                  <span class="notice-date">08-10</span>
                </li>
                <li>
                  <span class="notice-title">{{ $t('wecom.hallNotice2') }}</span>
                  <span class="notice-date">08-05</span>
                </li>
                <li>
                  <span class="notice-title">{{ $t('wecom.hallNotice3') }}</span>
                  <span class="notice-date">08-01</span>
                </li>
                <li>
                  <span class="notice-title">{{ $t('wecom.hallNotice4') }}</span>
                  <span class="notice-date">07-28</span>
                </li>
                <li>
                  <span class="notice-title">{{ $t('wecom.hallNotice5') }}</span>
                  <span class="notice-date">07-20</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <!-- 数据统计看板（动态数据开关打开时显示） -->
        <section v-if="showStats" class="stats-section">
          <div class="container">
            <div class="stats-wrap">
              <div class="stat-card">
                <div class="stat-num">12,856</div>
                <div class="stat-label">{{ $t('wecom.hallStatItemsTotal') }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-num">98.6%</div>
                <div class="stat-label">{{ $t('wecom.hallStatOnlineRate') }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-num">3.265M</div>
                <div class="stat-label">{{ $t('wecom.hallStatTotalHandled') }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-num">99.8%</div>
                <div class="stat-label">{{ $t('wecom.hallStatSatisfaction') }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-num">0.5 days</div>
                <div class="stat-label">{{ $t('wecom.hallStatAvgTime') }}</div>
              </div>
            </div>
          </div>
        </section>

        <!-- 高频办事入口 -->
        <section class="section entry-section">
          <div class="container">
            <div class="section-header">
              <h3 class="section-title">{{ contentGroups[0]?.title || $t('wecom.hallGroupFreq') }}</h3>
              <span
                v-if="contentGroups[0]?.moreUrl"
                class="section-more"
                role="button"
                tabindex="0"
                @click="openLink(contentGroups[0].moreUrl)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ $t('wecom.allItems') }}
              </span>
              <span
                v-else
                class="section-more"
                role="button"
                tabindex="0"
                @click="goToHall"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ $t('wecom.allItems') }}
              </span>
            </div>
            <div class="entry-grid" :class="contentGroups[0]?.style">
              <div
                v-for="(item, index) in entryList"
                :key="index"
                class="entry-card"
                role="button"
                tabindex="0"
                @click="goToHall"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="entry-icon" :style="{ background: item.bgColor, color: item.color }">
                  <WecomIcon :name="item.icon" :size="24" :color="item.color" />
                </div>
                <div class="entry-name">{{ item.name }}</div>
                <div class="entry-desc">{{ item.desc }}</div>
              </div>
            </div>
          </div>
        </section>

        <!-- 主题办事专区 -->
        <section class="section theme-section">
          <div class="container">
            <div class="section-header">
              <h3 class="section-title">{{ contentGroups[1]?.title || $t('wecom.hallGroupTheme') }}</h3>
              <span
                v-if="contentGroups[1]?.moreUrl"
                class="section-more"
                role="button"
                tabindex="0"
                @click="openLink(contentGroups[1].moreUrl)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ $t('wecom.moreTopics') }}
              </span>
              <span v-else class="section-more">{{ $t('wecom.moreTopics') }}</span>
            </div>
            <div class="theme-grid" :class="contentGroups[1]?.style">
              <div v-for="(theme, index) in themeList" :key="index" class="theme-card">
                <div class="theme-icon" :style="{ background: theme.bgColor, color: theme.color }">
                  <WecomIcon :name="theme.icon" :size="28" :color="theme.color" />
                </div>
                <div class="theme-info">
                  <h4>{{ theme.name }}</h4>
                  <p>{{ theme.desc }}</p>
                  <div class="theme-count">{{ $t('wecom.hallItemCount', { n: theme.count }) }}</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- 双栏内容区 -->
        <section class="section content-section">
          <div class="content-wrap container">
            <!-- 左侧：热门办事排行 -->
            <div class="content-left">
              <div class="section-header">
                <h3 class="section-title">{{ $t('wecom.hotRank') }}</h3>
                <div class="tab-switch">
                  <span class="active">{{ $t('wecom.hotPersonal') }}</span>
                  <span>{{ $t('wecom.hotLegal') }}</span>
                </div>
              </div>
              <div class="rank-list">
                <div
                  v-for="(item, index) in hotRankList"
                  :key="index"
                  class="rank-item"
                  role="button"
                  tabindex="0"
                  @click="goToDetail(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <span class="rank-num" :class="{ top: index < 3 }">{{ index + 1 }}</span>
                  <span class="rank-name">{{ item.name }}</span>
                  <span class="rank-dept">{{ item.dept }}</span>
                  <span class="rank-handle">{{ $t('wecom.hallOnlineHandleShort') }}</span>
                </div>
              </div>
            </div>

            <!-- 右侧：公告 + 政策 -->
            <div class="content-right">
              <div class="notice-card">
                <div class="section-header">
                  <h3 class="section-title">{{ contentGroups[2]?.title || $t('wecom.hallGroupInfo') }}</h3>
                  <span
                    v-if="contentGroups[2]?.moreUrl"
                    class="section-more"
                    role="button"
                    tabindex="0"
                    @click="openLink(contentGroups[2].moreUrl)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ $t('wecom.more') }}
                  </span>
                  <span v-else class="section-more">{{ $t('wecom.more') }}</span>
                </div>
                <ul class="notice-list">
                  <li>
                    <span class="tag new">{{ $t('wecom.hallTagNew') }}</span>
                    <span class="notice-title">{{ $t('wecom.hallNotice1') }}</span>
                    <span class="notice-date">08-10</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice2') }}</span>
                    <span class="notice-date">08-05</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice3') }}</span>
                    <span class="notice-date">08-01</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice4') }}</span>
                    <span class="notice-date">07-28</span>
                  </li>
                  <li>
                    <span class="notice-title">{{ $t('wecom.hallNotice5') }}</span>
                    <span class="notice-date">07-20</span>
                  </li>
                </ul>
              </div>

              <div class="notice-card">
                <div class="section-header">
                  <h3 class="section-title">{{ contentGroups[3]?.title || $t('wecom.hallGroupPolicy') }}</h3>
                  <span
                    v-if="contentGroups[3]?.moreUrl"
                    class="section-more"
                    role="button"
                    tabindex="0"
                    @click="openLink(contentGroups[3].moreUrl)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ $t('wecom.more') }}
                  </span>
                  <span v-else class="section-more">{{ $t('wecom.more') }}</span>
                </div>
                <ul class="policy-list">
                  <li>
                    <span class="policy-tag">{{ $t('wecom.hallPolicyBiz') }}</span>
                    <span class="policy-title">{{ $t('wecom.hallPolicyTitle1') }}</span>
                  </li>
                  <li>
                    <span class="policy-tag">{{ $t('wecom.hallPolicyPeople') }}</span>
                    <span class="policy-title">{{ $t('wecom.hallPolicyTitle2') }}</span>
                  </li>
                  <li>
                    <span class="policy-tag">{{ $t('wecom.hallPolicyTalent') }}</span>
                    <span class="policy-title">{{ $t('wecom.hallPolicyTitle3') }}</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        <!-- 便民服务矩阵 -->
        <section class="section service-section">
          <div class="container">
            <div class="section-header">
              <h3 class="section-title">{{ contentGroups[4]?.title || $t('wecom.hallGroupConvenience') }}</h3>
              <span
                v-if="contentGroups[4]?.moreUrl"
                class="section-more"
                role="button"
                tabindex="0"
                @click="openLink(contentGroups[4].moreUrl)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ $t('wecom.moreServices') }}
              </span>
              <span v-else class="section-more">{{ $t('wecom.moreServices') }}</span>
            </div>
            <div class="service-grid" :class="contentGroups[4]?.style">
              <div v-for="(item, index) in serviceList" :key="index" class="service-card">
                <div class="service-icon" :style="{ background: item.bgColor, color: item.color }">
                  <WecomIcon :name="item.icon" :size="26" :color="item.color" />
                </div>
                <h4>{{ item.name }}</h4>
                <p>{{ item.desc }}</p>
              </div>
            </div>
          </div>
        </section>
      </div>

      <!-- ===================== 办事大厅列表页 ===================== -->
      <div v-else-if="currentPage === 'hall'" class="page-hall">
        <div class="container">
          <div class="hall-layout">
            <!-- 左侧分类 -->
            <aside class="hall-sidebar">
              <div class="side-card">
                <div class="side-title">{{ $t('wecom.hallItemCategories') }}</div>
                <div class="cate-tree">
                  <div
                    v-for="(cate, index) in categoryList"
                    :key="index"
                    class="cate-item"
                    :class="{ active: activeCate === index }"
                    role="button"
                    tabindex="0"
                    @click="activeCate = index"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <span class="cate-icon" :style="{ background: cate.bgColor, color: cate.color }">
                      <WecomIcon :name="cate.icon" :size="16" :color="cate.color" />
                    </span>
                    <span class="cate-name">{{ cate.name }}</span>
                    <span class="cate-count">{{ cate.count }}</span>
                  </div>
                </div>
              </div>

              <div class="side-card">
                <div class="side-title">{{ $t('wecom.hotRecommend') }}</div>
                <div class="side-hot-list">
                  <div
                    v-for="(item, i) in hotRankList.slice(0, 5)"
                    :key="i"
                    class="side-hot-item"
                    role="button"
                    tabindex="0"
                    @click="goToDetail(item)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <span class="hot-num" :class="{ top: i < 3 }">{{ i + 1 }}</span>
                    <span class="hot-name">{{ item.name }}</span>
                  </div>
                </div>
              </div>
            </aside>

            <!-- 右侧主内容 -->
            <div class="hall-main">
              <!-- 筛选面板 -->
              <div class="filter-panel">
                <div class="filter-row">
                  <span class="filter-label">{{ $t('wecom.filterDepth') }}：</span>
                  <div class="filter-tags">
                    <span class="filter-tag active">{{ $t('common.all') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallItemTagOnline') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallFilterOnlinePre') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallFilterInstant') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallFilterWindow') }}</span>
                  </div>
                </div>
                <div class="filter-row">
                  <span class="filter-label">{{ $t('wecom.serviceTarget') }}：</span>
                  <div class="filter-tags">
                    <span class="filter-tag active">{{ $t('common.all') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallTargetNatural') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallTargetLegalEntity') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallTargetSocialOrg') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallTargetInstitution') }}</span>
                  </div>
                </div>
                <div class="filter-row">
                  <span class="filter-label">{{ $t('wecom.filterLevel') }}：</span>
                  <div class="filter-tags">
                    <span class="filter-tag active">{{ $t('common.all') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallLevelCity') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallLevelDistrict') }}</span>
                    <span class="filter-tag">{{ $t('wecom.hallLevelStreet') }}</span>
                  </div>
                </div>
              </div>

              <!-- 排序栏 -->
              <div class="sort-bar">
                <div class="sort-left">
                  {{ $t('wecom.foundItems', { n: 286 }) }}
                </div>
                <div class="sort-right">
                  <span class="sort-item active">{{ $t('wecom.sortComprehensive') }}</span>
                  <span class="sort-item">{{ $t('wecom.sortVolume') }}</span>
                  <span class="sort-item">{{ $t('wecom.sortRating') }}</span>
                  <span class="sort-item">{{ $t('wecom.sortTimeLimit') }}</span>
                </div>
              </div>

              <!-- 事项列表 -->
              <div class="item-list">
                <div
                  v-for="item in itemList"
                  :key="item.id"
                  class="list-item"
                  role="button"
                  tabindex="0"
                  @click="goToDetail(item)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <!--
                    20261101-chenweihua-原卡片里有一个裸写的 > 文本，独占第一行（截图里框出的“箭头”）。
                    用户要求它与标题同一行，这里移进 item-top，跟随标题一起横向排布。
                  -->
                  <div class="item-top">
                    >
                    <!-- 20260812-用户需求：顶行水平对齐 —— 标题 + 两个 span tag + 按钮组放在同一行 -->
                    <h4 class="item-title">{{ item.name }}</h4>
                    <span class="item-tag online">{{ $t('wecom.hallItemTagOnline') }}</span>
                    <span class="item-tag star">{{ $t('wecom.hallStarRating') }}</span>
                    <div class="item-actions">
                      <button class="btn-primary" @click.stop>{{ $t('wecom.onlineHandle') }}</button>
                      <button class="btn-outline" @click.stop>{{ $t('wecom.guide') }}</button>
                    </div>
                  </div>
                  <!-- 次行：承办/时限/办理量 —— 保留在下一行，不影响对齐要求 -->
                  <div class="item-info-row">
                    <span>{{ $t('wecom.hallHostDept', { dept: item.dept }) }}</span>
                    <span>{{ $t('wecom.hallPromiseTime', { time: item.time }) }}</span>
                    <span>{{ $t('wecom.hallHandleVolume', { n: item.count }) }}</span>
                  </div>
                </div>
              </div>

              <!-- 分页 -->
              <div class="pagination">
                <button class="page-btn disabled">{{ $t('wecom.prevPage') }}</button>
                <button class="page-num active">1</button>
                <button class="page-num">2</button>
                <button class="page-num">3</button>
                <button class="page-num">4</button>
                <button class="page-num">5</button>
                <span class="page-ellipsis">...</span>
                <button class="page-num">30</button>
                <button class="page-btn">{{ $t('wecom.nextPage') }}</button>
                <span class="page-jump">
                  {{ $t('wecom.jumpTo') }}
                  <input type="text" value="1" />
                  {{ $t('wecom.pageUnit') }}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===================== 事项详情页 ===================== -->
      <div v-else-if="currentPage === 'detail'" class="page-detail">
        <div class="container">
          <!-- 详情头部 -->
          <div class="detail-header">
            <div class="detail-header-main">
              <h2 class="detail-title">{{ currentItem.name }}</h2>
              <div class="detail-tags">
                <span class="detail-tag">{{ $t('wecom.hallTagAdminLicense') }}</span>
                <span class="detail-tag">{{ $t('wecom.hallItemTagOnline') }}</span>
                <span class="detail-tag">{{ $t('wecom.hallTagOneTrip') }}</span>
                <span class="detail-tag">{{ $t('wecom.hallTagInstantItem') }}</span>
              </div>
              <div class="detail-meta">
                <div class="meta-item">
                  <span class="meta-label">{{ $t('wecom.metaDept') }}</span>
                  <span class="meta-value">{{ currentItem.dept }}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">{{ $t('wecom.metaServiceObject') }}</span>
                  <span class="meta-value">{{ $t('wecom.hallMetaNaturalLegal') }}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">{{ $t('wecom.metaItemType') }}</span>
                  <span class="meta-value">{{ $t('wecom.hallMetaPromiseItem') }}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">{{ $t('wecom.metaPromiseTime') }}</span>
                  <span class="meta-value highlight">{{ currentItem.time }}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">{{ $t('wecom.metaHandleForm') }}</span>
                  <span class="meta-value">{{ $t('wecom.hallMetaOnlineWindow') }}</span>
                </div>
                <div class="meta-item">
                  <span class="meta-label">{{ $t('wecom.metaOnSiteCount') }}</span>
                  <span class="meta-value">{{ $t('wecom.hallOnSiteCount', { n: 0 }) }}</span>
                </div>
              </div>
            </div>
            <div class="detail-header-side">
              <div class="score-box">
                <div class="score-num">4.9</div>
                <div class="score-star">⭐⭐⭐⭐⭐</div>
                <div class="score-label">{{ $t('wecom.overallRating') }}</div>
              </div>
              <div class="side-actions">
                <button class="btn-block btn-primary">{{ $t('wecom.handleNow') }}</button>
                <button class="btn-block btn-outline">{{ $t('wecom.reserveHandle') }}</button>
              </div>
            </div>
          </div>

          <!-- Tab导航 -->
          <div class="detail-tabs">
            <div class="tab-item active">{{ $t('wecom.tabBasicInfo') }}</div>
            <div class="tab-item">{{ $t('wecom.tabProcess') }}</div>
            <div class="tab-item">{{ $t('wecom.tabMaterials') }}</div>
            <div class="tab-item">{{ $t('wecom.tabFee') }}</div>
            <div class="tab-item">{{ $t('wecom.tabBasis') }}</div>
            <div class="tab-item">{{ $t('wecom.tabLocation') }}</div>
            <div class="tab-item">{{ $t('wecom.tabFaq') }}</div>
          </div>

          <!-- 详情内容 -->
          <div class="detail-content">
            <!-- 办理流程 -->
            <div class="content-block">
              <h3 class="block-title">{{ $t('wecom.tabProcess') }}</h3>
              <div class="flow-steps">
                <div class="step-item">
                  <div class="step-num">1</div>
                  <div class="step-content">
                    <h4>{{ $t('wecom.hallStepApply') }}</h4>
                    <p>{{ $t('wecom.hallStepApplyDesc') }}</p>
                  </div>
                  <div class="step-line"></div>
                </div>
                <div class="step-item">
                  <div class="step-num">2</div>
                  <div class="step-content">
                    <h4>{{ $t('wecom.hallStepReview') }}</h4>
                    <p>{{ $t('wecom.hallStepReviewDesc') }}</p>
                  </div>
                  <div class="step-line"></div>
                </div>
                <div class="step-item">
                  <div class="step-num">3</div>
                  <div class="step-content">
                    <h4>{{ $t('wecom.hallStepDecision') }}</h4>
                    <p>{{ $t('wecom.hallStepDecisionDesc') }}</p>
                  </div>
                  <div class="step-line"></div>
                </div>
                <div class="step-item">
                  <div class="step-num">4</div>
                  <div class="step-content">
                    <h4>{{ $t('wecom.hallStepIssuance') }}</h4>
                    <p>{{ $t('wecom.hallStepIssuanceDesc') }}</p>
                  </div>
                </div>
              </div>
            </div>

            <!-- 申请材料 -->
            <div class="content-block">
              <h3 class="block-title">{{ $t('wecom.tabMaterials') }}</h3>
              <table class="material-table">
                <thead>
                  <tr>
                    <th width="60">{{ $t('wecom.colIndex') }}</th>
                    <th>{{ $t('wecom.colMaterialName') }}</th>
                    <th width="100">{{ $t('wecom.colMaterialType') }}</th>
                    <th width="80">{{ $t('wecom.colCount') }}</th>
                    <th width="100">{{ $t('wecom.colNecessity') }}</th>
                    <th width="120">{{ $t('wecom.colActions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>1</td>
                    <td>{{ $t('wecom.hallMatAppForm') }}</td>
                    <td>{{ $t('wecom.hallMatEForm') }}</td>
                    <td>{{ $t('wecom.hallMatOneCopy') }}</td>
                    <td>
                      <span class="tag-required">{{ $t('wecom.hallMatRequired') }}</span>
                    </td>
                    <td>
                      <a href="javascript:;" class="table-link">{{ $t('wecom.hallMatFillOnline') }}</a>
                    </td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>{{ $t('wecom.hallMatIdProof') }}</td>
                    <td>{{ $t('wecom.hallMatECert') }}</td>
                    <td>{{ $t('wecom.hallMatOneCopy') }}</td>
                    <td>
                      <span class="tag-required">{{ $t('wecom.hallMatRequired') }}</span>
                    </td>
                    <td>
                      <a href="javascript:;" class="table-link">{{ $t('wecom.hallMatCertCall') }}</a>
                    </td>
                  </tr>
                  <tr>
                    <td>3</td>
                    <td>{{ $t('wecom.hallMatProofDoc') }}</td>
                    <td>{{ $t('wecom.hallMatScan') }}</td>
                    <td>{{ $t('wecom.hallMatOneCopy') }}</td>
                    <td>
                      <span class="tag-optional">{{ $t('wecom.hallMatTolerance') }}</span>
                    </td>
                    <td>
                      <a href="javascript:;" class="table-link">{{ $t('wecom.viewSample') }}</a>
                    </td>
                  </tr>
                  <tr>
                    <td>4</td>
                    <td>{{ $t('wecom.hallMatAuthLetter') }}</td>
                    <td>{{ $t('wecom.hallMatScan') }}</td>
                    <td>{{ $t('wecom.hallMatOneCopy') }}</td>
                    <td>
                      <span class="tag-condition">{{ $t('wecom.hallMatConditional') }}</span>
                    </td>
                    <td>
                      <a href="javascript:;" class="table-link">{{ $t('wecom.hallMatTemplateDownload') }}</a>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- 办理条件 -->
            <div class="content-block">
              <h3 class="block-title">{{ $t('wecom.tabConditions') }}</h3>
              <ul class="condition-list">
                <li>{{ $t('wecom.hallCond1') }}</li>
                <li>{{ $t('wecom.hallCond2') }}</li>
                <li>{{ $t('wecom.hallCond3') }}</li>
                <li>{{ $t('wecom.hallCond4') }}</li>
              </ul>
            </div>

            <!-- 底部操作栏 -->
            <div class="detail-footer-bar">
              <div class="footer-bar-left">
                <button class="btn-icon">
                  <WecomIcon name="star" :size="16" color="currentColor" />
                  {{ $t('wecom.hallFav') }}
                </button>
                <button class="btn-icon">
                  <WecomIcon name="send" :size="16" color="currentColor" />
                  {{ $t('wecom.hallShare') }}
                </button>
                <button class="btn-icon">
                  <WecomIcon name="message" :size="16" color="currentColor" />
                  {{ $t('wecom.hallConsult') }}
                </button>
              </div>
              <div class="footer-bar-right">
                <button class="btn-outline-lg">{{ $t('wecom.viewGuidePdf') }}</button>
                <button class="btn-primary-lg">{{ $t('wecom.hallApplyNow') }}</button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ===================== 个人中心页 ===================== -->
      <div v-else-if="currentPage === 'center'" class="page-center">
        <div class="container">
          <div class="center-layout">
            <!-- 左侧菜单 -->
            <aside class="center-sidebar">
              <div class="user-card">
                <!-- 「切换账号」图标按钮（转接头标），放在 user-card 右上角，不影响头像居中 -->
                <button
                  class="user-switch-btn"
                  :title="$t('wecom.switchAccount')"
                  :aria-label="$t('wecom.switchAccount')"
                >
                  <WecomIcon name="refresh-cw" :size="16" color="#6b7280" />
                </button>
                <div class="user-avatar-lg">
                  <WecomIcon name="user" :size="32" color="#165DFF" />
                </div>
                <div class="user-info-lg">
                  <div class="user-name-lg">{{ $t('wecom.hallCitizenZhang') }}</div>
                  <div class="user-tag">{{ $t('wecom.hallVerified') }}</div>
                </div>
              </div>

              <div class="center-menu">
                <div class="menu-group">
                  <div class="menu-title">{{ $t('wecom.navMyAffairs') }}</div>
                  <div
                    v-for="(item, index) in menuMyApply"
                    :key="'a-' + index"
                    class="menu-item"
                    :class="{ active: activeMenu === item.key }"
                    role="button"
                    tabindex="0"
                    @click="activeMenu = item.key"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <span class="menu-icon" :style="{ background: item.bgColor, color: item.color }">
                      <WecomIcon :name="item.icon" :size="16" :color="item.color" />
                    </span>
                    <span>{{ item.name }}</span>
                    <span v-if="item.badge" class="menu-badge">{{ item.badge }}</span>
                  </div>
                </div>

                <div class="menu-group">
                  <div class="menu-title">{{ $t('wecom.hallMenuMyCertTitle') }}</div>
                  <div
                    v-for="(item, index) in menuMyCert"
                    :key="'c-' + index"
                    class="menu-item"
                    :class="{ active: activeMenu === item.key }"
                    role="button"
                    tabindex="0"
                    @click="activeMenu = item.key"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <span class="menu-icon" :style="{ background: item.bgColor, color: item.color }">
                      <WecomIcon :name="item.icon" :size="16" :color="item.color" />
                    </span>
                    <span>{{ item.name }}</span>
                  </div>
                </div>

                <div class="menu-group">
                  <div class="menu-title">{{ $t('wecom.accountManage') }}</div>
                  <div
                    v-for="(item, index) in menuMyAccount"
                    :key="'u-' + index"
                    class="menu-item"
                    :class="{ active: activeMenu === item.key }"
                    role="button"
                    tabindex="0"
                    @click="activeMenu = item.key"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    >
                    <span class="menu-icon" :style="{ background: item.bgColor, color: item.color }">
                      <WecomIcon :name="item.icon" :size="16" :color="item.color" />
                    </span>
                    <span>{{ item.name }}</span>
                  </div>
                </div>
              </div>
            </aside>

            <!-- 右侧主内容 -->
            <div class="center-main">
              <!-- 数据概览 -->
              <div class="center-overview">
                <div class="overview-card">
                  <div class="overview-num">12</div>
                  <div class="overview-label">{{ $t('wecom.allItems') }}</div>
                </div>
                <div class="overview-card processing">
                  <div class="overview-num">2</div>
                  <div class="overview-label">{{ $t('wecom.hallOverviewProcessing') }}</div>
                </div>
                <div class="overview-card done">
                  <div class="overview-num">9</div>
                  <div class="overview-label">{{ $t('wecom.hallOverviewDone') }}</div>
                </div>
                <div class="overview-card back">
                  <div class="overview-num">1</div>
                  <div class="overview-label">{{ $t('wecom.hallOverviewPending') }}</div>
                </div>
              </div>

              <!-- 办件列表 -->
              <div class="center-section">
                <div class="section-header">
                  <h3 class="section-title">{{ $t('wecom.hallMyItems') }}</h3>
                  <div class="status-tabs">
                    <span class="status-tab active">{{ $t('common.all') }}</span>
                    <span class="status-tab">{{ $t('wecom.hallStatusProcessing') }}</span>
                    <span class="status-tab">{{ $t('wecom.hallStatusDone') }}</span>
                    <span class="status-tab">{{ $t('wecom.hallStatusPending') }}</span>
                    <span class="status-tab">{{ $t('wecom.hallStatusReturned') }}</span>
                  </div>
                </div>

                <div class="my-item-list">
                  <div v-for="i in 4" :key="i" class="my-item">
                    <div class="my-item-head">
                      <!-- 20261101-chenweihua-状态徽标移到标题左侧 -->
                      <span class="my-item-status" :class="i % 2 === 0 ? 'success' : 'processing'">
                        {{ i % 2 === 0 ? $t('wecom.hallStatusDone') : $t('wecom.hallStatusProcessing') }}
                      </span>
                      <h4 class="my-item-title">{{ $t('wecom.hallMyItemTitle') }}</h4>
                      <!-- 20261101-chenweihua-按钮组不再单独占一行，挪到标题行的最右侧 -->
                      <div class="my-item-foot">
                        <button class="btn-text">{{ $t('wecom.viewDetail') }}</button>
                        <button v-if="i % 2 === 0" class="btn-text">{{ $t('wecom.serviceReview') }}</button>
                        <button v-else class="btn-text">{{ $t('wecom.hallTrackProgress') }}</button>
                      </div>
                    </div>
                    <div class="my-item-body">
                      <div class="body-row">
                        <span>{{ $t('wecom.hallAcceptNo', { n: `SL2026080${i}000${i}` }) }}</span>
                        <span>{{ $t('wecom.hallApplyTime', { n: `2026-08-0${i} 10:2${i}:00` }) }}</span>
                      </div>
                      <div class="body-row">
                        <span>{{ $t('wecom.hallHostDept', { dept: $t('wecom.hallCurItemDept') }) }}</span>
                        <span>{{ $t('wecom.hallHandleForm', { form: $t('wecom.hallItemTagOnline') }) }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <!-- 配置菜单内联路由：动态组件渲染，保留大厅头部导航（如 /affair-progress） -->
      <div v-else-if="currentPage === 'custom'" class="page-custom">
        <component :is="embeddedComponent" />
      </div>
    </div>

    <!-- 右下悬浮工具栏：项目风 SVG 图标按钮（替代政务风悬浮客服） -->
    <div class="hall-float">
      <div
        class="hall-float-btn"
        :title="$t('wecom.smartService')"
        role="button"
        tabindex="0"
        @click="onKefu"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <WecomIcon name="message" :size="20" color="rgb(var(--primary-color))" />
      </div>
      <div
        class="hall-float-btn"
        :title="$t('wecom.hotline')"
        role="button"
        tabindex="0"
        @click="onPhone"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <WecomIcon name="phone" :size="20" color="rgb(var(--primary-color))" />
      </div>
      <div
        class="hall-float-btn"
        :title="$t('wecom.backToTop')"
        role="button"
        tabindex="0"
        @click="scrollToTop"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <WecomIcon name="chevron-up" :size="20" color="rgb(var(--primary-color))" />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* ========== 全局变量与重置（作用域隔离，避免污染外层企业微信） ==========
   20260812-主题色联动：--hall-primary* 不再写死 #165DFF，而是从根主题色 --primary-color（rgb 三元组，如 "22,93,255"）派生。
   全局主题切换时 theme store 会把用户选择的品牌色写入 :root 的 --primary-color，这里通过 color-mix + 同变量覆盖自动继承，
   用户选中的所有元素（搜索按钮、主导航、排行号、section-title 边框、在线办理、排序选中、热门数量、分页按钮等）都引用 var(--hall-primary*)，
   因此无需逐一修改，颜色即可跟随根主题色一起变化。
*/
.hall-shell {
  --hall-primary: rgb(var(--primary-color, 22 93 255));
  --hall-primary-light: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 65%, var(--mix-base));
  --hall-primary-dark: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 80%, #000000);
  /* 20260812-用户需求：浅底色也跟随主题，并且"浅色效果不能消失"。
     注意：本项目 --primary-color 是空格分隔的 rgb 三元组（如 "22 93 255"，详见 loading.scss 的写法 rgb(var(--primary-color) / 75%)）。
     如果写成 rgba(var(--pc), 0.10)，会生成 rgba(22 93 255, 0.10) —— 旧语法逗号与新语法空格混用，浏览器判定语法错误导致整条声明被丢弃 → 背景"消失"。
     正确写法：使用 CSS Colors Level 4 新语法 rgb(r g b / alpha)，或用 color-mix(primary + white) 作不透明浅色底（更稳妥，永远不会消失）。
  */
  --hall-primary-soft: rgb(var(--primary-color, 22 93 255) / 10%);
  --hall-primary-soft-2: rgb(var(--primary-color, 22 93 255) / 5%);
  /* 浏览器不支持 level4 时的回退：color-mix 生成不透明浅色，保证有底色 */
  --hall-primary-soft-fb: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 10%, var(--mix-base));
  --hall-primary-soft-2-fb: color-mix(in srgb, rgb(var(--primary-color, 22 93 255)) 5%, var(--mix-base));
  --hall-success: #00b42a;
  --hall-warning: #ff7d00;
  --hall-danger: #f53f3f;
  --hall-text-1: #1d2129;
  --hall-text-2: #4e5969;
  --hall-text-3: #86909c;
  --hall-border: #e5e6eb;
  --hall-bg: #f7f8fa;
  --hall-white: #ffffff;
  /* 20260829-新增：彩色底（主色按钮/徽章/排行号）之上的前景色。
     原先这类"白字"直接复用 --hall-white，导致该变量身兼两职：
     既是卡片底色（暗色下需变深），又是彩色底上的文字（必须恒白）。
     暗色主题若把 --hall-white 调深，按钮文字会跟着变暗而不可读。
     拆成两个变量后，--hall-white 只管表面，--hall-on-accent 恒白。 */
  --hall-on-accent: #ffffff;
  --hall-shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.06);
  --hall-shadow-md: 0 4px 16px rgba(0, 0, 0, 0.08);
  --hall-shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.12);
  --hall-radius-sm: 4px;
  --hall-radius-md: 8px;
  --hall-radius-lg: 12px;
  --hall-transition:
    transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    background-color 0.3s cubic-bezier(0.4, 0, 0.2, 1), border-color 0.3s cubic-bezier(0.4, 0, 0.2, 1),
    color 0.3s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.3s cubic-bezier(0.4, 0, 0.2, 1);

  /* 关键修复：撑满 wecom-main 的剩余高度，让内部 hall-content 可滚动 */
  flex: 1;
  min-height: 0;
  width: 100%;
  /* 20261101-chenweihua：把「响应式断点」的参照物从浏览器窗口换成大厅自身宽度。
     原因：本大厅被整页复用进综合设计工具的画布（biz-affairsHall），画布节点宽度是固定的，
     而原先的 @media (max-width) 只看浏览器窗口 —— 窗口一小，固定宽度画布里的统计卡片、
     宫格、侧栏就跟着变窄/换行，画布内容会随「页面大小」漂移。
     改成 @container 后：画布内布局只由节点宽度决定，窗口怎么缩放都不变；
     真实 /wecom/hall/home 页面上大厅宽度≈窗口宽度，断点行为与原来一致，无回归。
     注意：container-type 会让 .hall-shell 产生 inline-size 尺寸隔离，
     其宽度必须由外部给定（这里 width:100%，画布由节点盒给定），不影响现有布局。 */
  container-type: inline-size;
  container-name: hall;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: var(--hall-text-1);
  line-height: 1.5;
  font-size: 14px;
}

/* ========== 暗色主题覆盖 ==========
   大厅自带一套 --hall-* 设计令牌，原先只有亮色取值，切到暗色后整页仍是白底白字。
   这里只重定义"令牌"，不改动任何具体规则 —— 上面 40+ 处 var(--hall-*) 自动跟随。
   实测：:global(html.dark) .hall-shell 会被编译器丢掉后半段（只剩 html.dark，变量泄漏到全局），
   必须写成 :global(html.dark .hall-shell) 才能保住完整选择器。该写法编译后不带 [data-v-xxx]，
   .hall-shell 全项目仅本组件使用，作用域安全。 */
:global(html.dark .hall-shell) {
  --hall-success: #30d158;
  --hall-warning: #ffd60a;
  --hall-danger: #ff453a;
  --hall-text-1: #f5f5f7;
  --hall-text-2: #b8b8be;
  --hall-text-3: #8e8e93;
  --hall-border: rgba(255, 255, 255, 0.12);
  --hall-bg: #1c1c1e;
  --hall-white: #2c2c2e;
  --hall-shadow-sm: 0 2px 8px rgba(0, 0, 0, 0.4);
  --hall-shadow-md: 0 4px 16px rgba(0, 0, 0, 0.48);
  --hall-shadow-lg: 0 8px 24px rgba(0, 0, 0, 0.56);
}

/* ========== 顶部简洁头部（项目风） ========== */
.hall-shell .hall-top {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 20px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--hall-border);
}
.hall-shell .hall-top-left {
  display: flex;
  align-items: center;
  gap: 12px;
}
.hall-shell .hall-logo {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: color-mix(in srgb, rgb(var(--primary-color)) 10%, var(--mix-base));
  display: flex;
  align-items: center;
  justify-content: center;
}
.hall-shell .hall-title-main {
  font-size: 16px;
  font-weight: 600;
  color: var(--hall-text-1);
  line-height: 1.3;
}
.hall-shell .hall-title-sub {
  font-size: 12px;
  color: var(--hall-text-3);
  line-height: 1.3;
  margin-top: 2px;
}
.hall-shell .hall-top-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hall-shell .hall-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
  color: rgb(var(--primary-color));
}
.hall-shell .hall-chip.muted {
  background: #f0f2f8;
  color: var(--hall-text-2);
}
.hall-shell .chip-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: rgb(var(--primary-color));
  box-shadow: 0 0 0 4px color-mix(in srgb, rgb(var(--primary-color)) 25%, transparent);
  animation: hall-pulse 2s infinite;
}
@keyframes hall-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 4px color-mix(in srgb, rgb(var(--primary-color)) 25%, transparent);
  }
  50% {
    box-shadow: 0 0 0 6px color-mix(in srgb, rgb(var(--primary-color)) 12%, transparent);
  }
}

/* ========== 主 Tab（项目卡片风格，替代政务红底 main-nav） ========== */
.hall-shell .hall-tabs {
  flex-shrink: 0;
  display: flex;
  gap: 8px;
  padding: 10px 20px;
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--hall-border);
}
.hall-shell .hall-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 500;
  color: var(--hall-text-2);
  cursor: pointer;
  transition: var(--hall-transition);
  background: transparent;
  user-select: none;
}
.hall-shell .hall-tab:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 6%, var(--mix-base));
  color: rgb(var(--primary-color));
}
.hall-shell .hall-tab.active {
  background: rgb(var(--primary-color));
  color: #fff;
  box-shadow: 0 4px 12px color-mix(in srgb, rgb(var(--primary-color)) 30%, transparent);
}

/* ========== 主内容区：唯一滚动容器 ========== */
.hall-shell .hall-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  /* 内容区不铺自己的灰底，透出页面根上的系统背景（默认 bg-layout，自定义渐变/图片时由 page-root 让位）；
     白卡片仍用 --hall-white，保持「系统背景 + 白卡片」的层次 */
  background: transparent;
}
.hall-shell .hall-content::-webkit-scrollbar {
  width: 6px;
}
.hall-shell .hall-content::-webkit-scrollbar-thumb {
  background: #d8dce6;
  border-radius: 3px;
}
.hall-shell .hall-content::-webkit-scrollbar-track {
  background: transparent;
}

.hall-shell .container {
  /* 主体内容限宽并水平居中：全宽的头部条保持不变，内容列两侧露出系统页面背景；
     box-sizing 必须带，否则 100% 宽叠加左右内边距会横向溢出 */
  width: 100%;
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 20px;
  box-sizing: border-box;
}

.hall-shell ul {
  list-style: none;
}
.hall-shell button {
  cursor: pointer;
  border: none;
  background: none;
  font-family: inherit;
}
.hall-shell a {
  text-decoration: none;
  color: inherit;
}

/* ========== 顶部通栏 ========== */
.hall-shell .top-bar {
  background: rgb(var(--container-bg-color));
  border-bottom: 1px solid var(--hall-border);
  font-size: 12px;
  color: var(--hall-text-3);
}

.hall-shell .top-bar-content {
  display: flex;
  justify-content: space-between;
  height: 32px;
  align-items: center;
}

.hall-shell .top-bar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.hall-shell .top-bar-right span {
  cursor: pointer;
  transition: var(--hall-transition);
}
.hall-shell .top-bar-right span:hover {
  color: var(--hall-primary);
}
.hall-shell .divider {
  color: var(--hall-border);
  cursor: default !important;
}

/* ========== 头部主体 ========== */
.hall-shell .gov-header {
  background: var(--hall-white);
  border-bottom: 1px solid var(--hall-border);
}

.hall-shell .header-main {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 90px;
  gap: 40px;
}

.hall-shell .logo-wrap {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  flex-shrink: 0;
}

.hall-shell .logo-icon {
  width: 48px;
  height: 48px;
  font-size: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--hall-primary);
}

.hall-shell .logo-icon.logo-img {
  /* 与右侧 logo-text 的实际高度保持一致，宽度按原图比例自适应。 */
  width: auto;
  height: 56.5px;
  max-width: none;
  flex: none;
  font-size: 0;
  object-fit: contain;
}

.hall-shell .logo-text h1 {
  font-size: 22px;
  font-weight: 600;
  color: var(--hall-primary-dark);
  margin-bottom: 4px;
  letter-spacing: 0.5px;
}

.hall-shell .logo-text p {
  font-size: 13px;
  color: var(--hall-text-3);
  letter-spacing: 1px;
}

/* 搜索框 */
.hall-shell .header-search-wrap {
  flex: 1;
  max-width: 560px;
}

.hall-shell .search-tabs {
  display: flex;
  gap: 16px;
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--hall-text-3);
}

.hall-shell .search-tabs span {
  cursor: pointer;
  padding-bottom: 2px;
  border-bottom: 2px solid transparent;
  transition: var(--hall-transition);
}

.hall-shell .search-tabs .active {
  color: var(--hall-primary);
  border-bottom-color: var(--hall-primary);
  font-weight: 500;
}

.hall-shell .search-box {
  display: flex;
  height: 42px;
  border: 2px solid var(--hall-primary);
  border-radius: var(--hall-radius-md);
  overflow: hidden;
}

.hall-shell .search-box input {
  flex: 1;
  border: none;
  outline: none;
  padding: 0 16px;
  font-size: 14px;
  background: var(--hall-white);
  color: var(--hall-text-1);
}

.hall-shell .search-box input::placeholder {
  color: var(--hall-text-3);
}

.hall-shell .search-btn {
  width: 100px;
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  font-size: 15px;
  font-weight: 500;
  transition: var(--hall-transition);
}

.hall-shell .search-btn:hover {
  background: var(--hall-primary-dark);
}

.hall-shell .hot-search {
  margin-top: 6px;
  font-size: 12px;
  color: var(--hall-text-3);
  display: flex;
  gap: 8px;
  align-items: center;
}

.hall-shell .hot-search .tag {
  cursor: pointer;
  transition: var(--hall-transition);
}
.hall-shell .hot-search .tag:hover {
  color: var(--hall-primary);
}

/* 用户区 */
.hall-shell .header-user {
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  padding: 8px 12px;
  border-radius: var(--hall-radius-md);
  flex-shrink: 0;
  transition: var(--hall-transition);
}

.hall-shell .header-user:hover {
  background: var(--hall-bg);
}

.hall-shell .user-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #e8f3ff;
  color: var(--hall-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}

.hall-shell .user-text .user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--hall-text-1);
}

.hall-shell .user-text .user-level {
  font-size: 12px;
  color: var(--hall-text-3);
}

/* ========== 主导航 ========== */
.hall-shell .main-nav {
  background: var(--hall-primary);
  box-shadow: 0 2px 8px rgba(22, 93, 255, 0.15);
}

.hall-shell .nav-content {
  display: flex;
  height: 50px;
  align-items: center;
  justify-content: flex-start;
}

/* 菜单视口：隐藏原生横向滚动条，改由两侧箭头翻页 */
.hall-shell .nav-list {
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  align-items: center;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: none;
  scroll-behavior: smooth;
}
.hall-shell .nav-list::-webkit-scrollbar {
  display: none;
}

/* 只有确实放不下菜单时才渲染箭头；翻到尽头用 visibility 隐藏并保留占位，避免菜单宽度跳动 */
.hall-shell .nav-arrow {
  flex: 0 0 36px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  color: var(--hall-on-accent);
  background: rgba(255, 255, 255, 0.12);
  cursor: pointer;
  transition: var(--hall-transition);
}
.hall-shell .nav-arrow:hover {
  background: rgba(255, 255, 255, 0.24);
}
.hall-shell .nav-arrow.is-hidden {
  visibility: hidden;
  pointer-events: none;
}

.hall-shell .nav-item {
  /* 宽屏下允许适度收窄让全部菜单一屏放下（此时不出现箭头）；菜单少时仍保持 140px 不拉伸 */
  flex: 0 1 140px;
  width: auto;
  min-width: 120px;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(255, 255, 255, 0.9);
  font-size: 15px;
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .nav-item:hover {
  background: rgba(255, 255, 255, 0.1);
  color: var(--hall-on-accent);
}

.hall-shell .nav-item.active {
  background: var(--hall-primary-dark);
  color: var(--hall-on-accent);
  font-weight: 500;
}

/* ========== 通用区块 ========== */
.hall-shell .section {
  padding: 12px 0;
}

.hall-shell .section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 2px solid var(--hall-border);
}

.hall-shell .section-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--hall-text-1);
  position: relative;
  padding-left: 12px;
}

.hall-shell .section-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 4px;
  width: 4px;
  height: 18px;
  background: var(--hall-primary);
  border-radius: 2px;
}

.hall-shell .section-more {
  font-size: 13px;
  color: var(--hall-text-3);
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .section-more:hover {
  color: var(--hall-primary);
}

.hall-shell .btn-primary {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  padding: 8px 18px;
  border-radius: var(--hall-radius-md);
  font-size: 14px;
  transition: var(--hall-transition);
}

.hall-shell .btn-primary:hover {
  background: var(--hall-primary-dark);
}

.hall-shell .btn-outline {
  border: 1px solid var(--hall-primary);
  color: rgb(var(--primary-color));
  padding: 8px 18px;
  border-radius: var(--hall-radius-md);
  font-size: 14px;
  transition: var(--hall-transition);
  background: var(--hall-white);
}

.hall-shell .btn-outline:hover {
  background: rgb(var(--primary-color) / 0.06);
}

/* 首页顶部留白统一由 .page-home 提供，避免与 Banner 内边距叠加；
   Banner 隐藏或滚动到上方时也不会再出现一大片空白 */
.hall-shell .page-home {
  padding: 20px 0 40px;
}

/* ========== 首页 Banner ========== */
.hall-shell .banner-section {
  padding: 0;
  /* 整行白底会让内容列两侧出现一条与页面背景不同的色带，改由页面根的系统背景承接 */
  background: transparent;
}

.hall-shell .banner-wrap {
  display: flex;
  gap: 20px;
}

.hall-shell .banner-main {
  flex: 1;
  height: 320px;
  border-radius: var(--hall-radius-lg);
  overflow: hidden;
  position: relative;
  box-shadow: var(--hall-shadow-md);
}

.hall-shell .banner-bg {
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, #0e42d2 0%, #165dff 50%, #4080ff 100%);
  position: relative;
}

.hall-shell .banner-bg.has-configured-image {
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
  cursor: pointer;
}

.hall-shell .banner-bg::before {
  content: '';
  position: absolute;
  right: -100px;
  top: -100px;
  width: 400px;
  height: 400px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.05);
}

.hall-shell .banner-bg.has-configured-image::before {
  display: none;
}

.hall-shell .banner-content {
  position: absolute;
  left: 60px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--hall-on-accent);
  z-index: 2;
}

.hall-shell .banner-content h2 {
  font-size: 32px;
  font-weight: 600;
  margin-bottom: 16px;
  letter-spacing: 1px;
}

.hall-shell .banner-content p {
  font-size: 15px;
  opacity: 0.9;
  line-height: 1.8;
  max-width: 520px;
  margin-bottom: 28px;
}

.hall-shell .banner-btn {
  background: var(--hall-white);
  color: var(--hall-primary);
  padding: 10px 28px;
  border-radius: 24px;
  font-size: 15px;
  font-weight: 500;
  transition: var(--hall-transition);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.hall-shell .banner-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.15);
}

.hall-shell .banner-dots {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 8px;
  z-index: 3;
  /* 20261101-chenweihua-轮播图为白色时圆点会与背景同色看不清，这里加半透明深色底 */
  padding: 4px 10px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.5);
}

.hall-shell .banner-dots span {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .banner-dots .active {
  width: 24px;
  border-radius: 4px;
  background: var(--hall-white);
}

/* 20261101-chenweihua-Banner 右侧叠放的资讯卡片：固定在右侧，列表超出时内部滚动 */
.hall-shell .banner-side-notice {
  position: absolute;
  top: 20px;
  right: 20px;
  bottom: 20px;
  z-index: 4;
  width: 340px;
  display: flex;
  flex-direction: column;
  padding: 14px 18px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
}

.hall-shell .banner-side-notice .notice-list {
  flex: 1;
  overflow-y: auto;
}

/* 窄屏下 Banner 变窄，右侧卡片会压住 Banner 文案，直接隐藏
   20261101-chenweihua：断点参照 `.hall-shell` 自身宽度（container query），
   不再是浏览器窗口 —— 画布内节点固定宽度时布局恒定 */
@container hall (max-width: 960px) {
  .hall-shell .banner-side-notice {
    display: none;
  }
}

/* 快速入口侧栏 */
.hall-shell .banner-quick {
  width: 280px;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: 10px;
  align-content: start;
}

.hall-shell .quick-item {
  background: var(--hall-white);
  border-radius: var(--hall-radius-md);
  padding: 12px 6px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  box-shadow: var(--hall-shadow-sm);
  transition: var(--hall-transition);
}

.hall-shell .quick-item:hover {
  transform: translateY(-3px);
  box-shadow: var(--hall-shadow-md);
}

.hall-shell .quick-icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    transform 0.25s ease,
    box-shadow 0.25s ease;
}

.hall-shell .quick-item:hover .quick-icon {
  transform: translateY(-2px) scale(1.05);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
}

.hall-shell .quick-item span {
  font-size: 12px;
  color: var(--hall-text-2);
}

/* 数据统计看板 */
.hall-shell .stats-section {
  margin-top: 20px;
}

/* Banner 未渲染时看板是首页第一个元素，去掉上外边距，顶部留白只保留 .page-home 的固定 20px */
.hall-shell .page-home > .stats-section:first-child {
  margin-top: 0;
}

.hall-shell .stats-wrap {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  box-shadow: var(--hall-shadow-md);
  padding: 24px 0;
  display: flex;
}

.hall-shell .stat-card {
  flex: 1;
  text-align: center;
  border-right: 1px solid var(--hall-border);
  transition: var(--hall-transition);
}

.hall-shell .stat-card:last-child {
  border-right: none;
}

.hall-shell .stat-card:hover {
  transform: translateY(-2px);
}

.hall-shell .stat-num {
  font-size: 28px;
  font-weight: 600;
  background: linear-gradient(135deg, var(--hall-primary) 0%, var(--hall-primary-light) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
  margin-bottom: 4px;
  letter-spacing: -0.5px;
}

.hall-shell .stat-label {
  font-size: 13px;
  color: var(--hall-text-3);
}

/* 高频办事入口 */
.hall-shell .entry-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 16px;
}

.hall-shell .entry-card {
  background: var(--hall-white);
  border-radius: var(--hall-radius-md);
  padding: 20px 12px;
  text-align: center;
  cursor: pointer;
  transition: var(--hall-transition);
  border: 1px solid transparent;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .entry-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--hall-shadow-md);
  border-color: var(--hall-primary-light);
}

.hall-shell .entry-icon {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  margin: 0 auto 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  transition:
    transform 0.25s ease,
    box-shadow 0.25s ease;
}

.hall-shell .entry-card:hover .entry-icon {
  transform: translateY(-2px) scale(1.05);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
}

.hall-shell .entry-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--hall-text-1);
  margin-bottom: 4px;
}

.hall-shell .entry-desc {
  font-size: 12px;
  color: var(--hall-text-3);
}

/* 主题办事专区 */
.hall-shell .theme-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.hall-shell .theme-card {
  background: var(--hall-white);
  border-radius: var(--hall-radius-md);
  padding: 20px;
  display: flex;
  gap: 16px;
  align-items: center;
  cursor: pointer;
  transition: var(--hall-transition);
  box-shadow: var(--hall-shadow-sm);
  /* 20260812-用户需求：主题卡片左侧蓝色边框不要，还原为无边框设计（保留阴影作视觉区分）*/
  border-left: none;
}

.hall-shell .theme-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--hall-shadow-md);
}

.hall-shell .theme-icon {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition:
    transform 0.25s ease,
    box-shadow 0.25s ease;
}

.hall-shell .theme-card:hover .theme-icon {
  transform: translateY(-2px) scale(1.05);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
}

.hall-shell .theme-info h4 {
  font-size: 16px;
  font-weight: 500;
  margin-bottom: 6px;
  color: var(--hall-text-1);
}

.hall-shell .theme-info p {
  font-size: 12px;
  color: var(--hall-text-3);
  margin-bottom: 8px;
  line-height: 1.5;
}

.hall-shell .theme-count {
  font-size: 12px;
  color: var(--hall-primary);
  font-weight: 500;
}

/* 双栏内容区 */
.hall-shell .content-wrap {
  display: flex;
  gap: 24px;
}

.hall-shell .content-left {
  flex: 2;
}

.hall-shell .content-right {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.hall-shell .tab-switch {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: var(--hall-text-3);
}

.hall-shell .tab-switch span {
  cursor: pointer;
  padding-bottom: 2px;
}

.hall-shell .tab-switch .active {
  color: var(--hall-primary);
  font-weight: 500;
}

.hall-shell .rank-list {
  background: var(--hall-white);
  border-radius: var(--hall-radius-md);
  box-shadow: var(--hall-shadow-sm);
  overflow: hidden;
}

.hall-shell .rank-item {
  display: flex;
  align-items: center;
  padding: 14px 16px;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
  transition: background 0.2s;
}

.hall-shell .rank-item:last-child {
  border-bottom: none;
}

.hall-shell .rank-item:hover {
  background: #f8f9fa;
}

.hall-shell .rank-num {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  background: var(--fill-3);
  color: var(--hall-text-3);
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 12px;
  font-weight: 500;
}

.hall-shell .rank-num.top {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
}

.hall-shell .rank-name {
  flex: 1;
  font-size: 14px;
}

.hall-shell .rank-dept {
  width: 140px;
  font-size: 12px;
  color: var(--hall-text-3);
}

.hall-shell .rank-handle {
  color: var(--hall-primary);
  font-size: 13px;
}

.hall-shell .notice-card {
  background: var(--hall-white);
  border-radius: var(--hall-radius-md);
  padding: 16px 20px;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .banner-app-entry {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  margin-bottom: 10px;
  border-radius: var(--hall-radius-md);
  background: var(--hall-primary-soft-fb);
  cursor: pointer;
}

.hall-shell .banner-app-title {
  font-weight: 600;
  color: var(--hall-text-1);
}

.hall-shell .banner-app-desc {
  margin-top: 2px;
  font-size: 12px;
  color: var(--hall-text-3);
}

.hall-shell .notice-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  font-size: 13px;
  cursor: pointer;
  color: var(--hall-text-2);
}

.hall-shell .notice-list li:hover {
  color: var(--hall-primary);
}

.hall-shell .tag.new {
  background: var(--hall-danger);
  color: var(--hall-on-accent);
  font-size: 11px;
  padding: 1px 4px;
  border-radius: 2px;
  flex-shrink: 0;
}

.hall-shell .notice-title {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hall-shell .notice-date {
  color: var(--hall-text-3);
  font-size: 12px;
  flex-shrink: 0;
}

.hall-shell .policy-list li {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  cursor: pointer;
  font-size: 13px;
  color: var(--hall-text-2);
}

.hall-shell .policy-list li:hover {
  color: var(--hall-primary);
}

.hall-shell .policy-tag {
  /* 20260812-用户需求：标签浅底跟随主题色；并且"浅色效果不能消失"。
     color-mix 先写一层保证回退（总存在浅底色），再用 rgb(.../10%) level4 透明写法叠加 */
  background: var(--hall-primary-soft-fb);
  background: var(--hall-primary-soft);
  color: var(--hall-primary);
  font-size: 11px;
  padding: 2px 6px;
  border-radius: 3px;
  flex-shrink: 0;
}

.hall-shell .policy-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 便民服务矩阵 */
.hall-shell .service-grid {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: 16px;
}

.hall-shell .service-card {
  background: var(--hall-white);
  text-align: center;
  padding: 20px 12px;
  border-radius: var(--hall-radius-md);
  cursor: pointer;
  transition: var(--hall-transition);
  box-shadow: var(--hall-shadow-sm);
  border: 1px solid transparent;
}

.hall-shell .service-card:hover {
  border-color: var(--hall-primary-light);
  transform: translateY(-3px);
  box-shadow: var(--hall-shadow-md);
}

.hall-shell .service-icon {
  font-size: 32px;
  margin-bottom: 10px;
}

.hall-shell .service-card h4 {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
  color: var(--hall-text-1);
}

.hall-shell .service-card p {
  font-size: 12px;
  color: var(--hall-text-3);
  line-height: 1.4;
}

/* ========== 办事大厅列表页 ========== */
.hall-shell .page-hall {
  /* 底色统一交给页面根的系统背景，避免自定义渐变/图片被这里的实色盖住 */
  background: transparent;
  /* 顶部留白让白卡片与蓝色主导航之间透出一段系统背景，取值与首页 Banner、详情页保持一致 */
  padding: 20px 0 40px;
}

/* 配置菜单内联路由（如 /affair-progress）：动态组件在 .hall-content 中渲染 */
.hall-shell .page-custom {
  min-height: 100%;
  padding: 20px 0 40px;
}

.hall-shell .breadcrumb {
  background: var(--hall-white);
  padding: 12px 16px;
  border-radius: var(--hall-radius-md);
  font-size: 13px;
  color: var(--hall-text-3);
  margin-bottom: 16px;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .breadcrumb span {
  cursor: pointer;
}

.hall-shell .breadcrumb .sep {
  margin: 0 8px;
  color: var(--hall-border);
  cursor: default;
}

.hall-shell .breadcrumb .current {
  color: var(--hall-primary);
  cursor: default;
}

.hall-shell .hall-layout {
  display: flex;
  gap: 20px;
}

.hall-shell .hall-sidebar {
  width: 220px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hall-shell .side-card {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 16px;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .side-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--hall-text-1);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--hall-border);
}

.hall-shell .cate-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--hall-radius-md);
  cursor: pointer;
  transition: var(--hall-transition);
  margin-bottom: 4px;
}

.hall-shell .cate-item:hover,
.hall-shell .cate-item.active {
  /* 20260812-用户需求：分类选中/悬停浅底跟随主题色；"浅色效果不能消失"。
     color-mix 回退 + level4 透明写法双层保证 */
  background: var(--hall-primary-soft-fb);
  background: var(--hall-primary-soft);
  color: var(--hall-primary);
}

.hall-shell .cate-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.25s ease;
}

.hall-shell .cate-item:hover .cate-icon,
.hall-shell .cate-item.active .cate-icon {
  transform: scale(1.08);
}

.hall-shell .cate-name {
  flex: 1;
  font-size: 14px;
}

.hall-shell .cate-count {
  font-size: 12px;
  color: var(--hall-text-3);
}

.hall-shell .side-hot-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hall-shell .side-hot-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border-radius: var(--hall-radius-md);
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .side-hot-item:hover {
  background: #f8f9fa;
}

.hall-shell .hot-num {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  background: var(--fill-3);
  color: var(--hall-text-3);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 500;
}

.hall-shell .hot-num.top {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
}

.hall-shell .hot-name {
  flex: 1;
  font-size: 13px;
  color: var(--hall-text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.hall-shell .hall-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hall-shell .filter-panel {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 20px;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .filter-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.hall-shell .filter-row:last-child {
  margin-bottom: 0;
}

.hall-shell .filter-label {
  font-size: 13px;
  color: var(--hall-text-3);
  width: 80px;
  flex-shrink: 0;
}

.hall-shell .filter-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hall-shell .filter-tag {
  padding: 6px 16px;
  border-radius: 20px;
  font-size: 13px;
  color: var(--hall-text-2);
  background: var(--hall-bg);
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .filter-tag.active {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
}

.hall-shell .sort-bar {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 16px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .sort-left {
  font-size: 14px;
  color: var(--hall-text-2);
}

.hall-shell .sort-left .num {
  color: var(--hall-primary);
  font-weight: 600;
}

.hall-shell .sort-right {
  display: flex;
  gap: 16px;
}

.hall-shell .sort-item {
  font-size: 13px;
  color: var(--hall-text-3);
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .sort-item.active {
  color: var(--hall-primary);
  font-weight: 500;
}

.hall-shell .item-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 20260812-用户需求：事项列表行布局调整 —— 标题 + 两个 tag（全程网办/⭐评分）+ 按钮组（在线办理/办事指南）全部水平对齐在同一行 */
.hall-shell .list-item {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  cursor: pointer;
  transition: var(--hall-transition);
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .list-item:hover {
  box-shadow: var(--hall-shadow-md);
  transform: translateY(-2px);
}

/* 顶行：标题 + 两个 tag + 按钮组，全部水平同线、基线对齐 */
.hall-shell .item-top {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 14px;
  flex-wrap: nowrap;
}

.hall-shell .item-main {
  /* 模板中已不再使用 item-main 容器；保留此占位仅兼容可能遗留的引用 */
  display: contents;
}

.hall-shell .item-title-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.hall-shell .item-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--hall-text-1);
  margin: 0;
}

.hall-shell .item-tag {
  padding: 4px 10px;
  border-radius: 4px;
  font-size: 12px;
  flex-shrink: 0;
}

.hall-shell .item-tag.online {
  background: #e8fff3;
  color: var(--hall-success);
}

.hall-shell .item-tag.star {
  background: #fff7e8;
  color: var(--hall-warning);
}

/* 按钮组：独占剩余空间的尾部，保证与两个 tag 保持同一水平基线 */
.hall-shell .item-actions {
  display: flex;
  gap: 10px;
  margin-left: auto;
  flex-shrink: 0;
}

.hall-shell .item-info-row {
  display: flex;
  gap: 24px;
  font-size: 13px;
  color: var(--hall-text-3);
}

.hall-shell .item-info-row span {
  display: flex;
  align-items: center;
  gap: 6px;
}

.hall-shell .pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  padding: 20px 0;
}

.hall-shell .page-btn,
.hall-shell .page-num {
  padding: 8px 16px;
  border: 1px solid var(--hall-border);
  border-radius: var(--hall-radius-md);
  font-size: 13px;
  color: var(--hall-text-2);
  background: var(--hall-white);
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .page-btn:hover,
.hall-shell .page-num:hover {
  border-color: var(--hall-primary);
  color: var(--hall-primary);
}

.hall-shell .page-num.active {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  border-color: var(--hall-primary);
}

.hall-shell .page-btn.disabled {
  color: var(--hall-text-3);
  cursor: not-allowed;
}

.hall-shell .page-ellipsis {
  font-size: 14px;
  color: var(--hall-text-3);
  padding: 0 4px;
}

.hall-shell .page-jump {
  margin-left: 16px;
  font-size: 13px;
  color: var(--hall-text-3);
  display: flex;
  align-items: center;
  gap: 8px;
}

.hall-shell .page-jump input {
  width: 50px;
  border: 1px solid var(--hall-border);
  border-radius: var(--hall-radius-sm);
  padding: 4px 8px;
  text-align: center;
  font-size: 13px;
}

/* ========== 事项详情页 ========== */
.hall-shell .page-detail {
  padding: 20px 0 40px;
}

.hall-shell .detail-header {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 24px;
  display: flex;
  justify-content: space-between;
  gap: 24px;
  box-shadow: var(--hall-shadow-sm);
  margin-bottom: 20px;
}

.hall-shell .detail-header-main {
  flex: 1;
}

.hall-shell .detail-title {
  font-size: 24px;
  font-weight: 600;
  color: var(--hall-text-1);
  margin-bottom: 16px;
}

.hall-shell .detail-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 20px;
}

.hall-shell .detail-tag {
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 13px;
  /* 20260812-用户需求：详情标签浅底跟随主题色；"浅色效果不能消失"。
     color-mix 回退 + level4 透明写法双层保证 */
  background: var(--hall-primary-soft-fb);
  background: var(--hall-primary-soft);
  color: var(--hall-primary);
}

.hall-shell .detail-meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.hall-shell .meta-item {
  background: #f8f9fa;
  padding: 12px 16px;
  border-radius: var(--hall-radius-md);
}

.hall-shell .meta-label {
  display: block;
  font-size: 12px;
  color: var(--hall-text-3);
  margin-bottom: 4px;
}

.hall-shell .meta-value {
  display: block;
  font-size: 14px;
  color: var(--hall-text-1);
  font-weight: 500;
}

.hall-shell .meta-value.highlight {
  color: var(--hall-primary);
}

.hall-shell .detail-header-side {
  width: 180px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hall-shell .score-box {
  background: linear-gradient(135deg, #165dff 0%, #4080ff 100%);
  color: var(--hall-on-accent);
  border-radius: var(--hall-radius-lg);
  padding: 20px;
  text-align: center;
}

.hall-shell .score-num {
  font-size: 32px;
  font-weight: 700;
  margin-bottom: 4px;
}

.hall-shell .score-star {
  font-size: 14px;
  margin-bottom: 4px;
}

.hall-shell .score-label {
  font-size: 12px;
  opacity: 0.9;
}

.hall-shell .side-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.hall-shell .btn-block {
  width: 100%;
  padding: 12px;
  border-radius: var(--hall-radius-md);
  font-size: 14px;
  font-weight: 500;
  transition: var(--hall-transition);
}

.hall-shell .btn-block.btn-primary {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
}

.hall-shell .btn-block.btn-primary:hover {
  background: var(--hall-primary-dark);
}

.hall-shell .btn-block.btn-outline {
  border: 1px solid var(--hall-primary);
  color: var(--hall-primary);
  background: var(--hall-white);
}

.hall-shell .btn-block.btn-outline:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.hall-shell .detail-tabs {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 0 20px;
  display: flex;
  gap: 24px;
  box-shadow: var(--hall-shadow-sm);
  margin-bottom: 20px;
}

.hall-shell .tab-item {
  padding: 16px 0;
  font-size: 14px;
  color: var(--hall-text-2);
  cursor: pointer;
  position: relative;
  transition: var(--hall-transition);
}

.hall-shell .tab-item.active {
  color: var(--hall-primary);
  font-weight: 500;
}

.hall-shell .tab-item.active::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 2px;
  background: var(--hall-primary);
}

.hall-shell .detail-content {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 24px;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .content-block {
  margin-bottom: 24px;
}

.hall-shell .block-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--hall-text-1);
  margin-bottom: 16px;
  padding-left: 12px;
  border-left: 4px solid var(--hall-primary);
}

.hall-shell .flow-steps {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 0;
}

.hall-shell .step-item {
  flex: 1;
  text-align: center;
  position: relative;
}

.hall-shell .step-num {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 600;
  margin: 0 auto 12px;
  /* 20261103-chenweihua-步骤连接线（.step-line）要从数字圆的底下穿过，
     给 .step-num 建独立层叠上下文盖在上方。 */
  position: relative;
  z-index: 1;
}

.hall-shell .step-content h4 {
  font-size: 15px;
  font-weight: 500;
  margin-bottom: 8px;
  color: var(--hall-text-1);
}

.hall-shell .step-content p {
  font-size: 13px;
  color: var(--hall-text-3);
  line-height: 1.6;
}

.hall-shell .step-line {
  position: absolute;
  top: 20px;
  left: 50%;
  width: 100%;
  height: 2px;
  background: var(--hall-border);
  z-index: 0;
}

.hall-shell .step-item:last-child .step-line {
  display: none;
}

.hall-shell .material-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}

.hall-shell .material-table th,
.hall-shell .material-table td {
  border: 1px solid var(--hall-border);
  padding: 12px 16px;
  text-align: left;
}

.hall-shell .material-table th {
  background: #f8f9fa;
  color: var(--hall-text-2);
  font-weight: 500;
  white-space: nowrap;
}

.hall-shell .tag-required {
  color: var(--hall-danger);
  background: #fff5f5;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
}

.hall-shell .tag-optional {
  color: var(--hall-warning);
  background: #fff7e8;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
  white-space: nowrap;
  display: inline-block;
}

.hall-shell .tag-condition {
  color: var(--hall-primary);
  background: #e8f3ff;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 13px;
}

.hall-shell .table-link {
  color: var(--hall-primary);
  text-decoration: none;
}

.hall-shell .table-link:hover {
  text-decoration: underline;
}

.hall-shell .condition-list {
  padding-left: 20px;
  line-height: 1.8;
  font-size: 14px;
  color: var(--hall-text-2);
}

.hall-shell .condition-list li {
  list-style: disc;
  margin-bottom: 8px;
}

.hall-shell .detail-footer-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 20px;
  border-top: 1px solid var(--hall-border);
}

.hall-shell .footer-bar-left {
  display: flex;
  gap: 16px;
}

.hall-shell .btn-icon {
  padding: 10px 16px;
  border: 1px solid var(--hall-border);
  border-radius: var(--hall-radius-md);
  font-size: 14px;
  color: var(--hall-text-2);
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .btn-icon:hover {
  border-color: var(--hall-primary);
  color: var(--hall-primary);
}

.hall-shell .footer-bar-right {
  display: flex;
  gap: 12px;
}

.hall-shell .btn-outline-lg {
  border: 1px solid var(--hall-primary);
  color: var(--hall-primary);
  padding: 12px 24px;
  border-radius: var(--hall-radius-md);
  font-size: 15px;
  font-weight: 500;
  transition: var(--hall-transition);
  background: var(--hall-white);
}

.hall-shell .btn-outline-lg:hover {
  background: rgb(var(--primary-color) / 0.06);
}

.hall-shell .btn-primary-lg {
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  padding: 12px 24px;
  border-radius: var(--hall-radius-md);
  font-size: 15px;
  font-weight: 500;
  transition: var(--hall-transition);
}

.hall-shell .btn-primary-lg:hover {
  background: var(--hall-primary-dark);
}

/* ========== 个人中心页 ========== */
.hall-shell .page-center {
  /* 同 page-hall：底色跟随系统背景，只保留卡片自身白底 */
  background: transparent;
  /* 与列表页一致，避免个人中心卡片贴住主导航 */
  padding: 20px 0 40px;
}

.hall-shell .center-layout {
  display: flex;
  gap: 20px;
}

.hall-shell .center-sidebar {
  width: 240px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 20260812-需求：.user-card 的视觉宽度/内边距调成和下面 .center-menu 一致
   - center-menu 用的是 padding: 16px
   - user-card 原来 padding: 20px 16px（上下内边距大一圈 → 视觉上显得更宽更鼓）
   - 现在统一 padding: 16px，内容区可用宽度和 menu 完全相同，外框卡片视觉同宽
   - 保留 position:relative 给右上角的「切换账号」按钮作定位锚点 */
.hall-shell .user-card {
  position: relative;
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 16px;
  text-align: center;
  box-shadow: var(--hall-shadow-sm);
  box-sizing: border-box;
}

.hall-shell .user-avatar-lg {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: #e8f3ff;
  color: var(--hall-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  margin: 0 auto 12px;
}

.hall-shell .user-name-lg {
  font-size: 18px;
  font-weight: 600;
  color: var(--hall-text-1);
  margin-bottom: 6px;
}

.hall-shell .user-tag {
  font-size: 13px;
  color: var(--hall-success);
  background: #e8fff3;
  padding: 4px 12px;
  border-radius: 20px;
}

/* 「切换账号」图标按钮样式：user-card 右上角 28×28，轻反馈 + 旋转动效 */
.hall-shell .user-switch-btn {
  position: absolute;
  top: 10px;
  right: 10px;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  border-radius: 8px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
  transition:
    background 0.2s ease,
    color 0.2s ease,
    transform 0.4s ease;
}
.hall-shell .user-switch-btn:hover {
  background: var(--fill-3);
  color: var(--text-1);
  transform: rotate(12deg);
}
.hall-shell .user-switch-btn:active {
  background: var(--fill-3);
  transform: rotate(-10deg);
}

.hall-shell .center-menu {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 16px;
  box-shadow: var(--hall-shadow-sm);
  box-sizing: border-box;
}

.hall-shell .menu-group {
  margin-bottom: 20px;
}

.hall-shell .menu-group:last-child {
  margin-bottom: 0;
}

.hall-shell .menu-title {
  font-size: 13px;
  color: var(--hall-text-3);
  margin-bottom: 10px;
  padding-left: 12px;
}

.hall-shell .menu-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: var(--hall-radius-md);
  cursor: pointer;
  transition: var(--hall-transition);
  margin-bottom: 4px;
  font-size: 14px;
  color: var(--hall-text-2);
}

.hall-shell .menu-item:hover,
.hall-shell .menu-item.active {
  background: #e8f3ff;
  color: var(--hall-primary);
}

.hall-shell .menu-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: transform 0.25s ease;
}

.hall-shell .menu-item:hover .menu-icon,
.hall-shell .menu-item.active .menu-icon {
  transform: scale(1.08);
}

.hall-shell .menu-badge {
  margin-left: auto;
  background: var(--hall-primary);
  color: var(--hall-on-accent);
  font-size: 12px;
  padding: 2px 8px;
  border-radius: 10px;
}

.hall-shell .center-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.hall-shell .center-overview {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.hall-shell .overview-card {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 20px;
  text-align: center;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .overview-num {
  font-size: 28px;
  font-weight: 700;
  color: var(--hall-primary);
  margin-bottom: 8px;
}

.hall-shell .overview-card.processing .overview-num {
  color: var(--hall-warning);
}

.hall-shell .overview-card.done .overview-num {
  color: var(--hall-success);
}

.hall-shell .overview-card.back .overview-num {
  color: var(--hall-danger);
}

.hall-shell .overview-label {
  font-size: 13px;
  color: var(--hall-text-3);
}

.hall-shell .center-section {
  background: var(--hall-white);
  border-radius: var(--hall-radius-lg);
  padding: 24px;
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .status-tabs {
  display: flex;
  gap: 16px;
}

.hall-shell .status-tab {
  font-size: 14px;
  color: var(--hall-text-3);
  cursor: pointer;
  padding-bottom: 8px;
  border-bottom: 2px solid transparent;
  transition: var(--hall-transition);
}

.hall-shell .status-tab.active {
  color: var(--hall-primary);
  border-bottom-color: var(--hall-primary);
  font-weight: 500;
}

.hall-shell .my-item-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 20px;
}

.hall-shell .my-item {
  /* 20261101-chenweihua-办件卡片保持白色 */
  background: var(--hall-white);
  border: 1px solid var(--hall-border);
  border-radius: var(--hall-radius-md);
  padding: 10px;
  transition: var(--hall-transition);
}

.hall-shell .my-item:hover {
  box-shadow: var(--hall-shadow-sm);
}

.hall-shell .my-item-head {
  display: flex;
  /* 20261101-chenweihua-状态徽标在标题左侧，整行左对齐 */
  justify-content: flex-start;
  align-items: center;
  gap: 10px;
  margin-bottom: 12px;
}

.hall-shell .my-item-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--hall-text-1);
}

.hall-shell .my-item-status {
  padding: 4px 12px;
  border-radius: 4px;
  font-size: 13px;
  font-weight: 500;
}

.hall-shell .my-item-status.processing {
  background: #fff7e8;
  color: var(--hall-warning);
}

.hall-shell .my-item-status.success {
  background: #e8fff3;
  color: var(--hall-success);
}

.hall-shell .my-item-body {
  display: flex;
  /* 20261101-chenweihua-受理编号/申请时间/承办部门/办理形式合并成一行，不换行 */
  flex-direction: row;
  align-items: center;
  gap: 24px;
  margin-bottom: 12px;
  white-space: nowrap;
}

.hall-shell .body-row {
  display: flex;
  gap: 24px;
  font-size: 13px;
  color: var(--hall-text-3);
}

.hall-shell .my-item-foot {
  display: flex;
  /* 20261101-chenweihua-按钮组在标题行内，用 margin-left:auto 顶到该行最右侧 */
  margin-left: auto;
  flex-shrink: 0;
  gap: 12px;
}

.hall-shell .btn-text {
  color: var(--hall-primary);
  font-size: 14px;
  cursor: pointer;
  background: none;
  border: none;
  padding: 0;
}

.hall-shell .btn-text:hover {
  text-decoration: underline;
}

/* ========== 悬浮工具栏（项目风 SVG） ========== */
.hall-shell .hall-float {
  position: absolute;
  right: 16px;
  bottom: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  z-index: 99;
}

.hall-shell .hall-float-btn {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgb(var(--container-bg-color));
  box-shadow: var(--hall-shadow-md);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: var(--hall-transition);
}

.hall-shell .hall-float-btn:hover {
  transform: translateY(-2px);
  box-shadow: var(--hall-shadow-lg);
  background: color-mix(in srgb, rgb(var(--primary-color)) 6%, var(--mix-base));
}

/* ========== 响应式（按大厅自身宽度，见 .hall-shell 的 container-type） ========== */
@container hall (max-width: 1200px) {
  .hall-shell .header-main {
    flex-wrap: wrap;
    height: auto;
    /* 左右内边距与 .container 对齐，换行布局下头部内容不贴边 */
    padding: 20px;
  }
  .hall-shell .header-search-wrap {
    order: 3;
    width: 100%;
    max-width: 100%;
  }
  /* 主导航在任何宽度下都保持单行，超出部分由箭头翻页，不再换行成第二行 */
  .hall-shell .banner-wrap {
    flex-direction: column;
  }
  .hall-shell .banner-quick {
    width: 100%;
    grid-template-columns: repeat(4, 1fr);
  }
  .hall-shell .stats-wrap {
    flex-wrap: wrap;
  }
  .hall-shell .stat-card {
    flex: 1 1 50%;
    border-right: none;
    border-bottom: 1px solid var(--hall-border);
    padding: 16px 0;
  }
  .hall-shell .stat-card:nth-child(even) {
    border-left: 1px solid var(--hall-border);
  }
  .hall-shell .entry-grid,
  .hall-shell .service-grid {
    grid-template-columns: repeat(4, 1fr);
  }
  .hall-shell .theme-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .hall-shell .content-wrap {
    flex-direction: column;
  }
  .hall-shell .hall-layout,
  .hall-shell .center-layout {
    flex-direction: column;
  }
  .hall-shell .hall-sidebar,
  .hall-shell .center-sidebar {
    width: 100%;
  }
  .hall-shell .detail-meta {
    grid-template-columns: repeat(2, 1fr);
  }
  .hall-shell .detail-header {
    flex-direction: column;
  }
  .hall-shell .detail-header-side {
    width: 100%;
    flex-direction: row;
  }
  .hall-shell .side-actions {
    flex: 1;
    flex-direction: row;
  }
  .hall-shell .flow-steps {
    flex-direction: column;
  }
  .hall-shell .step-line {
    display: none;
  }
  .hall-shell .center-overview {
    grid-template-columns: repeat(2, 1fr);
  }
  .hall-shell .detail-footer-bar {
    flex-direction: column;
    gap: 16px;
  }
  .hall-shell .footer-bar-left,
  .hall-shell .footer-bar-right {
    width: 100%;
    justify-content: center;
  }
}

@container hall (max-width: 768px) {
  .hall-shell .container {
    /* 窄屏保留少量左右内边距，避免居中后的内容列贴住屏幕边缘 */
    padding: 0 12px;
  }
  .hall-shell .logo-text h1 {
    font-size: 18px;
  }
  .hall-shell .banner-content {
    left: 20px;
    right: 20px;
  }
  .hall-shell .banner-content h2 {
    font-size: 24px;
  }
  .hall-shell .banner-quick,
  .hall-shell .entry-grid,
  .hall-shell .service-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .hall-shell .theme-grid {
    grid-template-columns: 1fr;
  }
  .hall-shell .stat-card {
    flex: 1 1 100%;
    border-left: none !important;
  }
  .hall-shell .detail-meta {
    grid-template-columns: 1fr;
  }
  .hall-shell .detail-header-side {
    flex-direction: column;
  }
  .hall-shell .side-actions {
    flex-direction: column;
  }
  .hall-shell .material-table {
    font-size: 12px;
  }
  .hall-shell .material-table th,
  .hall-shell .material-table td {
    padding: 8px 10px;
  }
  .hall-shell .center-overview {
    grid-template-columns: 1fr;
  }
  .hall-shell .hall-float {
    right: 12px;
    bottom: 12px;
  }
  .hall-shell .hall-float-btn {
    width: 40px;
    height: 40px;
  }
}
</style>
