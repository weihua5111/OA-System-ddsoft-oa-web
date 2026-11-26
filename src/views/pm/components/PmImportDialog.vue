<script setup lang="ts">
/**
 * PM 共享导入弹窗（20261127-chenweihua）
 * 三步：下载模板/选文件 → dry-run 校验报告（有错误红色禁确认，0 入库）→ 确认入库。
 * 宿主页面（任务/风险/工时）传 projectId + kind，入库成功 emits imported 供刷新列表。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { CloudUploadOutline, DownloadOutline, RefreshOutline } from '@vicons/ionicons5';
import { pmIoApi } from '@/service/api/pm';
import type { PmImportReport } from '@/types/api/pm';

type ImportKind = 'task' | 'risk' | 'worklog';

const props = defineProps<{ projectId: string; kind: ImportKind; show: boolean }>();
const emit = defineEmits<{ 'update:show': [value: boolean]; imported: [] }>();

const message = useMessage();

// 20261127-chenweihua：naive 弹框 teleport 到 body，scoped 类够不到，宽度走脚本常量绑定
const modalStyle = { width: '720px' };

const KIND_LABEL: Record<ImportKind, string> = { task: '任务', risk: '风险', worklog: '工时' };
const KIND_HINT: Record<ImportKind, string> = {
  task: '模板含父编号列，可还原任务层级；外部 ID 相同的行重复导入不会重复入库。',
  risk: '按模板列填写风险数据；外部 ID 幂等防重，重复导入不产生重复记录。',
  worklog: '工时按项目成员与日期校验；外部 ID 幂等防重，重复导入不重复计工时。'
};

const kindLabel = computed(() => KIND_LABEL[props.kind]);

// 20261127-chenweihua：模板端点带鉴权，a-href 不带 Authorization 会 401，改 blob 下载
const tplLoading = ref(false);
async function downloadTemplate(): Promise<void> {
  tplLoading.value = true;
  try {
    const blob = await pmIoApi.downloadTemplate(props.kind);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pm-${props.kind}-template.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  } finally {
    tplLoading.value = false;
  }
}

const step = ref(1);
const file = ref<File | null>(null);
const uploadKey = ref(0);
const checking = ref(false);
const importing = ref(false);
const report = ref<PmImportReport | null>(null);
const result = ref<{ total: number; imported: number; skipped: number } | null>(null);

const errorCount = computed(() => report.value?.errors.length ?? 0);
const validCount = computed(() => {
  if (!report.value) return 0;
  return report.value.validRows ?? Math.max(report.value.total - errorCount.value, 0);
});

function reset(): void {
  step.value = 1;
  file.value = null;
  report.value = null;
  result.value = null;
  uploadKey.value += 1;
}

watch(
  () => props.show,
  show => {
    if (show) reset();
  }
);

function onUploadChange(data: { file: UploadFileInfo }): void {
  file.value = data.file.file ?? null;
}

function clearFile(): void {
  file.value = null;
  uploadKey.value += 1;
}

async function goCheck(): Promise<void> {
  if (!file.value) {
    message.warning('请先选择要导入的文件');
    return;
  }
  checking.value = true;
  try {
    const data = await pmIoApi.dryRun(props.projectId, props.kind, file.value);
    if (!data) return;
    report.value = data;
    step.value = 2;
  } catch {
    // 文件格式/超条数等业务错误全局已提示，停留在选文件步
  } finally {
    checking.value = false;
  }
}

async function confirmImport(): Promise<void> {
  if (!file.value || !report.value || errorCount.value > 0) return;
  importing.value = true;
  try {
    const data = await pmIoApi.import(props.projectId, props.kind, file.value);
    if (!data) return;
    result.value = {
      total: Number(data.total ?? 0),
      imported: Number(data.imported ?? 0),
      skipped: Number(data.skipped ?? 0)
    };
    step.value = 3;
    message.success(`${kindLabel.value}导入完成`);
    emit('imported');
  } catch {
    // 业务错误全局已提示，保留校验报告现场
  } finally {
    importing.value = false;
  }
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :title="`导入${kindLabel}`"
    :style="modalStyle"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NSteps :current="step" size="small" class="steps">
      <NStep title="选择文件" />
      <NStep title="校验报告" />
      <NStep title="导入完成" />
    </NSteps>

    <!-- 第 1 步：下载模板 + 选文件 -->
    <section v-if="step === 1" class="sec">
      <NAlert type="info" :bordered="false" size="small">{{ KIND_HINT[props.kind] }}</NAlert>
      <div class="tpl-row">
        <NButton size="small" quaternary type="primary" :loading="tplLoading" @click="downloadTemplate">
          <template #icon>
            <NIcon :size="15"><DownloadOutline /></NIcon>
          </template>
          下载{{ kindLabel }}导入模板
        </NButton>
        <span class="tpl-hint">按模板表头填写后上传，支持 .xlsx / .xls</span>
      </div>
      <NUpload :key="uploadKey" :default-upload="false" :max="1" accept=".xlsx,.xls" @change="onUploadChange">
        <NButton size="small">
          <template #icon>
            <NIcon :size="15"><CloudUploadOutline /></NIcon>
          </template>
          选择文件
        </NButton>
      </NUpload>
      <div v-if="file" class="picked">
        <span class="picked-name">已选择：{{ file.name }}</span>
        <NButton size="tiny" text type="error" @click="clearFile">清除</NButton>
      </div>
    </section>

    <!-- 第 2 步：dry-run 校验报告 -->
    <section v-else-if="step === 2" class="sec">
      <div class="summary">
        <span>共 {{ report?.total ?? 0 }} 行</span>
        <span class="ok">有效 {{ validCount }} 行</span>
        <span :class="errorCount ? 'bad' : ''">错误 {{ errorCount }} 处</span>
      </div>
      <NAlert v-if="errorCount" type="error" :bordered="false" size="small">
        校验未通过：{{ errorCount }} 处错误，0 行入库。请按行号修正后重新上传。
      </NAlert>
      <NAlert v-else type="success" :bordered="false" size="small">校验通过，可入库 {{ validCount }} 行。</NAlert>
      <table v-if="errorCount" class="err-table">
        <thead>
          <tr>
            <th class="c-row">行号</th>
            <th class="c-field">字段</th>
            <th>错误信息</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(err, index) in report?.errors ?? []" :key="`${err.row}-${index}`">
            <td class="c-row">第 {{ err.row }} 行</td>
            <td class="c-field">{{ err.field || '—' }}</td>
            <td class="err-msg">{{ err.message }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <!-- 第 3 步：入库结果 -->
    <section v-else class="sec">
      <NResult
        status="success"
        :title="`${kindLabel}导入完成`"
        :description="`共 ${result?.total ?? 0} 行，入库 ${result?.imported ?? 0} 行，重复跳过 ${result?.skipped ?? 0} 行`"
        size="small"
      />
    </section>

    <template #footer>
      <NSpace justify="space-between" align="center">
        <NButton v-if="step === 2" size="small" @click="step = 1">上一步</NButton>
        <NButton v-else-if="step === 3" size="small" @click="reset">
          <template #icon>
            <NIcon :size="14"><RefreshOutline /></NIcon>
          </template>
          继续导入
        </NButton>
        <span v-else />
        <NSpace :size="8">
          <NButton size="small" @click="emit('update:show', false)">{{ step === 3 ? '完成' : '取消' }}</NButton>
          <NButton v-if="step === 1" size="small" type="primary" :loading="checking" :disabled="!file" @click="goCheck">
            下一步：校验
          </NButton>
          <NButton
            v-else-if="step === 2"
            size="small"
            type="primary"
            :loading="importing"
            :disabled="errorCount > 0"
            @click="confirmImport"
          >
            确认入库
          </NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.steps {
  margin-bottom: 16px;
}
.sec {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 220px;
}
.tpl-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.tpl-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: rgb(var(--primary-color));
  text-decoration: none;
}
.tpl-link:hover {
  text-decoration: underline;
}
.tpl-hint {
  font-size: 12px;
  color: var(--text-3);
}
.picked {
  display: flex;
  align-items: center;
  gap: 8px;
}
.picked-name {
  font-size: 12px;
  color: var(--text-2);
}
.summary {
  display: flex;
  gap: 20px;
  font-size: 13px;
  color: var(--text-1);
}
.summary .ok {
  color: rgb(var(--success-color));
}
.summary .bad {
  color: rgb(var(--error-color));
}
.err-table {
  width: 100%;
  border-collapse: collapse;
  border: 1px solid var(--line-color);
  border-radius: 6px;
}
.err-table th {
  padding: 0 12px;
  height: 34px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-2);
  text-align: left;
  background: var(--fill-2);
  border-bottom: 1px solid var(--line-color);
}
.err-table td {
  padding: 6px 12px;
  font-size: 12px;
  color: var(--text-1);
  border-bottom: 1px solid var(--line-color);
}
.c-row {
  width: 90px;
}
.c-field {
  width: 140px;
}
.err-msg {
  color: rgb(var(--error-color));
}
</style>
