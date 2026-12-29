<script setup lang="ts">
/**
 * 业务模块级 AI 原生入口（20261226-chenweihua）：
 * 在基础布局按当前路由匹配六个业务模块，提供悬浮入口 + 抽屉内的意图选择、自然语言匹配、
 * 白名单 Schema 投影与 Action Gateway 执行闭环（待确认单批准/拒绝、失败重试、人工接手回经典页）。
 * 约束：体验层零业务规则；写操作必须经网关确认与幂等闸门；关闭 AI 时经典页面 100% 可用。
 */
import { computed, defineAsyncComponent, ref, watch } from 'vue';
import { NDropdown } from 'naive-ui';
import { useRoute, useRouter } from 'vue-router';
import AiNativeShell from './AiNativeShell.vue';
import AiTechIcon from '@/components/AiTechIcon/index.vue';
import type { HandoffContext, PolicyDecision, RenderNode } from './contract';
import { useActionExecutor } from './useActionExecutor';
import {
  type ModuleAiNativeConfig,
  type ModuleIntent,
  buildIntentSchema,
  buildResultSchema,
  coerceIntentArgs,
  resolveModuleIntent
} from './moduleEntry';
import { findModuleConfigByRoute } from './moduleRegistry';
import { GENERIC_PAGE_ASSISTANT_CODE, buildPageAssistantCode } from './pageAssistantRegistry';
import { moduleAiEntryOpenSeq } from './entryBridge';
import { resolveStudioFallbackRoute } from './modules/studio';
import StudioAiTaskCards from './studio/StudioAiTaskCards.vue';

// 20261229-chenweihua：通用页面助手仅在非模块页面展开时按需加载，避免拖累模块页首屏与单测加载链
const AiAssistantPanel = defineAsyncComponent(
  () => import('@/components/AiFloatingAssistant/AiAssistantPanel.vue')
);

defineOptions({ name: 'ModuleAiNativeEntry' });

/**
 * 20261229-chenweihua：模块 AI 面板改为页面常驻右侧栏（对齐 IM 右侧 aside）。
 * - 默认作为 flex 兄弟列跟随页面布局（base-layout、信息门户 / OKR / 流程外壳等 flex 行容器）；
 * - overlay 用于弹窗 / 独立全屏分支：无布局列可占，改为 fixed 贴右侧显示；
 * - 停靠态拖左边框调宽；标题栏支持切换「悬浮 / 停靠」，悬浮态可拖标题栏移动、拖四边与四角改变宽高；
 * - 收起后仅保留右侧悬浮标签入口，点击可重新展开，宽度/高度/悬浮/位置/收起状态均写入 localStorage；
 * - 20261229-chenweihua：除登录/错误页外所有页面都展示入口——未登记模块配置的页面回退为通用页面助手对话。
 */
defineProps<{
  overlay?: boolean;
}>();

const HANDOFF_STORAGE_PREFIX = 'ai-native:handoff:';
const ASIDE_TOOLS_KEY = 'ai-native:aside:tools';
const ASIDE_COLLAPSED_KEY = 'ai-native:aside:collapsed';
const ASIDE_WIDTH_KEY = 'ai-native:aside:width';
const ASIDE_HEIGHT_KEY = 'ai-native:aside:height';
const ASIDE_FLOAT_KEY = 'ai-native:aside:float';
const ASIDE_POS_KEY = 'ai-native:aside:pos';
const MIN_ASIDE_WIDTH = 280;
const DEFAULT_ASIDE_WIDTH = 340;
const MIN_ASIDE_HEIGHT = 220;

/** 登录、注册与错误页等独立页面不挂载 AI 悬浮入口 */
const HIDDEN_ROUTE_PREFIXES = ['/login', '/register', '/auth', '/403', '/404', '/500', '/exception'];

/** 悬浮态八向拖拽手柄：上 / 右 / 下 / 左四边 + 四个角 */
type ResizeDir = 't' | 'r' | 'b' | 'l' | 'tl' | 'tr' | 'bl' | 'br';
const FLOAT_HANDLES: readonly ResizeDir[] = ['t', 'r', 'b', 'l', 'tl', 'tr', 'bl', 'br'];

/** 判断当前路由是否属于登录 / 错误页，这类页面不展示 AI 入口 */
function isHiddenAssistantRoute(path: string): boolean {
  const clean = (path || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  return HIDDEN_ROUTE_PREFIXES.some(prefix => clean === prefix || clean.startsWith(`${prefix}/`));
}

/** 统一写 localStorage，存储不可用时静默降级为内存态 */
function persistKey(key: string, value: string): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
  } catch {
    // 存储不可用时忽略
  }
}

/** 20261230-chenweihua：侧栏宽度只保底最小宽度，不限制最大宽度，可任意左右拉宽 */
function clampAsideWidth(value: number): number {
  return Math.max(MIN_ASIDE_WIDTH, Math.round(value));
}

function readAsideWidth(): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_ASIDE_WIDTH;
    const saved = Number(localStorage.getItem(ASIDE_WIDTH_KEY));
    return Number.isFinite(saved) && saved > 0 ? clampAsideWidth(saved) : DEFAULT_ASIDE_WIDTH;
  } catch {
    return DEFAULT_ASIDE_WIDTH;
  }
}

function readFloatFlag(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    // 20261230-chenweihua：默认悬浮展示，仅当用户显式选择抽屉（持久化值 '0'）时使用抽屉态
    return localStorage.getItem(ASIDE_FLOAT_KEY) !== '0';
  } catch {
    return true;
  }
}

/** 悬浮态默认位置：视口右侧偏上，避免遮挡页面主操作区 */
function defaultFloatPos(width: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 24, y: 24 };
  return { x: Math.max(16, window.innerWidth - width - 32), y: 88 };
}

function readFloatPos(): { x: number; y: number } | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(ASIDE_POS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
    if (typeof parsed?.x !== 'number' || typeof parsed?.y !== 'number') return null;
    return { x: parsed.x, y: parsed.y };
  } catch {
    return null;
  }
}

/** 读取悬浮态高度；未设置过返回 null（由内容自适应高度） */
function readAsideHeight(): number | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const saved = Number(localStorage.getItem(ASIDE_HEIGHT_KEY));
    return Number.isFinite(saved) && saved > 0 ? Math.max(MIN_ASIDE_HEIGHT, Math.round(saved)) : null;
  } catch {
    return null;
  }
}

