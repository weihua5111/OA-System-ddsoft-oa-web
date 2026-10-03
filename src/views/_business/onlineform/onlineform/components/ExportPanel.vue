/** * 导出配置面板组件 * @description 提供多种导出格式选择、列选择、导出预览等功能 */
<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NCollapseTransition,
  NDrawer,
  NDrawerContent,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputGroup,
  NInputGroupLabel,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NStatistic,
  NSwitch,
  NText,
  useMessage
} from 'naive-ui';
import ExportPreview from './ExportPreview.vue';

export interface Column {
  key: string;
  title: string;
  width?: number;
}

export interface ExportConfig {
  format: 'xlsx' | 'xls' | 'csv' | 'pdf' | 'html';
  range: 'current' | 'all' | 'range';
  rangeStartRow?: number;
  rangeEndRow?: number;
  rangeStartCol?: number;
  rangeEndCol?: number;
  selectedColumns: string[];
  fileName: string;
  sheetName: string;
  includeHeaders: boolean;
  includeMergedCells: boolean;
  preserveStyles: boolean;
  preserveFormulas: boolean;
  csvEncoding: string;
  csvDelimiter: string;
  pdfOrientation: string;
  pdfPageSize: string;
  compressFile: boolean;
}

interface Props {
  visible: boolean;
  columns: Column[];
  data: Record<string, unknown>[];
  dataStats?: {
    rowCount: number;
    colCount: number;
  };
  defaultFileName?: string;
  defaultSheetName?: string;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'export', config: ExportConfig): void;
  (e: 'preview', config: ExportConfig): void;
  (e: 'downloadTemplate', config: ExportConfig): void;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  columns: () => [],
  data: () => [],
  dataStats: () => ({ rowCount: 0, colCount: 0 }),
  defaultFileName: '导出数据',
  defaultSheetName: 'Sheet1'
});

const emit = defineEmits<Emits>();

const visible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const message = useMessage();

// 导出状态
const exporting = ref(false);
const showPreview = ref(false);

// 导出配置
const exportFormat = ref<'xlsx' | 'xls' | 'csv' | 'pdf' | 'html'>('xlsx');
const exportRange = ref<'current' | 'all' | 'range'>('current');
const selectedColumns = ref<string[]>([]);
const fileName = ref('');
const sheetName = ref('');
const includeHeaders = ref(true);
const includeMergedCells = ref(true);
const preserveStyles = ref(true);
const preserveFormulas = ref(true);
const csvEncoding = ref('UTF-8');
const csvDelimiter = ref(',');
const pdfOrientation = ref('landscape');
const pdfPageSize = ref('A4');
const compressFile = ref(false);

// 范围
const rangeStartRow = ref(1);
const rangeEndRow = ref(999999);
const rangeStartCol = ref(1);
const rangeEndCol = ref(999999);

// 选项数据
const csvEncodingOptions = [
  { label: 'UTF-8', value: 'UTF-8' },
  { label: 'UTF-16', value: 'UTF-16' },
  { label: 'GBK', value: 'GBK' },
  { label: 'GB2312', value: 'GB2312' }
];

const csvDelimiterOptions = [
  { label: '逗号 ,', value: ',' },
  { label: '分号 ;', value: ';' },
  { label: '制表符 Tab', value: '\t' },
  { label: '空格', value: ' ' }
];

const pdfOrientationOptions = [
  { label: '横向', value: 'landscape' },
  { label: '纵向', value: 'portrait' }
];

const pdfPageSizeOptions = [
  { label: 'A4', value: 'A4' },
  { label: 'A3', value: 'A3' },
  { label: 'Letter', value: 'Letter' },
  { label: 'Legal', value: 'Legal' }
];

// 预览数据
const previewData = computed(() => {
  if (selectedColumns.value.length === 0) {
    return props.data;
  }
  return props.data.map(row => {
    const filtered: Record<string, any> = {};
    selectedColumns.value.forEach(key => {
      filtered[key] = row[key];
    });
    return filtered;
  });
});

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
  };
}

// 全选列
function handleSelectAll() {
  selectedColumns.value = props.columns.map(col => col.key);
}

// 反选列
function handleSelectReverse() {
  const allKeys = props.columns.map(col => col.key);
  selectedColumns.value = allKeys.filter(key => !selectedColumns.value.includes(key));
}

