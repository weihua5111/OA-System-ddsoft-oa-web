<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 排队叫号大屏 /reservation/queue-screen：当前叫号 + 等待队列 + 已过号三列。
 * 依赖：fetchQueueList / callQueue / passQueue、localDateTimeStr、usePortalText。
 * 约束：每 5 秒轮询一次，断网保留旧数据不清屏；时钟每秒走字，卸载时清理全部定时器。
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { NButton, NEmpty, NTag } from 'naive-ui';
import { callQueue, fetchQueueList, passQueue } from '@/service/api/reservation';
import { localDateTimeStr, usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';

const { t } = usePortalText();
/** 三列展示上限：大屏可视高度有限，超出不滚动 */
const CALLING_LIMIT = 5;
const WAITING_LIMIT = 20;
const PASSED_LIMIT = 10;

const waiting = ref<Api.Reservation.QueueTicket[]>([]);
const calling = ref<Api.Reservation.QueueTicket[]>([]);
const passed = ref<Api.Reservation.QueueTicket[]>([]);
const offline = ref(false);
const refreshing = ref(false);
const acting = ref('');
const clock = ref(localDateTimeStr());
let timer: number | undefined;
let clockTimer: number | undefined;

function tickClock() {
  clock.value = localDateTimeStr();
}

async function load() {
  let res: { data?: Api.Reservation.QueueTicket[] | null; error?: unknown } | undefined;
  try {
    // 20261008-审计修复：flatRequest 对 biz 500 直接 re-throw，需要 try/catch 命中离线分支
    res = await fetchQueueList();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[queue-screen] load failed:', e);
    offline.value = true;
    return;
  }
  if (!res || res.error) {
    offline.value = true;
    return;
  }
  offline.value = false;
  const all: Api.Reservation.QueueTicket[] = res.data ?? [];
  calling.value = all.filter(tk => tk.status === 'calling').slice(0, CALLING_LIMIT);
  waiting.value = all.filter(tk => tk.status === 'waiting').slice(0, WAITING_LIMIT);
  passed.value = all.filter(tk => tk.status === 'passed').slice(0, PASSED_LIMIT);
}

async function refresh() {
  if (refreshing.value) return;
  refreshing.value = true;
  try {
    await load();
  } finally {
    refreshing.value = false;
  }
}

async function callTicket(tk: Api.Reservation.QueueTicket) {
  const key = `call-${tk.ticketNo}`;
  if (acting.value) return;
  acting.value = key;
  try {
    const res = await callQueue({ ticketNo: tk.ticketNo, windowId: tk.windowId });
    if (res?.error) {
      window.$message?.error((res.error as Error).message || '叫号失败');
      return;
    }
    window.$message?.success(`已叫号 ${tk.ticketNo}`);
    await load();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[queue-screen] call failed:', e);
    window.$message?.error('叫号失败，请重试');
  } finally {
    acting.value = '';
  }
}

async function passTicket(tk: Api.Reservation.QueueTicket, policy: 'void' | 'requeue') {
  const key = `pass-${tk.ticketNo}`;
  if (acting.value) return;
  acting.value = key;
  try {
    const res = await passQueue({ ticketNo: tk.ticketNo, policy });
    if (res?.error) {
      window.$message?.error((res.error as Error).message || '过号处理失败');
      return;
    }
    window.$message?.success(policy === 'requeue' ? `已重新排队 ${tk.ticketNo}` : `已过号 ${tk.ticketNo}`);
    await load();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[queue-screen] pass failed:', e);
    window.$message?.error('过号处理失败，请重试');
  } finally {
    acting.value = '';
  }
}

onMounted(() => {
  tickClock();
  load();
  // 大屏通常常显，但切到后台时仍跳过刷新
  timer = window.setInterval(() => {
    if (!document.hidden) load();
  }, 5000);
  clockTimer = window.setInterval(tickClock, 1000);
});
onUnmounted(() => {
  window.clearInterval(timer);
  window.clearInterval(clockTimer);
});
</script>

<template>
  <div class="rsv-qs">
    <header class="rsv-qs__head">
      <div class="rsv-qs__brand">
        <span class="rsv-qs__logo"><RsvIcon name="tv" :size="26" /></span>
        <div>
          <span class="rsv-qs__eyebrow">QUEUE SCREEN</span>
          <span class="rsv-qs__title">{{ t('nav', 'qs_title') }}</span>
        </div>
      </div>
      <div class="rsv-qs__head-right">
        <span class="rsv-qs__stat">
          <i class="is-primary" />
          叫号 {{ calling.length }}
        </span>
        <span class="rsv-qs__stat">
          <i class="is-warn" />
          等待 {{ waiting.length }}
        </span>
        <NTag v-if="offline" type="error" size="small" :bordered="false" class="rsv-qs__offline">
          {{ t('nav', 'offline') }}
        </NTag>
        <time class="rsv-qs__clock">{{ clock }}</time>
        <NButton size="small" secondary :loading="refreshing" @click="refresh">
          <template #icon><RsvIcon name="refresh" :size="14" /></template>
          刷新
        </NButton>
      </div>
    </header>

    <div class="rsv-qs__columns">
      <section class="rsv-qs__col rsv-qs__col--calling">
        <div class="rsv-qs__col-head">
          <h2>{{ t('nav', 'qs_calling') }}</h2>
          <span class="rsv-qs__limit">最多 {{ CALLING_LIMIT }} 位</span>
        </div>
        <div v-for="tk in calling" :key="tk.id" class="rsv-qs__calling">
          <div class="rsv-qs__calling-main">
            <span class="rsv-qs__no">{{ tk.ticketNo }}</span>
            <span class="rsv-qs__name">{{ tk.windowId || tk.queueType || '--' }}</span>
          </div>
          <div class="rsv-qs__calling-side">
            <span v-if="tk.callCount" class="rsv-qs__call-count">已叫 {{ tk.callCount }} 次</span>
            <div class="rsv-qs__acts">
              <NButton
                size="tiny"
                secondary
                :loading="acting === `pass-${tk.ticketNo}`"
                :disabled="!!acting"
                @click="passTicket(tk, 'void')"
              >
                过号
              </NButton>
              <NButton size="tiny" tertiary :disabled="!!acting" @click="passTicket(tk, 'requeue')">重新排队</NButton>
            </div>
          </div>
        </div>
        <NEmpty v-if="!calling.length" description="--" class="rsv-qs__blank" />
      </section>

      <section class="rsv-qs__col">
        <div class="rsv-qs__col-head">
          <h2>{{ t('nav', 'qs_waiting') }}</h2>
          <span class="rsv-qs__limit">最多 {{ WAITING_LIMIT }} 位</span>
        </div>
        <div v-for="(tk, i) in waiting" :key="tk.id" class="rsv-qs__row">
          <span class="rsv-qs__idx">{{ i + 1 }}</span>
          <span class="rsv-qs__no">{{ tk.ticketNo }}</span>
          <span class="rsv-qs__name">{{ tk.windowId || tk.queueType || '--' }}</span>
          <NButton
            size="tiny"
            secondary
            type="primary"
            class="rsv-qs__row-act"
            :loading="acting === `call-${tk.ticketNo}`"
            :disabled="!!acting"
            @click="callTicket(tk)"
          >
            叫号
          </NButton>
        </div>
        <NEmpty v-if="!waiting.length" description="--" class="rsv-qs__blank" />
      </section>

      <section class="rsv-qs__col rsv-qs__col--passed">
        <div class="rsv-qs__col-head">
          <h2>{{ t('nav', 'qs_passed') }}</h2>
          <span class="rsv-qs__limit">最多 {{ PASSED_LIMIT }} 位</span>
        </div>
        <div v-for="tk in passed" :key="tk.id" class="rsv-qs__row">
          <span class="rsv-qs__no">{{ tk.ticketNo }}</span>
          <span class="rsv-qs__name">{{ tk.windowId || tk.queueType || '--' }}</span>
          <NButton size="tiny" tertiary class="rsv-qs__row-act" :disabled="!!acting" @click="passTicket(tk, 'requeue')">
            重新排队
          </NButton>
        </div>
        <NEmpty v-if="!passed.length" description="--" class="rsv-qs__blank" />
      </section>
    </div>
  </div>
</template>

<style scoped>
/* 20261228-chenweihua：跟随系统明暗主题，默认浅色，html.dark 下保持深色大屏效果 */
.rsv-qs {
  --qs-panel: var(--pv-surface);
  --qs-border: var(--pv-border);
  --qs-text: var(--pv-text);
  --qs-muted: var(--pv-muted);
  --qs-bg: radial-gradient(circle at 22% 0%, rgb(var(--primary-color) / 0.07), transparent 42%), var(--pv-surface);
  min-height: calc(100vh - 104px);
  background: var(--qs-bg);
  color: var(--qs-text);
  padding: 22px 28px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  border-radius: var(--pv-radius);
}
html.dark .rsv-qs {
  --qs-panel: rgb(17 26 44 / 0.92);
  --qs-border: rgb(148 163 184 / 0.18);
  --qs-text: rgb(226 232 240);
  --qs-muted: rgb(148 163 184 / 0.72);
  --qs-bg: radial-gradient(circle at 22% 0%, rgb(14 165 233 / 0.14), transparent 42%), rgb(9 16 30);
}
.rsv-qs__head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 14px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--qs-border);
}
.rsv-qs__brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.rsv-qs__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 46px;
  height: 46px;
  border-radius: 12px;
  color: var(--pv-primary);
  background: rgb(var(--primary-color) / 0.16);
}
.rsv-qs__eyebrow {
  display: block;
  font-size: 10px;
  letter-spacing: 0.24em;
  color: var(--qs-muted);
}
.rsv-qs__title {
  font-size: 24px;
  font-weight: 700;
  letter-spacing: 0.28em;
  color: var(--qs-text);
}
.rsv-qs__head-right {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.rsv-qs__stat {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--qs-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-qs__stat i {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}
.rsv-qs__stat i.is-primary {
  background: var(--pv-primary);
}
.rsv-qs__stat i.is-warn {
  background: var(--pv-warning);
}
.rsv-qs__offline {
  font-size: 12px;
}
.rsv-qs__clock {
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--qs-text);
  font-variant-numeric: tabular-nums;
}
.rsv-qs__columns {
  flex: 1;
  display: grid;
  grid-template-columns: 1.25fr 1fr 0.85fr;
  gap: 18px;
  min-height: 0;
}
.rsv-qs__col {
  background: var(--qs-panel);
  border: 1px solid var(--qs-border);
  border-radius: 12px;
  padding: 16px 18px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.rsv-qs__col-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--qs-border);
}
.rsv-qs__col h2 {
  margin: 0;
  font-size: 14px;
  letter-spacing: 0.22em;
  color: var(--qs-muted);
  font-weight: 600;
}
.rsv-qs__limit {
  font-size: 11px;
  color: var(--qs-muted);
}
.rsv-qs__col--calling .rsv-qs__calling {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 13px 0;
  border-bottom: 1px solid var(--qs-border);
}
.rsv-qs__calling-main {
  min-width: 0;
}
.rsv-qs__calling .rsv-qs__no {
  display: block;
  font-size: 46px;
  font-weight: 800;
  color: var(--pv-primary);
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
.rsv-qs__calling .rsv-qs__name {
  display: block;
  margin-top: 4px;
  font-size: 16px;
  color: var(--qs-text);
}
.rsv-qs__calling-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.rsv-qs__call-count {
  font-size: 11px;
  color: var(--qs-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-qs__acts {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.rsv-qs__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid var(--qs-border);
}
.rsv-qs__idx {
  width: 24px;
  flex: none;
  font-size: 12px;
  color: var(--qs-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-qs__row .rsv-qs__no {
  font-size: 19px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--qs-text);
}
.rsv-qs__name {
  font-size: 13px;
  color: var(--qs-muted);
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rsv-qs__row-act {
  flex: none;
}
.rsv-qs__col--passed .rsv-qs__no {
  color: var(--qs-muted);
  text-decoration: line-through;
}
.rsv-qs__blank {
  color: var(--qs-muted);
  font-size: 20px;
  padding: 24px 0;
}
@media (max-width: 1080px) {
  .rsv-qs__columns {
    grid-template-columns: 1fr;
  }
  .rsv-qs__calling .rsv-qs__no {
    font-size: 38px;
  }
}
@media (max-width: 640px) {
  .rsv-qs {
    padding: 14px;
  }
  .rsv-qs__title {
    font-size: 19px;
    letter-spacing: 0.16em;
  }
}
</style>
