<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 排队叫号大屏 /reservation/queue-screen：等待队列 + 当前呼叫 + 已过号。
 * 大屏风格：深底大字，不做花哨动画（BI 大屏之外的另一处深色例外）。
 * 每 5 秒轮询刷新，断网时保留上次数据不清屏。
 *
 * 依赖：workbench.pending（tab=queue_*）拉三个队列
 * 约束：不引第三方大屏库；号码用 tabular-nums 大字号。
 * UI：NaiveUI（NTag/NEmpty；大屏深底大字为 BI 类页面的既定特例，布局保留纯 CSS）
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { fetchWorkbenchPending } from '@/service/api/reservation';

const waiting = ref<Api.Reservation.Order[]>([]);
const calling = ref<Api.Reservation.Order[]>([]);
const passed = ref<Api.Reservation.Order[]>([]);
const offline = ref(false);
let timer: number | undefined;

async function load() {
  // 三个队列并行拉取；任一失败标记离线但不清空旧数据
  const rs = await Promise.allSettled([
    fetchWorkbenchPending({ pageNum: 1, pageSize: 20, tab: 'queue_waiting' }),
    fetchWorkbenchPending({ pageNum: 1, pageSize: 5, tab: 'queue_calling' }),
    fetchWorkbenchPending({ pageNum: 1, pageSize: 10, tab: 'queue_passed' })
  ]);
  offline.value = rs.some(r => r.status === 'rejected');
  if (rs[0].status === 'fulfilled') waiting.value = rs[0].value.data?.rows ?? [];
  if (rs[1].status === 'fulfilled') calling.value = rs[1].value.data?.rows ?? [];
  if (rs[2].status === 'fulfilled') passed.value = rs[2].value.data?.rows ?? [];
}

onMounted(() => {
  load();
  timer = window.setInterval(load, 5000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <div class="rsv-qs">
    <header class="rsv-qs__head">
      <span class="rsv-qs__title">QUEUE</span>
      <NTag v-if="offline" type="error" size="small" :bordered="false" class="rsv-qs__offline">offline</NTag>
    </header>

    <div class="rsv-qs__columns">
      <!-- 当前呼叫：最醒目 -->
      <section class="rsv-qs__col rsv-qs__col--calling">
        <h2>NOW</h2>
        <div v-for="o in calling" :key="o.id" class="rsv-qs__calling">
          <span class="rsv-qs__no">{{ o.orderNo }}</span>
          <span class="rsv-qs__name">{{ o.applicantName }}</span>
        </div>
        <NEmpty v-if="!calling.length" description="--" class="rsv-qs__blank" />
      </section>

      <!-- 等待队列 -->
      <section class="rsv-qs__col">
        <h2>WAIT</h2>
        <div v-for="(o, i) in waiting" :key="o.id" class="rsv-qs__row">
          <span class="rsv-qs__idx">{{ i + 1 }}</span>
          <span class="rsv-qs__no">{{ o.orderNo }}</span>
          <span class="rsv-qs__name">{{ o.applicantName }}</span>
        </div>
        <NEmpty v-if="!waiting.length" description="--" class="rsv-qs__blank" />
      </section>

      <!-- 已过号 -->
      <section class="rsv-qs__col rsv-qs__col--passed">
        <h2>PASSED</h2>
        <div v-for="o in passed" :key="o.id" class="rsv-qs__row">
          <span class="rsv-qs__no">{{ o.orderNo }}</span>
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
  color: #64748b;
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
  color: #64748b;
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
  color: #94a3b8;
}
.rsv-qs__col--passed .rsv-qs__no {
  color: #64748b;
  text-decoration: line-through;
}
.rsv-qs__blank {
  color: #334155;
  font-size: 20px;
  padding: 16px 0;
}
</style>
