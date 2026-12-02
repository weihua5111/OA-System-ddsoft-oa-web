<script setup lang="ts">
/**
 * 20261111-chenweihua：oa-office 首通道（同源 iframe 嵌入）。
 *
 * <p>【为什么单独一个组件】后端 /fe/file/office/route 是引擎选择的唯一权威，
 * 判定为 oa-office 时由本组件承载；iframe 未就绪、登录失效、保存通道异常时
 * 统一上抛 error，由 CascadeFilePreviewModal 的级联链降级，业务侧零感知。</p>
 *
 * <p>【为什么必须同源】编辑器内的请求靠 HttpOnly refresh cookie 换发令牌，
 * 跨源拿不到 cookie；dev 由 Vite 代理 /oa-office，生产由 nginx 静态托管同一子路径。</p>
 *
 * <p>【预检与 iframe 为什么并行】后端只判配置、不探活静态产物，available=true 不代表
 * 编辑器真的在；但预检本身要等一个往返，串在 iframe 之前就是白等（最坏 900ms）。
 * 现在 iframe 立刻开始加载，预检只作「可能不可用」的快速预警：失败后给 3 秒宽限，
 * 到期仍未就绪才判失败并交给级联链 —— 错误页（404/502）同样触发 load，只看 load 判不出真假。
 * 桥接层一旦报就绪，一律以就绪为准（慢半拍的预检不能把能用的编辑器挡在错误页上）。</p>
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { getSessionToken } from '@/utils/auth/tokenStore';
import { clearOaStartContext, writeOaStartContext } from './oa-office-handoff';

const props = withDefaults(
  defineProps<{
    /** 文件 ID（fe_file_manager 主键），保存覆盖的就是这条记录 */
    fileId: string | number;
    fileName?: string;
    /** fill = 流程详情里的填写模式（编辑器顶部显示「填写模式」并由桥接层按步骤权限控制字段） */
    mode?: 'edit' | 'view' | 'fill';
    height?: string;
    /** 20261111-chenweihua：流程上下文，桥接层据此拉字段权限与已填值 */
    definitionId?: string;
    procVersion?: string | number;
    stepId?: string;
    /** 表单模型标识（流程绑定的 modelKey），权限表按它分区 */
    modelKey?: string;
    /** 流程实例 ID；发起页还没实例时为空，桥接层按 "0" 处理 */
    instId?: string;
    /**
     * 20261128-chenweihua：宿主已经取好的文档字节（blob: 地址）。
     *
     * <p>独立预览页会先按 fileId 拉一份字节再挂弹层；oa-office 通道若再自己下一份，
     * 同一份文件就下载了两遍。宿主把地址带过来，桥接层直接用它。</p>
     *
     * <p>必须是同源地址（iframe 与宿主同源，blob: 在同源下可用）；
     * 取不到时桥接层会退回自己走接口取字节，不会因此打不开文档。</p>
     */
    bytesUrl?: string;
  }>(),
  {
    fileName: '',
    mode: 'edit',
    height: 'calc(100vh - 120px)',
    definitionId: '',
    procVersion: '',
    stepId: '',
    modelKey: '',
    instId: '',
    bytesUrl: ''
  }
);

const emit = defineEmits<{
  (e: 'error', reason: string): void;
}>();

defineOptions({ name: 'OaOfficePreview' });

// 后缀 → 静态 app 子页；后端不感知编辑器目录结构，避免把前端路径写进配置
const OA_OFFICE_APPS: Record<string, string> = {
  docx: 'quire',
  xlsx: 'ledger',
  pptx: 'lectern'
};

