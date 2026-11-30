<script setup lang="ts">
/**
 * 客户转移弹窗
 *
 * 20261026-chenweihua：转移要把负责人姓名与部门一起带上（契约 §4.1 的 transfer 入参），
 * 所以这里存的是用户选项对象而不是单纯的 id —— 只传 id 的话后端落库后负责人列会是空的。
 */
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { transferCrmCustomer } from '@/service/api/crms';
import type { CrmCustomer } from '@/types/api/crms';
import { useCrmUserOptions } from './useCrmUserOptions';

interface Props {
  show: boolean;
  customer?: CrmCustomer | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

const message = useMessage();
const { options: userOptions, loading: userLoading, failed: userFailed, load: loadUsers } = useCrmUserOptions();

const submitting = ref(false);
const ownerId = ref<string | null>(null);
const reason = ref<string>('');

watch(
  () => props.show,
  show => {
    if (!show) return;
    ownerId.value = null;
    reason.value = '';
    loadUsers().catch(() => undefined);
  }
);

async function handleSubmit(): Promise<void> {
  if (!props.customer?.id) return;
  if (!ownerId.value) {
    message.warning('请选择新的负责人');
    return;
  }
  const option = userOptions.value.find(item => item.value === ownerId.value);
  submitting.value = true;
  try {
    await transferCrmCustomer(props.customer.id, {
      ownerId: ownerId.value,
      ownerName: option?.name ?? null,
      deptId: option?.deptId ?? null,
      deptName: option?.deptName ?? null,
      reason: reason.value.trim() || null
    });
    message.success('客户已转移');
    emit('saved');
    emit('update:show', false);
  } catch {
    // 20261026-chenweihua：请求层已把失败冒到全局提示，这里不重复弹一次。
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <NModal
    preset="card"
    :show="show"
    :mask-closable="false"
    style="width: 960px; max-height: 85vh"
    title="转移客户"
    @update:show="emit('update:show', $event)"
  >
    <NForm class="crm-form-grid" label-placement="left" :show-feedback="false">
      <NFormItem label="客户">
        <NInput :value="customer?.customerName ?? ''" readonly />
      </NFormItem>
      <NFormItem label="新负责人" required>
        <NSelect
          :value="ownerId"
          :options="userOptions"
          :loading="userLoading"
          filterable
          placeholder="请选择负责人"
          @update:value="v => (ownerId = v)"
        />
      </NFormItem>
      <NFormItem label="转移原因">
        <NInput
          :value="reason"
          type="textarea"
          :rows="3"
          placeholder="交接说明，便于后续追溯"
          @update:value="v => (reason = v)"
        />
      </NFormItem>
      <NAlert v-if="userFailed" type="warning" :bordered="false" size="small">
        人员列表加载失败，暂时无法选择负责人，请稍后重试。
      </NAlert>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确认转移</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
