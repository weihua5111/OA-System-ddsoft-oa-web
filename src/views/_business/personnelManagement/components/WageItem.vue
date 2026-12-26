<script setup lang="ts">
/**
 * 工资项组件
 * FlowEngine 人事管理模块
 * 功能：展示单个员工工资项详情，支持内联编辑
 */
import { computed, ref, watch } from 'vue';
import {
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NSpace,
  NStatistic,
  useMessage
} from 'naive-ui';
import type { WageItemPO } from '@/types/api/personnel';

const props = defineProps<{
  item: WageItemPO;
  editable?: boolean;
  mode?: 'view' | 'edit';
}>();

const emit = defineEmits<{
  (e: 'save', item: Partial<WageItemPO>): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'WageItem' });

const message = useMessage();

// 编辑模式
const isEditing = ref(props.mode === 'edit');
const editData = ref<Partial<WageItemPO>>({});

// 监听模式变化
watch(
  () => props.mode,
  val => {
    isEditing.value = val === 'edit';
    if (isEditing.value) {
      editData.value = { ...props.item };
    }
  }
);

// 工资项中数值型字段键（收入/扣除明细均为 number?）
// -? 去掉可选修饰符，否则映射结果按 keyof 索引时会把 undefined 并入联合，导致 field.key 不能作索引
type WageNumberKey = {
  [K in keyof WageItemPO]-?: NonNullable<WageItemPO[K]> extends number ? K : never;
}[keyof WageItemPO];
interface WageField {
  key: WageNumberKey;
  label: string;
}

// 收入项
const incomeFields: WageField[] = [
  { key: 'basePay', label: '基本工资' },
  { key: 'meritPay', label: '绩效工资' },
  { key: 'bonus', label: '奖金' },
  { key: 'overtimePay', label: '加班费' },
  { key: 'mealAllowance', label: '餐补' },
  { key: 'trafficAllowance', label: '交通补贴' },
  { key: 'communicationAllowance', label: '通讯补贴' },
  { key: 'positionAllowance', label: '岗位津贴' },
  { key: 'fullAttendanceAllowance', label: '全勤奖' },
  { key: 'otherAllowance', label: '其他补贴' }
];

// 扣除项
const deductionFields: WageField[] = [
  { key: 'socialSecurity', label: '社保扣款' },
  { key: 'providentFund', label: '公积金' },
  { key: 'individualTax', label: '个人所得税' },
  { key: 'lateDeduction', label: '迟到扣款' },
  { key: 'absenceDeduction', label: '缺勤扣款' },
  { key: 'punishment', label: '罚款' },
  { key: 'otherDeduction', label: '其他扣款' }
];

// 计算应发工资
function calculateNetPay(data: Partial<WageItemPO>): number {
  return incomeFields.reduce((sum, field) => sum + (data[field.key] || 0), 0);
}

// 计算实发工资
function calculateRealPay(data: Partial<WageItemPO>): number {
  const netPay = calculateNetPay(data);
  const deduction = deductionFields.reduce((sum, field) => sum + (data[field.key] || 0), 0);
  return netPay - deduction;
}

// 格式化金额
function formatMoney(value: number | undefined): string {
  return value != null ? `¥${value.toFixed(2)}` : '¥0.00';
}

// 监听数值变化，计算应发和实发
watch(
  editData,
  () => {
    if (isEditing.value) {
      const netPay = calculateNetPay(editData.value);
      const realPay = calculateRealPay(editData.value);
      editData.value.netPay = netPay;
      editData.value.realPay = realPay;
    }
  },
  { deep: true }
);

// 当前显示的数据
const displayData = computed(() => (isEditing.value ? editData.value : props.item));
const netPay = computed(() => calculateNetPay(displayData.value));
const realPay = computed(() => calculateRealPay(displayData.value));

// 开始编辑
function handleEdit() {
  isEditing.value = true;
  editData.value = { ...props.item };
}

// 保存
function handleSave() {
  emit('save', editData.value);
  isEditing.value = false;
}