function readAsideCollapsed(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(ASIDE_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

function writeAsideCollapsed(value: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(ASIDE_COLLAPSED_KEY, value ? '1' : '0');
  } catch {
    // 存储不可用时仅保留内存态收起状态
  }
}

/** 读取模块工具区（快捷指令与结果）是否收起；默认展开 */
function readToolsCollapsed(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    return localStorage.getItem(ASIDE_TOOLS_KEY) === '1';
  } catch {
    return false;
  }
}

function writeToolsCollapsed(value: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(ASIDE_TOOLS_KEY, value ? '1' : '0');
  } catch {
    // 存储不可用时仅保留内存态折叠状态
  }
}

const route = useRoute();
const router = useRouter();
const { executing, pending, receipt, execute, approvePending, rejectPending, reset } = useActionExecutor();

const collapsed = ref(readAsideCollapsed());
// 侧栏宽度（拖拽边框/角调整）、悬浮态高度、悬浮态开关与悬浮位置
const asideWidth = ref(readAsideWidth());
const floatHeight = ref<number | null>(readAsideHeight());
const panelFloating = ref(readFloatFlag());
const floatPos = ref(readFloatPos() ?? defaultFloatPos(asideWidth.value));
/** 侧栏根元素引用：悬浮态拖上下边/角时读取真实渲染高度作为起始高度 */
const asideEl = ref<HTMLElement | null>(null);
/** 标题栏中间插槽唯一 ID：内嵌对话面板把智能体选择与新对话传送到这里 */
const assistantHeaderSlotId = `mae-aside-slot-${Math.random().toString(36).slice(2, 8)}`;
/** 模块工具区折叠状态：可收起到侧栏顶部，仅保留标题条 */
const toolsCollapsed = ref(readToolsCollapsed());
/** 20261230-chenweihua：当前页面助手是否选中，默认进入页面即选中，仅此时展示该页面的工具区 */
const pageAssistantActive = ref(true);
const queryText = ref('');
const selectedIntentId = ref('');
const notice = ref('');
const localError = ref('');
const intentSchema = ref<Record<string, unknown> | null>(null);
const resultSchema = ref<Record<string, unknown> | null>(null);
const lastArgs = ref<Record<string, unknown> | null>(null);

/** 命中已登记业务模块配置时为模块页面，否则为通用页面助手 */
const moduleConfig = computed(() => findModuleConfigByRoute(route.path));
const isModulePage = computed(() => Boolean(moduleConfig.value));
const isHiddenRoute = computed(() => isHiddenAssistantRoute(route.path));
/**
 * 20261229-chenweihua：登录 / 错误页返回 null 不渲染；
 * 其余页面必定有配置——命中模块用模块配置，未命中回退通用页面助手（标题 AI 助手）。
 */
const config = computed<ModuleAiNativeConfig | null>(() => {
  if (isHiddenRoute.value) return null;
  if (moduleConfig.value) return moduleConfig.value;
  return {
    moduleId: 'global-assistant',
    uiSchemaId: 'global-assistant',
    featureId: 'global-assistant',
    title: 'AI 助手',
    classicRoute: '',
    classicComponent: '',
    routePrefixes: [],
    intents: []
  };
});
/** 侧栏标题：模块页为「模块名 · AI 助手」，通用页面助手直接显示「AI 助手」 */
const panelTitle = computed(() => (moduleConfig.value ? `${moduleConfig.value.title} · AI 助手` : 'AI 助手'));
/** 收起态悬浮标签的提示文案 */
const expandLabel = computed(() => (moduleConfig.value ? `展开 ${moduleConfig.value.title} AI 助手` : '展开 AI 助手'));
/**
 * 20261230-chenweihua：页面助手名称由当前页面决定——
 * 模块页取模块名称，其余页面取路由标题，从哪个页面进入就是该页面的助手。
 */
const pageAssistantLabel = computed(() => {
  const meta = (route as { meta?: Record<string, unknown> } | undefined)?.meta;
  const metaTitle = typeof meta?.title === 'string' ? meta.title.trim() : '';
  const name = moduleConfig.value?.title || metaTitle || '当前页面';
  return name.endsWith('助手') ? name : `${name}助手`;
});
/**
 * 20261230-chenweihua：页面助手编码与智能体管理 /ai/agent 注册编码保持一致，
 * 模块页取 page-{moduleId}，未登记模块的页面回退通用页面助手 page-global；
 * 对话面板据此匹配已发布的页面助手，从而使用后台维护的欢迎语、快捷指令与工具能力。
 */
const pageAssistantCode = computed(() =>
  moduleConfig.value ? buildPageAssistantCode(moduleConfig.value.moduleId) : GENERIC_PAGE_ASSISTANT_CODE
);
/** 20261227-chenweihua：Studio 回退路由带 :projectId 占位，从当前路由参数/查询取真实项目 ID。 */
const studioProjectId = computed(() => {
  const params = (route as { params?: Record<string, unknown> }).params;
  const query = (route as { query?: Record<string, unknown> }).query;
  const value = params?.projectId ?? query?.projectId;
  return typeof value === 'string' ? value : '';
});
const studioPageId = computed(() => {
  const query = (route as { query?: Record<string, unknown> }).query;
  const value = query?.pageId;
  return typeof value === 'string' ? value : '';
});
const availableIntents = computed(() => config.value?.intents ?? []);
const selectedIntent = computed<ModuleIntent | null>(
  () => availableIntents.value.find(intent => intent.id === selectedIntentId.value) ?? null
);
const schemaForShell = computed(() => resultSchema.value ?? intentSchema.value);
const policyDecisions = computed<Record<string, PolicyDecision>>(() => {
  const intent = selectedIntent.value;
  if (!intent) return {};
  return {
    [intent.action]: {
      // L2 起网关即要求人工确认（ActionGatewayActionService.requiresConfirmation），前端提示同口径
      requireConfirm: intent.riskLevel >= 2,
      riskLevel: intent.riskLevel,
      allowed: true
    }
  };
});
const pendingParameters = computed(() => {
  const item = pending.value;
  if (!item) return '';
  const params = item.confirmCard?.parameters ?? item.args ?? {};
  try {
    return JSON.stringify(params, null, 2);
  } catch {
    return String(params);
  }
});
const receiptTone = computed(() => {
  const status = receipt.value?.status;
  if (status === 'SUCCESS') return 'ok';
  if (status === 'PENDING_CONFIRMATION' || status === 'PENDING_REVIEW') return 'warn';
  return 'bad';
});

watch(
  () => config.value?.moduleId,
  () => {
    clearIntentState(true);
  },
  { immediate: true }
);
// 20261230-chenweihua：每次进入或切换页面都默认选中当前页面助手，展示该页面的工具能力
watch(
  () => route.path,
  () => {
    pageAssistantActive.value = true;
  }
);

