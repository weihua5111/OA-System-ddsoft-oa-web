<script setup lang="ts">
/**
 * 自动祝福设置 —— 客户范围与客户属性
 *
 * 20261028-chenweihua：原型《生日自动祝福功能设置》与《节假日自动祝福功能设置》
 * 的前两段一模一样，所以抽成一个组件两页共用。
 *
 * <p>「客户属性」六个下拉的取值抄 Axure 注释原文（见 customerAttributeOptions.ts），
 * 「以上条件留空表示不限」是原型自己写的口径，照抄。
 */
import {
  CRM_CUSTOMER_FOCUS_OPTIONS,
  CRM_CUSTOMER_LEVEL_OPTIONS,
  CRM_CUSTOMER_SCALE_OPTIONS,
  CRM_CUSTOMER_SOURCE_OPTIONS,
  CRM_CUSTOMER_STATUS_OPTIONS,
  CRM_CUSTOMER_TYPE_OPTIONS
} from '@/views/cmrs/marketing/components/customerAttributeOptions';
import type { CareSettingForm } from '../careSetting';
import { CARE_SCOPE_OPTIONS } from '../careSetting';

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
        客户范围：
      </label>
      <NRadioGroup
        :value="props.form.scope"
        name="care-scope"
        @update:value="(v: CareSettingForm['scope']) => patch({ scope: v })"
      >
        <NRadio v-for="item in CARE_SCOPE_OPTIONS" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadio>
      </NRadioGroup>
      <NText depth="3">设置仅对自己名下的客户（即客户所有者为自己）有效</NText>
    </div>

    <div class="crm-care-setting__row">
      <label class="crm-care-setting__label">
        <span class="crm-care-setting__required">*</span>
        客户属性：
      </label>
      <div class="crm-care-setting__attrs">
        <NSelect
          :value="props.form.customerStatus"
          :options="CRM_CUSTOMER_STATUS_OPTIONS"
          clearable
          placeholder="客户状态"
          @update:value="(v: string | null) => patch({ customerStatus: v })"
        />
        <NSelect
          :value="props.form.customerType"
          :options="CRM_CUSTOMER_TYPE_OPTIONS"
          clearable
          placeholder="客户类型"
          @update:value="(v: string | null) => patch({ customerType: v })"
        />
        <NSelect
          :value="props.form.customerLevel"
          :options="CRM_CUSTOMER_LEVEL_OPTIONS"
          clearable
          placeholder="客户星级"
          @update:value="(v: string | null) => patch({ customerLevel: v })"
        />
        <NSelect
          :value="props.form.customerSource"
          :options="CRM_CUSTOMER_SOURCE_OPTIONS"
          clearable
          placeholder="客户来源"
          @update:value="(v: string | null) => patch({ customerSource: v })"
        />
        <NSelect
          :value="props.form.customerScale"
          :options="CRM_CUSTOMER_SCALE_OPTIONS"
          clearable
          placeholder="企业规模"
          @update:value="(v: string | null) => patch({ customerScale: v })"
        />
        <NSelect
          :value="props.form.customerFocus"
          :options="CRM_CUSTOMER_FOCUS_OPTIONS"
          clearable
          placeholder="关注状态"
          @update:value="(v: string | null) => patch({ customerFocus: v })"
        />
      </div>
      <NText depth="3">以上条件留空表示不限</NText>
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

.crm-care-setting__attrs {
  display: grid;
  grid-template-columns: repeat(3, 190px);
  gap: 8px;
}
</style>
