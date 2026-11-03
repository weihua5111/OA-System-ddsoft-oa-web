<script setup lang="ts">
/**
 * 商机新增 / 编辑弹窗（结构级 1:1 对齐 Axure 原型《添加商机》）
 *
 * 20261028-chenweihua：原型《添加商机》的字段逐项照抄，顺序不变 ——
 * 商机标题 / 归属人员 / 商机来源 / 销售阶段 / 关联客户 / 预计销售金额 / 预计签单日期 /
 * 主要联系人 / 成交机率 / 获取日期 / 商机类型 / 备注信息 /
 * 下次跟进 / 跟进人 / 任务提醒（创建跟进任务 → 提醒方式 / 准时提醒 / 跟进内容）。
 *
 * <p><b>字段与后端的对应关系</b>：
 * - `fe_crm_opportunity` 里没有的列（商机来源 / 获取日期 / 商机类型）
 *   保留控件但标灰，说明写在 tooltip 里 —— 填了存不进去的字段不如标灰；
 * - 「销售阶段」的原型取值只有三个（初步洽淡 / 深入沟通 / 流失商机），
 *   而后端阶段枚举有五个（还多了产品报价 / 成交商机），这里用后端真实枚举 ——
 *   阶段是列表筛选项，填的值必须能被筛出来；
 * - 「下次跟进 / 跟进人 / 提醒方式 / 准时提醒 / 跟进内容」是**跟进任务**的字段，
 *   商机表本身没有下次跟进列 —— 勾选「创建跟进任务」时随任务一起存。
 *
 * <p><b>销售阶段的锁定规则</b>（原型注释）：
 * 已添加产品报价 → 阶段固定「产品报价」；已转订单 → 阶段固定「成交商机」，两者都禁用下拉。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { crmContactApi } from '@/service/api/crms';
import { CRM_CUSTOMER_SOURCE_LABEL, CRM_OPPORTUNITY_STAGE_LABEL } from '@/types/api/crms';
import { buildCrmOptions } from '@/views/crms/utils/dict';
import { OPPORTUNITY_TYPE_OPTIONS } from '@/views/crms/opportunity/list/filters';
import CrmFollowupTaskSection from '@/views/crms/components/CrmFollowupTaskSection.vue';
import { buildCrmRemindSummary, createCrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type { CrmFollowupTaskDraft, CrmFollowupTaskValue } from '@/views/crms/components/followupTask';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmCustomerSource, CrmOpportunity, CrmOpportunityCmd, CrmOpportunityStage } from '@/types/api/crms';
import type { OpportunityFormSubmit } from './opportunityForm';

/**
 * 带关联订单 id 的商机。
 *
 * 20261028-chenweihua：后端转订单后只把阶段改成「成交商机」，不返回订单 id，
 * 这里先按可选字段读 —— 后端补上该列后不用再改前端判断。
 */
interface OpportunityWithOrder extends CrmOpportunity {
  orderId?: string | null;
}

/** 商机表单的提交内容：主单 + 可选的跟进任务（类型在独立 .ts 里，`<script setup>` 不能 export） */

interface Props {
  /** 编辑时的原始商机；为 null 表示新增 */
  opportunity: CrmOpportunity | null;
  /** 客户下拉选项 */
  customerOptions: CrmPickerOption[];
  /** 人员下拉选项 */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: OpportunityFormSubmit];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

const stageOptions = buildCrmOptions(CRM_OPPORTUNITY_STAGE_LABEL);

/** 原型《添加商机》的成交机率取值（10%~100% 步长 10） */
const PROBABILITY_OPTIONS = Array.from({ length: 10 }, (_, index) => ({
  label: `${(index + 1) * 10}%`,
  value: (index + 1) * 10
}));

/**
 * 商机来源选项（与线索 / 客户来源同一套口径）。
 * 20261030-chenweihua（BP-09）：来源列已落库，这个下拉由禁用改为可选。
 */
const sourceOptions = buildCrmOptions(CRM_CUSTOMER_SOURCE_LABEL);

/**
 * 商机类型选项（原型高级搜索面板的取值）。
 * 20261030-chenweihua（BP-09）：类型列已落库，这个下拉由禁用改为可选。
 */
const oppTypeOptions = OPPORTUNITY_TYPE_OPTIONS;

/**
 * 还没有对应数据源的控件说明。
 * 20261030-chenweihua（BP-09）：来源 / 分类 / 类型 / 最后跟进 / 下次跟进都已落库，
 * 现在只剩「获取日期」是服务端自动维护的（= 创建时间），不由表单填写。
 */
