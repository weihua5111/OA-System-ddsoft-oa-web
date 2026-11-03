<script setup lang="ts">
/**
 * 自动祝福设置 —— 客户范围与客户属性
 *
 * 20261029-chenweihua：原型《生日自动祝福功能设置》《节假日自动祝福功能设置》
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
} from '@/views/crms/marketing/components/customerAttributeOptions';
import type { BlessForm } from '../blessing';
import { BLESS_SCOPE_OPTIONS } from '../blessing';

interface Props {
  /** 表单 */
  form: BlessForm;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:form': [value: BlessForm];
}>();

/** 客户范围说明（原型原文） */
const SCOPE_TIP = '设置仅对自己名下的客户（即客户所有者为自己）有效';

/** 客户属性的说明（原型原文） */
const ATTR_TIP = '以上条件留空表示不限';

function patch(partial: Partial<BlessForm>): void {
  emit('update:form', { ...props.form, ...partial });
}
</script>

<template>
  <div class="crm-bless-scope">
    <div class="crm-bless-scope__row">
      <label class="crm-bless-scope__label">
        <span class="crm-bless-scope__required">*</span>
        客户范围：
      </label>
      <NRadioGroup
        :value="props.form.scopeType"
        name="bless-scope"
        @update:value="v => patch({ scopeType: v as BlessForm['scopeType'] })"
      >
        <NRadio v-for="item in BLESS_SCOPE_OPTIONS" :key="item.value" :value="item.value">
          {{ item.label }}
        </NRadio>
      </NRadioGroup>
      <NText depth="3">{{ SCOPE_TIP }}</NText>
    </div>

    <div class="crm-bless-scope__row">
      <label class="crm-bless-scope__label">
        <span class="crm-bless-scope__required">*</span>
        客户属性：
      </label>
      <div class="crm-bless-scope__attrs">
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
      <NText depth="3">{{ ATTR_TIP }}</NText>
    </div>
  </div>
</template>

<style scoped>
.crm-bless-scope {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.crm-bless-scope__row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.crm-bless-scope__label {
  width: 104px;
  text-align: right;
  flex-shrink: 0;
}

.crm-bless-scope__required {
  color: #d03050;
  margin-right: 2px;
}

.crm-bless-scope__attrs {
  display: grid;
  grid-template-columns: repeat(3, 190px);
  gap: 8px;
}
</style>
