<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 二维码凭证展示组件：
 *   - dynamic 模式：每 dynamicRefreshSec 秒调 /qr/refresh 换新码，倒计时显示；刷新失败降级提示；
 *   - static_inline 模式：直接渲染内联静态票（可离线显示）。
 *
 * 依赖：credential 接口
 * 被依赖：访客通行码页 / 订单详情凭证区 / 报名电子票页
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { encodeData, rendererRect } from 'beautify-qrcode';
import { fetchCredential, refreshQr } from '@/service/api/reservation';
import i18n from '@/locales';

interface Props {
  orderId: string;
  qrMode: Api.Reservation.QrMode;
  /** dynamic 模式刷新间隔秒数，取运行时配置 dynamicRefreshSec */
  refreshSec?: number;
}

const props = withDefaults(defineProps<Props>(), { refreshSec: 60 });

const credential = ref<Api.Reservation.Credential | null>(null);
const qrUrl = ref('');

/**
 * 实际生效的刷新周期。
 * 20261007-chenweihua（P4 审计修复）：原代码在 refresh() 里用 `props.refreshSec` 重置倒计时，
 * 而 props.refreshSec 是调用方的兜底默认（60s）。首次挂载时后端下发的 dynamicRefreshSec
 * 确实被取了值，但第一次换码后就被打回 60 —— 后端配 30s 只有第一轮按 30s 走，
 * 配置改了也不生效。这里把解析出来的周期固化下来，之后每轮都用它重置。
 */
/** 20261228-chenweihua：初始周期通过函数读取，规避 setup 根作用域直接读 props 的告警（语义不变） */
function initialRefreshSec() {
  return props.refreshSec ?? 60;
}
const effectiveSec = ref(initialRefreshSec());
const remainSec = ref(initialRefreshSec());
const degraded = ref(false);
// 降级提示文案：从内置语言包取 common.refresh，组件内不用全局 $t
const refreshText = computed(() => i18n.global.t('common.refresh'));
let timer: ReturnType<typeof setInterval> | null = null;

/** 后端 qrUrl 是扫码落地页 URL（不是图片），前端用项目已有 beautify-qrcode 渲染成 SVG（审计修复：原实现直接 <img :src> 展示的是 JSON 页，不是二维码） */
function renderQr(text: string) {
  try {
    const svg = rendererRect(encodeData({ text, width: 220, height: 220, correctLevel: 0, isSpace: false }));
    qrUrl.value = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
  } catch {
    qrUrl.value = '';
  }
}

async function refresh() {
  try {
    const res = await refreshQr(props.orderId);
    // 20261228-chenweihua：业务错误同样要降级，否则倒计时归零后每秒重复请求换码
    if (res.error) {
      degraded.value = true;
      return;
    }
    // 20261228-chenweihua：后端可能只回 dynamicToken（qrUrl 为空），此前会一直停在 0s 且不换码
    const text = res.data?.qrUrl || res.data?.dynamicToken || '';
    if (text) {
      renderQr(text);
      remainSec.value = effectiveSec.value;
      degraded.value = false;
    }
  } catch {
    // 刷新失败不中断展示，降级为提示用户手动刷新页面
    degraded.value = true;
  }
}

function tick() {
  remainSec.value -= 1;
  if (remainSec.value <= 0) {
    refresh();
  }
}

onMounted(async () => {
  try {
    const res = await fetchCredential(props.orderId);
    if (res.data) {
      credential.value = res.data;
      // 审计修复：刷新周期优先取后端下发的 dynamicRefreshSec（签发时可配置），
      // 前端 props.refreshSec 仅作兑底
      if (res.data.dynamicRefreshSec) {
        effectiveSec.value = res.data.dynamicRefreshSec;
        remainSec.value = res.data.dynamicRefreshSec;
      }
      // 20261228-chenweihua：qrUrl 为空时回退到 qrToken（演示与轻量后端只签发 token），
      // 否则页面只剩占位方块
      const text = res.data.qrUrl || res.data.qrToken || '';
      if (res.data.qrMode === 'dynamic' && text) {
        renderQr(text);
      } else if (res.data.qrUrl) {
        // 静态内联模式：后端给的可直接展示的图片/内容
        qrUrl.value = res.data.qrUrl;
      } else if (text) {
        renderQr(text);
      }
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[QrDisplay] load credential failed:', e);
  }
  if (props.qrMode === 'dynamic') {
    timer = setInterval(tick, 1000);
  }
});

onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

const expireText = computed(() => credential.value?.validTo ?? '');
</script>

<template>
  <div class="rsv-qr">
    <div class="rsv-qr__canvas">
      <!-- 后端返回可直接 <img> 展示的 qrUrl（data URI 或 oss 链接） -->
      <img v-if="qrUrl" :src="qrUrl" alt="qr" class="rsv-qr__img" />
      <div v-else class="rsv-qr__placeholder" />
    </div>
    <NTag v-if="qrMode === 'dynamic' && !degraded" size="small" round :bordered="false" class="rsv-qr__countdown">
      {{ remainSec }}s
    </NTag>
    <NAlert v-if="degraded" type="warning" :bordered="false" class="rsv-qr__degraded">{{ refreshText }}</NAlert>
    <NText v-if="expireText" depth="3" class="rsv-qr__valid">{{ expireText }}</NText>
  </div>
</template>

<style scoped>
.rsv-qr {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.rsv-qr__canvas {
  width: 200px;
  height: 200px;
  border: 1px solid var(--rsv-border, #e8ecf2);
  border-radius: var(--rsv-radius, 8px);
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--surface-bg-color);
  padding: 12px;
}
.rsv-qr__img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.rsv-qr__placeholder {
  width: 100%;
  height: 100%;
  background: repeating-linear-gradient(45deg, #f1f5f9 0 8px, #fff 8px 16px);
  border-radius: 4px;
}
.rsv-qr__countdown {
  font-variant-numeric: tabular-nums;
}
.rsv-qr__degraded {
  font-size: 12px;
}
.rsv-qr__valid {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
</style>