// 20261111-chenweihua：通道「行不行」必须在 1 秒内定论，留 100ms 给级联链切换；
// 静态服务没起时不能干等就绪看门狗
const PROBE_TIMEOUT = 900;
// 20261128-chenweihua：预检失败后给 iframe 的宽限窗口。
// 【为什么还要宽限】iframe 已改成与预检并行加载（见 template），预检失败可能只是它慢半拍；
// 而错误页（404/502、SPA 回落页）同样会触发 load，看 load 判不出真假。
// 两者叠加，只有「宽限窗口到期仍未就绪」才判失败：比原来 900ms 一刀切更不容易误杀。
const PROBE_GRACE = 3000;
// 首屏包引用的判定：产物在位时入口页一定引着 core/app 的 bundle（tools/bundle.mjs 生成）。
// 【为什么不再单取 oa-bridge.js】它已被并进 app.bundle，页面上并不单独加载那个源文件，
// 单独取它既证明不了通道可用，还会每次白下 60KB。
const BUNDLE_REF = /(?:core|app)\.bundle\./;
// 探活已经排除服务不可达；剩下是编辑器初始化与大文件解析，保留较长兜底
const READY_TIMEOUT = 60_000;
// 主动刷盘（提交/暂存前）的超时：docx 序列化 + 上传 + 值同步，大文档也要给足时间
const SAVE_TIMEOUT = 30_000;

const iframeRef = ref<HTMLIFrameElement | null>(null);
const frameLoaded = ref(false);
const ready = ref(false);
const failed = ref(false);
const noticeText = ref('');
/** 失败原因：桥接层/后端给出的原文，替换掉笼统的"未就绪"提示，便于定位是产物缺失还是文档读取失败 */
const errorText = ref('');
const probing = ref(true);

/**
 * 统一失败出口：失败态、原因、上抛一次完成。
 *
 * <p>20261111-chenweihua：原实现只弹一句"静态服务未启动/产物未部署/编辑器初始化失败"，
 * 文档物理文件缺失、无权限这类业务失败也被套上同一句话，排查时完全看不出真实原因。
 * 现在把桥接层的 message 原样展示。</p>
 */
function fail(reason: string) {
  failed.value = true;
  errorText.value = reason;
  emit('error', reason);
}

/** 文档类失败：文件被删、存储不可用、无读取权限，给出可执行的处理建议 */
const isDocumentReadError = computed(() => /读取文档失败|文件不存在|物理内容|文档.*不存在/.test(errorText.value));

function extOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

const appPage = computed(() => OA_OFFICE_APPS[extOf(props.fileName)] || 'quire');

/** 当前 iframe 使用的交递号；空串表示这次启动走的是旧 query 路径 */
let handoffId = '';

/** 把启动期上下文收成一个对象：每个字段的空值语义只在这里定义一次 */
function buildStartContext(apiBase: string, token: string) {
  return {
    fileId: String(props.fileId),
    fileType: extOf(props.fileName) || 'docx',
    fileName: props.fileName,
    mode: props.mode,
    // 流程上下文按契约交给桥接层（§5 读取）。空值不传，避免把 '' 当有效 stepId 发下去。
    definitionId: props.definitionId || undefined,
    procVersion:
      props.procVersion === undefined || props.procVersion === null || props.procVersion === ''
        ? undefined
        : String(props.procVersion),
    stepId: props.stepId || undefined,
    modelKey: props.modelKey || undefined,
    instId: props.instId || undefined,
    apiBase: apiBase && apiBase !== '/' ? apiBase : undefined,
    token: token || undefined,
    // 20261128-chenweihua：宿主已经取好的字节（同源 blob: 地址）——桥接层直接用，不再下一份
    bytesUrl: props.bytesUrl || undefined
  };
}

/** 旧路径：sessionStorage 不可用时把上下文拼回 URL，参数与行为同改造前完全一致 */
function appendLegacyParams(params: URLSearchParams, apiBase: string, token: string) {
  params.set('fileId', String(props.fileId));
  params.set('type', extOf(props.fileName) || 'docx');
  params.set('mode', props.mode);
  params.set('fileName', props.fileName);
  if (props.definitionId) params.set('definitionId', String(props.definitionId));
  if (props.procVersion !== '' && props.procVersion !== undefined && props.procVersion !== null) {
    params.set('procVersion', String(props.procVersion));
  }
  if (props.stepId) params.set('stepId', props.stepId);
  if (props.modelKey) params.set('modelKey', props.modelKey);
  if (props.instId) params.set('instId', String(props.instId));
  if (token) params.set('token', token);
  if (apiBase && apiBase !== '/') params.set('apiBase', apiBase);
}

