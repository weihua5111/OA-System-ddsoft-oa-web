/**
 * 导出配置面板组件
 * @description 提供多种导出格式选择、列选择、导出预览等功能
 */
<template>
  <n-drawer
    v-model:show="visible"
    :width="480"
    placement="right"
    :mask-closable="false"
  >
    <n-drawer-content title="导出配置" :closable="true">
      <n-space vertical :size="20">
        <!-- 导出格式 -->
        <n-card title="导出格式" size="small" :bordered="false">
          <n-space vertical>
            <n-radio-group v-model:value="exportFormat" name="exportFormat">
              <n-space vertical>
                <n-radio value="xlsx">
                  <n-space>
                    <span>Excel 工作簿 (.xlsx)</span>
                    <n-tag type="success" size="small">推荐</n-tag>
                  </n-space>
                </n-radio>
                <n-radio value="xls">
                  <span>Excel 97-2003 (.xls)</span>
                </n-radio>
                <n-radio value="csv">
                  <span>CSV 文件 (.csv)</span>
                </n-radio>
                <n-radio value="pdf">
                  <span>PDF 文档 (.pdf)</span>
                </n-radio>
                <n-radio value="html">
                  <span>HTML 网页 (.html)</span>
                </n-radio>
              </n-space>
            </n-radio-group>
          </n-space>
        </n-card>

        <!-- 导出范围 -->
        <n-card title="导出范围" size="small" :bordered="false">
          <n-space vertical>
            <n-radio-group v-model:value="exportRange" name="exportRange">
              <n-space vertical>
                <n-radio value="current">当前选中工作表</n-radio>
                <n-radio value="all">全部工作表</n-radio>
                <n-radio value="range">指定范围</n-radio>
              </n-space>
            </n-radio-group>

            <n-collapse-transition :show="exportRange === 'range'">
              <n-space vertical class="range-inputs">
                <n-space>
                  <n-input-group>
                    <n-input-group-label>起始行</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeStartRow"
                      :min="1"
                      :max="999999"
                      style="width: 100px"
                    />
                  </n-input-group>
                  <n-input-group>
                    <n-input-group-label>结束行</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeEndRow"
                      :min="1"
                      :max="999999"
                      style="width: 100px"
                    />
                  </n-input-group>
                </n-space>
                <n-space>
                  <n-input-group>
                    <n-input-group-label>起始列</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeStartCol"
                      :min="1"
                      :max="16384"
                      style="width: 100px"
                    />
                  </n-input-group>
                  <n-input-group>
                    <n-input-group-label>结束列</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeEndCol"
                      :min="1"
                      :max="16384"
                      style="width: 100px"
                    />
                  </n-input-group>
                </n-space>
              </n-space>
            </n-collapse-transition>
          </n-space>
        </n-card>

        <!-- 列选择 -->
        <n-card title="选择导出列" size="small" :bordered="false">
          <template #header-extra>
            <n-space>
              <n-button size="tiny" text @click="handleSelectAll">全选</n-button>
              <n-button size="tiny" text @click="handleSelectReverse">反选</n-button>
            </n-space>
          </template>
          <n-checkbox-group v-model:value="selectedColumns">
            <n-space vertical>
              <n-grid :cols="2" :x-gap="12" :y-gap="8">
                <n-gi v-for="col in columns" :key="col.key">
                  <n-checkbox :value="col.key" :label="col.title" />
                </n-gi>
              </n-grid>
            </n-space>
          </n-checkbox-group>
        </n-card>

        <!-- 导出选项 -->
        <n-card title="导出选项" size="small" :bordered="false">
          <n-space vertical>
            <n-form-item label="文件名" :show-feedback="false">
              <n-input v-model:value="fileName" placeholder="请输入文件名" />
            </n-form-item>

            <n-form-item label="工作表名称" :show-feedback="false">
              <n-input v-model:value="sheetName" placeholder="请输入工作表名称" />
            </n-form-item>

            <n-space align="center">
              <n-switch v-model:value="includeHeaders" />
              <span>包含表头</span>
            </n-space>

            <n-space align="center">
              <n-switch v-model:value="includeMergedCells" />
              <span>保留合并单元格</span>
            </n-space>

            <n-space align="center">
              <n-switch v-model:value="preserveStyles" />
              <span>保留样式（Excel/PDF）</span>
            </n-space>

            <n-space align="center">
              <n-switch v-model:value="preserveFormulas" />
              <span>保留公式</span>
            </n-space>
          </n-space>
        </n-card>

        <!-- 高级选项 -->
        <n-collapse>
          <n-collapse-item title="高级选项" name="advanced">
            <n-space vertical>
              <n-form-item label="CSV 编码" :show-feedback="false">
                <n-select
                  v-model:value="csvEncoding"
                  :options="csvEncodingOptions"
                  style="width: 150px"
                />
              </n-form-item>

              <n-form-item label="CSV 分隔符" :show-feedback="false">
                <n-select
                  v-model:value="csvDelimiter"
                  :options="csvDelimiterOptions"
                  style="width: 150px"
                />
              </n-form-item>

              <n-form-item label="PDF 纸张方向" :show-feedback="false">
                <n-select
                  v-model:value="pdfOrientation"
                  :options="pdfOrientationOptions"
                  style="width: 150px"
                />
              </n-form-item>

              <n-form-item label="PDF 纸张大小" :show-feedback="false">
                <n-select
                  v-model:value="pdfPageSize"
                  :options="pdfPageSizeOptions"
                  style="width: 150px"
                />
              </n-form-item>

              <n-space align="center">
                <n-switch v-model:value="compressFile" />
                <span>压缩文件</span>
              </n-space>
            </n-space>
          </n-collapse-item>
        </n-collapse>

        <!-- 数据统计 -->
        <n-card size="small" :bordered="false">
          <n-statistic label="数据统计">
            <n-space vertical>
              <n-text>行数: {{ dataStats.rowCount }}</n-text>
              <n-text>列数: {{ dataStats.colCount }}</n-text>
              <n-text>选中列数: {{ selectedColumns.length }}</n-text>
            </n-space>
          </n-statistic>
        </n-card>
      </n-space>

      <template #footer>
        <n-space justify="space-between">
          <n-button @click="handlePreview">
            <template #icon>
              <n-icon aria-hidden="true"><eye /></n-icon>
            </template>
            预览
          </n-button>
          <n-space>
            <n-button @click="handleDownloadTemplate">下载模板</n-button>
            <n-button @click="handleCancel">取消</n-button>
            <n-button type="primary" :loading="exporting" @click="handleExport">
              <template #icon>
                <n-icon aria-hidden="true"><download /></n-icon>
              </template>
              导出
            </n-button>
          </n-space>
        </n-space>
      </template>
    </n-drawer-content>
  </n-drawer>

  <!-- 导出预览弹窗 -->
  <ExportPreview
    v-model:visible="showPreview"
    :data="previewData"
    :format="exportFormat"
    :file-name="fileName"
    @confirm="handleExportConfirm"
  />
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import {
  NDrawer,
  NDrawerContent,
  NCard,
  NRadioGroup,
  NRadio,
  NSpace,
  NCheckboxGroup,
  NCheckbox,
  NGrid,
  NGi,
  NInput,
  NInputNumber,
  NInputGroup,
  NInputGroupLabel,
  NSwitch,
  NFormItem,
  NSelect,
  NButton,
  NIcon,
  NCollapse,
  NCollapseItem,
  NStatistic,
  NText,
  NCollapseTransition,
  useMessage
} from 'naive-ui'
import ExportPreview from './ExportPreview.vue'

