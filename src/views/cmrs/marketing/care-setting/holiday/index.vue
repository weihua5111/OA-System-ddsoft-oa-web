<script setup lang="ts">
/**
 * 节假日自动祝福功能设置（结构级 1:1 对齐原型《节假日自动祝福功能设置》）
 *
 * 20261028-chenweihua：这一页逐项照原型抄，差异都写在这里：
 *
 * <p><b>段落顺序</b>：客户范围 → 客户属性 → 节假日设置 → 客户联系人 → 短信祝福 → 邮件祝福 →
 * 发送时间 → 变量说明 → 特别说明 → 保存。
 * 与生日档的差别只有两处：多了「节假日设置」表格（位置在客户属性之后、客户联系人之前），
 * 变量说明里是 {节日名} 而不是 {年龄}。
 *
 * <p><b>取值</b>：客户属性六项、发送时间、客户范围、客户联系人都抄 Axure 注释原文。
 *
 * <p><b>已知差距</b>：节假日记录与自动祝福配置都还没有后端表与接口（进度总表 BP-12），
 * 表格保持空表、保存如实提示还没接后端 —— 不拿原型示例冒充用户已配置的记录。
 */
import { ref } from 'vue';
import { useMessage } from 'naive-ui';
import CrmPageShell from '@/views/cmrs/components/CrmPageShell.vue';
import CrmCareScopeSection from '../components/CrmCareScopeSection.vue';
import CrmCareContactSection from '../components/CrmCareContactSection.vue';
import CrmCareContentSection from '../components/CrmCareContentSection.vue';
import CrmCareVariableSection from '../components/CrmCareVariableSection.vue';
import CrmCareHolidaySection from '../components/CrmCareHolidaySection.vue';
import { CARE_HOLIDAY_VARIABLES, createCareSettingForm } from '../careSetting';
import type { CareHolidayRow, CareSettingForm } from '../careSetting';

defineOptions({ name: 'CrmCareHolidaySetting' });

const message = useMessage();

/** 表单 */
const form = ref<CareSettingForm>(createCareSettingForm());

// 20261028-chenweihua：节假日档的邮件标题默认文案里带的是 {节日名}，不是 {年龄}
form.value.emailTitle = '尊敬的{称呼}您好，祝您{节日名}快乐！';

/**
 * 节假日记录。
 *
 * 20261028-chenweihua：后端还没有节假日表（进度总表 BP-12），这里保持空数组 ——
 * 不塞原型里的示例节日冒充用户已配置的记录。
 */
const holidayRows = ref<CareHolidayRow[]>([]);
const holidayTotal = ref(0);
const holidayPage = ref(1);
const holidayPageSize = ref(10);

function handleSave(): void {
  message.warning('自动祝福设置还没有后端表与接口（进度总表 BP-12），暂时无法保存');
}
</script>

<template>
  <CrmPageShell title="节假日自动祝福功能设置" description="节假日当天按设置自动给客户送祝福">
    <template #extra>
      <NText depth="3">* 为必填项</NText>
    </template>

    <div class="crm-care-setting">
      <CrmCareScopeSection :form="form" @update:form="v => (form = v)" />
      <CrmCareHolidaySection
        :rows="holidayRows"
        :total="holidayTotal"
        :page="holidayPage"
        :page-size="holidayPageSize"
        @update:page="v => (holidayPage = v)"
        @update:page-size="v => (holidayPageSize = v)"
      />
      <CrmCareContactSection :form="form" @update:form="v => (form = v)" />
      <CrmCareContentSection :form="form" @update:form="v => (form = v)" />
      <CrmCareVariableSection :variables="CARE_HOLIDAY_VARIABLES" />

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
