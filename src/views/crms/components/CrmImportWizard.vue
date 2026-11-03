<script setup lang="ts">
/**
 * 批量导入向导（原型「批量导入」动态面板）
 *
 * 20261029-chenweihua：十一个列表页的「导入」按钮打开的是原型里同一个面板，
 * 拆成一个共享组件，各页只传模块名 —— 改一次文案改一次，漏一个页面就对不上原型。
 *
 * 20261102-chenweihua（BP-06）：接上后端导入流程，四步全部走真实数据：
 *   ① 上传文件：从 `GET /crm/import/{module}/template` 取表头，
 *      「下载模板」按同一份表头生成 CSV（前后端同一份表头，不会对不上）；
 *   ② 数据预览：`POST /crm/import/{module}/preview` 返回真实行与逐行错误；
 *   ③ 导入数据：`POST /crm/import/commit/{importId}` 真正入库；
 *   ④ 导入记录：用真实的成功/失败条数，不用原型示例值。
 *
 * <p><b>模块未接入时如实说明</b>：BP-06 只落了「客户」一个模块，
 * 其余模块点「下一步」会收到后端明确提示，不会拿空表头糊弄用户。
 */
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NButton,
  NDataTable,
  NModal,
  NProgress,
  NSpace,
  NStep,
  NSteps,
  NTag,
  NText,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { commitCrmImport, fetchCrmImportTemplate, previewCrmImport } from '@/service/api/crms';
import type { CrmImportError, CrmImportPreview, CrmImportTemplate } from '@/types/api/crms';
import { exportCrmCsv } from '@/views/crms/utils/export';
import { crmScrollX } from '@/views/crms/utils/column';
import {
  CRM_IMPORT_MODULE_NOT_READY,
  CRM_IMPORT_RECORD,
  CRM_IMPORT_SPECIAL_HINT_TITLE,
  CRM_IMPORT_STEPS,
  CRM_IMPORT_TEMPLATE
} from './importWizard';
import type { CrmImportStepKey } from './importWizard';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 模块名（用于区分不同页面的导入向导） */
  module: string;
  /** 弹窗标题（默认「批量导入」） */
  title?: string;
}

const props = withDefaults(defineProps<Props>(), { title: '批量导入' });

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 入库完成时通知宿主刷新列表 */
  imported: [];
}>();

const message = useMessage();

/** 当前步骤 */
const step = ref<CrmImportStepKey>('upload');
/** 已选文件 */
const fileList = ref<File[]>([]);
/** 后端返回的模板（表头从后端取） */
const template = ref<CrmImportTemplate | null>(null);
/** 模板是否取不到（模块未接入） */
const templateMissing = ref(false);
/** 预览结果 */
const preview = ref<CrmImportPreview | null>(null);
/** 入库结果 */
const commitResult = ref<{ successCount: number; failCount: number; totalCount: number } | null>(null);
/** 正在请求（禁用按钮防重复提交） */
const loading = ref(false);

/** 步骤条 */
const steps = computed(() => CRM_IMPORT_STEPS.map(item => ({ title: item.label })));

/** 当前步骤的序号（1~4） */
const currentIndex = computed(() => CRM_IMPORT_STEPS.findIndex(item => item.key === step.value) + 1);

/** 预览表格的列 = 后端给的模板表头 */
const previewColumns = computed<DataTableColumns<string[]>>(() => {
  const headers = template.value?.headers ?? [];
  return headers.map((title, index) => ({ title, key: String(index), width: 120 }));
});

/** 预览行：后端返回的真实数据 */
const previewRows = computed<string[][]>(() => preview.value?.previewRows ?? []);

/** 异常提示（按行号） */
const abnormalRows = computed<CrmImportError[]>(() => preview.value?.errors ?? []);

/**
 * 致命错误（该行不会入库）与提醒（该行仍会入库）分开算。
 *
 * 20261102-chenweihua：原型的异常提示区里混着两类内容 ——
 * 「客户名称不能为空」是真错误（这行导不进去），
 * 「已存在同名客户，将更新它」只是提醒（这行照导）。
 * 混在一起显示，用户会以为「异常 = 都没导进去」。
 */
const fatalRows = computed<CrmImportError[]>(() => abnormalRows.value.filter(item => item.severity !== 'warning'));
const warningRows = computed<CrmImportError[]>(() => abnormalRows.value.filter(item => item.severity === 'warning'));

