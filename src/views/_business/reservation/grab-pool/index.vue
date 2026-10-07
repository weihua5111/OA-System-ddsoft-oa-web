<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 抢单池页 /reservation/grab-pool：可抢列表 + 领取倒计时 + 抢单按钮。
 * 抢单走 /reservation/grab/claim，失败时后端返回明确错误（已被抢走），前端原样提示。
 *
 * 依赖：workbench.pending(tab=grab_pool) 拉池子、grab/claim 抢单
 * 约束：倒计时只做展示；抢单结果以后端返回为准，前端不做二次判断。
 * UI：NaiveUI（NCard/NButton/NTag/NText/NEmpty）
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { claimGrab, fetchWorkbenchPending } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const rows = ref<Api.Reservation.GrabPoolItem[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;
/** 正在抢单的订单 id，防重复点击 */
const claimingId = ref('');
/** 倒计时心跳句柄 */
let timer: number | undefined;

async function load() {
  const res = await fetchWorkbenchPending({ pageNum: pageNum.value, pageSize, tab: 'grab_pool' });
  // 后端按 tab 返回池子条目；字段缺省时给空值，倒计时以 remainSec 为准
  rows.value = (res.data?.rows ?? []) as unknown as Api.Reservation.GrabPoolItem[];
  total.value = res.data?.total ?? 0;
}

/** 每秒递减 remainSec；字段缺失（undefined）表示后端未回倒计时，不做本地臆造 */
function tick() {
  rows.value = rows.value.map(r =>
    typeof r.remainSec === 'number' ? { ...r, remainSec: Math.max(0, r.remainSec - 1) } : r
  );
}

function fmt(sec?: number) {
  if (typeof sec !== 'number') return '--';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function claim(orderId: string) {
  if (claimingId.value) return;
  claimingId.value = orderId;
  const res = await claimGrab(orderId);
  claimingId.value = '';
  if (!res.error) {
    load();
  }
}

function switchPage(delta: number) {
  pageNum.value += delta;
  load();
}

onMounted(() => {
  load();
  timer = window.setInterval(tick, 1000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <div class="rsv-grab">
    <div class="rsv-grab__list">
      <NCard v-for="r in rows" :key="r.orderId" size="small">
        <div class="rsv-grab__row">
          <div class="rsv-grab__main">
            <strong>{{ r.serviceName }}</strong>
            <NText depth="3" class="rsv-grab__no">{{ r.orderNo }} · {{ r.slotTime }}</NText>
          </div>
          <!-- 倒计时：到 0 置灰，抢单按钮同时禁用 -->
          <NTag :type="r.remainSec === 0 ? 'default' : 'warning'" size="small" round :bordered="false">
            {{ fmt(r.remainSec) }}
          </NTag>
          <NButton
            type="primary"
            size="small"
            :disabled="r.remainSec === 0 || claimingId === r.orderId"
            @click="claim(r.orderId)"
          >
            {{ t('action', 'grab') }}
          </NButton>
        </div>
      </NCard>
      <NEmpty v-if="!rows.length" description="--" class="rsv-grab__empty" />
    </div>

    <div class="rsv-grab__pager">
      <NButton size="small" secondary :disabled="pageNum <= 1" @click="switchPage(-1)">←</NButton>
      <NText depth="3">{{ pageNum }} / {{ Math.max(1, Math.ceil(total / pageSize)) }}</NText>
      <NButton size="small" secondary :disabled="pageNum >= Math.ceil(total / pageSize)" @click="switchPage(1)">
        →
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.rsv-grab__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-grab__row {
  display: flex;
  align-items: center;
  gap: 16px;
}
.rsv-grab__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-grab__main strong {
  font-size: 14px;
}
.rsv-grab__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-grab__empty {
  padding: 48px 0;
}
.rsv-grab__pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}
</style>