export interface Column {
  key: string
  title: string
  width?: number
}

export interface ExportConfig {
  format: 'xlsx' | 'xls' | 'csv' | 'pdf' | 'html'
  range: 'current' | 'all' | 'range'
  rangeStartRow?: number
  rangeEndRow?: number
  rangeStartCol?: number
  rangeEndCol?: number
  selectedColumns: string[]
  fileName: string
  sheetName: string
  includeHeaders: boolean
  includeMergedCells: boolean
  preserveStyles: boolean
  preserveFormulas: boolean
  csvEncoding: string
  csvDelimiter: string
  pdfOrientation: string
  pdfPageSize: string
  compressFile: boolean
}

interface Props {
  visible: boolean
  columns: Column[]
  data: Record<string, unknown>[]
  dataStats?: {
    rowCount: number
    colCount: number
  }
  defaultFileName?: string
  defaultSheetName?: string
}

interface Emits {
  (e: 'update:visible', value: boolean): void
  (e: 'export', config: ExportConfig): void
  (e: 'preview', config: ExportConfig): void
  (e: 'downloadTemplate', config: ExportConfig): void
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  columns: () => [],
  data: () => [],
  dataStats: () => ({ rowCount: 0, colCount: 0 }),
  defaultFileName: '导出数据',
  defaultSheetName: 'Sheet1'
})

const emit = defineEmits<Emits>()

const visible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

const message = useMessage()

// 导出状态
const exporting = ref(false)
const showPreview = ref(false)

