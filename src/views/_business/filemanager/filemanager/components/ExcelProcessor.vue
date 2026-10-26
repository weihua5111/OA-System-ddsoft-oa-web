<script setup lang="ts">
import { computed, h, onMounted, ref } from 'vue';
import { useMessage } from 'naive-ui';
import * as excelApi from '@/service/api/filemanager';
import { $t } from '@/locales';

const emit = defineEmits(['data-loaded', 'export-ready']);
const message = useMessage();
const fileInput = ref<HTMLInputElement>();
const fileInfo = ref<any>(null);
const sheetNames = ref<string[]>([]);
const currentSheet = ref('');
const headers = ref<string[]>([]);
const tableData = ref<any[]>([]);
const selectedColumns = ref<number[]>([]);
const startRow = ref(0);
const endRow = ref(0);

const selectorDialogVisible = ref(false);
const selectorList = ref<any[]>([]);

const hasData = computed(() => tableData.value.length > 0);

const sheetOptions = computed(() => {
  return sheetNames.value.map(name => ({
    label: name,
    value: name
  }));
});

const tableColumns = computed(() => {
  return headers.value.map((header, index) => ({
    title: header,
    key: `col${index}`,
    width: 120,
    ellipsis: { tooltip: true }
  }));
});

const selectorColumns = computed(() => [
  { title: $t('filemanager.excel.selectorName'), key: 'selectorName' },
  { title: $t('filemanager.excel.filePath'), key: 'filePath', ellipsis: { tooltip: true } },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 150,
    render(row: any) {
      return h('div', { style: { display: 'flex', gap: '8px' } }, [
        h(
          'button',
          {
            class: 'n-button n-button--small-type n-button--primary-type',
            onClick: () => loadSelector(row)
          },
          $t('filemanager.excel.load')
        ),
        h(
          'button',
          {
            class: 'n-button n-button--small-type n-button--error-type',
            onClick: () => deleteSelector(row)
          },
          $t('common.delete')
        )
      ]);
    }
  }
]);

const handleFileSelect = () => {
  fileInput.value?.click();
};

const handleFileChange = async (event: Event) => {
  const target = event.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  const formData = new FormData();
  formData.append('file', file);

  try {
    const res = await excelApi.fileUpload(formData as any);
    if (res.code === 200) {
      const filePath = res.data.url || res.data.path;
      fileInfo.value = {
        fileName: file.name,
        filePath,
        sheetCount: 0
      };

      // 获取工作表列表
      const sheetsRes = await excelApi.excelGetSheets({ filePath });
      if (sheetsRes.code === 200) {
        sheetNames.value = sheetsRes.data || [];
        fileInfo.value.sheetCount = sheetNames.value.length;
        if (sheetNames.value.length > 0) {
          currentSheet.value = sheetNames.value[0];
          await loadSheetData();
        }
      }
      message.success($t('filemanager.excel.uploadSuccess'));
    } else {
      message.error(res.msg || $t('filemanager.upload.error.unknown'));
    }
  } catch (error: any) {
    message.error($t('filemanager.excel.uploadFailed', { reason: error.message }));
  }

  target.value = '';
};

const handleSheetChange = async () => {
  await loadSheetData();
};

