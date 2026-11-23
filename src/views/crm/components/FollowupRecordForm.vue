<script setup lang="ts">
/**
 * 跟进记录表单组件（可复用）
 * @author chenweihua
 * @date 2026-04-23
 */
import { nextTick, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,
  NDivider,
  NFormItem as NFItem,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NInput,
  NInputNumber,
  NScrollbar,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import PaymentPlanForm from './PaymentPlanForm.vue';
import type { PaymentPlanItem } from './PaymentPlanForm.vue';

// 跟进记录表单数据类型
export interface FollowupRecordFormData {
  id?: string;
  customerId: string;
  customerName?: string;
  contactId?: string;
  followBy?: string;
  followByName?: string;
  followMethod: string;
  followSubject: string;
  followContent: string;
  followTime: number;
  customerFeedback?: string;
  communicationResult: string;
  unresolvedIssue?: string;
  nextFollowPlanTime: number | null;
  nextFollowGoal?: string;
  nextFollowSuggestion?: string;
  importance: string;
  hasOpportunity: boolean;
  opportunityId?: string;
  orderId?: string;
  remarks?: string;
  relatedPlanId?: string;
  planOwner: string;
  planFollowTime: number | null;
  planFollowMethod: string;
  planSubject: string;
  planPurpose: string;
  planContent: string;
  priority: string;
  reminderTime: number | null;
  planStatus: string;
  planRemarks: string;
  paymentPlans: Array<{
    id?: string;
    planAmount: number;
    planDate: number | null;
    actualAmount: number;
    actualDate: number | null;
    status: 'pending' | 'partial' | 'completed' | 'overdue';
    remark: string;
  }>;
}

const props = defineProps<{
  customerId?: string;
  customerName?: string;
  initialData?: Partial<FollowupRecordFormData>;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  submit: [data: FollowupRecordFormData];
  cancel: [];
}>();

defineOptions({ name: 'FollowupRecordForm' });

const message = useMessage();

// 表单数据（只在非 initialData 模式时初始化）
const formData = ref<FollowupRecordFormData>({
  customerId: '',
  followMethod: 'phone',
  followSubject: '',
  followContent: '',
  followTime: Date.now(),
  customerFeedback: '',
  communicationResult: 'initial_intent',
  unresolvedIssue: '',
  nextFollowPlanTime: Date.now() + 7 * 24 * 60 * 60 * 1000,
  nextFollowGoal: '',
  nextFollowSuggestion: '',
  importance: 'normal',
  hasOpportunity: false,
  planOwner: '',
  planFollowTime: null,
  planFollowMethod: 'phone',
  planSubject: '',
  planPurpose: '',
  planContent: '',
  priority: 'medium',
  reminderTime: null,
  planStatus: 'pending',
  planRemarks: '',
  paymentPlans: [] as FollowupRecordFormData['paymentPlans']
});

// 监听 props 变化（不在 initialData 模式下覆盖默认值）
watch(
  () => props.customerId,
  val => {
    if (val) formData.value.customerId = val;
  }
);

watch(
  () => props.customerName,
  val => {
    if (val) formData.value.customerName = val;
  }
);

// 仅当有 initialData 时才合并，逐字段赋值避免触发 NDatePicker 内部状态异常
watch(
  () => props.initialData,
  val => {
    if (!val) return;
    // 转换字符串日期为时间戳
    const converted: Record<string, unknown> = {};
    if (typeof val.followTime === 'string') {
      converted.followTime = new Date(val.followTime).getTime();
    }
    if (typeof val.planFollowTime === 'string') {
      converted.planFollowTime = new Date(val.planFollowTime).getTime();
    } else if (val.planFollowTime == null) {
      converted.planFollowTime = null;
    }
    if (typeof val.reminderTime === 'string') {
      converted.reminderTime = new Date(val.reminderTime).getTime();
    } else if (val.reminderTime == null) {
      converted.reminderTime = null;
    }
    if (typeof val.nextFollowPlanTime === 'string') {
      converted.nextFollowPlanTime = new Date(val.nextFollowPlanTime).getTime();
    } else if (val.nextFollowPlanTime == null) {
      converted.nextFollowPlanTime = null;
    }
    // 逐字段赋值，只更新真正变化的字段
    Object.keys(converted).forEach(key => {
      (formData.value as any)[key] = converted[key];
    });
    Object.keys(val).forEach(key => {
      if (!['followTime', 'planFollowTime', 'reminderTime', 'nextFollowPlanTime'].includes(key)) {
        (formData.value as any)[key] = (val as any)[key];
      }
    });
  },
  { deep: true }
);

// 跟进方式选项
const followupMethodOptions = [
  { label: '电话沟通', value: 'phone' },
  { label: '上门拜访', value: 'visit' },
  { label: '线上沟通', value: 'online' },
  { label: '邮件往来', value: 'email' },
  { label: '短信沟通', value: 'sms' }
];

// 沟通结果选项
const communicationResultOptions = [
  { label: '初步意向', value: 'initial_intent' },
  { label: '明确意向', value: 'clear_intent' },
  { label: '需求确认', value: 'confirmed' },
  { label: '方案提交', value: 'proposal_submitted' },
  { label: '商务谈判', value: 'negotiation' },
  { label: '合同签署', value: 'contract_signed' },
  { label: '已成交', value: 'closed' },
  { label: '无意向', value: 'no_intent' }
];

// 计划目的选项
const planPurposeOptions = [
  { label: '需求确认', value: 'demand_confirm' },
  { label: '技术对接', value: 'tech_docking' },
  { label: '方案演示', value: 'demo' },
  { label: '商务洽谈', value: 'business_discuss' },
  { label: '合同签署', value: 'contract_sign' },
  { label: '售后支持', value: 'after_sale' }
];

// 优先级选项
const priorityOptions = [
  { label: '低', value: 'low' },
  { label: '中', value: 'medium' },
  { label: '高', value: 'high' },
  { label: '紧急', value: 'urgent' }
];

// 重要程度选项
const importanceOptions = [
  { label: '普通', value: 'normal' },
  { label: '重要', value: 'important' },
  { label: '紧急', value: 'urgent' }
];

// 计划状态选项
const planStatusOptions = [
  { label: '待执行', value: 'pending' },
  { label: '进行中', value: 'in_progress' },
  { label: '已完成', value: 'completed' },
  { label: '已取消', value: 'cancelled' }
];

// 负责人选项（模拟数据）
const followupOwnerOptions = [
  { label: '张三', value: 'user_001' },
  { label: '李四', value: 'user_002' },
  { label: '王五', value: 'user_003' }
];

// 客户选项（模拟数据）
const customerOptions = [
  { label: '深圳市腾讯科技有限公司', value: 'cust_1' },
  { label: '广州市阿里巴巴网络技术有限公司', value: 'cust_2' },
  { label: '北京市字节跳动科技有限公司', value: 'cust_3' },
  { label: '杭州市华为技术有限公司', value: 'cust_4' },
  { label: '上海市小米科技有限公司', value: 'cust_5' }
];

// ==================== 回款计划编辑器 ====================
const paymentPlanEditorVisible = ref(false);
const paymentPlanEditingIndex = ref<number | null>(null);
const paymentPlanEditForm = ref<PaymentPlanItem>({
  planAmount: 0,
  planDate: null,
  actualAmount: 0,
  actualDate: null,
  status: 'pending',
  remark: ''
});

const paymentPlanStatusOptions = [
  { label: '待回款', value: 'pending' },
  { label: '部分回款', value: 'partial' },
  { label: '已回款', value: 'completed' },
  { label: '已逾期', value: 'overdue' }
];

function openPaymentPlanEditor(index: number | null) {
  paymentPlanEditingIndex.value = index;
  if (index !== null) {
    const raw = formData.value.paymentPlans[index];
    paymentPlanEditForm.value = {
      planAmount: raw.planAmount || 0,
      planDate: raw.planDate || null,
      actualAmount: raw.actualAmount || 0,
      actualDate: raw.actualDate || null,
      status: raw.status || 'pending',
      remark: raw.remark || ''
    };
  } else {
    paymentPlanEditForm.value = {
      planAmount: 0,
      planDate: null,
      actualAmount: 0,
      actualDate: null,
      status: 'pending',
      remark: ''
    };
  }
  paymentPlanEditorVisible.value = true;
}

function closePaymentPlanEditor() {
  paymentPlanEditorVisible.value = false;
}

function confirmPaymentPlan() {
  if (!paymentPlanEditForm.value.planAmount || paymentPlanEditForm.value.planAmount <= 0) {
    message.warning('请输入有效的计划金额');
    return;
  }
  if (!paymentPlanEditForm.value.planDate) {
    message.warning('请选择计划回款日期');
    return;
  }

  const list = [...formData.value.paymentPlans];
  const item: PaymentPlanItem = {
    planAmount: paymentPlanEditForm.value.planAmount,
    planDate: paymentPlanEditForm.value.planDate,
    actualAmount: paymentPlanEditForm.value.actualAmount || 0,
    actualDate: paymentPlanEditForm.value.actualDate || null,
    status: paymentPlanEditForm.value.status || 'pending',
    remark: paymentPlanEditForm.value.remark || ''
  };

  if (paymentPlanEditingIndex.value !== null) {
    list[paymentPlanEditingIndex.value] = item;
  } else {
    list.push(item);
  }
  formData.value.paymentPlans = list;
  paymentPlanEditorVisible.value = false;
  message.success(paymentPlanEditingIndex.value !== null ? '更新成功' : '添加成功');
}

function deletePaymentPlan(index: number) {
  const list = [...formData.value.paymentPlans];
  list.splice(index, 1);
  formData.value.paymentPlans = list;
  message.success('删除成功');
}

function handleSubmit() {
  if (!formData.value.customerId) {
    message.warning('请选择客户');
    return;
  }
  if (!formData.value.followSubject) {
    message.warning('请填写跟进主题');
    return;
  }
  if (!formData.value.followContent) {
    message.warning('请填写跟进内容');
    return;
  }
  emit('submit', { ...formData.value });
}

function handleCancel() {
  emit('cancel');
}

// 暴露方法供父组件调用
defineExpose({
  getFormData: () => formData.value,
  resetForm: () => {
    formData.value = {
      customerId: props.customerId || '',
      customerName: props.customerName || '',
      followMethod: 'phone',
      followSubject: '',
      followContent: '',
      followTime: Date.now(),
      customerFeedback: '',
      communicationResult: 'initial_intent',
      unresolvedIssue: '',
      nextFollowPlanTime: Date.now() + 7 * 24 * 60 * 60 * 1000,
      nextFollowGoal: '',
      nextFollowSuggestion: '',
      importance: 'normal',
      hasOpportunity: false,
      planOwner: '',
      planFollowTime: null,
      planFollowMethod: 'phone',
      planSubject: '',
      planPurpose: '',
      planContent: '',
      priority: 'medium',
      reminderTime: null,
      planStatus: 'pending',
      planRemarks: '',
      paymentPlans: [] as FollowupRecordFormData['paymentPlans']
    };
  }
});
</script>

<template>
  <div class="p-4">
    <NForm :model="formData" label-placement="top">
      <!-- 客户和跟进主题 -->
      <div class="grid grid-cols-2 mb-4 gap-4">
        <NFormItem label="客户" required>
          <NSelect
            v-model:value="formData.customerId"
            :options="customerOptions"
            placeholder="请选择客户"
            :disabled="readonly"
            filterable
          />
        </NFormItem>

        <NFormItem label="跟进主题" required>
          <NInput v-model:value="formData.followSubject" placeholder="如：初次电话沟通" :disabled="readonly" />
        </NFormItem>
      </div>

      <NDivider>基本信息</NDivider>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="跟进方式" required>
          <NSelect
            v-model:value="formData.followMethod"
            :options="followupMethodOptions"
            placeholder="请选择"
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="跟进时间" required>
          <NDatePicker
            v-model:value="formData.followTime"
            type="datetime"
            style="width: 100%"
            placeholder="选择时间"
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="跟进内容（详细沟通纪要）" required>
          <NInput
            v-model:value="formData.followContent"
            type="textarea"
            placeholder="请输入详细的跟进内容..."
            :rows="4"
            show-count
            maxlength="2000"
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="客户反馈 / 需求">
          <NInput
            v-model:value="formData.customerFeedback"
            type="textarea"
            placeholder="记录客户的反馈和需求..."
            :rows="4"
            maxlength="500"
            show-count
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="本次沟通结果" required>
          <NSelect
            v-model:value="formData.communicationResult"
            :options="communicationResultOptions"
            placeholder="请选择"
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="本次未解决问题">
          <NInput
            v-model:value="formData.unresolvedIssue"
            placeholder="记录本次未解决的遗留问题"
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <NDivider>下次跟进计划</NDivider>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="计划主题 / 标题">
          <NInput
            v-model:value="formData.planSubject"
            placeholder="如：电话回访确认需求、安排线下演示"
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="下次跟进目标">
          <NInput
            v-model:value="formData.nextFollowGoal"
            placeholder="如：确认采购意向、完成技术对接"
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <div class="grid grid-cols-3 gap-4">
        <NFormItem label="下次跟进建议">
          <NInput
            v-model:value="formData.nextFollowSuggestion"
            placeholder="如：一周后电话回访、下周安排演示"
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="优先级">
          <NSelect
            v-model:value="formData.priority"
            :options="priorityOptions"
            placeholder="请选择"
            clearable
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="计划目的">
          <NSelect
            v-model:value="formData.planPurpose"
            :options="planPurposeOptions"
            placeholder="如：需求确认、报价沟通"
            clearable
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="下次跟进计划时间">
          <NDatePicker
            v-model:value="formData.nextFollowPlanTime"
            type="date"
            style="width: 100%"
            placeholder="选择日期"
            clearable
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="计划负责人">
          <NSelect
            v-model:value="formData.planOwner"
            :options="followupOwnerOptions"
            placeholder="请选择"
            clearable
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <NFormItem label="计划方式">
          <NSelect
            v-model:value="formData.planFollowMethod"
            :options="followupMethodOptions"
            placeholder="请选择"
            clearable
            :disabled="readonly"
          />
        </NFormItem>

        <NFormItem label="提醒时间">
          <NDatePicker
            v-model:value="formData.reminderTime"
            type="datetime"
            style="width: 100%"
            placeholder="提前设置提醒"
            clearable
            :disabled="readonly"
          />
        </NFormItem>
      </div>

      <NFormItem label="重要程度">
        <NSelect
          v-model:value="formData.importance"
          :options="importanceOptions"
          placeholder="请选择"
          :disabled="readonly"
        />
      </NFormItem>

      <NFormItem label="计划内容（准备做什么）">
        <NInput
          v-model:value="formData.planContent"
          type="textarea"
          placeholder="详细描述本次跟进计划的内容和目标..."
          :rows="3"
          maxlength="500"
          :disabled="readonly"
        />
      </NFormItem>

      <NFormItem label="备注">
        <NInput
          v-model:value="formData.remarks"
          type="textarea"
          placeholder="其他备注信息..."
          :rows="2"
          maxlength="500"
          :disabled="readonly"
        />
      </NFormItem>

      <!-- 回款计划 -->
      <PaymentPlanForm
        v-model="formData.paymentPlans"
        :readonly="readonly"
        @open-editor="openPaymentPlanEditor"
        @delete-item="deletePaymentPlan"
      />
    </NForm>

    <!-- 回款计划编辑器弹窗 -->
    <div
      v-if="paymentPlanEditorVisible"
      class="pp-editor-mask"
      role="button"
      tabindex="0"
      @click.self="closePaymentPlanEditor"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <NCard style="width: 560px">
        <template #header>
          {{ paymentPlanEditingIndex !== null ? '编辑回款计划' : '添加回款计划' }}
        </template>

        <NScrollbar style="max-height: 55vh">
          <NForm label-placement="left" label-width="110">
            <NGrid :cols="1" :x-gap="12">
              <NGridItem>
                <NFItem label="计划金额" required>
                  <NInputNumber
                    v-model:value="paymentPlanEditForm.planAmount"
                    :min="0"
                    :precision="2"
                    placeholder="请输入计划回款金额"
                    style="width: 100%"
                  >
                    <template #suffix>元</template>
                  </NInputNumber>
                </NFItem>
              </NGridItem>

              <NGridItem>
                <NFItem label="计划回款日期" required>
                  <NDatePicker
                    v-model:value="paymentPlanEditForm.planDate"
                    type="date"
                    placeholder="选择日期"
                    style="width: 100%"
                    clearable
                  />
                </NFItem>
              </NGridItem>

              <NGridItem>
                <NFItem label="实际回款金额">
                  <NInputNumber
                    v-model:value="paymentPlanEditForm.actualAmount"
                    :min="0"
                    :precision="2"
                    placeholder="留空表示未回款"
                    style="width: 100%"
                  >
                    <template #suffix>元</template>
                  </NInputNumber>
                </NFItem>
              </NGridItem>

              <NGridItem>
                <NFItem label="实际回款日期">
                  <NDatePicker
                    v-model:value="paymentPlanEditForm.actualDate"
                    type="date"
                    placeholder="留空表示未回款"
                    style="width: 100%"
                    clearable
                    :disabled="!paymentPlanEditForm.actualAmount"
                  />
                </NFItem>
              </NGridItem>

              <NGridItem>
                <NFItem label="回款状态">
                  <NSelect
                    v-model:value="paymentPlanEditForm.status"
                    :options="paymentPlanStatusOptions"
                    placeholder="请选择"
                    style="width: 100%"
                  />
                </NFItem>
              </NGridItem>

              <NGridItem>
                <NFItem label="备注">
                  <NInput
                    v-model:value="paymentPlanEditForm.remark"
                    type="textarea"
                    placeholder="备注信息（选填）"
                    :rows="2"
                    maxlength="200"
                    show-count
                  />
                </NFItem>
              </NGridItem>
            </NGrid>
          </NForm>
        </NScrollbar>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="closePaymentPlanEditor">取消</NButton>
            <NButton type="primary" @click="confirmPaymentPlan">确定</NButton>
          </NSpace>
        </template>
      </NCard>
    </div>

    <div class="mt-4 flex justify-end gap-3">
      <NButton @click="handleCancel">{{ readonly ? '关闭' : '取消' }}</NButton>
      <NButton v-if="!readonly" type="primary" @click="handleSubmit">保存</NButton>
    </div>
  </div>
</template>

<style scoped>
.pp-editor-mask {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 9999;
}
</style>
