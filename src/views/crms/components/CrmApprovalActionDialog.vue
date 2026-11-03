<script setup lang="ts">
/**
 * 审批动作弹窗（通过 / 否决 / 驳回 / 转他人）
 *
 * 20261029-chenweihua：
 * 原型里这四个弹窗各有各的文案与提示语，硬凑成一个表单就会丢掉
 * 「否决订单，需要填写否决原因」「注：审批完成后，将自动通知到所选人员」这类提示 ——
 * 所以这里按 action 分支渲染，各自保留原文。
 *
 * <p><b>字段用不同的键</b>：通过要的是「通知人员 + 备注信息」，
 * 否决要的是「否决原因」，转交要的是「转交原因 + 接收人」。
 * 统一成 remark 会让「驳回」也弹一个「备注信息」，与原型不符。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NInput, NModal, NSelect, NSpace } from 'naive-ui';
import type { CrmApprovalAction } from '@/types/api/crms';

interface Props {
  show: boolean;
  /** 通过 / 否决 / 驳回 / 转他人审批 */
  action: CrmApprovalAction | 'transfer';
  submitting?: boolean;
  /** 人员选择器的选项 */
  personOptions?: { label: string; value: string }[];
}

const props = withDefaults(defineProps<Props>(), {
  submitting: false,
  personOptions: () => []
});

const emit = defineEmits<{
  'update:show': [value: boolean];
  submit: [payload: { remark: string; notifyUsers: string[]; approverId: string }];
}>();

const remark = ref('');
const notifyUsers = ref<string[]>([]);
const approverId = ref<string | null>(null);

const title = computed(() => {
  switch (props.action) {
    case 'approved':
      return '审批通过';
    case 'rejected':
      return '审批否决';
    case 'returned':
      return '驳回审批';
    case 'transfer':
      return '转他人审批';
    default:
      return '审批';
  }
});

/** 原因输入框的标签与占位文案，四种动作各不相同 */
const remarkLabel = computed(() => {
  switch (props.action) {
    case 'rejected':
      return '请填写否决订单原因';
    case 'returned':
      return '请填写驳回审批原因';
    case 'transfer':
      return '转交原因：';
    default:
      return '备注信息：';
  }
});

const remarkPlaceholder = computed(() => {
  switch (props.action) {
    case 'rejected':
      return '请填写否决订单原因';
    case 'returned':
      return '请填写驳回审批原因';
    default:
      return '请输入备注信息';
  }
});

/** 弹窗底部的提示语 */
const hint = computed(() => {
  switch (props.action) {
    case 'approved':
      return '注：审批完成后，将自动通知到所选人员。';
    case 'rejected':
      return '否决订单，需要填写否决原因';
    case 'returned':
      return '驳回已通过的记录，需要填写驳回原因';
    default:
      return '';
  }
});

/** 通过动作要选通知人员；转交动作要选接收人 */
const showNotify = computed(() => props.action === 'approved');
const showApprover = computed(() => props.action === 'transfer');

watch(
  () => props.show,
  value => {
    if (value) return;
    remark.value = '';
    notifyUsers.value = [];
    approverId.value = null;
  }
);

function handleCancel(): void {
  emit('update:show', false);
}

function handleConfirm(): void {
  emit('submit', {
    remark: remark.value,
    notifyUsers: notifyUsers.value,
    approverId: approverId.value ?? ''
  });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="title"
    class="crm-approval-action"
    :style="{ width: '520px', maxHeight: '85vh' }"
    @update:show="v => emit('update:show', v)"
  >
    <NSpace vertical :size="12">
      <NSpace v-if="showNotify" vertical :size="4">
        <span>通知人员：</span>
        <NSelect :value="notifyUsers" multiple filterable clearable :options="personOptions" placeholder="选择人员" />
      </NSpace>
      <NSpace v-if="showApprover" vertical :size="4">
        <span>选择人员：</span>
        <NSelect
          :value="approverId"
          filterable
          clearable
          :options="personOptions"
          placeholder="选择人员"
          @update:value="v => (approverId = v)"
        />
      </NSpace>
      <NSpace vertical :size="4">
        <span>{{ remarkLabel }}</span>
        <NInput
          :value="remark"
          type="textarea"
          :placeholder="remarkPlaceholder"
          :maxlength="300"
          show-count
          :autosize="{ minRows: 3, maxRows: 6 }"
          @update:value="v => (remark = v)"
        />
      </NSpace>
      <NAlert v-if="hint" type="info" :bordered="false" size="small">{{ hint }}</NAlert>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-approval-action {
  width: 520px;
}
</style>