const NO_COLUMN_TIP = '获取日期由系统在创建商机时自动记录（等于商机创建时间），不由表单填写';

const form = reactive({
  oppName: '',
  ownerId: null as string | null,
  // 20261030-chenweihua（BP-09）：来源在 DTO 里是 CrmCustomerSource 联合类型，
  // 表单模型跟着用联合类型声明 —— 写成 string 的话，提交时 form.source ?? undefined
  // 的类型是 string | undefined，赋给 CrmOpportunityCmd.source 会报 TS2322。
  source: null as CrmCustomerSource | null,
  stage: 'initial' as CrmOpportunityStage,
  customerId: null as string | null,
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  amount: null as number | null,
  expectedCloseDate: null as string | null,
  contactId: null as string | null,
  probability: null as number | null,
  acquireDate: null as string | null,
  oppType: null as string | null,
  remark: '',
  nextFollowupTime: null as string | null,
  followupOwnerId: null as string | null
});

/** 任务提醒小节（与线索 / 联系人 / 客户表单共用同一个组件） */
const followupTask = ref<CrmFollowupTaskValue>(createCrmFollowupTaskValue());

/** 客户下的联系人选项（主要联系人用） */
const contactOptions = ref<CrmPickerOption[]>([]);
const contactLoading = ref(false);

const isEdit = computed(() => props.opportunity !== null);

/**
 * 销售阶段的锁定规则（原型注释）。
 *
 * 20261028-chenweihua：
 * - 已添加产品报价 → 阶段固定「产品报价」；已转订单 → 阶段固定「成交商机」，两者都禁用下拉；
 * - 两个条件同时成立时以「已转订单」为准 —— 转过订单的商机必然也有产品报价，
 *   但它对外展示的阶段应该是成交商机；
 * - 禁用的只是「改阶段」这一个动作，商机其余字段照常可改。
 */
const converted = computed(() => {
  const source = props.opportunity as OpportunityWithOrder | null;
  if (!source) return false;
  return Boolean(source.orderId) || source.stage === 'won';
});

const quoted = computed(() => Boolean(props.opportunity?.products?.length));

const lockedStage = computed<CrmOpportunityStage | null>(() => {
  if (converted.value) return 'won';
  if (quoted.value) return 'quote';
  return null;
});

/** 阶段被锁定时的说明：不说清原因，用户会以为下拉坏了 */
const stageLockedHint = computed(() => {
  if (!lockedStage.value) return '';
  return converted.value
    ? '该商机已转订单，销售阶段固定为「成交商机」，不可修改。'
    : '该商机已添加产品报价，销售阶段固定为「产品报价」，不可修改。';
});

/**
 * 商机来源回写。
 *
 * 20261030-chenweihua：NSelect 的 update:value 回传的是 string | undefined，
 * 而来源在 DTO 里是 CrmCustomerSource 联合类型 ——
 * 直接 `v => (form.source = v)` 类型过不了，收窄成联合类型再赋值。
 */
function onSourceChange(value: string | undefined): void {
  form.source = (value ?? null) as CrmCustomerSource | null;
}

/**
 * 商机基础字段回填。
 *
 * 20261028-chenweihua：拆成三个小函数 —— 每个 `??` 都算一个分支，
 * 十几个字段塞在一个函数里会撞上 ESLint 的 complexity 上限（20）。
 */
function fillOpportunityBase(source: CrmOpportunity | null): void {
  form.oppName = source?.oppName ?? '';
  form.ownerId = source?.ownerId ?? null;
  form.source = source?.source ?? null;
  form.stage = lockedStage.value ?? source?.stage ?? 'initial';
}

/** 金额与日期类字段 */
function fillOpportunityAmount(source: CrmOpportunity | null): void {
  form.amount = source?.amount ?? null;
  form.expectedCloseDate = source?.expectedCloseDate ?? null;
  form.probability = source?.probability ?? null;
}

/** 关联与备注类字段 */
function fillOpportunityRelation(source: CrmOpportunity | null): void {
  form.customerId = source?.customerId ?? null;
  form.contactId = source?.contactId ?? null;
  form.oppType = source?.oppType ?? null;
  form.remark = source?.remark ?? '';
  // 20261030-chenweihua（BP-09）：获取日期 = 商机创建时间，由服务端维护，表单只读回显
  form.acquireDate = source?.createTime ?? null;
}

