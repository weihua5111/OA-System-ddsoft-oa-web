<script setup lang="ts">
/**
 * 报告详情
 *
 * 20261028-chenweihua：原型《报告详情》是一张工作报告的详情页，版面分七段 ——
 * 页头（标题 + 状态 + 编辑/删除按钮）→ 批准与抄送人员 → 数据统计（七个指标块）→
 * 工作总结 → 工作计划 → 相关附件（表格）→ 相关图片 → 批阅记录 → 批阅输入框。
 *
 * <p>20261028-chenweihua：后端只提供工作报告本身（fe_crm_work_report）——
 * 批准/抄送人员、附件、图片、批阅记录这四项后端既没有表也没有接口，
 * 所以这四段保留完整版式并显示「—」与空态，不塞假数据。
 * 「数据统计」的七个数也没有工作报告维度的聚合端点，同样显示「—」。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/cmrs';
import { useAuth } from '@/hooks/business/auth';
import type { CrmWorkReport } from '@/types/api/cmrs';
import { formatCrmDateTime } from '@/views/cmrs/utils/date-range';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import { WORK_REPORT_PERMS } from '@/views/cmrs/stat/perms';

/** 原型「数据统计」那一段的七个指标 */
const STAT_ITEMS = ['新增客户', '新增线索', '新增商机', '新增联系人', '新增订单', '跟进次数', '处理工单'];

/** 附件行（后端无附件表，结构保留） */
interface AttachmentRow {
  id: string;
  uploadTime: string;
  fileName: string;
  fileType: string;
  fileSize: string;
  uploaderName: string;
  remark: string;
}

/** 批阅记录行（后端无批阅表，结构保留） */
interface CommentRow {
  id: string;
  authorName: string;
  commentTime: string;
  content: string;
}

