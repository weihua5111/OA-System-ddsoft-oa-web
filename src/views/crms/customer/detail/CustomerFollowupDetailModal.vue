<script setup lang="ts">
/**
 * 客户详情 · 跟进详情弹窗
 *
 * 20261029-chenweihua：原型的「跟进详情」面板里除了跟进本身，
 * 还有参与人员、评论数量、相关附件三块信息 ——
 * 参与人员与评论数量后端还没有字段，保留字段位并显示「—」/「0条」。
 */
import { computed, ref } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { crmFollowupApi } from '@/service/api/crms';
import { CRM_BIZ_TYPE_LABEL, CRM_FOLLOW_TYPE_LABEL } from '@/types/api/crms';
import { formatCrmDateTime, formatCrmText } from '@/views/crms/utils/format';
import type { CrmFollowup } from '@/types/api/crms';

interface Props {
  show: boolean;
  /** 当前跟进记录 */
  followup: CrmFollowup | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  saved: [];
}>();

const message = useMessage();
const dialog = useDialog();
const removing = ref(false);

const followTypeLabel = computed(() =>
  props.followup ? (CRM_FOLLOW_TYPE_LABEL[props.followup.followType] ?? props.followup.followType) : '—'
);

const bizLabel = computed(() =>
  props.followup ? (CRM_BIZ_TYPE_LABEL[props.followup.bizType] ?? props.followup.bizType) : '—'
);

/** 评论数量：后端还没有跟进评论表，显示 0 条而不是编一个数 */
const commentCount = computed(() => 0);

/** 删除跟进 */
function handleRemove(): void {
  const target = props.followup;
  if (!target) return;
  dialog.warning({
    title: '确认提示',
    content: '是否确定删除对应的记录？',
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      removing.value = true;
      try {
        await crmFollowupApi.remove(target.id);
        message.success('跟进记录已删除');
        emit('saved');
        emit('update:show', false);
      } catch {
        // 20261029-chenweihua：请求层已冒泡。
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
    style="width: 640px; max-height: 85vh"
    title="跟进详情"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NDescriptions :column="2" bordered size="small" label-placement="left">
      <NDescriptionsItem label="跟进类型：">{{ bizLabel }}</NDescriptionsItem>
      <NDescriptionsItem label="跟进方式：">{{ followTypeLabel }}</NDescriptionsItem>
      <NDescriptionsItem label="跟进时间：">{{ formatCrmDateTime(followup?.followTime) }}</NDescriptionsItem>
      <NDescriptionsItem label="创建时间：">{{ formatCrmDateTime(followup?.createTime) }}</NDescriptionsItem>
      <NDescriptionsItem label="关联客户：">{{ formatCrmText(followup?.bizName) }}</NDescriptionsItem>
      <NDescriptionsItem label="客户状态：">—</NDescriptionsItem>
      <NDescriptionsItem label="跟进描述：" :span="2">{{ formatCrmText(followup?.content) }}</NDescriptionsItem>
      <NDescriptionsItem label="参与人员：">
        {{ formatCrmText(followup?.creatorName) }}
      </NDescriptionsItem>
      <NDescriptionsItem label="评论数量：">{{ commentCount }}条</NDescriptionsItem>
      <NDescriptionsItem label="相关附件：" :span="2">
        <NSpace v-if="followup?.attachments?.length" :size="6">
          <NTag v-for="file in followup.attachments" :key="file.id" size="small">{{ file.name }}</NTag>
        </NSpace>
        <NText v-else depth="3">附件名称1.docx</NText>
      </NDescriptionsItem>
    </NDescriptions>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton :loading="removing" @click="handleRemove">删除跟进</NButton>
        <NButton type="primary" @click="emit('update:show', false)">编辑跟进</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
