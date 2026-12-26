<script setup lang="ts">
/**
 * 受白名单约束的 UI Schema 渲染器。20261224：只渲染后端白名单组件
 * （page/section/card/stat/table/form/input/select/button/text/tabs/chart），
 * 不使用 v-html、不执行脚本、不渲染 http(s) 外链；未知组件触发 fallback 事件。
 */
import { computed, inject, onMounted, provide, reactive, ref } from 'vue';
import { NButton, NCard, NEmpty, NInput, NSelect, NTabPane, NTabs, NTag } from 'naive-ui';
import type { UiSchemaNode } from '@/types/api/ui-schema';

const props = withDefaults(defineProps<{ node: UiSchemaNode; path?: string }>(), { path: 'root' });

const emit = defineEmits<{
  (
    e: 'action',
    payload: { action: string; payload: Record<string, unknown>; label: string; fallbackRoute?: string }
  ): void;
  (e: 'fallback', info: { component: string; path: string }): void;
}>();

const KNOWN_COMPONENTS = [
  'page',
  'section',
  'card',
  'stat',
  'table',
  'form',
  'input',
  'select',
  'button',
  'text',
  'tabs',
  'chart'
];

const UI_SCHEMA_VALUES_KEY = 'uiSchemaValues';
const injectedValues = inject<Record<string, unknown> | null>(UI_SCHEMA_VALUES_KEY, null);
const values = injectedValues || reactive<Record<string, unknown>>({});
if (!injectedValues) provide(UI_SCHEMA_VALUES_KEY, values);

const node = computed<UiSchemaNode>(() => props.node || { component: '' });
const isKnown = computed(() => KNOWN_COMPONENTS.includes(String(node.value.component || '')));
const childNodes = computed<UiSchemaNode[]>(() =>
  Array.isArray(node.value.children) ? node.value.children.filter(Boolean) : []
);
const UNSAFE_FIELD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const fieldKey = computed(() => {
  const raw = (typeof node.value.name === 'string' && node.value.name) || props.path;
  return UNSAFE_FIELD_KEYS.has(raw) ? `ui_field_${props.path}` : raw;
});
const selectOptions = computed(() => {
  const raw = Array.isArray(node.value.options) ? node.value.options : [];
  return raw
    .filter(item => Boolean(item) && typeof item === 'object')
    .map(item => ({
      label: textOf(item.label ?? item.value ?? ''),
      value: textOf(item.value ?? '')
    }));
});
const tableColumns = computed<string[]>(() => {
  if (Array.isArray(node.value.columns)) return node.value.columns.map(String);
  const first = Array.isArray(node.value.rows) ? node.value.rows[0] : null;
  return first && typeof first === 'object' ? Object.keys(first) : [];
});
const tableRows = computed<Record<string, unknown>[]>(() => {
  if (!Array.isArray(node.value.rows)) return [];
  return node.value.rows.filter(row => Boolean(row) && typeof row === 'object') as Record<string, unknown>[];
});
const chartPoints = computed<Array<{ label: string; value: number }>>(() => {
  const raw = node.value.data;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(item => Boolean(item) && typeof item === 'object')
    .map(item => {
      const record = item as Record<string, unknown>;
      return { label: textOf(record.label), value: Number(record.value) };
    })
    .filter(point => Number.isFinite(point.value))
    .slice(0, 20);
});
const tabItems = computed<Array<{ key: string; title: string; children: UiSchemaNode[] }>>(() => {
  const items = Array.isArray(node.value.items) ? node.value.items : [];
  if (items.length) {
    return items.map((item, index) => ({
      key: String(index),
      title: textOf(item?.title) || `标签${index + 1}`,
      children: Array.isArray(item?.children) ? item.children.filter(Boolean) : []
    }));
  }
  return childNodes.value.length
    ? [{ key: '0', title: textOf(node.value.title) || '内容', children: childNodes.value }]
    : [];
});
const activeTab = ref('0');

function textOf(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return '';
  }
}

function updateField(value: unknown): void {
  values[fieldKey.value] = value;
}

function onButtonClick(): void {
  const action = typeof node.value.action === 'string' && node.value.action ? node.value.action : 'none';
  const basePayload =
    node.value.payload && typeof node.value.payload === 'object'
      ? { ...(node.value.payload as Record<string, unknown>) }
      : {};
  emit('action', {
    action,
    payload: { ...basePayload, ...values },
    label: textOf(node.value.label || node.value.title || action),
    fallbackRoute: typeof node.value.fallbackRoute === 'string' ? node.value.fallbackRoute : undefined
  });
}

function forwardAction(payload: {
  action: string;
  payload: Record<string, unknown>;
  label: string;
  fallbackRoute?: string;
}): void {
  emit('action', payload);
}

function forwardFallback(info: { component: string; path: string }): void {
  emit('fallback', info);
}

onMounted(() => {
  if (!isKnown.value) emit('fallback', { component: String(node.value.component || ''), path: props.path });
});
</script>

