<script setup lang="ts">
// 机房图纸与图元编辑器：自研 SVG 图元库、自动出图、图层/属性/撤销重做、导入导出、3D 联动。
// 依赖：dcimFloorplan* API、use-dcim-data、dcim-floorplan-types / -symbols。
// 约束：图元是展示文档，不替代机柜台账主数据；演示态写操作拦截；不与参考项目共享任何代码或资源。
import './dcim-floorplan.css';
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NInput, NInputNumber, NSelect, NSpace, useMessage } from 'naive-ui';
import { dcimFloorplanGet, dcimFloorplanSave } from '@/service/api/asset';
import { autoLayoutDoc, createEmptyDoc, parseDoc } from './dcim-floorplan-types';
import type { FloorplanDoc, FloorplanItem } from './dcim-floorplan-types';
import { SYMBOL_GROUPS, findSymbol, renderSymbol } from './dcim-floorplan-symbols';
import { blockDcimDemoWrite, dcimState, isDemoMode } from './use-dcim-data';
import { setDcimExtras } from './dcim-extras-store';
import type { DcimExtra } from './dcim-extras-store';

/** 从 3D 扩展物件回定位时，index.vue 传入来源图元 ID */
const props = defineProps<{ focusItem?: string }>();
const emit = defineEmits<{ (e: 'go', payload: { tab: string; rack?: string; focus?: string }): void }>();
defineOptions({ name: 'DcimFloorplan' });
const message = useMessage();

const drawingName = ref('default');
const doc = ref<FloorplanDoc>(createEmptyDoc());
const revision = ref(0);
const selectedId = ref('');
const zoom = ref(1);
const vx = ref(0);
const vy = ref(0);
const tool = ref<'select' | 'pan'>('select');
const saving = ref(false);
const history = ref<string[]>([]);
const future = ref<string[]>([]);
const svgRef = ref<SVGSVGElement | null>(null);
const fileRef = ref<HTMLInputElement | null>(null);

const viewBox = computed(() => {
  const c = doc.value.canvas;
  return `${vx.value} ${vy.value} ${c.width / zoom.value} ${c.height / zoom.value}`;
});
const selected = computed<FloorplanItem | null>(() => doc.value.items.find(i => i.id === selectedId.value) ?? null);
const visibleItems = computed(() =>
  doc.value.items.filter(i => doc.value.layers.find(l => l.id === i.layerId)?.visible !== false)
);
const layerOptions = computed(() => doc.value.layers.map(l => ({ label: l.name, value: l.id })));
const statusOptions = [
  { label: '正常', value: '正常' },
  { label: '告警', value: '告警' },
  { label: '离线', value: '离线' },
  { label: '维护', value: '维护' }
];
const statusClass: Record<string, string> = {
  正常: 'fp-status-normal',
  告警: 'fp-status-alarm',
  离线: 'fp-status-offline',
  维护: 'fp-status-maintain'
};

function pushHistory(): void {
  history.value.push(JSON.stringify(doc.value));
  if (history.value.length > 40) history.value.shift();
  future.value = [];
}

function undo(): void {
  const prev = history.value.pop();
  if (!prev) return;
  future.value.push(JSON.stringify(doc.value));
  doc.value = parseDoc(prev) ?? doc.value;
}

function redo(): void {
  const next = future.value.pop();
  if (!next) return;
  history.value.push(JSON.stringify(doc.value));
  doc.value = parseDoc(next) ?? doc.value;
}

function snap(value: number): number {
  const grid = doc.value.canvas.grid || 20;
  return Math.round(value / grid) * grid;
}

function addSymbol(symbolId: string): void {
  const sym = findSymbol(symbolId);
  if (!sym) return;
  pushHistory();
  const item: FloorplanItem = {
    id: `fp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    symbolId,
    layerId: sym.cat,
    x: snap(vx.value + doc.value.canvas.width / zoom.value / 2 - sym.w / 2),
    y: snap(vy.value + doc.value.canvas.height / zoom.value / 2 - sym.h / 2),
    w: sym.w,
    h: sym.h,
    rotation: 0,
    label: sym.name,
    status: '正常'
  };
  doc.value.items.push(item);
  selectedId.value = item.id;
}

function deleteSelected(): void {
  if (!selected.value) return;
  pushHistory();
  doc.value.items = doc.value.items.filter(i => i.id !== selected.value?.id);
  selectedId.value = '';
}

function rotateSelected(): void {
  if (!selected.value) return;
  pushHistory();
  selected.value.rotation = (selected.value.rotation + 90) % 360;
}

function duplicateSelected(): void {
  if (!selected.value) return;
  pushHistory();
  const copy: FloorplanItem = {
    ...selected.value,
    id: `fp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    x: snap(selected.value.x + 20),
    y: snap(selected.value.y + 20)
  };
  doc.value.items.push(copy);
  selectedId.value = copy.id;
}