// 20261229-chenweihua：响应悬浮球 AI 面板内「AI 工具」按钮的定位请求——收起态时展开侧栏
watch(moduleAiEntryOpenSeq, () => {
  if (config.value && collapsed.value) setAsideCollapsed(false);
});

/** 切换侧栏展开/收起并持久化，收起后避免占满右侧列影响页面主体 */
function setAsideCollapsed(value: boolean): void {
  collapsed.value = value;
  writeAsideCollapsed(value);
}

function collapseAside(): void {
  setAsideCollapsed(true);
}

function expandAside(): void {
  setAsideCollapsed(false);
}

/** 20261230-chenweihua：展示模式下拉选项：悬浮 / 抽屉 */
const ASIDE_MODE_OPTIONS = [
  { label: '悬浮', key: 'float' },
  { label: '抽屉', key: 'drawer' }
];

/** 20261230-chenweihua：侧栏尺寸与定位样式——抽屉态固定贴右只设宽度，悬浮态用 left/top 固定定位并支持显式高度 */
const asideStyle = computed<Record<string, string>>(() => {
  const width = `${asideWidth.value}px`;
  if (panelFloating.value) {
    const style: Record<string, string> = { width, left: `${floatPos.value.x}px`, top: `${floatPos.value.y}px` };
    if (floatHeight.value) style.height = `${floatHeight.value}px`;
    return style;
  }
  return { width };
});

/** 拖拽起点快照：记录起始指针、宽高与左上位置，按拖动方向增量计算新几何 */
interface ResizeOrigin {
  dir: ResizeDir;
  x: number;
  y: number;
  width: number;
  height: number;
  left: number;
  top: number;
}

let resizeOrigin: ResizeOrigin | null = null;

/** 悬浮态高度上限：与 CSS max-height（100vh - 24px）保持一致，避免状态高度与渲染高度不一致 */
function clampFloatHeight(value: number): number {
  const viewportH = typeof window === 'undefined' ? 800 : window.innerHeight;
  const maxHeight = Math.max(MIN_ASIDE_HEIGHT, viewportH - 24);
  return Math.min(maxHeight, Math.max(MIN_ASIDE_HEIGHT, Math.round(value)));
}

function onResizeMove(event: PointerEvent): void {
  const origin = resizeOrigin;
  if (!origin) return;
  const dx = event.clientX - origin.x;
  const dy = event.clientY - origin.y;
  // 停靠态只有左边框手柄：向左拖变宽、向右拖变窄，右边固定
  if (!panelFloating.value) {
    asideWidth.value = clampAsideWidth(origin.width - dx);
    return;
  }
  const minGap = 8;
  let width = origin.width;
  let height = origin.height;
  let left = origin.left;
  let top = origin.top;
  // 水平方向：拖左边/左上/左下时右边固定，拖右边/右上/右下时左边固定
  if (origin.dir.includes('l')) {
    const right = origin.left + origin.width;
    width = clampAsideWidth(origin.width - dx);
    left = right - width;
    // 左边界撞到视口时收缩宽度，避免面板被拖出屏幕
    if (left < minGap) {
      left = minGap;
      width = clampAsideWidth(right - left);
    }
  } else if (origin.dir.includes('r')) {
    // 20261230-chenweihua：向右拖拽不再按视口宽度限制上限，可任意拉宽
    width = clampAsideWidth(origin.width + dx);
  }
  // 垂直方向：拖上边/左上/右上时底边固定，拖下边/左下/右下时顶边固定
  if (origin.dir.includes('t')) {
    const bottom = origin.top + origin.height;
    height = clampFloatHeight(origin.height - dy);
    top = Math.max(minGap, bottom - height);
  } else if (origin.dir.includes('b')) {
    const viewportH = typeof window === 'undefined' ? 800 : window.innerHeight;
    height = clampFloatHeight(origin.height + dy);
    // 底边不超出视口
    height = Math.min(height, Math.max(MIN_ASIDE_HEIGHT, viewportH - minGap - top));
  }
  asideWidth.value = width;
  floatPos.value = { x: left, y: top };
  // 仅上下方向拖拽时固化高度；纯左右调宽保持内容自适应高度
  if (origin.dir.includes('t') || origin.dir.includes('b')) floatHeight.value = height;
}

function stopResize(): void {
  if (!resizeOrigin) return;
  resizeOrigin = null;
  if (typeof window !== 'undefined') {
    window.removeEventListener('pointermove', onResizeMove);
    window.removeEventListener('pointerup', stopResize);
    window.removeEventListener('pointercancel', stopResize);
  }
  persistKey(ASIDE_WIDTH_KEY, String(asideWidth.value));
  // 悬浮态同步持久化位置与高度，刷新后保持用户调整后的尺寸
  if (panelFloating.value) {
    persistKey(ASIDE_POS_KEY, JSON.stringify(floatPos.value));
    if (floatHeight.value) persistKey(ASIDE_HEIGHT_KEY, String(floatHeight.value));
  }
}

/** 开始拖拽调整尺寸：停靠态固定按左边框处理，悬浮态按手柄方向处理 */
function startResize(dir: ResizeDir, event: PointerEvent): void {
  if (event.button !== 0 || typeof window === 'undefined') return;
  const floating = panelFloating.value;
  const rectHeight = asideEl.value?.getBoundingClientRect().height;
  const fallbackHeight = rectHeight && Number.isFinite(rectHeight) ? Math.round(rectHeight) : 480;
  resizeOrigin = {
    dir: floating ? dir : 'l',
    x: event.clientX,
    y: event.clientY,
    width: asideWidth.value,
    // 悬浮态未手动设过高度时，以当前实际渲染高度作为拖拽基准
    height: floatHeight.value ?? fallbackHeight,
    left: floatPos.value.x,
    top: floatPos.value.y
  };
  window.addEventListener('pointermove', onResizeMove);
  window.addEventListener('pointerup', stopResize);
  window.addEventListener('pointercancel', stopResize);
}

/** 悬浮态拖动标题栏移动面板，限制在视口内避免拖出屏幕 */
let dragOrigin: { x: number; y: number; left: number; top: number } | null = null;

function viewportMaxX(): number {
  return typeof window === 'undefined' ? 8 : Math.max(8, window.innerWidth - 96);
}

function viewportMaxY(): number {
  return typeof window === 'undefined' ? 8 : Math.max(8, window.innerHeight - 48);
}

