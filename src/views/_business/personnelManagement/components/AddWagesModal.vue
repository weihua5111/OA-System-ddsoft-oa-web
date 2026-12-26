<script setup lang="ts">
/**
 * 新增薪资弹窗
 * FlowEngine 人事管理模块
 * 功能：录入员工薪资信息
 */
import { defineOptions } from 'vue';
import { reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
// 服务层未迁移旧工资新增接口 createSalary（现网仅有 saveWage 新契约），保留局部兼容声明维持失败语义
const createSalary = (_data: Record<string, unknown>): Promise<never> =>
  Promise.reject(new Error('createSalary 服务接口尚未迁移'));

const props = defineProps<{
  visible: boolean;
  employeeId?: string;
  employeeName?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({ name: 'AddWagesModal' });

const message = useMessage();
const submitting = ref(false);

// 表单数据
const formData = reactive({
  employeeId: '',
  employeeName: '',
  salaryMonth: Date.now(),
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
  const income =
    (formData.baseSalary || 0) +
    (formData.positionSalary || 0) +
    (formData.performanceSalary || 0) +
    (formData.allowance || 0) +
    (formData.overtimePay || 0);

  const deduction =
    (formData.deduction || 0) +
    (formData.socialSecurity || 0) +
    (formData.housingFund || 0) +
    (formData.personalIncomeTax || 0);

  formData.actualSalary = income - deduction;
}

// 监听数值变化，自动计算实发工资
watch(
  () => [
    formData.baseSalary,
    formData.positionSalary,
    formData.performanceSalary,
    formData.allowance,
    formData.overtimePay,
    formData.deduction,
    formData.socialSecurity,
    formData.housingFund,
    formData.personalIncomeTax
  ],
  () => calculateActualSalary(),
  { deep: true }
);

// 监听props变化
watch(
  () => props.visible,
  val => {
    if (val) {
      formData.employeeId = props.employeeId || '';
      formData.employeeName = props.employeeName || '';
      // 重置表单
      Object.assign(formData, {
        salaryMonth: Date.now(),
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
    }
  }
);

/** 提交保存 */
async function handleSubmit() {
  if (!formData.employeeId) {
    message.warning('请选择员工');
    return;
  }
  if (!formData.salaryMonth) {
    message.warning('请选择薪资月份');
    return;
  }
  if (formData.baseSalary <= 0) {
    message.warning('请输入基本工资');
    return;
  }

  submitting.value = true;
  try {
    await createSalary({
      ...formData,
      salaryMonth: new Date(formData.salaryMonth).toISOString().slice(0, 7)
    });
    message.success('薪资录入成功');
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
  <NModal :show="visible" preset="card" title="新增薪资" style="width: 700px" @update:show="handleClose">
    <NForm :model="formData" label-placement="top">
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="员工姓名">
            <NInput v-model:value="formData.employeeName" disabled placeholder="请选择员工" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="薪资月份" required>
            <NDatePicker v-model:value="formData.salaryMonth" type="month" style="width: 100%" placeholder="选择月份" />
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
              placeholder="请输入"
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
              placeholder="请输入"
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
              placeholder="请输入"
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
              placeholder="请输入"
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
              placeholder="请输入"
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
              placeholder="请输入"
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
              placeholder="请输入"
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
              placeholder="请输入"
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
              placeholder="请输入"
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
        <NInput v-model:value="formData.remark" type="textarea" :rows="2" placeholder="请输入备注信息" />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">确认录入</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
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
  color: var(--text-1);
}

.result-value {
  font-size: 24px;
  font-weight: 700;
  color: #667eea;
}
</style>
