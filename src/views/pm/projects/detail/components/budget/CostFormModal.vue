<script setup lang="ts">
// 20261127-chenweihua：费用记录新增/编辑弹窗——金额可负（负数即红冲冲销）；
// 凭证走全局 OssUpload（上传后登记 ossId）；仅手工单可编辑（工时归集单后端只读）。
import { nextTick, reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import type { FormInst, FormRules } from 'naive-ui';
import { pmCostApi } from '@/service/api/pm';
import { requestErrorText } from '@/utils/info';
import { focusFirstFormError } from '@/views/pm/composables/form-error';
import type { PmCostRecord } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { SUBJECT_OPTIONS } from './budgetShared';

const props = defineProps<{ show: boolean; projectId: string; record: PmCostRecord | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void; (e: 'saved'): void }>();

const message = useMessage();
const formRef = ref<FormInst | null>(null);
const submitting = ref(false);

const form = reactive({
  costDate: null as string | null,
  subject: 'other',
  amount: null as number | null,
  voucher: '',
  remark: ''
});

const rules: FormRules = {
  costDate: { required: true, message: '请选择费用日期', trigger: ['blur', 'change'] },
  subject: { required: true, message: '请选择科目', trigger: ['blur', 'change'] },
  amount: {
    required: true,
    type: 'number',
    validator: (_rule, value: number | null) => {
      if (value === null || value === undefined) return new Error('请输入金额');
      if (value === 0) return new Error('金额不能为 0');
      return true;
    },
    trigger: ['blur', 'change']
  }
};

watch(
  () => props.show,
  v => {
    if (!v) return;
    const r = props.record;
    Object.assign(form, {
      costDate: r?.costDate ?? null,
      subject: r?.subject ?? 'other',
      amount: r?.amount !== null && r?.amount !== undefined ? Number(r.amount) : null,
      voucher: r?.voucherOssId ? String(r.voucherOssId) : '',
      remark: r?.remark ?? ''
    });
    formRef.value?.restoreValidation();
  }
);

async function submit() {
  try {
    await formRef.value?.validate();
  } catch {
    nextTick(() => focusFirstFormError('.cost-form-modal'));
    return;
  }
  submitting.value = true;
  const body = {
    projectId: props.projectId,
    costDate: form.costDate,
    subject: form.subject,
    amount: form.amount,
    voucherOssId: form.voucher || null,
    remark: form.remark.trim() || undefined
  };
  const res = props.record
    ? await pmSettle(() => pmCostApi.update({ ...body, id: props.record?.id }))
    : await pmSettle(() => pmCostApi.create(body));
  submitting.value = false;
  if (!res.ok) {
    message.error(requestErrorText(res.error, props.record ? '费用更新失败' : '费用登记失败'));
    return;
  }
  message.success(props.record ? '费用已更新' : '费用已登记');
  emit('update:show', false);
  emit('saved');
}
const modalStyle = { width: '640px', maxWidth: 'calc(100vw - 32px)' }; // 20261127-chenweihua：NModal 卡片会 teleport 到 body，宽度只能用行内 style 传给卡片，scoped CSS 命中不到
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="modalStyle"
    :title="record ? '编辑费用记录' : '登记费用'"
    class="cost-form-modal"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" label-width="88">
      <div class="form-section">费用信息</div>
      <div class="form-grid">
        <NFormItem label="费用日期" path="costDate">
          <NDatePicker v-model:formatted-value="form.costDate" type="date" value-format="yyyy-MM-dd" class="full-w" />
        </NFormItem>
        <NFormItem label="科目" path="subject">
          <NSelect v-model:value="form.subject" :options="SUBJECT_OPTIONS" />
        </NFormItem>
      </div>
      <NFormItem label="金额" path="amount">
        <NInputNumber v-model:value="form.amount" :precision="2" class="full-w" placeholder="负数表示红冲冲销">
          <template #prefix>¥</template>
        </NInputNumber>
      </NFormItem>
      <NFormItem label="凭证附件">
        <OssUpload v-model:value="form.voucher" :max="1" />
      </NFormItem>
      <NFormItem label="备注">
        <NInput v-model:value="form.remark" type="textarea" :rows="2" maxlength="300" placeholder="费用说明（可选）" />
      </NFormItem>
      <p class="form-hint">费用计入项目实际成本 AC；负数金额为红冲冲销。工时归集成本由审批链路写入，不在此修改。</p>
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
.cost-form-modal {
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