function onDragMove(event: PointerEvent): void {
  if (!dragOrigin) return;
  floatPos.value = {
    x: Math.min(viewportMaxX(), Math.max(8, dragOrigin.left + event.clientX - dragOrigin.x)),
    y: Math.min(viewportMaxY(), Math.max(8, dragOrigin.top + event.clientY - dragOrigin.y))
  };
}

function stopDrag(): void {
  if (!dragOrigin) return;
  dragOrigin = null;
  if (typeof window !== 'undefined') {
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', stopDrag);
    window.removeEventListener('pointercancel', stopDrag);
  }
  persistKey(ASIDE_POS_KEY, JSON.stringify(floatPos.value));
}

function onHeaderPointerDown(event: PointerEvent): void {
  if (!panelFloating.value || event.button !== 0 || typeof window === 'undefined') return;
  const target = event.target as HTMLElement | null;
  // 标题栏里的按钮/输入框等交互控件不触发拖动
  if (target?.closest('button, input, textarea, a')) return;
  dragOrigin = { x: event.clientX, y: event.clientY, left: floatPos.value.x, top: floatPos.value.y };
  window.addEventListener('pointermove', onDragMove);
  window.addEventListener('pointerup', stopDrag);
  window.addEventListener('pointercancel', stopDrag);
}

/** 20261230-chenweihua：悬浮 / 抽屉切换：进入悬浮时保证面板完整落在视口内 */
function setAsideMode(mode: string): void {
  const next = mode === 'float';
  if (next === panelFloating.value) return;
  if (next) {
    floatPos.value = {
      x: Math.min(viewportMaxX(), Math.max(8, floatPos.value.x)),
      y: Math.min(viewportMaxY(), Math.max(8, floatPos.value.y))
    };
    persistKey(ASIDE_POS_KEY, JSON.stringify(floatPos.value));
    // 窗口变小后高度可能超出视口，切入悬浮时重新收敛
    if (floatHeight.value) {
      floatHeight.value = clampFloatHeight(floatHeight.value);
      persistKey(ASIDE_HEIGHT_KEY, String(floatHeight.value));
    }
  }
  panelFloating.value = next;
  persistKey(ASIDE_FLOAT_KEY, next ? '1' : '0');
}

function clearIntentState(clearQuery = false): void {
  selectedIntentId.value = '';
  notice.value = '';
  localError.value = '';
  intentSchema.value = null;
  resultSchema.value = null;
  lastArgs.value = null;
  if (clearQuery) queryText.value = '';
  reset();
}

function selectIntent(intent: ModuleIntent, autoRun = false): void {
  const current = config.value;
  if (!current) return;
  selectedIntentId.value = intent.id;
  notice.value = '';
  localError.value = '';
  resultSchema.value = null;
  lastArgs.value = null;
  reset();
  if (intent.handoffOnly) {
    intentSchema.value = null;
    return;
  }
  intentSchema.value = buildIntentSchema(current, intent);
  // 无入参的只读意图点选即执行；有入参或写意图先展示表单/说明，由用户显式提交
  if (autoRun && intent.riskLevel === 0 && (!intent.inputs || intent.inputs.length === 0)) {
    runIntent(intent, { ...(intent.args ?? {}) }).catch(() => undefined);
  }
}

async function runIntent(intent: ModuleIntent, args: Record<string, unknown>): Promise<void> {
  const current = config.value;
  if (!current) return;
  localError.value = '';
  notice.value = '';
  lastArgs.value = args;
  const res = await execute(intent.action, args);
  if (res && res.status === 'SUCCESS' && res.result) {
    resultSchema.value = buildResultSchema(current, intent, res.result);
  }
}

/**
 * 20261229-chenweihua：唯一输入框双用途——模块页优先匹配已登记语义意图并在本地执行，
 * 返回 true 表示已处理（不再走通用 AI 对话）；未命中返回 false 交给对话继续发送。
 */
function interceptAssistantSend(text: string): boolean {
  const current = moduleConfig.value;
  const content = text.trim();
  // 20261230-chenweihua：仅当前页面助手激活时才拦截语义意图，切换到其他智能体后走通用对话
  if (!current || !content || !pageAssistantActive.value) return false;
  const matched = resolveModuleIntent(content, current.intents);
  if (!matched) return false;
  queryText.value = content;
  localError.value = '';
  // 命中意图时确保工具区展开，表单 / 回执 / 待确认结果可见
  if (toolsCollapsed.value) {
    toolsCollapsed.value = false;
    writeToolsCollapsed(false);
  }
  selectIntent(matched, true);
  return true;
}

/** 折叠 / 展开模块工具区，并持久化状态 */
function toggleTools(): void {
  toolsCollapsed.value = !toolsCollapsed.value;
  writeToolsCollapsed(toolsCollapsed.value);
}

async function onShellAction(payload: {
  action: string;
  node: RenderNode;
  formValues: Record<string, unknown>;
}): Promise<void> {
  const intent = selectedIntent.value;
  if (!intent) return;
  if (payload.action !== intent.action) {
    localError.value = `动作 ${payload.action} 未绑定当前意图`;
    return;
  }
  const { args, error } = coerceIntentArgs(intent, payload.formValues ?? {});
  if (error) {
    localError.value = error;
    return;
  }
  await runIntent(intent, args);
}

function retry(): void {
  const intent = selectedIntent.value;
  if (!intent || !lastArgs.value) return;
  runIntent(intent, lastArgs.value).catch(() => undefined);
}

async function onApprove(): Promise<void> {
  const intent = selectedIntent.value;
  const current = config.value;
  const res = await approvePending();
  if (intent && current && res && res.status === 'SUCCESS' && res.result) {
    resultSchema.value = buildResultSchema(current, intent, res.result);
  }
}

async function onReject(): Promise<void> {
  await rejectPending();
}

