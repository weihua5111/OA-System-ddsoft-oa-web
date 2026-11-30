<script setup lang="ts">
/**
 * 客户合并弹窗
 *
 * 20261026-chenweihua：合并是「多对一」—— 目标客户保留，被合并的来源客户记录被并入。
 * 因此必须先明确主客户，且来源里不能再包含主客户自己，否则等于让一条记录把自己并进自己。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { mergeCrmCustomer } from '@/service/api/crms';
import type { CrmCustomer } from '@/types/api/crms';

interface Props {
  show: boolean;
  /** 待合并的客户（页面勾选的全部记录） */
  candidates: CrmCustomer[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);
const targetId = ref<string | null>(null);
const sourceIds = ref<string[]>([]);

const candidateOptions = computed(() =>
  props.candidates.map(customer => ({
    label: `${customer.customerName}（${customer.customerNo}）`,
    value: customer.id
  }))
);

/** 来源候选里剔除主客户 */
const sourceOptions = computed(() => candidateOptions.value.filter(option => option.value !== targetId.value));

watch(
  () => props.show,
  show => {
    if (!show) return;
    targetId.value = props.candidates.length ? props.candidates[0].id : null;
    sourceIds.value = props.candidates.slice(1).map(customer => customer.id);
  }
);

async function handleSubmit(): Promise<void> {
  if (!targetId.value) {
    message.warning('请选择保留的主客户');
    return;
  }
  const sources = sourceIds.value.filter(id => id !== targetId.value);
  if (!sources.length) {
    message.warning('请至少选择一条被合并的客户');
    return;
  }
  submitting.value = true;
  try {
    await mergeCrmCustomer({ targetId: targetId.value, sourceIds: sources });
    message.success('客户已合并');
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
    style="width: 760px; max-height: 85vh"
    title="合并客户"
    @update:show="emit('update:show', $event)"
  >
    <NAlert type="warning" :bordered="false" size="small" class="crm-merge-modal__tip">
      <div class="crm-merge-modal__tip-title">特别提示</div>
      <div>1 、合并后系统只保留目标客户，同时将另一个客户的联系人、商机、订单、附件、销售动态等迁移到目标客户。</div>
      <div>2 、红色字段表示两个客户该字段的值不同。</div>
    </NAlert>
    <NAlert type="info" :bordered="false" size="small" class="crm-merge-modal__tip">
      合并后被选中的来源客户将并入主客户，主客户的资料与跟进记录会被保留。
    </NAlert>
    <NForm class="crm-form-grid" label-placement="left" :show-feedback="false">
      <NFormItem label="保留的主客户" required>
        <NSelect
          :value="targetId"
          :options="candidateOptions"
          placeholder="请选择主客户"
          @update:value="v => (targetId = v)"
        />
      </NFormItem>
      <NFormItem label="被合并的客户" required>
        <NSelect
          :value="sourceIds"
          :options="sourceOptions"
          multiple
          placeholder="请选择被合并的客户"
          @update:value="v => (sourceIds = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确认合并</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-merge-modal__tip {
  margin-bottom: 12px;
}

.crm-merge-modal__tip-title {
  font-weight: 600;
  margin-bottom: 4px;
}
</style>