/** 正常条数（预览阶段：这一批行里有几个没问题） */
const normalCount = computed(() => preview.value?.normalCount ?? 0);

/** 异常条数 */
const abnormalCount = computed(() => preview.value?.abnormalCount ?? 0);

/** 入库后的成功条数 */
const successCount = computed(() => commitResult.value?.successCount ?? 0);

/** 入库后的失败条数 */
const failCount = computed(() => commitResult.value?.failCount ?? 0);

/** 导入中的进度文案 */
const progressText = computed(() =>
  CRM_IMPORT_RECORD.progressTemplate
    .replace('{current}', '0')
    .replace('{total}', String(preview.value?.totalCount ?? 0))
);

/**
 * 「特别提示」段的正文。
 *
 * 20261102-chenweihua：规则提示**由后端模板给**（`template.tips`）——
 * 判重口径每个模块不一样（客户按名称、联系人按手机号），
 * 前端按模块硬编码一份文案的话，加一个模块就要改前端一处（迟早漏）。
 */
const hintTexts = computed<string[]>(() => template.value?.tips ?? []);

/** 取模板：表头从后端来，前后端同一份 */
async function loadTemplate(): Promise<void> {
  template.value = null;
  templateMissing.value = false;
  try {
    template.value = await fetchCrmImportTemplate(props.module);
  } catch {
    // 20261103-chenweihua：取不到模板 = 该模块未接入批量导入。
    // 如实说明，不给一份空表头。
    //
    // 这里**不再弹 message.warning** —— 弹窗顶部已经有一条常驻的 NAlert 说明（同一句文案），
    // 再弹一次 toast 就是两条重复提示；后端那边也已把它从 ERROR 降成 WARN。
    templateMissing.value = true;
  }
}

/** 选文件 */
function handleFileChange(payload: { file?: { file?: File | null } }): void {
  const picked = payload.file?.file ?? null;
  fileList.value = picked ? [picked] : [];
}

/**
 * 下载模板。
 *
 * 20261102-chenweihua：按**后端返回的表头**生成 CSV ——
 * 不再写死一份前端常量，那份常量一旦与后端解析用的表头分叉，
 * 用户下载的模板就是废的。
 */
function handleDownloadTemplate(): void {
  const headers = template.value?.headers ?? [];
  if (!headers.length) {
    message.warning(CRM_IMPORT_MODULE_NOT_READY);
    return;
  }
  exportCrmCsv(
    [],
    headers.map(title => ({ title, key: title })),
    'TableTemplate.csv'
  );
}

/** 上一步 */
function goPrev(): void {
  const index = CRM_IMPORT_STEPS.findIndex(item => item.key === step.value);
  const prev = CRM_IMPORT_STEPS[index - 1];
  if (prev) step.value = prev.key;
}

/**
 * 第 1 步 → 第 2 步：上传并预览。
 *
 * 20261102-chenweihua：文件在**服务端解析**，前端只负责把文件传上去 ——
 * 前端解析要引 xlsx 库，而且前端认识的表头与后端认识的表头必须一致，
 * 解析放服务端才不会出现两边对不上。
 */
async function goPreview(): Promise<void> {
  if (!fileList.value.length) {
    message.warning('请先选择要导入的文件');
    return;
  }
  loading.value = true;
  try {
    preview.value = await previewCrmImport(props.module, fileList.value[0]);
    step.value = 'preview';
  } catch {
    // 后端的错误提示（模块未接入 / 文件格式不对 / 超条数）已由拦截器弹出，这里不重复
    message.error('文件预览失败，请检查文件格式与内容');
  } finally {
    loading.value = false;
  }
}

/**
 * 第 2 步 → 第 3 步：入库。
 *
 * 20261102-chenweihua：入库放在第 3 步而不是第 2 步 ——
 * 原型就是这么分的（第 2 步是「预览」，第 3 步才是「导入数据」），
 * 用户能在真正写入之前看清楚哪些行有问题。
 */
async function goCommit(): Promise<void> {
  if (!preview.value?.importId) return;
  loading.value = true;
  step.value = 'importing';
  try {
    const result = await commitCrmImport(preview.value.importId);
    commitResult.value = {
      successCount: result.successCount,
      failCount: result.failCount,
      totalCount: result.totalCount
    };
    step.value = 'records';
    emit('imported');
  } catch {
    step.value = 'preview';
    message.error('导入失败，请查看异常提示');
  } finally {
    loading.value = false;
  }
}

