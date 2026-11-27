<script setup lang="ts">
/**
 * 企业微信 - 工作台模块
 * 默认静态两栏布局：左侧动态数据/待办/日历，右侧信息栏目/常用入口；下方系统应用、常用资料整宽展示。
 * 已移除栅格拖拽/布局编辑功能（grid-layout-plus），恢复为固定默认页面布局。
 */
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NTab, NTabs } from 'naive-ui';
import dayjs from 'dayjs';
// 20261029-chenweihua：页面各组 tabs（待办一级、日历筛选、通知公告、应用分类）统一改用框架自带 NTabs。
// 显式 import 而不是依赖 unplugin-vue-components 自动导入 —— vitest 的配置里只装了
// @vitejs/plugin-vue，没有自动导入插件，靠全局注册的话单测会解析不到组件。
import { Icon } from '@iconify/vue';
// NTabs 接入的两处通用辅助（下划线首帧兜底 + value 类型收窄），与其余页面共享一份实现
import { fetchCarouselById } from '@/service/api/carousel';
// 20261105-chenweihua：信息栏目/常用资料 由静态演示数据改为接口动态取数；
// request 包装器对 data 推断为 any，接口返回需显式标注契约类型，否则 lambda 参数触发 TS7006（隐式 any）
import { type AppClassify, fetchGetAllAppClassifyList } from '@/service/api/app-classify';
// 20261118-chenweihua：常用应用/系统应用改绑 /app-admin 的应用（与 wecom-apps 独立页同一接口）
import { type App as AdminApp, fetchGetAppSimpleList } from '@/service/api/system/app-admin';
import { fetchInfoArticlePage } from '@/service/api/info/article';
import { fetchInfoColumnCounts } from '@/service/api/info/interaction';
import type { InfoArticle } from '@/service/api/info/types';
import { fileChildren, fileFolders, fileList } from '@/service/api/filemanager';
// 20261105-chenweihua：待办/已办/抄送三个一级 tab 不再是演示数据，直接复用 /workflow/workflow/approval
// 同名 tab 的取数接口与跳转规则，保证工作台与审批中心看到的永远是同一批任务。
import { type FlowApprovalData, fetchCCList, fetchDoneList, fetchTodoList } from '@/service/api/workflow/tableFlowData';
import { fetchApprovalCounts } from '@/service/api/workflow';
import { useAuthStore } from '@/store/modules/auth';
import { onTabChange, syncTabsBar } from '@/composables/use-line-tabs';
// 20261118-chenweihua：应用点击与 wecom-apps/app-admin「查看」同一入口，链接解析规则收口在 utils/app-link
import { type AppOpenLink, openAppInNewWindow } from '@/utils/app-link';
// 20261105-chenweihua：常用资料与文件系统统一 —— 文件夹可点进去、文件可点开预览，
// 图标直接复用文件管理页的 FileIcons（彩色填充的 Win11 风格），不再自绘一套线性图标；
// openFilePreview 也是文件系统那一个入口，预览能力（Office/图片/视频/下载兜底）完全一致。
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';
import FileIcons from '@/views/_business/filemanager/filemanager/components/FileIcons.vue';
import {
  type FileIconType,
  normalizeFileIcon
} from '@/views/_business/filemanager/filemanager/components/fileIconType';
// 20261120-chenweihua：直连轻模块，不走 @/components/file-viewer 桶文件。
// 桶文件静态 re-export 了 CascadeFilePreviewModal / FilePreviewHost / NativePdfView 等
// 十几个预览弹层模块，首屏只用 openFilePreview 这一个函数却要把它们全部下载/转译
// （与 20261112 im-unread 绕过 business 桶文件同一问题同一修法）。
import { openFilePreview } from '@/components/file-viewer/open-file-preview';
import type { FileListItem, FolderItem } from '@/types/api/filemanager';
import { $t } from '@/locales';
// 20261105-chenweihua：分类图标与菜单图标同源（在线图标/图标库/本地上传三选一），
// 用 SmartIcon 统一渲染 sys_app_classify.icon 里的编码值
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';
// 20261106-T6：待办卡列表/角标/占比饼图已全部改为 /workflow 真实接口数据，
// data.ts 仅剩 TodoOrigin 这个归属维度类型仍被饼图使用
import { type TodoOrigin } from '../data';
import { type WeatherMeta, fetchWeatherMeta, formatToday } from '../utils/weather';
import WecomIcon from './WecomIcon.vue';
// 20260819-工作台设置：读取各卡片显示开关，控制本页面区块的渲染
import { getWorkbenchCardConfig, initWorkbenchConfig } from './workbench-config';
// 20260819-轮播横幅：支持绑定 /portal/portal/carousel 的轮播图；未绑定时回退默认静态图

/** 工作台卡片显示配置（响应式 ref，初始化后从后端加载） */
const wbConfig = ref(getWorkbenchCardConfig());

const route = useRoute();
const router = useRouter();

/** 将 #hex 颜色转为 "r g b"（供覆盖 --primary-color，保持渐变/阴影使用 rgb(var(--primary-color)) 逻辑）；非 hex 返回空串 */
function hexToRgbTriple(color: string | undefined): string {
  const m = (color || '').trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return '';
  let hex = m[1];
  if (hex.length === 3)
    hex = hex
      .split('')
      .map(c => c + c)
      .join('');
  const n = Number.parseInt(hex, 16);
  // 20261120-chenweihua：n 为 6 位 hex 解析出的非负整数（≤0xFFFFFF），整除取模与位移掩码逐位等价，避开 no-bitwise
  return `${Math.floor(n / 65536) % 256} ${Math.floor(n / 256) % 256} ${n % 256}`;
}

/** 纯色横幅样式：指定颜色模式在当前元素上覆盖 --primary-color，其余沿用主题色渐变逻辑 */
const bannerStyle = computed(() => {
  if (wbConfig.value.bannerColorMode !== 'custom') return {};
  const triple = hexToRgbTriple(wbConfig.value.bannerColor);
  return triple ? { '--primary-color': triple } : {};
});

/**
 * 20261002-chenweihua：白色横幅底色。
 * 只在「指定颜色」模式下下发 --wb-top-bg（"r g b" 三元组），
 * 由 .workbench-top-cards 的 rgb(var(--wb-top-bg, var(--container-bg-color))) 消费；
 * 「跟随系统容器底色」时不下发，沿用主题容器底色（亮色即白、暗色随主题）。
 * 用 CSS 变量而非直接 background，是为了绕开该规则里的 !important。
 */
const whiteBannerStyle = computed(() => {
  if (wbConfig.value.whiteBannerColorMode !== 'custom') return {};
  const triple = hexToRgbTriple(wbConfig.value.whiteBannerColor);
  return triple ? { '--wb-top-bg': triple } : {};
});

const authStore = useAuthStore();
const userName = computed(() => authStore.userInfo?.user?.nickName || authStore.userInfo?.user?.userName || '');
const greetWord = computed(() => {
  const h = new Date().getHours();
  if (h < 6) return $t('wecom.greetDawn');
  if (h < 9) return $t('wecom.greetMorning');
  if (h < 12) return $t('wecom.greetForenoon');
  if (h < 14) return $t('wecom.greetNoon');
  if (h < 18) return $t('wecom.greetAfternoon');
  return $t('wecom.greetEvening');
});

/* ── Banner meta：日期本地算；定位 + 天气取真实数据，拿不到就不显示 ── */
const todayText = ref(formatToday());
/** 20260910-问候副标题完整日期：如"2026年9月10日 星期四"（todayText 是短格式，此处单独用全格式） */
const fullTodayText = computed(() => {
  const d = new Date();
  const week = [
    $t('wecom.weekFullSun'),
    $t('wecom.weekFullMon'),
    $t('wecom.weekFullTue'),
    $t('wecom.weekFullWed'),
    $t('wecom.weekFullThu'),
    $t('wecom.weekFullFri'),
    $t('wecom.weekFullSat')
  ][d.getDay()];
  return $t('wecom.dateFull', {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
    week
  });
});
/** 20260910-当前时分秒文案：如"10:30:45"，每秒更新一次，实时走动 */
const nowTimeText = ref(formatTimeText());
function formatTimeText(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}
let clockTimer: ReturnType<typeof setInterval> | null = null;
const weatherMeta = ref<WeatherMeta | null>(null);

/**
 * 20261118-chenweihua：系统应用/常用应用改绑 /app-admin 的应用。
 * 数据链路：工作台设置多选应用 id → 本组件一次拉取 POST /sys/form/app/list 应用列表，
 * 建立 id→应用 映射（appById），常用应用与系统应用共用，不再逐分类请求。
 * 信息栏目仍走分类名/图标映射（categoryNameMap/categoryIconMap）。
 */
/** 应用统一展示模型（后端 AppEntity 字段 → 卡片模板字段） */
interface AppView {
  id: string;
  name: string;
  desc: string;
  /** 背景色（接口 backgroundColor，空则模板走默认色） */
  color: string;
  /** 图标地址（上传的图片 URL 时走 <img>；空则走 iconName） */
  icon: string;
  /** 本地图标名（无图片地址时兜底） */
  iconName: string;
  /** 20261118-chenweihua：保留原始应用记录（链接字段子集），点击交给 utils/app-link 解析，与 wecom-apps 同规则 */
  link: AppOpenLink;
  isNew?: boolean;
  badge?: string;
}
/** 系统应用分类视图模型（tab 标题=分类名，badge=分类下应用数） */
interface CategoryView {
  id: string;
  name: string;
  /** 分类图标编码（iconify:// / library:// / 图片路径；空串=未配置，tab 左侧不渲染也不占位） */
  icon: string;
  badge: number;
  apps: AppView[];
}
/** 全部分类 id→名称（挂载时 GET 全量分类表建立，供栏目 tab / 分类标题回显） */
const categoryNameMap = ref<Record<string, string>>({});
/** 全部分类 id→分类图标（与 categoryNameMap 同源，取 sys_app_classify.icon） */
const categoryIconMap = ref<Record<string, string>>({});
/** 20261118-chenweihua：应用 id→应用展示模型（挂载时一次拉取 /app-admin 应用列表建立） */
const appById = ref<Record<string, AppView>>({});

/** 系统应用固定单 tab 的 id（不再按分类分 tab，所选应用平铺在一个「系统应用」tab 下） */
const APPS_TAB_ID = '__apps__';

/** 系统应用：按【工作台设置-系统应用】所选应用 id 顺序渲染；无可选应用时整个 tab 区不显示 */
const displayCategories = computed<CategoryView[]>(() => {
  const apps = (wbConfig.value.appCategoryIds || [])
    .map(id => appById.value[id])
    .filter((a): a is AppView => Boolean(a));
  return apps.length ? [{ id: APPS_TAB_ID, name: '系统应用', icon: '', badge: apps.length, apps }] : [];
});

const activeCategoryId = ref<string>(APPS_TAB_ID);
/** 应用分类 tab 切换（工厂见 @/composables/use-line-tabs） */
const onCategoryChange = onTabChange(activeCategoryId);

const activeCategory = computed<CategoryView | undefined>(() =>
  displayCategories.value.find(c => c.id === activeCategoryId.value)
);

/* ── 日历 ── */
const calDate = ref(new Date());
const calYear = computed(() => calDate.value.getFullYear());
const calMonth = computed(() => calDate.value.getMonth());

const weekDays = [
  $t('wecom.weekSun'),
  $t('wecom.weekMon'),
  $t('wecom.weekTue'),
  $t('wecom.weekWed'),
  $t('wecom.weekThu'),
  $t('wecom.weekFri'),
  $t('wecom.weekSat')
];

interface CalEvent {
  day: number;
  title: string;
  time: string;
  color: string;
}
const calEvents: CalEvent[] = [
  { day: 7, title: $t('wecom.calEventProductReview'), time: '10:00-11:30', color: '#3B82F6' },
  { day: 7, title: $t('wecom.calEventWeeklyMeeting'), time: '14:00-15:00', color: '#07c160' },
  { day: 8, title: $t('wecom.calEventTechShare'), time: '16:00-17:00', color: '#F59E0B' },
  { day: 12, title: $t('wecom.calEventProjectReview'), time: '09:30-11:00', color: '#8B5CF6' },
  { day: 15, title: $t('wecom.calEventClientVisit'), time: '14:00-15:30', color: '#EF4444' }
];

