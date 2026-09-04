/**
 * 导出预览组件
 * @description 预览导出的数据，支持多种格式预览
 */
<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :title="`导出预览 - ${formatLabel}`"
    :style="{ width: previewWidth }"
    :bordered="false"
    :segmented="{ content: true, footer: 'soft' }"
  >
    <n-tabs type="line" animated>
      <n-tab-pane name="table" tab="表格预览">
        <div class="preview-table-container">
          <n-data-table
            :columns="columns"
            :data="displayData"
            :pagination="pagination"
            :max-height="400"
            :bordered="true"
            size="small"
            virtual-scroll
          />
        </div>
      </n-tab-pane>

      <n-tab-pane name="json" tab="JSON预览">
        <n-code
          :code="jsonPreview"
          language="json"
          :word-wrap="true"
          :theme="'one-dark'"
        />
      </n-tab-pane>

      <n-tab-pane name="raw" tab="原始数据">
        <div class="raw-preview">
          <n-space vertical>
            <n-text depth="3">共 {{ displayData.length }} 行</n-text>
            <div class="raw-content">
              <pre><code>{{ rawPreview }}</code></pre>
            </div>
          </n-space>
        </div>
      </n-tab-pane>
    </n-tabs>

    <template #footer>
      <n-space justify="space-between" align="center">
        <n-space vertical>
          <n-text depth="3" style="font-size: 12px">
            预览显示前 {{ previewLimit }} 条数据，实际导出 {{ displayData.length }} 条
          </n-text>
          <n-space>
            <n-tag type="info" size="small">
              格式: {{ formatLabel }}
            </n-tag>
            <n-tag type="success" size="small">
              行数: {{ displayData.length }}
            </n-tag>
            <n-tag type="warning" size="small">
              列数: {{ columnCount }}
            </n-tag>
          </n-space>
        </n-space>
        <n-space>
          <n-button @click="visible = false">取消</n-button>
          <n-button type="primary" @click="handleConfirm">
            <template #icon>
              <n-icon aria-hidden="true"><download /></n-icon>
            </template>
            确认导出
          </n-button>
        </n-space>
      </n-space>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { NModal, NCard, NTabs, NTabPane, NDataTable, NCode, NSpace, NText, NTag, NButton, NIcon } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';



interface Props {
  visible: boolean
  data: Record<string, unknown>[]
  format: 'xlsx' | 'xls' | 'csv' | 'pdf' | 'html'
  fileName: string
  columnCount?: number
  previewLimit?: number
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'confirm'): void
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  data: () => [],
  format: 'xlsx',
  fileName: '导出数据',
  columnCount: 0,
  previewLimit: 100
})

const emit = defineEmits<Emits>()

// 响应式
const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

// 预览宽度
const previewWidth = computed(() => {
  const baseWidth = Math.min(props.data.length, 10) * 120 + 100
  return `${Math.min(Math.max(baseWidth, 600), 1000)}px`
})

// 预览数据
const previewLimit = computed(() => props.previewLimit || 100)
const displayData = computed(() => {
  return props.data.slice(0, previewLimit.value)
})

// 列信息
const columns = computed(() => {
  if (displayData.value.length === 0) return []

  const keys = Object.keys(displayData.value[0])
  return keys.map(key => ({
    title: key,
    key: key,
    width: 150,
    ellipsis: { tooltip: true }
  })) as DataTableColumns<Record<string, unknown>>
})

// 分页
const pagination = ref({
  page: 1,
  pageSize: 20,
  pageSizes: [10, 20, 50, 100],
  showSizePicker: true,
  showQuickJumper: true
})

// 格式标签
const formatLabel = computed(() => {
  const labels: Record<string, string> = {
    xlsx: 'Excel 工作簿 (.xlsx)',
    xls: 'Excel 97-2003 (.xls)',
    csv: 'CSV 文件 (.csv)',
    pdf: 'PDF 文档 (.pdf)',
    html: 'HTML 网页 (.html)'
  }
  return labels[props.format] || props.format
})

// JSON 预览
const jsonPreview = computed(() => {
  try {
    return JSON.stringify(displayData.value, null, 2)
  } catch {
    return '无法解析为 JSON'
  }
})

// 原始数据预览
const rawPreview = computed(() => {
  if (displayData.value.length === 0) return ''

  const keys = Object.keys(displayData.value[0])
  const header = keys.join('\t')
  const rows = displayData.value.map(row =>
    keys.map(key => {
      const val = row[key]
      if (val === null || val === undefined) return ''
      if (typeof val === 'object') return JSON.stringify(val)
      return String(val)
    }).join('\t')
  )

  return [header, ...rows].join('\n')
})

// 确认导出
function handleConfirm() {
  emit('confirm')
  visible.value = false
}
</script>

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
