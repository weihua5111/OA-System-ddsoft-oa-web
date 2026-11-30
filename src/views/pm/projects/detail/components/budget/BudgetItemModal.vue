<script setup lang="ts">
// 20261127-chenweihua：预算行新增/编辑弹窗——科目/名称/计划金额必填；
// 承诺成本（已签未付）单列，不得为负（后端同守卫）。
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmBudgetApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmBudgetItem } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { SUBJECT_OPTIONS } from './budgetShared';

const props = defineProps<{ show: boolean; projectId: string; item: PmBudgetItem | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved', id?: string): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const form = reactive({
  subject: 'labor',
  name: '',
  plannedAmount: null as number | null,
  committedAmount: null as number | null,
  remark: ''
});

const rules: FormRules = {
  subject: { required: true, message: '请选择科目', trigger: ['blur', 'change'] },
  name: { required: true, message: '请输入预算行名称', trigger: ['blur', 'input'] },
  plannedAmount: { required: true, type: 'number', message: '请输入计划金额', trigger: ['blur', 'change'] }
};

watch(
  () => props.show,
  v => {
    if (!v) return;
    const it = props.item;
    Object.assign(form, {
      subject: it?.subject ?? 'labor',
      name: it?.name ?? '',
      plannedAmount: it?.plannedAmount !== null && it?.plannedAmount !== undefined ? Number(it.plannedAmount) : null,
      committedAmount:
        it?.committedAmount !== null && it?.committedAmount !== undefined ? Number(it.committedAmount) : null,
      remark: it?.remark ?? ''
    });
    formRef.value?.restoreValidation();
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.budget-item-modal'));
    return;
  }
  submitting.value = true;
  const body = {
    projectId: props.projectId,
    subject: form.subject,
    name: form.name.trim(),
    plannedAmount: form.plannedAmount,
    committedAmount: form.committedAmount ?? undefined,
    remark: form.remark.trim() || undefined
  };
  const res = props.item
    ? await pmSettle(() => pmBudgetApi.updateItem({ ...body, id: props.item?.id, version: props.item?.version }))
    : await pmSettle(() => pmBudgetApi.createItem(body));
  submitting.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, props.item ? '预算行更新失败' : '预算行创建失败'));
    return;
  }
  message.success(props.item ? '预算行已更新' : '预算行已创建');
  emit('update:show', false);
  emit('saved', props.item ? String(props.item.id) : String(res.data ?? ''));
}
const modalStyle = { width: '640px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="item ? '编辑预算行' : '新建预算行'"
    class="budget-item-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="88">
      <div class="form-section">预算信息</div>
      <div class="form-grid">
        <NFormItem label="科目" path="subject">
          <NSelect v-model:value="form.subject" :options="SUBJECT_OPTIONS" />
        </NFormItem>
        <NFormItem label="名称" path="name">
          <NInput v-model:value="form.name" maxlength="100" placeholder="如：一期开发人力" />
        </NFormItem>
      </div>
      <div class="form-grid">
        <NFormItem label="计划金额" path="plannedAmount">
          <NInputNumber v-model:value="form.plannedAmount" :min="0" :precision="2" class="full-w" placeholder="元">
            <template #prefix>¥</template>
          </NInputNumber>
        </NFormItem>
        <NFormItem label="承诺金额">
          <NInputNumber
            v-model:value="form.committedAmount"
            :min="0"
            :precision="2"
            class="full-w"
            placeholder="已签未付（可选）"
          >
            <template #prefix>¥</template>
          </NInputNumber>
        </NFormItem>
      </div>
      <NFormItem label="备注">
        <NInput v-model:value="form.remark" type="textarea" :rows="2" maxlength="300" placeholder="口径说明（可选）" />
      </NFormItem>
      <p class="form-hint">BAC = Σ预算行计划金额；预算调整应走变更单流程留痕。</p>
    </NForm>
    <template #footer>
      <div class="modal-footer">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="submit">保存</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.budget-item-modal {
  width: 560px;
  max-width: calc(100vw - 32px);
}
.form-section {
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 16px;
}
.full-w {
  width: 100%;
}
.form-hint {
  margin: 0;
  font-size: 12px;
  color: var(--text-3);
}
.modal-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
