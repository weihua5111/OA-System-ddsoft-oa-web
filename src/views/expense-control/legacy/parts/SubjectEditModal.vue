<script setup lang="ts">
// 20261229-chenweihua：费用科目新增/编辑弹窗（树形层级、是否控预算、默认控制方式）。
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NInputNumber, NModal, NSelect, NSpace, NSwitch } from 'naive-ui';
import type { ExpenseControlMode, ExpenseSubject, ExpenseSubjectSaveParams } from '@/types/api/expense-control';
import { errorMessageOf, expenseDataSource } from '../../adapter';
import { CONTROL_MODE_LABEL, selectOptionsOf } from '../../components/labels';
import { controlModeDescription } from '../../ai-native/semantic';

const props = defineProps<{
  show: boolean;
  subject: ExpenseSubject | null;
  subjects: ExpenseSubject[];
  defaultParentId?: string | null;
}>();
const emit = defineEmits<{ 'update:show': [value: boolean]; saved: [subject: ExpenseSubject] }>();

const saving = ref(false);
const error = ref('');
const form = reactive<ExpenseSubjectSaveParams>({
  id: undefined,
  code: '',
  name: '',
  parentId: null,
  enabled: true,
  controlBudget: true,
  defaultControlMode: 'SOFT',
  sort: 1,
  remark: ''
});

const isEdit = computed(() => Boolean(props.subject));
const modeOptions = selectOptionsOf(CONTROL_MODE_LABEL);
const parentOptions = computed(() => [
  { label: '（顶级科目）', value: '' },
  ...props.subjects
    .filter(s => s.id !== props.subject?.id)
    .map(s => ({ label: `${s.parentId ? '\u3000' : ''}${s.code} ${s.name}`, value: s.id }))
]);
const modeHint = computed(() => controlModeDescription(form.defaultControlMode));

watch(
  () => props.show,
  visible => {
    if (!visible) return;
    error.value = '';
    if (props.subject) {
      Object.assign(form, {
        id: props.subject.id,
        code: props.subject.code,
        name: props.subject.name,
        parentId: props.subject.parentId,
        enabled: props.subject.enabled,
        controlBudget: props.subject.controlBudget,
        defaultControlMode: props.subject.defaultControlMode,
        sort: props.subject.sort,
        remark: props.subject.remark ?? ''
      });
    } else {
      Object.assign(form, {
        id: undefined,
        code: '',
        name: '',
        parentId: props.defaultParentId ?? null,
        enabled: true,
        controlBudget: true,
        defaultControlMode: 'SOFT' as ExpenseControlMode,
        sort: 1,
        remark: ''
      });
    }
  }
);

async function submit(): Promise<void> {
  error.value = '';
  if (!form.code.trim() || !form.name.trim()) {
    error.value = '请填写科目编码与科目名称。';
    return;
  }
  saving.value = true;
  try {
    const saved = await expenseDataSource.saveSubject({
      ...form,
      code: form.code.trim(),
      name: form.name.trim(),
      parentId: form.parentId || null,
      sort: Number(form.sort) || 0,
      remark: (form.remark || '').trim()
    });
    emit('saved', saved);
    emit('update:show', false);
  } catch (err) {
    error.value = errorMessageOf(err, '保存费用科目失败');
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="isEdit ? '编辑费用科目' : '新增费用科目'"
    style="width: 560px; max-width: 92vw"
    :mask-closable="false"
    @update:show="(v: boolean) => emit('update:show', v)"
  >
    <NForm label-placement="left" label-width="100" size="small">
      <div class="ec-form-grid">
        <NFormItem label="科目编码" required>
          <NInput v-model:value="form.code" placeholder="如 201" :disabled="isEdit" />
        </NFormItem>
        <NFormItem label="科目名称" required>
          <NInput v-model:value="form.name" placeholder="如 差旅费（交通住宿）" />
        </NFormItem>
        <NFormItem label="上级科目">
          <NSelect v-model:value="form.parentId" :options="parentOptions" />
        </NFormItem>
        <NFormItem label="排序">
          <NInputNumber v-model:value="form.sort" :min="0" :precision="0" style="width: 100%" />
        </NFormItem>
        <NFormItem label="是否控预算">
          <NSwitch v-model:value="form.controlBudget" />
        </NFormItem>
        <NFormItem label="默认控制方式">
          <NSelect v-model:value="form.defaultControlMode" :options="modeOptions" />
        </NFormItem>
        <NFormItem label="启用状态">
          <NSwitch v-model:value="form.enabled">
            <template #checked>启用</template>
            <template #unchecked>停用</template>
          </NSwitch>
        </NFormItem>
        <NFormItem class="span-2" label="备注">
          <NInput v-model:value="form.remark" type="textarea" :rows="2" placeholder="选填" />
        </NFormItem>
      </div>
      <p class="hint">默认控制方式：{{ modeHint }}</p>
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
