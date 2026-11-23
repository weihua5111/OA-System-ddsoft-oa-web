<script setup lang="ts">
/**
 * 导出面板组件
 * 提供多种导出格式和选项配置
 * 支持 Excel、PDF、CSV 导出
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDatePicker,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  useMessage
} from 'naive-ui';
import { saveAs } from 'file-saver';
import { BarChartOutline, DocumentOutline, DownloadOutline, FileTrayOutline } from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { rowsToCsvText, rowsToXlsxBlob } from '@/utils/excel';
import type { ExportColumn, ExportDataType, ExportFormat, FilterOptions, StatisticsQuery } from '@/types/api/bi';
// 20260822-性能优化：移除顶层静态引入的重型库（原 xlsx 约 1MB、jspdf 约 350KB），
// 改为在用户点击“导出”时才动态加载（见 exportToExcel / exportToPDF / exportToCSV 内部）。
// BI 报表弹窗打开频率不高，但本组件所在 chunk 此前会无条件携带这两个大库。

interface Props {
  visible: boolean;
  filterOptions: FilterOptions;
  overviewData?: Record<string, unknown>;
  projectData?: Record<string, unknown>;
  taskData?: Record<string, unknown>;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  filterOptions: () => ({
    dateRange: undefined,
    datePreset: undefined,
    projectIds: [],
    userIds: [],
    departmentIds: []
  }),
  overviewData: () => ({}),
  projectData: () => ({}),
  taskData: () => ({})
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'export', options: ExportOptions): void;
}>();

const message = useMessage();

// 导出状态
const exporting = ref(false);
const currentFormat = ref<ExportFormat>('excel');

// 导出配置
const exportFormat = ref<ExportFormat>('excel');
const exportDataType = ref<ExportDataType>('all');
const includeCharts = ref(true);
const customFileName = ref('');

// 可选列配置
const availableColumns = ref<ExportColumn[]>([
  { key: 'totalProjects', label: '项目总数', width: 120, checked: true },
  { key: 'activeProjects', label: '进行中项目', width: 120, checked: true },
  { key: 'completedProjects', label: '已完成项目', width: 120, checked: true },
  { key: 'overdueProjects', label: '延期项目', width: 120, checked: true },
  { key: 'totalTasks', label: '任务总数', width: 120, checked: true },
  { key: 'completedTasks', label: '已完成任务', width: 120, checked: true },
  { key: 'pendingTasks', label: '待处理任务', width: 120, checked: true },
  { key: 'overdueTasks', label: '超时任务', width: 120, checked: true },
  { key: 'completionRate', label: '完成率', width: 100, checked: true },
  { key: 'teamEfficiency', label: '团队效率', width: 100, checked: true },
  { key: 'onTimeRate', label: '准时完成率', width: 100, checked: true },
  { key: 'avgTaskDuration', label: '平均任务时长', width: 120, checked: false }
]);

// 格式选项
const formatOptions = [
  { label: 'Excel', value: 'excel', icon: DocumentOutline },
  { label: 'PDF', value: 'pdf', icon: BarChartOutline },
  { label: 'CSV', value: 'csv', icon: FileTrayOutline }
];

// 数据类型选项
const dataTypeOptions = [
  { label: '全部数据', value: 'all' },
  { label: '概览数据', value: 'overview' },
  { label: '项目数据', value: 'project' },
  { label: '任务数据', value: 'task' },
  { label: '团队数据', value: 'team' }
];

// 选中的列
const selectedColumns = computed(() => availableColumns.value.filter(col => col.checked).map(col => col.key));

// 生成文件名
const generatedFileName = computed(() => {
  if (customFileName.value) return customFileName.value;
  const prefix =
    exportDataType.value === 'all'
      ? 'BI报表'
      : exportDataType.value === 'overview'
        ? '数据概览'
        : exportDataType.value === 'project'
          ? '项目统计'
          : exportDataType.value === 'task'
            ? '任务统计'
            : '团队统计';
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `${prefix}_${date}`;
});

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}

// 导出为 Excel
async function exportToExcel() {
  exporting.value = true;
  try {
    const rows = buildExportRows(prepareExportData());

    const blob = await rowsToXlsxBlob(rows, {
      sheetName: 'BI报表',
      // 列宽单位与旧 xlsx 的 wch 一致（字符数），保留原有换算公式
      colWidths: availableColumns.value
        .filter(col => selectedColumns.value.includes(col.key))
        .map(col => (col.width || 100) / 7)
    });

    saveAs(blob, `${generatedFileName.value}.xlsx`);
    message.success('Excel 导出成功');
    handleClose();
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败，请重试');
  } finally {
    exporting.value = false;
  }
}

// 导出为 PDF
async function exportToPDF() {
  exporting.value = true;
  try {
    // 20260822-性能优化：点击导出时才加载 jspdf（约 350KB）
    const { jsPDF } = await import('jspdf');

    const doc = new jsPDF();
    const data = prepareExportData();

    // 标题
    doc.setFontSize(20);
    doc.setTextColor(33, 33, 33);
    doc.text(generatedFileName.value, 105, 20, { align: 'center' });

    // 副标题
    doc.setFontSize(10);
    doc.setTextColor(102, 102, 102);
    doc.text(`生成时间: ${new Date().toLocaleString(getLocale())}`, 105, 28, { align: 'center' });

    // 数据表格
    doc.setFontSize(10);
    doc.setTextColor(33, 33, 33);

    const headers = availableColumns.value.filter(col => selectedColumns.value.includes(col.key)).map(col => col.label);

    let yPos = 40;
    const colWidth = 180 / headers.length;

    // 表头
    doc.setFillColor(245, 247, 250);
    doc.rect(15, yPos - 5, 180, 8, 'F');
    headers.forEach((header, index) => {
      doc.text(header, 17 + index * colWidth, yPos);
    });

    // 数据行
    yPos += 12;
    data.slice(0, 30).forEach((row, rowIndex) => {
      if (rowIndex % 2 === 1) {
        doc.setFillColor(250, 250, 250);
        doc.rect(15, yPos - 4, 180, 6, 'F');
      }
      Object.values(row).forEach((value, colIndex) => {
        const text = String(value || '-');
        const truncated = text.length > 15 ? `${text.slice(0, 12)}...` : text;
        doc.text(truncated, 17 + colIndex * colWidth, yPos);
      });
      yPos += 6;
    });

    doc.save(`${generatedFileName.value}.pdf`);
    message.success('PDF 导出成功');
    handleClose();
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败，请重试');
  } finally {
    exporting.value = false;
  }
}

// 导出为 CSV
async function exportToCSV() {
  exporting.value = true;
  try {
    const rows = buildExportRows(prepareExportData());
    const csvOutput = rowsToCsvText(rows);

    const blob = new Blob([`\uFEFF${csvOutput}`], { type: 'text/csv;charset=utf-8' });
    saveAs(blob, `${generatedFileName.value}.csv`);

    message.success('CSV 导出成功');
    handleClose();
  } catch (error) {
    console.error('导出失败:', error);
    message.error('导出失败，请重试');
  } finally {
    exporting.value = false;
  }
}

/**
 * 导出数据 → 二维数组（首行表头）
 *
 * 旧链路是 json_to_sheet + write / sheet_to_csv，表头由对象键名生成；
 * 这里保持同一语义：键顺序即列顺序，键名即表头文案。
 * 无数据时退回勾选列标签，至少导出带表头的空表，而不是完全空白的文件。
 */
