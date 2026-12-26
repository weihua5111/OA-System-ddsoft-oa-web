<script setup lang="ts">
// F1-MFG：追加预算占用弹框。占用属记账类操作，确认后不可直接撤销，必须二次确认。
// 依赖：@/service/api/asset、demo/source。被依赖：mfg.vue。
// 约束：used_amount + amount <= total_amount；后端在事务内校验，演示态本地先拦截。
import { computed, reactive, watch } from 'vue';
import { useDialog, useMessage } from 'naive-ui';
import { addBudgetItem } from '@/service/api/asset';
import type { BudgetItemSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import { BIZ_TYPE_CODE } from '../demo/f1-map';
import type { Budget } from '../demo/f1-types';

const props = defineProps<{ show: boolean; budgets: Budget[]; defaultBudgetId?: string }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'BudgetItemModal' });

const message = useMessage();
const dialog = useDialog();
const modalStyle = { width: '540px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});
const budgetOptions = computed(() =>
  props.budgets.map(b => ({ label: `${b.budgetCode} · ${b.budgetName}`, value: b.id }))
);

const form = reactive({
  budgetId: '',
  bizType: '项目' as '项目' | '物料' | '合同',
  bizId: '',
  bizName: '',
  amount: 10000,
  remark: ''
});

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, {
      budgetId: props.defaultBudgetId ?? props.budgets[0]?.id ?? '',
      bizType: '项目',
      bizId: '',
      bizName: '',
      amount: 10000,
      remark: ''
    });
  }
);

function validate(): string | null {
  if (!form.budgetId || !form.bizId.trim() || !form.bizName.trim()) return '预算、业务 ID 与业务名称为必填项';
  if (form.amount <= 0) return '占用金额必须大于 0';
  const budget = props.budgets.find(b => b.id === form.budgetId);
  if (!isBackendMode() && budget && budget.usedAmount + form.amount > budget.totalAmount) {
    return '占用后超过预算总额，本次操作已阻止';
  }
  return null;
}

function buildPayload(): BudgetItemSaveDTO {
  return {
    budgetId: form.budgetId,
    bizType: BIZ_TYPE_CODE[form.bizType] ?? 'PROJECT',
    bizId: form.bizId.trim(),
    bizName: form.bizName.trim(),
    amount: form.amount,
    remark: form.remark.trim()
  };
}

async function commit(): Promise<void> {
  const payload = buildPayload();
  if (isBackendMode()) {
    try {
      await addBudgetItem(payload);
      message.success('预算占用已入账（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误（含超总额拒绝）
    }
    return;
  }
  // 本地演示库行类型要求 amount:number 等必填字段，表单态允许 string|number；仅编译期断言，运行时对象不变
  db.budgetItems.unshift({
    id: `BI${Date.now()}`,
    ...payload,
    bizType: form.bizType,
    remark: form.remark.trim()
  } as unknown as (typeof db.budgetItems)[number]);
  const budget = db.budgets.find(b => b.id === form.budgetId);
  if (budget) budget.usedAmount += form.amount;
  emit('saved');
  showProxy.value = false;
  message.success('预算占用已入账（演示数据仅存于当前会话）');
}

function save(): void {
  const error = validate();
  if (error) {
    message.warning(error);
    return;
  }
  const budget = props.budgets.find(b => b.id === form.budgetId);
  dialog.warning({
    title: '确认预算占用',
    content: `确认将 ${form.bizName} 的 ${form.amount.toLocaleString('zh-CN')} 元计入「${budget?.budgetName ?? ''}」？入账后占用金额累加，不可直接撤销。`,
    positiveText: '确认入账',
    negativeText: '取消',
    onPositiveClick: async () => {
      await commit();
    }
  });
}
</script>

<template>
  <NModal v-model:show="showProxy" preset="card" title="追加预算占用" :style="modalStyle" :mask-closable="false">
    <NForm label-placement="left" label-width="96" size="small">
      <NFormItem label="所属预算">
        <NSelect v-model:value="form.budgetId" :options="budgetOptions" placeholder="选择预算" />
      </NFormItem>
      <div class="form-row">
        <NFormItem label="业务类型" class="form-col">
          <NSelect
            v-model:value="form.bizType"
            :options="['项目', '物料', '合同'].map(v => ({ label: v, value: v }))"
          />
        </NFormItem>
        <NFormItem label="业务 ID" class="form-col"><NInput v-model:value="form.bizId" /></NFormItem>
      </div>
      <NFormItem label="业务名称"><NInput v-model:value="form.bizName" /></NFormItem>
      <div class="form-row">
        <NFormItem label="占用金额" class="form-col"><NInputNumber v-model:value="form.amount" :min="1" /></NFormItem>
        <NFormItem label="备注" class="form-col"><NInput v-model:value="form.remark" /></NFormItem>
      </div>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">占用</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.form-row {
  display: flex;
  gap: 12px;
}
.form-col {
  flex: 1 1 0;
  min-width: 0;
}
</style>