function autoLayout(): void {
  pushHistory();
  doc.value = autoLayoutDoc(dcimState.racks);
  selectedId.value = '';
  zoom.value = 1;
  vx.value = 0;
  vy.value = 0;
  message.success('已按机柜台账重新出图');
}

function toggleLayer(layerId: string, key: 'visible' | 'locked'): void {
  const layer = doc.value.layers.find(l => l.id === layerId);
  if (layer) layer[key] = !layer[key];
}

function sync3d(): void {
  const item = selected.value;
  if (!item?.refId) {
    message.warning('所选图元未绑定机柜/设备，请在属性中填写关联对象');
    return;
  }
  if (item.refType === 'rack') emit('go', { tab: 'room3d', rack: item.refId });
  else emit('go', { tab: 'room3d', focus: item.refId });
}

/** 图纸像素坐标 → 机房米制坐标（画布 1200×760 映射到 16m×12m） */
function toRoom(item: FloorplanItem): { x: number; z: number; w: number; d: number; h: number } {
  const c = doc.value.canvas;
  const x = (item.x / c.width - 0.5) * 16;
  const z = (item.y / c.height - 0.5) * 12;
  const pxToM = 0.01; // 60px 机柜宽 ≈ 0.6m
  const w = Math.max(0.2, item.w * pxToM);
  const d = Math.max(0.2, item.h * pxToM);
  const isTall =
    item.symbolId.startsWith('rack.') || item.symbolId.startsWith('power.') || item.symbolId.startsWith('cooling.ac');
  const h = isTall ? 2.2 : Math.max(0.4, item.h * pxToM * 1.5);
  return { x, z, w, d, h };
}

/** 一键同步：把图纸「手动新增」图元（无 refId 绑定，排除纯 2D 标注/边界）生成 3D 扩展物件 */
function syncExtrasTo3d(): void {
  const manual = doc.value.items.filter(
    i => !i.refId && !i.symbolId.startsWith('annot.') && i.symbolId !== 'room.boundary' && i.symbolId !== 'room.aisle'
  );
  if (!manual.length) {
    message.warning('图纸暂无手动新增的图元。先从左侧图元库拖入机柜/UPS/空调/传感器等再同步');
    return;
  }
  const extras: DcimExtra[] = manual.map(i => ({
    id: i.id,
    symbolId: i.symbolId,
    label: i.label || findSymbol(i.symbolId)?.name || '扩展物件',
    status: i.status,
    ...toRoom(i),
    sourceItemId: i.id
  }));
  setDcimExtras(extras);
  message.success(`已同步 ${extras.length} 个扩展物件到 3D，正在切换视图`);
  emit('go', { tab: 'room3d' });
}

/** 从 3D 扩展物件回定位：选中对应图纸图元并聚焦视图 */
watch(
  () => props.focusItem,
  id => {
    if (!id) return;
    const item = doc.value.items.find(i => i.id === id);
    if (!item) return;
    selectedId.value = id;
    zoom.value = 1.4;
    vx.value = item.x - doc.value.canvas.width / zoom.value / 2;
    vy.value = item.y - doc.value.canvas.height / zoom.value / 2;
  }
);

async function load(): Promise<void> {
  try {
    const saved = await dcimFloorplanGet(drawingName.value);
    const parsed = parseDoc(saved?.docJson);
    if (parsed) {
      doc.value = parsed;
      revision.value = saved?.revision ?? 0;
    } else {
      doc.value = autoLayoutDoc(dcimState.racks);
    }
  } catch {
    doc.value = autoLayoutDoc(dcimState.racks);
  }
}

async function save(): Promise<void> {
  if (blockDcimDemoWrite(t => message.warning(t))) return;
  saving.value = true;
  try {
    const res = await dcimFloorplanSave({
      drawingName: drawingName.value,
      siteName: '数据中心',
      docJson: JSON.stringify(doc.value),
      revision: revision.value
    });
    revision.value = res?.revision ?? revision.value;
    message.success('图纸已保存到后端');
  } catch {
    // 请求层已提示
  } finally {
    saving.value = false;
  }
}

function download(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function exportJson(): void {
  download(`${drawingName.value}.json`, JSON.stringify(doc.value, null, 2), 'application/json');
}

function exportSvg(): void {
  if (!svgRef.value) return;
  download(`${drawingName.value}.svg`, new XMLSerializer().serializeToString(svgRef.value), 'image/svg+xml');
}

async function exportPng(): Promise<void> {
  if (!svgRef.value) return;
  const svg = new XMLSerializer().serializeToString(svgRef.value);
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = doc.value.canvas.width;
    canvas.height = doc.value.canvas.height;
    canvas.getContext('2d')?.drawImage(image, 0, 0);
    canvas.toBlob(blob => {
      if (blob) download(`${drawingName.value}.png`, URL.createObjectURL(blob), 'image/png');
      URL.revokeObjectURL(url);
    });
  };
  image.onerror = () => URL.revokeObjectURL(url);
  image.src = url;
}

