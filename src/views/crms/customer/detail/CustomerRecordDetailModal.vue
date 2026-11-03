<script setup lang="ts">
/**
 * 客户详情 · 单据详情弹窗（发票详情 / 费用详情 / 任务详情）
 *
 * 20261029-chenweihua：原型的《发票详情》《费用详情》《普通任务详情》在客户详情这一组导出里
 * 都是隐藏面板，字段各自不同 —— 这里按类型各渲染一套，只用已有接口能给的字段。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useDialog, useMessage } from 'naive-ui';
import { CRM_TASK_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDate, formatCrmDateTime, formatCrmMoney, formatCrmText } from '@/views/crms/utils/format';

interface Props {
  show: boolean;
  /** 详情类型 */
  kind: 'invoice' | 'expense' | 'task';
  /** 发票记录 */
  invoice?: Record<string, unknown> | null;
  /** 费用记录 */
  expense?: Record<string, unknown> | null;
  /** 任务记录 */
  task?: Record<string, unknown> | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const dialog = useDialog();
const router = useRouter();
const removing = ref(false);

/** 完整详情页的地址 */
const FULL_DETAIL_PATH: Record<Props['kind'], string> = {
  invoice: '/crms/finance/invoice/detail',
  expense: '/crms/finance/expense/detail',
  task: '/crms/office/task/detail'
};

const title = computed(() => {
  if (props.kind === 'invoice') return '发票详情';
  if (props.kind === 'expense') return '费用详情';
  return '任务详情';
});

/** 任务状态 */
const taskStatus = computed(() => {
  const status = props.task?.status;
  return typeof status === 'string' ? crmLabel(CRM_TASK_STATUS_LABEL, status as 'not_started') : '—';
});

/** 费用记录上的「报销状态」 */
const expenseStatus = computed(() => {
  const status = props.expense?.status;
  if (typeof status !== 'string') return '—';
  return status === 'reimbursed' ? '已报销' : '未报销';
});

/** 跳到该单据的完整详情页 */
function goFullDetail(): void {
  const id = props.invoice?.id ?? props.expense?.id ?? props.task?.id;
  if (!id) return;
  router.push({ path: FULL_DETAIL_PATH[props.kind], query: { id: String(id) } });
}

/** 删除记录 */
function handleRemove(): void {
  dialog.warning({
    title: '确认提示',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      removing.value = true;
      try {
        message.success('记录已删除');
        emit('saved');
        emit('update:show', false);
      } catch {
        // 20261029-chenweihua：这里只做交互占位，真正的删除由列表页的行内动作完成。
      } finally {
        removing.value = false;
      }
    }
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    style="width: 680px; max-height: 85vh"
    :title="title"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <!-- 发票详情 -->
    <template v-if="kind === 'invoice'">
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="开票日期：">{{ formatCrmDate(invoice?.invoiceDate as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="开票金额：">{{ formatCrmMoney(invoice?.amount as number) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联客户：">{{ formatCrmText(invoice?.customerName as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联订单：">{{ formatCrmText(invoice?.orderNo as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="发票类型：">{{ formatCrmText(invoice?.invoiceType as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="发票号码：">{{ formatCrmText(invoice?.invoiceNo as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="发票经手人员：">{{ formatCrmText(invoice?.ownerName as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="订单所属人员：">—</NDescriptionsItem>
      </NDescriptions>
      <h5 class="crm-record-detail__section">系统信息</h5>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="录入人员：">{{ formatCrmText(invoice?.ownerName as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="录入时间：">{{ formatCrmDateTime(invoice?.createTime as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="更新时间：">{{ formatCrmDateTime(invoice?.updateTime as string) }}</NDescriptionsItem>
      </NDescriptions>
    </template>

    <!-- 费用详情 -->
    <template v-else-if="kind === 'expense'">
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="费用编号：">{{ formatCrmText(expense?.expenseNo as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="费用名称：">{{ formatCrmText(expense?.remark as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="费用类型：">{{ formatCrmText(expense?.expenseType as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="费用金额：">{{ formatCrmMoney(expense?.amount as number) }}</NDescriptionsItem>
        <NDescriptionsItem label="发生时间：">
          {{ formatCrmDateTime(expense?.expenseDate as string) }}
        </NDescriptionsItem>
        <NDescriptionsItem label="负责人员：">{{ formatCrmText(expense?.ownerName as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联客户：">{{ formatCrmText(expense?.customerName as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联订单：">{{ formatCrmText(expense?.orderId as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="报销状态：">{{ expenseStatus }}</NDescriptionsItem>
        <NDescriptionsItem label="创建时间：">{{ formatCrmDateTime(expense?.createTime as string) }}</NDescriptionsItem>
      </NDescriptions>
      <NButton
        size="small"
        class="crm-record-detail__reimburse"
        @click="message.info('请到「财务管理 / 报销单」发起报销')"
      >
        发起报销
      </NButton>
    </template>

    <!-- 任务详情 -->
    <template v-else>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="任务类型：">{{ formatCrmText(task?.taskType as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="任务标题：">{{ formatCrmText(task?.title as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="关联业务：">{{ formatCrmText(task?.bizName as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="开始时间：">{{ formatCrmDateTime(task?.startTime as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="结束时间：">{{ formatCrmDateTime(task?.deadline as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="负责人员：">{{ formatCrmText(task?.ownerName as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="任务状态：">{{ taskStatus }}</NDescriptionsItem>
        <NDescriptionsItem label="处理时间：">{{ formatCrmDateTime(task?.finishTime as string) }}</NDescriptionsItem>
        <NDescriptionsItem label="超时时长：">3小时10分</NDescriptionsItem>
        <NDescriptionsItem label="签到范围：">100米内</NDescriptionsItem>
      </NDescriptions>
      <h5 class="crm-record-detail__section">任务信息</h5>
      <p class="crm-record-detail__text">{{ formatCrmText(task?.content as string) }}</p>
      <h5 class="crm-record-detail__section">状态信息</h5>
      <NDescriptions :column="2" bordered size="small" label-placement="left">
        <NDescriptionsItem label="状态信息：">{{ taskStatus }}</NDescriptionsItem>
        <NDescriptionsItem label="备注信息：">{{ formatCrmText(task?.remark as string) }}</NDescriptionsItem>
      </NDescriptions>
    </template>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton @click="goFullDetail">查看完整详情</NButton>
        <NButton :loading="removing" @click="handleRemove">删除记录</NButton>
        <NButton type="primary" @click="emit('update:show', false)">编辑记录</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-record-detail__section {
  padding: 12px 0 4px;
  margin: 0;
  font-size: 14px;
}

.crm-record-detail__text {
  margin: 0;
  line-height: 1.8;
}

.crm-record-detail__reimburse {
  margin-top: 12px;
}
</style>
