<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 排队叫号大屏 /reservation/queue-screen：等待队列 + 当前呼叫 + 已过号。
 * 大屏风格：深底大字，不做花哨动画（BI 大屏之外的另一处深色例外）。
 * 每 5 秒轮询刷新，断网时保留上次数据不清屏。
 *
 * 20261007-chenweihua（P4 审计修复）：原实现用
 * `workbench/pending?tab=queue_waiting|queue_calling|queue_passed` 分三次拉队列，
 * 而后端 workbenchTab 只认 pending_accept/pending_dispatch/sla_warn，
 * 未知 Tab 走「不加条件」分支 → 三列拿到的是同一份全量订单，
 * 大屏显示的不是队列而是订单流水。现改用专用接口 GET /reservation/queue/list
 * 一次拿全量，再按 status（waiting/calling/passed）分组，请求数从 3 降到 1。
 *
 * 依赖：fetchQueueList
 * 约束：不引第三方大屏库；号码用 tabular-nums 大字号。
 * UI：NaiveUI（NTag/NEmpty；大屏深底大字为 BI 类页面的既定特例，布局保留纯 CSS）
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { fetchQueueList } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

/** 三列各自的展示条数上限：大屏可视高度有限，超出部分不做滚动（滚动会让远处看不清） */
const CALLING_LIMIT = 5;
const WAITING_LIMIT = 20;
const PASSED_LIMIT = 10;

const waiting = ref<Api.Reservation.QueueTicket[]>([]);
const calling = ref<Api.Reservation.QueueTicket[]>([]);
const passed = ref<Api.Reservation.QueueTicket[]>([]);
const offline = ref(false);
let timer: number | undefined;

async function load() {
  let res: { data?: Api.Reservation.QueueTicket[] | null; error?: unknown } | undefined;
  try {
    // 20261008-审计修复：biz 500 会被 flatRequest re-throw，不会走进 res.error，
    // 需要 try/catch 才能命中「保留旧数据」的离线分支
    res = await fetchQueueList();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[queue-screen] load failed:', e);
    offline.value = true;
    return;
  }
  if (!res || res.error) {
    // 断网保留旧数据不清屏，只挂离线标记
    offline.value = true;
    return;
  }
  offline.value = false;
  // 显式标注：request 封装在泛型推断失败时会退化成 any[]，
  // 不标注会让下面的 filter 回调参数变成隐式 any（TS7006）。
  const all: Api.Reservation.QueueTicket[] = res.data ?? [];
  calling.value = all.filter(tk => tk.status === 'calling').slice(0, CALLING_LIMIT);
  waiting.value = all.filter(tk => tk.status === 'waiting').slice(0, WAITING_LIMIT);
  passed.value = all.filter(tk => tk.status === 'passed').slice(0, PASSED_LIMIT);
}

onMounted(() => {
  load();
  // 大屏通常常显，但切到后台时仍跳过刷新
  timer = window.setInterval(() => {
    if (!document.hidden) load();
  }, 5000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <div class="rsv-qs">
    <header class="rsv-qs__head">
      <span class="rsv-qs__title">{{ t('nav', 'qs_title') }}</span>
      <NTag v-if="offline" type="error" size="small" :bordered="false" class="rsv-qs__offline">
        {{ t('nav', 'offline') }}
      </NTag>
    </header>

    <div class="rsv-qs__columns">
      <!-- 当前呼叫：最醒目 -->
      <section class="rsv-qs__col rsv-qs__col--calling">
        <h2>{{ t('nav', 'qs_calling') }}</h2>
        <div v-for="t in calling" :key="t.id" class="rsv-qs__calling">
          <span class="rsv-qs__no">{{ t.ticketNo }}</span>
          <span class="rsv-qs__name">{{ t.windowId || t.queueType || '--' }}</span>
        </div>
        <NEmpty v-if="!calling.length" description="--" class="rsv-qs__blank" />
      </section>

      <!-- 等待队列 -->
      <section class="rsv-qs__col">
        <h2>{{ t('nav', 'qs_waiting') }}</h2>
        <div v-for="(t, i) in waiting" :key="t.id" class="rsv-qs__row">
          <span class="rsv-qs__idx">{{ i + 1 }}</span>
          <span class="rsv-qs__no">{{ t.ticketNo }}</span>
          <span class="rsv-qs__name">{{ t.windowId || t.queueType || '--' }}</span>
        </div>
        <NEmpty v-if="!waiting.length" description="--" class="rsv-qs__blank" />
      </section>

      <!-- 已过号 -->
      <section class="rsv-qs__col rsv-qs__col--passed">
        <h2>{{ t('nav', 'qs_passed') }}</h2>
        <div v-for="t in passed" :key="t.id" class="rsv-qs__row">
          <span class="rsv-qs__no">{{ t.ticketNo }}</span>
        </div>
        <NEmpty v-if="!passed.length" description="--" class="rsv-qs__blank" />
      </section>
    </div>
  </div>
</template>

<style scoped>
/* 大屏：深底大字，唯一与浅色规范并列的深色例外（同 BI 大屏） */
.rsv-qs {
  min-height: 100vh;
  background: #0b1220;
  color: #e2e8f0;
  padding: 24px 32px;
  display: flex;
  flex-direction: column;
}
.rsv-qs__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
}
.rsv-qs__title {
  font-size: 22px;
  letter-spacing: 0.3em;
  color: #38bdf8;
}
.rsv-qs__offline {
  font-size: 13px;
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}
.rsv-qs__columns {
  flex: 1;
  display: grid;
  grid-template-columns: 1.2fr 1fr 0.8fr;
  gap: 20px;
}
.rsv-qs__col {
  background: #111a2c;
  border: 1px solid #1e293b;
  border-radius: 10px;
  padding: 18px 22px;
  overflow: hidden;
}
.rsv-qs__col h2 {
  margin: 0 0 14px;
  font-size: 14px;
  letter-spacing: 0.25em;
  color: var(--text-3);
}
.rsv-qs__col--calling .rsv-qs__calling {
  padding: 14px 0;
  border-bottom: 1px solid #1e293b;
}
.rsv-qs__calling .rsv-qs__no {
  display: block;
  font-size: 44px;
  font-weight: 700;
  color: #38bdf8;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
}
.rsv-qs__calling .rsv-qs__name {
  font-size: 18px;
  color: #e2e8f0;
}
.rsv-qs__row {
  display: flex;
  align-items: baseline;
  gap: 12px;
  padding: 8px 0;
}
.rsv-qs__idx {
  width: 28px;
  font-size: 13px;
  color: #475569;
  font-variant-numeric: tabular-nums;
}
.rsv-qs__row .rsv-qs__no {
  font-size: 20px;
  font-variant-numeric: tabular-nums;
}
.rsv-qs__name {
  font-size: 15px;
  color: var(--text-3);
}
.rsv-qs__col--passed .rsv-qs__no {
  color: var(--text-3);
  text-decoration: line-through;
}
.rsv-qs__blank {
  color: #334155;
  font-size: 20px;
  padding: 16px 0;
}
</style>
