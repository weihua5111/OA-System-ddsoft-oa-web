<script setup lang="ts">
/**
 * 桌面端「扫码上传」入口：按钮 + 二维码弹窗 + 轮询回写。
 *
 * 三个渲染点共用这一份实现（设计器画布/预览/流程表单的 fcUpload、RenderField、FcDynamic），
 * 父组件只负责把 received 事件里的文件按各自口径写进文件列表。
 *
 * 开关由规则属性 scanUpload 决定（默认 false，老表单零变化），父组件不渲染本组件即等于关闭。
 */
import { computed, onBeforeUnmount, ref } from 'vue';
import { encodeData, rendererRect } from 'beautify-qrcode';
import {
  SCAN_UPLOAD_MAX_FILES,
  SCAN_UPLOAD_POLL_INTERVAL,
  type ScanSessionCreated,
  type ScanUploadedFile,
  buildScanUploadUrl,
  closeScanSession,
  createScanSession,
  pollScanSession,
  subscribeScanSession
} from './api';

const props = withDefaults(
  defineProps<{
    /** 与控件 accept 一致，透传给会话（手机端按它过滤） */
    accept?: string;
    maxFiles?: number;
    disabled?: boolean;
    buttonText?: string;
    size?: 'small' | 'default' | 'large';
  }>(),
  {
    accept: '',
    maxFiles: SCAN_UPLOAD_MAX_FILES,
    disabled: false,
    buttonText: '扫码上传',
    size: 'default'
  }
);

const emit = defineEmits<{
  (e: 'received', files: ScanUploadedFile[]): void;
}>();

const visible = ref(false);
const creating = ref(false);
const errorMsg = ref('');
const session = ref<ScanSessionCreated | null>(null);
const receivedCount = ref(0);
const remaining = ref(0);
const expired = ref(false);
/** 手机访问地址：默认当前 origin；本机地址时允许改（本次会话有效，不落库） */
const baseUrl = ref(window.location.origin);

const isLocalhost = computed(() => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname));

const scanUrl = computed(() => (session.value ? buildScanUploadUrl(baseUrl.value, session.value.token) : ''));

// 第三方包 beautify-qrcode 自带类型仅声明了 (data) 一个形参，
// 运行时 rendererRect(qrcode, options = {}) 支持第二参数（见其 src/renderer/rendererBase），
// 这里在调用边界补全可选参数类型，运行时传参保持不变。
const renderQrRect = rendererRect as (data: unknown, options?: Record<string, unknown>) => string;