/**
 * 拼 iframe 地址。
 *
 * <p>【为什么不直接拿它当 computed 绑到 :src】iframe 的 src 一变浏览器就整页重载，
 * 用户没保存的内容当场丢。而这段地址里含 token、definitionId、procVersion、fileName
 * 等一堆启动期上下文——它们任何一个在挂载后晚到或被上游刷新，都会触发重载。
 * 所以只把它当作「打开这一刻的快照」，由 frameSrc 持有，仅在换文档/换模式时重算。</p>
 *
 * <p>20261113-chenweihua：启动上下文不再拼进 query，改由 sessionStorage 交递，
 * 地址栏只剩 {@code ?embedded=1&h=<交递号>}。这样做不只是「链接更短」：原先 token
 * 与流程上下文会被写进浏览器历史、被用户复制的地址带走、也会出现在 Referer 里。
 * 交递号是随机串，只在本标签页的 sessionStorage 里能换回内容。
 * 存储不可用（隐私模式/配额满）时退回旧的 query 拼法，桥接层两套都认 ——
 * 少一条安全屏障，也绝不能因此打不开文档。</p>
 */
function buildSrc(): string {
  const params = new URLSearchParams();
  params.set('embedded', '1');
  // dev 与生产统一走主应用既有的 /dev-api 代理前缀，缺省值与 vite 配置一致
  const apiBase = (import.meta.env.VITE_APP_BASE_API as string | undefined) || '/dev-api';
  const token = getSessionToken();

  // 换文档/重试时旧交递号上的记录已经没人读了，顺手回收，别让 sessionStorage 无限增长
  clearOaStartContext(handoffId);
  handoffId = writeOaStartContext(buildStartContext(apiBase, token));

  if (handoffId) {
    params.set('h', handoffId);
    return `/oa-office/${appPage.value}/?${params.toString()}`;
  }

  appendLegacyParams(params, apiBase, token);
  return `/oa-office/${appPage.value}/?${params.toString()}`;
}

/** iframe 当前真正加载的地址（快照，不随 props 漂移） */
const frameSrc = ref('');

/** 文档身份：只有它变了才需要重开编辑器 */
const frameIdentity = computed(() =>
  [String(props.fileId), props.mode, props.stepId || '', props.instId || '', appPage.value].join('|')
);

// 探活走与 iframe 相同的入口路径但不带 token：一次性令牌不该出现在额外请求里
const probeUrl = computed(() => `/oa-office/${appPage.value}/`);

let probeSeq = 0;
let disposed = false;
let watchdog: ReturnType<typeof setTimeout> | null = null;
/** 组件开始加载的时刻：就绪时打一行总耗时，排障时能直接看出慢在网络、文档还是排版 */
const mountedAt = performance.now();

/**
 * 在途的主动刷盘请求（requestId → 回调）。
 *
 * <p>20261112-chenweihua：流程「暂存/提交」前必须先把文档里填的值落库、把 docx 存成新版本，
 * 否则用户填了没点文档保存就提交，数据会丢。宿主发命令 → 桥接层调 L.app.save() →
 * 回 save-result，这里按 requestId 关联，避免多张表单互相串。</p>
 */
const savePending = new Map<
  string,
  { resolve: () => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }
>();
let saveSeq = 0;

/** 拒绝全部在途刷盘：编辑器重载/卸载后旧请求不会再回来，只能失败 */
function rejectPendingSaves(reason: string) {
  savePending.forEach(pending => {
    clearTimeout(pending.timer);
    pending.reject(new Error(reason));
  });
  savePending.clear();
}

/** 主动保存当前文档：docx 字节（含内容控件值）与结构化值由桥接层一次写入 */
function saveDocument(): Promise<void> {
  // 只读/查看模式没有可写内容，也没有编辑权限，跳过
  if (props.mode === 'view') return Promise.resolve();
  const win = iframeRef.value?.contentWindow;
  // 未就绪时既不能保证 docx 也不能保证结构化值落库，静默成功会让暂存/提交把
  // 未保存的内容当成已保存，必须显式失败并中止
  if (!ready.value || !win) return Promise.reject(new Error('oa-office 文档尚未就绪，请稍候再暂存或提交'));
  saveSeq += 1;
  const requestId = `save_${Date.now()}_${saveSeq}`;
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      savePending.delete(requestId);
      reject(new Error('oa-office 文档保存超时，请检查网络后重试'));
    }, SAVE_TIMEOUT);
    savePending.set(requestId, { resolve, reject, timer });
    win.postMessage({ type: 'oa-office:request-save', requestId }, window.location.origin);
  });
}

