<script setup lang="ts">
/**
 * 群发任务详情（只读）
 *
 * 20261027-chenweihua：原型《短信群发》《邮件群发》行内有「详情」，但原型里
 * 详情是跳到另一个页面的；本仓群发任务还没有详情页，这里用只读弹窗承载，
 * 等后端补了详情页再换成路由跳转。
 */
import { NDescriptions, NDescriptionsItem, NModal, NTag } from 'naive-ui';
import { CRM_MASS_SEND_STATUS_LABEL } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmNumber, formatCrmText } from '@/views/crms/utils/format';
import type { MassSendRow } from '@/views/crms/marketing/massSend';

interface Props {
  show: boolean;
  task: MassSendRow | null;
  /** 内容列的表头文案（短信内容 / 邮件标题） */
  contentLabel: string;
  /** 数量列的表头文案（短信条数 / 邮件数量） */
  countLabel: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
}>();
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    title="群发任务详情"
    style="width: 620px; max-height: 85vh"
    @update:show="v => emit('update:show', v)"
  >
    <NDescriptions v-if="props.task" label-placement="left" :column="2" size="small" bordered>
      <NDescriptionsItem label="任务编号">{{ formatCrmText(props.task.taskNo) }}</NDescriptionsItem>
      <NDescriptionsItem label="任务名称">{{ formatCrmText(props.task.taskName) }}</NDescriptionsItem>
      <NDescriptionsItem :label="props.contentLabel" :span="2">
        {{ formatCrmText(props.task.content) }}
      </NDescriptionsItem>
      <NDescriptionsItem label="发送人员">{{ formatCrmText(props.task.creatorName) }}</NDescriptionsItem>
      <NDescriptionsItem label="群发状态">
        <NTag size="small" :bordered="false">
          {{ crmLabel(CRM_MASS_SEND_STATUS_LABEL, props.task.status) }}
        </NTag>
      </NDescriptionsItem>
      <NDescriptionsItem :label="props.countLabel">{{ formatCrmNumber(props.task.targetCount) }}</NDescriptionsItem>
      <NDescriptionsItem label="已发送">{{ formatCrmNumber(props.task.sentCount) }}</NDescriptionsItem>
      <NDescriptionsItem label="到达">{{ formatCrmNumber(props.task.arriveCount) }}</NDescriptionsItem>
      <NDescriptionsItem label="提交时间">{{ formatCrmDateTime(props.task.createTime) }}</NDescriptionsItem>
      <NDescriptionsItem label="发送时间">{{ formatCrmDateTime(props.task.sendTime) }}</NDescriptionsItem>
      <NDescriptionsItem label="审核人">{{ formatCrmText(props.task.auditUserName) }}</NDescriptionsItem>
      <NDescriptionsItem label="审核时间">{{ formatCrmDateTime(props.task.auditTime) }}</NDescriptionsItem>
      <NDescriptionsItem label="备注" :span="2">{{ formatCrmText(props.task.remark) }}</NDescriptionsItem>
    </NDescriptions>
  </NModal>
</template>
