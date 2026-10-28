<script setup lang="ts">
/**
 * 客户批量编辑弹窗
 *
 * 20261026-chenweihua：批量接口的入参是 { ids, patch }，patch 只带「用户真正改过的字段」——
 * 把没动过的字段也塞进去会覆盖掉每条记录原本不同的值（比如把不同星级的客户刷成同一个值）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { batchUpdateCrmCustomer } from '@/service/api/cmrs';
import type { CrmCustomerBase, CrmCustomerSource, CrmCustomerStatus, CrmCustomerType } from '@/types/api/cmrs';
import {
  CRM_CUSTOMER_LEVEL_OPTIONS,
  CRM_CUSTOMER_SOURCE_OPTIONS,
  CRM_CUSTOMER_STATUS_OPTIONS,
  CRM_CUSTOMER_TYPE_OPTIONS
} from './customerFilters';

interface Props {
  show: boolean;
  ids: string[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

const message = useMessage();
const submitting = ref(false);

const form = reactive({
  customerType: null as CrmCustomerType | null,
  status: null as CrmCustomerStatus | null,
  source: null as CrmCustomerSource | null,
  level: null as string | null,
  industry: '',
  remark: ''
});

watch(
  () => props.show,
  show => {
    if (!show) return;
    form.customerType = null;
    form.status = null;
    form.source = null;
    form.level = null;
    form.industry = '';
    form.remark = '';
  }
);

/** 只提交用户动过的字段 */
const patch = computed<Partial<CrmCustomerBase>>(() => {
  const result: Partial<CrmCustomerBase> = {};
  if (form.customerType) result.customerType = form.customerType;
  if (form.status) result.status = form.status;
  if (form.source) result.source = form.source;
  if (form.level) result.level = Number(form.level);
  if (form.industry.trim()) result.industry = form.industry.trim();
  if (form.remark.trim()) result.remark = form.remark.trim();
  return result;
});

function onTypeChange(value: string | null): void {
  form.customerType = value as CrmCustomerType | null;
}

function onStatusChange(value: string | null): void {
  form.status = value as CrmCustomerStatus | null;
}

function onSourceChange(value: string | null): void {
  form.source = value as CrmCustomerSource | null;
}

async function handleSubmit(): Promise<void> {
  if (!props.ids.length) {
    message.warning('请先勾选要批量编辑的客户');
    return;
  }
  if (!Object.keys(patch.value).length) {
    message.warning('请至少修改一个字段');
    return;
  }
  submitting.value = true;
  try {
    await batchUpdateCrmCustomer({ ids: props.ids, patch: patch.value });
    message.success('批量编辑已提交');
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
    :show="show"
    :mask-closable="false"
    style="width: 520px"
    title="批量编辑客户"
    @update:show="emit('update:show', $event)"
  >
    <NAlert type="info" :bordered="false" size="small" class="crm-batch-modal__tip">
      已选 {{ ids.length }} 条记录；留空的字段不会被提交，避免覆盖每条记录原本不同的值。
    </NAlert>
    <NForm label-placement="top" :show-feedback="false">
      <NFormItem label="客户类型">
        <NSelect
          :value="form.customerType"
          :options="CRM_CUSTOMER_TYPE_OPTIONS"
          clearable
          @update:value="onTypeChange"
        />
      </NFormItem>
      <NFormItem label="客户状态">
        <NSelect :value="form.status" :options="CRM_CUSTOMER_STATUS_OPTIONS" clearable @update:value="onStatusChange" />
      </NFormItem>
      <NFormItem label="客户来源">
        <NSelect :value="form.source" :options="CRM_CUSTOMER_SOURCE_OPTIONS" clearable @update:value="onSourceChange" />
      </NFormItem>
      <NFormItem label="客户星级">
        <NSelect
          :value="form.level"
          :options="CRM_CUSTOMER_LEVEL_OPTIONS"
          clearable
          placeholder="不修改"
          @update:value="v => (form.level = v)"
        />
      </NFormItem>
      <NFormItem label="所属行业">
        <NInput :value="form.industry" placeholder="留空不修改" @update:value="v => (form.industry = v)" />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="2"
          placeholder="留空不修改"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确认修改</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-batch-modal__tip {
  margin-bottom: 12px;
}
</style>