/** 打开时按原始商机回填；新增时用空表单 */
watch(
  () => [show.value, props.opportunity] as const,
  () => {
    if (!show.value) return;
    fillOpportunityBase(props.opportunity);
    fillOpportunityAmount(props.opportunity);
    fillOpportunityRelation(props.opportunity);
    followupTask.value = createCrmFollowupTaskValue();
  },
  { immediate: true }
);

/** 选客户后拉该客户的联系人（原型：主要联系人默认是客户首联系人） */
watch(
  () => form.customerId,
  async customerId => {
    contactOptions.value = [];
    if (!customerId) return;
    contactLoading.value = true;
    try {
      const list = await crmContactApi.list({ customerId });
      contactOptions.value = list.map(item => ({ label: item.contactName, value: item.id }));
      // 20261028-chenweihua：没选联系人时默认落在第一个（客户首联系人），
      // 与原型「默认为客户首联系人」一致。
      if (!form.contactId && contactOptions.value.length) {
        form.contactId = contactOptions.value[0].value;
      }
    } catch {
      // 20261028-chenweihua：请求层已冒泡，这里只把选项清空。
    } finally {
      contactLoading.value = false;
    }
  }
);

/** 客户名称：下拉里能查到就用下拉的，查不到（远程搜索后的旧值）沿用原单上的冗余名称 */
function customerNameOf(customerId: string | null): string | undefined {
  if (!customerId) return undefined;
  const hit = props.customerOptions.find(item => item.value === customerId);
  if (hit) return hit.name ?? hit.label;
  return props.opportunity?.customerId === customerId ? (props.opportunity.customerName ?? undefined) : undefined;
}

/** 负责人名称：label 里带了部门后缀，落库要的是姓名本身 */
function ownerNameOf(ownerId: string | null): string | undefined {
  if (!ownerId) return undefined;
  const hit = props.userOptions.find(item => item.value === ownerId);
  if (hit) return hit.name ?? hit.label;
  return props.opportunity?.ownerId === ownerId ? (props.opportunity.ownerName ?? undefined) : undefined;
}

/** 必填校验：返回第一条错误文案，空串表示通过 */
function validate(): string {
  if (!form.oppName.trim()) return '请填写商机标题';
  if (!form.customerId) return '请选择关联客户';
  if (form.amount === null) return '请填写预计销售金额';
  if (!form.expectedCloseDate) return '请选择预计签单日期';
  if (followupTask.value.createTask && !form.nextFollowupTime) return '创建跟进任务需要选择下次跟进时间';
  if (followupTask.value.createTask && !form.followupOwnerId) return '创建跟进任务需要选择跟进人';
  return '';
}

/** 组装跟进任务草稿 */
function buildFollowupDraft(): CrmFollowupTaskDraft | null {
  if (!followupTask.value.createTask) return null;
  return {
    ownerId: form.followupOwnerId,
    ownerName: ownerNameOf(form.followupOwnerId) ?? '',
    deadline: form.nextFollowupTime,
    content: followupTask.value.followupContent.trim(),
    remark: buildCrmRemindSummary(followupTask.value)
  };
}

