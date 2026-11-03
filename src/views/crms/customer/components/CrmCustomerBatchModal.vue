<script setup lang="ts">
/**
 * 客户批量编辑弹窗（原型《批量编辑》）
 *
 * 20261029-chenweihua：原型是**两段式**的 ——
 * 左段「可批量编辑的字段」先勾要改哪些字段，右段「字段编辑区域」才出现这些字段的输入位。
 * 一段式（一上来就是一堆输入框）会让用户在一个字段上白填半天，最后发现这个字段不能批量改。
 *
 * 20261029-chenweihua：批量接口的入参是 { ids, patch }，patch 只带「用户真正改过的字段」——
 * 把没动过的字段也塞进去会覆盖掉每条记录原本不同的值（比如把不同星级的客户刷成同一个值）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { NCheckbox, NCheckboxGroup, NInput, NModal, NSelect, NSpace, NText, useMessage } from 'naive-ui';
import { batchUpdateCrmCustomer } from '@/service/api/crms';
import type { CrmCustomerBase, CrmCustomerSource, CrmCustomerType } from '@/types/api/crms';
import { CRM_CUSTOMER_SOURCE_OPTIONS, CRM_CUSTOMER_TYPE_OPTIONS } from './customerFilters';

interface Props {
  show: boolean;
  ids: string[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [boolean];
  saved: [];
}>();

/** 可批量编辑的字段（原型「可批量编辑的字段」清单） */
const EDITABLE_FIELDS: { label: string; value: string }[] = [
  { label: '客户类型', value: 'customerType' },
  { label: '所属行业', value: 'industry' },
  { label: '客户来源', value: 'source' },
  { label: '详细地区', value: 'address' },
  { label: '企业规模', value: 'scale' },
  { label: '所在地区', value: 'city' }
];

const message = useMessage();
const submitting = ref(false);

/** 勾选了要批量编辑的字段 */
const editableFields = ref<string[]>(['customerType', 'industry', 'source']);

const form = reactive({
  customerType: null as CrmCustomerType | null,
  source: null as CrmCustomerSource | null,
  industry: '',
  address: '',
  scale: '',
  city: ''
});

watch(
  () => props.show,
  show => {
    if (!show) return;
    editableFields.value = ['customerType', 'industry', 'source'];
    form.customerType = null;
    form.source = null;
    form.industry = '';
    form.address = '';
    form.scale = '';
    form.city = '';
  }
);

/** 勾了哪个字段 */
function enabled(field: string): boolean {
  return editableFields.value.includes(field);
}

/** 只提交用户动过的字段 */
const patch = computed<Partial<CrmCustomerBase>>(() => {
  const result: Partial<CrmCustomerBase> = {};
  if (enabled('customerType') && form.customerType) result.customerType = form.customerType;
  if (enabled('source') && form.source) result.source = form.source;
  if (enabled('industry') && form.industry.trim()) result.industry = form.industry.trim();
  if (enabled('address') && form.address.trim()) result.address = form.address.trim();
  if (enabled('scale') && form.scale.trim()) result.scale = form.scale.trim();
  if (enabled('city') && form.city.trim()) result.city = form.city.trim();
  return result;
});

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
    preset="card"
    :show="props.show"
    :mask-closable="false"
    style="width: 640px; max-height: 85vh"
    title="批量编辑"
    @update:show="emit('update:show', $event)"
  >
    <div class="crm-batch-modal">
      <!-- 左段：可批量编辑的字段 -->
      <section class="crm-batch-modal__pick">
        <h4 class="crm-batch-modal__title">可批量编辑的字段</h4>
        <NCheckboxGroup :value="editableFields" @update:value="v => (editableFields = v as string[])">
          <NSpace vertical :size="6">
            <NCheckbox v-for="field in EDITABLE_FIELDS" :key="field.value" :value="field.value">
              {{ field.label }}
            </NCheckbox>
          </NSpace>
        </NCheckboxGroup>
        <NText depth="3" class="crm-batch-modal__tip">
          已选 {{ ids.length }} 条记录；左段勾中的字段才会在右段出现，留空的字段不会被提交。
        </NText>
      </section>

      <!-- 右段：字段编辑区域 -->
      <section class="crm-batch-modal__edit">
        <h4 class="crm-batch-modal__title">字段编辑区域</h4>

        <div v-if="enabled('customerType')" class="crm-batch-modal__row">
          <span class="crm-batch-modal__label">客户类型：</span>
          <NSelect
            :value="form.customerType"
            :options="CRM_CUSTOMER_TYPE_OPTIONS"
            clearable
            placeholder="请选择"
            @update:value="v => (form.customerType = v as CrmCustomerType | null)"
          />
        </div>

        <div v-if="enabled('industry')" class="crm-batch-modal__row">
          <span class="crm-batch-modal__label">所属行业</span>
          <NInput :value="form.industry" placeholder="选择行业" @update:value="v => (form.industry = v)" />
        </div>

        <div v-if="enabled('source')" class="crm-batch-modal__row">
          <span class="crm-batch-modal__label">客户来源：</span>
          <NSelect
            :value="form.source"
            :options="CRM_CUSTOMER_SOURCE_OPTIONS"
            clearable
            placeholder="请选择"
            @update:value="v => (form.source = v as CrmCustomerSource | null)"
          />
        </div>

        <div v-if="enabled('address')" class="crm-batch-modal__row">
          <span class="crm-batch-modal__label">详细地区</span>
          <NInput :value="form.address" placeholder="留空不修改" @update:value="v => (form.address = v)" />
        </div>

        <div v-if="enabled('scale')" class="crm-batch-modal__row">
          <span class="crm-batch-modal__label">企业规模</span>
          <NInput :value="form.scale" placeholder="留空不修改" @update:value="v => (form.scale = v)" />
        </div>

        <div v-if="enabled('city')" class="crm-batch-modal__row">
          <span class="crm-batch-modal__label">所在地区：</span>
          <NInput :value="form.city" placeholder="选择地区" @update:value="v => (form.city = v)" />
        </div>

        <NText v-if="!editableFields.length" depth="3">请先在左侧勾选要批量编辑的字段</NText>
      </section>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确认修改</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-batch-modal {
  display: grid;
  grid-template-columns: 200px 1fr;
  gap: 20px;
}

.crm-batch-modal__pick {
  border-right: 1px solid rgb(var(--n-border-color));
  padding-right: 16px;
}

.crm-batch-modal__title {
  margin: 0 0 10px;
  font-size: 14px;
  font-weight: 600;
}

.crm-batch-modal__tip {
  display: block;
  margin-top: 12px;
  font-size: 12px;
  line-height: 18px;
}

.crm-batch-modal__row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.crm-batch-modal__label {
  min-width: 84px;
  font-size: 13px;
}
</style>
