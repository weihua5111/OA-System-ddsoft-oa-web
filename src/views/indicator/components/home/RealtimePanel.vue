<script setup lang="ts">
/**
 * 指标在线动态监测 — 首页实时指标（3 秒跳动）
 * 依赖：../../charts、../../constants
 * 被依赖：home.vue
 * 约束：跳动只改本地副本，不回写 DS 数据层，避免污染其它页面的取数结果。
 */
import { computed, onUnmounted, ref, watch } from 'vue';
import type { RealtimeItem } from '@/types/api/indicator';
import ImChart from '@/views/indicator/components/ImChart.vue';
import { lineOption } from '../../charts';
import { LAMP_META, TREND_COLOR } from '../../constants';
import { fmtNum } from '../../utils';

const props = defineProps<{ list: RealtimeItem[] }>();

const values = ref<number[]>([]);
const clock = ref('');

watch(
  () => props.list,
  list => {
    values.value = list.map(r => r.value);
  },
  { immediate: true }
);

const curve = computed(() => props.list[0]?.curve ?? []);
const curveLabels = computed(() => curve.value.map((_v, i) => `${i}时`));
const curveOpt = computed(() => lineOption(curve.value, curveLabels.value, TREND_COLOR.cum));

function tick() {
  values.value = props.list.map((r, i) => {
    const base = values.value[i] ?? r.value;
    const delta = (Math.random() - 0.48) * base * 0.01;
    return Math.max(0, Number((base + delta).toFixed(1)));
  });
  clock.value = new Date().toLocaleTimeString('zh-CN', { hour12: false });
}

tick();
const timer = setInterval(tick, 3000);

onUnmounted(() => {
  clearInterval(timer);
});
</script>

<template>
  <NCard title="实时指标" size="small" :bordered="false" class="im-rt">
    <div class="im-rt__list">
      <div v-for="(r, i) in list" :key="r.id" class="im-rt__item">
        <span class="im-rt__name">
          <i class="im-rt__pulse" :style="{ background: LAMP_META.normal.color }" />
          {{ r.name }}
        </span>
        <span class="im-rt__val">
          {{ fmtNum(values[i], 1) }}
          <small>{{ r.unit }}</small>
        </span>
        <span class="im-rt__yoy" :style="{ color: r.yoy >= 0 ? LAMP_META.normal.color : LAMP_META.warn.color }">
          {{ r.yoy >= 0 ? '↑' : '↓' }}{{ Math.abs(r.yoy) }}%
        </span>
      </div>
      <NEmpty v-if="!list.length" description="暂无实时指标" />
    </div>

    <ImChart :option="curveOpt" height="130px" />
    <div class="im-rt__caption">
      <span>24 小时曲线 · {{ list[0]?.name ?? '直采数据量' }}</span>
      <span class="im-rt__clock">实时时间戳 {{ clock }}</span>
    </div>
  </NCard>
</template>

<style scoped>
/* 20261115-chenweihua：首页同一行两张卡等高，内容区纵向撑满，图注始终贴卡片底部 */
.im-rt :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
}

.im-rt__list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 8px;
}

.im-rt__item {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}

.im-rt__name {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 6px;
  flex: 1 1 auto;
  min-width: 0;
  color: rgb(var(--base-text-color) / 0.75);
}

.im-rt__pulse {
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  animation: im-rt-pulse 1.6s ease-in-out infinite;
}

@keyframes im-rt-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.3;
  }
}

.im-rt__val {
  font-size: 15px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--base-text-color));
}

.im-rt__val small {
  margin-left: 2px;
  font-size: 11px;
  font-weight: 400;
  color: rgb(var(--base-text-color) / 0.55);
}

.im-rt__yoy {
  flex: none;
  width: 62px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.im-rt__caption {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 4px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.45);
}

.im-rt__clock {
  font-variant-numeric: tabular-nums;
}
</style>
