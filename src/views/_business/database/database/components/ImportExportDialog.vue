<script setup lang="ts">
/**
 * 导入/导出弹框（Navicat 风格）
 * - 多种格式：Excel / CSV / SQL / JSON
 * - 支持导入 Excel / SQL 到表
 */
import { h, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCheckbox,
  NDataTable,
  NInput,
  NInputNumber,
  NModal,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NUpload,
  useMessage
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import {
  fetchExportJson,
  fetchExportSqlFile,
  fetchExportTableExcel,
  fetchImportExcel,
  fetchImportSqlFile
} from '@/service/api/database';

interface Props {
  visible: boolean;
  connectionId: string | null;
  databaseName?: string;
  tables?: string[];
}
const props = withDefaults(defineProps<Props>(), { databaseName: '', tables: () => [] });
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const message = useMessage();
const activeTab = ref('export');
const working = ref(false);

/** 导出表单 */
const exportForm = reactive({
  tableName: '',
  format: 'excel' as 'excel' | 'csv' | 'sql' | 'json',
  includeData: true,
  fileName: ''
});

/** 导入表单 */
const importForm = reactive({
  tableName: '',
  file: null as File | null,
  hasHeader: true
});

const formatOptions = [
  { label: 'Excel (.xlsx)', value: 'excel' },
  { label: 'CSV (.csv)', value: 'csv' },
  { label: 'SQL (.sql)', value: 'sql' },
  { label: 'JSON (.json)', value: 'json' }
];

/** 触发浏览器下载 */
function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

async function handleExport() {
  if (!props.connectionId || !exportForm.tableName) {
    message.warning('请选择要导出的表');
    return;
  }
  working.value = true;
  try {
    const fileName = exportForm.fileName || `${exportForm.tableName}_${Date.now()}`;
    if (exportForm.format === 'excel') {
      const blob = await fetchExportTableExcel({
        connectionId: props.connectionId,
        tableName: exportForm.tableName,
        database: props.databaseName,
        fileName: `${fileName}.xlsx`
      });
      triggerDownload(blob, `${fileName}.xlsx`);
    } else if (exportForm.format === 'csv') {
      // 复用 Excel 导出，按 .csv 命名
      const blob = await fetchExportTableExcel({
        connectionId: props.connectionId,
        tableName: exportForm.tableName,
        database: props.databaseName,
        fileName: `${fileName}.csv`
      });
      triggerDownload(blob, `${fileName}.csv`);
    } else if (exportForm.format === 'sql') {
      const blob = await fetchExportSqlFile({
        connectionId: props.connectionId,
        tableNames: [exportForm.tableName],
        includeData: exportForm.includeData,
        fileName: `${fileName}.sql`
      });
      triggerDownload(blob, `${fileName}.sql`);
    } else if (exportForm.format === 'json') {
      const blob = await fetchExportJson({
        connectionId: props.connectionId,
        tableName: exportForm.tableName,
        database: props.databaseName,
        fileName: `${fileName}.json`
      });
      triggerDownload(blob, `${fileName}.json`);
    }
    message.success('导出成功');
  } catch {
    message.error('导出失败');
  } finally {
    working.value = false;
  }
}

async function handleImport() {
  if (!props.connectionId || !importForm.tableName) {
    message.warning('请选择目标表');
    return;
  }
  if (!importForm.file) {
    message.warning('请选择要导入的文件');
    return;
  }
  working.value = true;
  try {
    const formData = new FormData();
    formData.append('file', importForm.file);
    formData.append('connectionId', props.connectionId);
    formData.append('tableName', importForm.tableName);
    formData.append('hasHeader', String(importForm.hasHeader));
    formData.append('database', props.databaseName || '');

    const isSql = importForm.file.name.toLowerCase().endsWith('.sql');
    const result = isSql ? await fetchImportSqlFile(formData) : await fetchImportExcel(formData);
    message.success(`导入完成：成功 ${result.success}，失败 ${result.failed}`);
  } catch {
    message.error('导入失败');
  } finally {
    working.value = false;
  }
}

function onFileChange({ fileList }: { fileList: UploadFileInfo[] }) {
  if (fileList.length > 0) {
    const f = fileList[0].file;
    if (f) importForm.file = f;
  } else {
    importForm.file = null;
  }
}

watch(
  () => props.visible,
  v => {
    if (v && props.tables?.length) {
      exportForm.tableName = props.tables[0];
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="数据导入 / 导出"
    style="width: 700px; max-width: 95vw"
    @update:show="(v: boolean) => emit('update:visible', v)"
  >
    <NTabs v-model:value="activeTab" type="line">
      <!-- 导出 -->
      <NTabPane name="export" tab="导出">
        <NSpace vertical size="medium">
          <NSpace align="center">
            <span>表名：</span>
            <NSelect
              v-model:value="exportForm.tableName"
              :options="(tables || []).map(t => ({ label: t, value: t }))"
              placeholder="请选择要导出的表"
              filterable
              style="width: 240px"
            />
          </NSpace>
          <NSpace align="center">
            <span>格式：</span>
            <NRadioGroup v-model:value="exportForm.format">
              <NRadio v-for="o in formatOptions" :key="o.value" :value="o.value">{{ o.label }}</NRadio>
            </NRadioGroup>
          </NSpace>
          <NSpace v-if="exportForm.format === 'sql'" align="center">
            <NCheckbox v-model:checked="exportForm.includeData">包含数据（INSERT）</NCheckbox>
          </NSpace>
          <NSpace align="center">
            <span>文件名：</span>
            <NInput v-model:value="exportForm.fileName" placeholder="默认使用表名+时间戳" style="width: 240px" />
          </NSpace>
          <NButton type="primary" :loading="working" :disabled="!exportForm.tableName" @click="handleExport">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-download" /></NIcon>
            </template>
            立即导出
          </NButton>
        </NSpace>
      </NTabPane>

      <!-- 导入 -->
      <NTabPane name="import" tab="导入">
        <NSpace vertical size="medium">
          <NSpace align="center">
            <span>目标表：</span>
            <NSelect
              v-model:value="importForm.tableName"
              :options="(tables || []).map(t => ({ label: t, value: t }))"
              placeholder="选择目标表"
              filterable
              style="width: 240px"
            />
          </NSpace>
          <NSpace align="center">
            <span>文件：</span>
            <NUpload :default-upload="false" :max="1" accept=".xlsx,.xls,.csv,.sql" @change="onFileChange">
              <NButton>
                <template #icon>
                  <NIcon aria-hidden="true"><i class="i-material-symbols-upload-file" /></NIcon>
                </template>
                选择文件
              </NButton>
            </NUpload>
            <span v-if="importForm.file" class="file-name">{{ importForm.file.name }}</span>
          </NSpace>
          <NSpace>
            <NCheckbox v-model:checked="importForm.hasHeader">首行为表头</NCheckbox>
          </NSpace>
          <NButton
            type="primary"
            :loading="working"
            :disabled="!importForm.file || !importForm.tableName"
            @click="handleImport"
          >
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-upload" /></NIcon>
            </template>
            立即导入
          </NButton>
        </NSpace>
      </NTabPane>
    </NTabs>
  </NModal>
</template>

<style scoped>
.file-name {
  color: #666;
  font-size: 12px;
}
</style>