/**
 * 20261113-chenweihua：编辑器里有没有未保存的修改（宿主离开前判断用）。
 *
 * <p>【为什么问桥接层而不问 iframe 里的内核】内核的 dirty 标记（doc().dirty）
 * 是编辑器自己的状态，宿主不该越过桥接层去读内核对象；桥接层把它收成
 * {@code OaBridge.isDirty()} 这一个布尔，换编辑器内核时宿主侧零改动。</p>
 *
 * <p>取不到（iframe 还没起来 / 桥接层没加载）一律按「没有修改」处理：
 * 这时也不存在能丢失的编辑内容，返回 true 只会把用户挡在页面里出不去。</p>
 */
function isDirty(): boolean {
  const win = iframeRef.value?.contentWindow as (Window & { OaBridge?: { isDirty?: () => boolean } }) | null;
  try {
    return Boolean(win?.OaBridge?.isDirty?.());
  } catch {
    return false;
  }
}

defineExpose({ saveDocument, isDirty });

function startWatchdog() {
  if (watchdog) clearTimeout(watchdog);
  watchdog = setTimeout(() => {
    if (!ready.value && !failed.value) {
      fail('oa-office 就绪超时（文档可能过大或编辑器未完成初始化）');
    }
  }, READY_TIMEOUT);
}

async function runProbe(): Promise<void> {
  probeSeq += 1;
  const seq = probeSeq;
  probing.value = true;
  let available = false;
  try {
    // 只取入口页（3~5KB，带校验器所以多数时候是 304）：SPA fallback 也会回 200 的主应用首页，
    // 所以必须确认拿到的是引了首屏包的 oa-office 入口页。
    const work = (async () => {
      const res = await fetch(probeUrl.value, { cache: 'no-cache' });
      return res.ok && BUNDLE_REF.test(await res.text());
    })();
    // 20261111-chenweihua：超时只「判失败」，不取消请求。
    // 原先用 AbortController 掐掉，控制台必然红字 net::ERR_ABORTED（哪怕 catch 已吞掉异常），
    // 看起来像 oa-office 挂了，实际是自己在切文件/重试/关弹窗时把请求撤了。
    // 晚到的结果本来就会被下面的 seq / disposed 判定丢弃，让它跑完没有任何副作用。
    const timeout = new Promise<boolean>(resolve => {
      window.setTimeout(() => resolve(false), PROBE_TIMEOUT);
    });
    available = await Promise.race([work, timeout]);
  } catch {
    available = false;
  }
  // 卸载或切到下一份文件时，旧探活结果不能覆盖新状态
  if (disposed || seq !== probeSeq) return;
  probing.value = false;
  // 20261128-chenweihua：预检通过不再做任何事 —— iframe 早已并行跑起来，就绪由桥接层决定。
  // 失败也只是「可能不可用」：给一个短窗口，到期仍未就绪才判失败（原因见 PROBE_GRACE）。
  if (available) return;
  window.setTimeout(() => {
    if (disposed || seq !== probeSeq || ready.value || failed.value) return;
    // 窗口到期时再看一眼桥接层在不在：在，说明通道是通的（只是慢），不能杀；
    // 404/502 错误页与 SPA 回落页里没有 OaBridge，这才是真不可用。
    // 还能顺带避免误杀时销毁 iframe 引发的 net::ERR_ABORTED 红字。
    let bridge: unknown = null;
    try {
      bridge = (iframeRef.value?.contentWindow as (Window & { OaBridge?: unknown }) | null)?.OaBridge;
    } catch {
      bridge = null;
    }
    if (bridge) return;
    fail('oa-office 静态资源不可用（预检失败）');
  }, PROBE_GRACE);
}