defineOptions({ name: 'CrmStatReportWorkReportDetail' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

/** 报告 id（路由参数） */
const reportId = computed(() => String(route.params.id ?? ''));
/** 报告详情 */
const report = ref<CrmWorkReport | null>(null);
/** 加载中 */
const loading = ref(false);
/** 编辑弹窗是否打开 */
const showEdit = ref(false);
/** 删除确认弹窗是否打开 */
const showRemove = ref(false);
/** 编辑表单 */
const editForm = ref({ title: '', workSummary: '', workPlan: '', remark: '' });
/** 保存中 */
const saving = ref(false);

/** 能否编辑 */
const canEdit = computed(() => hasAuth(WORK_REPORT_PERMS.edit.code));
/** 能否删除 */
const canRemove = computed(() => hasAuth(WORK_REPORT_PERMS.remove.code));

/** 状态文案（原型写的是「已批阅」，后端枚举是 submitted / read） */
const statusLabel = computed(() => (report.value?.status === 'read' ? '已批阅' : '已提交'));

/** 报告周期 */
const periodText = computed(() => {
  const start = report.value?.periodStart;
  const end = report.value?.periodEnd;
  if (!start && !end) return '—';
  return `${start ?? '—'} ~ ${end ?? '—'}`;
});

/** 附件列（原型：上传时间 / 附件名称 / 附件格式 / 文件大小 / 上传人员 / 备注信息 / 备注） */
const attachmentColumns: DataTableColumns<AttachmentRow> = [
  { title: '上传时间', key: 'uploadTime', width: 160 },
  { title: '附件名称', key: 'fileName', minWidth: 160 },
  { title: '附件格式', key: 'fileType', width: 100 },
  { title: '文件大小', key: 'fileSize', width: 110 },
  { title: '上传人员', key: 'uploaderName', width: 110 },
  { title: '备注信息', key: 'remark', width: 140 },
  {
    title: '备注',
    key: 'actions',
    width: 160,
    render: () => h('span', '—')
  }
];

/** 批阅记录列 */
const commentColumns: DataTableColumns<CommentRow> = [
  { title: '批阅人', key: 'authorName', width: 140 },
  { title: '批阅时间', key: 'commentTime', width: 180 },
  { title: '批阅内容', key: 'content', minWidth: 260 }
];

/** 取数 */
async function loadData(): Promise<void> {
  if (!reportId.value) return;
  loading.value = true;
  try {
    report.value = await crmWorkReportApi.detail(reportId.value);
    editForm.value = {
      title: report.value.title ?? '',
      workSummary: report.value.workSummary ?? '',
      workPlan: report.value.workPlan ?? '',
      remark: report.value.remark ?? ''
    };
  } catch {
    // 20261028-chenweihua：请求层已把失败冒到全局提示；这里保留原数据不塞空对象。
  } finally {
    loading.value = false;
  }
}

/** 保存修改 */
async function handleSave(): Promise<void> {
  saving.value = true;
  try {
    await crmWorkReportApi.update({ id: reportId.value, ...editForm.value });
    message.success('保存成功');
    showEdit.value = false;
    await loadData();
  } finally {
    saving.value = false;
  }
}

/** 删除报告 */
async function handleRemove(): Promise<void> {
  saving.value = true;
  try {
    await crmWorkReportApi.remove(reportId.value);
    message.success('删除成功');
    showRemove.value = false;
    router.push('/cmrs/office/work-report');
  } finally {
    saving.value = false;
  }
}

/** 打开编辑弹窗 */
function openEdit(): void {
  showEdit.value = true;
}

/** 打开删除确认 */
function openRemove(): void {
  showRemove.value = true;
}

onMounted(() => {
  loadData().catch(() => undefined);
});
</script>

<template>
  <CrmPageShell :title="report?.title ?? '报告详情'" description="原型页面：报告详情">
    <template #extra>
      <NSpace :size="8" align="center">
        <NButton v-if="canEdit" @click="openEdit">编辑报告</NButton>
        <NButton v-if="canRemove" type="error" @click="openRemove">删除报告</NButton>
      </NSpace>
    </template>

    <!-- 页头 -->
    <div class="crm-report-detail__header">
      <span class="crm-report-detail__title">{{ report?.title ?? '—' }}</span>
      <NTag type="success" size="small">{{ statusLabel }}</NTag>
    </div>

    <!-- 提交与批阅人员 -->
    <div class="crm-report-detail__meta">
      <span>提交人：{{ report?.submitterName ?? '—' }}</span>
      <span>提交时间：{{ report?.submitTime ? formatCrmDateTime(report.submitTime) : '—' }}</span>
      <span>报告周期：{{ periodText }}</span>
      <span>批准人员：—</span>
      <span>抄送人员：—</span>
    </div>

    <!-- 数据统计 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">数据统计</h3>
      <div class="crm-report-detail__pills">
        <span v-for="item in STAT_ITEMS" :key="item" class="crm-report-detail__pill">{{ item }} —</span>
      </div>
      <NText depth="3" class="crm-report-detail__hint">报告维度的统计后端没有提供聚合端点，这七个数暂取不到。</NText>
    </section>

    <!-- 工作总结 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">工作总结</h3>
      <div class="crm-report-detail__text">{{ report?.workSummary || '—' }}</div>
    </section>

    <!-- 工作计划 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">工作计划</h3>
      <div class="crm-report-detail__text">{{ report?.workPlan || '—' }}</div>
    </section>

    <!-- 相关附件 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">相关附件</h3>
      <NDataTable
        size="small"
        :bordered="false"
        :columns="attachmentColumns"
        :data="[]"
        :pagination="false"
        :row-key="(row: AttachmentRow) => row.id"
      >
        <template #empty>
          <NEmpty description="工作报告没有关联附件，后端暂无附件能力" size="small" />
        </template>
      </NDataTable>
    </section>

    <!-- 相关图片 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">相关图片</h3>
      <NEmpty description="工作报告没有关联图片，后端暂无图片能力" size="small" />
    </section>

    <!-- 批阅记录 -->
    <section class="crm-report-detail__section">
      <h3 class="crm-report-detail__section-title">批阅记录</h3>
      <NDataTable
        size="small"
        :bordered="false"
        :columns="commentColumns"
        :data="[]"
        :pagination="false"
        :row-key="(row: CommentRow) => row.id"
      >
        <template #empty>
          <NEmpty description="后端暂无批阅记录能力" size="small" />
        </template>
      </NDataTable>
    </section>

    <!-- 批阅输入 -->
    <div class="crm-report-detail__comment">
      <NInput placeholder="请输入批阅内容" disabled />
      <NTooltip>
        <template #trigger>
          <NButton type="primary" disabled>发布</NButton>
        </template>
        后端暂无批阅记录接口，发布功能待接口补齐
      </NTooltip>
    </div>

    <!-- 编辑弹窗 -->
    <NModal
      :show="showEdit"
      preset="card"
      title="编辑报告"
      class="crm-report-detail__modal"
      @update:show="(v: boolean) => (showEdit = v)"
    >
      <NSpace vertical :size="12">
        <NInput :value="editForm.title" placeholder="报告标题" @update:value="(v: string) => (editForm.title = v)" />
        <NInput
          :value="editForm.workSummary"
          type="textarea"
          :autosize="{ minRows: 4, maxRows: 10 }"
          placeholder="工作总结"
          @update:value="(v: string) => (editForm.workSummary = v)"
        />
        <NInput
          :value="editForm.workPlan"
          type="textarea"
          :autosize="{ minRows: 4, maxRows: 10 }"
          placeholder="工作计划"
          @update:value="(v: string) => (editForm.workPlan = v)"
        />
        <NInput
          :value="editForm.remark"
          type="textarea"
          placeholder="备注"
          @update:value="(v: string) => (editForm.remark = v)"
        />
      </NSpace>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showEdit = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="handleSave">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 删除确认 -->
    <NModal
      :show="showRemove"
      preset="card"
      title="删除报告"
      class="crm-report-detail__modal crm-report-detail__modal--narrow"
      @update:show="(v: boolean) => (showRemove = v)"
    >
      <NText>删除后不可恢复，确认删除这份工作报告？</NText>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showRemove = false">取消</NButton>
          <NButton type="error" :loading="saving" @click="handleRemove">确认删除</NButton>
        </NSpace>
      </template>
    </NModal>
  </CrmPageShell>
</template>

<style scoped>
.crm-report-detail__header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 8px;
}

.crm-report-detail__title {
  font-size: 16px;
  font-weight: 600;
}

.crm-report-detail__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
  opacity: 0.7;
  margin-bottom: 16px;
}

.crm-report-detail__section {
  margin-bottom: 20px;
}

.crm-report-detail__section-title {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 600;
}

.crm-report-detail__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.crm-report-detail__pill {
  padding: 8px 20px;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 999px;
  font-size: 13px;
}

.crm-report-detail__hint {
  display: block;
  margin-top: 8px;
  font-size: 12px;
}

.crm-report-detail__text {
  padding: 12px 14px;
  border-radius: 4px;
  background: rgb(var(--n-color-hover));
  font-size: 13px;
  line-height: 1.7;
  white-space: pre-wrap;
}

.crm-report-detail__comment {
  display: flex;
  align-items: center;
  gap: 12px;
}

.crm-report-detail__modal {
  width: 640px;
}

.crm-report-detail__modal--narrow {
  width: 420px;
}
</style>
