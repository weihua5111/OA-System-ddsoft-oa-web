<script setup lang="ts">
/**
 * 添加工资弹窗
 * FlowEngine 人事管理模块
 * 功能：添加单个员工工资信息
 */
import { defineOptions } from 'vue';
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NSelect,
  NSpace,
  useMessage
} from 'naive-ui';
import { getLocale } from '@/utils/format';
import type { EmployeePO } from '@/types/api/personnel';

// 服务层未迁移旧工资新增接口 createSalary（现网仅有 saveWage 且请求体为 { wage, items } 新契约）。
// 保留同名局部声明维持旧调用失败语义，待服务层补齐/确认映射后替换。
const createSalary = (_data: Record<string, unknown>): Promise<never> =>
  Promise.reject(new Error('createSalary 服务接口尚未迁移'));

const props = defineProps<{
  visible: boolean;
  employeeId?: string;
  employeeName?: string;
  defaultMonth?: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

defineOptions({ name: 'AddWageModal' });

const message = useMessage();
const submitting = ref(false);

// 表单数据
const formData = reactive({
  employeeId: '',
  employeeName: '',
  salaryMonth: Date.now(),
  // 收入项
  baseSalary: null as number | null,
  positionSalary: null as number | null,
  performanceSalary: null as number | null,
  allowance: null as number | null,
  overtimePay: null as number | null,
  trafficAllowance: null as number | null,
  communicationAllowance: null as number | null,
  fullAttendanceAllowance: null as number | null,
  otherAllowance: null as number | null,
  // 扣除项
  socialSecurity: null as number | null,
  housingFund: null as number | null,
  personalIncomeTax: null as number | null,
  lateDeduction: null as number | null,
  absenceDeduction: null as number | null,
  otherDeduction: null as number | null,
  // 结果
  remark: ''
});

// 计算应发工资
const netPay = computed(() => {
  const income =
    (formData.baseSalary || 0) +
    (formData.positionSalary || 0) +
    (formData.performanceSalary || 0) +
    (formData.allowance || 0) +
    (formData.overtimePay || 0) +
    (formData.trafficAllowance || 0) +
    (formData.communicationAllowance || 0) +
    (formData.fullAttendanceAllowance || 0) +
    (formData.otherAllowance || 0);
  return income;
});

// 计算实发工资
const realPay = computed(() => {
  const deduction =
    (formData.socialSecurity || 0) +
    (formData.housingFund || 0) +
    (formData.personalIncomeTax || 0) +
    (formData.lateDeduction || 0) +
    (formData.absenceDeduction || 0) +
    (formData.otherDeduction || 0);
  return netPay.value - deduction;
});

// 格式化金额
function formatMoney(value: number): string {
  return `¥${value.toFixed(2)}`;
}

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
        baseSalary: null,
        positionSalary: null,
        performanceSalary: null,
        allowance: null,
        overtimePay: null,
        trafficAllowance: null,
        communicationAllowance: null,
        fullAttendanceAllowance: null,
        otherAllowance: null,
        socialSecurity: null,
        housingFund: null,
        personalIncomeTax: null,
        lateDeduction: null,
        absenceDeduction: null,
        otherDeduction: null,
        remark: ''
      });
    }
  }
);

