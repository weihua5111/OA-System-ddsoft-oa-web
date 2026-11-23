<script setup lang="ts">
/**
 * 企业微信 - 服务模块
 * 100% 复用 ceshi.vue 完整页面（OA 办公系统后台）
 * 原 emoji 已全部替换为 SVG 线性图标 (WecomIcon)
 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { fetchCarouselById } from '@/service/api/carousel';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import { fetchGetAppList } from '@/service/api/system/app-admin';
import { fetchWecomServicesConfig } from '@/service/api/wecom-services-config';
import type { App } from '@/service/api/system/app-admin';
import type { InfoArticle } from '@/service/api/info/types';
import { useAppStore } from '@/store/modules/app';
import { useSiteSettingsStore } from '@/store/modules/site-settings';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import { safeOpenUrl } from '@/utils/safeUrl';
import { $t } from '@/locales';
import type { WecomServicesConfig } from '@/types/api/wecom-services-config';
import WecomIcon from './WecomIcon.vue';

const appStore = useAppStore();

/* 20260819-站点设置：系统标题 / 刷新页文字 / 系统Logo（前端先行，localStorage 持久化） */
const siteStore = useSiteSettingsStore();
/** 表单缓冲：从 store 读取初始值，保存时写回 store 使全局即时生效 */
const siteForm = reactive<{ title: string; loadingText: string; logoUrl: string }>({
  title: siteStore.title,
  loadingText: siteStore.loadingText,
  logoUrl: siteStore.logoUrl
});

/** 保存站点设置：写回 store 并同步到浏览器标题 / Loading 屏文字 */
function saveSiteSettings() {
  siteStore.setTitle(siteForm.title);
  siteStore.setLoadingText(siteForm.loadingText);
  siteStore.setLogoUrl(siteForm.logoUrl);
}

/** 打开基础设置页（/svc/basic，纯内容无导航形态，与 /svc/* 其余页面一致） */
function openBasicSettings() {
  const url = `${window.location.origin}/svc/basic`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** 选择 Logo 图片：读取为 DataURL 存入表单缓冲，预览后随失焦自动保存生效 */
function onLogoChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    siteForm.logoUrl = String(reader.result || '');
    // Logo 选择后立即保存，无需等待失焦
    saveSiteSettings();
  };
  reader.readAsDataURL(file);
}

/** 自动保存防抖定时器：输入框失焦后 2 秒自动保存 */
let saveTimer: ReturnType<typeof setTimeout> | undefined;

/** 失焦触发：2 秒后自动保存站点设置（再次失焦会重置计时器） */
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveSiteSettings();
  }, 2000);
}

/* 20260812-主题色联动：本组件里「功能导航栏 func-nav（9 个系统应用）」的图标/浅底跟随根主题色；
   其他应用（banner-group / feature-block 的蓝绿橙语义色）用户要求保持原样，不跟随。
*/
function readPrimaryHex(): string {
  try {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue('--primary-color')
      .trim()
      .replace(/,/g, ' ');
    if (!raw) return '#165DFF';
    const [r, g, b] = raw.split(/\s+/).map(v => Math.max(0, Math.min(255, Number.parseInt(v, 10) || 0)));
    const toHex = (n: number) => n.toString(16).padStart(2, '0');
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  } catch {
    return '#165DFF';
  }
}
const primaryHex = ref<string>(readPrimaryHex());
let _moServices: MutationObserver | undefined;
onMounted(() => {
  _moServices = new MutationObserver(() => (primaryHex.value = readPrimaryHex()));
  _moServices.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
});
onBeforeUnmount(() => _moServices?.disconnect());
/* 派生浅底 10%（rgba(#xxyyzz, 0.10) 的等价 hex8，用于内联 background-color）
   color-mix 更方便，但模板里写 :style 时内联 rgb(hex / 10%) 兼容性不如直接 rgba；
   直接在 JS 里拼 rgba() 字符串更稳，不会出现「浅底消失」的语法坑。 */
