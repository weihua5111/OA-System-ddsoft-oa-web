<script setup lang="ts">
// F1-MFG：预算新建/编辑弹框。已占用金额由明细累加，此处不提供 usedAmount 录入口。
// 依赖：@/service/api/asset、demo/source。被依赖：mfg.vue。
// 约束：编号/名称/年度/总额必填；后台态失败只提示不关窗。
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { addBudget, updateBudget } from '@/service/api/asset';
import type { BudgetSaveDTO } from '@/types/api/asset';
import { db } from '../demo';
import { isBackendMode } from '../demo/source';
import type { Budget } from '../demo/f1-types';

const props = defineProps<{ show: boolean; mode: 'add' | 'edit'; record?: Budget | null }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'saved'): void;
}>();
defineOptions({ name: 'BudgetModal' });

const message = useMessage();
const modalStyle = { width: '540px' };
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const form = reactive({ id: '', budgetCode: '', budgetName: '', fiscalYear: '2026', totalAmount: 100000 });

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    Object.assign(form, { id: '', budgetCode: '', budgetName: '', fiscalYear: '2026', totalAmount: 100000 });
    if (props.mode === 'edit' && props.record) Object.assign(form, props.record);
  }
);

async function save(): Promise<void> {
  if (!form.budgetCode.trim() || !form.budgetName.trim() || !form.fiscalYear) {
    message.warning('预算编号、名称与年度为必填项');
    return;
  }
  if (form.totalAmount <= 0) {
    message.warning('预算总额必须大于 0');
    return;
  }
  const payload: BudgetSaveDTO = {
    budgetCode: form.budgetCode.trim(),
    budgetName: form.budgetName.trim(),
    fiscalYear: form.fiscalYear,
    totalAmount: form.totalAmount
  };
  if (isBackendMode()) {
    try {
      if (props.mode === 'edit') await updateBudget(form.id, payload);
      else await addBudget(payload);
      message.success(props.mode === 'edit' ? '预算已更新（已同步后台）' : '预算已创建（已同步后台）');
      showProxy.value = false;
      emit('saved');
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  if (props.mode === 'edit') {
    const row = db.budgets.find(b => b.id === form.id);
    if (row) Object.assign(row, payload);
  } else {
    db.budgets.unshift({
      id: `BG${Date.now()}`,
      budgetCode: payload.budgetCode,
      budgetName: payload.budgetName,
      fiscalYear: String(payload.fiscalYear),
      totalAmount: payload.totalAmount,
      usedAmount: 0,
      status: '执行中'
    } as unknown as (typeof db.budgets)[number]);
  }
  emit('saved');
  showProxy.value = false;
  message.success(
    props.mode === 'edit' ? '预算已更新（演示数据仅存于当前会话）' : '预算已创建（演示数据仅存于当前会话）'
  );
}
</script>

<template>
  <NModal
    v-model:show="showProxy"
    preset="card"
    :title="mode === 'edit' ? '编辑预算' : '新建预算'"
    :style="modalStyle"
    :mask-closable="false"
  >
    <NForm label-placement="left" label-width="96" size="small">
      <div class="form-row">
        <NFormItem label="预算编号" class="form-col">
          <NInput v-model:value="form.budgetCode" placeholder="如：BUD-2026-005" />
        </NFormItem>
        <NFormItem label="预算名称" class="form-col"><NInput v-model:value="form.budgetName" /></NFormItem>
      </div>
      <div class="form-row">
        <NFormItem label="财政年度" class="form-col">
          <NInput v-model:value="form.fiscalYear" placeholder="如：2026" />
        </NFormItem>
        <NFormItem label="预算总额" class="form-col">
          <NInputNumber v-model:value="form.totalAmount" :min="1" />
        </NFormItem>
      </div>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton size="small" @click="showProxy = false">取消</NButton>
        <NButton size="small" type="primary" @click="save">保存</NButton>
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
