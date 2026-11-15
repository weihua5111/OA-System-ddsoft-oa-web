<script setup lang="ts">
/**
 * mini-office 在线预览/编辑通道（iframe 嵌入，对齐集成方案第四/五章）。
 *
 * - 同源部署（生产 /mini-office/ 子路径、dev 由 Vite 代理）天然带登录 cookie；
 * - 开发态跨端口时用一次性 token：iframe URL 携带当前 access token，
 *   mini-office 读取后 replaceState 抹掉，不落长期存储；
 * - 主题色/明暗通过 postMessage 动态下发（mini-office themeBridge 已实现接收端），
 *   并监听 request-theme 请求回执；
 * - mini-office 侧 unauthorized → postMessage 通知本组件 → 上抛给级联链/用户。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton, NSpin } from 'naive-ui';
import { useThemeStore } from '@/store/modules/theme';
import { getSessionToken } from '@/utils/auth/tokenStore';

const props = withDefaults(
  defineProps<{
    /** 文件 ID（fe_file_manager 主键） */
    fileId: string | number;
    /** 文件名（加载提示展示用） */
    fileName?: string;
    /** 打开模式 */
    mode?: 'edit' | 'view';
    /** 高度 */
    height?: string;
    /** 新建场景的类型（无 fileId 时用 blank 入口） */
    blankType?: string;
  }>(),
  {
    fileName: '',
    mode: 'edit',
    height: 'calc(100vh - 120px)',
    blankType: ''
  }
);

const emit = defineEmits<{
  (e: 'error', reason: string): void;
  (e: 'saved'): void;
}>();

defineOptions({ name: 'MiniOfficePreview' });

const iframeRef = ref<HTMLIFrameElement | null>(null);
/** load ≠ 就绪：iframe 对 404 错误页也触发 load；真正撤加载层靠 mini-office 的 ready 消息 */
const frameLoaded = ref(false);
const ready = ref(false);
const failed = ref(false);

/**
 * iframe 基址：与 oa-web 同源（dev 走 Vite 代理 /mini-office → 1420；生产为静态子路径），
 * 绝不在前端写死后端端口——引擎与部署形态解耦。
 */
const src = computed(() => {
  const params = new URLSearchParams();
  if (props.fileId) params.set('fileId', String(props.fileId));
  if (props.blankType) params.set('type', props.blankType);
  params.set('mode', props.mode);
  const token = getSessionToken();
  if (token) params.set('token', token);
  // API 前缀统一经 ?apiBase 显式传入，dev 与生产走同一条通道（都打到主应用既有的
  // /dev-api 代理前缀）：开发态是 Vite proxy 剥前缀转发 8083，生产态是 nginx
  // location /dev-api/ proxy_pass 剥前缀转发后端。不传的话 mini-office 会请求
  // 同源根路径（/fe/...），命中 SPA 的 try_files 回落拿到 index.html。
  const apiBase = import.meta.env.VITE_APP_BASE_API as string | undefined;
  if (apiBase && apiBase !== '/') {
    params.set('apiBase', apiBase);
  }
  const themeStore = useThemeStore();
  params.set('themeColor', themeStore.themeColor);
  params.set('scheme', themeStore.darkMode ? 'dark' : 'light');
  return `/mini-office/?${params.toString()}`;
});

// 同实例切换文件（弹窗复用）时 src 变化、iframe 重新加载，就绪状态必须跟着复位，
// 否则上一个文件的 ready 会让新文件瞬间「已就绪」而盖掉加载提示
watch(src, () => {
  ready.value = false;
  frameLoaded.value = false;
  failed.value = false;
});

// 主应用运行期切主题色/明暗时实时下发（iframe 不重载）。
// 监听的是 themeStore 的两个平铺状态而不是整个 settings：
// 其它主题项（布局/字号）变化对编辑器无意义，跟着发消息纯属噪音。
watch(
  () => {
    const themeStore = useThemeStore();
    return `${themeStore.themeColor}|${themeStore.darkMode}`;
  },
  () => {
    if (ready.value) postTheme();
  }
);