function buildExportRows(data: Record<string, unknown>[]): unknown[][] {
  const header =
    data.length > 0 ? Object.keys(data[0]) : availableColumns.value.filter(col => col.checked).map(col => col.label);
  return [header, ...data.map(row => Object.values(row))];
}

// 准备导出数据
function prepareExportData(): Record<string, unknown>[] {
  const checkedCols = availableColumns.value.filter(col => col.checked);

  if (exportDataType.value === 'overview' || exportDataType.value === 'all') {
    const overview = props.overviewData as Record<string, unknown>;
    return [Object.fromEntries(checkedCols.map(col => [col.label, overview[col.key] ?? '-']))];
  }

  return checkedCols.map(col => ({ label: col.label, value: '-' }));
}

// 执行导出
async function handleExport() {
  switch (exportFormat.value) {
    case 'excel':
      await exportToExcel();
      break;
    case 'pdf':
      await exportToPDF();
      break;
    case 'csv':
      await exportToCSV();
      break;
  }

  emit('export', {
    format: exportFormat.value,
    dataType: exportDataType.value,
    columns: selectedColumns.value,
    includeCharts: includeCharts.value,
    fileName: generatedFileName.value
  });
}

// 监听数据类型变化，自动选择相关列
watch(exportDataType, val => {
  availableColumns.value.forEach(col => {
    col.checked = true;
  });

  if (val === 'overview') {
    availableColumns.value.forEach(col => {
      if (
        ![
          'totalProjects',
          'activeProjects',
          'completedProjects',
          'overdueProjects',
          'totalTasks',
          'completedTasks',
          'pendingTasks',
          'overdueTasks',
          'completionRate',
          'teamEfficiency',
          'onTimeRate'
        ].includes(col.key)
      ) {
        col.checked = false;
      }
    });
  } else if (val === 'project') {
    availableColumns.value.forEach(col => {
      if (
        !['totalProjects', 'activeProjects', 'completedProjects', 'overdueProjects', 'completionRate'].includes(col.key)
      ) {
        col.checked = false;
      }
    });
  } else if (val === 'task') {
    availableColumns.value.forEach(col => {
      if (
        !['totalTasks', 'completedTasks', 'pendingTasks', 'overdueTasks', 'completionRate', 'avgTaskDuration'].includes(
          col.key
        )
      ) {
        col.checked = false;
      }
    });
  }
});
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="导出报表"
    style="width: 600px"
    :bordered="false"
    @update:show="val => emit('update:visible', val)"
  >
    <NSpin :show="exporting">
      <div class="export-form">
        <!-- 导出格式 -->
        <div class="form-item">
          <div class="form-label">导出格式</div>
          <NSelect v-model:value="exportFormat" :options="formatOptions" placeholder="选择导出格式" />
        </div>

        <!-- 数据类型 -->
        <div class="form-item">
          <div class="form-label">数据类型</div>
          <NSelect v-model:value="exportDataType" :options="dataTypeOptions" placeholder="选择数据类型" />
        </div>

        <!-- 选择列 -->
        <div class="form-item">
          <div class="form-label">选择导出列</div>
          <NCheckboxGroup v-model:value="selectedColumns" class="columns-group">
            <NSpace>
              <NCheckbox
                v-for="col in availableColumns"
                :key="col.key"
                :value="col.key"
                :label="col.label"
                style="margin-bottom: 8px"
              />
            </NSpace>
          </NCheckboxGroup>
        </div>

        <!-- 文件名 -->
        <div class="form-item">
          <div class="form-label">文件名</div>
          <NInput v-model:value="customFileName" :placeholder="generatedFileName">
            <template #suffix>
              <span class="file-ext">.{{ exportFormat }}</span>
            </template>
          </NInput>
        </div>

        <!-- 包含图表 -->
        <div class="form-item">
          <div class="form-label">图表选项</div>
          <NSwitch v-model:value="includeCharts">
            <template #checked>包含图表截图</template>
            <template #unchecked>仅数据</template>
          </NSwitch>
        </div>
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="exporting" @click="handleExport">
          <template #icon>
            <NIcon :component="DownloadOutline" aria-hidden="true" />
          </template>
          导出
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.export-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.form-item {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-label {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.columns-group {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  max-height: 180px;
  overflow-y: auto;
}

.file-ext {
  color: var(--text-3);
  font-size: 12px;
}

:deep(.n-checkbox) {
  margin-right: 0;
}
</style>