function todayText(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * 20261227-chenweihua：失败/关闭/人工接手时携带上下文回经典页面（v5 9.5 兜底门禁）。
 * 携带：已填槽位、搜索词、日历视图日期、本次调用幂等键（即网关调用单 trace_id）与原因；
 * 同时写入 sessionStorage（按模块覆盖）与路由 query，经典页面不读取也不受影响。
 */
const HANDOFF_QUERY_KEYS: Array<[string, string]> = [
  ['action', 'aiAction'],
  ['requestKey', 'aiTrace'],
  ['viewDate', 'aiViewDate'],
  ['query', 'aiQuery']
];

function argText(args: Record<string, unknown>, key: string): string {
  const value = args[key];
  return typeof value === 'string' ? value : '';
}

function calendarViewDate(moduleId: string, args: Record<string, unknown>): string {
  if (moduleId !== 'rili-calendar') return '';
  const window = argText(args, 'startDate') || argText(args, 'endDate');
  return window || todayText();
}

function buildHandoffContext(reason: string): Record<string, string> {
  const current = config.value;
  const intent = selectedIntent.value;
  return {
    moduleId: current?.moduleId || '',
    route: current?.classicRoute || '',
    intentId: intent?.id || '',
    action: intent?.action || '',
    query: queryText.value.trim(),
    viewDate: calendarViewDate(current?.moduleId || '', lastArgs.value ?? {}),
    reason,
    requestKey: receipt.value?.requestKey || '',
    at: new Date().toISOString()
  };
}

function handoffQuery(context: Record<string, string>): Record<string, string> {
  const query: Record<string, string> = { aiHandoff: '1', aiModule: context.moduleId, aiReason: context.reason };
  for (const [field, param] of HANDOFF_QUERY_KEYS) {
    if (context[field]) query[param] = context[field];
  }
  return query;
}

function carryHandoffContext(reason: string): Record<string, string> {
  const context = buildHandoffContext(reason);
  try {
    if (typeof sessionStorage !== 'undefined' && context.moduleId) {
      sessionStorage.setItem(
        HANDOFF_STORAGE_PREFIX + context.moduleId,
        JSON.stringify({ ...context, formValues: lastArgs.value ?? {} })
      );
    }
  } catch {
    // 存储不可用时仍通过路由 query 携带上下文
  }
  return handoffQuery(context);
}

/** 含 :projectId 占位的回退路由按当前路由参数解析为真实经典编辑地址；无占位路由保持原样。 */
function resolveTargetPath(target: string): string {
  if (!target || !target.includes(':')) return target;
  return resolveStudioFallbackRoute(target, { projectId: studioProjectId.value });
}

function goClassic(reason = '人工接手'): void {
  const target = resolveTargetPath(config.value?.classicRoute || '');
  const query = carryHandoffContext(reason);
  if (target) router.push({ path: target, query }).catch(() => undefined);
}

function onHandoff(context: HandoffContext): void {
  const reason = context.reason || '人工接手';
  notice.value = `已转人工接手：${reason}`;
  const target = resolveTargetPath(context.classicRoute || config.value?.classicRoute || '');
  const query = carryHandoffContext(reason);
  if (target) router.push({ path: target, query }).catch(() => undefined);
}

function onFallback(routePath: string): void {
  const query = carryHandoffContext('回退经典页面');
  const target = resolveTargetPath(routePath);
  if (target) router.push({ path: target, query }).catch(() => undefined);
}

</script>

<template>
  <!-- 20261229-chenweihua：页面常驻右侧 AI 侧栏（对齐 IM 右侧面板观感），按当前路由展示对应模块的 AI 能力 -->
  <aside
    v-if="config && !collapsed"
    ref="asideEl"
    class="mae-root mae-aside"
    :class="{
      'mae-aside--overlay': overlay,
      'mae-aside--drawer': !panelFloating,
      'mae-aside--float': panelFloating
    }"
    :style="asideStyle"
    :aria-label="panelTitle"
  >
    <!-- 停靠态：仅左边框拖拽调宽；悬浮态：上下左右四边 + 四角共 8 个手柄拖拽改变宽高 -->
    <div
      v-if="!panelFloating"
      class="mae-resize"
      role="separator"
      aria-orientation="vertical"
      aria-label="拖动调整 AI 侧栏宽度"
      @pointerdown.stop.prevent="startResize('l', $event)"
    />
    <template v-else>
      <div
        v-for="dir in FLOAT_HANDLES"
        :key="dir"
        class="mae-handle"
        :class="`mae-handle-${dir}`"
        aria-hidden="true"
        @pointerdown.stop.prevent="startResize(dir, $event)"
      />
    </template>
    <div class="mae-aside-head" @pointerdown="onHeaderPointerDown">
      <div class="mae-aside-brand">
        <!-- 20261230-chenweihua：标题栏 AI 徽标使用与顶部 AI 按钮一致的极光漩涡图标 -->
        <span class="mae-aside-badge" aria-hidden="true">
          <AiTechIcon :size="18" />
        </span>
        <span class="mae-aside-title">{{ panelTitle }}</span>
      </div>
      <!-- 20261229-chenweihua：标题栏中间位置，承载内嵌对话面板传送来的智能体选择与新对话 -->
      <div :id="assistantHeaderSlotId" class="mae-aside-slot" />
      <div class="mae-aside-actions">
        <!-- 20261230-chenweihua：展示模式下拉选择——默认悬浮，可切换为贴右抽屉（不占页面宽度） -->
        <NDropdown
          trigger="click"
          :options="ASIDE_MODE_OPTIONS"
          :value="panelFloating ? 'float' : 'drawer'"
          @select="setAsideMode"
        >
          <NButton
            size="tiny"
            secondary
            :title="panelFloating ? '当前为悬浮，可选择抽屉贴右显示' : '当前为抽屉，可选择悬浮'"
          >
            <template #icon>
              <svg
                v-if="panelFloating"
                viewBox="0 0 16 16"
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="2.5" width="12" height="11" rx="2" />
                <rect x="7.5" y="7.5" width="4.5" height="4" rx="1" fill="currentColor" stroke="none" />
              </svg>
              <svg
                v-else
                viewBox="0 0 16 16"
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                stroke-width="1.4"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="2.5" width="12" height="11" rx="2" />
                <path d="M6 2.5v11" />
              </svg>
            </template>
            <span>{{ panelFloating ? '悬浮' : '抽屉' }}</span>
            <svg
              class="mae-mode-caret"
              viewBox="0 0 12 12"
              width="10"
              height="10"
              fill="none"
              stroke="currentColor"
              stroke-width="1.4"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M2.5 4.5 6 8l3.5-3.5" />
            </svg>
          </NButton>
        </NDropdown>
        <NButton size="tiny" quaternary title="收起 AI 侧栏" @click="collapseAside">
          <template #icon>
            <svg
              viewBox="0 0 16 16"
              width="12"
              height="12"
              fill="none"
              stroke="currentColor"
              stroke-width="1.6"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M6 3.5 10.5 8 6 12.5" />
            </svg>
          </template>
          收起
        </NButton>
      </div>
    </div>
    <!-- 20261229-chenweihua：融合侧栏——模块页顶部是可在标题条处收起的快捷指令与工具区，下方唯一输入框既做语义意图匹配也做通用 AI 对话；非模块页仅通用对话 -->
    <div class="mae-aside-scroll" :class="{ 'mae-aside-scroll--module': isModulePage }">
      <div
        class="mae-assistant-fill"
        :class="{
          'mae-assistant-fill--intent': pageAssistantActive && Boolean(selectedIntent) && !toolsCollapsed
        }"
      >
      <div
        v-if="isModulePage && pageAssistantActive"
        class="mae-tools"
        :class="{ 'mae-tools--collapsed': toolsCollapsed }"
      >
        <button type="button" class="mae-tools-toggle" :aria-expanded="!toolsCollapsed" @click="toggleTools">
          <span class="mae-tools-title">快捷指令与工具</span>
          <svg
            class="mae-tools-arrow"
            viewBox="0 0 16 16"
            width="12"
            height="12"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M4 6.5 8 10.5 12 6.5" />
          </svg>
        </button>

        <div v-show="!toolsCollapsed" class="mae-tools-body">
          <StudioAiTaskCards
            v-if="config.moduleId === 'studio'"
            :project-id="studioProjectId"
            :page-id="studioPageId"
            :ai-available="true"
            @fallback="onFallback"
          />

          <div class="mae-chips">
            <button
              v-for="intent in availableIntents"
              :key="intent.id"
              type="button"
              class="mae-chip"
              :class="{ 'mae-chip-active': selectedIntentId === intent.id }"
              :aria-pressed="selectedIntentId === intent.id"
              @click="selectIntent(intent, true)"
            >
              <span>{{ intent.label }}</span>
              <span v-if="intent.riskLevel >= 2" class="mae-chip-risk">L{{ intent.riskLevel }}</span>
            </button>
          </div>

          <p v-if="notice" class="mae-notice" role="status">{{ notice }}</p>
          <p v-if="localError" class="mae-error" role="alert">{{ localError }}</p>

          <div v-if="selectedIntent?.handoffOnly" class="mae-handoff">
            <strong>{{ selectedIntent.label }}</strong>
            <p>{{ selectedIntent.handoffReason || '该操作需在经典页面办理。' }}</p>
            <NButton size="small" type="primary" @click="goClassic('复杂写意图回经典页面')">去经典页面办理</NButton>
          </div>

          <template v-else-if="selectedIntent">
            <div class="mae-intent-head">
              <div>
                <strong>{{ selectedIntent.label }}</strong>
                <span class="mae-action-code">{{ selectedIntent.action }}</span>
              </div>
              <NButton size="tiny" quaternary @click="clearIntentState()">关闭</NButton>
            </div>

            <div v-if="receipt" class="mae-receipt" :class="`mae-receipt-${receiptTone}`" role="status">
              <span>{{ receipt.message }}</span>
              <div class="mae-receipt-actions">
                <NButton v-if="receipt.status === 'FAILED' && lastArgs" size="tiny" @click="retry">重试</NButton>
                <NButton v-if="receipt.status === 'FAILED'" size="tiny" @click="goClassic('接口失败回退')">
                  打开经典页面
                </NButton>
              </div>
            </div>

            <div v-if="pending" class="mae-pending" role="alertdialog" aria-label="待确认操作">
              <div class="mae-pending-head">
                <strong>需要人工确认</strong>
                <span>
                  确认单 {{ pending.hitlId }}
                  <template v-if="pending.risk">· 风险 {{ pending.risk }}</template>
                </span>
              </div>
              <p v-if="pending.confirmCard?.displayName" class="mae-pending-line">
                {{ pending.confirmCard.displayName }}
              </p>
              <p v-if="pending.confirmCard?.businessDefinition" class="mae-pending-line">
                {{ pending.confirmCard.businessDefinition }}
              </p>
              <pre v-if="pendingParameters" class="mae-pending-params">{{ pendingParameters }}</pre>
              <p v-if="pending.dualReviewRequired" class="mae-pending-warn">
                高风险操作需双人复核：批准后进入待二级复核状态，不会立即写入业务数据。
              </p>
              <div class="mae-pending-actions">
                <NButton size="small" :disabled="executing" @click="onReject">拒绝</NButton>
                <NButton size="small" type="primary" :loading="executing" @click="onApprove">批准执行</NButton>
              </div>
            </div>

            <AiNativeShell
              v-if="schemaForShell"
              :schema="schemaForShell"
              :ai-available="true"
              :policy-decisions="policyDecisions"
              @action="onShellAction"
              @handoff="onHandoff"
              @fallback="onFallback"
            />
          </template>
        </div>
      </div>
        <!-- 20261230-chenweihua：AI 对话区始终显示；页面助手选中时其页面的工具区与对话区上下共存 -->
        <AiAssistantPanel
          embedded
          v-model:pageAssistantActive="pageAssistantActive"
          :page-assistant-label="pageAssistantLabel"
          :page-assistant-code="pageAssistantCode"
          :header-slot-id="assistantHeaderSlotId"
          :before-send="interceptAssistantSend"
        />
      </div>
    </div>
  </aside>
  <!-- 20261229-chenweihua：收起态改为右侧悬浮标签（卡片投影 + 圆角），点击重新展开当前页面的 AI 侧栏 -->
  <button
    v-else-if="config"
    type="button"
    class="mae-root mae-collapsed"
    :title="expandLabel"
    :aria-label="expandLabel"
    @click="expandAside"
  >
    <span class="mae-collapsed-mark">AI</span>
    <span class="mae-collapsed-arrow" aria-hidden="true">›</span>
    <span class="mae-collapsed-text">助手</span>
  </button>