// 导出配置
const exportFormat = ref<'xlsx' | 'xls' | 'csv' | 'pdf' | 'html'>('xlsx')
const exportRange = ref<'current' | 'all' | 'range'>('current')
const selectedColumns = ref<string[]>([])
const fileName = ref('')
const sheetName = ref('')
const includeHeaders = ref(true)
const includeMergedCells = ref(true)
const preserveStyles = ref(true)
const preserveFormulas = ref(true)
const csvEncoding = ref('UTF-8')
const csvDelimiter = ref(',')
const pdfOrientation = ref('landscape')
const pdfPageSize = ref('A4')
const compressFile = ref(false)

// 范围
const rangeStartRow = ref(1)
const rangeEndRow = ref(999999)
const rangeStartCol = ref(1)
const rangeEndCol = ref(999999)

// 选项数据
const csvEncodingOptions = [
  { label: 'UTF-8', value: 'UTF-8' },
  { label: 'UTF-16', value: 'UTF-16' },
  { label: 'GBK', value: 'GBK' },
  { label: 'GB2312', value: 'GB2312' }
]

const csvDelimiterOptions = [
  { label: '逗号 ,', value: ',' },
  { label: '分号 ;', value: ';' },
  { label: '制表符 Tab', value: '\t' },
  { label: '空格', value: ' ' }
]

const pdfOrientationOptions = [
  { label: '横向', value: 'landscape' },
  { label: '纵向', value: 'portrait' }
]

const pdfPageSizeOptions = [
  { label: 'A4', value: 'A4' },
  { label: 'A3', value: 'A3' },
  { label: 'Letter', value: 'Letter' },
  { label: 'Legal', value: 'Legal' }
]

// 预览数据
const previewData = computed(() => {
  if (selectedColumns.value.length === 0) {
    return props.data
  }
  return props.data.map(row => {
    const filtered: Record<string, any> = {}
    selectedColumns.value.forEach(key => {
      filtered[key] = row[key]
    })
    return filtered
  })
})

// 获取配置
function getExportConfig(): ExportConfig {
  return {
    format: exportFormat.value,
    range: exportRange.value,
    rangeStartRow: rangeStartRow.value,
    rangeEndRow: rangeEndRow.value,
    rangeStartCol: rangeStartCol.value,
    rangeEndCol: rangeEndCol.value,
    selectedColumns: selectedColumns.value,
    fileName: fileName.value || props.defaultFileName,
    sheetName: sheetName.value || props.defaultSheetName,
    includeHeaders: includeHeaders.value,
    includeMergedCells: includeMergedCells.value,
    preserveStyles: preserveStyles.value,
    preserveFormulas: preserveFormulas.value,
    csvEncoding: csvEncoding.value,
    csvDelimiter: csvDelimiter.value,
    pdfOrientation: pdfOrientation.value,
    pdfPageSize: pdfPageSize.value,
    compressFile: compressFile.value
  }
}

// 全选列
function handleSelectAll() {
  selectedColumns.value = props.columns.map(col => col.key)
}

// 反选列
function handleSelectReverse() {
  const allKeys = props.columns.map(col => col.key)
  selectedColumns.value = allKeys.filter(key => !selectedColumns.value.includes(key))
}

// 预览
function handlePreview() {
  if (selectedColumns.value.length === 0) {
    message.warning('请至少选择一列')
    return
  }
  emit('preview', getExportConfig())
  showPreview.value = true
}

// 下载模板
function handleDownloadTemplate() {
  emit('downloadTemplate', getExportConfig())
}

// 取消
function handleCancel() {
  emit('update:visible', false)
}

// 导出确认
function handleExportConfirm() {
  handleExport()
}

// 导出
async function handleExport() {
  if (selectedColumns.value.length === 0) {
    message.warning('请至少选择一列')
    return
  }
  if (!fileName.value.trim()) {
    message.warning('请输入文件名')
    return
  }

  exporting.value = true
  try {
    emit('export', getExportConfig())
    message.success('导出开始')
    emit('update:visible', false)
  } catch (error) {
    console.error('导出失败:', error)
    message.error('导出失败')
  } finally {
    exporting.value = false
  }
}

// 初始化
watch(
  () => props.visible,
  (val) => {
    if (val) {
      fileName.value = props.defaultFileName
      sheetName.value = props.defaultSheetName
      selectedColumns.value = props.columns.map(col => col.key)
    }
  },
  { immediate: true }
)

// 监听列选择变化
watch(
  () => props.columns,
  (cols) => {
    if (cols.length > 0 && selectedColumns.value.length === 0) {
      selectedColumns.value = cols.map(col => col.key)
    }
  },
  { immediate: true }
)
</script>

<style scoped>
.range-inputs {
  margin-top: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}
</style>