/** 重新上传：回到第一步并清掉文件与结果 */
function handleReupload(): void {
  fileList.value = [];
  preview.value = null;
  commitResult.value = null;
  step.value = 'upload';
}

watch(
  () => props.show,
  show => {
    if (!show) return;
    step.value = 'upload';
    fileList.value = [];
    preview.value = null;
    commitResult.value = null;
    templateMissing.value = false;
    loadTemplate().catch(() => undefined);
  }
);
</script>

<template>
  <NModal
    preset="card"
    :show="props.show"
    :mask-closable="false"
    style="width: 760px; max-height: 85vh"
    :title="props.title"
    @update:show="v => emit('update:show', v)"
  >
    <NSteps :current="currentIndex" size="small" class="crm-import-wizard__steps">
      <NStep v-for="item in steps" :key="item.title" :title="item.title" />
    </NSteps>

    <NAlert v-if="templateMissing" type="warning" :bordered="false" size="small" class="crm-import-wizard__notice">
      {{ CRM_IMPORT_MODULE_NOT_READY }}
    </NAlert>

    <!-- 第 1 步：填写导入数据信息 -->
    <section v-if="step === 'upload'" class="crm-import-wizard__section">
      <h4 class="crm-import-wizard__section-title">{{ CRM_IMPORT_TEMPLATE.panelTitle }}</h4>
      <NAlert type="info" :bordered="false" size="small">{{ CRM_IMPORT_TEMPLATE.downloadHint }}</NAlert>

      <div class="crm-import-wizard__template">
        <NButton size="small" :disabled="!template" @click="handleDownloadTemplate">
          {{ CRM_IMPORT_TEMPLATE.downloadLabel }}
        </NButton>
        <span class="crm-import-wizard__file">{{ template?.templateName ?? CRM_IMPORT_TEMPLATE.fileName }}</span>
        <span class="crm-import-wizard__file-size">{{ CRM_IMPORT_TEMPLATE.fileSizeText }}</span>
      </div>

      <h4 class="crm-import-wizard__section-title">{{ CRM_IMPORT_TEMPLATE.uploadLabel }}</h4>
      <NAlert type="info" :bordered="false" size="small">{{ CRM_IMPORT_TEMPLATE.uploadHint }}</NAlert>

      <NUpload :default-upload="false" :max="1" accept=".xls,.xlsx" @change="handleFileChange">
        <NButton size="small">{{ CRM_IMPORT_TEMPLATE.uploadLabel }}</NButton>
      </NUpload>
      <NText v-if="fileList.length" depth="3" class="crm-import-wizard__picked">已选择：{{ fileList[0].name }}</NText>

      <div class="crm-import-wizard__special">
        <div class="crm-import-wizard__special-title">{{ CRM_IMPORT_SPECIAL_HINT_TITLE }}</div>
        <NAlert
          v-for="(text, index) in hintTexts"
          :key="`hint-${index}`"
          type="info"
          :bordered="false"
          size="small"
          class="crm-import-wizard__duplicate"
        >
          {{ text }}
        </NAlert>
        <NAlert type="info" :bordered="false" size="small" class="crm-import-wizard__duplicate">
          {{ CRM_IMPORT_TEMPLATE.blankHint }}
        </NAlert>
      </div>
    </section>

    <!-- 第 2 步：数据预览 -->
    <section v-else-if="step === 'preview'" class="crm-import-wizard__section">
      <h4 class="crm-import-wizard__section-title">数据预览</h4>
      <NSpace :size="24" align="center">
        <span>{{ CRM_IMPORT_RECORD.normalLabel }}{{ normalCount }}条</span>
        <span>{{ CRM_IMPORT_RECORD.abnormalLabel }}{{ abnormalCount }}条</span>
      </NSpace>
      <NDataTable
        size="small"
        :bordered="false"
        :columns="previewColumns"
        :data="previewRows"
        :pagination="false"
        :scroll-x="crmScrollX(previewColumns)"
      />
      <NAlert v-if="fatalRows.length" type="warning" :bordered="false" size="small">
        有 {{ fatalRows.length }} 处错误（按行号列出），这些行不会导入；修正后可重新上传。
      </NAlert>
      <NAlert v-if="warningRows.length" type="info" :bordered="false" size="small">
        有 {{ warningRows.length }} 处提示（如同名客户将被更新），这些行仍会导入。
      </NAlert>
    </section>

    <!-- 第 3 步：导入数据 -->
    <section v-else-if="step === 'importing'" class="crm-import-wizard__section">
      <h4 class="crm-import-wizard__section-title">导入数据</h4>
      <NProgress :percentage="0" :show-indicator="false" />
      <NText depth="3">{{ progressText }}</NText>
    </section>

    <!-- 第 4 步：导入记录 -->
    <section v-else class="crm-import-wizard__section">
      <h4 class="crm-import-wizard__section-title">导入记录</h4>
      <NSpace :size="24" align="center">
        <span>{{ CRM_IMPORT_RECORD.normalLabel }}{{ successCount }}条</span>
        <span>{{ CRM_IMPORT_RECORD.abnormalLabel }}{{ failCount }}条</span>
      </NSpace>

      <div v-if="fatalRows.length" class="crm-import-wizard__abnormal">
        <div class="crm-import-wizard__abnormal-head">
          <span>{{ CRM_IMPORT_RECORD.abnormalTitle }}</span>
          <NTag size="small" type="error">未导入</NTag>
        </div>
        <ul class="crm-import-wizard__abnormal-list">
          <li v-for="(row, index) in fatalRows" :key="`err-${row.row}-${index}`">
            第{{ row.row }}行：{{ row.message }}
          </li>
        </ul>
      </div>

      <div v-if="warningRows.length" class="crm-import-wizard__abnormal">
        <div class="crm-import-wizard__abnormal-head">
          <span>提示：</span>
          <NTag size="small" type="info">已导入</NTag>
        </div>
        <ul class="crm-import-wizard__abnormal-list">
          <li v-for="(row, index) in warningRows" :key="`warn-${row.row}-${index}`">
            第{{ row.row }}行：{{ row.message }}
          </li>
        </ul>
      </div>

      <NAlert :type="failCount ? 'warning' : 'success'" :bordered="false" size="small" class="crm-import-wizard__done">
        <div class="crm-import-wizard__done-title">{{ CRM_IMPORT_RECORD.doneTitle }}</div>
        <div>{{ CRM_IMPORT_RECORD.successTemplate.replace('{count}', String(successCount)) }}</div>
      </NAlert>
    </section>

    <template #footer>
      <NSpace justify="space-between">
        <NButton v-if="step === 'records'" @click="handleReupload">{{ CRM_IMPORT_RECORD.reuploadLabel }}</NButton>
        <NButton v-else-if="step !== 'upload'" @click="goPrev">{{ CRM_IMPORT_RECORD.prevLabel }}</NButton>
        <span />
        <NSpace :size="8">
          <NButton @click="emit('update:show', false)">取消</NButton>
          <NButton
            v-if="step === 'upload'"
            type="primary"
            :loading="loading"
            :disabled="templateMissing"
            @click="goPreview"
          >
            {{ CRM_IMPORT_RECORD.nextLabel }}
          </NButton>
          <NButton v-else-if="step === 'preview'" type="primary" :loading="loading" @click="goCommit">
            {{ CRM_IMPORT_RECORD.nextLabel }}
          </NButton>
        </NSpace>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-import-wizard__steps {
  margin-bottom: 12px;
}