</template>

<style scoped>
.mae-root {
  --mae-line: var(--line-color);
  --mae-surface: var(--surface-bg-color);
  --mae-ink: var(--text-1);
  --mae-muted: var(--text-2);
  --mae-accent: rgb(var(--primary-color));
  --mae-warn: var(--danger-text);
  --mae-warn-soft: var(--danger-soft);
  --mae-ok: var(--success-color, #18a058);
}
/* 20261229-chenweihua：右侧常驻侧栏——明暗主题统一走主题变量，柔化边框与头部层次 */
.mae-aside {
  position: relative;
  display: flex;
  flex: 0 0 340px;
  flex-direction: column;
  align-self: stretch;
  width: 340px;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  color: var(--mae-ink);
  background: rgb(var(--container-bg-color));
  border-left: 1px solid rgb(var(--base-text-color) / 0.08);
}
/* 左边框拖拽调宽手柄：hover / 拖拽时高亮竖线反馈 */
.mae-resize {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  z-index: 2;
  width: 6px;
  cursor: col-resize;
  touch-action: none;
}
.mae-resize::after {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 2px;
  content: '';
  background: rgb(var(--primary-color));
  opacity: 0;
  transition: opacity 0.18s ease;
}
.mae-resize:hover::after,
.mae-resize:active::after {
  opacity: 0.45;
}
/* 20261230-chenweihua：抽屉态悬于页面右侧贴边显示，不占用页面布局宽度 */
.mae-aside--drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 900;
  box-shadow: -4px 0 18px rgb(0 0 0 / 0.1);
}
/* 20261229-chenweihua：悬浮态八向拖拽手柄——四边 + 四角，透明覆盖在面板边缘，按方向显示对应光标 */
.mae-handle {
  position: absolute;
  z-index: 2;
  touch-action: none;
}
.mae-handle-t,
.mae-handle-b {
  right: 10px;
  left: 10px;
  height: 8px;
  cursor: ns-resize;
}
.mae-handle-t {
  top: 0;
}
.mae-handle-b {
  bottom: 0;
}
.mae-handle-l,
.mae-handle-r {
  top: 10px;
  bottom: 10px;
  width: 8px;
  cursor: ew-resize;
}
.mae-handle-l {
  left: 0;
}
.mae-handle-r {
  right: 0;
}
/* 四角手柄提高层级并稍微加大命中热区，方便抓取 */
.mae-handle-tl,
.mae-handle-tr,
.mae-handle-bl,
.mae-handle-br {
  z-index: 3;
  width: 12px;
  height: 12px;
}
.mae-handle-tl {
  top: 0;
  left: 0;
  cursor: nwse-resize;
}
.mae-handle-tr {
  top: 0;
  right: 0;
  cursor: nesw-resize;
}
.mae-handle-bl {
  bottom: 0;
  left: 0;
  cursor: nesw-resize;
}
.mae-handle-br {
  right: 0;
  bottom: 0;
  cursor: nwse-resize;
}
/* 无布局列可占的分支（弹窗 / 独立全屏页）：固定贴右显示 */
.mae-aside--overlay {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 900;
  box-shadow: -4px 0 18px rgb(0 0 0 / 0.1);
}
/* 悬浮态：脱离布局列，固定定位在用户拖动的位置，圆角卡片 + 投影 */
.mae-aside--float {
  position: fixed;
  right: auto;
  bottom: auto;
  z-index: 1200;
  height: auto;
  max-height: calc(100vh - 24px);
  border: 1px solid rgb(var(--base-text-color) / 0.1);
  border-radius: 12px;
  box-shadow:
    0 12px 32px rgb(0 0 0 / 0.16),
    0 2px 8px rgb(0 0 0 / 0.08);
}
.mae-aside--float .mae-aside-head {
  cursor: move;
  user-select: none;
}
/* 20261230-chenweihua：模式按钮尾部下拉指示箭头 */
.mae-mode-caret {
  flex: 0 0 auto;
  margin-left: 2px;
  opacity: 0.65;
}
/* 暗色主题下加深悬浮面板描边与投影 */
:global(.dark) .mae-aside--float {
  border-color: rgb(var(--base-text-color) / 0.16);
  box-shadow:
    0 12px 32px rgb(0 0 0 / 0.55),
    0 2px 8px rgb(0 0 0 / 0.35);
}
.mae-aside-head {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  background: rgb(var(--base-text-color) / 0.028);
  border-bottom: 1px solid rgb(var(--base-text-color) / 0.07);
}
.mae-aside-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
/* AI 徽标：主题主色渐变胶囊，明暗主题下都清晰 */
.mae-aside-badge {
  display: inline-flex;
  flex: 0 0 22px;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  color: #fff;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.3px;
  background: linear-gradient(135deg, rgb(var(--primary-color)), rgb(var(--primary-color) / 0.72));
  border-radius: 7px;
  box-shadow: 0 2px 6px rgb(var(--primary-color) / 0.3);
}
.mae-aside-title {
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}
/* 标题栏中间插槽：自适应剩余宽度，内嵌对话面板的智能体选择与新对话居中排列 */
.mae-aside-slot {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: center;
  min-width: 0;
}
.mae-aside-actions {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 4px;
}
.mae-aside-scroll {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  padding: 12px;
  overflow: hidden;
}
/* 通用页面助手：撑满剩余高度，内部自行滚动 */
.mae-assistant-fill {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
/* 模块页面：对话区独立成卡片，至少保留 220px 高度；工具区与对话同卡片排列 */
.mae-aside-scroll--module .mae-assistant-fill {
  gap: 8px;
  min-height: 220px;
  padding: 8px;
  border: 1px solid rgb(var(--base-text-color) / 0.07);
  border-radius: 10px;
}

/* 收起态悬浮标签：贴右垂直居中，白/黑主题均用主题变量取色，配卡片投影 */
.mae-collapsed {
  position: fixed;
  top: 50%;
  right: 0;
  z-index: 900;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  width: 38px;
  padding: 12px 0 14px;
  color: rgb(var(--primary-color));
  cursor: pointer;
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-right: 0;
  border-radius: 12px 0 0 12px;
  box-shadow: -4px 6px 18px rgb(0 0 0 / 0.14);
  transform: translateY(-50%);
  transition:
    box-shadow 0.2s ease,
    transform 0.2s ease;
}
.mae-collapsed:hover {
  box-shadow: -6px 8px 24px rgb(0 0 0 / 0.2);
  transform: translateY(-50%) translateX(-2px);
}
.mae-collapsed:focus-visible {
  outline: 2px solid rgb(var(--primary-color) / 0.5);
  outline-offset: 2px;
}
.mae-collapsed-mark {
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0.5px;
}
/* 竖排方向的小箭头，提示点击可展开 */
.mae-collapsed-arrow {
  font-size: 14px;
  line-height: 1;
  opacity: 0.55;
  transform: rotate(90deg);
}
.mae-collapsed-text {
  font-size: 12px;
  line-height: 1.2;
  letter-spacing: 2px;
  writing-mode: vertical-rl;
}
/* 暗色主题下加深投影，保证悬浮层次感 */
:global(.dark) .mae-collapsed {
  border-color: rgb(var(--base-text-color) / 0.14);
  box-shadow: -4px 6px 20px rgb(0 0 0 / 0.55);
}
:global(.dark) .mae-collapsed:hover {
  box-shadow: -6px 8px 26px rgb(0 0 0 / 0.68);
}
/* 模块卡片内保证对话区至少保留 180px，工具区超出时先收缩并自身滚动 */
.mae-aside-scroll--module .mae-assistant-fill > :deep(.ai-assistant-panel) {
  min-height: 180px;
}
/* 20261230-chenweihua：展开快捷工具内容时隐藏对话记录区，仅保留底部输入框，工具区占用释放出的高度 */
.mae-aside-scroll--module .mae-assistant-fill--intent > .mae-tools {
  flex: 1 1 auto;
  min-height: 0;
}
.mae-aside-scroll--module .mae-assistant-fill--intent > :deep(.ai-assistant-panel) {
  flex: 0 0 auto;
  height: auto;
  min-height: 0;
}
.mae-assistant-fill--intent :deep(.floating-body),
.mae-assistant-fill--intent :deep(.floating-chat),
.mae-assistant-fill--intent :deep(.ai-chat-panel) {
  flex: 0 0 auto;
  height: auto;
  min-height: 0;
}
.mae-assistant-fill--intent :deep(.ai-chat-list) {
  display: none;
}
/* 20261230-chenweihua：侧栏内对话输入区去掉内边距，仅作用于嵌入侧栏的组件实例 */
.mae-assistant-fill :deep(.ai-composer) {
  position: relative;
  padding: 0;
}
/* 20261230-chenweihua：输入区高度与输入框一致，发送按钮绝对悬浮在输入框右下角原位 */
.mae-assistant-fill :deep(.ai-composer > .n-input) {
  width: 100%;
}
.mae-assistant-fill :deep(.ai-composer > .n-input .n-input-wrapper) {
  height: 100%;
}
/* 20261230-chenweihua：侧栏内输入框加高，默认保留约 4 行可视输入空间 */
.mae-assistant-fill :deep(.ai-composer .n-input__textarea-el),
.mae-assistant-fill :deep(.ai-composer .n-input__textarea-mirror) {
  min-height: 82px !important;
}
.mae-assistant-fill :deep(.ai-composer .n-input) {
  --n-padding-right: 70px !important;
}
.mae-assistant-fill :deep(.ai-composer-actions) {
  position: absolute;
  right: 8px;
  bottom: 8px;
  margin-top: 0;
  pointer-events: none;
}
.mae-assistant-fill :deep(.ai-composer-actions > *) {
  pointer-events: auto;
}
/* 模块工具区：快捷指令与执行结果收纳在对话顶部，高度不足时自身滚动 */
.mae-tools {
  display: flex;
  flex: 0 1 auto;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  overflow: hidden;
}
/* 折叠标题条：点击可在顶部收起 / 展开整个工具区 */
.mae-tools-toggle {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  padding: 7px 10px;
  color: var(--mae-ink);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  background: rgb(var(--base-text-color) / 0.035);
  border: 1px solid rgb(var(--base-text-color) / 0.07);
  border-radius: 8px;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease;
}
.mae-tools-toggle:hover {
  background: rgb(var(--primary-color) / 0.08);
  border-color: rgb(var(--primary-color) / 0.32);
}
.mae-tools-toggle:focus-visible {
  outline: 2px solid rgb(var(--primary-color) / 0.5);
  outline-offset: 1px;
}
.mae-tools-arrow {
  flex: 0 0 auto;
  opacity: 0.65;
  transition: transform 0.18s ease;
}
.mae-tools--collapsed .mae-tools-arrow {
  transform: rotate(-90deg);
}
.mae-tools-body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  overflow-y: auto;
}
/* 20261230-chenweihua：子面板按自身内容高度完整占位，不被 flex 压缩导致内容溢出容器边框；超出高度由工具区自身滚动 */
.mae-tools-body > :deep(*) {
  flex: 0 0 auto;
}
/* 20261230-chenweihua：Schema 工作台面板在内容不足时撑满工具区到底部，超出时仍由工具区滚动 */
.mae-tools-body > :deep(.ans-root) {
  flex: 1 0 auto;
}
.mae-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.mae-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 11px;
  border: 1px solid transparent;
  border-radius: 999px;
  background: rgb(var(--base-text-color) / 0.045);
  color: var(--mae-ink);
  font-size: 12px;
  line-height: 1.4;
  cursor: pointer;
  transition:
    background-color 0.16s ease,
    border-color 0.16s ease,
    color 0.16s ease,
    box-shadow 0.16s ease;
}
.mae-chip:hover {
  background: rgb(var(--primary-color) / 0.08);
  border-color: rgb(var(--primary-color) / 0.32);
  color: var(--mae-accent);
}
.mae-chip-active {
  background: rgb(var(--primary-color) / 0.12);
  border-color: rgb(var(--primary-color) / 0.45);
  color: var(--mae-accent);
  font-weight: 500;
  box-shadow: 0 2px 8px rgb(var(--primary-color) / 0.16);
}
.mae-chip-risk {
  padding: 0 4px;
  border-radius: 3px;
  background: var(--mae-warn-soft);
  color: var(--mae-warn);
  font-size: 10px;
}
.mae-notice {
  margin: 0;
  font-size: 12px;
  color: var(--mae-accent);
}
.mae-error {
  margin: 0;
  padding: 6px 10px;
  border-radius: 5px;
  background: var(--mae-warn-soft);
  color: var(--mae-warn);
  font-size: 12px;
}
.mae-intent-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 13px;
}
.mae-action-code {
  margin-left: 8px;
  color: var(--mae-muted);
  font-size: 11.5px;
}
.mae-handoff,
.mae-pending {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 10px;
  background: var(--mae-surface);
}
.mae-handoff p {
  margin: 0;
  color: var(--mae-muted);
  font-size: 12px;
  line-height: 1.6;
}
.mae-receipt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--mae-line);
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.5;
}
.mae-receipt-ok {
  border-color: var(--mae-ok);
  color: var(--mae-ok);
}
.mae-receipt-warn {
  border-color: var(--mae-warn);
  color: var(--mae-warn);
}
.mae-receipt-bad {
  border-color: var(--mae-warn);
  background: var(--mae-warn-soft);
  color: var(--mae-warn);
}
.mae-receipt-actions,
.mae-pending-actions {
  display: flex;
  flex: 0 0 auto;
  gap: 8px;
}
.mae-pending {
  border-color: var(--mae-warn);
  background: var(--mae-warn-soft);
}
.mae-pending-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 10px;
  font-size: 12.5px;
}
.mae-pending-head span {
  color: var(--mae-muted);
  font-size: 11.5px;
}
.mae-pending-line {
  margin: 0;
  color: var(--mae-muted);
  font-size: 12px;
  line-height: 1.6;
}
.mae-pending-params {
  margin: 0;
  max-height: 120px;
  overflow: auto;
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--mae-surface);
  color: var(--mae-muted);
  font-size: 11.5px;
}
.mae-pending-warn {
  margin: 0;
  color: var(--mae-warn);
  font-size: 12px;
}
@media (prefers-reduced-motion: reduce) {
  .mae-collapsed,
  .mae-chip {
    transition: none;
  }
}
</style>