const calendarGrid = computed(() => {
  const year = calYear.value;
  const month = calMonth.value;
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${today.getMonth()}-${today.getDate()}`;
  const rows: { day: number; isToday: boolean; hasEvent: boolean }[][] = [];
  let week: { day: number; isToday: boolean; hasEvent: boolean }[] = [];
  // 20261120-chenweihua：循环自增改 +=1，后缀取值不参与表达式，语义不变（no-plusplus）
  for (let i = 0; i < firstDay; i += 1) week.push({ day: 0, isToday: false, hasEvent: false });
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ds = `${year}-${month}-${d}`;
    week.push({ day: d, isToday: ds === todayStr, hasEvent: calEvents.some(e => e.day === d) });
    if (week.length === 7) {
      rows.push(week);
      week = [];
    }
  }
  if (week.length) {
    while (week.length < 7) week.push({ day: 0, isToday: false, hasEvent: false });
    rows.push(week);
  }
  return rows;
});

const selectedDay = ref(new Date().getDate());

/* ── 待办分类 ── */
type TodoReadFilter = 'todo' | 'read' | 'notify'; // 一级：待办 / 待阅 / 通知
const todoReadFilter = ref<TodoReadFilter>('todo');

/* ── 一级 tab：待办 / 已办 / 抄送 ── */
/* 20261015-chenweihua：补图标。图标名刻意与顶部问候卡「待办/待阅/通知」三块统计保持一致
 * （clipboard-check / book-open / bell）—— 同一个概念在同一页面用同一个图标，避免语义分裂。
 * 20261105-chenweihua：文案与语义改为对齐审批中心的三个 tab —— 待办=【待我办理】、
 * 已办=【我已办理】、抄送=【抄送我的】。内部 key 仍沿用 'read'/'notify'（改 key 会牵动
 * 顶部统计、占比饼图等演示口径，按需求不动），只换展示文案与取数来源。 */
const todoReadTabs = [
  { key: 'todo' as TodoReadFilter, label: $t('wecom.statTodo'), icon: 'clipboard-check' },
  { key: 'read' as TodoReadFilter, label: $t('wecom.statDone'), icon: 'book-open' },
  { key: 'notify' as TodoReadFilter, label: $t('wecom.statCc'), icon: 'bell' }
];

/**
 * 全页面 tab 栏（待办一级 / 日历筛选 / 通知公告 / 系统应用分类）统一改用
 * naive-ui 的 NTabs（type="line"），下面用到的两个基础设施 —— syncTabsBar（函数式 ref，
 * 补测首帧下划线）与 onTabChange（value 类型收窄工厂）—— 抽到
 * @/composables/use-line-tabs.ts 与其余页面共享，原理与注意事项见该文件注释。
 * 用法：每组 NTabs 写 :ref="syncTabsBar" + :value="state" + @update:value="onXxxChange"，
 * 其中 onXxxChange = onTabChange(state)，必须紧跟在该 state 声明之后（否则踩 TDZ）。
 */

/** 一级 tab（待办/待阅/通知）切换 */
const onReadTabChange = onTabChange(todoReadFilter);

/* ────────────────────────────────────────────────────────────────────────────
 * 20261105-chenweihua：待办卡列表接流程审批真实数据（不再是演示数据）
 * 一级 tab 与 /workflow/workflow/approval 的三个 tab 一一对应，走同一批接口：
 *   待办 →【待我办理】fetchTodoList  点标题 = 审批页的「办理」按钮（只读参数 view 不带）
 *   已办 →【我已办理】fetchDoneList  点标题 = 审批页的「查看」按钮（带 view=true）
 *   抄送 →【抄送我的】fetchCCList    同「查看」，只读
 * 二级数据源 tabs（全部/人事系统/ERP/财务）按要求仍为演示数据，不参与本列表的过滤。
 * ──────────────────────────────────────────────────────────────────────────── */

/** 列表行视图模型：审批行 → 工作台一行的 4 列（类型点 / 标题 / 来源 / 时间） */
interface FlowTodoRow {
  id: string;
  title: string;
  from: string;
  time: string;
  /** 紧急程度档位：'' 不显标签，urgent 预警橙「紧急」，very_urgent 红色「非常紧急」 */
  urgency: UrgencyTag;
  /** 行首类型点颜色，按一级 tab 固定（办理绿 / 办结蓝 / 抄送紫） */
  color: string;
  /** instanceId 或 definitionId 缺失的脏数据不可点，否则会打开空白的 form-detail */
  canOpen: boolean;
  /** 原行数据，点击时按审批页 handleView 的字段口径拼跳转 URL */
  raw: FlowApprovalData;
}

/** 一级 tab → 取数接口（无关键词，pageSize/ userId 由 tableFlowData 内部 buildTaskQuery 统一带上） */
const FLOW_TAB_FETCHER: Record<TodoReadFilter, () => Promise<FlowApprovalData[]>> = {
  todo: () => fetchTodoList(),
  read: () => fetchDoneList(),
  notify: () => fetchCCList()
};

/** 一级 tab → /workflow/task/counts 的角标字段（与审批页 tab 角标同源同字段） */
const FLOW_TAB_COUNT_KEY: Record<TodoReadFilter, 'todoCount' | 'doneCount' | 'ccCount'> = {
  todo: 'todoCount',
  read: 'doneCount',
  notify: 'ccCount'
};

/** 一级 tab → 行首类型点颜色 */
const FLOW_TAB_DOT: Record<TodoReadFilter, string> = {
  todo: '#07c160',
  read: '#3B82F6',
  notify: '#8B5CF6'
};

/**
 * 时间列：当天只显「HH:mm」，当年显「MM-DD HH:mm」，跨年显完整日期。
 * 用 dayjs 而非 new Date —— 后端返回的是 "yyyy-MM-dd HH:mm:ss"，Safari 直接解析会得到 Invalid Date。
 */
function formatFlowTime(raw?: string): string {
  if (!raw) return '';
  const d = dayjs(raw);
  if (!d.isValid()) return '';
  const now = dayjs();
  if (d.isSame(now, 'day')) return d.format('HH:mm');
  return d.format(d.isSame(now, 'year') ? 'MM-DD HH:mm' : 'YYYY-MM-DD');
}

/**
 * 20261112-chenweihua：行内紧急标签的档位。
 * 之前只有一个 urgent 布尔，「紧急」和「非常紧急」都被压成同一个红「紧急」标签，
 * 现在保留原始档位，文案与颜色都分两级（与审批页 urgencyMap 同口径：紧急=warning、非常紧急=error）。
 */
type UrgencyTag = '' | 'urgent' | 'very_urgent';

/**
 * 后端 urgency 经 tableFlowData 归一化后类型仍是 string，这里只收会显标签的两档；
 * general / 空值 / 脏数据一律归为 ''，避免把「一般」也标成紧急。
 */
function toUrgencyTag(raw?: string): UrgencyTag {
  return raw === 'urgent' || raw === 'very_urgent' ? raw : '';
}

/** 审批行 → 工作台行（标题/来源的兜底链与审批页「业务标题」「申请人」两列保持一致） */
function toFlowTodoRow(t: FlowApprovalData, tab: TodoReadFilter): FlowTodoRow {
  const instanceId = t.instanceId || t.dataId || '';
  return {
    id: t.id || `${instanceId}_${t.definitionId ?? ''}`,
    title: t.businessTitle || t.title || t.definitionName || '-',
    from: t.starterName || t.starter || t.userName || '',
    time: formatFlowTime(t.createTime),
    urgency: toUrgencyTag(t.urgency),
    color: FLOW_TAB_DOT[tab],
    canOpen: Boolean(instanceId) && Boolean(t.definitionId),
    raw: t
  };
}

/**
 * 三个 tab 的行数据一次性全量拉、按 tab 分桶缓存：
 * 切 tab 只换「读哪个桶」，不再发请求，反复切换零延迟；每条请求写自己的桶，
 * 天然没有「慢响应覆盖新 tab 列表」的竞态，故无需额外的请求序号比对。
 */
const flowRowsCache = ref<Partial<Record<TodoReadFilter, FlowTodoRow[]>>>({});
/** 当前一级 tab 的列表（唯一渲染源） */
const flowTodoList = computed(() => flowRowsCache.value[todoReadFilter.value] || []);
/** 一级 tab 角标数量（来自 /workflow/task/counts，与审批页一致） */
const flowTabCounts = ref<Record<TodoReadFilter, number>>({ todo: 0, read: 0, notify: 0 });

/** 顶部问候/轮播/统计处的「待办 N 项」= 真实「待我办理」数（20261106-T6：原取演示 todoList 长度） */
const pendingCount = computed(() => flowTabCounts.value.todo);

/**
 * 待办占比饼图的三类归属数（20261106-T6：与角标同一次 /workflow/task/counts 请求取齐）：
 *   created=我新建 → myApplyCount（我的申请）  handle=我办理（待我处理）→ todoCount  cc=抄送我的 → ccCount
 */
const todoOriginCounts = ref<Record<TodoOrigin, number>>({ created: 0, handle: 0, cc: 0 });

async function loadFlowTodos(tab: TodoReadFilter) {
  if (flowRowsCache.value[tab]) return;
  try {
    const list = await FLOW_TAB_FETCHER[tab]();
    flowRowsCache.value = { ...flowRowsCache.value, [tab]: list.map(t => toFlowTodoRow(t, tab)) };
  } catch (err) {
    console.error('[Workbench] 流程任务加载失败:', err);
  }
}

/** 一次请求拿齐角标与饼图归属数（counts 接口本身就聚合了全部 tab，不必按 tab 发多次） */
async function loadFlowTabCounts() {
  const userId = authStore.userInfo?.user?.userId;
  try {
    const { data, error } = await fetchApprovalCounts(userId ? String(userId) : undefined);
    if (error || !data) return;
    flowTabCounts.value = {
      todo: Number(data[FLOW_TAB_COUNT_KEY.todo]) || 0,
      read: Number(data[FLOW_TAB_COUNT_KEY.read]) || 0,
      notify: Number(data[FLOW_TAB_COUNT_KEY.notify]) || 0
    };
    todoOriginCounts.value = {
      created: Number(data.myApplyCount) || 0,
      handle: Number(data.todoCount) || 0,
      cc: Number(data.ccCount) || 0
    };
  } catch (err) {
    console.error('[Workbench] 流程任务角标加载失败:', err);
  }
}

/** 首次切到某个一级 tab 时才拉该 tab 的数据（已缓存则直接命中） */
watch(todoReadFilter, tab => loadFlowTodos(tab));

/**
 * 点标题 = 审批页对应 tab 的行内按钮。
 * URL 拼接规则与 approval/index.vue 的 handleView 完全一致：form-detail/{instanceId}/{definitionId}
 * + instanceId/procId/stepId/taskId 四个 query；只有【待我办理】是可办理态（不带 view=true），
 * 已办、抄送都以只读查看态打开。
 */
function openFlowDetail(row: FlowTodoRow) {
  if (!row.canOpen) return;
  const instanceId = row.raw.instanceId || row.raw.dataId;
  const definitionId = row.raw.definitionId || '';
  const query = new URLSearchParams({
    instanceId,
    procId: definitionId,
    stepId: row.raw.stepId || '',
    taskId: row.raw.taskId || ''
  });
  if (todoReadFilter.value !== 'todo') query.set('view', 'true');
  window.open(
    `${window.location.origin}/workflow/form-detail/${encodeURIComponent(instanceId)}/${encodeURIComponent(definitionId)}?${query}`,
    '_blank'
  );
}

/**
 * 20261118-chenweihua：动态数据四张统计卡点击 → 新浏览器窗口打开对应页面。
 * 待办/已办/抄送三卡 → 审批中心 /workflow/workflow/approval 的同名 tab，
 * ?tab=todo/done/cc 由 approval/index.vue 的 applyRouteQuery 原生支持（setup 阶段消费，首屏即落在目标 tab）；
 * 消息卡 → 消息中心 /notification/notification。
 * 拼法与 rili-calendar 跳审批中心完全一致：origin + 路径 + window.open(_blank)；
 * 新窗口首次加载没有应用内导航标记，base-layout 自动走全屏无框架模式，无需额外 _full/_nav 参数。
 */
function openStatCard(path: string) {
  window.open(`${window.location.origin}${path}`, '_blank');
}

/* ──────────── 待办占比饼图（日历卡片下方）：我新建 / 我办理 / 抄送我的 ──────────── */

/** 三种归属维度的展示元数据（label + 配色，与设计稿一致） */
const todoOriginMeta: Record<TodoOrigin, { label: string; color: string }> = {
  created: { label: $t('wecom.todoCreated'), color: '#07c160' },
  handle: { label: $t('wecom.todoHandle'), color: '#3B82F6' },
  cc: { label: $t('wecom.todoCc'), color: '#F59E0B' }
};

/** 图例与扇区的固定顺序 */
const todoOriginOrder: TodoOrigin[] = ['created', 'handle', 'cc'];

/**
 * 饼图数据源（20261106-T6：改为 /workflow/task/counts 真实计数）：
 * 不跟随「待办/已办/抄送」一级 tab —— 一级 tab 是列表维度的切换，
 * 而三类归属要同时可见才有比例意义（否则默认停在「待办」时，抄送类恒为 0，橙色扇区永远不出现）。
 * 原「数据源」二级 tab（全部/人事系统/ERP/财务）为演示口径、后端无对应分类能力，已随本任务移除。
 */
const todoOriginPie = computed(() => {
  const counts = todoOriginCounts.value;
  const total = todoOriginOrder.reduce((sum, key) => sum + (counts[key] || 0), 0);
  const items = todoOriginOrder.map(key => {
    const value = counts[key] || 0;
    const meta = todoOriginMeta[key];
    return {
      key,
      label: meta.label,
      color: meta.color,
      value,
      percent: total ? Math.round((value / total) * 1000) / 10 : 0
    };
  });
  return { items, total };
});

/**
 * 饼图背景：按占比累积分段生成 conic-gradient。
 * 用 CSS 渐变而非 echarts —— 单卡小图无需引入实例/生命周期，且暗色主题下同样可读。
 */
const todoOriginPieBackground = computed(() => {
  const { items, total } = todoOriginPie.value;
  if (!total) return 'var(--fill-2)';
  let acc = 0;
  const stops = items
    .filter(item => item.value > 0)
    .map(item => {
      const start = acc;
      acc += (item.value / total) * 100;
      return `${item.color} ${start.toFixed(2)}% ${acc.toFixed(2)}%`;
    });
  return `conic-gradient(from -90deg, ${stops.join(', ')})`;
});

function selectDay(day: number) {
  if (!day) return;
  selectedDay.value = day;
}

function prevMonth() {
  calDate.value = new Date(calYear.value, calMonth.value - 1);
  selectedDay.value = 1;
}
function nextMonth() {
  calDate.value = new Date(calYear.value, calMonth.value + 1);
  selectedDay.value = 1;
}

/**
 * 「更多」→ 在新浏览器窗口打开「日程管理」复刻页 /rili-calendar。
 * /rili-calendar 是 layout.blank 常量路由（免登录、无系统导航框架），
 * 与本模块 wecom-services.vue 打开 /wecom/training 的方式一致：
 * 用 window.location.origin 拼绝对路径 + window.open(_blank, noopener,noreferrer)。
 */
function openRiliCalendar() {
  const url = `${window.location.origin}/rili-calendar`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/* ── 信息栏目（工作台设置勾选的「业务类型=信息」分类；tab=分类名，列表=分类下文章） ──
 * 20261105-chenweihua：原「通知公告/重要信息」静态演示列表改为 /fe/info-c/article/page 动态取数，
 * tab 的 key 即应用分类 id（Long → String 归一化）。
 * 20261106：tab 角标原来是「该栏目已发布文章总数」，且只在切到该 tab 时才赋值，
 * 未选中的栏目永远是 0。角标语义改成当前用户在该栏目的未读文章数，
 * 由 /fe/info-c/interact/column-counts 一次性取全部栏目，与选中哪个 tab 无关。 */
/** 信息栏目 tab（key=分类 id，label=分类名，unread=该栏目未读文章数，icon=分类图标编码） */
const noticeColumnTabs = ref<{ key: string; label: string; unread: number; icon: string }[]>([]);
/** 当前激活的信息栏目 tab（分类 id 字符串，空串=未配置栏目） */
const activeNoticeTab = ref<string>('');
/** 栏目 tab 切换（仅切 key，文章由 watch 统一加载，避免重复请求） */
const onNoticeTabChange = (key: string) => {
  activeNoticeTab.value = key;
};

/** 栏目文章行（text=标题，date=发布日期，unread=当前用户未读） */
interface NoticeRow {
  id: string;
  text: string;
  date: string;
  unread: boolean;
}

/** 当前栏目文章列表（最多展示 8 条） */
const activeNoticeList = ref<NoticeRow[]>([]);

/**
 * 打开信息模块页面（详情 / 信息中心列表）。
 *
 * 工作台有两种宿主，跳转方式必须区分：
 *  - /wecom/workbench 独立路由页（layout.base）→ 同标签 router.push，
 *    顶部标签栏会并排出一个「信息详情」tab，与 /info/portal、/info/news/list 的口径一致；
 *  - /wecom 企业微信 SPA 内嵌（layout.blank）→ 不能 router.push，
 *    否则整个 SPA 会被后台框架页顶掉（左侧导航、子 Tab 全部消失），只能新标签页打开。
 */
function openInfoPage(path: string) {
  if (!path) return;
  if (route.name === 'wecom') {
    window.open(`${window.location.origin}${path}`, '_blank', 'noopener,noreferrer');
    return;
  }
  router.push(path);
}

function openNoticeDetail(id: string) {
  if (!id) return;
  openInfoPage(`/info/news/detail/${id}`);
}

/** 栏目 tab 行右侧「更多」→ 信息中心列表页 */
function openInfoColumn() {
  openInfoPage('/info/portal/column');
}

/**
 * 加载当前激活栏目的文章
 * 文章模型无独立发布时间字段，日期取 createTime（YYYY-MM-DD）
 */
async function loadNoticeArticles() {
  const col = noticeColumnTabs.value.find(t => t.key === activeNoticeTab.value);
  if (!col) {
    activeNoticeList.value = [];
    return;
  }
  try {
    const { data, error } = await fetchInfoArticlePage({
      queryType: 'portal',
      columnId: col.key,
      pageNo: 1,
      pageSize: 8
    });
    if (error) return;
    activeNoticeList.value = ((data?.list || []) as InfoArticle[]).map(a => ({
      id: String(a.id),
      text: a.articleTitle || '',
      date: (a.createTime || '').slice(0, 10),
      unread: !a.readFlag
    }));
  } catch (err) {
    console.error('[Workbench] 信息栏目文章加载失败:', err);
  }
}

/**
 * 一次取回全部信息栏目的未读数并写进各 tab 角标。
 * 接口返回的列名值经全局 Jackson 配置全是字符串，这里必须 Number 转换后再比较，
 * 否则 '0' > 0 为假但 '10' 这类字符串参与排序/比较时口径不稳。
 */
async function loadNoticeColumnUnread() {
  const ids = noticeColumnTabs.value.map(t => t.key);
  if (!ids.length) return;
  try {
    const { data, error } = await fetchInfoColumnCounts(ids.join(','));
    if (error) return;
    const unreadByColumn: Record<string, number> = {};
    (data || []).forEach(item => {
      unreadByColumn[String(item.columnId)] = Number(item.unRead) || 0;
    });
    noticeColumnTabs.value.forEach(t => {
      t.unread = unreadByColumn[t.key] ?? 0;
    });
  } catch (err) {
    console.error('[Workbench] 信息栏目未读数加载失败:', err);
  }
}

// 切换栏目即重新拉取该栏目文章
watch(activeNoticeTab, loadNoticeArticles);

/**
 * 通知公告卡片顶部轮播 slide
 * 20261105-chenweihua：数据全部来自【工作台设置-信息栏目】绑定的轮播图
 * （/portal/portal/carousel 的图片明细），删除原三帧「渐变底 + 静态文案」演示数据。
 * 未绑定 / 绑定的轮播没有图片 → noticeSlides 为空数组，模板整块轮播不渲染。
 */
type NoticeSlide = {
  /** 轮播图片地址（必填，无地址的明细项在取数时已过滤） */
  img: string;
  /** 图片跳转链接（轮播明细的 linkUrl，为空则图片不可点） */
  link?: string;
  /** 打开方式：'new' 新窗口，其余（'current'）当前窗口 —— 与 /portal/portal/carousel 配置口径一致 */
  openMode?: string;
  /** 图片说明（仅当该明细勾选「显示说明」且有说明文字时有值，叠加显示在图片底部） */
  text?: string;
};

/** 信息栏目卡片顶部轮播（空数组 = 不显示轮播） */
const noticeSlides = ref<NoticeSlide[]>([]);

/** 通知轮播当前索引 */
const noticeCarouselIndex = ref(0);
/** 通知轮播自动播放定时器句柄 */
let noticeCarouselTimer: ReturnType<typeof setInterval> | null = null;
/** 通知轮播自动播放间隔（毫秒） */
const NOTICE_CAROUSEL_INTERVAL = 4000;

/** 通知轮播切换：跳转到第 i 张（支持首尾循环） */
function noticeCarouselGo(i: number) {
  // 20261105-chenweihua：轮播可能一帧都没有（未绑定轮播图），len=0 时取模会得到 NaN，必须先短路
  const len = noticeSlides.value.length;
  if (!len) return;
  noticeCarouselIndex.value = ((i % len) + len) % len;
}
/** 通知轮播上一张 */
function noticeCarouselPrev() {
  noticeCarouselGo(noticeCarouselIndex.value - 1);
}
/** 通知轮播下一张 */
function noticeCarouselNext() {
  noticeCarouselGo(noticeCarouselIndex.value + 1);
}
/** 启动/重置通知轮播自动播放 */
function startNoticeCarousel() {
  stopNoticeCarousel();
  // 单帧（或未绑定）无需定时轮播，省掉一个空转的 interval
  if (noticeSlides.value.length < 2) return;
  noticeCarouselTimer = setInterval(() => noticeCarouselNext(), NOTICE_CAROUSEL_INTERVAL);
}
/** 停止通知轮播自动播放（鼠标移入卡片时暂停） */
function stopNoticeCarousel() {
  if (noticeCarouselTimer) {
    clearInterval(noticeCarouselTimer);
    noticeCarouselTimer = null;
  }
}

/* ── 搜索轮播卡片 ── */
/**
 * 轮播背景图列表（加载失败的张由 <img> 的 @error 实时剔除，不再全量预检）
 * 20261105-chenweihua：显式标注类型 —— 绑定轮播（后端 CarouselImage）的 id 可能是字符串主键，
 * 而默认静态图的 id 是数字，不写类型的话推断成 `{id:number}[]`，赋值真实轮播时报 TS2322。
 */
const carouselSlides = ref<{ id: number | string; img: string }[]>([
  { id: 1, img: '/png/1.jpg' },
  { id: 2, img: '/png/2.png' },
  { id: 3, img: '/png/3.png' }
]);
/** 当前轮播索引 */
const carouselIndex = ref(0);
/**
 * 首张背景图是否已加载成功。
 * 就绪前只给「当前张」绑定 src，其余张不渲染 <img>——CSS background 下
 * opacity:0 的图同样会立即下载，N 张图首屏并发正是这张卡片背景出图慢的主因；
 * 首张上屏后再后台预取其余，淡入淡出不受影响。
 */
const carouselRevealed = ref(false);
let carouselTimer: ReturnType<typeof setInterval> | null = null;

// 20261120-chenweihua：hotSearchTags 全文件（含 template）零引用，属死代码，删除以清 no-unused-vars

/** 搜索关键词 */
const searchKeyword = ref('');
/** 搜索历史（localStorage 持久化） */
const SEARCH_HISTORY_KEY = 'FLOWENGINE_SEARCH_HISTORY_V1';
const searchHistory = ref<string[]>([]);
/** 加载搜索历史 */
function loadSearchHistory() {
  try {
    const raw = localStorage.getItem(SEARCH_HISTORY_KEY);
    searchHistory.value = raw ? JSON.parse(raw) : [];
  } catch {
    searchHistory.value = [];
  }
}
/** 保存搜索历史 */
function saveSearchHistory() {
  localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(searchHistory.value));
}
/** 执行搜索 */
function executeSearch(keyword?: string) {
  const kw = (keyword ?? searchKeyword.value).trim();
  if (!kw) return;
  // 去重并插入到最前面
  searchHistory.value = [kw, ...searchHistory.value.filter(h => h !== kw)].slice(0, 8);
  saveSearchHistory();
  searchKeyword.value = kw;
}
/** 清空搜索历史 */
function clearSearchHistory() {
  searchHistory.value = [];
  saveSearchHistory();
}
/** 切换轮播 */
function switchCarousel(index: number) {
  carouselIndex.value = index;
}
/** 某张背景图加载失败：即时剔除并修正激活索引（替代原先 imageExists 全量预检） */
function dropCarouselSlide(idx: number) {
  carouselSlides.value.splice(idx, 1);
  // 删除激活位之前的张会让当前索引右偏，先左移跟随，再统一防越界
  if (idx < carouselIndex.value) carouselIndex.value -= 1;
  if (carouselIndex.value >= carouselSlides.value.length) carouselIndex.value = 0;
}
/** 统一补全图片地址：绝对地址原样，其余补根路径 */
function normalizeImg(url: string): string {
  if (!url) return '';
  if (/^https?:\/\//.test(url)) return url;
  return url.startsWith('/') ? url : `/${url}`;
}
/**
 * 加载轮播横幅绑定的轮播图（来自 /portal/portal/carousel）。
 * 轮播图空或接口失败时保持默认静态图不变。
 */
async function loadBoundCarouselSlides() {
  try {
    if (!wbConfig.value.searchCarousel || !wbConfig.value.carouselId) return;
    const detail = await fetchCarouselById(wbConfig.value.carouselId);
    const images = (detail?.images || []).filter(img => img?.imageUrl);
    if (images.length) {
      carouselSlides.value = images.map((img, i) => ({
        id: img.id ?? `b${Date.now()}-${i}`,
        img: normalizeImg(img.imageUrl)
      }));
    }
  } catch (error) {
    console.error('加载轮播横幅绑定轮播图失败，使用默认静态图', error);
  }
}

/**
 * 加载信息栏目卡片绑定的轮播图（来自 /portal/portal/carousel）。
 * 有绑定且该轮播有图片 → 渲染图片轮播；未绑定 / 无图片 / 拉取失败 → 帧列表为空，整块轮播不显示。
 */
async function loadBoundNoticeCarouselSlides() {
  // 20261105-chenweihua：卡片关闭或未绑定轮播图 → 帧列表清空，模板不再渲染轮播块
  // （原先未绑定时保留三帧静态渐变演示数据，现按要求彻底移除）
  const id = wbConfig.value.noticeCard ? wbConfig.value.noticeCarouselId : '';
  if (!id) {
    noticeSlides.value = [];
    return;
  }
  try {
    const detail = await fetchCarouselById(id);
    // 只保留有图片地址的明细，按后端返回顺序（已按 sortOrder 排好）轮播
    const images = (detail?.images || []).filter(img => img?.imageUrl);
    noticeSlides.value = images.map(img => ({
      img: normalizeImg(img.imageUrl ?? ''),
      link: img.linkUrl || undefined,
      openMode: img.openMode,
      text: img.showDescription && img.description ? img.description : undefined
    }));
    noticeCarouselIndex.value = 0;
  } catch (error) {
    console.error('加载信息栏目绑定轮播图失败，轮播不显示', error);
    noticeSlides.value = [];
  }
}

/**
 * 点击轮播帧跳转（20261105-chenweihua）：与 /portal/portal/carousel 预览、服务大厅横幅同一口径 ——
 * 配了链接就按「打开方式」跳（new=新窗口 / 其余=当前窗口），没配链接则图片不可点（不再弹演示提示）。
 */
function openNoticeSlide(slide: NoticeSlide) {
  if (!slide.link) return;
  // 20261112-chenweihua：link 来自后台轮播配置，javascript:/data: 载荷点击即执行，跳转前统一过协议白名单
  if (slide.openMode === 'new') {
    if (!safeOpenUrl(slide.link)) console.warn('链接不安全，已拦截', slide.link);
  } else {
    const safe = resolveSafeUrl(slide.link);
    if (safe) window.location.href = safe;
    else console.warn('链接不安全，已拦截', slide.link);
  }
}

// 20261120-chenweihua：prevCarousel/nextCarousel 全文件（含 template）零引用，轮播由定时器驱动，删除以清 no-unused-vars

/**
 * 20261118-chenweihua：/app-admin 应用（POST /sys/form/app/list）→ 卡片展示模型。
 * webIcon/appIcon 是应用管理上传的图片地址，与列表页 getImageUrl 同口径：
 * http(s)/data: 原样，其余统一补前导 / 成站内绝对路径，模板经 isImgIcon 走 <img>；
 * 无图标时兜底本地 grid 图标。应用模型无背景色字段，color 留空走卡片默认主色。
 */
function toAppView(a: AdminApp): AppView {
  const raw = a.webIcon || a.appIcon || '';
  const icon = raw && !/^(https?:|data:)/.test(raw) ? `/${raw.replace(/^\//, '')}` : raw;
  return {
    id: String(a.id ?? ''),
    name: a.appName || '',
    desc: a.appDescription || '',
    color: '',
    icon,
    iconName: 'grid',
    // 保留原始记录，点击时交给 utils/app-link 解析链接（与 wecom-apps、/app-admin「查看」同一套规则）
    link: a
  };
}

/** 图标是否为图片地址（http(s)://、站内绝对路径、data:image） */
function isImgIcon(icon?: string): boolean {
  return Boolean(icon) && /^(https?:\/\/|\/|data:image)/.test(icon);
}

/** 20261118-chenweihua：点击应用与 wecom-apps 独立页同规则——统一走 utils/app-link 新窗口打开，未配链接给同款提示 */
function openApp(app: AppView) {
  if (!openAppInNewWindow(app.link || {})) window.$message?.warning('应用未配置可访问的链接地址');
}

/**
 * 20261105-chenweihua：统一加载四个动态区块（依赖 wbConfig 已从后端加载完成）：
 * 1. GET 全量应用分类 → id→分类名映射（信息栏目 tab 标题回显）
 * 2. 20261118：一次拉取 /app-admin 应用列表 → id→应用映射（常用应用/系统应用共用）
 * 3. 信息栏目勾选的分类 → 生成 tabs 并加载默认栏目文章
 * 4. 常用资料勾选项 → 文件系统回查文件夹/文件信息（loadMaterials）
 */
async function loadDynamicSections() {
  const cfg = wbConfig.value;
  // 20261120-chenweihua：分类与应用列表两个请求互不依赖，由串行 await 改为并行发起，
  // 首屏少付一次接口往返。catch 保留原「打日志 + 跳过该区块」语义，失败返回 null 不影响另一路。
  const [classifyRes, appListRes] = await Promise.all([
    fetchGetAllAppClassifyList().catch(err => {
      console.error('[Workbench] 应用分类名称加载失败:', err);
      return null;
    }),
    fetchGetAppSimpleList().catch(err => {
      console.error('[Workbench] 应用列表加载失败:', err);
      return null;
    })
  ]);

  // 1. 分类名称 + 分类图标映射（图标在【应用分类-新增/编辑分类】配置，三种来源统一编码成单个字符串）
  if (classifyRes) {
    const { data, error } = classifyRes;
    if (!error && data) {
      const map: Record<string, string> = {};
      const iconMap: Record<string, string> = {};
      (data as AppClassify[]).forEach(c => {
        map[String(c.id)] = c.name || String(c.id);
        iconMap[String(c.id)] = c.icon || '';
      });
      categoryNameMap.value = map;
      categoryIconMap.value = iconMap;
    }
  }

  // 2. 20261118-chenweihua：一次拉取 /app-admin 应用列表建立 id→应用 映射（替代原逐分类请求）。
  //    /sys/form/app/list 通常返回裸数组，个别环境包成 { data: [] }，两种形态都兼容（与 wecom-apps 同口径）
  if (appListRes) {
    const { data, error } = appListRes;
    if (!error) {
      const inner = (data as { data?: unknown } | null)?.data;
      const arr = Array.isArray(data) ? data : inner;
      const list = (Array.isArray(arr) ? arr : []) as AdminApp[];
      const map: Record<string, AppView> = {};
      list.forEach(a => {
        if (a && a.id !== undefined && a.id !== null && a.appName) map[String(a.id)] = toAppView(a);
      });
      appById.value = map;
    }
  }

  // 3. 信息栏目 tabs（watch(activeNoticeTab) 不会在“值未变化”时触发，故首栏文章手动加载一次）
  const colIds = cfg.noticeColumns || [];
  noticeColumnTabs.value = colIds.map(id => ({
    key: id,
    label: categoryNameMap.value[id] || id,
    icon: categoryIconMap.value[id] || '',
    unread: 0
  }));
  if (!colIds.includes(activeNoticeTab.value)) activeNoticeTab.value = colIds[0] ?? '';
  loadNoticeArticles();
  // 角标取的是「当前用户在各栏目的未读数」，一次接口覆盖全部栏目，不随 tab 切换变化
  loadNoticeColumnUnread();

  // 4. 常用资料
  loadMaterials();

  // 5. 20261105-chenweihua：信息栏目轮播必须在 wbConfig 就绪后取（noticeCarouselId 来自后端配置），
  //    取到帧之后再启动自动播放；未绑定/无图片时帧列表为空，模板整块轮播不渲染
  await loadBoundNoticeCarouselSlides();
  startNoticeCarousel();
  // 20261109-chenweihua：流程任务与角标不依赖这些区块，改由 onMounted 并行发起 ——
  // 挂在末尾时，前面任何一个串行请求变慢都会把待办列表一起拖住。
}

onMounted(() => {
  // 20260910-问候副标题时钟：每秒刷新时分秒
  clockTimer = setInterval(() => {
    nowTimeText.value = formatTimeText();
  }, 1000);
  // 20261109-chenweihua：角标/饼图与工作台配置无关，挂载即发，和审批中心同一时刻取数
  loadFlowTabCounts();
  // 20261109-chenweihua：待办列表只依赖卡片开关，不能挂在动态区块那串 await 之后
  initWorkbenchConfig().then(config => {
    wbConfig.value = config;
    if (config.todoCalendarCard) loadFlowTodos(todoReadFilter.value);
    loadDynamicSections();
  });
  // 搜索轮播：5 秒自动切换（首图就绪前暂停，避免慢网络下切换落到还没下载的张上）
  carouselTimer = setInterval(() => {
    if (!carouselRevealed.value || carouselSlides.value.length < 2) return;
    carouselIndex.value = (carouselIndex.value + 1) % carouselSlides.value.length;
  }, 5000);
  // 轮播横幅：若已绑定轮播图则优先加载其图片（无绑定则直接用默认静态图）
  loadBoundCarouselSlides();
  // 加载搜索历史
  loadSearchHistory();
  // 天气/定位为外部接口，失败静默降级（weatherMeta 保持 null，对应 UI 自动隐藏）
  // 20260822-性能优化-登录后请求削峰：天气/定位是纯装饰信息（且 weather.ts 内部有
  // localStorage 缓存），不应参与登录后首屏的请求风暴，改为浏览器空闲时再发起
  const fetchWeatherWhenIdle = () => {
    fetchWeatherMeta().then(meta => {
      weatherMeta.value = meta;
    });
  };
  const win = window as unknown as {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => void;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(fetchWeatherWhenIdle, { timeout: 5000 });
  } else {
    setTimeout(fetchWeatherWhenIdle, 3000);
  }
});
onUnmounted(() => {
  stopNoticeCarousel();
  if (carouselTimer) clearInterval(carouselTimer);
  if (clockTimer) clearInterval(clockTimer);
});

// 20261120-chenweihua：typeLabels 全文件（含 template）零引用，类型文案已由一级 tab 承担，删除以清 no-unused-vars
// 20261105-chenweihua：原 todoTypeColors（演示数据按 type 取行首点颜色）已删 ——
// 待办列表换成流程真实数据后，类型点颜色由一级 tab 决定，见上方 FLOW_TAB_DOT。

/* ── 常用应用：勾选分类下所有应用的扁平列表（20261105-chenweihua 接口化），应用较多时分页显示 ── */
/** 每页显示的快捷应用数 */
const quickPageSize = 6;
/** 当前页码（从 1 开始） */
const quickCurrentPage = ref(1);
/** 卡片标题：只选 1 个应用时标题显示该应用名，多选/未选显示「常用入口」 */
const quickCardTitle = computed(() => {
  const ids = wbConfig.value.quickApps || [];
  return ids.length === 1 ? appById.value[ids[0]]?.name || $t('wecom.commonEntry') : $t('wecom.commonEntry');
});
/** 20261118-chenweihua：按设置顺序汇总所选应用（已删除的应用自动跳过） */
const visibleQuickApps = computed(() =>
  (wbConfig.value.quickApps || []).map(id => appById.value[id]).filter((a): a is AppView => Boolean(a))
);
/** 总页数 */
const quickTotalPages = computed(() => Math.max(1, Math.ceil(visibleQuickApps.value.length / quickPageSize)));
/** 当前页显示的快捷应用 */
const pagedQuickApps = computed(() => {
  const start = (quickCurrentPage.value - 1) * quickPageSize;
  return visibleQuickApps.value.slice(start, start + quickPageSize);
});
/** 上一页 */
function quickPrevPage() {
  // 20261120-chenweihua：独立语句自增/自减改 +=1/-=1，后缀取值未被使用，语义不变（no-plusplus）
  if (quickCurrentPage.value > 1) quickCurrentPage.value -= 1;
}
/** 下一页 */
function quickNextPage() {
  if (quickCurrentPage.value < quickTotalPages.value) quickCurrentPage.value += 1;
}

/* ── 常用资料 ── */
/** 资料视图模式：list=列表（默认）, grid=宫格；初始读取【工作台设置】中的默认布局配置 */
const materialViewMode = ref<'list' | 'grid'>(wbConfig.value.materialView || 'list');

/**
 * 资料展示行模型（由文件系统 FileListItem 映射而来）
 * 20261105-chenweihua：为「点击可钻取/可预览」补齐 fileId、isFolder、iconType 与原始项 ——
 * 工作台不再自己画一套线性图标，而是与文件系统共用 FileIcons，观感与行为都对齐文件管理页。
 */
interface MaterialRow {
  /** 列表 key：配置项 folder:<id>/file:<id>，文件夹内子项 child:<id>（同层 id 唯一即可） */
  id: string;
  /** 文件系统主键（Number 化后用于 fileChildren / openFilePreview） */
  fileId: number;
  name: string;
  /** 类型中文标签（已含 folder→文件夹 等映射，模板直接展示） */
  type: string;
  size: string;
  modifiedTime: string;
  /** 文件夹（含文库栏目 dir）：点击进入；文件：点击预览 */
  isFolder: boolean;
  /** 传给 FileIcons 的图标类型，与文件系统同一套归一化规则 */
  iconType: FileIconType;
  /** 原始项：预览要用的 fileHref / fileSize 都在上面 */
  raw: FileListItem;
}

/** 资料类型中文标签（后端 fileSuffix 归一化后查表，未知后缀直接显示大写后缀名） */
const materialTypeLabels: Record<string, string> = {
  folder: $t('wecom.typeFolder'),
  html: 'HTML',
  css: 'CSS',
  doc: $t('wecom.typeWord'),
  docx: $t('wecom.typeWord'),
  xls: 'EXCEL',
  xlsx: 'EXCEL',
  pdf: 'PDF'
};

/**
 * 后缀 → FileIcons 图标类型。
 * 20261105-chenweihua：后端的 fileType 不一定等于 FileIconKey（历史数据可能是后缀、也可能为空），
 * 先按 fileType 走 normalizeFileIcon，落不到具体类型再按后缀推断，与文件选择器 FileSelector 的判定口径一致。
 */
const SUFFIX_ICON: Record<string, FileIconType> = {
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  gif: 'image',
  webp: 'image',
  bmp: 'image',
  svg: 'image',
  mp4: 'video',
  avi: 'video',
  mov: 'video',
  mkv: 'video',
  mp3: 'audio',
  wav: 'audio',
  flac: 'audio',
  m4a: 'audio',
  pdf: 'pdf',
  doc: 'word',
  docx: 'word',
  rtf: 'word',
  xls: 'excel',
  xlsx: 'excel',
  csv: 'excel',
  ppt: 'ppt',
  pptx: 'ppt',
  txt: 'text',
  md: 'text',
  log: 'text',
  zip: 'zip',
  rar: 'zip',
  '7z': 'zip',
  tar: 'zip',
  gz: 'zip'
};

/** 取小写、去前置点号的后缀 */
function fileSuffixOf(item: FileListItem): string {
  return (item.fileSuffix || '').toLowerCase().replace(/^\./, '');
}

/** 文件夹（含文库栏目）判定：配置 key 前缀优先，其次后端 fileType */
function isFolderItem(item: FileListItem, key: string): boolean {
  return key.startsWith('folder:') || item.fileType === 'folder' || item.fileType === 'dir';
}

/** 图标类型：文件夹恒 folder；文件先按 fileType 归一化，落不到再按后缀推断 */
function resolveMaterialIcon(item: FileListItem, folder: boolean): FileIconType {
  if (folder) return 'folder';
  const byType = normalizeFileIcon(item.fileType ?? '');
  // normalizeFileIcon 未命中统一回落 'file'，此时才有必要再查后缀表
  if (byType !== 'file') return byType;
  return SUFFIX_ICON[fileSuffixOf(item)] ?? 'file';
}

/** 文件大小（字节）→ 展示文本；未知/文件夹显示占位 */
function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return '--';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** FileListItem → 资料展示行（folder:<id>/file:<id> 复合 key 与配置存储格式一致） */
function toMaterialRow(item: FileListItem, key: string): MaterialRow {
  const folder = isFolderItem(item, key);
  const ext = folder ? 'folder' : fileSuffixOf(item);
  return {
    id: key,
    fileId: Number(item.id),
    name: item.fileName || '',
    type: materialTypeLabels[ext] || (ext ? ext.toUpperCase() : 'FILE'),
    size: folder ? '--' : formatFileSize(item.fileSize),
    modifiedTime: item.updateTime || item.createTime || '',
    isFolder: folder,
    iconType: resolveMaterialIcon(item, folder),
    raw: item
  };
}

/** 资料列表（异步从文件系统解析配置勾选的 folder:<id>/file:<id>，加载前/失败为空列表） */
const visibleMaterialList = ref<MaterialRow[]>([]);

/** 单次从文件系统取条目的上限（配置回查与目录钻取共用；工作台卡片一屏最多 7 条，取满即前端分页） */
const MATERIAL_CHILD_PAGE_SIZE = 200;

/**
 * 20261105-chenweihua：目录钻取栈 —— 空数组表示在「配置勾选的资料」这一层，
 * 非空表示已进入文件夹，栈顶缓存该层条目（回跳直接复用，不重复请求文件系统）。
 * 面包屑「常用资料」固定为第 0 层，点击即清空栈。
 */
interface MaterialCrumb {
  id: number;
  name: string;
  rows: MaterialRow[];
}
const materialCrumbs = ref<MaterialCrumb[]>([]);
/** 钻取请求进行中：防连点重复进同一目录 */
const materialLoading = ref(false);
/** 当前层数据源：钻取中取栈顶目录，否则取配置解析出的资料列表 */
const materialSource = computed<MaterialRow[]>(() => {
  const stack = materialCrumbs.value;
  return stack.length ? stack[stack.length - 1].rows : visibleMaterialList.value;
});

/** 分页：每页显示条数 */
const materialPageSize = 7;
/** 当前页码（从 1 开始） */
const materialCurrentPage = ref(1);
/** 总页数 */
const materialTotalPages = computed(() => Math.max(1, Math.ceil(materialSource.value.length / materialPageSize)));
/** 当前页显示的资料项 */
const pagedMaterialList = computed(() => {
  const start = (materialCurrentPage.value - 1) * materialPageSize;
  return materialSource.value.slice(start, start + materialPageSize);
});

/**
 * 20261105-chenweihua：按配置解析常用资料。
 * 勾选值形如 folder:<id> / file:<id>，需在文件系统里回查名称等信息；
 * 文件清单取第一页大分页（工作台展示上限极低，超出的旧配置项自然回查不到、不渲染）。
 */
async function loadMaterials() {
  const keys = wbConfig.value.materials || [];
  // 配置变更即退出钻取中的目录，回到「常用资料」这一层
  materialCrumbs.value = [];
  materialCurrentPage.value = 1;
  if (!keys.length) {
    visibleMaterialList.value = [];
    return;
  }
  try {
    const [folderRes, fileRes] = await Promise.all([
      fileFolders(),
      fileList({ pageNo: 1, pageSize: MATERIAL_CHILD_PAGE_SIZE })
    ]);
    const byKey = new Map<string, FileListItem>();
    ((folderRes.data || []) as FolderItem[]).forEach(f => byKey.set(`folder:${f.id}`, f as FileListItem));
    ((fileRes.data?.list || []) as FileListItem[]).forEach(f => {
      if (f.fileType !== 'folder' && f.fileType !== 'dir') byKey.set(`file:${f.id}`, f);
    });
    visibleMaterialList.value = keys.filter(k => byKey.has(k)).map(k => toMaterialRow(byKey.get(k)!, k));
  } catch (err) {
    console.error('[Workbench] 常用资料加载失败:', err);
  }
}

/** 进入文件夹（fileChildren 与文件管理页同一接口，一页取满目录内全部条目再前端分页） */
async function enterMaterialFolder(row: MaterialRow) {
  if (materialLoading.value) return;
  materialLoading.value = true;
  try {
    const { data } = await fileChildren(row.fileId, '0', 1, MATERIAL_CHILD_PAGE_SIZE);
    const rows = ((data?.list || []) as FileListItem[]).map(f => toMaterialRow(f, `child:${f.id}`));
    materialCrumbs.value = [...materialCrumbs.value, { id: row.fileId, name: row.name, rows }];
    materialCurrentPage.value = 1;
  } catch (err) {
    console.error('[Workbench] 资料目录加载失败:', err);
  } finally {
    materialLoading.value = false;
  }
}

/** 资料条点击：文件夹→进入下一级，文件→与文件系统同款预览（openFilePreview） */
function openMaterial(row: MaterialRow) {
  if (row.isFolder) {
    enterMaterialFolder(row);
    return;
  }
  openFilePreview({
    fileId: row.fileId,
    fileName: row.name,
    fileHref: row.raw.fileHref || '',
    fileSize: row.raw.fileSize ?? null
  });
}

/** 面包屑跳转：index=-1 回到「常用资料」配置层，否则截断到第 index 层 */
function goMaterialCrumb(index: number) {
  // 末级就是当前所在目录，模板上虽仍可点，这里短路掉，避免重复拉同一级数据
  if (index >= materialCrumbs.value.length - 1) return;
  materialCrumbs.value = index < 0 ? [] : materialCrumbs.value.slice(0, index + 1);
  materialCurrentPage.value = 1;
}
/** 上一页 */
function materialPrevPage() {
  // 20261120-chenweihua：独立语句自增/自减改 +=1/-=1，后缀取值未被使用，语义不变（no-plusplus）
  if (materialCurrentPage.value > 1) materialCurrentPage.value -= 1;
}
/** 下一页 */
function materialNextPage() {
  if (materialCurrentPage.value < materialTotalPages.value) materialCurrentPage.value += 1;
}
</script>

<template>
  <div class="wecom-workbench" :class="{ 'no-banner': !wbConfig.banner }">
    <!-- 20261002-chenweihua：外层条件放宽为「两个开关任一开启」，让白色横幅与搜索轮播互不影响（template 不产生真实节点，.workbench-top-cards 仍是 .wecom-workbench 的直接子元素） -->
    <template v-if="wbConfig.whiteBanner || wbConfig.searchCarousel">
      <!-- ═══ 白色横幅（受工作台设置-白色横幅控制）：轮播上方独立白色问候卡，底色可配 ═══ -->
      <div v-if="wbConfig.whiteBanner" class="workbench-top-cards" :style="whiteBannerStyle">
        <!-- 风格A：问候 + 三个统计（待办/待阅/通知） -->
        <div class="greet-card">
          <div class="greet-info">
            <h2 class="greet-title">
              <span class="greet-word">{{ greetWord }}</span>
              <span class="greet-user">{{ userName }}</span>
              <span class="greet-welcome">{{ $t('wecom.welcomeBack') }}</span>
            </h2>
            <p class="greet-sub">
              {{ $t('wecom.greetSub', { date: fullTodayText, time: nowTimeText, n: pendingCount }) }}
            </p>
          </div>
          <div class="greet-stats">
            <div class="greet-stat">
              <span class="greet-stat-icon" style="background: rgb(24 144 255 / 14%)">
                <WecomIcon name="clipboard-check" :size="20" color="#1890FF" />
              </span>
              <div class="greet-stat-body">
                <span class="greet-stat-num">{{ pendingCount }}</span>
                <span class="greet-stat-label">{{ $t('wecom.statTodo') }}</span>
              </div>
            </div>
            <div class="greet-stat">
              <span class="greet-stat-icon" style="background: rgb(82 196 26 / 14%)">
                <WecomIcon name="book-open" :size="20" color="#52C41A" />
              </span>
              <div class="greet-stat-body">
                <span class="greet-stat-num">3</span>
                <span class="greet-stat-label">{{ $t('wecom.statToRead') }}</span>
              </div>
            </div>
            <div class="greet-stat">
              <span class="greet-stat-icon" style="background: rgb(250 140 22 / 14%)">
                <WecomIcon name="bell" :size="20" color="#FA8C16" />
              </span>
              <div class="greet-stat-body">
                <span class="greet-stat-num">5</span>
                <span class="greet-stat-label">{{ $t('wecom.statNotice') }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══ 搜索轮播（受工作台设置-轮播横幅控制）：默认静态头部轮播 ═══ -->
      <div v-if="wbConfig.searchCarousel" class="search-carousel">
        <!-- 轮播背景图 -->
        <div class="carousel-slides">
          <div
            v-for="(slide, idx) in carouselSlides"
            :key="slide.id"
            class="carousel-slide"
            :class="{ active: idx === carouselIndex }"
          >
            <!--
              用 <img> 而非 CSS background：background-image 无法控制下载时机与优先级，
              opacity:0 的张首屏也会并发下载（本卡片出图慢的根因）。
              首图就绪前只渲染当前张；就绪后其余张以 low 优先级后台预取。
            -->
            <img
              v-if="idx === carouselIndex || carouselRevealed"
              :src="slide.img"
              class="carousel-img"
              :fetchpriority="idx === 0 ? 'high' : 'low'"
              decoding="async"
              alt=""
              @load="carouselRevealed = true"
              @error="dropCarouselSlide(idx)"
            />
          </div>
        </div>
        <!-- 半透明遮罩（确保文字可读性） -->
        <div class="carousel-overlay"></div>

        <!-- 内容层：左侧问候 + 日期天气 + 搜索，右侧动态数据（与 banner-stats 一致） -->
        <div class="carousel-content">
          <!-- 左侧：问候 + 日期天气（与 banner 内容一致） -->
          <div class="carousel-main">
            <h2 class="carousel-title">
              <span class="carousel-greet">{{ greetWord }}</span>
              <span class="carousel-user">{{ userName }}</span>
              <span class="carousel-welcome">{{ $t('wecom.welcomeBack') }}</span>
              <!-- 20261126-chenweihua：今日待办可点，新窗口打开审批中心待办 tab（与下方待办事项卡同一入口） -->
              <span class="carousel-todo" @click="openStatCard('/workflow/workflow/approval?tab=todo')">
                {{ $t('wecom.todayTodos', { n: pendingCount }) }}
              </span>
            </h2>
            <div class="carousel-meta">
              <span class="carousel-badge">
                <WecomIcon name="calendar" :size="11" color="rgba(255,255,255,0.9)" />
                <span>{{ todayText }}</span>
              </span>
              <template v-if="weatherMeta">
                <span class="carousel-badge">
                  <WecomIcon :name="weatherMeta.icon" :size="11" color="rgba(255,255,255,0.9)" />
                  <span>{{ weatherMeta.weather }} {{ weatherMeta.temp }}°</span>
                </span>
                <span class="carousel-badge">
                  <WecomIcon name="pin" :size="11" color="rgba(255,255,255,0.9)" />
                  <span>{{ weatherMeta.place }}</span>
                </span>
              </template>
            </div>

            <!-- 搜索框 -->
            <div class="search-bar">
              <WecomIcon name="search" :size="16" color="rgb(var(--text-3))" />
              <input
                v-model="searchKeyword"
                class="search-input"
                type="text"
                :placeholder="$t('wecom.searchKeywordPlaceholder')"
                @keyup.enter="executeSearch()"
              />
              <button class="search-btn" @click="executeSearch()">{{ $t('common.search') }}</button>
            </div>

            <!-- 搜索历史 -->
            <div v-if="searchHistory.length > 0" class="search-history">
              <span class="search-tags-label">{{ $t('wecom.searchHistory') }}</span>
              <span
                v-for="h in searchHistory"
                :key="h"
                class="search-tag search-tag-history"
                role="button"
                tabindex="0"
                @click="executeSearch(h)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ h }}
              </span>
              <span
                class="search-history-clear"
                role="button"
                tabindex="0"
                @click="clearSearchHistory"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                {{ $t('common.clear') }}
              </span>
            </div>
          </div>

          <!-- 右侧：动态数据（与 banner-stats 一致） -->
          <!-- 20261126-chenweihua：三个数据块可点，与下方统计卡同口径——待办→审批待办、待阅→抄送、通知→消息中心，均新窗口打开 -->
          <div class="carousel-stats">
            <div class="carousel-stat-item" @click="openStatCard('/workflow/workflow/approval?tab=todo')">
              <span class="carousel-stat-num">{{ pendingCount }}</span>
              <span class="carousel-stat-label">{{ $t('wecom.statTodo') }}</span>
            </div>
            <div class="carousel-stat-divider"></div>
            <div class="carousel-stat-item" @click="openStatCard('/workflow/workflow/approval?tab=cc')">
              <span class="carousel-stat-num">3</span>
              <span class="carousel-stat-label">{{ $t('wecom.statToRead') }}</span>
            </div>
            <div class="carousel-stat-divider"></div>
            <div class="carousel-stat-item" @click="openStatCard('/notification/notification')">
              <span class="carousel-stat-num">5</span>
              <span class="carousel-stat-label">{{ $t('wecom.statNotice') }}</span>
            </div>
          </div>
        </div>

        <!-- 底部指示点（仅一张图时隐藏） -->
        <div v-if="carouselSlides.length > 1" class="carousel-dots">
          <span
            v-for="(slide, idx) in carouselSlides"
            :key="slide.id"
            class="carousel-dot"
            :class="{ active: idx === carouselIndex }"
            role="button"
            tabindex="0"
            @click="switchCarousel(idx)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          ></span>
        </div>
      </div>
    </template>

    <!-- ═══ 纯色横幅（受工作台设置-顶部Banner控制）：默认静态问候横幅 ═══ -->
    <template v-if="wbConfig.banner">
      <div class="banner-wrap">
        <div class="banner" :style="bannerStyle">
          <div class="banner-left">
            <h2 class="banner-title">
              <span class="banner-title-main">{{ greetWord }}</span>
              <span class="banner-title-name">{{ userName }}</span>
              <span class="banner-title-end">{{ $t('wecom.welcomeBack') }}</span>
              <span class="banner-subtitle-inline">{{ $t('wecom.todayTodos', { n: pendingCount }) }}</span>
            </h2>
            <div class="banner-meta">
              <span class="banner-badge">
                <WecomIcon name="calendar" :size="11" color="rgba(255,255,255,0.9)" />
                <span>{{ todayText }}</span>
              </span>
              <template v-if="weatherMeta">
                <span class="banner-badge">
                  <WecomIcon :name="weatherMeta.icon" :size="11" color="rgba(255,255,255,0.9)" />
                  <span>{{ weatherMeta.weather }} {{ weatherMeta.temp }}°</span>
                </span>
                <span class="banner-badge">
                  <WecomIcon name="pin" :size="11" color="rgba(255,255,255,0.9)" />
                  <span>{{ weatherMeta.place }}</span>
                </span>
              </template>
            </div>
          </div>
          <div class="banner-stats">
            <div class="stat-item">
              <span class="stat-num">{{ pendingCount }}</span>
              <span class="stat-label">{{ $t('wecom.statTodo') }}</span>
            </div>
            <div class="stat-divider"></div>
            <div class="stat-item">
              <span class="stat-num">3</span>
              <span class="stat-label">{{ $t('wecom.statMeeting') }}</span>
            </div>
            <div class="stat-divider"></div>
            <div class="stat-item">
              <span class="stat-num">5</span>
              <span class="stat-label">{{ $t('wecom.statMessage') }}</span>
            </div>
          </div>
          <div class="banner-overlay-right"></div>
        </div>
      </div>
    </template>

    <!-- ═══ 工作台主体：默认静态两栏布局（左：动态数据/待办/日历；右：信息栏目/常用入口） ═══ -->
    <div class="workbench-body" :class="{ 'stat-row-off': !wbConfig.statCards }">
      <div class="workbench-cols">
        <div class="wb-col wb-col-main">
          <!-- 动态数据（统计卡片） -->
          <div v-if="wbConfig.statCards" class="wb-card-slot wb-slot-stat">
            <div class="stat-cards-row">
              <!-- 20261118-chenweihua：四张统计卡可点击，新浏览器窗口打开对应页面（openStatCard） -->
              <!--
 20261119-chenweihua：四个图标换成一眼能读出语义的形状（都取自现有 icons.ts，不新增 SVG）：
                   待办=空勾选框清单 list-todo（原 list-checks 只是三条横线，和消息列表分不清）、
                   已办=方框大勾 check-double（与待办的空框形成"未办/已办"对照）、
                   抄送=信封 mail（抄送即 CC，纸飞机更像"发送"）、消息=喇叭 megaphone（通知广播）。
-->
              <div class="stat-card-item" @click="openStatCard('/workflow/workflow/approval?tab=todo')">
                <div class="stat-card-icon" style="background: #e3f2fd">
                  <WecomIcon name="list-todo" :size="18" color="#2196F3" />
                </div>
                <div class="stat-card-info">
                  <span class="stat-card-num">12</span>
                  <span class="stat-card-label">{{ $t('wecom.statTodoItem') }}</span>
                </div>
              </div>
              <div class="stat-card-item" @click="openStatCard('/workflow/workflow/approval?tab=done')">
                <div
                  class="stat-card-icon"
                  style="background: color-mix(in srgb, rgb(var(--primary-color)) 10%, var(--mix-base))"
                >
                  <WecomIcon name="check-double" :size="18" color="rgb(var(--primary-color))" />
                </div>
                <div class="stat-card-info">
                  <span class="stat-card-num">86</span>
                  <span class="stat-card-label">{{ $t('wecom.statDoneItem') }}</span>
                </div>
              </div>
              <div class="stat-card-item" @click="openStatCard('/workflow/workflow/approval?tab=cc')">
                <div class="stat-card-icon" style="background: #ede7f6">
                  <WecomIcon name="mail" :size="18" color="#8B5CF6" />
                </div>
                <div class="stat-card-info">
                  <span class="stat-card-num">24</span>
                  <span class="stat-card-label">{{ $t('wecom.statCcMessage') }}</span>
                </div>
              </div>
              <div class="stat-card-item" @click="openStatCard('/notification/notification')">
                <div class="stat-card-icon" style="background: #fce4ec">
                  <WecomIcon name="megaphone" :size="18" color="#E91E63" />
                </div>
                <div class="stat-card-info">
                  <span class="stat-card-num">5</span>
                  <span class="stat-card-label">{{ $t('wecom.statMessage') }}</span>
                </div>
              </div>
            </div>
          </div>

          <!--
            20261013-日历 + 待办合并卡片：
            原来「待办数据」独立成卡、「日历事项」卡片右侧是「N日事项」面板，
            现按设计稿合并为一张卡 —— 左栏是日历（标题/月份导航/筛选/网格/占比饼图），
            右栏是待办（待办-待阅-通知 tabs、数据源 tabs、列表）。
            设置页也只保留一个开关 `todoCalendarCard`（原 todoCard + calendarCard 已合并）。
          -->
          <div v-if="wbConfig.todoCalendarCard" class="wb-card-slot wb-slot-calendar">
            <div class="main-card calendar-todo-card">
              <div class="cal-todo-body">
                <!-- 左栏：日历 + 占比饼图 -->
                <div class="cal-side">
                  <div class="cal-side-head">
                    <!-- 单行放不下时去掉「日历」二字，仅保留日历图标；title 保留「日历」语义与悬浮提示 -->
                    <h3 class="card-title" :title="$t('wecom.calendar')">
                      <WecomIcon name="calendar" :size="14" color="rgb(var(--primary-color))" />
                    </h3>
                    <div class="cal-nav">
                      <button class="cal-nav-btn" :title="$t('wecom.prevMonth')" @click="prevMonth">
                        <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-3))" />
                      </button>
                      <span class="cal-nav-label">
                        {{ $t('wecom.calNavLabel', { year: calYear, month: calMonth + 1 }) }}
                      </span>
                      <button class="cal-nav-btn" :title="$t('wecom.nextMonth')" @click="nextMonth">
                        <WecomIcon name="chevron-right" :size="14" color="rgb(var(--text-3))" />
                      </button>
                    </div>
                    <!-- 20261022：「更多」作为 .cal-side-head 直接子元素，靠 margin-left:auto 居右；点击在新窗口打开 /rili-calendar -->
                    <button class="cal-more-btn" :title="$t('wecom.openCalendarTip')" @click="openRiliCalendar">
                      {{ $t('wecom.more') }}
                    </button>
                  </div>
                  <div class="cal-grid">
                    <div v-for="w in weekDays" :key="w" class="cal-weekday">{{ w }}</div>
                    <!-- 20261120-chenweihua：key 须落在真实子元素上（vue/no-v-for-template-key）；内层 div 已按唯一日期 key 区分，行身份由其覆盖，渲染不变 -->
                    <template v-for="row in calendarGrid">
                      <div
                        v-for="cell in row"
                        :key="cell.day || Math.random()"
                        class="cal-day"
                        :class="{
                          'cal-today': cell.isToday,
                          'cal-has-event': cell.hasEvent,
                          'cal-empty': !cell.day,
                          'cal-selected': cell.day === selectedDay
                        }"
                        role="button"
                        tabindex="0"
                        @click="selectDay(cell.day)"
                        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                      >
                        <span v-if="cell.day" class="cal-day-num">{{ cell.day }}</span>
                        <span v-if="cell.hasEvent" class="cal-dot"></span>
                      </div>
                    </template>
                  </div>

                  <!-- 待办占比：我新建 / 我办理 / 抄送我的 -->
                  <div class="origin-chart">
                    <div
                      class="origin-chart-pie"
                      :style="{ background: todoOriginPieBackground }"
                      role="img"
                      :aria-label="
                        $t('wecom.todoPieAria', {
                          items: todoOriginPie.items
                            .map(i => `${i.label} ${i.value}${$t('wecom.todoUnit')}`)
                            .join($t('wecom.enumSep'))
                        })
                      "
                    ></div>
                    <div class="origin-chart-legend">
                      <span
                        v-for="item in todoOriginPie.items"
                        :key="item.key"
                        class="origin-legend-item"
                        :title="
                          $t('wecom.todoItemTip', { label: item.label, value: item.value, percent: item.percent })
                        "
                      >
                        <i class="origin-legend-dot" :style="{ backgroundColor: item.color }"></i>
                        {{ item.label }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- 右栏：待办（待办/待阅/通知 tabs + 列表） -->
                <div class="todo-panel">
                  <div class="todo-panel-head">
                    <!--
                      一级 tabs：待办 / 待阅 / 通知（居左）
                      20261029-chenweihua：由自研「灰底轨道 + 白底胶囊」分段控件改为 UI 框架
                      naive-ui 的 NTabs（type="line"：文字 + 底部滑动下划线），先对比观感。
                      要点：
                       1. 只用框架的「Tab 栏」—— 子元素用 NTab 而不是 NTabPane：下方列表由
                          一级 todoReadFilter 对应的审批接口直接渲染，不属于任何一个
                          面板，用 NTab 可以连空的 pane 容器都不生成（与 theme-drawer、
                          IconLibrarySelector 等处的用法一致）。
                       2. 图标 + 文字 + 角标放 NTab 默认插槽（框架自定义 Tab 标签的标准做法），
                          统一包一层共享的 .wecom-tab-label 做行内对齐。
                          选中态图标随文字一起转主题色、未选中走 #888，配色规则保持不变。
                       3. 角标改为行内排布：naive 的 .n-tabs-nav-scroll-wrapper 是 overflow:hidden，
                          绝对定位伸出 Tab 上沿的角标会被裁掉（与 /wecom 子 Tab 栏同一个坑）。
                       4. 用 :value + @update:value 而不是 v-model:value：NTabs 的 value 类型是
                          string | number，直接双向绑定 Ref<TodoReadFilter> 过不了 vue-tsc 的严格
                          模板检查，收窄逻辑见 script 里的 onTabChange 工厂。
                       5. :ref="syncTabsBar" 是所有组共用的下划线首帧兜底，见 script 注释。
                    -->
                    <NTabs
                      :ref="syncTabsBar"
                      :value="todoReadFilter"
                      type="line"
                      size="small"
                      class="todo-read-tabs wecom-tabs"
                      @update:value="onReadTabChange"
                    >
                      <NTab v-for="tab in todoReadTabs" :key="tab.key" :name="tab.key">
                        <span class="wecom-tab-label">
                          <WecomIcon
                            :name="tab.icon"
                            :size="14"
                            :color="todoReadFilter === tab.key ? 'rgb(var(--primary-color))' : 'rgb(var(--text-3))'"
                          />
                          <span>{{ tab.label }}</span>
                          <!-- 20261105-chenweihua：角标改取 /workflow/task/counts（与审批页 tab 角标同源），不再用演示数据 -->
                          <span v-if="flowTabCounts[tab.key] > 0" class="wecom-tab-badge">
                            {{ flowTabCounts[tab.key] }}
                          </span>
                        </span>
                      </NTab>
                    </NTabs>
                  </div>
                  <!--
                    20261105-chenweihua：列表改为流程审批真实数据（flowTodoList），
                    数据源就是当前一级 tab 对应的审批接口。
                    20261106-T6：原「数据源」二级 tabs（全部/人事系统/ERP/财务）按演示数据过滤、
                    后端无任务→数据源分类能力，属演示占位，已连同假计数一并移除（不留假接口空壳）。
                    点标题 = 审批页该 tab 的行内按钮（待办→办理，已办/抄送→查看），
                    因此标题单独承担点击，整行不做 click（避免与将来在行内加操作按钮冲突）。
                  -->
                  <div class="todo-list">
                    <div
                      v-for="item in flowTodoList"
                      :key="item.id"
                      class="todo-item"
                      :class="{
                        'is-urgent': item.urgency === 'urgent',
                        'is-very-urgent': item.urgency === 'very_urgent'
                      }"
                    >
                      <span class="todo-type-dot" :style="{ backgroundColor: item.color }"></span>
                      <!-- 20261112-chenweihua：紧急程度标签移到标题前方，档位决定文案与颜色（紧急=预警橙 / 非常紧急=红） -->
                      <span
                        v-if="item.urgency"
                        class="urgent-tag"
                        :class="item.urgency === 'very_urgent' ? 'is-very-urgent' : 'is-urgent'"
                      >
                        {{ item.urgency === 'very_urgent' ? $t('wecom.veryUrgentTag') : $t('wecom.urgentTag') }}
                      </span>
                      <span
                        class="todo-title"
                        :class="{ 'is-link': item.canOpen }"
                        :role="item.canOpen ? 'button' : undefined"
                        :tabindex="item.canOpen ? 0 : undefined"
                        @click="openFlowDetail(item)"
                        @keydown.enter.prevent="openFlowDetail(item)"
                        @keydown.space.prevent="openFlowDetail(item)"
                      >
                        {{ item.title }}
                      </span>
                      <span class="todo-from">{{ item.from }}</span>
                      <span class="todo-time">{{ item.time }}</span>
                    </div>
                    <p v-if="!flowTodoList.length" class="todo-empty">{{ $t('common.noData') }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="wb-col wb-col-side">
          <!-- 信息栏目（通知公告，与 /service-hall 卡片一致，去掉「待办消息」tab） -->
          <div v-if="wbConfig.noticeCard" class="wb-card-slot wb-slot-notice">
            <div class="right-card notice-card" @mouseenter="stopNoticeCarousel" @mouseleave="startNoticeCarousel">
              <!--
                20261105-chenweihua：轮播只渲染【工作台设置-信息栏目】绑定的轮播图，
                未绑定 / 该轮播无图片 / 接口失败 → noticeSlides 为空，整块轮播不渲染
                （原先无条件渲染三帧静态渐变文案，已按要求删除）。
                只有一帧时左右箭头与指示点都没有意义，一并隐藏。
              -->
              <div v-if="noticeSlides.length" class="sh-carousel">
                <div class="sh-carousel-viewport">
                  <div class="sh-carousel-track" :style="{ transform: `translateX(-${noticeCarouselIndex * 100}%)` }">
                    <div
                      v-for="slide in noticeSlides"
                      :key="slide.img"
                      class="sh-carousel-slide"
                      :class="{ 'is-link': slide.link }"
                      :style="{
                        backgroundImage: `url(${slide.img})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center'
                      }"
                      :role="slide.link ? 'button' : undefined"
                      :tabindex="slide.link ? 0 : undefined"
                      @click="openNoticeSlide(slide)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      <div v-if="slide.text" class="sh-carousel-slide-text">
                        <p class="sh-carousel-slide-sub">{{ slide.text }}</p>
                      </div>
                    </div>
                  </div>
                  <button
                    v-if="noticeSlides.length > 1"
                    class="sh-carousel-arrow sh-carousel-prev"
                    :title="$t('wecom.prevSlide')"
                    @click.stop="noticeCarouselPrev"
                  >
                    <Icon icon="mdi:chevron-left" :width="18" aria-hidden="true" />
                  </button>
                  <button
                    v-if="noticeSlides.length > 1"
                    class="sh-carousel-arrow sh-carousel-next"
                    :title="$t('wecom.nextSlide')"
                    @click.stop="noticeCarouselNext"
                  >
                    <Icon icon="mdi:chevron-right" :width="18" aria-hidden="true" />
                  </button>
                  <!-- 指示点：覆盖在轮播图 slide 底部中央 -->
                  <div v-if="noticeSlides.length > 1" class="sh-carousel-dots">
                    <span
                      v-for="(s, i) in noticeSlides"
                      :key="s.img"
                      class="sh-carousel-dot"
                      :class="{ active: i === noticeCarouselIndex }"
                      role="button"
                      tabindex="0"
                      @click="noticeCarouselGo(i)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    ></span>
                  </div>
                </div>
              </div>

              <!--
                通知公告卡片顶部 tab（通知公告 / 重要信息）
                20261029-chenweihua：与页面其他各组 tab 统一改用 naive-ui NTabs（type="line"）。
                计数原来是行文式「文字( 数字 )」+ .sh-hero-tab-count 红色粗体，现改成与其它四组、
                两张卡片标题同款的行内红色胶囊角标 .wecom-tab-badge —— 五组的标签结构统一成
                「图标 + 文字 + 角标」，不再有第六种计数写法。
              -->
              <!--
                20261106：栏目 tab 行右侧加「更多」，与 tab 同一行居右，点击进信息中心列表页。
                NTabs 自身是 width:auto 的行内 flex（见 wecom-tabs.css），套一层 flex 行容器
                靠 margin-left:auto 把「更多」顶到最右，不改框架组件的宽度行为。
              -->
              <div class="sh-hero-tabs-row">
                <NTabs
                  :ref="syncTabsBar"
                  :value="activeNoticeTab"
                  type="line"
                  size="small"
                  class="sh-hero-tabs wecom-tabs"
                  @update:value="onNoticeTabChange"
                >
                  <NTab v-for="t in noticeColumnTabs" :key="t.key" :name="t.key">
                    <span class="wecom-tab-label">
                      <!-- 20261105：栏目图标改用【应用分类】配置的分类图标；未配置则整段不渲染、不占位 -->
                      <SmartIcon v-if="t.icon" :icon="t.icon" :size="15" inherit-color />
                      <span>{{ t.label }}</span>
                      <span v-if="t.unread > 0" class="wecom-tab-badge">{{ t.unread }}</span>
                    </span>
                  </NTab>
                </NTabs>
                <span class="sh-hero-more" @click="openInfoColumn">
                  更多
                  <Icon icon="mdi:chevron-right" :size="14" />
                </span>
              </div>
              <div class="sh-hero-notice-list">
                <div
                  v-for="n in activeNoticeList"
                  :key="n.id"
                  class="sh-notice-item"
                  role="button"
                  tabindex="0"
                  @click="openNoticeDetail(n.id)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <!-- 20261105-chenweihua：标题前的栏目分类标签去掉（同一个栏目已在 tab 上标出，重复占位） -->
                  <span v-if="n.unread" class="unread-new-tag">new</span>
                  <span class="sh-notice-title">{{ n.text }}</span>
                  <span class="sh-notice-date">{{ n.date }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 常用入口（受工作台设置-常用应用控制） -->
          <div v-if="wbConfig.quickCard" class="wb-card-slot wb-slot-quick">
            <div class="right-card quick-card">
              <div class="card-header">
                <!--
                  20261029-chenweihua：卡片标题与各组 tabs 统一观感（主色文字 + 下划线，去掉灰底轨道）。
                  它本身不是可切换的 tab（没有对应面板），所以不套 NTabs，只复用同一套样式类：
                  .wecom-tab-label 管图标/文字/角标的行内排布，.wecom-tab-badge 是统一的行内红色角标。
                -->
                <div class="card-title">
                  <span class="card-title-btn wecom-tab-label">
                    <!-- 20261015-chenweihua：文字单独包一层 span —— 内层是 inline-flex，裸文本会变成一个含前后空白的匿名 flex item，间距不好控 -->
                    <WecomIcon name="zap" :size="14" color="rgb(var(--primary-color))" />
                    <span>{{ quickCardTitle }}</span>
                    <span class="wecom-tab-badge">{{ visibleQuickApps.length }}</span>
                  </span>
                </div>
              </div>
              <div class="quick-grid">
                <!-- 20261118-chenweihua：点击打开应用，与 wecom-apps 磁贴同款交互（含键盘回车/空格触发） -->
                <div
                  v-for="q in pagedQuickApps"
                  :key="q.id"
                  class="quick-item"
                  role="button"
                  tabindex="0"
                  @click="openApp(q)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <!-- 20261118-chenweihua：图片图标铺满整个圆角块且不加底色；只有本地图标名才用品牌色底衬托白色图标（与 wecom-apps 同规则） -->
                  <div
                    class="quick-icon-wrap"
                    :style="isImgIcon(q.icon) ? undefined : { backgroundColor: q.color || '#07c160' }"
                  >
                    <!-- 接口应用图标：图片地址走 <img>，否则按本地图标名渲染 -->
                    <img v-if="isImgIcon(q.icon)" :src="q.icon" class="quick-icon-img" :alt="q.name" />
                    <WecomIcon v-else :name="q.iconName" :size="18" color="#fff" />
                    <span v-if="q.badge" class="quick-icon-badge">{{ q.badge }}</span>
                  </div>
                  <span class="quick-name" :title="q.name">{{ q.name }}</span>
                </div>
              </div>
              <!-- 分页控件（应用较多时显示） -->
              <div v-if="visibleQuickApps.length > quickPageSize" class="quick-pagination">
                <button class="quick-page-btn" :disabled="quickCurrentPage === 1" @click="quickPrevPage">
                  <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-2))" />
                </button>
                <span class="quick-page-info">{{ quickCurrentPage }} / {{ quickTotalPages }}</span>
                <button class="quick-page-btn" :disabled="quickCurrentPage === quickTotalPages" @click="quickNextPage">
                  <WecomIcon name="chevron-right" :size="14" color="rgb(var(--text-2))" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══ 系统应用（20261118：展示所选 /app-admin 应用，固定单 tab；受工作台设置-系统应用控制）═══ -->
      <div v-if="wbConfig.appSection" class="wb-card-slot wb-slot-app">
        <div class="app-section">
          <!--
            系统应用 tab（固定「系统应用」单 tab，badge=所选应用数）
            20261029-chenweihua：与页面其他各组 tab 统一改用 naive-ui NTabs（type="line"）。
            选中态文字由框架转主题色，图标跟着转主色、未选中走 #888（沿用 rgb(var(--primary-color))
            而非硬编码，跟随主题色）；放不下时由框架把横向导航包进可滚动容器（VXScroll）接管，
            与原来自写 overflow-x:auto 的表现等价，不需要再加 show-scroll-button。
          -->
          <NTabs
            :ref="syncTabsBar"
            :value="activeCategoryId"
            type="line"
            size="small"
            class="category-tabs wecom-tabs"
            @update:value="onCategoryChange"
          >
            <NTab v-for="cat in displayCategories" :key="cat.id" :name="cat.id">
              <span class="wecom-tab-label">
                <!-- 20261105-chenweihua：分类图标取【应用分类】里配置的 icon，未配置时不渲染、不占位 -->
                <SmartIcon v-if="cat.icon" :icon="cat.icon" :size="14" inherit-color />
                <span>{{ cat.name }}</span>
                <!-- 20261105-chenweihua：badge 现为分类下应用数（number），动态数据不再有 '99+' 字符串，直接按 >0 显示 -->
                <span v-if="cat.badge > 0" class="wecom-tab-badge">
                  {{ cat.badge }}
                </span>
              </span>
            </NTab>
          </NTabs>
          <div v-if="activeCategory" class="app-grid">
            <!-- 20261118-chenweihua：点击打开应用，与 wecom-apps 磁贴同款交互（含键盘回车/空格触发） -->
            <div
              v-for="app in activeCategory.apps"
              :key="app.id"
              class="app-tile"
              role="button"
              tabindex="0"
              @click="openApp(app)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <!-- 20261118-chenweihua：图片图标铺满整个圆角块且不加底色；只有本地图标名才用品牌色底衬托白色图标（与 wecom-apps 同规则） -->
              <div
                class="app-tile-icon"
                :style="isImgIcon(app.icon) ? undefined : { backgroundColor: app.color || '#07c160' }"
              >
                <!-- 接口应用图标：图片地址走 <img>，否则按本地图标名渲染 -->
                <img v-if="isImgIcon(app.icon)" :src="app.icon" class="app-tile-img" :alt="app.name" />
                <WecomIcon v-else :name="app.iconName || 'grid'" :size="22" color="#fff" />
                <span v-if="app.isNew" class="app-tile-new">NEW</span>
                <span v-if="app.badge" class="app-tile-badge" :class="{ 'is-text': isNaN(Number(app.badge)) }">
                  {{ app.badge }}
                </span>
              </div>
              <div class="app-tile-info">
                <span class="app-tile-name">{{ app.name }}</span>
                <span v-if="app.desc" class="app-tile-desc">{{ app.desc }}</span>
              </div>
              <div class="app-tile-arrow">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polyline points="9 18 15 12 9 6"></polyline>
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- ═══ 常用资料（列表/宫格双视图；受工作台设置-常用资料控制）整宽区块 ═══ -->
      <div v-if="wbConfig.materialCard" class="wb-card-slot wb-slot-material">
        <div class="material-section">
          <div class="main-card material-card">
            <div class="card-header">
              <!-- 20261029-chenweihua：与「常用入口」标题、各组 tabs 统一观感，复用 .wecom-tab-label -->
              <div class="card-title">
                <!--
                  20261106：钻进文件夹后面包屑直接占标题位（原先在标题下方另起一行）。
                  第 0 级固定是「常用资料」本身（对应配置勾选的资料），点它即退出钻取回到该层；
                  末级是当前目录，渲染成纯文本不可点（点了没意义）。
                  未钻取时：folder-open 图标 + 「常用资料」。
                  20261106：原标题后的红色角标取的是资料条目数，不是未读标记，按需求删除 ——
                  本页 .wecom-tab-badge 从此只表示「未读数」。
                -->
                <div v-if="materialCrumbs.length" class="material-breadcrumb">
                  <span class="material-crumb" role="button" tabindex="0" @click="goMaterialCrumb(-1)">
                    <!-- 20261108-chenweihua：文字放大到 14px 后，返回箭头同步 14px，避免图标显小、行高突兀 -->
                    <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-3))" />
                    {{ $t('wecom.commonMaterials') }}
                  </span>
                  <span v-for="(crumb, i) in materialCrumbs" :key="crumb.id" class="material-crumb-group">
                    <span class="material-crumb-sep">/</span>
                    <span
                      class="material-crumb"
                      :class="{ 'is-current': i === materialCrumbs.length - 1 }"
                      :role="i === materialCrumbs.length - 1 ? undefined : 'button'"
                      :tabindex="i === materialCrumbs.length - 1 ? undefined : 0"
                      @click="goMaterialCrumb(i)"
                    >
                      {{ crumb.name }}
                    </span>
                  </span>
                </div>
                <span v-else class="card-title-btn wecom-tab-label">
                  <!-- 20261015-chenweihua：原用 folder，它是彩色填充图标（内部写死 #FFC53D，忽略 color prop），与分类 tab 的线性图标不是一套风格；改用同义的线性 folder-open -->
                  <WecomIcon name="folder-open" :size="14" color="rgb(var(--primary-color))" />
                  <span>{{ $t('wecom.commonMaterials') }}</span>
                </span>
              </div>
              <div class="material-header-right">
                <!-- 右上角视图切换：列表 / 宫格 -->
                <div class="view-toggle">
                  <button
                    class="view-toggle-btn"
                    :class="{ active: materialViewMode === 'list' }"
                    :title="$t('wecom.listView')"
                    @click="materialViewMode = 'list'"
                  >
                    <WecomIcon
                      name="list"
                      :size="14"
                      :color="materialViewMode === 'list' ? 'rgb(var(--primary-color))' : 'rgb(var(--text-3))'"
                    />
                  </button>
                  <button
                    class="view-toggle-btn"
                    :class="{ active: materialViewMode === 'grid' }"
                    :title="$t('wecom.gridView')"
                    @click="materialViewMode = 'grid'"
                  >
                    <WecomIcon
                      name="grid"
                      :size="14"
                      :color="materialViewMode === 'grid' ? 'rgb(var(--primary-color))' : 'rgb(var(--text-3))'"
                    />
                  </button>
                </div>
                <!-- 更多入口 -->
                <span class="material-more">{{ $t('wecom.more') }}</span>
              </div>
            </div>

            <!-- ── 列表视图（默认，分页） ── -->
            <div v-if="materialViewMode === 'list'" class="material-list">
              <!--
                20261105-chenweihua：整行可点，行为与文件系统一致 —— 文件夹进入下一级、文件直接预览；
                图标改用 FileIcons（文件管理页同一套彩色图标），尺寸与文件列表行的 20~24 观感对齐。
                钻取请求进行中（materialLoading）用 tabindex=-1 跳过键盘触发，避免连点重复入栈。
              -->
              <div
                v-for="item in pagedMaterialList"
                :key="item.id"
                class="material-list-item"
                role="button"
                :tabindex="materialLoading ? -1 : 0"
                :title="item.isFolder ? $t('wecom.materialOpenFolder') : $t('wecom.materialPreview')"
                @click="openMaterial(item)"
                @keydown.enter.prevent="openMaterial(item)"
                @keydown.space.prevent="openMaterial(item)"
              >
                <div class="material-list-icon">
                  <FileIcons :type="item.iconType" :size="24" />
                </div>
                <span class="material-list-name">{{ item.name }}</span>
                <!-- 20261105：type 已在 toMaterialRow 中转成展示标签（文件夹/HTML/EXCEL…），不再二次查表 -->
                <span class="material-list-type">{{ item.type }}</span>
                <span class="material-list-size">{{ item.size || '—' }}</span>
                <span class="material-list-time">{{ item.modifiedTime || '—' }}</span>
              </div>
            </div>

            <!-- ── 宫格视图（分页） ── -->
            <div v-else class="material-grid">
              <div
                v-for="item in pagedMaterialList"
                :key="item.id"
                class="material-grid-item"
                role="button"
                :tabindex="materialLoading ? -1 : 0"
                :title="item.isFolder ? $t('wecom.materialOpenFolder') : $t('wecom.materialPreview')"
                @click="openMaterial(item)"
                @keydown.enter.prevent="openMaterial(item)"
                @keydown.space.prevent="openMaterial(item)"
              >
                <div class="material-grid-icon">
                  <FileIcons :type="item.iconType" :size="32" />
                </div>
                <span class="material-grid-name">{{ item.name }}</span>
              </div>
            </div>

            <!-- 空目录/空资料提示：钻取进没有子项的文件夹、或配置项已失效时给出反馈，不渲染空白卡片体 -->
            <p v-if="!pagedMaterialList.length" class="material-empty">
              {{ materialLoading ? $t('common.loading') : $t('common.noData') }}
            </p>

            <!-- 分页控件（当前层总条数超过每页条数时显示） -->
            <div v-if="materialSource.length > materialPageSize" class="material-pagination">
              <button class="material-page-btn" :disabled="materialCurrentPage === 1" @click="materialPrevPage">
                <WecomIcon name="chevron-left" :size="14" color="rgb(var(--text-2))" />
              </button>
              <span class="material-page-info">{{ materialCurrentPage }} / {{ materialTotalPages }}</span>
              <button
                class="material-page-btn"
                :disabled="materialCurrentPage === materialTotalPages"
                @click="materialNextPage"
              >
                <WecomIcon name="chevron-right" :size="14" color="rgb(var(--text-2))" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wecom-workbench {
  flex: 1;
  min-height: 0;
  border-radius: 12px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}
/* 最上方卡片统一 12px 上边距（仅最上方生效，非最上方元素保持原有间距）：
   搜索轮播开启时始终位于模板首位，收窄其 margin-top 至 12px；
   顶部横幅仅在搜索轮播关闭、作为最上方元素时，收窄其 padding-top 至 12px（底部 padding 保持 16px 不变）。
   注意：本组件同时用于 /wecom 内嵌子 Tab（容器无 padding，这 12px 是必需的呼吸间距）
   与 /wecom/workbench 独立路由页（外层 base-layout 已给 16px padding，会叠加成 28px）。
   独立页的归零由页面壳 workbench/index.vue 用 :deep() 单独覆盖，不在这里改。 */
.wecom-workbench > .search-carousel {
  margin-top: 12px;
}
.wecom-workbench > .banner-wrap:first-child {
  padding-top: 12px;
}
/* 20261112-chenweihua：三类顶部横幅（白色横幅 / 轮播 / 纯色横幅）全关时的兜底。
   此时 .wecom-workbench 的第一个子元素变成主体网格 .workbench-body，而它本身只有
   padding: 0 0 8px（无上边距）—— 内嵌 /wecom 子 Tab 场景容器无 padding，
   首排统计卡就会紧贴 Tab 栏；独立路由 /wecom/workbench 因为外层 base-layout 有 16px
   padding 才看不出问题。这里补上与上面两条同值的 12px，独立页仍由页面壳归零。 */
.wecom-workbench > .workbench-body:first-child {
  margin-top: 12px;
}
/* 「关闭动态数据」时网格第 1 行是空轨道，.stat-row-off 用 -16px 抵消它多出的 row-gap；
   但当网格同时是首元素时不能再上移 —— .wecom-workbench 是 overflow-y:auto 的滚动容器，
   负边距会把首张卡顶出容器上沿、被裁掉且滚不回来。归零后空轨道那 16px 正好充当顶部留白。 */
.wecom-workbench > .workbench-body.stat-row-off:first-child {
  margin-top: 0;
}
.wecom-workbench::-webkit-scrollbar {
  width: 5px;
}
.wecom-workbench::-webkit-scrollbar-thumb {
  background: var(--fill-3);
  border-radius: 4px;
}

/* ═══ 白色横幅（原「轮播上方独立卡片」）：受工作台设置-白色横幅控制 ═══ */
.workbench-top-cards {
  margin: 12px auto 0;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 12px;
  flex-shrink: 0;
  /* 20261002-chenweihua：「白色横幅」指定底色时由行内 --wb-top-bg 覆盖；未指定则沿用原容器底色。
     保留 !important（它是页面底色的既有覆盖），故改用变量注入而非行内 background */
  background: rgb(var(--wb-top-bg, var(--container-bg-color))) !important;
  border: 1px solid var(--line-color);
  border-radius: 14px;
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
}
/* 风格A：问候 + 三个统计
   20260910-背景/边框全部去掉：全透明，直接透出页面底色 */
.greet-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 24px;
}
.greet-title {
  margin: 0;
  font-size: 24px;
  font-weight: 700;
  color: var(--text-1);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.greet-sub {
  margin: 6px 0 0;
  font-size: 13px;
  color: var(--text-3);
}
.greet-pending {
  font-style: normal;
  font-weight: 700;
  color: #22a559;
}
/* 20260910-右侧统计区：三个统计项并排（无背景无边框），与左侧问候区用竖向分隔线隔开 */
.greet-stats {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20px; /* 加大统计项间距 */
  flex-shrink: 0;
  padding-left: 28px; /* 给分隔线留白 */
}
/* 与左侧问候区之间的竖向分隔线 */
.greet-stats::before {
  content: '';
  position: absolute;
  left: 13px;
  top: 50%;
  transform: translateY(-50%);
  width: 1px;
  height: 44px;
  background: var(--fill-3);
}
/* 每个统计项：无背景、无边框、无阴影，纯内容 */
.greet-stat {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 0;
}
/* 20260910-图标底：尺寸/圆角由样式统一，底色由每个图标内联自己的同色浅底（与图标颜色一致） */
.greet-stat-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
}
/* 20260910-数字在上、标签在下，两者水平居中，整体与图标垂直居中 */
.greet-stat-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
}
.greet-stat-num {
  font-size: 22px;
  font-weight: 800;
  line-height: 1;
  color: #22a559;
  font-variant-numeric: tabular-nums;
}
.greet-stat-label {
  font-size: 12px;
  color: var(--text-3);
}

/* ═══ 搜索轮播卡片 ═══ */
.search-carousel {
  position: relative;
  margin: 16px auto 0;
  width: 100%;
  box-sizing: border-box;
  padding: 0;
  flex-shrink: 0;
}
/* 关闭纯色横幅后，由轮播横幅额外补充底部间距，避免内容区紧贴轮播图文 */
.wecom-workbench.no-banner .search-carousel {
  margin-bottom: 16px;
}
/* 轮播容器（高度铺满区域，宽度自适应） */
.carousel-slides {
  position: relative;
  width: 100%;
  height: 240px;
  border-radius: 16px;
  overflow: hidden;
}
.carousel-slide {
  position: absolute;
  inset: 0;
  opacity: 0;
  transition: opacity 0.8s ease;
}
/* <img> 铺满 slide，object-fit: cover 等价原 background-size: cover */
.carousel-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: center;
}
.carousel-slide.active {
  opacity: 1;
}
/* 半透明遮罩（已移除） */
.carousel-overlay {
  display: none;
}
/* 内容层：左右分布 */
.carousel-content {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 24px 40px 24px 80px;
  z-index: 2;
}
/* 左侧主区域 */
.carousel-main {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 560px;
}
/* 问候标题（与 banner 一致） */
.carousel-title {
  font-size: 22px;
  font-weight: 600;
  color: #fff;
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  /* 20260910-文字阴影加强：白字叠加在亮色轮播图上时也保持清晰 */
  text-shadow:
    0 1px 2px rgba(0, 0, 0, 0.6),
    0 2px 6px rgba(0, 0, 0, 0.4),
    0 4px 16px rgba(0, 0, 0, 0.35);
}
.carousel-greet {
  font-size: 22px;
}
.carousel-user {
  font-size: 22px;
  font-weight: 700;
}
.carousel-welcome {
  font-size: 22px;
}
.carousel-todo {
  font-size: 14px;
  color: #fff;
  margin-left: 8px;
  /* 20261126-chenweihua：可点跳审批中心，给出手型光标 */
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  /* 20260910-背景由半透明白改为半透明黑，亮色轮播图下文字更清晰 */
  background: rgb(0 0 0 / 44%);
  border-radius: 20px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
  transition: background 0.2s;
}
.carousel-todo:hover {
  background: rgb(0 0 0 / 52%);
}
.carousel-todo em {
  font-style: normal;
  font-weight: 700;
  color: #ffd700;
}
/* 日期/天气徽章（与 banner-badge 玻璃态一致） */
.carousel-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
.carousel-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.2px;
  color: #fff;
  /* 20260910-背景由半透明白改为半透明黑，亮色轮播图下文字更清晰；边框去除，纯黑底更干净 */
  background: rgb(0 0 0 / 44%);
  border-radius: 20px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
  transition: background 0.2s;
}
.carousel-badge:hover {
  background: rgb(0 0 0 / 52%);
}
/* 搜索框 */
.search-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 4px 4px 4px 12px;
  margin-top: 8px;
  width: 480px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}
.search-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 13px;
  color: var(--text-1);
  background: transparent;
  height: 36px;
}
.search-input::placeholder {
  color: var(--text-4);
}
.search-btn {
  border: none;
  background: rgb(var(--primary-color));
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  padding: 8px 20px;
  border-radius: 6px;
  cursor: pointer;
  transition: opacity 0.15s;
}
.search-btn:hover {
  opacity: 0.9;
}
/* 搜索标签 */
.search-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
/* 搜索历史：仅一行，超出隐藏 */
.search-history {
  display: flex;
  align-items: center;
  flex-wrap: nowrap;
  gap: 8px;
  overflow: hidden;
}
.search-tags-label {
  font-size: 12px;
  color: #fff;
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
}
.search-tag {
  font-size: 12px;
  color: #fff;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.3);
  padding: 2px 10px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s;
  white-space: nowrap;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
}
.search-tag:hover {
  background: rgba(255, 255, 255, 0.32);
}
.search-tag-history {
  background: rgba(255, 255, 255, 0.16);
}
.search-history-clear {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.9);
  cursor: pointer;
  margin-left: 4px;
  text-decoration: underline;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.45);
}
.search-history-clear:hover {
  color: #fff;
}
/* 动态数据（与 banner-stats/stat-item 玻璃态一致） */
.carousel-stats {
  display: flex;
  align-items: center;
  gap: 8px;
}
.carousel-stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 18px;
  position: relative;
  /* 20261126-chenweihua：可点跳对应统计卡同款页面，给出手型光标 */
  cursor: pointer;
  /* 20260910-背景由半透明白改为半透明黑，亮色轮播图下数字更清晰；边框去除，纯黑底更干净 */
  background: rgb(0 0 0 / 44%);
  border-radius: 10px;
  transition:
    background 0.2s,
    transform 0.2s;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.carousel-stat-item:hover {
  background: rgb(0 0 0 / 52%);
  transform: translateY(-2px);
}
.carousel-stat-num {
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
  color: #fff;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
  letter-spacing: -0.5px;
}
.carousel-stat-label {
  font-size: 11px;
  letter-spacing: 0.5px;
  color: rgba(255, 255, 255, 0.9);
  font-weight: 500;
  white-space: nowrap;
}
.carousel-stat-divider {
  width: 1px;
  height: 32px;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.35) 30%,
    rgba(255, 255, 255, 0.35) 70%,
    rgba(255, 255, 255, 0) 100%
  );
}
/* 底部指示点 */
.carousel-dots {
  position: absolute;
  bottom: 12px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  gap: 6px;
  z-index: 3;
}
.carousel-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.4);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.carousel-dot.active {
  width: 24px;
  border-radius: 4px;
  background: rgb(var(--container-bg-color));
}

/* ═══ Banner ═══ */
.banner-wrap {
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
  padding: 16px 0;
  flex-shrink: 0;
}
.banner {
  padding: 24px 30px;
  /* 第一部分：右上柔光（光源方向）；去掉黑色混色，避免右下角/底部发黑 */
  background:
    radial-gradient(120% 92% at 88% -18%, rgba(255, 255, 255, 0.2) 0%, rgba(255, 255, 255, 0) 56%),
    linear-gradient(
      135deg,
      color-mix(in srgb, rgb(var(--primary-color)) 80%, var(--mix-base)) 0%,
      rgb(var(--primary-color)) 55%,
      color-mix(in srgb, rgb(var(--primary-color)) 85%, var(--mix-base)) 100%
    );
  border-radius: 16px;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: space-between;
  position: relative;
  overflow: hidden;
  /* 分层阴影：近距轮廓 + 远距扩散 + 顶部内高光边 */
  box-shadow:
    0 1px 2px color-mix(in srgb, rgb(var(--primary-color)) 32%, var(--mix-base)),
    0 10px 26px -8px color-mix(in srgb, rgb(var(--primary-color)) 34%, transparent),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  /* 四角装饰角标 */
  animation: bannerFadeIn 0.6s ease-out both;
}
.banner::before,
.banner::after {
  content: '';
  position: absolute;
  border-radius: 4px;
  pointer-events: none;
  opacity: 0.25;
}
.banner::before {
  width: 36px;
  height: 3px;
  top: 14px;
  left: 14px;
  background: rgba(255, 255, 255, 0.7);
  animation: cornerPulse 3s ease-in-out infinite;
}
.banner::after {
  width: 3px;
  height: 36px;
  top: 14px;
  left: 14px;
  background: rgba(255, 255, 255, 0.7);
  animation: cornerPulse 3s ease-in-out infinite;
  animation-delay: 0.5s;
}
@keyframes bannerFadeIn {
  from {
    opacity: 0;
    transform: translateY(-8px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes cornerPulse {
  0%,
  100% {
    opacity: 0.15;
  }
  50% {
    opacity: 0.35;
  }
}
.banner-left {
  position: relative;
  z-index: 1;
}
.banner-title {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.3px;
  line-height: 1.3;
  margin: 0 0 10px;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  position: relative;
}
/* 欢迎语 + 分隔线 */
.banner-title-main {
  color: rgba(255, 255, 255, 0.9);
  font-weight: 600;
}
.banner-title-name {
  color: #fff;
  font-weight: 800;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
  position: relative;
  animation: nameGlow 3s ease-in-out infinite;
}
@keyframes nameGlow {
  0%,
  100% {
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.16);
  }
  50% {
    text-shadow:
      0 1px 8px rgba(255, 255, 255, 0.35),
      0 1px 3px rgba(0, 0, 0, 0.2);
  }
}
.banner-title-end {
  color: rgba(255, 255, 255, 0.9);
  font-weight: 600;
}
.banner-subtitle-inline {
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.2px;
  margin: 0;
  color: rgba(255, 255, 255, 0.88);
  display: inline-flex;
  align-items: center;
  gap: 2px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.16);
  padding: 3px 10px;
  border-radius: 20px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.pending-num {
  font-style: normal;
  font-weight: 800;
  font-size: 16px;
  color: #ff6b6b;
  text-shadow: 0 0 8px rgba(255, 107, 107, 0.4);
  line-height: 1;
}
.banner-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 14px;
}
/* 玻璃态徽章 */
.banner-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.2px;
  color: rgba(255, 255, 255, 0.92);
  background: rgba(255, 255, 255, 0.14);
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 20px;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
  white-space: nowrap;
  transition: background 0.2s;
}
.banner-badge:hover {
  background: rgba(255, 255, 255, 0.22);
}
.banner-meta-sep {
  display: none;
}
.banner-stats {
  display: flex;
  align-items: center;
  gap: 0;
  position: relative;
  z-index: 1;
}
.banner-overlay-right {
  position: absolute;
  right: 0;
  top: 0;
  bottom: 0;
  width: 120px;
  background: linear-gradient(to left, rgba(255, 255, 255, 0.15), rgba(255, 255, 255, 0));
  pointer-events: none;
}
/* 半透明白色装饰圆（漂浮 + 呼吸） */
.banner-overlay-right::before,
.banner-overlay-right::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.18);
  pointer-events: none;
  animation: bannerOrbFloat 9s ease-in-out infinite;
}
.banner-overlay-right::before {
  width: 90px;
  height: 90px;
  top: -28px;
  right: 18px;
  animation-delay: 0s;
}
.banner-overlay-right::after {
  width: 56px;
  height: 56px;
  bottom: -22px;
  right: 60px;
  background: rgba(255, 255, 255, 0.14);
  animation-delay: 3s;
}
@keyframes bannerOrbFloat {
  0%,
  100% {
    transform: translate(0, 0) scale(1);
    opacity: 0.85;
  }
  50% {
    transform: translate(-8px, 6px) scale(1.08);
    opacity: 1;
  }
}
.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 8px 18px;
  position: relative;
  /* 数字背景发光卡片 */
  background: rgb(255 255 255 / 20%);
  border: 1px solid rgb(255 255 255 / 0%);
  border-radius: 10px;
  transition:
    background 0.2s,
    transform 0.2s;
  backdrop-filter: blur(4px);
  -webkit-backdrop-filter: blur(4px);
}
.stat-item:hover {
  background: rgba(255, 255, 255, 0.14);
  transform: translateY(-2px);
}
.stat-num {
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  font-feature-settings: 'tnum';
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
  letter-spacing: -0.5px;
  animation: statCountUp 1.2s cubic-bezier(0.16, 1, 0.3, 1) both;
}
.stat-item:nth-child(1) .stat-num {
  animation-delay: 0.4s;
}
.stat-item:nth-child(3) .stat-num {
  animation-delay: 0.6s;
}
.stat-item:nth-child(5) .stat-num {
  animation-delay: 0.8s;
}
@keyframes statCountUp {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.7);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}
.stat-label {
  font-size: 11px;
  letter-spacing: 0.5px;
  color: rgba(255, 255, 255, 0.9);
  font-weight: 500;
}
/* 分隔线使用竖线，两端渐隐 */
.stat-divider {
  width: 1px;
  height: 32px;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0) 0%,
    rgba(255, 255, 255, 0.35) 30%,
    rgba(255, 255, 255, 0.35) 70%,
    rgba(255, 255, 255, 0) 100%
  );
  flex-shrink: 0;
  margin: 0 4px;
}

/* ═══ 工作台主体：网格布局（20261013 由「左右两栏 flex」改为显式网格） ═══
 * 需求：① 日历待办不再被拉伸得很高，与右侧「通知公告」等高；
 *      ② 「系统应用」从整宽下移上来，放到「常用入口」左边，与之等高。
 * 实现：.workbench-body 直接做 2 列网格；.workbench-cols / .wb-col 用 display:contents
 *       「透传」掉自身盒子，让六张卡片成为网格的直接子项；
 *       卡片位置用显式 grid-area 固定，而不是靠自动流 ——
 *       否则某张卡被设置关掉（v-if）后，后面的卡会往上串行错位。
 * 网格地图：
 *   行1  [ 动态数据 ................ 整宽 ]
 *   行2  [ 日历待办 ][ 通知公告 ]   ← stretch 等高
 *   行3  [ 系统应用 ][ 常用入口 ]   ← stretch 等高
 *   行4  [ 常用资料 ................ 整宽 ]
 */
.workbench-body {
  padding: 0 0 8px;
  margin: 0 auto;
  width: 100%;
  box-sizing: border-box;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 380px;
  gap: 16px;
  align-items: stretch;
  /* 20261105-chenweihua 需求②：卡片固定高度（只要设置里开着就恒定占位，与内容多少无关）。
     同行两张卡共用一个变量，天然等高；行4 单卡整宽。 */
  --wb-h-row2: 400px; /* 日历待办 / 通知公告 */
  --wb-h-row3: 300px; /* 系统应用 / 常用入口 */
  --wb-h-row4: 340px; /* 常用资料 */
}
/* 20261022-chenweihua：关闭「动态数据」卡后，网格第 1 行成为空轨道（高度 0），
   但 row-gap 依旧会在它与第 2 行之间插入 16px，导致首张卡片与上方横幅的间距变成 32px。
   这里用等值负外边距抵消空轨道多出的那 16px，使各级间距恒为 16px。 */
.workbench-body.stat-row-off {
  margin-top: -16px;
}
/* 两层包裹容器只做分组，不参与布局 */
.workbench-cols,
.wb-col {
  display: contents;
}
/* 右侧固定列宽度：通知公告 / 常用入口，保证不被挤压 */
.wb-slot-stat {
  grid-area: 1 / 1 / 2 / -1;
}
.wb-slot-calendar {
  grid-area: 2 / 1 / 3 / 2;
  height: var(--wb-h-row2);
}
.wb-slot-notice {
  grid-area: 2 / 2 / 3 / 3;
  height: var(--wb-h-row2);
}
.wb-slot-app {
  grid-area: 3 / 1 / 4 / 2;
  height: var(--wb-h-row3);
}
.wb-slot-quick {
  grid-area: 3 / 2 / 4 / 3;
  height: var(--wb-h-row3);
}
.wb-slot-material {
  grid-area: 4 / 1 / 5 / -1;
  height: var(--wb-h-row4);
}
/* 卡片槽位撑满所在网格单元，卡片本体再撑满槽位（保证同行卡片等高） */
.wb-card-slot {
  min-width: 0;
  /* 20261105-chenweihua：网格项的自动最小尺寸（min-height:auto）默认按内容撑开，
     不显式归零的话长列表会把上面写死的 height 顶穿，固定高度就失效了。 */
  min-height: 0;
  display: flex;
}
.wb-card-slot > .main-card,
.wb-card-slot > .right-card,
.wb-card-slot > .app-section,
.wb-card-slot > .material-section {
  flex: 1;
  min-width: 0;
}
/* 固定高度下卡片本体裁掉溢出（滚动交给卡内各内容区，见下方 .todo-list 等）。
   overflow 加在卡片上而不是槽位上 —— 槽位若裁切，卡片 hover 的 translateY(-3px) 上浮会被削掉。 */
.wb-slot-calendar > .main-card,
.wb-slot-notice > .right-card,
.wb-slot-app > .app-section,
.wb-slot-quick > .right-card {
  min-height: 0;
  overflow: hidden;
}
/* 常用资料多一层透明容器 .material-section（自带 12px 下内边距），改成 flex 让内层白卡撑满 */
.wb-slot-material > .material-section {
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.wb-slot-material .material-card {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
/* 卡片内「不该滚动」的块一律禁止被压缩：各组 tab、通知轮播图、日历标题行、
   待办 tab 行、资料面包屑 —— 否则固定高度下它们会先被 flex 挤扁，滚动区反而拿不到剩余空间。 */
.wb-card-slot .wecom-tabs,
.wb-slot-notice .sh-carousel,
.cal-side-head,
.todo-panel-head,
.material-breadcrumb {
  flex-shrink: 0;
}

/* 卡片基础样式：统一内边距（使标题与内容自带间距，不与容器贴合） */
.main-card {
  background: rgb(var(--container-bg-color)) !important;
  border-radius: 14px;
  padding: 16px 18px;
  border: 1px solid var(--line-color);
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
  display: flex;
  flex-direction: column;
}
.main-card:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}

.right-card {
  background: rgb(var(--container-bg-color));
  border-radius: 14px;
  padding: 16px 18px;
  border: 1px solid var(--line-color);
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
  display: flex;
  flex-direction: column;
}
.right-card:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}

.card-header {
  display: flex;
  /* 20261105 需求②：卡片固定高度后，标题行不参与压缩，只有内容区滚动 */
  flex-shrink: 0;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}
.card-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
  margin: 0;
  display: flex;
  align-items: center;
  gap: 6px;
}
/* 20261029-chenweihua：常用入口 / 常用资料两张右卡标题的原「灰底轨道 + 白底胶囊」两层分段控制器样式
 * （外层灰底定高 + 内层白底阴影）随其余四组一起统一到 naive line tab；标题本身不参与切换、不可点击，
 * 因此不用 NTabs，只用 CSS 把 .card-title-btn 写成「一个选中态的 line tab」的外观。
 * 该规则与其余观感规则同在 src/styles/css/wecom-tabs.css（本页末尾以 <style scoped src> 引入），
 * 因此这里不再单独声明。
 * 外层 .card-title 不再有任何特殊样式，沿用上方基础规则（日历卡的 h3.card-title 与之共用，不能动）。
 * 20261106：需求「标题文字不要加粗」在共享规则里落地 —— .card-header .card-title-btn 显式 font-weight:400，
 * 覆盖基础 .card-title 的 600（只作用于这两枚标题，日历卡 h3.card-title 不受影响）。 */

/* ═══ 动态数据（统计卡片行） ═══ */
.stat-cards-row {
  display: flex;
  flex-wrap: nowrap; /* 4 张统计卡始终占满一行，不换行 */
  align-items: center;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
  flex-shrink: 0;
  /* 20261118-chenweihua：卡片 hover 上浮 translateY(-3px)，而独立页关掉轮播/横幅时
     页面壳会把主体网格的上边距归零，统计卡紧贴 .wecom-workbench 滚动容器上沿，
     上浮的 3px（含上边框）会被容器裁掉。这里预留 3px 顶部内边距兜住上浮量
     （与 app-grid 的 hover 裁切修复同一手法）。 */
  padding-top: 3px;
}
.stat-card-item {
  /* flex-basis 为 0 且允许收缩，4 张卡片均分整行宽度，强制一行显示 */
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 14px 16px;
  border: 1px solid var(--line-color);
  box-shadow: var(--shadow-1);
  cursor: pointer;
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
  box-sizing: border-box;
}
.stat-card-item:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}
.stat-card-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.stat-card-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.stat-card-num {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-1);
  line-height: 1.2;
}
.stat-card-label {
  font-size: 12px;
  color: var(--text-3);
  font-weight: 500;
}

/* ═══ 待办事项 ═══ */
.todo-badge {
  font-size: 11px;
  padding: 1px 7px;
  background: #ff4d4f;
  color: #fff;
  border-radius: 10px;
  font-weight: 600;
  line-height: 1.5;
}
.todo-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
  min-height: 0;
  align-content: start;
  overflow-y: auto;
}
.todo-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 8px;
  transition: background 0.15s;
}
.todo-item:hover {
  background: var(--hover-bg-color);
}
/* 20261112-chenweihua：整行底色跟着档位走 —— 紧急用预警浅底，非常紧急保持原来的危险浅底 */
.todo-item.is-urgent {
  background: var(--warn-soft);
}
.todo-item.is-very-urgent {
  background: var(--danger-soft);
}
.todo-type-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.todo-title {
  flex: 1;
  font-size: 13px;
  color: var(--text-1);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
/*
 * 20261127-chenweihua：标题文字按紧急程度着色，与流程详情页顶栏标题同口径
 * （紧急=--warn-text / 非常紧急=--danger-text），一般档位不加档位类、保持原文字色。
 * 行底色 .todo-item.is-urgent / .is-very-urgent 用的也是详情页同一组
 * --warn-soft / --danger-soft，所以「同一条流程」在两个入口的底色与标题色一致。
 * 只改颜色不动布局：标题的 nowrap + 省略号在上面已定义，长标题只截断不换行。
 * 必须写在本条之后的 .todo-title.is-link:hover 之前，让悬停变主色的点击反馈保留。
 */
.todo-item.is-urgent .todo-title {
  color: var(--warn-text);
}
.todo-item.is-very-urgent .todo-title {
  color: var(--danger-text);
}
/* 20261105-chenweihua：标题 = 审批页该 tab 的「办理 / 查看」入口。
 * 只有字段齐全（canOpen）才挂 is-link：手型 + 悬停主色 + 键盘可触发；
 * 脏数据渲染成纯文本，不会出现「看着能点、点了没反应」。
 * min-width:0 让 flex:1 的标题在长文本下能真正收缩出省略号。 */
.todo-title.is-link {
  min-width: 0;
  cursor: pointer;
}
.todo-title.is-link:hover {
  color: rgb(var(--primary-color));
}
.todo-from {
  font-size: 11px;
  color: var(--text-3);
  flex-shrink: 0;
}
.todo-time {
  font-size: 11px;
  color: var(--text-4);
  flex-shrink: 0;
}
.urgent-tag {
  font-size: 10px;
  padding: 1px 6px;
  color: #fff;
  border-radius: 4px;
  font-weight: 600;
  flex-shrink: 0;
}
/* 20261112-chenweihua：档位决定底色 —— 紧急=预警橙（主题 warningColor），非常紧急=保持原来的红 */
.urgent-tag.is-urgent {
  background: #f0a020;
}
.urgent-tag.is-very-urgent {
  background: #ff4d4f;
}

/* ═══ 日历 ═══ */
/* 标题行样式在 .cal-side-head（日历 + 月份导航），筛选 tabs 紧随其下 */
/* ═══ 全页面统一 tabs（naive-ui NTabs，type="line"）═══ */
/*
 * 20261029-chenweihua：待办一级（待办/待阅/通知）、待办二级（全部/人事系统/…）、
 * 日历筛选（全部/本月/本周/今天）、通知公告（通知公告/重要信息）、系统应用分类
 * —— 这五组切换器原本是五份几乎同构的自研「灰底轨道 + 白底胶囊」分段控件
 * （每组一份 .xxx-tabs 容器 + .xxx-btn/.active + 角标），现统一改用框架的 NTabs。
 * 观感规则（.wecom-tabs 的尺寸适配、Tab 间距 14px、.wecom-tab-label 排布、
 * .wecom-tab-badge 红色角标、卡片标题的选中态 .card-title-btn）已抽到
 * src/styles/css/wecom-tabs.css，由文件末尾的 <style scoped src> 引入 —— 服务大厅也引
 * 同一份，改一处两页同步。
 * 模板里每组的 class 写成「<组名> wecom-tabs」：组名只承担下面这几条定位差异，
 * 观感全部由共享规则 + 框架默认（small 档）决定，本页不再做任何二次美化。
 */
/* 待办头部是 flex 行且 align-items:center，这里要的是垂直居中而不是贴顶，覆盖共享规则的 flex-start */
.todo-panel-head .wecom-tabs {
  align-self: center;
}

/* ── 以下仅是各组的「定位差异」，不含任何观感 ── */
/* 待办二级 tabs：靠右（原自研容器同款 margin-left:auto，现在挂到 NTabs 根节点上） */
.todo-filter-tabs {
  margin-left: auto;
}
/* 通知公告 tabs：与上方轮播图、下方消息列表保持改造前的分隔距离 */
.sh-hero-tabs {
  margin-top: 6px;
  margin-bottom: 12px;
}
/* 20261106：栏目 tab 行 = tab 组 + 居右「更多」。
   tab 组保持 wecom-tabs.css 的 width:auto/flex:0 0 auto，「更多」用 margin-left:auto 顶到最右；
   下边距由本行统一给，tab 组自身的 margin-bottom 在这里让位（否则和「更多」基线错位）。 */
.sh-hero-tabs-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}
.sh-hero-tabs-row .sh-hero-tabs {
  margin-bottom: 0;
}
.sh-hero-more {
  margin-left: auto;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 13px;
  color: var(--text-3);
  cursor: pointer;
}
.sh-hero-more:hover {
  color: rgb(var(--primary-color));
}
.cal-nav {
  display: flex;
  align-items: center;
  gap: 4px;
}
.cal-nav-btn {
  border: none;
  background: var(--fill-2);
  border-radius: 6px;
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.cal-nav-btn:hover {
  background: var(--hover-strong);
}
/* 「更多」文字按钮：与 .cal-nav-btn 同高(24px)/同圆角/同灰底；margin-left:auto 在 .cal-side-head 内靠右对齐 */
.cal-more-btn {
  border: none;
  background: var(--fill-2);
  border-radius: 6px;
  height: 24px;
  padding: 0 8px;
  font-size: 12px;
  line-height: 24px;
  color: var(--text-2);
  cursor: pointer;
  white-space: nowrap;
  margin-left: auto;
}
.cal-more-btn:hover {
  background: var(--hover-strong);
  color: rgb(var(--primary-color));
}
.cal-nav-label {
  font-size: 13px;
  color: var(--text-2);
  font-weight: 500;
  min-width: 70px;
  text-align: center;
}

/* 20261013-日历 + 待办合并卡片：左栏日历（含占比饼图）/ 右栏待办列表 */
.calendar-todo-card {
  min-height: 320px;
}
/* 主体：左固定宽、右自适应 */
.cal-todo-body {
  display: flex;
  gap: 16px;
  flex: 1;
  min-height: 0;
}
/* 左栏：日历标题/筛选/网格/饼图，固定 210px 宽 */
.cal-side {
  flex: 0 0 210px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  /* 20261105 需求②：卡片改成固定高度后，日历+饼图这一栏放不下就自身滚动 */
  min-height: 0;
  overflow-y: auto;
}
/* 标题行：日历图标 + 月份导航 + 更多，强制单行不换行（放不下已去掉「日历」文字，见模板） */
.cal-side-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: nowrap;
  white-space: nowrap;
}
/* 右栏：待办 tabs + 列表 */
.todo-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-left: 16px;
  border-left: 1px solid var(--line-color);
  /* 20261105 需求②：一级/二级 tabs 固定在顶部，列表区自己滚动 */
  min-height: 0;
  overflow: hidden;
}
.todo-panel-head {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  row-gap: 6px;
}
.cal-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  /* 固定 6 行：28×6 = 168 + 表头 ~16 + gap 4×5 = 192，留余量到 204 */
  grid-template-rows: 16px repeat(6, 28px);
  gap: 2px;
  width: 100%;
  align-content: start;
}
.cal-weekday {
  text-align: center;
  font-size: 10px;
  color: var(--text-4);
  padding: 2px 0;
  font-weight: 600;
}
.cal-day {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 28px;
  border-radius: 4px;
  font-size: 11px;
  color: var(--text-2);
  position: relative;
  cursor: pointer;
  transition: background 0.15s;
}
.cal-day:hover:not(.cal-empty) {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
}
.cal-empty {
  cursor: default;
}
.cal-day-num {
  line-height: 1;
}
.cal-today .cal-day-num {
  background: rgb(var(--primary-color));
  color: #fff;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}
.cal-selected:not(.cal-today) .cal-day-num {
  background: color-mix(in srgb, rgb(var(--primary-color)) 10%, var(--mix-base));
  color: rgb(var(--primary-color));
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}
.cal-dot {
  position: absolute;
  bottom: 2px;
  width: 4px;
  height: 4px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
}

/* 待办占比饼图：我新建 / 我办理 / 抄送我的 */
/*
  20261106：饼图往上贴近日历。.cal-side 用的是统一 flex gap(10px)，
  单独收紧这一档只能靠负 margin 抵消，同时去掉自身 4px 的上内边距。
*/
.origin-chart {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding-top: 0;
  margin-top: -6px;
}
/* 饼图尺寸按「日历 + 饼图整栏不滚动」定：再大就把图挤到卡片外面（这一栏 overflow-y:auto，超出只会看不见） */
.origin-chart-pie {
  width: 96px;
  height: 96px;
  border-radius: 50%;
  flex-shrink: 0;
}
.origin-chart-legend {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 4px 10px;
}
.origin-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: var(--text-3);
  white-space: nowrap;
  cursor: default;
}
.origin-legend-dot {
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
}

/* 待办列表为空时的占位文案 */
.todo-empty {
  font-size: 12px;
  color: var(--text-4);
  text-align: center;
  margin: 24px 0;
}

/* ═══ 通知公告（与 /service-hall 卡片一致，去掉「待办消息」tab）═══ */
/* 顶部两枚 tab 的观感见上方共享的 .wecom-tabs；计数用共享的 .wecom-tab-badge，本段只留轮播与列表 */

/* 轮播图（与通知公告同一卡片，整体一体） */
.sh-carousel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* 轮播视口：裁剪区域，圆角（与卡片圆角一致，使彩色轮播图铺满并贴合卡片圆角，不留白边） */
.sh-carousel-viewport {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  height: 150px;
}
/* 轨道：横向滑动切换 */
.sh-carousel-track {
  display: flex;
  height: 100%;
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
/* 单张轮播项：占满视口宽度，渐变背景 */
.sh-carousel-slide {
  position: relative;
  flex: 0 0 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}
/* 20261105-chenweihua：轮播图全部来自后台配置，只有配了跳转链接的帧才可点，
   因此手型光标从「所有帧」收窄到 .is-link，避免不可点的图片给出可点错觉 */
.sh-carousel-slide.is-link {
  cursor: pointer;
}
/* 图片说明（白字）：轮播底图是任意外部图片，压一层底部渐变保证可读 */
.sh-carousel-slide-text {
  position: relative;
  z-index: 2;
  width: 100%;
  padding: 24px 18px 12px;
  color: #fff;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.45));
}
.sh-carousel-slide-sub {
  font-size: 12px;
  line-height: 1.6;
  margin: 0;
  opacity: 0.92;
}
/* 左右切换箭头（悬停显示） */
.sh-carousel-arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.28);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  opacity: 0;
  transition:
    opacity 0.2s,
    background 0.2s;
  z-index: 3;
}
.sh-carousel-viewport:hover .sh-carousel-arrow {
  opacity: 1;
}
.sh-carousel-arrow:hover {
  background: rgba(255, 255, 255, 0.5);
}
.sh-carousel-prev {
  left: 8px;
}
.sh-carousel-next {
  right: 8px;
}
/* 底部指示点：覆盖在轮播图 slide 底部中央 */
.sh-carousel-dots {
  position: absolute;
  bottom: 10px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
  z-index: 3;
}
.sh-carousel-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--divider-base);
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.sh-carousel-dot.active {
  width: 18px;
  background: rgb(var(--primary-color));
}

/* 通知公告列表（位于轮播图下方）：占满卡片剩余高度，超出滚动 */
.sh-hero-notice-list {
  display: flex;
  flex-direction: column;
  /* 20261105 需求②：原来是写死的 210px，卡片固定高度后改为「吃掉剩余空间 + 内部滚动」，
     轮播图和 tab 高度不变，列表随卡片高度自适应。 */
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.sh-notice-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 6px;
  /* 20261120-chenweihua：行间分隔线改走令牌。原来写死 #f2f4f8，暗色下是深底上一条发亮的白线；
     令牌亮色值就是 #f2f4f8，暗色换 rgba(255,255,255,.06)，亮色零变化 */
  border-bottom: 1px solid var(--divider-soft);
  cursor: pointer;
  transition: background 0.15s;
}
.sh-notice-item:last-child {
  border-bottom: none;
}
.sh-notice-item:hover {
  background: var(--hover-bg-color);
}
.sh-notice-title {
  flex: 1;
  font-size: 14px;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sh-notice-date {
  font-size: 12px;
  color: var(--text-3);
  flex-shrink: 0;
}

/* ═══ 常用功能 ═══ */
.quick-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  /* 20261119-chenweihua：每页固定 6 个（3列×2行），行高按剩余空间均分。
     原来行高由内容撑开，卡片是固定高度（--wb-h-row3），第二行连同应用名会被裁在可视区外，
     看着就是「第二行没有名字」。改成两行等分后，两行始终完整落在卡片内。 */
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 10px;
  /* 20261105 需求②：卡片固定高度，宫格放不下时纵向滚动（align-content:start 防止行被拉伸居中） */
  flex: 1;
  min-height: 0;
  align-content: start;
  overflow-y: auto;
}
.quick-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  /* 20261119-chenweihua：压缩上下留白并居中，保证「图标48 + 间距 + 名称」在等分行高里放得下 */
  justify-content: center;
  min-height: 0;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 10px;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  font-size: 12px;
  color: var(--text-2);
  font-weight: 500;
}
.quick-item:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
  color: rgb(var(--primary-color));
  transform: translateY(-2px);
  box-shadow: 0 4px 10px color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
}
/* 20261119-chenweihua：应用名单行显示，超长用省略号，鼠标悬浮看全称（title）。
   原来允许换行，名字长的应用会把条目撑高，固定高度卡片里名字就被挤到裁切区外看不见。 */
.quick-name {
  max-width: 100%;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.quick-icon-wrap {
  position: relative;
  /* 图标不参与压缩：空间紧张时先保住图标尺寸，名称行才不会被顶出去 */
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
/* 20261118-chenweihua：图片图标铺满整个圆角块直接展示（与 wecom-apps 同规则），圆角对齐容器 12px。
   不给容器加 overflow:hidden —— NEW/角标是负偏移外挂的，裁切会被切掉，圆角由 img 自身承担 */
.quick-icon-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 12px;
  display: block;
}
.quick-icon-badge {
  position: absolute;
  top: -4px;
  right: -8px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  border-radius: 9px;
  background: #ef4444;
  color: #fff;
}
/* 常用应用分页控件（应用较多时显示） */
.quick-pagination {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin-top: 12px;
}
.quick-page-btn {
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--line-color);
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.15s ease,
    opacity 0.15s ease,
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;
}
.quick-page-btn:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.quick-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.quick-page-info {
  font-size: 12px;
  color: var(--text-2);
}

/* ═══ 系统应用区（位于网格第 3 行左列，与右侧「常用入口」等高） ═══ */
/* 20261014：原来是透明区块，夹在白色卡片之间显得没底 —— 改为与 .main-card/.right-card
 * 同一套白色卡片外观。
 * 20261029：卡片内的分类 tabs 随全页统一改用 naive-ui NTabs，样式见共享的 .wecom-tabs。 */
.app-section {
  padding: 16px 18px;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 14px;
  border: 1px solid var(--line-color);
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
}
.app-section:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}

.app-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 10px;
  /* 20261105 需求②：卡片固定高度，分类下应用较多时只在本区域内滚动，分类 tab 保持不动 */
  flex: 1;
  min-height: 0;
  align-content: start;
  overflow-y: auto;
  /* 20261118-chenweihua：首行磁贴 hover 上浮 3px（translateY），滚动容器按 padding box 裁切，
     不留顶部余量会把上浮后的上边框切掉 —— 预留与上浮量等高的 padding-top */
  padding-top: 3px;
}
.app-tile {
  position: relative;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
  padding: 14px 16px 14px 14px;
  /* 20261014：所在区块变成白色卡片后，磁贴再用容器底色就是「白底白砖」；
     改用 --fill-2（随主题自适应的浅灰）保持层次。 */
  background: var(--fill-2);
  border: 1px solid var(--line-color);
  border-radius: 16px;
  overflow: hidden;
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s,
    background-color 0.25s;
}
.app-tile:hover {
  cursor: pointer;
  background: rgb(var(--container-bg-color));
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}
.app-tile-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  flex-shrink: 0;
  transition: transform 0.25s;
}
.app-tile:hover .app-tile-icon {
  transform: scale(1.08);
}
/* 20261118-chenweihua：图片图标铺满整个圆角块直接展示（与 wecom-apps 同规则），圆角对齐容器 10px。
   不给容器加 overflow:hidden —— NEW/角标是负偏移外挂的，裁切会被切掉，圆角由 img 自身承担 */
.app-tile-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 10px;
  display: block;
}
.app-tile-new {
  position: absolute;
  top: -4px;
  right: -6px;
  font-size: 9px;
  font-weight: 700;
  color: #ff4d4f;
  background: rgb(var(--container-bg-color));
  padding: 1px 4px;
  border-radius: 4px;
  border: 1px solid #ff4d4f;
  line-height: 1.3;
}
.app-tile-badge {
  position: absolute;
  top: -4px;
  right: -6px;
  min-width: 18px;
  height: 18px;
  padding: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ff4d4f;
  color: #fff;
  font-size: 9px;
  font-weight: 700;
  border-radius: 9px;
  line-height: 1;
}
.app-tile-badge.is-text {
  background: rgb(var(--primary-color));
  padding: 0 5px;
}
.app-tile-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
  justify-content: center;
}
.app-tile-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
.app-tile-desc {
  font-size: 12px;
  color: var(--text-3);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.3;
}
/* 右侧箭头 */
.app-tile-arrow {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transform: translateX(-6px) scale(0.8);
  transition:
    transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
    opacity 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
    background-color 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
    border-color 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
    color 0.25s cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.app-tile:hover .app-tile-arrow {
  opacity: 1;
  transform: translateX(0) scale(1);
}

/* ═══ 常用资料卡片 ═══ */
/* 外层容器：透明，位于 workbench-body 的网格单元内；
 * 横向内边距由网格单元负责，自身仅保留纵向间距，避免横向双重内缩。 */
.material-section {
  padding: 0 0 12px;
  width: 100%;
  box-sizing: border-box;
}
/* 内层白色卡片：统一内边距，使标题与内容自带间距 */
.material-card {
  background: rgb(var(--container-bg-color));
  border-radius: 14px;
  padding: 16px 18px;
  border: 1px solid var(--line-color);
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
}
.material-card:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}
/* 头部右侧容器：切换按钮 + 更多 */
.material-header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
/* 视图切换按钮组 */
.view-toggle {
  display: flex;
  gap: 4px;
  background: var(--fill-2);
  padding: 3px;
  border-radius: 8px;
}
/* 更多入口 */
.material-more {
  font-size: 12px;
  color: var(--text-3);
  cursor: pointer;
  margin-left: 12px;
  white-space: nowrap;
  transition: color 0.15s;
}
.material-more:hover {
  color: rgb(var(--primary-color));
}
.view-toggle-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: none;
  background: transparent;
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}
.view-toggle-btn:hover {
  background: var(--hover-strong);
}
.view-toggle-btn.active {
  background: rgb(var(--container-bg-color));
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

/* ── 列表视图 ── */
.material-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  /* 20261105 需求②：卡片固定高度，列表占满剩余空间并自身滚动，分页条始终贴在底部 */
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.material-list-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}
.material-list-item:hover {
  background: color-mix(in srgb, rgb(var(--primary-color)) 8%, var(--mix-base));
  transform: translateY(-2px);
  box-shadow: 0 4px 10px color-mix(in srgb, rgb(var(--primary-color)) 10%, transparent);
}
.material-list-item:hover .material-list-name {
  color: rgb(var(--primary-color));
}
.material-list-item:hover .material-list-type {
  color: rgb(var(--primary-color));
  opacity: 0.8;
}
.material-list-item:hover .material-list-size {
  color: rgb(var(--primary-color));
  opacity: 0.6;
}
.material-list-item:hover .material-list-time {
  color: rgb(var(--primary-color));
  opacity: 0.6;
}
.material-list-icon {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
/*
  20261105-chenweihua：资料卡目录面包屑 + 空态。
  20261106：面包屑不再另起一行，改放标题位（与「常用资料 + 角标」二选一），所以去掉原先为独立行准备的上内边距。
  可点项主色+手型，末级 .is-current 用正文色、不可点（就是当前目录）。
  .material-empty 覆盖「配置项已失效」与「空文件夹」两种空列表，避免卡片体直接空白没有反馈。
*/
/*
  20261108-chenweihua：面包屑文字放大到与同页「常用入口」标题一致。
  「常用入口」文字走共享规则 .card-header .card-title-btn（src/styles/css/wecom-tabs.css），
  计算字号 14px；这里同步为 14px，分隔符与当前项都继承本值，因此无需逐项声明。
  flex-wrap 保持：层级过深时换行而不是撑破卡片。
*/
.material-breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  font-size: 14px;
  color: var(--text-3);
}
.material-crumb {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 4px;
  border-radius: 4px;
  cursor: pointer;
}
.material-crumb:hover {
  color: rgb(var(--primary-color));
}
.material-crumb.is-current {
  color: var(--text-1);
  cursor: default;
}
/* 分隔符与其后的层级名成组出现（v-for 只能给一个元素加 key），排布与单独书写一致 */
.material-crumb-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.material-empty {
  padding: 16px 10px;
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
}
.material-list-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: var(--text-1);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.material-list-type {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--text-3);
  min-width: 48px;
  text-align: center;
}
.material-list-size {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--text-4);
  min-width: 60px;
  text-align: right;
}
.material-list-time {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--text-4);
  min-width: 80px;
  text-align: right;
}

/* ── 宫格视图（无边框，紧凑排列） ── */
.material-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
  gap: 6px;
  /* 20261105 需求②：同 .material-list —— 占满剩余高度，条目多时本区域滚动 */
  flex: 1;
  min-height: 0;
  align-content: start;
  overflow-y: auto;
}
.material-grid-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 6px;
  border-radius: 10px;
  cursor: pointer;
  transition: background 0.15s;
}
.material-grid-item:hover {
  background: var(--fill-2);
}
.material-grid-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.material-grid-name {
  font-size: 12px;
  color: var(--text-1);
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}

/* ── 分页控件 ── */
.material-pagination {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-top: 8px;
}
.material-page-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--divider-base);
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.15s,
    opacity 0.15s,
    background-color 0.15s,
    border-color 0.15s,
    color 0.15s,
    box-shadow 0.15s;
}
.material-page-btn:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
  color: rgb(var(--primary-color));
}
.material-page-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.material-page-info {
  font-size: 12px;
  color: var(--text-2);
  min-width: 50px;
  text-align: center;
}
</style>

<!--
  全站统一的下划线 tab 观感（.wecom-tabs 尺寸适配、Tab 间距 14px、.wecom-tab-label 排布、
  .wecom-tab-badge 红色角标、不可点击卡片标题的选中态 .card-title-btn）。
  用 scoped + src 引入：外部文件里的规则经同一个 scoped 变换处理，落到本组件的 data-v 作用域上，
  :deep() 语义与写在上面的内联 scoped style 完全等价 —— 既不污染全局选择器，
  也不改变与 naive-ui 运行期注入样式的优先级关系（与改造前逐字节等效），服务大厅引同一份，
  避免两处各抄一份后走样。
-->
<style scoped src="../../../styles/css/wecom-tabs.css"></style>

<!-- 20261106：未读文章标题前的「new」标记，与 /info/portal、/info/portal/column 共用同一份规则 -->
<style scoped src="../../../styles/css/info-unread-new.css"></style>