.crm-import-wizard__notice {
  margin-bottom: 12px;
}

.crm-import-wizard__section {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 260px;
}

.crm-import-wizard__section-title {
  margin: 4px 0 0;
  font-size: 14px;
  font-weight: 600;
}

.crm-import-wizard__template {
  display: flex;
  align-items: center;
  gap: 10px;
}

.crm-import-wizard__file {
  font-size: 13px;
}

.crm-import-wizard__file-size {
  font-size: 12px;
  opacity: 0.6;
}

.crm-import-wizard__picked {
  font-size: 12px;
}

.crm-import-wizard__special {
  margin-top: 4px;
}

.crm-import-wizard__special-title {
  font-weight: 600;
  margin-bottom: 4px;
}

.crm-import-wizard__duplicate {
  margin-top: 4px;
}

.crm-import-wizard__abnormal {
  border: 1px solid rgb(var(--n-border-color));
  border-radius: 4px;
  padding: 8px 12px;
}

.crm-import-wizard__abnormal-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
  margin-bottom: 6px;
}

.crm-import-wizard__abnormal-list {
  margin: 0;
  padding-left: 18px;
  font-size: 12px;
  line-height: 20px;
  max-height: 180px;
  overflow-y: auto;
}

.crm-import-wizard__done-title {
  font-weight: 600;
}
</style>