// 提交保存
async function handleSubmit() {
  if (!formData.employeeId) {
    message.warning('请选择员工');
    return;
  }
  if (!formData.salaryMonth) {
    message.warning('请选择薪资月份');
    return;
  }
  if (!formData.baseSalary || formData.baseSalary <= 0) {
    message.warning('请输入基本工资');
    return;
  }

  submitting.value = true;
  try {
    await createSalary({
      employeeId: formData.employeeId,
      employeeName: formData.employeeName,
      salaryMonth: new Date(formData.salaryMonth).toISOString().slice(0, 7),
      baseSalary: formData.baseSalary || 0,
      positionSalary: formData.positionSalary || 0,
      performanceSalary: formData.performanceSalary || 0,
      allowance:
        (formData.allowance || 0) +
        (formData.trafficAllowance || 0) +
        (formData.communicationAllowance || 0) +
        (formData.fullAttendanceAllowance || 0) +
        (formData.otherAllowance || 0),
      overtimePay: formData.overtimePay || 0,
      deduction: (formData.lateDeduction || 0) + (formData.absenceDeduction || 0) + (formData.otherDeduction || 0),
      socialSecurity: formData.socialSecurity || 0,
      housingFund: formData.housingFund || 0,
      personalIncomeTax: formData.personalIncomeTax || 0,
      actualSalary: realPay.value,
      remark: formData.remark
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

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal :show="visible" preset="card" title="新增薪资" style="width: 800px" @update:show="handleClose">
    <NForm :model="formData" label-placement="top">
      <!-- 基本信息 -->
      <NGrid :cols="2" :x-gap="16">
        <NGi>
          <NFormItem label="员工姓名" required>
            <NInput v-model:value="formData.employeeName" placeholder="请选择员工" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="薪资月份" required>
            <NInput
              :value="
                formData.salaryMonth
                  ? new Date(formData.salaryMonth).toLocaleDateString(getLocale(), { year: 'numeric', month: 'long' })
                  : ''
              "
              placeholder="选择月份"
              disabled
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 收入部分 -->
      <div class="section-title">
        <span>薪资组成</span>
        <span class="section-hint">收入项目</span>
      </div>
      <NGrid :cols="3" :x-gap="16">
        <NGi>
          <NFormItem label="基本工资" required>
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
        <NGi>
          <NFormItem label="交通补贴">
            <NInputNumber
              v-model:value="formData.trafficAllowance"
              :min="0"
              :precision="2"
              placeholder="请输入"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="通讯补贴">
            <NInputNumber
              v-model:value="formData.communicationAllowance"
              :min="0"
              :precision="2"
              placeholder="请输入"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="全勤奖">
            <NInputNumber
              v-model:value="formData.fullAttendanceAllowance"
              :min="0"
              :precision="2"
              placeholder="请输入"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="其他津贴">
            <NInputNumber
              v-model:value="formData.otherAllowance"
              :min="0"
              :precision="2"
              placeholder="请输入"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 扣除部分 -->
      <div class="section-title">
        <span>扣除项目</span>
        <span class="section-hint">从工资中扣除</span>
      </div>
      <NGrid :cols="3" :x-gap="16">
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
          <NFormItem label="迟到扣款">
            <NInputNumber
              v-model:value="formData.lateDeduction"
              :min="0"
              :precision="2"
              placeholder="请输入"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem label="缺勤扣款">
            <NInputNumber
              v-model:value="formData.absenceDeduction"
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
              v-model:value="formData.otherDeduction"
              :min="0"
              :precision="2"
              placeholder="请输入"
              style="width: 100%"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <!-- 结果展示 -->
      <div class="result-section">
        <div class="result-item">
          <span class="result-label">应发工资</span>
          <span class="result-value income">{{ formatMoney(netPay) }}</span>
        </div>
        <div class="result-divider">-</div>
        <div class="result-item">
          <span class="result-label">实发工资</span>
          <span class="result-value real-pay">{{ formatMoney(realPay) }}</span>
        </div>
      </div>

      <!-- 备注 -->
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
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin: 16px 0 12px;
  padding-left: 8px;
  border-left: 3px solid #667eea;
}

.section-hint {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-3);
}

.result-section {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  padding: 20px;
  margin: 16px 0;
  background: linear-gradient(135deg, #667eea15 0%, #764ba215 100%);
  border-radius: 12px;
}

.result-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.result-label {
  font-size: 13px;
  color: var(--text-2);
}

.result-value {
  font-size: 24px;
  font-weight: 700;
}

.result-value.income {
  color: #18a058;
}

.result-value.real-pay {
  color: #667eea;
}

.result-divider {
  font-size: 24px;
  color: var(--text-4);
}
</style>
