<script setup lang="ts">
/**
 * 生日自动祝福功能设置（结构级 1:1 对齐原型《生日自动祝福功能设置》）
 *
 * 20261028-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>段落顺序</b>：客户范围 → 客户属性 → 客户联系人 → 短信祝福 → 邮件祝福 → 发送时间 →
 * 变量说明 → 特别说明 → 保存。
 *
 * <p><b>取值</b>：客户属性六项、发送时间、客户范围、客户联系人都抄 Axure 注释原文，
 * 不套用后端另一套枚举文案（见 customerAttributeOptions.ts）。
 *
 * <p><b>短信内容 65 字上限</b>：原型写死的口径，实时显示已输入字数。
 *
 * <p><b>已知差距</b>：自动祝福的配置还没有后端表与接口（进度总表 BP-12），
 * 所以「保存」不假装保存成功，如实告诉用户还没接后端。
 */
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmCareScopeSection from '../components/CrmCareScopeSection.vue';
import CrmCareContactSection from '../components/CrmCareContactSection.vue';
import CrmCareContentSection from '../components/CrmCareContentSection.vue';
import CrmCareVariableSection from '../components/CrmCareVariableSection.vue';
import { CARE_BIRTHDAY_VARIABLES, createCareSettingForm } from '../careSetting';
import type { CareSettingForm } from '../careSetting';

defineOptions({ name: 'CrmCareBirthdaySetting' });

const message = useMessage();

/** 表单 */
const form = ref<CareSettingForm>(createCareSettingForm());

function handleSave(): void {
  message.warning('自动祝福设置还没有后端表与接口（进度总表 BP-12），暂时无法保存');
}
</script>

<template>
  <CrmPageShell title="生日自动祝福功能设置" description="生日当天按设置自动给客户送祝福">
    <template #extra>
      <NText depth="3">* 为必填项</NText>
    </template>

    <div class="crm-care-setting">
      <CrmCareScopeSection :form="form" @update:form="v => (form = v)" />
      <CrmCareContactSection :form="form" @update:form="v => (form = v)" />
      <CrmCareContentSection :form="form" @update:form="v => (form = v)" />
      <CrmCareVariableSection :variables="CARE_BIRTHDAY_VARIABLES" />

      <div class="crm-care-setting__actions">
        <NButton type="primary" @click="handleSave">保存</NButton>
      </div>
    </div>
  </CrmPageShell>
</template>

<style scoped>
.crm-care-setting {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.crm-care-setting__actions {
  display: flex;
  justify-content: center;
  padding-top: 8px;
}
</style>
