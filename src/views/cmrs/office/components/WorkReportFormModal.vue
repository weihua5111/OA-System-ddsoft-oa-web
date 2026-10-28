<script setup lang="ts">
/**
 * 工作报告新增 / 编辑弹窗
 *
 * 20261026-chenweihua：
 * - 提交人由后端按当前登录人兜底，前端只回填显示；
 * - 「汇报周期」是日报 / 周报 / 月报各自的统计区间，它与提交时间不是一回事，
 *   分成两个字段存，周报才不会把「周一提交」当成周期起点；
 * - 阅报状态不在表单里改，只能由列表上的「标记已阅」推进。
 */
import { computed, reactive, watch } from 'vue';
import { getLoginUser } from '@/utils/sso';
import { OFFICE_WORK_REPORT_TYPE_OPTIONS } from '@/views/cmrs/office/components/officeDict';
import type { CrmWorkReport, CrmWorkReportCmd, CrmWorkReportType } from '@/types/api/cmrs';

interface Props {
  /** 编辑时的原始报告；为 null 表示新增 */
  workReport: CrmWorkReport | null;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmWorkReportCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  reportNo: '',
  reportType: 'daily' as CrmWorkReportType,
  title: '',
  content: '',
  workSummary: '',
  workPlan: '',
  submitterId: null as string | null,
  submitterName: '',
  submitTime: null as string | null,
  periodStart: null as string | null,
  periodEnd: null as string | null,
  remark: ''
});

const isEdit = computed(() => props.workReport !== null);

/** 报告正文字段 */
function fillReportBody(source: CrmWorkReport | null): void {
  form.reportNo = source?.reportNo ?? '';
  form.reportType = source?.reportType ?? 'daily';
  form.title = source?.title ?? '';
  form.content = source?.content ?? '';
  form.workSummary = source?.workSummary ?? '';
  form.workPlan = source?.workPlan ?? '';
}

/** 提交人与周期字段 */
function fillReportMeta(source: CrmWorkReport | null): void {
  const user = getLoginUser();
  form.submitterId = source?.submitterId ?? user?.userId ?? null;
  form.submitterName = source?.submitterName ?? user?.name ?? '';
  form.submitTime = source?.submitTime ?? null;
  form.periodStart = source?.periodStart ?? null;
  form.periodEnd = source?.periodEnd ?? null;
  form.remark = source?.remark ?? '';
}

watch(
  () => [show.value, props.workReport] as const,
  () => {
    if (!show.value) return;
    fillReportBody(props.workReport);
    fillReportMeta(props.workReport);
  },
  { immediate: true }
);

function onTypeChange(value: string | null): void {
  form.reportType = (value ?? 'daily') as CrmWorkReportType;
}

function handleSubmit(): void {
  if (!form.title.trim()) return;
  const payload: CrmWorkReportCmd = {
    reportNo: form.reportNo.trim() || undefined,
    reportType: form.reportType,
    title: form.title.trim(),
    content: form.content.trim() || undefined,
    workSummary: form.workSummary.trim() || undefined,
    workPlan: form.workPlan.trim() || undefined,
    submitterId: form.submitterId ?? undefined,
    submitterName: form.submitterName || undefined,
    submitTime: form.submitTime,
    periodStart: form.periodStart,
    periodEnd: form.periodEnd,
    remark: form.remark.trim() || undefined
  };
  if (props.workReport) payload.id = props.workReport.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="office-work-report-form"
    :title="isEdit ? '编辑工作报告' : '新增工作报告'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <NFormItem label="报告标题" required>
        <NInput :value="form.title" placeholder="如 9 月第 3 周工作周报" @update:value="v => (form.title = v)" />
      </NFormItem>
      <NFormItem label="报告类型">
        <NSelect :value="form.reportType" :options="OFFICE_WORK_REPORT_TYPE_OPTIONS" @update:value="onTypeChange" />
      </NFormItem>
      <NFormItem label="报告编号">
        <NInput :value="form.reportNo" placeholder="留空由系统生成" @update:value="v => (form.reportNo = v)" />
      </NFormItem>
      <NFormItem label="提交人">
        <NInput :value="form.submitterName" disabled />
      </NFormItem>
      <NFormItem label="提交时间">
        <NDatePicker
          :formatted-value="form.submitTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="office-work-report-form__field"
          @update:formatted-value="v => (form.submitTime = v)"
        />
      </NFormItem>
      <NFormItem label="周期起">
        <NDatePicker
          :formatted-value="form.periodStart"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="office-work-report-form__field"
          @update:formatted-value="v => (form.periodStart = v)"
        />
      </NFormItem>
      <NFormItem label="周期止">
        <NDatePicker
          :formatted-value="form.periodEnd"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="office-work-report-form__field"
          @update:formatted-value="v => (form.periodEnd = v)"
        />
      </NFormItem>
      <NFormItem label="工作小结">
        <NInput
          :value="form.workSummary"
          type="textarea"
          :rows="3"
          placeholder="本期完成的工作与结果"
          @update:value="v => (form.workSummary = v)"
        />
      </NFormItem>
      <NFormItem label="下期计划">
        <NInput
          :value="form.workPlan"
          type="textarea"
          :rows="3"
          placeholder="下一阶段计划"
          @update:value="v => (form.workPlan = v)"
        />
      </NFormItem>
      <NFormItem label="报告内容">
        <NInput
          :value="form.content"
          type="textarea"
          :rows="4"
          placeholder="补充说明"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.office-work-report-form__field {
  width: 100%;
}
</style>
