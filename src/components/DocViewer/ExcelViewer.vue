/** * ExcelViewer - Excel文档预览组件 */
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { NButton, NEmpty, NScrollbar, NSelect, NSpin, NTooltip, useMessage } from 'naive-ui';
import type { Workbook } from 'exceljs';
import { readExcelWorkbook, worksheetToRows } from '@/utils/excel';

const props = withDefaults(defineProps<Props>(), {
  url: '',
  fileName: 'document.xlsx',
  showDownload: true
});

const emit = defineEmits<{
  (e: 'load', sheetNames: string[]): void;
  (e: 'error', error: Error): void;
}>();

defineOptions({ name: 'ExcelViewer' });

interface Props {
  url?: string;
  data?: ArrayBuffer;
  fileName?: string;
  showDownload?: boolean;
}

const message = useMessage();

const loading = ref(false);
const sheetNames = ref<string[]>([]);
const currentSheet = ref('');
const tableData = ref<string[][]>([]);
const tableHeaders = ref<string[]>([]);
const errorMessage = ref('');

// 当前工作簿缓存：切换 sheet 时直接复用，不必重新下载并解析整个文件
// （旧实现每次切换都重新 fetch + 重新解析，大文件下每次切换都要等一次全量解析）
let currentWorkbook: Workbook | null = null;

async function loadExcel() {
  if (!props.url && !props.data) return;

  loading.value = true;
  errorMessage.value = '';

  try {
    let arrayBuffer: ArrayBuffer;

    if (props.data) {
      arrayBuffer = props.data;
    } else {
      const response = await fetch(props.url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      arrayBuffer = await response.arrayBuffer();
    }

    // 旧版 .xls（BIFF）exceljs 不支持：明确指引转换，
    // 不要让用户只看到一个「加载失败」
    if (/\.xls$/i.test(props.fileName || '')) {
      throw new Error('暂不支持旧版 .xls 格式，请转换为 .xlsx 后重试');
    }

    currentWorkbook = await readExcelWorkbook(arrayBuffer);

    sheetNames.value = currentWorkbook.worksheets.map(w => w.name);
    if (sheetNames.value.length > 0) {
      currentSheet.value = sheetNames.value[0];
    }

    emit('load', sheetNames.value);
    parseSheet();
  } catch (error) {
    console.error('Excel 文件加载失败:', error);
    errorMessage.value = error instanceof Error ? error.message : 'Excel 文件加载失败';
    message.error('Excel 文件加载失败，请确保文件格式正确');
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

function parseSheet() {
  if (!currentWorkbook || !currentSheet.value) return;

  try {
    const worksheet = currentWorkbook.worksheets.find(w => w.name === currentSheet.value);
    if (!worksheet) {
      tableHeaders.value = [];
      tableData.value = [];
      return;
    }

    // 首行作表头、其余作数据；worksheetToRows 已把短行补齐到整表列宽
    const rows = worksheetToRows(worksheet);
    if (rows.length > 0) {
      tableHeaders.value = rows[0];
      tableData.value = rows.slice(1);
    } else {
      tableHeaders.value = [];
      tableData.value = [];
    }
  } catch (error) {
    console.error('解析工作表失败', error);
    tableHeaders.value = [];
    tableData.value = [];
  }
}

function changeSheet(sheetName: string) {
  currentSheet.value = sheetName;
  // 工作簿已在内存，切 sheet 只是重新切行，无需再走网络
  parseSheet();
}

function downloadExcel() {
  if (!props.url) return;
  const link = document.createElement('a');
  link.href = props.url;
  link.download = props.fileName || 'document.xlsx';
  link.click();
}

defineExpose({ loadExcel, changeSheet, downloadExcel });

watch(() => props.url, loadExcel);
watch(() => props.data, loadExcel);
watch(currentSheet, changeSheet);

onMounted(() => {
  if (props.url || props.data) loadExcel();
});
</script>

<template>
  <div class="excel-viewer">
    <div class="viewer-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">Excel 文档预览</span>
        <NSelect
          v-if="sheetNames.length > 1"
          v-model:value="currentSheet"
          :options="sheetNames.map(name => ({ label: name, value: name }))"
          size="small"
          style="width: 150px; margin-left: 12px"
        />
      </div>
      <div class="toolbar-right">
        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.download')" @click="downloadExcel">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载文档
        </NTooltip>
      </div>
    </div>

    <div class="viewer-container">
      <NSpin :show="loading" description="正在加载 Excel 文档...">
        <NScrollbar v-if="tableHeaders.length > 0 && !loading" class="excel-scroll">
          <div class="table-wrapper">
            <table class="excel-table">
              <thead>
                <tr>
                  <th class="row-number">#</th>
                  <th v-for="(header, index) in tableHeaders" :key="index">
                    {{ header || `列${index + 1}` }}
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(row, rowIndex) in tableData" :key="rowIndex">
                  <td class="row-number">{{ rowIndex + 1 }}</td>
                  <td v-for="(cell, cellIndex) in row" :key="cellIndex">
                    {{ cell }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </NScrollbar>

        <NEmpty
          v-if="!loading && tableHeaders.length === 0 && !errorMessage"
          description="暂无 Excel 文档"
          style="margin-top: 100px"
        />

        <NEmpty
          v-if="!loading && errorMessage"
          :description="errorMessage || 'Excel 文档加载失败'"
          style="margin-top: 100px"
        >
          <template #extra>
            <NButton size="small" @click="loadExcel">重新加载</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.excel-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow: hidden;
}

.viewer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.viewer-container {
  flex: 1;
  overflow: hidden;
  background: #f5f5f5;
  padding: 20px;
}

.excel-scroll {
  height: 100%;
  background: white;
  border-radius: 4px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.table-wrapper {
  padding: 16px;
  overflow: auto;
}

.excel-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
  font-family:
    'Microsoft YaHei',
    'PingFang SC',
    -apple-system,
    sans-serif;
}

.excel-table th,
.excel-table td {
  border: 1px solid #e5e5e5;
  padding: 8px 12px;
  text-align: left;
  white-space: nowrap;
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.excel-table th {
  background: #f5f7fa;
  font-weight: 600;
  color: #333;
  position: sticky;
  top: 0;
  z-index: 1;
}

.excel-table tbody tr:hover {
  background: #f5f7fa;
}

.excel-table tbody tr:nth-child(even) {
  background: #fafafa;
}

.excel-table tbody tr:nth-child(even):hover {
  background: #f0f0f0;
}

.row-number {
  width: 50px;
  text-align: center !important;
  color: #999;
  background: #f9f9f9 !important;
  font-size: 12px;
}
</style>