// 取消
function handleCancel() {
  isEditing.value = false;
  editData.value = {};
  emit('cancel');
}
</script>

<template>
  <div class="wage-item-container">
    <!-- 员工信息头部 -->
    <div class="item-header">
      <div class="employee-info">
        <span class="name">{{ item.personnelName }}</span>
        <span class="dept">{{ item.departmentName }}</span>
      </div>
      <div class="attendance">
        出勤
        <strong>{{ item.attendanceDays || 0 }}</strong>
        天
      </div>
      <div v-if="editable && !isEditing" class="action">
        <NButton size="small" type="primary" @click="handleEdit">编辑</NButton>
      </div>
      <div v-if="isEditing" class="action">
        <NSpace>
          <NButton size="small" @click="handleCancel">取消</NButton>
          <NButton size="small" type="primary" @click="handleSave">保存</NButton>
        </NSpace>
      </div>
    </div>

    <NDivider style="margin: 12px 0" />

    <!-- 收入明细 -->
    <div class="section income-section">
      <div class="section-title">收入明细</div>
      <NGrid :cols="5" :x-gap="12" :y-gap="8">
        <NGi v-for="field in incomeFields" :key="field.key">
          <div class="field-item">
            <span class="field-label">{{ field.label }}</span>
            <div v-if="isEditing" class="field-input">
              <NInputNumber
                :value="editData[field.key] ?? null"
                @update:value="v => { editData[field.key] = v ?? undefined; }"
                :min="0"
                :precision="2"
                size="small"
              />
            </div>
            <span v-else class="field-value">
              {{ formatMoney(displayData[field.key]) }}
            </span>
          </div>
        </NGi>
      </NGrid>
    </div>

    <NDivider style="margin: 12px 0" />

    <!-- 扣除明细 -->
    <div class="section deduction-section">
      <div class="section-title">扣除明细</div>
      <NGrid :cols="4" :x-gap="12" :y-gap="8">
        <NGi v-for="field in deductionFields" :key="field.key">
          <div class="field-item">
            <span class="field-label">{{ field.label }}</span>
            <div v-if="isEditing" class="field-input">
              <NInputNumber
                :value="editData[field.key] ?? null"
                @update:value="v => { editData[field.key] = v ?? undefined; }"
                :min="0"
                :precision="2"
                size="small"
              />
            </div>
            <span v-else class="field-value deduction">
              -{{ formatMoney(displayData[field.key]) }}
            </span>
          </div>
        </NGi>
      </NGrid>
    </div>

    <NDivider style="margin: 12px 0" />

    <!-- 汇总 -->
    <div class="summary">
      <div class="summary-item">
        <span class="label">应发合计</span>
        <span class="value income">{{ formatMoney(netPay) }}</span>
      </div>
      <div class="summary-item">
        <span class="label">实发工资</span>
        <span class="value real-pay">{{ formatMoney(realPay) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.wage-item-container {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.employee-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.employee-info .name {
  font-size: 16px;
  font-weight: 600;
  color: #1a1a2e;
}

.employee-info .dept {
  font-size: 13px;
  color: var(--text-3);
}

.attendance {
  font-size: 14px;
  color: var(--text-2);
}

.attendance strong {
  color: #667eea;
}

.action {
  min-width: 100px;
  text-align: right;
}

.section {
  margin-bottom: 8px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 8px;
  padding-left: 8px;
  border-left: 3px solid #667eea;
}

.field-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.field-label {
  font-size: 12px;
  color: var(--text-3);
}

.field-value {
  font-size: 14px;
  font-weight: 500;
  color: #1a1a2e;
}

.field-value.deduction {
  color: #d4240e;
}

.field-input {
  width: 100%;
}

.summary {
  display: flex;
  justify-content: flex-end;
  gap: 32px;
}

.summary-item {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

.summary-item .label {
  font-size: 13px;
  color: var(--text-3);
}

.summary-item .value {
  font-size: 20px;
  font-weight: 700;
}

.summary-item .value.income {
  color: #18a058;
}

.summary-item .value.real-pay {
  color: #667eea;
}
</style>
