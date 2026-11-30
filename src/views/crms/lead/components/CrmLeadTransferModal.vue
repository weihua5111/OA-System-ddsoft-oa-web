<script setup lang="ts">
/**
 * 销售线索转移弹窗
 *
 * 20261026-chenweihua：线索转移复用客户转移的入参形状（契约里两者都是 ownerId/ownerName/deptId/deptName/reason），
 * 但走的是各自的接口 /crm/lead/{id}/transfer，不能互相替换。
 */
import { ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { transferCrmLead } from '@/service/api/crms';
import { useCrmUserOptions } from '@/views/crms/customer/components/useCrmUserOptions';
import type { CrmLead } from '@/types/api/crms';

interface Props {
  show: boolean;
  lead?: CrmLead | null;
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
  if (!props.lead?.id) return;
  if (!ownerId.value) {
    message.warning('请选择新的负责人');
    return;
  }
  const option = userOptions.value.find(item => item.value === ownerId.value);
  submitting.value = true;
  try {
    await transferCrmLead(props.lead.id, {
      ownerId: ownerId.value,
      ownerName: option?.name ?? null,
      deptId: option?.deptId ?? null,
      deptName: option?.deptName ?? null,
      reason: reason.value.trim() || null
    });
    message.success('线索已转移');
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
    title="转移线索"
    @update:show="emit('update:show', $event)"
  >
    <NForm class="crm-form-grid" label-placement="left" :show-feedback="false">
      <NFormItem label="线索">
        <NInput :value="lead?.leadName ?? ''" readonly />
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
        <NInput :value="reason" type="textarea" :rows="3" placeholder="交接说明" @update:value="v => (reason = v)" />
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
