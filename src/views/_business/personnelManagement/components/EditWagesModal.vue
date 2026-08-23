<script setup lang="ts">
/**
 * 编辑薪资弹窗
 * FlowEngine 人事管理模块
 * 功能：编辑员工薪资信息
 */
import { defineOptions } from 'vue';
import { ref, reactive, watch } from 'vue';
import {
  NModal,
  NCard,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NButton,
  NSpace,
  NDatePicker,
  useMessage
} from 'naive-ui';
import { updateSalary } from '@/service/api/modules/personnel';

defineOptions({ name: 'EditWagesModal' });

interface WagesRecord {
  id: string | number;
  employeeId: string;
  employeeName: string;
  salaryMonth: string;
  baseSalary: number;
  positionSalary: number;
  performanceSalary: number;
  allowance: number;
  overtimePay: number;
  deduction: number;
  socialSecurity: number;
  housingFund: number;
  personalIncomeTax: number;
  actualSalary: number;
  remark: string;
}

const props = defineProps<{
  visible: boolean;
  record?: WagesRecord | null;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();
const submitting = ref(false);

// 表单数据
const formData = reactive<WagesRecord>({
  id: '',
  employeeId: '',
  employeeName: '',
  salaryMonth: '',
  baseSalary: 0,
  positionSalary: 0,
  performanceSalary: 0,
  allowance: 0,
  overtimePay: 0,
  deduction: 0,
  socialSecurity: 0,
  housingFund: 0,
  personalIncomeTax: 0,
  actualSalary: 0,
  remark: ''
});

// 计算实发工资
function calculateActualSalary() {
  const income = (formData.baseSalary || 0) +
    (formData.positionSalary || 0) +
    (formData.performanceSalary || 0) +
    (formData.allowance || 0) +
    (formData.overtimePay || 0);

  const deduction = (formData.deduction || 0) +
    (formData.socialSecurity || 0) +
    (formData.housingFund || 0) +
    (formData.personalIncomeTax || 0);

  formData.actualSalary = income - deduction;
}

// 监听数值变化，自动计算实发工资
watch(
  () => [formData.baseSalary, formData.positionSalary, formData.performanceSalary,
         formData.allowance, formData.overtimePay, formData.deduction,
         formData.socialSecurity, formData.housingFund, formData.personalIncomeTax],
  () => calculateActualSalary(),
  { deep: true }
);

// 监听props变化
watch(() => props.visible, (val) => {
  if (val && props.record) {
    Object.assign(formData, props.record);
  }
});

/** 提交保存 */
async function handleSubmit() {
  if (!formData.id) {
    message.warning('缺少薪资记录ID');
    return;
  }
  if (formData.baseSalary <= 0) {
    message.warning('请输入基本工资');
    return;
  }

  submitting.value = true;
  try {
    await updateSalary(formData.id, formData);
    message.success('薪资更新成功');
    emit('success');
    handleClose();
  } catch (error) {
    message.error('保存失败');
  } finally {
    submitting.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

const formatMoney = (value?: number) => {
  return (value || 0).toFixed(2);
};
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="编辑薪资"
    style="width: 700px"
    @update:show="handleClose"
  >
    <NForm :model="formData" label-placement="top">
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="员工姓名">
            <NInput v-model:value="formData.employeeName" disabled />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="薪资月份">
            <NInput v-model:value="formData.salaryMonth" disabled />
          </NFormItem>
        </NGi>
      </NGrid>

      <div class="section-title">薪资组成</div>
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="基本工资">
            <NInputNumber
              v-model:value="formData.baseSalary"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="岗位工资">
            <NInputNumber
              v-model:value="formData.positionSalary"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="绩效工资">
            <NInputNumber
              v-model:value="formData.performanceSalary"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="津贴补贴">
            <NInputNumber
              v-model:value="formData.allowance"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="加班费">
            <NInputNumber
              v-model:value="formData.overtimePay"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <div class="section-title">扣除项目</div>
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="社保扣款">
            <NInputNumber
              v-model:value="formData.socialSecurity"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="公积金扣款">
            <NInputNumber
              v-model:value="formData.housingFund"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="个人所得税">
            <NInputNumber
              v-model:value="formData.personalIncomeTax"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="其他扣款">
            <NInputNumber
              v-model:value="formData.deduction"
              :min="0"
              :precision="2"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <div class="result-section">
        <div class="result-label">实发工资</div>
        <div class="result-value">¥ {{ formatMoney(formData.actualSalary) }}</div>
      </div>

      <NFormItem label="备注">
        <NInput
          v-model:value="formData.remark"
          type="textarea"
          :rows="2"
          placeholder="请输入备注信息"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存修改</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.section-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin: 16px 0 8px;
  padding-left: 8px;
  border-left: 3px solid #667eea;
}

.result-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  margin: 16px 0;
  background: #667eea15;
  border-radius: 8px;
}

.result-label {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.result-value {
  font-size: 24px;
  font-weight: 700;
  color: #667eea;
}
</style>