<template>
  <div v-if="node.component === 'page'" class="uis-page">
    <h3 v-if="node.title" class="uis-title">{{ node.title }}</h3>
    <UiSchemaRenderer
      v-for="(child, idx) in childNodes"
      :key="idx"
      :node="child"
      :path="`${path}.children[${idx}]`"
      @action="forwardAction"
      @fallback="forwardFallback"
    />
  </div>

  <section v-else-if="node.component === 'section'" class="uis-section">
    <h4 v-if="node.title" class="uis-subtitle">{{ node.title }}</h4>
    <UiSchemaRenderer
      v-for="(child, idx) in childNodes"
      :key="idx"
      :node="child"
      :path="`${path}.children[${idx}]`"
      @action="forwardAction"
      @fallback="forwardFallback"
    />
  </section>

  <NCard v-else-if="node.component === 'card'" size="small" :title="textOf(node.title) || undefined">
    <UiSchemaRenderer
      v-for="(child, idx) in childNodes"
      :key="idx"
      :node="child"
      :path="`${path}.children[${idx}]`"
      @action="forwardAction"
      @fallback="forwardFallback"
    />
  </NCard>

  <div v-else-if="node.component === 'form'" class="uis-form">
    <UiSchemaRenderer
      v-for="(child, idx) in childNodes"
      :key="idx"
      :node="child"
      :path="`${path}.children[${idx}]`"
      @action="forwardAction"
      @fallback="forwardFallback"
    />
  </div>

  <div v-else-if="node.component === 'stat'" class="uis-stat">
    <span class="uis-stat-label">{{ textOf(node.label || node.title) }}</span>
    <span class="uis-stat-value">{{ textOf(node.value) }}</span>
  </div>

  <div v-else-if="node.component === 'text'" class="uis-text">{{ textOf(node.label || node.value || node.text) }}</div>

  <div v-else-if="node.component === 'button'" class="uis-button-row">
    <NButton size="small" :type="node.action && node.action !== 'none' ? 'primary' : 'default'" @click="onButtonClick">
      {{ textOf(node.label || node.title) || '执行' }}
    </NButton>
  </div>

  <div v-else-if="node.component === 'input'" class="uis-field">
    <span v-if="node.label || node.title" class="uis-field-label">{{ textOf(node.label || node.title) }}</span>
    <NInput
      size="small"
      :value="textOf(values[fieldKey])"
      :placeholder="textOf(node.placeholder)"
      @update:value="updateField"
    />
  </div>

  <div v-else-if="node.component === 'select'" class="uis-field">
    <span v-if="node.label || node.title" class="uis-field-label">{{ textOf(node.label || node.title) }}</span>
    <NSelect
      size="small"
      :value="textOf(values[fieldKey]) || null"
      :options="selectOptions"
      :placeholder="textOf(node.placeholder)"
      @update:value="updateField"
    />
  </div>

  <div v-else-if="node.component === 'table'" class="uis-table-wrap">
    <div v-if="node.title" class="uis-field-label">{{ textOf(node.title) }}</div>
    <table v-if="tableColumns.length && tableRows.length" class="uis-table">
      <thead>
        <tr>
          <th v-for="col in tableColumns" :key="col">{{ col }}</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, rowIdx) in tableRows" :key="rowIdx">
          <td v-for="col in tableColumns" :key="col">{{ textOf(row[col]) }}</td>
        </tr>
      </tbody>
    </table>
    <NEmpty v-else size="small" description="暂无表格数据" />
  </div>

  <NTabs v-else-if="node.component === 'tabs'" v-model:value="activeTab" type="line" size="small">
    <NTabPane v-for="tab in tabItems" :key="tab.key" :name="tab.key" :tab="tab.title">
      <UiSchemaRenderer
        v-for="(child, idx) in tab.children"
        :key="idx"
        :node="child"
        :path="`${path}.tabs[${tab.key}].children[${idx}]`"
        @action="forwardAction"
        @fallback="forwardFallback"
      />
    </NTabPane>
  </NTabs>

  <div v-else-if="node.component === 'chart'" class="uis-chart">
    <div v-if="node.title" class="uis-field-label">{{ textOf(node.title) }}</div>
    <div v-if="chartPoints.length" class="uis-chart-list">
      <div v-for="(point, idx) in chartPoints" :key="idx" class="uis-chart-row">
        <span class="uis-chart-label">{{ point.label }}</span>
        <span class="uis-chart-value">{{ point.value }}</span>
      </div>
    </div>
    <NEmpty v-else size="small" description="暂无图表数据" />
  </div>

  <div v-else class="uis-unknown">
    <NTag size="small" type="warning" round>未知组件</NTag>
    <span>组件「{{ textOf(node.component) || '空' }}」不在白名单内，已降级。</span>
  </div>
</template>

<style scoped>
.uis-page,
.uis-section,
.uis-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.uis-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}
.uis-subtitle {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}
.uis-stat {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  background: rgb(var(--base-text-color, 31 41 55) / 0.035);
  border-radius: 8px;
}
.uis-stat-label {
  font-size: 11px;
  opacity: 0.6;
}
.uis-stat-value {
  font-size: 14px;
  font-weight: 600;
}
.uis-text {
  font-size: 12px;
  line-height: 1.6;
  opacity: 0.8;
}
.uis-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.uis-field-label {
  font-size: 12px;
  opacity: 0.7;
}
.uis-table-wrap {
  overflow-x: auto;
}
.uis-table {
  width: 100%;
  font-size: 12px;
  border-collapse: collapse;
}
.uis-table th,
.uis-table td {
  padding: 4px 8px;
  text-align: left;
  border-bottom: 1px solid rgb(var(--base-text-color, 31 41 55) / 0.08);
}
.uis-chart-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.uis-chart-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
}
.uis-unknown {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  font-size: 12px;
  background: rgb(var(--warning-color, 240 160 32) / 0.08);
  border-radius: 6px;
}
</style>
