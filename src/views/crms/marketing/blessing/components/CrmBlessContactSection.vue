<script setup lang="ts">
/**
 * 自动祝福设置 —— 客户联系人
 *
 * 20261029-chenweihua：原型《生日自动祝福功能设置》《节假日自动祝福功能设置》
 * 在「客户属性」之后都有这一段（单选：首要联系人 / 全部联系人），两页共用一个组件。
 */
import type { BlessForm } from '../blessing';
import { BLESS_CONTACT_TYPE_OPTIONS } from '../blessing';

interface Props {
  /** 表单 */
  form: BlessForm;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:form': [value: BlessForm];
}>();

function patch(partial: Partial<BlessForm>): void {
  emit('update:form', { ...props.form, ...partial });
}
</script>

<template>
  <div class="crm-bless-contact">
    <label class="crm-bless-contact__label">
      <span class="crm-bless-contact__required">*</span>
      客户联系人：
    </label>
    <NRadioGroup
      :value="props.form.contactMode"
      name="bless-contact"
      @update:value="v => patch({ contactMode: v as BlessForm['contactMode'] })"
    >
      <NRadio v-for="item in BLESS_CONTACT_TYPE_OPTIONS" :key="item.value" :value="item.value">
        {{ item.label }}
      </NRadio>
    </NRadioGroup>
  </div>
</template>

<style scoped>
.crm-bless-contact {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-bless-contact__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
}

.crm-bless-contact__required {
  color: #d03050;
  margin-right: 2px;
}
</style>
