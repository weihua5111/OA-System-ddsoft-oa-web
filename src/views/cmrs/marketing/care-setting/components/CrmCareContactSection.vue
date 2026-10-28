<script setup lang="ts">
/**
 * 自动祝福设置 —— 客户联系人
 *
 * 20261028-chenweihua：生日档这一段排在客户属性后面，
 * 节假日档排在「节假日设置」表格后面，所以单独拆成一个组件，两页按各自顺序摆。
 */
import type { CareSettingForm } from '../careSetting';
import { CARE_CONTACT_TYPE_OPTIONS } from '../careSetting';

interface Props {
  /** 表单 */
  form: CareSettingForm;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:form': [value: CareSettingForm];
}>();

function patch(partial: Partial<CareSettingForm>): void {
  emit('update:form', { ...props.form, ...partial });
}
</script>

<template>
  <div class="crm-care-setting__section">
    <div class="crm-care-setting__row">
      <label class="crm-care-setting__label">
        <span class="crm-care-setting__required">*</span>
        客户联系人：
      </label>
      <NRadioGroup
        :value="props.form.contactType"
        name="care-contact"
        @update:value="(v: CareSettingForm['contactType']) => patch({ contactType: v })"
      >
        <NRadio v-for="item in CARE_CONTACT_TYPE_OPTIONS" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadio>
      </NRadioGroup>
    </div>
  </div>
</template>

<style scoped>
.crm-care-setting__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-care-setting__row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-care-setting__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
}

.crm-care-setting__required {
  color: var(--n-color-error, #d03050);
  margin-right: 2px;
}
</style>
