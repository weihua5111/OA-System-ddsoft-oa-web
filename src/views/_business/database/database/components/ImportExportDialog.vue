<script setup lang="ts">
/**
 * 导入/导出弹框
 *
 * 20261013-chenweihua（FE4.5 / FE5.3）：
 * - **导出**：只保留 Excel 与 CSV 两种格式，因为后端 ExportController 只实现了这两个端点。
 *   原实现里的 SQL / JSON 格式调的是 `/database/export/sql`、`/database/export/json`，
 *   后端**从未实现**，点下去必然 404。
 * - **导入**：后端同样没有导入端点，改由 {@link DataImportDialog} 复用
 *   `POST /database/sql/execute` 逐行执行 INSERT 实现。
 */
import { computed, h, ref, watch } from 'vue';
import { NButton, NCheckbox, NIcon, NRadio, NRadioGroup, NSelect, NSpace, NTabPane, NTabs, useMessage } from 'naive-ui';
import { assertSafeSqlIdentifier, fetchExportCsv, fetchExportExcel } from '@/service/api/database';
import DataImportDialog from './DataImportDialog.vue';

interface Props {
  visible: boolean;
  connectionId: string | null;
  databaseName?: string;
  tables?: string[];
}

const props = withDefaults(defineProps<Props>(), { databaseName: '', tables: () => [] });
const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void;
  (e: 'imported', count: number): void;
}>();

const message = useMessage();
const activeTab = ref<'export' | 'import'>('export');
const working = ref(false);

/**
 * 真正的导入界面开在独立弹框里
 *
 * <p>原来的做法是让「开始导入」按钮把当前弹框关掉，用户就找不到回来的入口了 ——
 * 这里显式维护这个开关，点「开始导入」时关闭外壳、打开导入弹框。</p>
 */
const importDialogVisible = ref(false);

/** 导出表单 */
const exportForm = ref({
  tableName: '',
  format: 'excel' as 'excel' | 'csv',
  maxRows: 10000,
  fileName: ''
});

/** 导入目标表 */
const importTable = ref('');

/** 表格选项 */
const tableOptions = computed(() => (props.tables || []).map(t => ({ label: t, value: t })));

/**
 * 🔴 导出 SQL
 *
 * <p>表名会拼进 SQL，所以先过标识符白名单；再自己加 LIMIT，
 * 因为后端 {@code ExportController} 的行数上限是硬编码的 10000
 * （前端 UI 上也如实写着这个数，不能让用户以为导出的是全量）。</p>
 */
function buildExportSql(): string {
  const rows = Number(exportForm.value.maxRows) || 10000;
  // 20261112-chenweihua：注释声称过了标识符白名单但实际没过（审计 M7）——
  // 表名含双引号即可闭合改写语句，这里真正接入校验
  return `SELECT * FROM "${assertSafeSqlIdentifier(exportForm.value.tableName)}" LIMIT ${rows}`;
}

/** 触发浏览器下载 */
function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function handleExport() {
  if (!props.connectionId) {
    message.warning('请先选择数据库连接');
    return;
  }
  if (!exportForm.value.tableName) {
    message.warning('请选择要导出的表');
    return;
  }

  working.value = true;
  try {
    const fileName = exportForm.value.fileName || `${exportForm.value.tableName}_${Date.now()}`;
    const ext = exportForm.value.format;
    const payload = {
      connectionId: props.connectionId,
      sql: buildExportSql(),
      fileName: `${fileName}.${ext}`
    };
    // 🔴 同ResultExportBar：blob 也走 flat 包装，真实 Blob 在 .data 里
    const { data: blob } =
      exportForm.value.format === 'excel' ? await fetchExportExcel(payload) : await fetchExportCsv(payload);
    if (!blob) {
      message.error('导出失败：后端未返回文件');
      return;
    }
    triggerDownload(blob, `${fileName}.${ext}`);
    message.success(`已导出（最多 ${exportForm.value.maxRows} 行）`);
  } catch {
    message.error('导出失败');
  } finally {
    working.value = false;
  }
}

watch(
  () => props.visible,
  v => {
    if (v && props.tables?.length) {
      exportForm.value.tableName = props.tables[0];
      importTable.value = props.tables[0];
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
      <!-- 导出：只保留后端真实实现的两种格式 -->
      <NTabPane name="export" tab="导出">
        <NSpace vertical size="medium">
          <NSpace align="center">
            <span>表名：</span>
            <NSelect
              v-model:value="exportForm.tableName"
              :options="tableOptions"
              placeholder="请选择要导出的表"
              filterable
              style="width: 240px"
            />
          </NSpace>
          <NSpace align="center">
            <span>格式：</span>
            <NRadioGroup v-model:value="exportForm.format" name="export-format">
              <NRadio value="excel">Excel (.xlsx)</NRadio>
              <NRadio value="csv">CSV (.csv)</NRadio>
            </NRadioGroup>
          </NSpace>
          <NSpace align="center">
            <span>行数上限：</span>
            <NInputNumber v-model:value="exportForm.maxRows" :min="1" :max="10000" style="width: 140px" />
            <span class="hint">后端硬上限 10000 行</span>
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

      <!-- 导入：走 DataImportDialog（复用 /sql/execute） -->
      <NTabPane name="import" tab="导入">
        <NSpace vertical size="medium">
          <NSpace align="center">
            <span>目标表：</span>
            <NSelect
              v-model:value="importTable"
              :options="tableOptions"
              placeholder="选择目标表"
              filterable
              style="width: 240px"
            />
          </NSpace>
          <NButton type="primary" :disabled="!importTable || !connectionId" @click="importDialogVisible = true">
            <template #icon>
              <NIcon aria-hidden="true"><i class="i-material-symbols-upload" /></NIcon>
            </template>
            开始导入
          </NButton>
          <div class="hint">
            后端暂未提供导入接口，导入将复用
            <code>POST /database/sql/execute</code>
            逐行执行 INSERT，导入前会先展示将要执行的语句。
          </div>
        </NSpace>
      </NTabPane>
    </NTabs>

    <!-- 真正的导入界面挂在独立的弹框里 -->
    <DataImportDialog
      v-model:visible="importDialogVisible"
      :connection-id="connectionId"
      :table-name="importTable"
      @imported="(n: number) => emit('imported', n)"
    />
  </NModal>
</template>

<style scoped>
.hint {
  font-size: 12px;
  color: var(--text-3);
}
</style>
