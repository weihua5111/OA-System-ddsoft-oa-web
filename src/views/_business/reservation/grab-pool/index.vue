<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 抢单池页 /reservation/grab-pool：可抢列表 + 领取倒计时 + 抢单按钮。
 * 抢单走 /reservation/grab/claim，失败时后端返回明确错误（已被抢走），前端原样提示。
 *
 * 20261007-chenweihua（P4 审计修复）：原实现用 `workbench/pending?tab=grab_pool` 拉池子，
 * 而后端 workbenchTab 不认识 grab_pool，走「未知 Tab 不加条件」分支 → 返回全量订单；
 * 且返回的是 OrderVO，被强转成 GrabPoolItem 后 remainSec 恒为 undefined，
 * 于是「倒计时为 0 禁用抢单」的守卫失效——用户能在任意订单上点「抢单」。
 * 现改用专用只读接口 GET /reservation/grab/pool，字段与类型严格对应。
 *
 * 依赖：fetchGrabPool、grab/claim 抢单
 * 约束：倒计时只做展示；抢单结果以后端返回为准，前端不做二次判断。
 * UI：NaiveUI（NCard/NButton/NTag/NText/NEmpty）
 */
import { onMounted, onUnmounted, ref } from 'vue';
import { claimGrab, fetchGrabPool } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';

const { t } = usePortalText();

const rows = ref<Api.Reservation.GrabPoolItem[]>([]);
/** 正在抢单的订单 id，防重复点击 */
const claimingId = ref('');
/** 倒计时心跳句柄 */
let timer: number | undefined;
/** 池子刷新句柄：池子会被人抢走/超时移出，只减本地倒计时会越来越失真 */
let reloadTimer: number | undefined;

/** 池子条数上限：接口无分页，用 limit 兜住极端情况 */
const POOL_LIMIT = 50;

async function load() {
  try {
    const res = await fetchGrabPool(POOL_LIMIT);
    rows.value = res.data ?? [];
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
    // 成功即刷新；失败（已被抢走）也刷新，让列表立刻回到真实状态
    if (!res.error) window.$message?.success(t('action', 'grab'));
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
</style>
