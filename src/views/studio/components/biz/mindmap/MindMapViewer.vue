<!--
  20261006-chenweihua
  MindMapViewer — 鱼骨图/思维导图（SVG 纯实现，左因右因）
  原 387 行；精简为紧凑 SVG + 计算属性
-->
<script setup lang="ts">
/**
 * 20261007-chenweihua
 * 接入 PanelHeader 标题契约（title/showBuiltinTitle/builtinMore + more 事件分发）
 */
import { computed } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';

interface MindMapConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  problem?: string;
  leftCauses?: Array<{ name: string; subs?: string[] }>;
  rightCauses?: Array<{ name: string; subs?: string[] }>;
}

const props = withDefaults(
  defineProps<{
    config: MindMapConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 640, height: 480 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const problem = computed(() => props.config?.problem || '问题');
const left = computed(
  () =>
    props.config?.leftCauses || [
      { name: '人员', subs: ['培训不足', '技能欠缺'] },
      { name: '设备', subs: ['老化', '维护不当'] },
      { name: '方法', subs: ['流程不完善'] }
    ]
);
const right = computed(
  () =>
    props.config?.rightCauses || [
      { name: '材料', subs: ['质量问题', '供应不及时'] },
      { name: '环境', subs: ['温度', '湿度'] },
      { name: '测量', subs: ['检测方法'] }
    ]
);

const title = computed(() => props.config?.title || '思维导图');

function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}

const H = 340;
const W = 640;
const spineY = H / 2;
const ex = 600;
const sx = 40;
const arrow = `${ex + 12},${spineY} ${ex},${spineY - 7} ${ex},${spineY + 7}`;
const lh = 22;
const lw = 52;
const sg = 24;
const sh = 16;
const sw = 56;

const lLen = computed(() => left.value.length);
const rLen = computed(() => right.value.length);

const lx1 = (i: number) => 60 + (lLen.value > 1 ? i / (lLen.value - 1) : 0.5) * 120;
const lx2 = (i: number) => sx + 80 + (lLen.value > 1 ? i / (lLen.value - 1) : 0.5) * 100;
const ly = (i: number) => 50 + (lLen.value > 1 ? i / (lLen.value - 1) : 0.5) * (H - 100);
const lsy = (i: number) => ly(i) + lh / 2;
const lsy2 = (i: number, si: number) => {
  const dir = ly(i) >= spineY ? -1 : 1;
  return lsy(i) + dir * sg * (si + 1);
};
const lsry = (i: number, si: number) => lsy2(i, si) - sh / 2;
const lsty = (i: number, si: number) => lsy2(i, si) + 4;

const rx1 = (i: number) => ex - 200 + (rLen.value > 1 ? i / (rLen.value - 1) : 0.5) * 120;
const rx2 = (i: number) => ex - 180 + (rLen.value > 1 ? i / (rLen.value - 1) : 0.5) * 130;
const ry = (i: number) => 50 + (rLen.value > 1 ? i / (rLen.value - 1) : 0.5) * (H - 100);
const rsy = (i: number) => ry(i) + lh / 2;
const rsx = (i: number) => rx2(i) + lw / 2;
const rsy2 = (i: number, si: number) => {
  const dir = ry(i) >= spineY ? -1 : 1;
  return rsy(i) + dir * sg * (si + 1);
};
const rsry = (i: number, si: number) => rsy2(i, si) - sh / 2;
const rsty = (i: number, si: number) => rsy2(i, si) + 4;
</script>

<template>
  <div class="c" :style="{ width: `${props.width}px`, height: `${props.height}px` }">
    <div class="h">
      <PanelHeader
        :title="title"
        :show-title="props.config?.showBuiltinTitle"
        :more="props.config?.builtinMore"
        @more="handleMore"
      />
    </div>
    <div class="b">
      <div class="svgw">
        <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="xMidYMid meet">
          <line :x1="sx" :y1="spineY" :x2="ex" :y2="spineY" stroke="#2563eb" stroke-width="3" stroke-linecap="round" />
          <polygon :points="arrow" fill="#2563eb" />
          <text
            :x="(sx + ex) / 2"
            :y="spineY - 10"
            text-anchor="middle"
            font-size="13"
            font-weight="600"
            fill="#111827"
          >
            {{ problem }}
          </text>

          <g v-for="(c, i) in left" :key="'L' + i">
            <line
              :x1="lx2(i)"
              :y1="spineY"
              :x2="lx1(i)"
              :y2="ly(i)"
              stroke="#f59e0b"
              stroke-width="2"
              stroke-linecap="round"
            />
            <circle :cx="lx2(i)" :cy="spineY" r="3.5" fill="#f59e0b" />
            <rect :x="lx1(i) - lw" :y="ly(i) - lh / 2" :width="lw" :height="lh" rx="6" fill="#f59e0b" />
            <text :x="lx1(i) - lw / 2" :y="ly(i) + 4" text-anchor="middle" font-size="11" font-weight="600" fill="#fff">
              {{ c.name }}
            </text>
            <g v-for="(sub, si) in c.subs || []" :key="'LS' + si">
              <line
                :x1="lx1(i) - lw / 2"
                :y1="lsy(i)"
                :x2="lx1(i) - lw / 2"
                :y2="lsy2(i, si)"
                stroke="#d1d5db"
                stroke-width="1.5"
                stroke-linecap="round"
              />
              <circle :cx="lx1(i) - lw / 2" :cy="lsy2(i, si)" r="2.5" fill="#9ca3af" />
              <rect
                :x="lx1(i) - lw / 2 - sw / 2"
                :y="lsry(i, si)"
                :width="sw"
                :height="sh"
                rx="4"
                fill="#f3f4f6"
                stroke="#d1d5db"
                stroke-width=".5"
              />
              <text :x="lx1(i) - lw / 2" :y="lsty(i, si)" text-anchor="middle" font-size="9" fill="#4b5563">
                {{ sub }}
              </text>
            </g>
          </g>

          <g v-for="(c, i) in right" :key="'R' + i">
            <line
              :x1="rx1(i)"
              :y1="spineY"
              :x2="rx2(i)"
              :y2="ry(i)"
              stroke="#22c55e"
              stroke-width="2"
              stroke-linecap="round"
            />
            <circle :cx="rx1(i)" :cy="spineY" r="3.5" fill="#22c55e" />
            <rect :x="rx2(i)" :y="ry(i) - lh / 2" :width="lw" :height="lh" rx="6" fill="#22c55e" />
            <text :x="rx2(i) + lw / 2" :y="ry(i) + 4" text-anchor="middle" font-size="11" font-weight="600" fill="#fff">
              {{ c.name }}
            </text>
            <g v-for="(sub, si) in c.subs || []" :key="'RS' + si">
              <line
                :x1="rsx(i)"
                :y1="rsy(i)"
                :x2="rsx(i)"
                :y2="rsy2(i, si)"
                stroke="#d1d5db"
                stroke-width="1.5"
                stroke-linecap="round"
              />
              <circle :cx="rsx(i)" :cy="rsy2(i, si)" r="2.5" fill="#9ca3af" />
              <rect
                :x="rsx(i) - sw / 2"
                :y="rsry(i, si)"
                :width="sw"
                :height="sh"
                rx="4"
                fill="#f3f4f6"
                stroke="#d1d5db"
                stroke-width=".5"
              />
              <text :x="rsx(i)" :y="rsty(i, si)" text-anchor="middle" font-size="9" fill="#4b5563">{{ sub }}</text>
            </g>
          </g>
        </svg>
      </div>
    </div>
  </div>
</template>

<style scoped>
.c {
  display: flex;
  flex-direction: column;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  overflow: hidden;
}
.h {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
  gap: 12px;
}
.h :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.b {
  flex: 1;
  padding: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow-y: auto;
}
.svgw {
  width: 100%;
  max-width: 640px;
}
.svgw svg {
  width: 100%;
  height: auto;
}
</style>