// 预览
function handlePreview() {
  if (selectedColumns.value.length === 0) {
    message.warning('请至少选择一列');
    return;
  }
  emit('preview', getExportConfig());
  showPreview.value = true;
}

// 下载模板
function handleDownloadTemplate() {
  emit('downloadTemplate', getExportConfig());
}

// 取消
function handleCancel() {
  emit('update:visible', false);
}

// 导出确认
function handleExportConfirm() {
  handleExport();
}

// 导出
async function handleExport() {
  if (selectedColumns.value.length === 0) {
    message.warning('请至少选择一列');
    return;
  }
  if (!fileName.value.trim()) {
    message.warning('请输入文件名');
    return;
  }

  exporting.value = true;
  try {
    emit('export', getExportConfig());
    message.success('导出开始');
    emit('update:visible', false);
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败');
  } finally {
    exporting.value = false;
  }
}

// 初始化
watch(
  () => props.visible,
  val => {
    if (val) {
      fileName.value = props.defaultFileName;
      sheetName.value = props.defaultSheetName;
      selectedColumns.value = props.columns.map(col => col.key);
    }
  },
  { immediate: true }
);

// 监听列选择变化
watch(
  () => props.columns,
  cols => {
    if (cols.length > 0 && selectedColumns.value.length === 0) {
      selectedColumns.value = cols.map(col => col.key);
    }
  },
  { immediate: true }
);
</script>