const qrcodeUrl = computed(() => {
  if (!scanUrl.value) return '';
  try {
    const svg = renderQrRect(
      encodeData({ text: scanUrl.value, width: 220, height: 220, correctLevel: 1, isSpace: false }),
      { otherColor: '#000000', posColor: '#000000' }
    );
    return `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  } catch {
    return '';
  }
});

let pollTimer: ReturnType<typeof setInterval> | null = null;
let unsubscribe: (() => void) | null = null;

function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }
}

async function pollOnce() {
  const current = session.value;
  if (!current) return;
  try {
    const state = await pollScanSession(current.sessionId);
    // 只把「比上次多出来的」那几项交给父组件，避免重复回写
    if (state.files.length > receivedCount.value) {
      const fresh = state.files.slice(receivedCount.value);
      receivedCount.value = state.files.length;
      emit('received', fresh);
    }
    remaining.value = state.remaining;
    if (state.status === 'EXPIRED' || state.status === 'CLOSED') {
      expired.value = true;
      stopPolling();
    }
  } catch (error) {
    errorMsg.value = error instanceof Error ? error.message : '读取上传状态失败';
  }
}

function startPolling(sessionId: string) {
  stopPolling();
  pollTimer = setInterval(() => {
    pollOnce();
  }, SCAN_UPLOAD_POLL_INTERVAL);
  // 模拟层跨标签页通知：手机页传完立刻拉一次，不等下一个轮询周期
  unsubscribe = subscribeScanSession(sessionId, () => {
    pollOnce();
  });
}

async function open() {
  if (props.disabled) return;
  visible.value = true;
  creating.value = true;
  errorMsg.value = '';
  expired.value = false;
  receivedCount.value = 0;
  remaining.value = 0;
  session.value = null;
  try {
    const created = await createScanSession({ accept: props.accept, maxFiles: props.maxFiles });
    session.value = created;
    remaining.value = created.maxFiles;
    startPolling(created.sessionId);
  } catch (error) {
    errorMsg.value = error instanceof Error ? error.message : '创建扫码会话失败';
  } finally {
    creating.value = false;
  }
}

/** 关闭弹窗：停轮询 + 作废会话（令牌只能用一次会话周期） */
function close() {
  const current = session.value;
  stopPolling();
  session.value = null;
  visible.value = false;
  if (current) {
    closeScanSession(current.sessionId).catch(() => undefined);
  }
}

onBeforeUnmount(() => {
  const current = session.value;
  stopPolling();
  session.value = null;
  if (current) {
    closeScanSession(current.sessionId).catch(() => undefined);
  }
});
</script>

<template>
  <span class="fc-scan-upload-entry">
    <ElButton :size="size" :disabled="disabled" @click="open">{{ buttonText }}</ElButton>

    <ElDialog v-model="visible" title="扫码上传" width="420px" append-to-body @close="close">
      <div v-loading="creating" class="fc-scan-upload-body">
        <div v-if="errorMsg" class="fc-scan-upload-error">{{ errorMsg }}</div>

        <template v-else-if="session">
          <div class="fc-scan-upload-qrcode">
            <img v-if="qrcodeUrl" :src="qrcodeUrl" width="220" height="220" alt="扫码上传二维码" />
            <div v-else class="fc-scan-upload-error">二维码生成失败，请缩短访问地址后重试</div>
          </div>

          <div class="fc-scan-upload-tip">用手机相机或微信扫一扫，选好文件会自动回到这里</div>

          <div v-if="isLocalhost" class="fc-scan-upload-warn">
            手机访问不到本机地址，请把下面的地址改成局域网 IP 或域名
          </div>
          <ElInput v-if="isLocalhost" v-model="baseUrl" placeholder="http://局域网IP:9527" />

          <div class="fc-scan-upload-url">{{ scanUrl }}</div>

          <div class="fc-scan-upload-status">
            已收到 {{ receivedCount }} 个文件，剩余可传 {{ remaining }} 个
            <span v-if="expired">（二维码已失效，请重新打开）</span>
          </div>
        </template>
      </div>

      <template #footer>
        <ElButton @click="close">关闭</ElButton>
      </template>
    </ElDialog>
  </span>
</template>

<style scoped>
/*
 * 20261215-chenweihua：入口与本地上传按钮同一行。
 * 间距由宿主容器的 gap 负责（三个渲染点都把容器改成弹性行），这里不再自带 margin，
 * 否则会与 gap 叠加成双倍间距。
 */
.fc-scan-upload-entry {
  display: inline-block;
  flex: 0 0 auto;
}

.fc-scan-upload-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  min-height: 120px;
}

.fc-scan-upload-qrcode {
  padding: 8px;
  background: #fff;
  border: 1px solid #ebeef5;
  border-radius: 4px;
}

.fc-scan-upload-tip {
  font-size: 13px;
  color: #606266;
}

.fc-scan-upload-warn {
  font-size: 12px;
  color: #f56c6c;
  text-align: center;
}

.fc-scan-upload-url {
  max-width: 100%;
  font-size: 12px;
  color: #909399;
  word-break: break-all;
  text-align: center;
}

.fc-scan-upload-status {
  font-size: 13px;
  color: #303133;
}

.fc-scan-upload-error {
  font-size: 13px;
  color: #f56c6c;
  text-align: center;
}
</style>
