<script setup lang="ts">
// 20261229-chenweihua：预算期间新增/编辑弹窗（年度 + 起止日期）。
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NDatePicker, NForm, NFormItem, NInput, NInputNumber, NModal, NSpace } from 'naive-ui';
import type { BudgetPeriod, BudgetPeriodSaveParams } from '@/types/api/expense-control';
import { errorMessageOf, expenseDataSource } from '../../adapter';

const props = defineProps<{ show: boolean; period: BudgetPeriod | null }>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [period: BudgetPeriod] }>();

const saving = ref(false);
const error = ref('');
const form = reactive<BudgetPeriodSaveParams>({
  id: undefined,
  year: new Date().getFullYear() + 1,
  name: '',
  startDate: '',
  endDate: '',
  remark: ''
});

const isEdit = computed(() => Boolean(props.period));

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    error.value = '';
    if (props.period) {
      Object.assign(form, {
        id: props.period.id,
        year: props.period.year,
        name: props.period.name,
        startDate: props.period.startDate,
        endDate: props.period.endDate,
        remark: props.period.remark ?? ''
      });
    } else {
      const year = new Date().getFullYear() + 1;
      Object.assign(form, {
        id: undefined,
        year,
        name: `${year}年度`,
        startDate: `${year}-01-01`,
        endDate: `${year}-12-31`,
        remark: ''
      });
    }
  }
);

function onYearChange(value: number | null): void {
  form.year = Number(value) || new Date().getFullYear();
  if (!isEdit.value) {
    form.name = `${form.year}年度`;
    form.startDate = `${form.year}-01-01`;
    form.endDate = `${form.year}-12-31`;
  }
}

async function submit(): Promise<void> {
  error.value = '';
  if (!form.name.trim()) {
    error.value = '请填写期间名称。';
    return;
  }
  if (!form.startDate || !form.endDate) {
    error.value = '请选择开始日期与结束日期。';
    return;
  }
  if (form.startDate > form.endDate) {
    error.value = '开始日期不能晚于结束日期。';
    return;
  }
  saving.value = true;
  try {
    const saved = await expenseDataSource.savePeriod({
      ...form,
      year: Number(form.year),
      name: form.name.trim(),
      remark: (form.remark || '').trim()
    });
    emit('saved', saved);
    emit('update:show', false);
  } catch (err) {
    error.value = errorMessageOf(err, '保存预算期间失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="isEdit ? '编辑预算期间' : '新增预算期间'"
    style="width: 520px; max-width: 92vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm label-placement="left" label-width="90" size="small">
      <div class="ec-form-grid">
        <NFormItem label="年度" required>
          <NInputNumber
            :value="form.year"
            :min="2000"
            :max="2100"
            :precision="0"
            style="width: 100%"
            @update:value="onYearChange"
          />
        </NFormItem>
        <NFormItem label="期间名称" required>
          <NInput v-model:value="form.name" placeholder="如 2028年度" />
        </NFormItem>
        <NFormItem label="开始日期" required>
          <NDatePicker
            type="date"
            value-format="yyyy-MM-dd"
            style="width: 100%"
            :formatted-value="form.startDate || null"
            @update:formatted-value="(v: number | string | null) => (form.startDate = typeof v === 'string' ? v : '')"
          />
        </NFormItem>
        <NFormItem label="结束日期" required>
          <NDatePicker
            type="date"
            value-format="yyyy-MM-dd"
            style="width: 100%"
            :formatted-value="form.endDate || null"
            @update:formatted-value="(v: number | string | null) => (form.endDate = typeof v === 'string' ? v : '')"
          />
        </NFormItem>
        <NFormItem class="span-2" label="备注">
          <NInput v-model:value="form.remark" type="textarea" :rows="2" placeholder="选填" />
        </NFormItem>
      </div>
      <p class="hint">只有「编制中」的期间可以编辑；生效与关闭请回到期间列表操作。</p>
      <p v-if="error" class="err" role="alert">{{ error }}</p>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="submit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.hint {
  margin: 0 0 6px;
  font-size: 12px;
  color: var(--ec-muted);
}
.err {
  margin: 0;
  font-size: 12px;
  color: var(--ec-error);
}
</style>
