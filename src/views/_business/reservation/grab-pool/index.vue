<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 抢单池 /reservation/grab-pool：可抢任务卡片网格 + 实时倒计时 + 30s 池子刷新。
 * 依赖：fetchGrabPool、claimGrab、RsvPageHead/RsvStat/RsvIcon。
 * 约束：倒计时只做展示与按钮禁用提示；抢单结果以后端返回为准；失败也刷新回到真实池子。
 */
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { NButton, NCard, NEmpty, NTag, NText } from 'naive-ui';
import { claimGrab, fetchGrabPool } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvStat from '../components/RsvStat.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { shortTime } from '../shared/meta';

const { t } = usePortalText();
const rows = ref<Api.Reservation.GrabPoolItem[]>([]);
/** 正在抢单的订单 id，防重复点击 */
const claimingId = ref('');
let timer: number | undefined;
/** 池子刷新句柄：池子会被人抢走/超时移出，只减本地倒计时会越来越失真 */
let reloadTimer: number | undefined;
const POOL_LIMIT = 50;
/** 即将截止阈值：1 分钟内提示优先处理 */
const SOON_SEC = 60;

const soonCount = computed(
  () => rows.value.filter(r => typeof r.remainSec === 'number' && r.remainSec > 0 && r.remainSec <= SOON_SEC).length
);
const expiredCount = computed(() => rows.value.filter(r => r.remainSec === 0).length);
const avgRemain = computed(() => {
  const list = rows.value.map(r => r.remainSec).filter((s): s is number => typeof s === 'number');
  if (!list.length) return '--';
  return fmt(Math.round(list.reduce((sum, s) => sum + s, 0) / list.length));
});

async function load() {
  try {
    const res = await fetchGrabPool(POOL_LIMIT);
    rows.value = res?.data ?? [];
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught，失败时保留旧列表（断网不清屏）
    // eslint-disable-next-line no-console
    console.error('[grab-pool] load failed:', e);
  }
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
  try {
    const res = await claimGrab(orderId);
    if (!res.error) {
      window.$message?.success(t('action', 'grab'));
    } else {
      // 20261228-chenweihua：抢单失败此前静默无提示，条目直接消失让人困惑
      window.$message?.error((res.error as Error).message || '抢单失败');
    }
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[grab-pool] claim failed:', e);
  } finally {
    claimingId.value = '';
  }
  await load();
}

onMounted(() => {
  load();
  // 页面隐藏时跳过 tick 与刷新，避免后台标签页空转
  timer = window.setInterval(() => {
    if (!document.hidden) tick();
  }, 1000);
  reloadTimer = window.setInterval(() => {
    if (!document.hidden) load();
  }, 30_000);
});
onUnmounted(() => {
  window.clearInterval(timer);
  window.clearInterval(reloadTimer);
});
</script>

<template>
  <div class="rsv-page rsv-grab">
    <RsvPageHead title="抢单池" subtitle="未派单任务公开抢单，先到先得" icon="zap" eyebrow="履约执行">
      <template #actions>
        <button type="button" class="rsv-grab__refresh" @click="load">
          <RsvIcon name="refresh" :size="15" />
          刷新池子
        </button>
      </template>
    </RsvPageHead>

    <section class="rsv-grid--stats">
      <RsvStat label="可抢任务" :value="rows.length" icon="zap" tone="primary" hint="当前池内可抢订单" />
      <RsvStat label="即将截止" :value="soonCount" icon="clock" tone="warning" hint="剩余 1 分钟内的订单" />
      <RsvStat label="已截止" :value="expiredCount" icon="warn" tone="danger" hint="到期自动置灰禁用" />
      <RsvStat label="平均剩余" :value="avgRemain" icon="chart" tone="info" hint="按后端剩余秒数均值" />
    </section>

    <section class="rsv-grab__wrap">
      <div v-if="rows.length" class="rsv-grab__grid">
        <NCard
          v-for="r in rows"
          :key="r.orderId"
          size="small"
          class="rsv-grab__card"
          :class="{ 'is-expired': r.remainSec === 0 }"
        >
          <div class="rsv-grab__card-head">
            <span class="rsv-grab__icon"><RsvIcon name="bolt" :size="18" /></span>
            <div class="rsv-grab__main">
              <strong>{{ r.serviceName }}</strong>
              <NText depth="3" class="rsv-grab__no">{{ r.orderNo }}</NText>
            </div>
            <NTag :type="r.remainSec === 0 ? 'default' : 'warning'" size="small" round :bordered="false">
              {{ fmt(r.remainSec) }}
            </NTag>
          </div>
          <div class="rsv-grab__meta">
            <span>
              <RsvIcon name="clock" :size="12" />
              时段 {{ shortTime(r.slotTime) }}
            </span>
            <span>
              <RsvIcon name="warn" :size="12" />
              截止 {{ shortTime(r.grabDeadline) }}
            </span>
          </div>
          <div class="rsv-grab__foot">
            <span v-if="r.remainSec === 0" class="rsv-grab__expired">已截止</span>
            <span v-else-if="typeof r.remainSec === 'number' && r.remainSec <= SOON_SEC" class="rsv-grab__soon">
              即将截止
            </span>
            <span v-else class="rsv-grab__open">抢单中</span>
            <NButton
              type="primary"
              size="small"
              :loading="claimingId === r.orderId"
              :disabled="r.remainSec === 0 || claimingId === r.orderId"
              @click="claim(r.orderId)"
            >
              {{ t('action', 'grab') }}
            </NButton>
          </div>
        </NCard>
      </div>
      <NEmpty v-if="!rows.length" description="暂无可抢订单" class="rsv-grab__empty" />
    </section>
  </div>
</template>

<style scoped>
.rsv-grab__refresh {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  background: var(--pv-surface);
  color: var(--pv-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.rsv-grab__refresh:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.rsv-grab__wrap {
  min-height: 180px;
}
.rsv-grab__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 14px;
}
.rsv-grab__card {
  border-radius: calc(var(--pv-radius) + 4px);
  transition:
    transform 0.16s ease,
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}
.rsv-grab__card:hover {
  transform: translateY(-2px);
  border-color: var(--pv-primary);
  box-shadow: var(--pv-shadow-md);
}
.rsv-grab__card.is-expired {
  opacity: 0.62;
  filter: grayscale(0.5);
}
.rsv-grab__card.is-expired:hover {
  transform: none;
  border-color: var(--pv-border-soft);
  box-shadow: var(--pv-shadow-sm);
}
.rsv-grab__card-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.rsv-grab__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: calc(var(--pv-radius) + 2px);
  color: var(--pv-warning);
  background: var(--pv-warning-soft);
}
.rsv-grab__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-grab__main strong {
  font-size: 14.5px;
  color: var(--pv-text);
  line-height: 1.4;
}
.rsv-grab__no {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}
.rsv-grab__meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-grab__meta span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.rsv-grab__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--pv-border-soft);
}
.rsv-grab__expired,
.rsv-grab__soon,
.rsv-grab__open {
  font-size: 12px;
}
.rsv-grab__expired {
  color: var(--pv-faint);
}
.rsv-grab__soon {
  color: var(--pv-warning);
  font-weight: 600;
}
.rsv-grab__open {
  color: var(--pv-success);
}
.rsv-grab__empty {
  padding: 48px 0;
}
</style>