const loadSheetData = async () => {
  if (!fileInfo.value?.filePath || !currentSheet.value) return;

  try {
    const res = await excelApi.excelReadSubtable({
      filePath: fileInfo.value.filePath,
      sheetName: currentSheet.value
    });
    if (res.code === 200) {
      const data = res.data;
      headers.value = data.headers || [];
      tableData.value = (data.rows || []).map((row: any[], index: number) => {
        const obj: any = { _index: index };
        row.forEach((cell, i) => {
          obj[`col${i}`] = cell;
        });
        return obj;
      });
      endRow.value = tableData.value.length;
      selectedColumns.value = headers.value.map((_, i) => i);
      emit('data-loaded', { headers: headers.value, data: tableData.value });
    } else {
      message.error(res.msg || $t('filemanager.excel.readFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.excel.readFailedWithReason', { reason: error.message }));
  }
};

const handleExport = async () => {
  if (!hasData.value) {
    message.warning($t('filemanager.excel.noExportableData'));
    return;
  }

  try {
    const exportData = tableData.value.map(row => {
      return selectedColumns.value.map(colIndex => row[`col${colIndex}`]);
    });
    const exportHeaders = selectedColumns.value.map(i => headers.value[i]);

    const res = await excelApi.excelExport({
      data: exportData,
      headers: exportHeaders,
      fileName: `export_${new Date().getTime()}`
    });
    if (res.code === 200) {
      const fileName = res.data.fileName;
      // 下载文件
      const link = document.createElement('a');
      link.href = `/api/fe/file/excel/download/${encodeURIComponent(fileName)}`;
      link.download = fileName;
      link.click();
      message.success($t('filemanager.excel.exportSuccess'));
      emit('export-ready', { path: res.data.path, fileName });
    } else {
      message.error(res.msg || $t('filemanager.excel.exportFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.excel.exportFailedWithReason', { reason: error.message }));
  }
};

const handleSaveSelector = async () => {
  if (!fileInfo.value?.filePath || selectedColumns.value.length === 0) {
    message.warning($t('filemanager.excel.selectDataAndColumns'));
    return;
  }

  const selectorName = await promptSelectorName();
  if (!selectorName) return;

  try {
    const res = await excelApi.excelSaveSelector({
      selectorName,
      filePath: fileInfo.value.filePath,
      sheetIndex: sheetNames.value.indexOf(currentSheet.value),
      selectedColumns: selectedColumns.value.map(i => headers.value[i])
    });
    if (res.code === 200) {
      message.success($t('filemanager.excel.saveSuccess'));
    } else {
      message.error(res.msg || $t('filemanager.excel.saveFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.excel.saveFailedWithReason', { reason: error.message }));
  }
};

const promptSelectorName = (): Promise<string | null> => {
  return new Promise(resolve => {
    const input = window.prompt($t('filemanager.excel.promptSelectorName'));
    resolve(input || null);
  });
};

const loadSelectorList = async () => {
  try {
    const res = await excelApi.excelGetSelectorList();
    if (res.code === 200) {
      selectorList.value = res.data || [];
      selectorDialogVisible.value = true;
    } else {
      message.error(res.msg || $t('filemanager.excel.getListFailed'));
    }
  } catch (error: any) {
    message.error($t('filemanager.excel.getListFailedWithReason', { reason: error.message }));
  }
};

const loadSelector = async (selector: any) => {
  fileInfo.value = {
    filePath: selector.filePath,
    fileName: selector.filePath.split('/').pop()
  };
  currentSheet.value = sheetNames.value[selector.sheetIndex] || sheetNames.value[0];
  selectedColumns.value = selector.selectedColumns
    .map((col: string) => headers.value.indexOf(col))
    .filter((i: number) => i >= 0);
  await loadSheetData();
  selectorDialogVisible.value = false;
  message.success($t('filemanager.excel.loadSuccess'));
};

const deleteSelector = async (selector: any) => {
  message.info($t('filemanager.excel.deleteNotImplemented'));
};

onMounted(() => {});
</script>

<template>
  <div class="excel-processor">
    <!-- 工具栏 -->
    <div class="toolbar">
      <NButton type="primary" @click="handleFileSelect">{{ $t('filemanager.excel.selectExcelFile') }}</NButton>
      <NButton :disabled="!hasData" @click="handleExport">{{ $t('filemanager.excel.exportData') }}</NButton>
      <NButton :disabled="!hasData" @click="handleSaveSelector">{{ $t('filemanager.excel.saveSelector') }}</NButton>
      <NButton @click="loadSelectorList">{{ $t('filemanager.excel.loadSelector') }}</NButton>
    </div>

    <!-- 文件信息 -->
    <div v-if="fileInfo" class="file-info">
      <NDescriptions :column="3" bordered>
        <NDescriptionsItem :label="$t('filemanager.excel.fileName')">{{ fileInfo.fileName }}</NDescriptionsItem>
        <NDescriptionsItem :label="$t('filemanager.excel.sheetCount')">{{ fileInfo.sheetCount }}</NDescriptionsItem>
        <NDescriptionsItem :label="$t('filemanager.excel.currentSheet')">{{ currentSheet }}</NDescriptionsItem>
      </NDescriptions>
    </div>

    <!-- 工作表选择 -->
    <div v-if="sheetNames.length > 0" class="sheet-selector">
      <span>{{ $t('filemanager.excel.sheet') }}</span>
      <NSelect
        v-model:value="currentSheet"
        :options="sheetOptions"
        style="width: 200px"
        @update:value="handleSheetChange"
      />
      <span class="data-range">{{ $t('filemanager.excel.dataRange', { start: startRow + 1, end: endRow }) }}</span>
    </div>

    <!-- 数据预览 -->
    <div class="data-preview">
      <NDataTable
        v-if="tableData.length > 0"
        :columns="tableColumns"
        :data="tableData"
        :bordered="true"
        :max-height="400"
        style="width: 100%"
      />
      <div v-else class="empty-data">
        <NEmpty :description="$t('filemanager.excel.selectExcelFileHint')" />
      </div>
    </div>

    <!-- 已选列 -->
    <div class="column-selector">
      <span>{{ $t('filemanager.excel.selectedColumns') }}</span>
      <NCheckboxGroup v-model:value="selectedColumns">
        <NCheckbox v-for="(header, index) in headers" :key="index" :value="index">
          {{ header }}
        </NCheckbox>
      </NCheckboxGroup>
    </div>

    <!-- 数据选择器列表 -->
    <NModal
      v-model:show="selectorDialogVisible"
      preset="dialog"
      :title="$t('filemanager.excel.dataSelector')"
      style="width: 600px"
    >
      <NDataTable :columns="selectorColumns" :data="selectorList" :bordered="true" />
    </NModal>

    <!-- 隐藏的文件输入 -->
    <input ref="fileInput" type="file" accept=".xls,.xlsx" style="display: none" @change="handleFileChange" />
  </div>
</template>

<style scoped>
.excel-processor {
  padding: 20px;
}

.toolbar {
  margin-bottom: 20px;
}

.toolbar .n-button {
  margin-right: 10px;
}

.file-info {
  margin-bottom: 20px;
}

.sheet-selector {
  margin-bottom: 20px;
  display: flex;
  align-items: center;
  gap: 15px;
}

.data-range {
  color: var(--fm-text-3);
  font-size: 14px;
}

.data-preview {
  margin-bottom: 20px;
}

.empty-data {
  height: 300px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--fm-line-soft);
  border-radius: 4px;
}

.column-selector {
  margin-bottom: 20px;
  padding: 15px;
  background: var(--surface-bg-color);
  border-radius: 4px;
}

.column-selector .n-checkbox {
  margin-right: 15px;
}
</style>
