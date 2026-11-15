<script setup lang="ts">
/**
 * 指标在线动态监测 — 首页实时指标（实时通道 SSE/轮询/演示推送）
 * 依赖：data/service 的 DS.stream、../../charts、../../constants
 * 被依赖：home.vue
 * 约束：① 数据来自实时通道（接口态 SSE 优先，失败自动降级轮询；演示态模拟推送），
 *       界面必须显性告知当前用的哪条通道，不允许悄悄降级；
 *       ② 推送只改本地副本，不回写 DS 数据层，避免污染其它页面的取数结果；
 *       ③ 组件卸载必须 close()，否则定时器与连接会泄漏。
 */
import { computed, onUnmounted, ref, watch } from 'vue';
import type { RealtimeItem } from '@/types/api/indicator';
import ImChart from '@/views/indicator/components/ImChart.vue';
import ImState from '@/views/indicator/components/ImState.vue';
import { lineOption } from '../../charts';
import { LAMP_META, TREND_COLOR } from '../../constants';
import { DS } from '../../data/service';
import type { StreamTransport } from '../../data/stream';
import { fmtNum } from '../../utils';

const props = defineProps<{ list: RealtimeItem[] }>();

/** 当前展示的数据：初始取父组件快照，之后由实时通道推送覆盖 */
const items = ref<RealtimeItem[]>([]);
const clock = ref('');
const transport = ref<StreamTransport>('demo');

const TRANSPORT_TEXT: Record<StreamTransport, string> = {
  sse: 'SSE 实时推送',
  poll: '轮询刷新（推送通道不可用）',
  demo: '演示推送'
};

const transportText = computed(() => TRANSPORT_TEXT[transport.value]);

/**
 * 父组件刷新后要同步新快照，但要保留实时通道已经推过的值（推送比刷新更实时）。
 * 做法：按 id 合并 —— 通道推过的项保留通道值，其余用父组件的新值补齐。
 */
watch(
  () => props.list,
  list => {
    items.value = list.map(item => items.value.find(cur => cur.id === item.id) ?? item);
  },
  { immediate: true }
);

const curve = computed(() => items.value[0]?.curve ?? []);
const curveLabels = computed(() => curve.value.map((_v, i) => `${i}时`));
const curveOpt = computed(() => lineOption(curve.value, curveLabels.value, TREND_COLOR.cum));

/** 通道推来的载荷：接口态约定为 RealtimeItem[]，容错 { list: [] } */
function applyPayload(payload: unknown) {
  const wrapped = (payload as { list?: unknown })?.list;
  let arr: unknown[] | null = null;
  if (Array.isArray(payload)) {
    arr = payload;
  } else if (Array.isArray(wrapped)) {
    arr = wrapped;
  }
  if (!arr) return;
  items.value = arr as RealtimeItem[];
  clock.value = new Date().toLocaleTimeString('zh-CN', { hour12: false });
}

const handle = DS.stream(
  'realtime',
  evt => {
    if (evt.type === 'value') applyPayload(evt.payload);
  },
  {
    poll: () => DS.get('realtime'),
    onTransport: t => {
      transport.value = t;
    }
  }
);

onUnmounted(() => {
  handle.close();
});
</script>

<template>
  <NCard title="实时指标" size="small" :bordered="false" class="im-rt">
    <template #header-extra>
      <span class="im-rt__transport" :class="`im-rt__transport--${transport}`">{{ transportText }}</span>
    </template>
    <div class="im-rt__list">
      <div v-for="r in items" :key="r.id" class="im-rt__item">
        <span class="im-rt__name">
          <i class="im-rt__pulse" :style="{ background: LAMP_META.normal.color }" />
          {{ r.name }}
        </span>
        <span class="im-rt__val">
          {{ fmtNum(r.value, 1) }}
          <small>{{ r.unit }}</small>
        </span>
        <span class="im-rt__yoy" :style="{ color: r.yoy >= 0 ? LAMP_META.normal.color : LAMP_META.warn.color }">
          {{ r.yoy >= 0 ? '↑' : '↓' }}{{ Math.abs(r.yoy) }}%
        </span>
      </div>
      <ImState
        v-if="!items.length"
        status="empty"
        text="暂无实时指标"
        hint="实时通道已建立但尚未收到数据，可稍候或检查采集链路"
      />
    </div>

    <ImChart :option="curveOpt" height="130px" />
    <div class="im-rt__caption">
      <span>24 小时曲线 · {{ items[0]?.name ?? '直采数据量' }}</span>
      <span class="im-rt__clock">实时时间戳 {{ clock || '—' }}</span>
    </div>
  </NCard>
</template>

<style scoped>
/* 20261115-chenweihua：首页同一行两张卡等高，内容区纵向撑满，图注始终贴卡片底部 */
.im-rt :deep(.n-card-content) {
  display: flex;
  flex-direction: column;
}

.im-rt__transport {
  font-size: 11px;
  color: rgb(var(--base-text-color) / 0.55);
}

/* 通道降级时必须显眼：这是"数据可能是旧的"的唯一提示 */
.im-rt__transport--poll {
  color: rgb(var(--warning-color));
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
  font-size: 16px;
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