function postTheme() {
  const win = iframeRef.value?.contentWindow;
  if (!win) return;
  const themeStore = useThemeStore();
  // 同源场景可直接指定 origin；部署形态不明时用 '*' 并由接收端校验来源不可行，
  // 这里回发也走同源判定：生产同源、dev 代理后同源，'*' 仅覆盖消息本身不含敏感数据（主题色）
  win.postMessage(
    {
      type: 'theme',
      themeColor: themeStore.themeColor,
      scheme: themeStore.darkMode ? 'dark' : 'light'
    },
    window.location.origin
  );
}

function handleMessage(event: MessageEvent) {
  if (event.source !== iframeRef.value?.contentWindow) return;
  // 20261112-chenweihua：source 校验之外补 origin 校验（审计 L7）——iframe 被导航到
  // 第三方后 source 仍可能匹配旧引用，双重校验才闭合
  if (event.origin !== window.location.origin) return;
  const data = event.data as { type?: string } | null;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'request-theme') {
    // mini-office 主题桥接就绪的信号（加载完成才请求主题）；回发当前主题让配色即刻跟随 oa-web
    postTheme();
    ready.value = true;
  } else if (data.type === 'ready') {
    ready.value = true;
  } else if (data.type === 'saved') {
    emit('saved');
  } else if (data.type === 'unauthorized') {
    failed.value = true;
    emit('error', '登录状态已失效，请重新登录');
  }
}

let watchdog: ReturnType<typeof setTimeout> | null = null;

function retry() {
  failed.value = false;
  ready.value = false;
  frameLoaded.value = false;
  // 重新加载 iframe（dev 场景最常见原因是 mini-office 还没起来）
  iframeRef.value?.contentWindow?.location.reload();
}

onMounted(() => {
  window.addEventListener('message', handleMessage);
  // 60 秒没等到就绪信号（dev 没起 / 产物没部署 / 资源 404）就明确报错，
  // 不给用户留一个无限转圈的白框。不能用 iframe load 判就绪：404 错误页同样触发 load。
  watchdog = setTimeout(() => {
    if (!ready.value && !failed.value) {
      failed.value = true;
    }
  }, 60_000);
});

onBeforeUnmount(() => {
  window.removeEventListener('message', handleMessage);
  if (watchdog) clearTimeout(watchdog);
});
</script>

<template>
  <div class="mini-office-preview" :style="{ height }">
    <div v-if="!ready && !failed" class="mini-office-preview__loading">
      <NSpin size="large" />
      <p class="mini-office-preview__hint">
        {{ frameLoaded ? '正在等待 mini-office 就绪…' : `正在打开 ${fileName || '文档'} …` }}
      </p>
    </div>
    <div v-if="failed" class="mini-office-preview__error">
      <p>mini-office 未能就绪（dev 需先启动其服务，生产需部署产物到 /mini-office/）</p>
      <NButton size="small" @click="retry">重新加载</NButton>
    </div>
    <iframe
      v-show="!failed"
      ref="iframeRef"
      :src="src"
      class="mini-office-preview__frame"
      :title="`mini-office-${fileId}`"
      @load="frameLoaded = true"
      @error="
        failed = true;
        emit('error', 'iframe load error');
      "
    />
  </div>
</template>

<style scoped>
.mini-office-preview {
  position: relative;
  width: 100%;
}

.mini-office-preview__frame {
  width: 100%;
  height: 100%;
  border: 0;
  background: var(--surface-bg-color);
}

.mini-office-preview__loading,
.mini-office-preview__error {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  z-index: 2;
}

.mini-office-preview__hint {
  margin: 0;
  font-size: 13px;
  color: var(--text-2);
}

.mini-office-preview__error {
  color: #cb2634;
  font-size: 14px;
}
</style>
