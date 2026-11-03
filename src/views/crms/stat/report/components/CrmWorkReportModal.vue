<script setup lang="ts">
/**
 * 写工作报告弹窗
 *
 * 20261030-chenweihua：原型《报告统计》《报告详情》上都有一个「写工作报告」入口，
 * 点开是同一个弹窗（原型里按日报 / 周报 / 月报分了三套版式，
 * 字段几乎一样，只是汇报周期的控件不同：单日 / 区间 / 月份）。
 * 这里做成一个弹窗 + 三种周期控件 —— 三套版式拆成三个组件，
 * 改一句文案要改三处。
 *
 * 20261030-chenweihua：工作总结与工作计划两个字段一直显示。
 * 原型里「工作计划」只出现在周报那一版，但两个字段对应后端的 workSummary / workPlan，
 * 分成两个版本就等于让同一个功能有两套表单 —— 按后端能表达的内容合并成一个。
 *
 * 20261030-chenweihua：附件 / 图片 / 抄送人员 / 批阅人员这四项后端既没有表也没有接口
 * （工作报告只有 fe_crm_work_report 一张表），所以控件保留、禁用并写明原因，
 * 不做一个点了没反应的上传框。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmWorkReportApi } from '@/service/api/crms';
import { getLoginUser } from '@/utils/sso';
import { CRM_WORK_REPORT_TYPE_LABEL } from '@/types/api/crms';
import type { CrmWorkReportCmd, CrmWorkReportType } from '@/types/api/crms';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';

interface Props {
  /** 弹窗是否打开 */
  show: boolean;
  /** 提交中 */
  submitting?: boolean;
}

const props = withDefaults(defineProps<Props>(), { submitting: false });

const emit = defineEmits<{
  /** 打开 / 关闭 */
  'update:show': [value: boolean];
  /** 保存成功（外层据此刷新列表） */
  success: [];
}>();

/** 汇报周期控件的形态（跟随报告类型） */
type PeriodControl = 'date' | 'range' | 'month';

/** 工作总结 / 工作计划的最大字数（原型写的是「已输入0/1000」） */
const MAX_LENGTH = 1000;

/** 报告类型选项 */
const TYPE_OPTIONS = (Object.keys(CRM_WORK_REPORT_TYPE_LABEL) as CrmWorkReportType[]).map(value => ({
  label: CRM_WORK_REPORT_TYPE_LABEL[value],
  value
}));

/** 附件格式说明（原型原文） */
const ATTACHMENT_HINT = '支持格式：.rar .zip .doc .docx .pdf ，单个文件不能超过20MB';

/** 后端暂无附件 / 图片 / 抄送 / 批阅能力 */
const NO_BACKEND_HINT = '后端暂无该能力（工作报告只有正文与周期字段），控件保留但暂不可用';

const message = useMessage();
const userOptions = useCrmUserOptions();

/** 提交中 */
const saving = ref(false);

const form = reactive({
  reportType: 'daily' as CrmWorkReportType,
  /** 日报：单日 */
  periodDate: null as string | null,
  /** 周报：区间 */
  periodRange: null as [string, string] | null,
  /** 月报：月份 */
  periodMonth: null as string | null,
  workSummary: '',
  workPlan: ''
});

/** 周期控件形态 */
const periodControl = computed<PeriodControl>(() => {
  if (form.reportType === 'weekly') return 'range';
  if (form.reportType === 'monthly') return 'month';
  return 'date';
});

/** 工作总结字数统计（原型写的是「已输入0/1000」） */
const summaryCounter = computed(() => `已输入${form.workSummary.length}/${MAX_LENGTH}`);

/** 工作计划字数统计 */
const planCounter = computed(() => `已输入${form.workPlan.length}/${MAX_LENGTH}`);

/** 周期起止（后端字段：periodStart / periodEnd） */
const periodRange = computed<[string, string] | null>(() => {
  if (periodControl.value === 'range') return form.periodRange;
  if (periodControl.value === 'month') return form.periodMonth ? [form.periodMonth, form.periodMonth] : null;
  return form.periodDate ? [form.periodDate, form.periodDate] : null;
});

/** 汇报周期文案（用它生成报告标题，原型《报告详情》的标题是「2019-04 工作月报」） */
const periodLabel = computed(() => {
  const range = periodRange.value;
  if (!range) return '';
  const [start, end] = range;
  if (start === end) return start;
  return `${start} ~ ${end}`;
});

/** 报告标题 */
const reportTitle = computed(() => {
  const typeLabel = CRM_WORK_REPORT_TYPE_LABEL[form.reportType];
  const label = periodLabel.value;
  return label ? `${label} 工作${typeLabel}` : `工作${typeLabel}`;
});

/** 重置表单 */
function resetForm(): void {
  form.reportType = 'daily';
  form.periodDate = null;
  form.periodRange = null;
  form.periodMonth = null;
  form.workSummary = '';
  form.workPlan = '';
}