function rgbaFromHex(hex: string, alpha: number) {
  const h = hex.replace('#', '');
  const r = Number.parseInt(h.substring(0, 2), 16);
  const g = Number.parseInt(h.substring(2, 4), 16);
  const b = Number.parseInt(h.substring(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
const navIconBg = computed(() => rgbaFromHex(primaryHex.value, 0.1));
const navIconHoverBg = computed(() => rgbaFromHex(primaryHex.value, 0.18));
// 标题文字/图标：主题色的 85% 不透明度（深一点，用作正文标题色）
const titleColor = computed(() => rgbaFromHex(primaryHex.value, 0.85));
// 次级操作图标：主题色的 55%（弱化态），hover 时回到全量主题色
const mutedIconColor = computed(() => rgbaFromHex(primaryHex.value, 0.55));

// 帮助中心 → 查看更多 → 在新窗口打开视频培训库
function openTrainingInNewWindow() {
  const url = `${window.location.origin}/wecom/training`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

// 20260812-新增：「应用」9 个图标 → 点击在新窗口打开对应单级无导航页面
//   路径统一走 /svc/* 前缀，避免与 /system/role、/menu-admin/home、/app-classify 等
//   已有的 BaseLayout 版路由冲突，从而确保呈现「纯内容页、无左侧菜单/顶栏」的效果，
//   与用户对照的 http://localhost:9527/personnel/index 形态完全一致。
const navJumpMap: Record<string, string> = {
  [$t('wecom.svcNavBasic')]: '/svc/basic',
  [$t('wecom.svcNavUser')]: '/svc/user',
  [$t('wecom.svcNavDept')]: '/svc/dept',
  [$t('wecom.svcNavRole')]: '/svc/role',
  [$t('wecom.svcNavMenu')]: '/svc/menu',
  [$t('wecom.svcNavDict')]: '/svc/dict',
  [$t('wecom.svcNavPost')]: '/svc/post',
  [$t('wecom.svcNavConfig')]: '/svc/config',
  [$t('wecom.svcNavClassify')]: '/svc/classify'
};
function onNavClick(text: string) {
  const path = navJumpMap[text];
  if (!path) return;
  const url = `${window.location.origin}${path}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/* ── 服务页配置：轮播 / 信息栏目 / 帮助中心 / 服务支持 四块全部由后台配置驱动 ──
 * 20261109-chenweihua：原四块是硬编码演示数据，改为读 /system/wecomServicesConfig/get。
 * 未配置时各区块渲染「暂未配置」占位，不用演示数据兜底，避免分不清配置是否生效。
 * 帮助中心与「即将上线功能」各绑一个栏目，互不覆盖，两块可展示不同栏目的文章。 */
interface CarouselSlide {
  id: string;
  image: string;
  label: string;
}
interface ColumnArticle {
  id: string;
  text: string;
}
interface ServiceApp {
  id: string;
  name: string;
  icon: string;
  linkUrl: string;
}

const aiSlideIdx = ref(0);
let aiTimer: number | undefined;

const serviceConfig = ref<WecomServicesConfig>({
  carouselId: '',
  infoColumnId: '',
  helpColumnId: '',
  serviceImage: '',
  serviceHtml: '',
  appIds: []
});
const carouselSlides = ref<CarouselSlide[]>([]);
const columnArticles = ref<ColumnArticle[]>([]);
const helpArticles = ref<ColumnArticle[]>([]);
const serviceApps = ref<ServiceApp[]>([]);
const hasServiceBody = computed(() => Boolean(serviceConfig.value.serviceImage || serviceConfig.value.serviceHtml));

/** 附件/轮播图片是站内静态资源路径，补 / 前缀即可，不能拼 API 前缀 */
function resolveAssetUrl(path?: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const normalized = path.replace(/\s/g, '%20');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

/** 应用列表接口一次返回全量，按配置里的 id 在内存匹配，避免逐条查询 */
function unwrapAppRows(raw: unknown): App[] {
  if (Array.isArray(raw)) return raw as App[];
  const nested = (raw as { data?: App[] } | null)?.data;
  return Array.isArray(nested) ? nested : [];
}

async function loadCarouselSlides() {
  const id = serviceConfig.value.carouselId;
  if (!id) {
    carouselSlides.value = [];
    return;
  }
  try {
    const detail = await fetchCarouselById(id);
    carouselSlides.value = (detail.images || [])
      .filter(img => Boolean(img?.imageUrl))
      .map((img, idx) => ({
        id: String(img.id ?? idx),
        image: resolveAssetUrl(img.imageUrl),
        label: img.description || ''
      }));
    aiSlideIdx.value = 0;
  } catch {
    carouselSlides.value = [];
  }
}

/** 两块卡片共用取数口径：门户已审核文章，按栏目取最新 5 条；失败一律回落到空列表 */
async function fetchArticlesByColumn(columnId: string): Promise<ColumnArticle[]> {
  if (!columnId) return [];
  try {
    const { data, error } = await fetchInfoArticlePage({ queryType: 'portal', columnId, pageNo: 1, pageSize: 5 });
    if (error) return [];
    return ((data?.list || []) as InfoArticle[]).map(a => ({
      id: String(a.id),
      text: a.articleTitle || ''
    }));
  } catch {
    return [];
  }
}

async function loadColumnArticles() {
  columnArticles.value = await fetchArticlesByColumn(serviceConfig.value.infoColumnId);
}

async function loadHelpArticles() {
  helpArticles.value = await fetchArticlesByColumn(serviceConfig.value.helpColumnId);
}

async function loadServiceApps() {
  const ids = serviceConfig.value.appIds;
  if (!ids.length) {
    serviceApps.value = [];
    return;
  }
  try {
    const { data, error } = await fetchGetAppList();
    if (error) {
      serviceApps.value = [];
      return;
    }
    const byId = new Map(unwrapAppRows(data).map(a => [String(a.id), a]));
    serviceApps.value = ids
      .map(id => byId.get(id))
      .filter((a): a is App => Boolean(a))
      .slice(0, 4)
      .map(a => ({
        id: String(a.id),
        name: a.appName || '',
        icon: a.webIcon || a.appIcon || '',
        linkUrl: a.linkUrl || ''
      }));
  } catch {
    serviceApps.value = [];
  }
}

async function loadServiceConfig() {
  try {
    const { data, error } = await fetchWecomServicesConfig();
    if (!error && data) {
      serviceConfig.value = {
        carouselId: data.carouselId || '',
        infoColumnId: data.infoColumnId || '',
        helpColumnId: data.helpColumnId || '',
        serviceImage: data.serviceImage || '',
        serviceHtml: data.serviceHtml || '',
        appIds: Array.isArray(data.appIds) ? data.appIds.map(String).slice(0, 4) : []
      };
    }
  } catch {
    // 读不到配置保持全空，三个区块各自渲染空态
  }
  await Promise.all([loadCarouselSlides(), loadColumnArticles(), loadHelpArticles(), loadServiceApps()]);
  startAiTimer();
}

function openArticle(id: string) {
  if (!id) return;
  window.open(`${window.location.origin}/info/news/detail/${id}`, '_blank', 'noopener,noreferrer');
}

function openInfoColumn() {
  window.open(`${window.location.origin}/info/portal/column`, '_blank', 'noopener,noreferrer');
}

function openServiceApp(app: ServiceApp) {
  if (!app.linkUrl) return;
  const target = /^https?:\/\//i.test(app.linkUrl)
    ? app.linkUrl
    : `${window.location.origin}${resolveAssetUrl(app.linkUrl)}`;
  window.open(target, '_blank', 'noopener,noreferrer');
}

function nextAiSlide() {
  if (carouselSlides.value.length < 2) return;
  aiSlideIdx.value = (aiSlideIdx.value + 1) % carouselSlides.value.length;
}
function prevAiSlide() {
  if (carouselSlides.value.length < 2) return;
  aiSlideIdx.value = (aiSlideIdx.value - 1 + carouselSlides.value.length) % carouselSlides.value.length;
}

function startAiTimer() {
  if (aiTimer || carouselSlides.value.length < 2) return;
  aiTimer = window.setInterval(nextAiSlide, 3500);
}
function stopAiTimer() {
  if (aiTimer) {
    window.clearInterval(aiTimer);
    aiTimer = undefined;
  }
}

onMounted(loadServiceConfig);
onBeforeUnmount(stopAiTimer);

const tabs = ref<Array<{ key: string; label: string }>>([
  { key: 'recommend', label: $t('wecom.tabOps') },
  { key: 'marketing', label: $t('wecom.tabFeatureLocked') },
  { key: 'other', label: $t('wecom.tabOtherLocked') }
]);
const activeTab = ref('recommend');

const features = [
  {
    iconName: 'bar-chart',
    iconColor: 'blue',
    title: $t('wecom.featProjectDesign'),
    desc: $t('wecom.featProjectDesignDesc'),
    // 20261120-chenweihua：项目设计入口改跳 Studio 综合设计工具（原 /ai-project 废弃）
    link: '/studio'
  },
  {
    iconName: 'bar-chart',
    iconColor: 'blue',
    title: $t('wecom.featAppManage'),
    desc: $t('wecom.featAppManageDesc'),
    link: '/svc/app-admin'
  },
  {
    iconName: 'zap',
    iconColor: 'blue',
    title: $t('wecom.featBizManage'),
    desc: $t('wecom.featBizManageDesc'),
    link: '/svc/workflow/definition'
  },
  {
    iconName: 'globe',
    iconColor: 'blue',
    title: $t('wecom.featFormManage'),
    desc: $t('wecom.featFormManageDesc'),
    link: '/svc/formdesign'
  },
  {
    iconName: 'message',
    iconColor: 'blue',
    title: $t('wecom.featCarouselManage'),
    desc: $t('wecom.featCarouselManageDesc'),
    link: '/portal/portal/carousel'
  },
  {
    iconName: 'share',
    iconColor: 'blue',
    title: $t('wecom.featWorkbenchConfig'),
    desc: $t('wecom.featWorkbenchConfigDesc'),
    link: '/wecom/edit'
  },
  {
    iconName: 'bell',
    iconColor: 'green',
    title: $t('wecom.featLoginSettings'),
    desc: $t('wecom.featLoginSettingsDesc'),
    link: '/svc/login-settings'
  },
  {
    iconName: 'cloud',
    iconColor: 'orange',
    title: $t('wecom.featSafeBackup'),
    desc: $t('wecom.featSafeBackupDesc'),
    link: '/svc/backup'
  },
  { iconName: 'shield', iconColor: 'orange', title: $t('wecom.featHttps'), desc: $t('wecom.featHttpsDesc') },
  {
    iconName: 'trending-up',
    iconColor: 'green',
    title: $t('wecom.featSysMonitor'),
    desc: $t('wecom.featSysMonitorDesc'),
    link: '/svc/basic-copy'
  },
  {
    iconName: 'image',
    iconColor: 'green',
    title: $t('wecom.featIconManage'),
    desc: $t('wecom.featIconManageDesc'),
    link: '/icon-generator'
  },
  {
    iconName: 'palette',
    iconColor: 'purple',
    title: $t('wecom.featThemeConfig'),
    desc: $t('wecom.featThemeConfigDesc'),
    action: 'theme-config'
  },
  // 20260910-工作台设置：新窗口打开 /svc/basic?menu=workbench，直达基础设置的「工作台设置」菜单
  {
    iconName: 'workbench',
    iconColor: 'purple',
    title: $t('wecom.featWorkbenchSetting'),
    desc: $t('wecom.featWorkbenchSettingDesc'),
    link: '/svc/basic?menu=workbench'
  },
  // 20261120-chenweihua：工作台设置右侧新增三张功能卡片，均新窗口打开对应页面
  {
    iconName: 'clock',
    iconColor: 'orange',
    title: $t('wecom.featSlowLog'),
    desc: $t('wecom.featSlowLogDesc'),
    link: '/monitor/slow-log'
  },
  {
    iconName: 'table',
    iconColor: 'blue',
    title: $t('wecom.featSuperTable'),
    desc: $t('wecom.featSuperTableDesc'),
    link: '/avue-config-list'
  },
  {
    iconName: 'file-text',
    iconColor: 'green',
    title: $t('wecom.featSuperForm'),
    desc: $t('wecom.featSuperFormDesc'),
    link: '/super-form'
  }
];

/** feature-card 点击处理：
 *   - 有 link 的卡片在新窗口打开；
 *   - 带 action 的卡片执行内置动作（如打开主题配置抽屉，与全局头部用户头像下拉菜单里的「主题配置」效果一致） */
function onFeatureClick(f: { link?: string; action?: string }) {
  if (f.action === 'theme-config') {
    appStore.themeDrawerVisible = !appStore.themeDrawerVisible;
    return;
  }
  if (!f.link) return;
  // 20261112-chenweihua：link 可被后台配置覆盖，javascript:/data: 载荷点击即执行，打开前过协议白名单
  if (!safeOpenUrl(f.link)) console.warn('链接不安全，已拦截', f.link);
}

// 「即将上线功能」列表改由后台绑定的信息栏目文章驱动（见 columnArticles）。

const navItems = [
  { iconName: 'settings', text: $t('wecom.svcNavBasic') },
  { iconName: 'users', text: $t('wecom.svcNavUser') },
  { iconName: 'building', text: $t('wecom.svcNavDept') },
  { iconName: 'shield', text: $t('wecom.svcNavRole') },
  { iconName: 'layout', text: $t('wecom.svcNavMenu') },
  { iconName: 'book-open', text: $t('wecom.svcNavDict') },
  { iconName: 'briefcase', text: $t('wecom.svcNavPost') }
] as const;

const navItems2 = [
  { iconName: 'tool', text: $t('wecom.svcNavConfig') },
  { iconName: 'tag', text: $t('wecom.svcNavClassify') }
] as const;

// 帮助中心搜索（点击右上角图标展开）
const helpSearching = ref(false);
const helpSearchKw = ref('');
const helpSearchRef = ref<HTMLInputElement | null>(null);

/** 搜索只在本卡已加载的文章里过滤，不额外发请求：栏目列表本身已是最新 5 条 */
const filteredHelpArticles = computed(() => {
  const kw = helpSearchKw.value.trim().toLowerCase();
  if (!kw) return helpArticles.value;
  return helpArticles.value.filter(a => a.text.toLowerCase().includes(kw));
});

function toggleHelpSearch() {
  helpSearching.value = !helpSearching.value;
  if (helpSearching.value) {
    nextTick(() => helpSearchRef.value?.focus());
  }
}

function onHelpSearchBlur() {
  // 输入框失焦时，如果没内容则收起；有内容则保留以便查看
  if (!helpSearchKw.value.trim()) {
    helpSearching.value = false;
  }
}
</script>

<template>
  <div class="page-container">
    <!-- 左侧主内容区 -->
    <div class="main-content">
      <!-- 顶部Banner卡片组 -->
      <div class="banner-group">
        <!-- 电脑网站卡片 -->
        <div class="banner-card pc-card">
          <div class="card-text">
            <h3 class="card-title">
              <span class="title-icon">
                <WecomIcon name="monitor" :size="22" color="#fff" />
              </span>
              {{ $t('wecom.bannerPcTitle') }}
            </h3>
            <p class="card-desc">{{ $t('wecom.bannerPcDesc') }}</p>
            <button class="card-btn">{{ $t('wecom.goDesign') }}</button>
          </div>
          <div class="card-illust pc-illust"></div>
        </div>

        <!-- 手机网站卡片 -->
        <div class="banner-card mobile-card">
          <div class="card-text">
            <h3 class="card-title">
              <span class="title-icon">
                <WecomIcon name="smartphone" :size="22" color="#fff" />
              </span>
              {{ $t('wecom.bannerMobileTitle') }}
            </h3>
            <p class="card-desc">{{ $t('wecom.bannerMobileDesc') }}</p>
            <button class="card-btn">{{ $t('wecom.goDesign') }}</button>
          </div>
          <div class="card-illust mobile-illust"></div>
        </div>

        <!-- OA系统信息卡片（站点设置：Logo上传 + 设置入口右上角 + 系统标题/刷新文字失焦自动保存） -->
        <div class="oa-card oa-card--stack">
          <!-- 顶部行：Logo 上传（左） + 设置图标（右上角） -->
          <div class="oa-topbar">
            <div class="logo-upload">
              <img v-if="siteForm.logoUrl" :src="siteForm.logoUrl" class="logo-preview" alt="logo" />
              <span v-else class="logo-placeholder">＋</span>
              <input type="file" accept="image/*" class="logo-file" @change="onLogoChange" />
            </div>
            <span
              class="oa-setting-icon"
              :title="$t('wecom.svcNavBasic')"
              role="button"
              tabindex="0"
              @click="openBasicSettings"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <WecomIcon name="settings" :size="18" color="rgb(var(--primary-color))" />
            </span>
          </div>
          <!-- 输入列：系统标题 + 刷新页面文字，一行一个，右侧感叹号说明用途 -->
          <div class="oa-input-col">
            <div class="oa-field">
              <input
                v-model="siteForm.title"
                type="text"
                class="oa-input"
                :placeholder="$t('wecom.siteTitlePlaceholder')"
                @blur="scheduleSave"
              />
              <span class="oa-info">
                <WecomIcon name="info" :size="16" color="rgb(var(--primary-color))" />
                <span class="oa-info-tip">
                  {{ $t('wecom.siteTitleTip') }}
                </span>
              </span>
            </div>
            <div class="oa-field">
              <input
                v-model="siteForm.loadingText"
                type="text"
                class="oa-input"
                :placeholder="$t('wecom.loadingTextPlaceholder')"
                @blur="scheduleSave"
              />
              <span class="oa-info">
                <WecomIcon name="info" :size="16" color="rgb(var(--primary-color))" />
                <span class="oa-info-tip">{{ $t('wecom.loadingTextTip') }}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- 功能图标导航栏（仅这排应用的图标+浅底跟随主题色，其他应用保持原语义色不动） -->
      <div class="func-nav">
        <div
          v-for="(item, idx) in navItems"
          :key="`n1-${idx}`"
          class="nav-item func-nav-item"
          :style="{ '--nav-icon-bg': navIconBg, '--nav-icon-hover-bg': navIconHoverBg } as any"
          role="button"
          tabindex="0"
          @click="onNavClick(item.text)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="nav-icon">
            <WecomIcon :name="item.iconName" :size="26" :color="primaryHex" />
          </div>
          <span class="nav-text">{{ item.text }}</span>
        </div>
        <div class="nav-divider"></div>
        <div
          v-for="(item, idx) in navItems2"
          :key="`n2-${idx}`"
          class="nav-item func-nav-item"
          :style="{ '--nav-icon-bg': navIconBg, '--nav-icon-hover-bg': navIconHoverBg } as any"
          role="button"
          tabindex="0"
          @click="onNavClick(item.text)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="nav-icon">
            <WecomIcon :name="item.iconName" :size="26" :color="primaryHex" />
          </div>
          <span class="nav-text">{{ item.text }}</span>
        </div>
      </div>

      <!-- 功能推荐区块 -->
      <div class="feature-block">
        <div class="feature-tabs">
          <span
            v-for="tab in tabs"
            :key="tab.key"
            class="tab"
            :class="{ active: activeTab === tab.key }"
            role="button"
            tabindex="0"
            @click="activeTab = tab.key"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ tab.label }}
          </span>
        </div>
        <div class="feature-grid">
          <div
            v-for="(f, idx) in features"
            :key="idx"
            class="feature-card"
            :class="{ clickable: !!f.link }"
            role="button"
            tabindex="0"
            @click="onFeatureClick(f)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <div class="feat-icon" :class="f.iconColor">
              <WecomIcon
                :name="f.iconName"
                :size="22"
                :color="f.iconColor === 'blue' ? '#3b82f6' : f.iconColor === 'green' ? '#10b981' : '#f97316'"
              />
            </div>
            <div class="feat-info">
              <h4 class="feat-title">{{ f.title }}</h4>
              <p class="feat-desc">{{ f.desc }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 右侧侧边栏 -->
    <div class="sidebar">
      <!--
 20260812-合并卡片：把"AI批量写作轮播"与"即将上线功能"两张卡片用一个 combo-card 外层包起来，
           视觉上连成同一张（一个 shared box-shadow / border-radius / 白底 容器）；
           内层仅保留必要分隔线，不再各自拥有 side-card 圆角+阴影，避免出现两张独立卡片的间距和视觉断裂。 
-->
      <div class="side-card combo-card">
        <!-- 轮播图：图片来自后台绑定的轮播，未配置时显示空态 -->
        <div class="ai-card-inner">
          <div v-if="carouselSlides.length" class="ai-carousel" @mouseenter="stopAiTimer" @mouseleave="startAiTimer">
            <div
              v-for="(slide, idx) in carouselSlides"
              :key="slide.id"
              class="ai-slide"
              :class="{ active: aiSlideIdx === idx }"
              :style="{ backgroundImage: `url('${slide.image}')` }"
            >
              <span v-if="slide.label" class="ai-slide-tag">{{ slide.label }}</span>
            </div>

            <!-- 左右切换按钮 -->
            <button class="ai-arrow ai-arrow-left" :aria-label="$t('wecom.prevSlide')" @click="prevAiSlide">
              <WecomIcon name="chevron-left" :size="16" color="#fff" />
            </button>
            <button class="ai-arrow ai-arrow-right" :aria-label="$t('wecom.nextSlide')" @click="nextAiSlide">
              <WecomIcon name="chevron-right" :size="16" color="#fff" />
            </button>

            <!-- 指示器：圆点 + 进度 -->
            <div class="ai-indicator">
              <div class="ai-dots">
                <span
                  v-for="(_, idx) in carouselSlides"
                  :key="idx"
                  class="ai-dot"
                  :class="{ active: aiSlideIdx === idx }"
                  role="button"
                  tabindex="0"
                  @click="aiSlideIdx = idx"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                />
              </div>
              <div class="ai-counter">
                <span class="ai-counter-current">{{ aiSlideIdx + 1 }}</span>
                <span class="ai-counter-sep">/</span>
                <span class="ai-counter-total">{{ carouselSlides.length }}</span>
              </div>
            </div>
          </div>
          <div v-else class="config-empty">轮播图暂未配置</div>
        </div>

        <!-- 信息栏目：列表来自后台绑定栏目的最新文章，未配置时显示空态 -->
        <div class="combo-sep"></div>
        <div class="upcoming-inner">
          <div class="side-title" :style="{ color: titleColor }">{{ $t('wecom.upcomingTitle') }}</div>
          <div v-if="columnArticles.length" class="upcoming-list">
            <div
              v-for="article in columnArticles"
              :key="article.id"
              class="upcoming-item upcoming-article"
              role="button"
              tabindex="0"
              @click="openArticle(article.id)"
              @keydown.enter.prevent="openArticle(article.id)"
              @keydown.space.prevent="openArticle(article.id)"
            >
              <span class="upcoming-text">{{ article.text }}</span>
            </div>
          </div>
          <div v-else class="config-empty">信息栏目暂未配置</div>
          <div v-if="columnArticles.length" class="more-func" @click="openInfoColumn">查看更多</div>
        </div>
      </div>

      <!-- 帮助中心 -->
      <div class="side-card help-card">
        <div class="side-header">
          <span class="side-title" :style="{ color: titleColor }">
            <WecomIcon name="help-circle" :size="14" :color="titleColor" />
            {{ $t('wecom.helpCenter') }}
          </span>
          <span
            class="side-more"
            :title="$t('wecom.openTrainingTip')"
            role="button"
            tabindex="0"
            @click="openTrainingInNewWindow"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ $t('wecom.viewMore') }}
          </span>
          <span
            class="help-search-icon"
            :class="{ active: helpSearching }"
            :title="$t('common.search')"
            role="button"
            tabindex="0"
            @click="toggleHelpSearch"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <WecomIcon name="search" :size="14" color="#6b7280" />
          </span>
        </div>
        <div v-if="helpSearching" class="help-search">
          <input
            ref="helpSearchRef"
            v-model="helpSearchKw"
            type="text"
            class="search-input"
            :placeholder="$t('wecom.helpSearchPlaceholder')"
            @blur="onHelpSearchBlur"
          />
          <span class="search-icon">
            <WecomIcon name="search" :size="14" color="#9ca3af" />
          </span>
        </div>
        <!-- 文章列表来自后台绑定的信息栏目；右上角「查看更多」仍进入视频培训库 -->
        <div v-if="!serviceConfig.helpColumnId" class="config-empty">帮助中心栏目暂未配置</div>
        <div v-else-if="filteredHelpArticles.length" class="upcoming-list help-list">
          <div
            v-for="article in filteredHelpArticles"
            :key="article.id"
            class="upcoming-item upcoming-article"
            role="button"
            tabindex="0"
            @click="openArticle(article.id)"
            @keydown.enter.prevent="openArticle(article.id)"
            @keydown.space.prevent="openArticle(article.id)"
          >
            <span class="upcoming-text">{{ article.text }}</span>
          </div>
        </div>
        <div v-else class="config-empty">{{ helpSearchKw.trim() ? '未找到相关文章' : '该栏目暂无文章' }}</div>
      </div>

      <!-- 服务支持：图片 / 富文本 / 应用入口全部来自后台配置 -->
      <div class="side-card service-card">
        <div class="side-title" :style="{ color: titleColor }">
          <WecomIcon name="smartphone" :size="14" :color="titleColor" />
          {{ $t('wecom.serviceSupport') }}
        </div>
        <div v-if="hasServiceBody" class="service-content">
          <div class="qrcode-box">
            <img
              v-if="serviceConfig.serviceImage"
              :src="resolveAssetUrl(serviceConfig.serviceImage)"
              class="service-qr-img"
              alt="服务支持"
            />
            <span v-else class="service-placeholder">图片暂未配置</span>
          </div>
          <div class="service-info">
            <div
              v-if="serviceConfig.serviceHtml"
              class="service-rich"
              v-html="sanitizeRichTextHtml(serviceConfig.serviceHtml)"
            />
            <span v-else class="service-placeholder">文本暂未配置</span>
          </div>
        </div>
        <div v-else class="config-empty">图片与文本暂未配置</div>
        <div v-if="serviceApps.length" class="service-footer">
          <span
            v-for="app in serviceApps"
            :key="app.id"
            :style="{ color: mutedIconColor }"
            role="button"
            tabindex="0"
            @click="openServiceApp(app)"
            @keydown.enter.prevent="openServiceApp(app)"
            @keydown.space.prevent="openServiceApp(app)"
          >
            <img v-if="app.icon" :src="resolveAssetUrl(app.icon)" class="service-app-icon" alt="" />
            {{ app.name }}
          </span>
        </div>
        <div v-else class="config-empty config-empty--footer">应用暂未配置</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

.page-container {
  display: flex;
  /* 20261022-分栏方向：独立路由 /wecom/services 下，本页根是 .page-host 的直接 div，
     会被 global.css 的 `.page-host > div { flex-direction: column }`（9601c3c 引入，
     本意是让普通后台页面的卡片自适应剩余高度）命中，把右侧 .sidebar 顶到主内容下方。
     原先 scoped 只写了 display:flex、未声明 flex-direction，故全局值直接生效。
     这里显式声明 row（scoped 编译后特异性 0,2,0 > 全局 0,1,1，不加 !important 也能压住），
     同时保留下方 @media (max-width: 900px) 的 column 回退（同特异性、位置靠后 → 仍生效）。
     嵌在 /wecom 内时本页根不是 .page-host 直接子级，本条不改变原有观感。 */
  flex-direction: row;
  gap: 20px;
  padding: 0;
  height: 100%;
  overflow: auto;
  /* 20260813-最小宽度：避免窗口缩小后横幅网格/功能导航/功能卡片全部挤压在一起。
     视口窄于该值时改为容器内横向滚动，保持版式不变。 */
  min-width: 1280px;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  color: var(--text-1);
}

/* ========== 主内容区 ========== */
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}

/* 顶部Banner组 */
.banner-group {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

.banner-card {
  min-width: 0;
  height: 198px;
  box-sizing: border-box;
  border-radius: 8px;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: stretch;
  color: #fff;
  position: relative;
  overflow: hidden;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

.pc-card {
  background: linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%);
}

.mobile-card {
  background: linear-gradient(135deg, #14b8a6 0%, #2dd4bf 100%);
}

.card-title {
  font-size: 20px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}

.title-icon {
  font-size: 22px;
  display: inline-flex;
  align-items: center;
}

.card-desc {
  max-width: 260px;
  min-height: 42px;
  font-size: 14px;
  opacity: 0.9;
  line-height: 1.5;
  margin-bottom: 12px;
}

.card-text {
  min-width: 0;
  width: 100%;
}

.card-btn {
  background: rgb(var(--container-bg-color));
  border: none;
  padding: 8px 22px;
  border-radius: 20px;
  color: rgb(var(--primary-color));
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: transform 0.15s;
}

.card-btn:hover {
  transform: translateY(-1px);
}

.mobile-card .card-btn {
  color: rgb(var(--primary-color));
}

.card-illust {
  width: 80px;
  height: 64px;
  align-self: flex-end;
  opacity: 0.85;
  background-size: contain;
  background-repeat: no-repeat;
  background-position: center;
  flex-shrink: 0;
}

.pc-illust {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 100'%3E%3Crect x='20' y='15' width='80' height='55' rx='4' fill='rgba(255,255,255,0.2)'/%3E%3Crect x='30' y='25' width='60' height='35' rx='2' fill='rgba(255,255,255,0.3)'/%3E%3Crect x='45' y='70' width='30' height='8' rx='2' fill='rgba(255,255,255,0.2)'/%3E%3Crect x='35' y='78' width='50' height='6' rx='2' fill='rgba(255,255,255,0.2)'/%3E%3C/svg%3E");
}

.mobile-illust {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 100'%3E%3Crect x='45' y='10' width='35' height='70' rx='4' fill='rgba(255,255,255,0.2)'/%3E%3Crect x='50' y='18' width='25' height='45' rx='2' fill='rgba(255,255,255,0.3)'/%3E%3Ccircle cx='62.5' cy='70' r='3' fill='rgba(255,255,255,0.3)'/%3E%3C/svg%3E");
}

/* OA信息卡片（站点设置：Logo上传 + 设置图标右上角 + 输入行） */
.oa-card--stack {
  box-sizing: border-box;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

/* 顶部行：Logo 上传居左，设置图标贴右上角 */
.oa-topbar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

/* Logo 上传框（方形卡片，未上传显示加号占位） */
.logo-upload {
  position: relative;
  width: 64px;
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px dashed var(--line-color);
  border-radius: 8px;
  overflow: hidden;
  cursor: pointer;
  background: var(--hover-bg-color);
  transition: border-color 0.2s;
}

.logo-upload:hover {
  border-color: rgb(var(--primary-color));
}

.logo-preview {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}

.logo-placeholder {
  font-size: 26px;
  line-height: 1;
  color: var(--text-3);
}

.logo-file {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}

/* 输入列：两个输入框一行一个 */
.oa-input-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 单行字段：输入框 + 右侧感叹号提示 */
.oa-field {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* 感叹号图标（含 hover 气泡提示） */
.oa-info {
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  color: rgb(var(--primary-color));
  cursor: pointer;
}

.oa-info-tip {
  position: absolute;
  left: 50%;
  bottom: calc(100% + 8px);
  transform: translateX(-50%) translateY(4px);
  width: 300px;
  padding: 10px 12px;
  background: #333;
  color: #fff;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.6;
  white-space: normal;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
  opacity: 0;
  visibility: hidden;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  z-index: 30;
  pointer-events: none;
}

.oa-info:hover .oa-info-tip {
  opacity: 1;
  visibility: visible;
  transform: translateX(-50%) translateY(0);
}

.oa-input {
  flex: 1;
  min-width: 0;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  padding: 8px 12px;
  font-size: 14px;
  outline: none;
  color: var(--text-2);
  background: rgb(var(--container-bg-color));
  transition: border-color 0.2s;
}

.oa-input:focus {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 0 0 2px rgba(var(--primary-color), 0.15);
}

.oa-input::placeholder {
  color: var(--text-3);
}

/* 设置入口图标（卡片右上角） */
.oa-setting-icon {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid rgb(var(--primary-color));
  border-radius: 6px;
  color: rgb(var(--primary-color));
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.oa-setting-icon:hover {
  background: rgba(var(--primary-color), 0.08);
}

/* 功能导航栏 */
.func-nav {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 24px 20px;
  display: flex;
  align-items: center;
  justify-content: space-around;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  flex: 1;
  transition: transform 0.2s;
}

.nav-item:hover {
  transform: translateY(-2px);
}

.nav-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color) / 0.06);
  transition: background 0.2s;
}

.nav-item:hover .nav-icon {
  background: #dbeafe;
}

/* 20260812-用户指定仅「这一排系统管理应用」的图标/浅底跟随主题色；
   其他应用（feature-block、banner-group）的蓝/绿/橙语义色保持原样不动。
   实现方式：给这排里每个 nav-item 加 func-nav-item class，并通过内联 style 注入
   --nav-icon-bg / --nav-icon-hover-bg 两个 CSS 变量（JS 已按当前主题色 rgba(10%)/rgba(18%) 算出），
   然后仅在 .func-nav-item 选择器下覆盖默认 #eff6ff/#dbeafe。
   这样选择器精准命中这一排，其他区块完全不受影响。*/
.func-nav-item .nav-icon {
  background: var(--nav-icon-bg);
}
.func-nav-item:hover .nav-icon {
  background: var(--nav-icon-hover-bg);
}

.nav-text {
  font-size: 14px;
  color: var(--text-2);
}

.nav-divider {
  width: 1px;
  height: 40px;
  background: var(--fill-3);
  margin: 0 8px;
}

/* 功能推荐区块 */
.feature-block {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

.feature-tabs {
  display: flex;
  gap: 24px;
  margin-bottom: 20px;
  border-bottom: 1px solid var(--line-color);
  padding-bottom: 12px;
}

.tab {
  font-size: 14px;
  color: var(--text-2);
  cursor: pointer;
  padding-bottom: 10px;
  border-bottom: 2px solid transparent;
  margin-bottom: -13px;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.tab.active {
  color: rgb(var(--primary-color));
  border-bottom-color: rgb(var(--primary-color));
  font-weight: 500;
}

.feature-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
}

.feature-card {
  background: var(--fill-2);
  border-radius: 8px;
  padding: 20px;
  display: flex;
  gap: 16px;
  align-items: flex-start;
  border: 1px solid var(--line-color);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  cursor: pointer;
}

.feature-card:hover {
  box-shadow: 0 4px 12px rgba(59, 130, 246, 0.1);
  border-color: #bfdbfe;
}

.feat-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  flex-shrink: 0;
}

.feat-icon.blue {
  background: rgb(var(--primary-color) / 0.06);
  color: #3b82f6;
}

.feat-icon.green {
  background: #ecfdf5;
  color: #10b981;
}

.feat-icon.orange {
  background: #fff7ed;
  color: #f97316;
}

.feat-icon.purple {
  background: #f5f3ff;
  color: #8b5cf6;
}

.feat-title {
  font-size: 15px;
  font-weight: 500;
  margin-bottom: 6px;
  color: var(--text-1);
}

.feat-desc {
  font-size: 12px;
  color: var(--text-2);
  line-height: 1.5;
}

/* ========== 侧边栏 ========== */
.sidebar {
  width: 320px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  flex-shrink: 0;
}

.side-card {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05);
}

/* AI 写作卡片（纯图轮播，无文字） */
.ai-card {
  padding: 0;
  overflow: hidden;
}

/* 20260812-合并卡片：AI轮播 + 即将上线功能 合为一张卡片的视觉样式
   - combo-card 容器保留 side-card 的圆角/阴影/白底
   - 顶部 AI 轮播区紧贴顶边（去掉 padding 间隙），圆角跟随外层 -8px
   - 中间 combo-sep 一条细分隔线，两端留白对称
   - 即将上线功能保留原有边距，上下填充适当，整体看起来是一个卡片里两个区块 */
.combo-card {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.ai-card-inner {
  padding: 0;
}
.combo-sep {
  height: 1px;
  background: #eef1f5;
  margin: 0;
  flex-shrink: 0;
}
.upcoming-inner {
  padding: 16px;
}
.upcoming-inner .side-title {
  margin-bottom: 16px;
}
.upcoming-inner .upcoming-list {
  margin-bottom: 12px;
}

.ai-carousel {
  position: relative;
  width: 100%;
  height: 180px;
  border-radius: 8px;
  overflow: hidden;
  background: #eef2ff;
}
/* 合并在 combo-card 里时，外层已负责 8px 圆角和 overflow:hidden，
   内部 ai-carousel 直接顶边贴齐，不要独立圆角以免在浅色 border 下出现双层圆角缝隙 */
.combo-card .ai-carousel {
  border-radius: 0;
}
.ai-carousel:hover {
  cursor: pointer;
}
.ai-slide {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  background-size: cover;
  background-position: center;
  background-repeat: no-repeat;
  opacity: 0;
  transform: scale(1.04);
  transition:
    opacity 0.6s ease,
    transform 1.2s ease;
  pointer-events: none;
}
.ai-slide.active {
  opacity: 1;
  transform: scale(1);
  pointer-events: auto;
}
.ai-slide-tag {
  position: absolute;
  top: 12px;
  left: 12px;
  background: rgba(255, 255, 255, 0.92);
  color: var(--text-1);
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: 12px;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.12);
  backdrop-filter: blur(4px);
}
.ai-indicator {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px;
  background: rgba(0, 0, 0, 0.32);
  border-radius: 14px;
  backdrop-filter: blur(4px);
  z-index: 3;
}
.ai-dots {
  display: flex;
  gap: 6px;
  align-items: center;
}
.ai-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.55);
  cursor: pointer;
  transition:
    transform 0.25s ease,
    opacity 0.25s ease,
    background-color 0.25s ease,
    border-color 0.25s ease,
    color 0.25s ease,
    box-shadow 0.25s ease;
}
.ai-dot:hover {
  background: rgba(255, 255, 255, 0.85);
  transform: scale(1.25);
}
.ai-dot.active {
  width: 22px;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.98);
}
.ai-counter {
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.5px;
}
.ai-counter-current {
  font-size: 13px;
  color: #fff;
}
.ai-counter-sep {
  opacity: 0.5;
  font-size: 11px;
}
.ai-counter-total {
  opacity: 0.7;
  font-size: 11px;
}

/* 左右切换箭头 */
.ai-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.28);
  color: #fff;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition:
    opacity 0.2s ease,
    background 0.2s ease;
  z-index: 3;
  backdrop-filter: blur(4px);
}
.ai-arrow:hover {
  background: rgba(0, 0, 0, 0.5);
}
.ai-arrow-left {
  left: 8px;
}
.ai-arrow-right {
  right: 8px;
}
.ai-carousel:hover .ai-arrow {
  opacity: 1;
}

/* 即将上线 */
.side-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 16px;
  color: rgb(var(--primary-color) / 0.85);
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.upcoming-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-bottom: 16px;
}

.upcoming-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--text-2);
}

.upcoming-like {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  transition: transform 0.15s;
}

.upcoming-like:hover {
  transform: scale(1.15);
}

.more-func {
  text-align: right;
  font-size: 12px;
  color: #3b82f6;
  cursor: pointer;
}

/* 帮助中心 */
.side-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
}
.side-header .side-title {
  margin-bottom: 0;
}
.side-header .side-more {
  margin-left: auto;
}
.help-search-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--fill-3);
  cursor: pointer;
  transition:
    transform 0.18s ease,
    opacity 0.18s ease,
    background-color 0.18s ease,
    border-color 0.18s ease,
    color 0.18s ease,
    box-shadow 0.18s ease;
}
.help-search-icon:hover {
  background: rgb(var(--primary-color) / 0.06);
  color: #3b82f6;
}
.help-search-icon.active {
  background: #dbeafe;
  color: #3b82f6;
}

.side-more {
  font-size: 12px;
  color: var(--text-3);
  cursor: pointer;
  transition: color 0.18s;
}
.side-more:hover {
  color: #3b82f6;
}

.help-search {
  position: relative;
  margin: 4px 0 20px 0;
  animation: help-search-in 0.22s ease;
}
@keyframes help-search-in {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.search-input {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  padding: 8px 32px 8px 12px;
  font-size: 13px;
  outline: none;
}

.search-icon {
  position: absolute;
  right: 10px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--text-3);
  font-size: 14px;
  display: inline-flex;
  align-items: center;
}

/* 帮助中心文章列表：复用「即将上线」行样式，标题过长时省略，避免撑破右栏宽度 */
.help-list {
  margin-bottom: 0;
}

.help-list .upcoming-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 服务支持 */
.service-content {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.qrcode-box {
  width: 100px;
  height: 100px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--fill-2);
  flex-shrink: 0;
}

.qrcode {
  width: 80px;
  height: 80px;
  background:
    linear-gradient(45deg, #374151 25%, transparent 25%), linear-gradient(-45deg, #374151 25%, transparent 25%),
    linear-gradient(45deg, transparent 75%, #374151 75%), linear-gradient(-45deg, transparent 75%, #374151 75%);
  background-size: 8px 8px;
  background-position:
    0 0,
    0 4px,
    4px -4px,
    -4px 0px;
}

.service-text {
  font-size: 13px;
  font-weight: 500;
  margin-bottom: 8px;
}

.service-list {
  list-style: none;
  font-size: 12px;
  color: var(--text-2);
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.service-footer {
  display: flex;
  justify-content: space-around;
  border-top: 1px solid var(--line-color);
  padding-top: 12px;
  font-size: 12px;
  color: var(--text-2);
}

.service-footer span {
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transition: color 0.15s;
}

.service-footer span:hover {
  color: rgb(var(--primary-color)) !important;
}

/* 20261109-chenweihua：配置驱动后的空态与富文本容器 */
.config-empty {
  min-height: 84px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--text-4);
  background: var(--fill-2);
  border-radius: 6px;
}

.config-empty--footer {
  min-height: 40px;
  margin-top: 12px;
  border-top: 1px solid var(--line-color);
  border-radius: 0;
  background: transparent;
}

.service-qr-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.service-placeholder {
  font-size: 12px;
  color: var(--text-4);
}

.service-rich {
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
  word-break: break-word;
}

.service-rich :deep(p) {
  margin: 0 0 6px;
}

.upcoming-article {
  cursor: pointer;
}

.upcoming-article:hover .upcoming-text {
  color: rgb(var(--primary-color));
}

.service-app-icon {
  width: 14px;
  height: 14px;
  object-fit: contain;
}

/* ========== 响应式适配 ========== */
@media (max-width: 1200px) {
  .banner-group {
    grid-template-columns: 1fr 1fr;
  }
  .oa-card {
    grid-column: span 2;
  }
  .feature-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}

@media (max-width: 900px) {
  .page-container {
    flex-direction: column;
  }
  .sidebar {
    width: 100%;
  }
  .feature-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .func-nav {
    flex-wrap: wrap;
  }
  .nav-divider {
    display: none;
  }
}
</style>
