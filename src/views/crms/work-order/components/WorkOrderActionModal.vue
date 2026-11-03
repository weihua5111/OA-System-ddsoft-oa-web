<script setup lang="ts">
/**
 * 工单处理弹窗（完结 / 退回共用）
 *
 * 20261026-chenweihua：处理结果必填 ——
 * 工单完结后是售后追溯的唯一凭据，只留一个「已完结」而不写怎么处理的，
 * 客户再来问时没人能回答；退回不写原因，处理人也不知道要改什么。
 *
 * 20261030-chenweihua：退回态按原型《工单详情_待处理_》的「退回工单」弹窗补上
 * 「退回原因：」与「退回到人员：」两栏 —— 原型的原因栏是必填项，人员栏默认带出工单发起人。
 */
import { ref, watch } from 'vue';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 动作类型：完结 / 退回 */
  mode: 'finish' | 'return';
  /** 提交中 */
  submitting: boolean;
  /** 人员下拉（退回工单的「退回到人员：」用） */
  userOptions?: CrmPickerOption[];
  /** 默认退回目标（工单发起人） */
  defaultTargetUserId?: string;
}

const props = withDefaults(defineProps<Props>(), {
  userOptions: () => [],
  defaultTargetUserId: ''
});

const emit = defineEmits<{
  /** 提交处理内容 */
  submit: [payload: { content: string; targetUserId?: string }];
}>();

const show = defineModel<boolean>('show', { required: true });

const content = ref('');
/** 退回到人员 */
const targetUserId = ref<string | null>(null);

watch(show, () => {
  if (!show.value) return;
  content.value = '';
  targetUserId.value = props.defaultTargetUserId || null;
});

function handleSubmit(): void {
  if (!content.value.trim()) return;
  emit('submit', { content: content.value.trim(), targetUserId: targetUserId.value ?? undefined });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="work-order-action"
    :title="mode === 'finish' ? '完结工单' : '退回工单'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem :label="mode === 'finish' ? '处理结果' : '退回原因：'" required>
        <NInput
          :value="content"
          type="textarea"
          :rows="4"
          :placeholder="mode === 'finish' ? '说明处理过程与结果' : '说明需要补充或修正的内容'"
          @update:value="v => (content = v)"
        />
      </NFormItem>
      <NFormItem v-if="mode === 'return'" label="退回到人员：">
        <NSelect
          :value="targetUserId"
          :options="props.userOptions"
          filterable
          clearable
          placeholder="选择退回人员"
          @update:value="v => (targetUserId = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.work-order-action :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