/** 打开时重置并拉一次人员名单（抄送 / 批阅下拉要用） */
watch(
  () => props.show,
  value => {
    if (!value) return;
    resetForm();
    userOptions.load().catch(() => undefined);
  }
);

/** 切换报告类型：周期控件变了，之前选的值就不再适用，清掉 */
function handleTypeChange(value: string | null): void {
  form.reportType = (value ?? 'daily') as CrmWorkReportType;
  form.periodDate = null;
  form.periodRange = null;
  form.periodMonth = null;
}

/** 组装后端入参 */
function buildPayload(): CrmWorkReportCmd {
  const user = getLoginUser();
  const range = periodRange.value;
  return {
    reportType: form.reportType,
    title: reportTitle.value,
    workSummary: form.workSummary.trim() || undefined,
    workPlan: form.workPlan.trim() || undefined,
    periodStart: range ? range[0] : null,
    periodEnd: range ? range[1] : null,
    submitterId: user?.userId,
    submitterName: user?.name,
    status: 'submitted'
  };
}

/** 保存 */
async function handleSubmit(): Promise<void> {
  saving.value = true;
  try {
    await crmWorkReportApi.create(buildPayload());
    message.success('工作报告已提交');
    emit('update:show', false);
    emit('success');
  } catch {
    // 20261030-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  } finally {
    saving.value = false;
  }
}

/** 关闭 */
function handleClose(): void {
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    title="写工作报告"
    class="crm-work-report-modal"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <NFormItem label="报告类型：">
        <NSelect :value="form.reportType" :options="TYPE_OPTIONS" @update:value="(v: string) => handleTypeChange(v)" />
      </NFormItem>

      <NFormItem label="汇报周期：">
        <NDatePicker
          v-if="periodControl === 'date'"
          :formatted-value="form.periodDate"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-work-report-modal__field"
          @update:formatted-value="(v: string | null) => (form.periodDate = v)"
        />
        <NDatePicker
          v-else-if="periodControl === 'range'"
          :formatted-value="form.periodRange"
          type="daterange"
          value-format="yyyy-MM-dd"
          clearable
          class="crm-work-report-modal__field"
          @update:formatted-value="(v: [string, string] | null) => (form.periodRange = v)"
        />
        <NDatePicker
          v-else
          :formatted-value="form.periodMonth"
          type="month"
          value-format="yyyy-MM"
          clearable
          class="crm-work-report-modal__field"
          @update:formatted-value="(v: string | null) => (form.periodMonth = v)"
        />
      </NFormItem>

      <NFormItem label="工作总结：">
        <div class="crm-work-report-modal__block">
          <NInput
            :value="form.workSummary"
            type="textarea"
            :rows="4"
            :maxlength="MAX_LENGTH"
            placeholder="请输入工作总结"
            @update:value="(v: string) => (form.workSummary = v)"
          />
          <NText depth="3" class="crm-work-report-modal__counter">{{ summaryCounter }}</NText>
        </div>
      </NFormItem>

      <NFormItem label="工作计划：">
        <div class="crm-work-report-modal__block">
          <NInput
            :value="form.workPlan"
            type="textarea"
            :rows="4"
            :maxlength="MAX_LENGTH"
            placeholder="请输入工作计划"
            @update:value="(v: string) => (form.workPlan = v)"
          />
          <NText depth="3" class="crm-work-report-modal__counter">{{ planCounter }}</NText>
        </div>
      </NFormItem>

      <NFormItem label="文件上传：">
        <NTooltip>
          <template #trigger>
            <NButton disabled>选择附件</NButton>
          </template>
          {{ NO_BACKEND_HINT }}
        </NTooltip>
        <NText depth="3" class="crm-work-report-modal__hint">{{ ATTACHMENT_HINT }}</NText>
      </NFormItem>

      <NFormItem label="图片上传：">
        <NTooltip>
          <template #trigger>
            <NButton disabled>上传图片</NButton>
          </template>
          {{ NO_BACKEND_HINT }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="抄送人员：">
        <NTooltip>
          <template #trigger>
            <NSelect
              :value="null"
              :options="userOptions.options.value"
              :loading="userOptions.loading.value"
              filterable
              clearable
              disabled
              placeholder="选择抄送人员"
            />
          </template>
          {{ NO_BACKEND_HINT }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="批阅人员：">
        <NTooltip>
          <template #trigger>
            <NSelect
              :value="null"
              :options="userOptions.options.value"
              :loading="userOptions.loading.value"
              filterable
              clearable
              disabled
              placeholder="选择批阅人员"
            />
          </template>
          {{ NO_BACKEND_HINT }}
        </NTooltip>
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-work-report-modal {
  width: 1080px;
}

.crm-work-report-modal__field {
  width: 100%;
}

.crm-work-report-modal__block {
  width: 100%;
}

.crm-work-report-modal__counter {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  text-align: right;
}

.crm-work-report-modal__hint {
  display: block;
  margin-top: 4px;
  font-size: 12px;
}
</style>