<template>
  <NDrawer v-model:show="visible" :width="480" placement="right" :mask-closable="false">
    <NDrawerContent title="导出配置" :closable="true">
      <NSpace vertical :size="20">
        <!-- 导出格式 -->
        <NCard title="导出格式" size="small" :bordered="false">
          <NSpace vertical>
            <NRadioGroup v-model:value="exportFormat" name="exportFormat">
              <NSpace vertical>
                <NRadio value="xlsx">
                  <NSpace>
                    <span>Excel 工作簿 (.xlsx)</span>
                    <n-tag type="success" size="small">推荐</n-tag>
                  </NSpace>
                </NRadio>
                <NRadio value="xls">
                  <span>Excel 97-2003 (.xls)</span>
                </NRadio>
                <NRadio value="csv">
                  <span>CSV 文件 (.csv)</span>
                </NRadio>
                <NRadio value="pdf">
                  <span>PDF 文档 (.pdf)</span>
                </NRadio>
                <NRadio value="html">
                  <span>HTML 网页 (.html)</span>
                </NRadio>
              </NSpace>
            </NRadioGroup>
          </NSpace>
        </NCard>

        <!-- 导出范围 -->
        <NCard title="导出范围" size="small" :bordered="false">
          <NSpace vertical>
            <NRadioGroup v-model:value="exportRange" name="exportRange">
              <NSpace vertical>
                <NRadio value="current">当前选中工作表</NRadio>
                <NRadio value="all">全部工作表</NRadio>
                <NRadio value="range">指定范围</NRadio>
              </NSpace>
            </NRadioGroup>

            <NCollapseTransition :show="exportRange === 'range'">
              <NSpace vertical class="range-inputs">
                <NSpace>
                  <NInputGroup>
                    <n-input-group-label>起始行</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeStartRow"
                      :min="1"
                      :max="999999"
                      style="width: 100px"
                    />
                  </NInputGroup>
                  <NInputGroup>
                    <n-input-group-label>结束行</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeEndRow"
                      :min="1"
                      :max="999999"
                      style="width: 100px"
                    />
                  </NInputGroup>
                </NSpace>
                <NSpace>
                  <NInputGroup>
                    <n-input-group-label>起始列</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeStartCol"
                      :min="1"
                      :max="16384"
                      style="width: 100px"
                    />
                  </NInputGroup>
                  <NInputGroup>
                    <n-input-group-label>结束列</n-input-group-label>
                    <n-input-number
                      v-model:value="rangeEndCol"
                      :min="1"
                      :max="16384"
                      style="width: 100px"
                    />
                  </NInputGroup>
                </NSpace>
              </NSpace>
            </NCollapseTransition>
          </NSpace>
        </NCard>

        <!-- 列选择 -->
        <NCard title="选择导出列" size="small" :bordered="false">
          <template #header-extra>
            <NSpace>
              <NButton size="tiny" text @click="handleSelectAll">全选</NButton>
              <NButton size="tiny" text @click="handleSelectReverse">反选</NButton>
            </NSpace>
          </template>
          <NCheckboxGroup v-model:value="selectedColumns">
            <NSpace vertical>
              <NGrid :cols="2" :x-gap="12" :y-gap="8">
                <NGi v-for="col in columns" :key="col.key">
                  <NCheckbox :value="col.key" :label="col.title" />
                </NGi>
              </NGrid>
            </NSpace>
          </NCheckboxGroup>
        </NCard>

        <!-- 导出选项 -->
        <NCard title="导出选项" size="small" :bordered="false">
          <NSpace vertical>
            <NFormItem label="文件名" :show-feedback="false">
              <NInput v-model:value="fileName" placeholder="请输入文件名" />
            </NFormItem>

            <NFormItem label="工作表名称" :show-feedback="false">
              <NInput v-model:value="sheetName" placeholder="请输入工作表名称" />
            </NFormItem>

            <NSpace align="center">
              <NSwitch v-model:value="includeHeaders" />
              <span>包含表头</span>
            </NSpace>

            <NSpace align="center">
              <NSwitch v-model:value="includeMergedCells" />
              <span>保留合并单元格</span>
            </NSpace>

            <NSpace align="center">
              <NSwitch v-model:value="preserveStyles" />
              <span>保留样式（Excel/PDF）</span>
            </NSpace>

            <NSpace align="center">
              <NSwitch v-model:value="preserveFormulas" />
              <span>保留公式</span>
            </NSpace>
          </NSpace>
        </NCard>

        <!-- 高级选项 -->
        <NCollapse>
          <NCollapseItem title="高级选项" name="advanced">
            <NSpace vertical>
              <NFormItem label="CSV 编码" :show-feedback="false">
                <NSelect v-model:value="csvEncoding" :options="csvEncodingOptions" style="width: 150px" />
              </NFormItem>

              <NFormItem label="CSV 分隔符" :show-feedback="false">
                <NSelect v-model:value="csvDelimiter" :options="csvDelimiterOptions" style="width: 150px" />
              </NFormItem>

              <NFormItem label="PDF 纸张方向" :show-feedback="false">
                <NSelect v-model:value="pdfOrientation" :options="pdfOrientationOptions" style="width: 150px" />
              </NFormItem>

              <NFormItem label="PDF 纸张大小" :show-feedback="false">
                <NSelect v-model:value="pdfPageSize" :options="pdfPageSizeOptions" style="width: 150px" />
              </NFormItem>

              <NSpace align="center">
                <NSwitch v-model:value="compressFile" />
                <span>压缩文件</span>
              </NSpace>
            </NSpace>
          </NCollapseItem>
        </NCollapse>

        <!-- 数据统计 -->
        <NCard size="small" :bordered="false">
          <NStatistic label="数据统计">
            <NSpace vertical>
              <NText>行数: {{ dataStats.rowCount }}</NText>
              <NText>列数: {{ dataStats.colCount }}</NText>
              <NText>选中列数: {{ selectedColumns.length }}</NText>
            </NSpace>
          </NStatistic>
        </NCard>
      </NSpace>

      <template #footer>
        <NSpace justify="space-between">
          <NButton @click="handlePreview">
            <template #icon>
              <NIcon aria-hidden="true"><Eye /></NIcon>
            </template>
            预览
          </NButton>
          <NSpace>
            <NButton @click="handleDownloadTemplate">下载模板</NButton>
            <NButton @click="handleCancel">取消</NButton>
            <NButton type="primary" :loading="exporting" @click="handleExport">
              <template #icon>
                <NIcon aria-hidden="true"><Download /></NIcon>
              </template>
              导出
            </NButton>
          </NSpace>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>

  <!-- 导出预览弹窗 -->
  <ExportPreview
    v-model:visible="showPreview"
    :data="previewData"
    :format="exportFormat"
    :file-name="fileName"
    @confirm="handleExportConfirm"
  />
</template>

<style scoped>
.range-inputs {
  margin-top: 12px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
}
</style>
