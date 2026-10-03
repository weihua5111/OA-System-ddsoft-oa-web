/** * 导出预览组件 * @description 预览导出的数据，支持多种格式预览 */
<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { NButton, NCard, NCode, NDataTable, NIcon, NModal, NSpace, NTabPane, NTabs, NTag, NText } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

interface Props {
  visible: boolean;
  data: Record<string, unknown>[];
  format: 'xlsx' | 'xls' | 'csv' | 'pdf' | 'html';
  fileName: string;
  columnCount?: number;
  previewLimit?: number;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm'): void;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  data: () => [],
  format: 'xlsx',
  fileName: '导出数据',
  columnCount: 0,
  previewLimit: 100
});

const emit = defineEmits<Emits>();

// 响应式
const visible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

// 预览宽度
const previewWidth = computed(() => {
  const baseWidth = Math.min(props.data.length, 10) * 120 + 100;
  return `${Math.min(Math.max(baseWidth, 600), 1000)}px`;
});

// 预览数据
const previewLimit = computed(() => props.previewLimit || 100);
const displayData = computed(() => {
  return props.data.slice(0, previewLimit.value);
});

// 列信息
const columns = computed(() => {
  if (displayData.value.length === 0) return [];

  const keys = Object.keys(displayData.value[0]);
  return keys.map(key => ({
    title: key,
    key,
    width: 150,
    ellipsis: { tooltip: true }
  })) as DataTableColumns<Record<string, unknown>>;
});

// 分页
const pagination = ref({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 50, 100],
  showSizePicker: true,
  showQuickJumper: true
});

// 格式标签
const formatLabel = computed(() => {
  const labels: Record<string, string> = {
    xlsx: 'Excel 工作簿 (.xlsx)',
    xls: 'Excel 97-2003 (.xls)',
    csv: 'CSV 文件 (.csv)',
    pdf: 'PDF 文档 (.pdf)',
    html: 'HTML 网页 (.html)'
  };
  return labels[props.format] || props.format;
});

// JSON 预览
const jsonPreview = computed(() => {
  try {
    return JSON.stringify(displayData.value, null, 2);
  } catch {
    return '无法解析为 JSON';
  }
});

// 原始数据预览
const rawPreview = computed(() => {
  if (displayData.value.length === 0) return '';

  const keys = Object.keys(displayData.value[0]);
  const header = keys.join('\t');
  const rows = displayData.value.map(row =>
    keys
      .map(key => {
        const val = row[key];
        if (val === null || val === undefined) return '';
        if (typeof val === 'object') return JSON.stringify(val);
        return String(val);
      })
      .join('\t')
  );

  return [header, ...rows].join('\n');
});

// 确认导出
function handleConfirm() {
  emit('confirm');
  visible.value = false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="`导出预览 - ${formatLabel}`"
    :style="{ width: previewWidth }"
    :bordered="false"
    :segmented="{ content: true, footer: 'soft' }"
  >
    <NTabs type="line" animated>
      <NTabPane name="table" tab="表格预览">
        <div class="preview-table-container">
          <NDataTable
            :columns="columns"
            :data="displayData"
            :pagination="pagination"
            :max-height="400"
            :bordered="true"
            size="small"
            virtual-scroll
          />
        </div>
      </NTabPane>

      <NTabPane name="json" tab="JSON预览">
        <NCode :code="jsonPreview" language="json" :word-wrap="true" theme="one-dark" />
      </NTabPane>

      <NTabPane name="raw" tab="原始数据">
        <div class="raw-preview">
          <NSpace vertical>
            <NText depth="3">共 {{ displayData.length }} 行</NText>
            <div class="raw-content">
              <pre><code>{{ rawPreview }}</code></pre>
            </div>
          </NSpace>
        </div>
      </NTabPane>
    </NTabs>

    <template #footer>
      <NSpace justify="space-between" align="center">
        <NSpace vertical>
          <NText depth="3" style="font-size: 12px">
            预览显示前 {{ previewLimit }} 条数据，实际导出 {{ displayData.length }} 条
          </NText>
          <NSpace>
            <NTag type="info" size="small">格式: {{ formatLabel }}</NTag>
            <NTag type="success" size="small">行数: {{ displayData.length }}</NTag>
            <NTag type="warning" size="small">列数: {{ columnCount }}</NTag>
          </NSpace>
        </NSpace>
        <NSpace>
          <NButton @click="visible = false">取消</NButton>
          <NButton type="primary" @click="handleConfirm">
            <template #icon>
              <NIcon aria-hidden="true"><Download /></NIcon>
            </template>
            确认导出
          </NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.preview-table-container {
  max-height: 450px;
  overflow: auto;
}

.raw-preview {
  max-height: 400px;
  overflow: auto;
  padding: 12px;
  background: #1e1e1e;
  border-radius: 4px;
}

.raw-content {
  margin-top: 8px;
}

.raw-content pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-all;
}

.raw-content code {
  color: #d4d4d4;
  font-size: 13px;
  font-family: 'Consolas', 'Monaco', monospace;
}
</style>