async function onImport(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const parsed = parseDoc(await file.text());
  if (!parsed) {
    message.error('图纸文件格式不正确');
  } else {
    pushHistory();
    doc.value = parsed;
    message.success('图纸已导入');
  }
  input.value = '';
}

let drag: { id: string; clientX: number; clientY: number; x: number; y: number } | null = null;
let pan: { clientX: number; clientY: number; vx: number; vy: number } | null = null;

function ratio(): number {
  const rect = svgRef.value?.getBoundingClientRect();
  return rect ? doc.value.canvas.width / zoom.value / rect.width : 1;
}

function onItemDown(event: PointerEvent, item: FloorplanItem): void {
  if (doc.value.layers.find(l => l.id === item.layerId)?.locked) return;
  event.stopPropagation();
  selectedId.value = item.id;
  if (tool.value === 'pan') return;
  drag = { id: item.id, clientX: event.clientX, clientY: event.clientY, x: item.x, y: item.y };
  (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
}

function onStageDown(event: PointerEvent): void {
  if (tool.value === 'select') selectedId.value = '';
  pan = { clientX: event.clientX, clientY: event.clientY, vx: vx.value, vy: vy.value };
}

function onStageMove(event: PointerEvent): void {
  if (drag) {
    const item = doc.value.items.find(i => i.id === drag?.id);
    if (item) {
      item.x = snap(drag.x + (event.clientX - drag.clientX) * ratio());
      item.y = snap(drag.y + (event.clientY - drag.clientY) * ratio());
    }
    return;
  }
  if (pan) {
    vx.value = pan.vx - (event.clientX - pan.clientX) * ratio();
    vy.value = pan.vy - (event.clientY - pan.clientY) * ratio();
  }
}

function onStageUp(): void {
  drag = null;
  pan = null;
}

function onWheel(event: WheelEvent): void {
  zoom.value = Math.min(2.5, Math.max(0.5, zoom.value * (event.deltaY > 0 ? 0.9 : 1.1)));
}

function fit(): void {
  zoom.value = 1;
  vx.value = 0;
  vy.value = 0;
}

onMounted(load);
</script>

<template>
  <div class="fp-wrap">
    <aside class="fp-palette">
      <h4>机房图元库</h4>
      <div v-for="group in SYMBOL_GROUPS" :key="group.id" class="fp-group">
        <div class="fp-group-title">{{ group.name }} · {{ group.symbols.length }}</div>
        <div class="fp-symbols">
          <button
            v-for="sym in group.symbols"
            :key="sym.id"
            type="button"
            class="fp-symbol"
            :title="`点击放置：${sym.name}`"
            @click="addSymbol(sym.id)"
          >
            <!-- 图元字符串由本地静态 renderSymbol 生成，不含用户输入，属于受控内容 -->
            <!-- eslint-disable-next-line v-html-sanitize/require-sanitized-v-html, vue/no-v-html -->
            <svg viewBox="0 0 100 100" v-html="renderSymbol(sym.id, 100, 100)" />
            <span>{{ sym.name }}</span>
          </button>
        </div>
      </div>
    </aside>

    <div class="fp-center">
      <div class="fp-toolbar">
        <NSpace :size="4">
          <NButton size="tiny" :type="tool === 'select' ? 'primary' : 'default'" @click="tool = 'select'">选择</NButton>
          <NButton size="tiny" :type="tool === 'pan' ? 'primary' : 'default'" @click="tool = 'pan'">平移</NButton>
          <NButton size="tiny" @click="fit">适应画布</NButton>
          <NButton size="tiny" @click="undo">撤销</NButton>
          <NButton size="tiny" @click="redo">重做</NButton>
          <NButton size="tiny" @click="rotateSelected">旋转 90°</NButton>
          <NButton size="tiny" @click="duplicateSelected">复制</NButton>
          <NButton size="tiny" @click="deleteSelected">删除</NButton>
          <NButton size="tiny" @click="autoLayout">按台账自动出图</NButton>
          <NButton size="tiny" @click="sync3d">同步 3D</NButton>
          <NButton size="tiny" type="primary" @click="syncExtrasTo3d">一键同步扩展物件</NButton>
          <NButton size="tiny" @click="exportJson">导出 JSON</NButton>
          <NButton size="tiny" @click="exportSvg">导出 SVG</NButton>
          <NButton size="tiny" @click="exportPng">导出 PNG</NButton>
          <NButton size="tiny" @click="fileRef?.click()">导入 JSON</NButton>
          <NButton size="tiny" type="primary" :loading="saving" @click="save">保存图纸</NButton>
          <input ref="fileRef" type="file" accept="application/json" hidden @change="onImport" />
        </NSpace>
      </div>

      <div class="fp-stage">
        <svg
          ref="svgRef"
          :viewBox="viewBox"
          xmlns="http://www.w3.org/2000/svg"
          @pointerdown="onStageDown"
          @pointermove="onStageMove"
          @pointerup="onStageUp"
          @pointerleave="onStageUp"
          @wheel.prevent="onWheel"
        >
          <defs>
            <pattern :id="`fp-grid-${drawingName}`" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M20 0 H0 V20" fill="none" stroke="currentColor" stroke-opacity="0.08" />
            </pattern>
          </defs>
          <rect
            :x="vx"
            :y="vy"
            :width="doc.canvas.width / zoom"
            :height="doc.canvas.height / zoom"
            :fill="`url(#fp-grid-${drawingName})`"
          />
          <g
            v-for="item in visibleItems"
            :key="item.id"
            :transform="`translate(${item.x} ${item.y}) rotate(${item.rotation} ${item.w / 2} ${item.h / 2})`"
            class="fp-item"
            :class="[statusClass[item.status] || 'fp-status-normal', { 'fp-selected': item.id === selectedId }]"
            @pointerdown="onItemDown($event, item)"
          >
            <!-- 图元字符串由本地静态 renderSymbol 生成，尺寸为数值型，不含用户输入 -->
            <!-- eslint-disable-next-line v-html-sanitize/require-sanitized-v-html, vue/no-v-html -->
            <g v-html="renderSymbol(item.symbolId, item.w, item.h)" />
            <text v-if="item.label" class="fp-label" :x="item.w / 2" :y="item.h + 12">{{ item.label }}</text>
          </g>
          <rect
            v-if="selected"
            class="fp-selection"
            :x="selected.x - 4"
            :y="selected.y - 4"
            :width="selected.w + 8"
            :height="selected.h + 8"
          />
        </svg>
      </div>
      <div class="fp-hint">
        点击左侧图元放置 · 拖动移动（自动吸附网格）· 滚轮缩放 · 平移工具拖动画布 · 选中机柜点「同步 3D」联动定位
        <span v-if="isDemoMode">· 当前为演示图纸，保存需后端真实数据</span>
      </div>
    </div>

    <aside class="fp-props">
      <h4>图层</h4>
      <div v-for="layer in doc.layers" :key="layer.id" class="fp-layer-row">
        <span>{{ layer.name }}</span>
        <NSpace :size="2">
          <NButton size="tiny" :type="layer.visible ? 'primary' : 'default'" @click="toggleLayer(layer.id, 'visible')">
            显
          </NButton>
          <NButton size="tiny" :type="layer.locked ? 'warning' : 'default'" @click="toggleLayer(layer.id, 'locked')">
            锁
          </NButton>
        </NSpace>
      </div>

      <h4 class="fp-props-title">图元属性</h4>
      <template v-if="selected">
        <div class="fp-field">
          <span>标注</span>
          <NInput v-model:value="selected.label" size="small" />
        </div>
        <div class="fp-field">
          <span>图层</span>
          <NSelect v-model:value="selected.layerId" :options="layerOptions" size="small" />
        </div>
        <div class="fp-field">
          <span>状态</span>
          <NSelect v-model:value="selected.status" :options="statusOptions" size="small" />
        </div>
        <div class="fp-grid-cols">
          <div class="fp-field">
            <span>X</span>
            <NInputNumber v-model:value="selected.x" size="small" />
          </div>
          <div class="fp-field">
            <span>Y</span>
            <NInputNumber v-model:value="selected.y" size="small" />
          </div>
          <div class="fp-field">
            <span>宽</span>
            <NInputNumber v-model:value="selected.w" size="small" :min="10" />
          </div>
          <div class="fp-field">
            <span>高</span>
            <NInputNumber v-model:value="selected.h" size="small" :min="10" />
          </div>
        </div>
        <div class="fp-field">
          <span>关联机柜/设备</span>
          <NInput v-model:value="selected.refId" size="small" placeholder="如：A01-02" />
        </div>
        <div class="fp-field">
          <span>关联类型</span>
          <NSelect
            v-model:value="selected.refType"
            :options="[
              { label: '机柜', value: 'rack' },
              { label: '设备', value: 'device' },
              { label: '监测点', value: 'point' }
            ]"
            size="small"
          />
        </div>
      </template>
      <div v-else class="fp-hint">点击画布中的图元查看与编辑属性。</div>
    </aside>
  </div>
</template>
