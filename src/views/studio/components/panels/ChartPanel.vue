<script setup lang="ts">
/**
 * 图表属性面板（STUDIO-AI-02-B1-WP1，统一 chart 组件 / 12 类 chartType）。
 *
 * 可编辑：图表类型（12 类切换）、标题、显示项（标题/图例/提示框/网格/平滑/环形）、
 * 图例位置、明暗主题、主题色预设、背景色、加载态/加载文案、空态文案、
 * 以及按图表类型变化的数据字段（类目/系列/维度/节点/连线/仪表值等）。
 * 写入统一走 document.setNodeProps（多选同类图表节点一起更新）。
 */
import { computed, ref, watch } from 'vue';
import { useDocumentStore, useSelectionStore } from '../../stores';
import {
  CHART_TYPE_OPTIONS,
  type ChartType,
  isChartType,
  normalizeChartThemeMode,
  normalizeLegendPosition
} from '../../core/chart/types';
import { CHART_PALETTE_PRESETS, chartTypeSwitchPatch } from '../../core/chart/presets';
import {
  type ChartDataField,
  chartPanelDataFields,
  formatChartFieldValue,
  parseChartFieldInput
} from '../../core/chart/panelData';
import ColorPicker from '../commons/ColorPicker.vue';

defineOptions({ name: 'StudioChartPanel' });

const document = useDocumentStore();
const selection = useSelectionStore();

const selected = computed(() => {
  // 节点是普通对象，读 version 建立响应依赖
  void document.version;
  return document.orderedComponents.filter(node => selection.isSelected(node.id));
});
const first = computed(() => selected.value.find(node => node.type === 'chart') ?? null);
const visible = computed(() => first.value !== null);
const ids = computed(() => selected.value.filter(node => node.type === 'chart').map(node => node.id));
const props = computed<Record<string, unknown>>(() => {
  void document.version;
  return first.value?.props ?? {};
});
const chartType = computed<ChartType>(() => {
  void document.version;
  const raw = props.value.chartType;
  return isChartType(raw) ? raw : 'line';
});

function setPatch(patch: Record<string, unknown>) {
  if (ids.value.length === 0) return;
  document.setNodeProps(ids.value, patch);
}

function textOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function boolOf(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

const titleText = computed(() => textOf(props.value.title));
const showTitle = computed(() => boolOf(props.value.showTitle, true));
const showLegend = computed(() => boolOf(props.value.showLegend, true));
const showTooltip = computed(() => boolOf(props.value.showTooltip, true));
const showGrid = computed(() => boolOf(props.value.showGrid, true));
const smooth = computed(() => boolOf(props.value.smooth, true));
const donut = computed(() => boolOf(props.value.donut, false));
const isLoading = computed(() => props.value.loading === true);
const loadingLabel = computed(() => textOf(props.value.loadingText));
const emptyLabel = computed(() => textOf(props.value.emptyText));

const hasGrid = computed(() => chartType.value === 'line' || chartType.value === 'bar' || chartType.value === 'area');
const hasSmooth = computed(() => chartType.value === 'line' || chartType.value === 'area');
const isPie = computed(() => chartType.value === 'pie');

const legendPosition = computed(() => normalizeLegendPosition(props.value.legendPosition));
const themeMode = computed(() => normalizeChartThemeMode(props.value.theme));
const LEGEND_OPTIONS = [
  { value: 'top', label: '顶部' },
  { value: 'bottom', label: '底部' },
  { value: 'left', label: '左侧' },
  { value: 'right', label: '右侧' }
];

const palettePresetId = computed(() => {
  const palette = Array.isArray(props.value.palette) ? props.value.palette : [];
  if (palette.length === 0) return 'default';
  const key = JSON.stringify(palette);
  const matched = CHART_PALETTE_PRESETS.find(preset => JSON.stringify(preset.colors) === key);
  return matched ? matched.id : 'default';
});

const hasBackground = computed(
  () => typeof props.value.backgroundColor === 'string' && props.value.backgroundColor.trim() !== ''
);
const backgroundColorValue = computed(() => (hasBackground.value ? textOf(props.value.backgroundColor) : '#ffffff'));

function onTypeChange(event: Event) {
  const next = (event.target as HTMLSelectElement).value;
  if (!isChartType(next)) return;
  setPatch(chartTypeSwitchPatch(props.value, next));
}

function onTitle(event: Event) {
  setPatch({ title: (event.target as HTMLInputElement).value });
}

function toggleBool(key: 'showTitle' | 'showLegend' | 'showTooltip' | 'showGrid' | 'smooth' | 'donut') {
  const current = boolOf(props.value[key], key !== 'donut');
  setPatch({ [key]: !current });
}

function toggleLoading() {
  setPatch({ loading: !isLoading.value });
}

function onLegendPosition(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  setPatch({ legendPosition: value });
}

function onThemeMode(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  setPatch({ theme: value === 'light' || value === 'dark' ? value : 'auto' });
}

function onPalettePreset(event: Event) {
  const id = (event.target as HTMLSelectElement).value;
  const preset = CHART_PALETTE_PRESETS.find(item => item.id === id);
  setPatch({ palette: preset ? [...preset.colors] : [] });
}

function onBackgroundColor(value: string) {
  setPatch({ backgroundColor: value });
}

function clearBackground() {
  setPatch({ backgroundColor: '' });
}

function onLoadingText(event: Event) {
  setPatch({ loadingText: (event.target as HTMLInputElement).value });
}

function onEmptyText(event: Event) {
  setPatch({ emptyText: (event.target as HTMLInputElement).value });
}

/* ---------- 数据字段（按图表类型切换） ---------- */
const fieldError = ref('');
const fieldErrorKey = ref('');
const dataFields = computed<ChartDataField[]>(() => chartPanelDataFields(chartType.value));

function fieldValue(field: ChartDataField): string {
  return formatChartFieldValue(props.value[field.key], field.kind);
}

function onDataFieldChange(field: ChartDataField, event: Event) {
  const target = event.target as HTMLInputElement | HTMLTextAreaElement;
  const parsed = parseChartFieldInput(field.kind, target.value);
  if (!parsed.ok) {
    fieldError.value = parsed.error;
    fieldErrorKey.value = field.key;
    return;
  }
  fieldError.value = '';
  fieldErrorKey.value = '';
  setPatch({ [field.key]: parsed.value });
}

watch(chartType, () => {
  fieldError.value = '';
  fieldErrorKey.value = '';
});
</script>

<template>
  <div v-if="visible" class="studio-chart-panel" data-panel="chart">
    <h4 class="studio-group__title">图表</h4>

    <div class="studio-prop">
      <span class="studio-prop__label">类型</span>
      <div class="studio-prop__body">
        <select class="studio-select" data-field="chartType" :value="chartType" @change="onTypeChange">
          <option v-for="opt in CHART_TYPE_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">标题</span>
      <div class="studio-prop__body">
        <input class="studio-input" data-field="title" :value="titleText" @change="onTitle" />
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">显示</span>
      <div class="studio-prop__body studio-btn-row">
        <button
          type="button"
          class="studio-chip"
          data-field="showTitle"
          :class="{ 'is-active': showTitle }"
          @click="toggleBool('showTitle')"
        >
          标题
        </button>
        <button
          type="button"
          class="studio-chip"
          data-field="showLegend"
          :class="{ 'is-active': showLegend }"
          @click="toggleBool('showLegend')"
        >
          图例
        </button>
        <button
          type="button"
          class="studio-chip"
          data-field="showTooltip"
          :class="{ 'is-active': showTooltip }"
          @click="toggleBool('showTooltip')"
        >
          提示框
        </button>
        <button
          v-if="hasGrid"
          type="button"
          class="studio-chip"
          data-field="showGrid"
          :class="{ 'is-active': showGrid }"
          @click="toggleBool('showGrid')"
        >
          网格线
        </button>
        <button
          v-if="hasSmooth"
          type="button"
          class="studio-chip"
          data-field="smooth"
          :class="{ 'is-active': smooth }"
          @click="toggleBool('smooth')"
        >
          平滑
        </button>
        <button
          v-if="isPie"
          type="button"
          class="studio-chip"
          data-field="donut"
          :class="{ 'is-active': donut }"
          @click="toggleBool('donut')"
        >
          环形
        </button>
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">图例位置</span>
      <div class="studio-prop__body">
        <select class="studio-select" data-field="legendPosition" :value="legendPosition" @change="onLegendPosition">
          <option v-for="pos in LEGEND_OPTIONS" :key="pos.value" :value="pos.value">{{ pos.label }}</option>
        </select>
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">主题</span>
      <div class="studio-prop__body">
        <select class="studio-select" data-field="theme" :value="themeMode" @change="onThemeMode">
          <option value="auto">跟随界面</option>
          <option value="light">浅色</option>
          <option value="dark">暗色</option>
        </select>
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">主题色</span>
      <div class="studio-prop__body">
        <select class="studio-select" data-field="palette" :value="palettePresetId" @change="onPalettePreset">
          <option v-for="preset in CHART_PALETTE_PRESETS" :key="preset.id" :value="preset.id">
            {{ preset.label }}
          </option>
        </select>
      </div>
    </div>

    <div class="studio-prop studio-prop--block">
      <span class="studio-prop__label">背景色</span>
      <div class="studio-prop__body studio-btn-row">
        <ColorPicker label="图表背景" :model-value="backgroundColorValue" @update:model-value="onBackgroundColor" />
        <button
          type="button"
          class="studio-chip"
          data-field="bg-transparent"
          :class="{ 'is-active': !hasBackground }"
          @click="clearBackground"
        >
          透明
        </button>
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">状态</span>
      <div class="studio-prop__body studio-btn-row">
        <button
          type="button"
          class="studio-chip"
          data-field="loading"
          :class="{ 'is-active': isLoading }"
          @click="toggleLoading"
        >
          加载态
        </button>
        <input
          class="studio-input"
          data-field="loadingText"
          placeholder="加载文案"
          :value="loadingLabel"
          @change="onLoadingText"
        />
      </div>
    </div>

    <div class="studio-prop">
      <span class="studio-prop__label">空态文案</span>
      <div class="studio-prop__body">
        <input class="studio-input" data-field="emptyText" :value="emptyLabel" @change="onEmptyText" />
      </div>
    </div>

    <div class="studio-prop studio-prop--block">
      <span class="studio-prop__label">数据</span>
      <div class="studio-prop__body studio-chart-panel__data">
        <template v-for="field in dataFields" :key="field.key">
          <label class="studio-chart-panel__field-label">{{ field.label }}</label>
          <textarea
            v-if="field.multiline"
            class="studio-input studio-chart-panel__json"
            :data-data-field="field.key"
            :title="field.hint || undefined"
            rows="4"
            spellcheck="false"
            :value="fieldValue(field)"
            @change="onDataFieldChange(field, $event)"
          />
          <input
            v-else-if="field.kind === 'number'"
            type="number"
            class="studio-input"
            :data-data-field="field.key"
            :title="field.hint || undefined"
            :value="fieldValue(field)"
            @change="onDataFieldChange(field, $event)"
          />
          <input
            v-else
            class="studio-input"
            :data-data-field="field.key"
            :title="field.hint || undefined"
            :value="fieldValue(field)"
            @change="onDataFieldChange(field, $event)"
          />
          <p v-if="fieldError && fieldErrorKey === field.key" class="studio-panel__hint studio-chart-panel__error">
            {{ fieldError }}
          </p>
        </template>
      </div>
    </div>

    <p class="studio-panel__hint">数据也可由「数据」面板绑定到 props（dataset / series）。</p>
  </div>
</template>

<style scoped>
.studio-chart-panel__data {
  display: flex;
  flex-direction: column;
  gap: 4px;
  width: 100%;
}

.studio-chart-panel__field-label {
  color: var(--st-text-muted, #6b7280);
  font-size: 11px;
}

.studio-chart-panel__json {
  min-height: 72px;
  font-family: var(--st-font-mono, monospace);
  font-size: 11px;
  resize: vertical;
}

.studio-chart-panel__error {
  color: var(--st-danger, #d92d20);
}
</style>
