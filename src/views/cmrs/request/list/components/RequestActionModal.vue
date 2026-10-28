<script setup lang="ts">
/**
 * 办工申请审批弹窗
 *
 * 20261026-chenweihua：否决与驳回必须写意见 —— 只给一个状态而没有理由，
 * 申请人拿到单子也不知道该改什么，只能再来问一遍。
 */
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { CrmApprovalAction } from '@/types/api/cmrs';

interface Props {
  /** 裁决结果 */
  result: CrmApprovalAction;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [remark: string];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

const remark = ref('');

/** 裁决结果对应的标题 */
const TITLE_MAP: Record<CrmApprovalAction, string> = {
  approved: '审批通过',
  rejected: '审批否决',
  returned: '驳回申请'
};

watch(show, () => {
  if (!show.value) return;
  remark.value = '';
});

function handleSubmit(): void {
  if (props.result !== 'approved' && !remark.value.trim()) {
    message.warning('否决或驳回时必须填写意见');
    return;
  }
  emit('submit', remark.value.trim());
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="request-action"
    :title="TITLE_MAP[result]"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="72" size="small">
      <NFormItem label="审批意见" :required="result !== 'approved'">
        <NInput :value="remark" type="textarea" :rows="3" placeholder="选填" @update:value="v => (remark = v)" />
      </NFormItem>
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
.request-action {
  width: 460px;
}
</style>