/** 复位就绪态与看门狗；换文档、重试都走这里 */
function resetState() {
  // 编辑器要整页重载，在途的刷盘请求不可能再有回执，先失败掉，避免宿主空等 30 秒
  rejectPendingSaves('oa-office 编辑器已重新加载，保存被取消');
  ready.value = false;
  frameLoaded.value = false;
  failed.value = false;
  errorText.value = '';
  noticeText.value = '';
  if (watchdog) {
    clearTimeout(watchdog);
    watchdog = null;
  }
  // 20261128-chenweihua：iframe 与预检并行加载，看门狗从加载这一刻起算（原先挂在预检通过之后）
  startWatchdog();
}

// 只有文档身份（fileId / 模式 / 步骤 / 实例 / 编辑器页）变化才重开编辑器。
// definitionId、procVersion、token 这类启动期上下文晚到或被上游刷新时重载 iframe，
// 等于把用户正在填的内容整页刷掉——那是最难解释的一种数据丢失
watch(
  frameIdentity,
  () => {
    frameSrc.value = buildSrc();
    resetState();
    runProbe().catch(() => undefined);
  },
  { immediate: true }
);

const hintText = computed(() => {
  if (probing.value) return '正在检查 oa-office 是否可用…';
  if (frameLoaded.value) return '正在等待 oa-office 就绪…';
  return `正在打开 ${props.fileName || '文档'} …`;
});

let noticeTimer: ReturnType<typeof setTimeout> | null = null;

function showNotice(text: string) {
  noticeText.value = text;
  if (noticeTimer) clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    noticeText.value = '';
  }, 5000);
}

/** 桥接层 postMessage 的统一信封：每种事件只带自己那部分字段 */
type BridgeEnvelope = {
  type?: string;
  message?: string;
  requestId?: string;
  ok?: boolean;
  metric?: Record<string, unknown>;
};

// 20261112-chenweihua：桥接层耗时埋点只做现场收集，不改 UI、不参与刷盘协议。
// 以 window 上的数组为唯一存储，多张表单/多个实例天然汇总到同一处，也免掉全局状态管理。
const METRIC_LIMIT = 200;
type MetricsHost = Window & { oaOfficeMetrics?: Record<string, unknown>[] };

function hostMetrics(): Record<string, unknown>[] {
  const host = window as MetricsHost;
  if (!host.oaOfficeMetrics) host.oaOfficeMetrics = [];
  return host.oaOfficeMetrics;
}

function collectMetric(data: BridgeEnvelope) {
  if (!data.metric) return;
  const rows = hostMetrics();
  rows.push(data.metric);
  if (rows.length > METRIC_LIMIT) rows.shift();
}

function settleSaveResult(data: BridgeEnvelope) {
  // 主动刷盘的回执：按 requestId 精确认领，多张表单并发时不会串
  const requestId = String(data.requestId || '');
  const pending = requestId ? savePending.get(requestId) : undefined;
  if (!pending) return;
  savePending.delete(requestId);
  clearTimeout(pending.timer);
  if (data.ok) {
    pending.resolve();
  } else {
    pending.reject(new Error(data.message || 'oa-office 文档保存失败'));
  }
}

function handleReady() {
  ready.value = true;
  // 预检可能因慢半拍判成不可用，而桥接层此刻已经就绪：以实际情况为准，别把能用的编辑器挡在错误页
  failed.value = false;
  errorText.value = '';
  // 就绪后看门狗没有意义了，留着只是空转一次定时器
  if (watchdog) {
    clearTimeout(watchdog);
    watchdog = null;
  }
  // 一行现场耗时：与桥接层的 document / open 埋点一起看，就能分清慢在资源、文档下载还是排版
  // eslint-disable-next-line no-console
  console.info(`[oa-office·就绪] ${Math.round(performance.now() - mountedAt)}ms`, hostMetrics());
}

// 分发表替代 switch：新增协议事件只加一行，分发函数本身的圈复杂度不随协议增长
const messageHandlers: Record<string, (data: BridgeEnvelope) => void> = {
  'oa-office:ready': handleReady,
  'oa-office:saved': () => showNotice('已保存：OA 原文件已覆盖更新'),
  'oa-office:save-result': settleSaveResult,
  'oa-office:notice': data => showNotice(data.message || '保存未完成'),
  'oa-office:unauthorized': () => fail('登录状态已失效，请重新登录'),
  'oa-office:error': data => fail(data.message || 'oa-office 未能就绪'),
  'oa-office:metrics': collectMetric
};

function handleMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) return;
  if (event.source !== iframeRef.value?.contentWindow) return;
  const data = event.data as BridgeEnvelope | null;
  if (!data || typeof data !== 'object') return;
  messageHandlers[data.type || '']?.(data);
}

function handleFrameError() {
  fail('iframe 加载失败');
}

function retry() {
  resetState();
  // 重新取一次快照：顺带刷新一次性 token（刷新后地址变了，浏览器自然会重新加载）
  frameSrc.value = buildSrc();
  runProbe().catch(() => undefined);
}

onMounted(() => {
  window.addEventListener('message', handleMessage);
  // 探活由 frameIdentity 的 immediate watch 触发，这里不重复发请求
});

onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener('message', handleMessage);
  if (watchdog) clearTimeout(watchdog);
  if (noticeTimer) clearTimeout(noticeTimer);
  rejectPendingSaves('oa-office 编辑器已关闭，保存被取消');
  // 组件销毁后不会再有 iframe 来读这份上下文，留着只是占 sessionStorage
  clearOaStartContext(handoffId);
});
</script>

<template>
  <div class="oa-office-preview" :style="{ height }">
    <div v-if="mode === 'view'" class="oa-office-preview__readonly">只读预览，编辑请切换模式</div>
    <div v-if="noticeText" class="oa-office-preview__notice">{{ noticeText }}</div>

    <div v-if="!ready && !failed" class="oa-office-preview__loading">
      <NSpin size="large" />
      <p class="oa-office-preview__hint">{{ hintText }}</p>
    </div>
    <div v-if="failed" class="oa-office-preview__error">
      <p>{{ errorText || 'oa-office 未就绪：静态服务未启动 / 产物未部署 / 编辑器初始化失败' }}</p>
      <!-- 20261111-chenweihua：文档读取失败时给出可执行建议，避免只看到一句“未就绪”无从下手 -->
      <p v-if="isDocumentReadError" class="oa-office-preview__hint">
        文档内容读取失败：文件可能已被删除、移动，或存储服务不可用。请在文件管理中确认该文档存在，并在流程配置里重新绑定。
      </p>
      <NButton size="small" @click="retry">重新加载</NButton>
    </div>
    <iframe
      v-if="frameSrc && !failed"
      ref="iframeRef"
      :src="frameSrc"
      class="oa-office-preview__frame"
      :title="`oa-office-${fileId}`"
      @load="frameLoaded = true"
      @error="handleFrameError"
    />
  </div>
</template>

<style scoped>
.oa-office-preview {
  position: relative;
  width: 100%;
}

.oa-office-preview__frame {
  width: 100%;
  height: 100%;
  border: 0;
  background: var(--surface-bg-color);
}

.oa-office-preview__loading,
.oa-office-preview__error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  z-index: 2;
  /* 20261202-chenweihua：加载期遮罩加实色底。iframe 与预检并行加载，通道不可用时
     iframe 里会先渲染出 nginx 404 这类原始错误页，再降级到兼容阅读器——
     用户会先看到一段突兀的报错。遮罩盖住加载期，直到就绪或判定失败切走 */
  background: var(--surface-bg-color, #fff);
}

.oa-office-preview__hint {
  margin: 0;
  font-size: 13px;
  color: var(--text-2);
}

.oa-office-preview__error {
  color: #cb2634;
  font-size: 14px;
}

.oa-office-preview__readonly,
.oa-office-preview__notice {
  position: absolute;
  /* 20261113-chenweihua：8px → 0，只读提示条贴紧预览区顶部。
     下面 __notice 自己覆盖 top:40px，不受这条基值影响 */
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  padding: 4px 12px;
  border: 1px solid var(--line-color);
  border-radius: 4px;
  background: var(--surface-bg-color);
  color: var(--text-2);
  font-size: 12px;
  white-space: nowrap;
}

.oa-office-preview__notice {
  top: 40px;
  border-color: #f0c2c4;
  color: #cb2634;
}
</style>
