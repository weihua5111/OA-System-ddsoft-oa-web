<script setup lang="ts">
/**
 * 线性元素专属（文档 10 §9.2 / §9.4 · linear）。
 * 连线：路径 / 标签（含混合态）；画笔：粗细档 + 平滑度。
 * 端点/虚线仍由 SpecificPanel；写操作按类型过滤 ids。
 * 20260923-chenweihua
 */

import { computed } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import { type ConnectorRouteKind, readRouteKind } from '../../core/connector/route';
import { readConnectorLabel } from '../../core/specific/read';
import { PEN_STROKE_PRESETS, readSmoothing } from '../../core/whiteboard/attrs';
import { setConnToolRoute } from '../../core/connector/toolRoute';
import type { ComponentSchema } from '../../types/schema';

defineOptions({ name: 'StudioConnectorPanel' });

const ROUTES: { id: ConnectorRouteKind; label: string }[] = [
  { id: 'straight', label: '直线' },
  { id: 'curve', label: '曲线' },
  { id: 'elbow', label: '折线' }
];

const document = useDocumentStore();
const selection = useSelectionStore();

/** 用 componentById 按选中 id 取值，避免扫全表。20260923-chenweihua */
function selectedOfType(type: 'connector' | 'pen'): ComponentSchema[] {
  const map = document.componentById;
  const out: ComponentSchema[] = [];
  for (const id of selection.selectedIds) {
    const n = map.get(id);
    if (n?.type === type) out.push(n);
  }
  return out;
}

const connectors = computed(() => selectedOfType('connector'));
const pens = computed(() => selectedOfType('pen'));
const firstConnector = computed(() => connectors.value[0] ?? null);
const firstPen = computed(() => pens.value[0] ?? null);
const visible = computed(() => firstConnector.value !== null || firstPen.value !== null);
const title = computed(() => (firstPen.value && !firstConnector.value ? '画笔' : '连线'));

function sameProp<T>(nodes: ComponentSchema[], read: (value: unknown) => T, key: string): boolean {
  if (nodes.length <= 1) return true;
  const first = read(nodes[0]?.props?.[key]);
  for (let i = 1; i < nodes.length; i += 1) {
    if (read(nodes[i]?.props?.[key]) !== first) return false;
  }
  return true;
}

function sameStrokeWidth(nodes: ComponentSchema[]) {
  if (nodes.length <= 1) return true;
  const first = nodes[0]?.style?.stroke?.width ?? 2;
  for (let i = 1; i < nodes.length; i += 1) {
    if ((nodes[i]?.style?.stroke?.width ?? 2) !== first) return false;
  }
  return true;
}

const kind = computed(() => readRouteKind(firstConnector.value?.props?.route));
const kindMixed = computed(() => !sameProp(connectors.value, readRouteKind, 'route'));
const label = computed(() => readConnectorLabel(firstConnector.value?.props?.label));
const labelMixed = computed(() => !sameProp(connectors.value, readConnectorLabel, 'label'));

const strokeWidth = computed(() => firstPen.value?.style?.stroke?.width ?? 2);
const strokeMixed = computed(() => !sameStrokeWidth(pens.value));
const smoothing = computed(() => readSmoothing(firstPen.value?.props?.smoothing));
const smoothingMixed = computed(() => !sameProp(pens.value, (v: unknown) => readSmoothing(v), 'smoothing'));

function setRoute(next: ConnectorRouteKind) {
  const ids = connectors.value.map(n => n.id);
  if (!ids.length || (!kindMixed.value && kind.value === next)) return;
  document.setNodeProps(ids, { route: next });
  setConnToolRoute(next);
}

function onLabel(event: Event) {
  const ids = connectors.value.map(n => n.id);
  if (!ids.length) return;
  const target = event.target as HTMLInputElement | null;
  const next = readConnectorLabel(target?.value ?? '');
  if (!labelMixed.value && next === label.value) return;
  document.setNodeProps(ids, { label: next });
}

function setStrokeWidth(width: number) {
  const list = pens.value;
  if (!list.length) return;
  const w = Math.min(40, Math.max(1, width));
  for (const n of list) {
    const color = n.style?.stroke?.color ?? '#1e1e1e';
    document.setNodeStyle([n.id], { stroke: { color, width: w } });
  }
  // 20261006-chenweihua：这里原先还调setPenBrush 同步「下一笔」的工具态。
  // 那是 Canvas2D 时代的链路留下的——笔迹绘制改由 DOM 引擎承担后，
  // 落笔读的是节点自身的 style/props，这个模块级状态写了没人读（空转）。
  // 真正的持久化一直是上面这行 setNodeStyle/setNodeProps，故一并移除。
}

function onSmoothing(event: Event) {
  const ids = pens.value.map(n => n.id);
  if (!ids.length) return;
  const target = event.target as HTMLInputElement | null;
  const next = readSmoothing(Number(target?.value ?? 0) / 100);
  if (!smoothingMixed.value && next === smoothing.value) return;
  document.setNodeProps(ids, { smoothing: next });
}
</script>

<template>
  <section v-if="visible" class="studio-group">
    <h4 class="studio-group__title">{{ title }}</h4>

    <template v-if="firstConnector">
      <div class="studio-prop">
        <span class="studio-prop__label">路径</span>
        <div class="studio-prop__body studio-route">
          <button
            v-for="item in ROUTES"
            :key="item.id"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !kindMixed && kind === item.id }"
            :aria-pressed="!kindMixed && kind === item.id"
            @click="setRoute(item.id)"
          >
            {{ item.label }}
          </button>
          <span v-if="kindMixed" class="studio-panel__hint">混合</span>
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">中点标签</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="text"
            maxlength="200"
            :value="labelMixed ? '' : label"
            :placeholder="labelMixed ? '混合' : '可选'"
            @change="onLabel"
          />
        </div>
      </div>
    </template>

    <template v-if="firstPen">
      <div class="studio-prop">
        <span class="studio-prop__label">粗细</span>
        <div class="studio-prop__body">
          <button
            v-for="w in PEN_STROKE_PRESETS"
            :key="w"
            type="button"
            class="studio-chip"
            :class="{ 'is-active': !strokeMixed && strokeWidth === w }"
            :aria-pressed="!strokeMixed && strokeWidth === w"
            @click="setStrokeWidth(w)"
          >
            {{ w }}
          </button>
          <input
            class="studio-input studio-input--num"
            type="number"
            min="1"
            max="40"
            :value="strokeMixed ? '' : strokeWidth"
            :placeholder="strokeMixed ? '混合' : ''"
            @change="setStrokeWidth(Number(($event.target as HTMLInputElement | null)?.value) || 2)"
          />
        </div>
      </div>
      <div class="studio-prop">
        <span class="studio-prop__label">平滑</span>
        <div class="studio-prop__body">
          <input
            class="studio-input"
            type="range"
            min="0"
            max="100"
            :value="smoothingMixed ? 50 : Math.round(smoothing * 100)"
            @input="onSmoothing"
          />
          <span class="studio-panel__hint">{{ smoothingMixed ? '混合' : Math.round(smoothing * 100) + '%' }}</span>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.studio-route {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}
</style>