function handleSubmit(): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const contact = contactOptions.value.find(item => item.value === form.contactId);
  const payload: CrmOpportunityCmd = {
    oppName: form.oppName.trim(),
    customerId: form.customerId ?? '',
    customerName: customerNameOf(form.customerId),
    contactId: form.contactId ?? undefined,
    contactName: contact?.label ?? undefined,
    amount: form.amount ?? 0,
    stage: lockedStage.value ?? form.stage,
    probability: form.probability ?? 0,
    expectedCloseDate: form.expectedCloseDate,
    ownerId: form.ownerId ?? undefined,
    ownerName: ownerNameOf(form.ownerId),
    // 20261030-chenweihua（BP-09）：来源与类型已落库，随表单一起提交
    source: form.source ?? undefined,
    oppType: form.oppType ?? undefined,
    remark: form.remark.trim() || undefined
  };
  if (props.opportunity) payload.id = props.opportunity.id;
  emit('submit', { opportunity: payload, followup: buildFollowupDraft() });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1120px', maxHeight: '85vh' }"
    class="opportunity-form"
    :title="isEdit ? '编辑商机' : '添加商机'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="120" size="small">
      <p class="opportunity-form__tip">* 为必填项</p>

      <NFormItem label="商机标题：" required>
        <NInput :value="form.oppName" placeholder="一句话说清商机是什么" @update:value="v => (form.oppName = v)" />
      </NFormItem>

      <NFormItem label="归属人员：">
        <NSelect
          :value="form.ownerId"
          :options="userOptions"
          filterable
          clearable
          placeholder="默认是自己"
          @update:value="v => (form.ownerId = v)"
        />
      </NFormItem>

      <NFormItem label="商机来源：">
        <NSelect
          :value="form.source"
          :options="sourceOptions"
          clearable
          placeholder="选择商机来源"
          @update:value="onSourceChange"
        />
      </NFormItem>

      <NFormItem label="销售阶段：" required>
        <NSpace vertical :size="4" class="opportunity-form__field">
          <NSelect
            :value="form.stage"
            :options="stageOptions"
            :disabled="lockedStage !== null"
            placeholder="选择阶段"
            @update:value="v => (form.stage = v as CrmOpportunityStage)"
          />
          <NText v-if="stageLockedHint" depth="3">{{ stageLockedHint }}</NText>
        </NSpace>
      </NFormItem>

      <NFormItem label="关联客户：" required>
        <NSelect
          :value="form.customerId"
          :options="customerOptions"
          filterable
          clearable
          placeholder="选择客户"
          @update:value="v => (form.customerId = v)"
        />
      </NFormItem>

      <NFormItem label="预计销售金额：" required>
        <NInputNumber
          :value="form.amount"
          :min="0"
          :precision="2"
          class="opportunity-form__field"
          placeholder="输入金额"
          @update:value="v => (form.amount = v)"
        >
          <template #suffix>元</template>
        </NInputNumber>
      </NFormItem>

      <NFormItem label="预计签单日期：" required>
        <NDatePicker
          :formatted-value="form.expectedCloseDate"
          type="date"
          value-format="yyyy-MM-dd"
          clearable
          class="opportunity-form__field"
          placeholder="选择日期"
          @update:formatted-value="v => (form.expectedCloseDate = v)"
        />
      </NFormItem>

      <NFormItem label="主要联系人：">
        <NSelect
          :value="form.contactId"
          :options="contactOptions"
          :loading="contactLoading"
          :disabled="!form.customerId"
          filterable
          clearable
          placeholder="先选客户，再选联系人"
          @update:value="v => (form.contactId = v)"
        />
      </NFormItem>

      <NFormItem label="成交机率：" required>
        <NSelect
          :value="form.probability"
          :options="PROBABILITY_OPTIONS"
          clearable
          placeholder="选择机率"
          @update:value="v => (form.probability = v)"
        />
      </NFormItem>

      <NFormItem label="获取日期：">
        <NTooltip>
          <template #trigger>
            <NDatePicker
              disabled
              :formatted-value="form.acquireDate"
              type="datetime"
              value-format="yyyy-MM-dd HH:mm:ss"
              placeholder="由系统自动记录"
            />
          </template>
          {{ NO_COLUMN_TIP }}
        </NTooltip>
      </NFormItem>

      <NFormItem label="商机类型：">
        <NSelect
          :value="form.oppType"
          :options="oppTypeOptions"
          clearable
          placeholder="选择商机类型"
          @update:value="v => (form.oppType = v)"
        />
      </NFormItem>

      <NFormItem label="备注信息：">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          maxlength="300"
          show-count
          placeholder="请输入备注信息"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>

      <NDivider class="opportunity-form__divider" />

      <NFormItem label="下次跟进：" :required="followupTask.createTask">
        <NDatePicker
          :formatted-value="form.nextFollowupTime"
          type="datetime"
          value-format="yyyy-MM-dd HH:mm:ss"
          clearable
          class="opportunity-form__field"
          placeholder="选择时间"
          @update:formatted-value="v => (form.nextFollowupTime = v)"
        />
      </NFormItem>

      <NFormItem label="跟进人：" :required="followupTask.createTask">
        <NSelect
          :value="form.followupOwnerId"
          :options="userOptions"
          filterable
          clearable
          :disabled="!followupTask.createTask"
          placeholder="勾选「创建跟进任务」后可指定"
          @update:value="v => (form.followupOwnerId = v)"
        />
      </NFormItem>

      <CrmFollowupTaskSection :value="followupTask" @update:value="v => (followupTask = v)" />
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.opportunity-form__tip {
  margin-bottom: 8px;
  font-size: 12px;
  opacity: 0.65;
}

.opportunity-form__divider {
  margin: 4px 0 12px;
}

.opportunity-form__field {
  width: 100%;
}
</style>
