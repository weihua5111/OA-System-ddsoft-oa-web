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
 * <p>【为什么要先探活】后端只判配置、不探活静态产物，available=true 不代表
 * 编辑器真的在。iframe 对 404/502 错误页同样触发 load，桥接层没加载就永远等
 * 不到 ready；不做预检就会卡满就绪看门狗才降级。</p>
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { getSessionToken } from '@/utils/auth/tokenStore';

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
  }>(),
  {
    fileName: '',
    mode: 'edit',
    height: 'calc(100vh - 120px)',
    definitionId: '',
    procVersion: '',
    stepId: '',
    modelKey: '',
    instId: ''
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
// 并行验证的第二个资源：入口页引了它不等于文件真的可取（产物不全时脚本 404）
const BRIDGE_PATH = '/oa-office/common/oa-bridge.js';
// 探活已经排除服务不可达；剩下是编辑器初始化与大文件解析，保留较长兜底
const READY_TIMEOUT = 60_000;

const iframeRef = ref<HTMLIFrameElement | null>(null);
const frameLoaded = ref(false);
const ready = ref(false);
const failed = ref(false);
const noticeText = ref('');
/** 失败原因：桥接层/后端给出的原文，替换掉笼统的"未就绪"提示，便于定位是产物缺失还是文档读取失败 */
const errorText = ref('');
const probing = ref(true);
const probePassed = ref(false);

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

const src = computed(() => {
  const params = new URLSearchParams();
  params.set('embedded', '1');
  params.set('fileId', String(props.fileId));
  params.set('type', extOf(props.fileName) || 'docx');
  params.set('mode', props.mode);
  params.set('fileName', props.fileName);
  // 20261111-chenweihua：流程上下文按契约拼进 URL（桥接层 §5 读取）。
  // 空值不拼，避免把 '' 当有效 stepId 传给后端。
  if (props.definitionId) params.set('definitionId', String(props.definitionId));
  if (props.procVersion !== '' && props.procVersion !== undefined && props.procVersion !== null) {
    params.set('procVersion', String(props.procVersion));
  }
  if (props.stepId) params.set('stepId', props.stepId);
  if (props.modelKey) params.set('modelKey', props.modelKey);
  if (props.instId) params.set('instId', String(props.instId));
  const token = getSessionToken();
  if (token) params.set('token', token);
  // dev 与生产统一走主应用既有的 /dev-api 代理前缀，缺省值与 vite 配置一致
  const apiBase = (import.meta.env.VITE_APP_BASE_API as string | undefined) || '/dev-api';
  if (apiBase && apiBase !== '/') params.set('apiBase', apiBase);
  return `/oa-office/${appPage.value}/?${params.toString()}`;
});

// 探活走与 iframe 相同的入口路径但不带 token：一次性令牌不该出现在额外请求里
const probeUrl = computed(() => `/oa-office/${appPage.value}/`);

let probeSeq = 0;
let disposed = false;
let watchdog: ReturnType<typeof setTimeout> | null = null;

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
  probePassed.value = false;
  let available = false;
  try {
    const init: RequestInit = { cache: 'no-store' };
    // 入口页与桥接脚本并行取，共用同一个 900ms 闸门；任一缺失都算通道不可用
    const work = (async () => {
      const [entryRes, bridgeRes] = await Promise.all([fetch(probeUrl.value, init), fetch(BRIDGE_PATH, init)]);
      // SPA fallback 也会返回 200 的主应用首页，必须确认拿到的是接了桥接层的入口页
      return entryRes.ok && bridgeRes.ok && (await entryRes.text()).includes('oa-bridge.js');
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
  if (!available) {
    fail('oa-office 静态资源不可用（预检失败）');
    return;
  }
  probePassed.value = true;
  startWatchdog();
}

// 弹窗复用同一实例时 src 变化会重新挂载 iframe，就绪状态与探活结果必须跟着复位
watch(src, () => {
  ready.value = false;
  frameLoaded.value = false;
  failed.value = false;
  errorText.value = '';
  noticeText.value = '';
  if (watchdog) clearTimeout(watchdog);
  runProbe().catch(() => undefined);
});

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

function handleMessage(event: MessageEvent) {
  if (event.origin !== window.location.origin) return;
  if (event.source !== iframeRef.value?.contentWindow) return;
  const data = event.data as { type?: string; message?: string } | null;
  if (!data || typeof data !== 'object') return;
  switch (data.type) {
    case 'oa-office:ready':
      ready.value = true;
      break;
    case 'oa-office:saved':
      // 覆盖保存成功后给出可见反馈：原文件是同一条记录，列表里的旧值容易让人以为没保存
      showNotice('已保存：OA 原文件已覆盖更新');
      break;
    case 'oa-office:notice':
      showNotice(data.message || '保存未完成');
      break;
    case 'oa-office:unauthorized':
      fail('登录状态已失效，请重新登录');
      break;
    case 'oa-office:error':
      fail(data.message || 'oa-office 未能就绪');
      break;
    default:
      break;
  }
}

function handleFrameError() {
  fail('iframe 加载失败');
}

function retry() {
  failed.value = false;
  errorText.value = '';
  ready.value = false;
  frameLoaded.value = false;
  if (watchdog) clearTimeout(watchdog);
  // 重新探活会重建 iframe 并重新求值 src，顺带刷新一次性 token
  runProbe().catch(() => undefined);
}

onMounted(() => {
  window.addEventListener('message', handleMessage);
  // 先确认静态产物可达且接了桥接层，再挂载 iframe；否则立即让位给下一档引擎
  runProbe().catch(() => undefined);
});

onBeforeUnmount(() => {
  disposed = true;
  window.removeEventListener('message', handleMessage);
  if (watchdog) clearTimeout(watchdog);
  if (noticeTimer) clearTimeout(noticeTimer);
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
      v-if="probePassed && !failed"
      ref="iframeRef"
      :src="src"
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
  background: #fff;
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
}

.oa-office-preview__hint {
  margin: 0;
  font-size: 13px;
  color: #6b7280;
}

.oa-office-preview__error {
  color: #cb2634;
  font-size: 14px;
}

.oa-office-preview__readonly,
.oa-office-preview__notice {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  padding: 4px 12px;
  border: 1px solid #e5e7eb;
  border-radius: 4px;
  background: #fff;
  color: #4b5563;
  font-size: 12px;
  white-space: nowrap;
}

.oa-office-preview__notice {
  top: 40px;
  border-color: #f0c2c4;
  color: #cb2634;
}
</style>
