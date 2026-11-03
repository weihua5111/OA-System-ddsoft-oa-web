<script setup lang="ts">
/**
 * 订单详情 · 跟进详情弹窗
 *
 * 20261029-chenweihua：原型的「跟进详情」面板给了跟进类型 / 跟进方式 / 跟进描述 /
 * 相关附件 / 评论数量，以及「编辑跟进 / 删除跟进」两个动作。
 * 后端没有评论表（进度总表 BP-04），评论条数与评论人给不了 ——
 * 这里如实说明，并注明原型示例的取值，不编一条评论出来。
 */
import { computed } from 'vue';
import { NAlert, NButton, NSpace } from 'naive-ui';
import { CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import type { CrmFollowup } from '@/types/api/crms';
import { crmLabel } from '@/views/crms/utils/dict';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { OrderModalSpec } from '../detailTypes';
import OrderFieldModal from './OrderFieldModal.vue';

interface Props {
  /** 是否显示 */
  show: boolean;
  /** 当前跟进记录 */
  followup: CrmFollowup | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 编辑跟进 */
  edit: [followupId: string];
  /** 删除跟进 */
  remove: [followupId: string];
}>();

/** 附件名（原型示例：附件名称1.docx） */
const attachmentNames = computed(() => (props.followup?.attachments ?? []).map(item => item.name).join('、'));

/** 弹窗字段定义 */
const spec = computed<OrderModalSpec>(() => ({
  title: '跟进详情',
  submitText: '确定',
  fields: [
    { key: 'followType', label: '跟进类型：', control: 'readonly' },
    { key: 'followWay', label: '跟进方式：', control: 'readonly' },
    { key: 'description', label: '跟进描述：', control: 'readonly' },
    { key: 'content', label: '跟进内容：', control: 'readonly' },
    { key: 'followTime', label: '跟进时间：', control: 'readonly' },
    { key: 'attachment', label: '相关附件：', control: 'readonly' },
    { key: 'commentCount', label: '评论数量：', control: 'readonly' }
  ]
}));

/** 字段的当前值 */
const values = computed(() => {
  const row = props.followup;
  return {
    followType: crmLabel(CRM_FOLLOW_TYPE_LABEL, row?.followType),
    followWay: formatCrmText(row?.nextContent),
    description: formatCrmText(row?.content),
    content: formatCrmText(row?.content),
    followTime: formatCrmDateTime(row?.followTime),
    attachment: attachmentNames.value || '—',
    commentCount: '—'
  };
});
</script>

<template>
  <OrderFieldModal
    :show="props.show"
    :spec="spec"
    :initial-values="values"
    readonly
    @update:show="v => emit('update:show', v)"
  >
    <template #extra>
      <NAlert type="info" :bordered="false" size="small" class="order-followup-detail__tip">
        后端暂无评论表（进度总表
        BP-04），评论条数与评论人接入后展示。原型示例：评论(3)、赵小刚、李小明、李小红、附件名称1.docx、与客户沟通报价事宜。
      </NAlert>
      <NSpace justify="end" :size="8" class="order-followup-detail__actions">
        <NButton size="small" @click="emit('edit', props.followup?.id ?? '')">编辑跟进</NButton>
        <NButton size="small" type="error" @click="emit('remove', props.followup?.id ?? '')">删除跟进</NButton>
      </NSpace>
    </template>
  </OrderFieldModal>
</template>

<style scoped>
.order-followup-detail__tip {
  margin-top: 8px;
}

.order-followup-detail__actions {
  margin-top: 12px;
}
</style>
