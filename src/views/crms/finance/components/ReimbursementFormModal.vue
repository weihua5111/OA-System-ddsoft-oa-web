<script setup lang="ts">
/**
 * 报销单新增 / 编辑弹窗
 *
 * 20261026-chenweihua：申请人由后端按当前登录人兜底（ReimbursementApplicationService.create），
 * 前端只回填显示；金额跟着勾选的费用自动汇总 ——
 * 手工填金额而明细是另一批费用，审批通过后账目就对不上，事后只能靠人肉核对。
 */
import { computed, reactive, watch } from 'vue';
import { getLoginUser } from '@/utils/sso';
import type { CrmReimbursement, CrmReimbursementCmd } from '@/types/api/crms';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 编辑时的原始报销单；为 null 表示新增 */
  reimbursement: CrmReimbursement | null;
  /** 可关联的费用下拉选项（未报销的费用） */
  expenseOptions: CrmPickerOption[];
  /** 费用金额，用于自动汇总 */
  expenseAmounts: Record<string, number>;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交表单 */
  submit: [payload: CrmReimbursementCmd];
}>();

const show = defineModel<boolean>('show', { required: true });

const form = reactive({
  reimbursementNo: '',
  applicantId: null as string | null,
  applicantName: '',
  /** 报销部门（后端报销单没有部门列，先显示「—」，BP-11 补齐后接上） */
  deptName: '',
  // NInputNumber 清空时回传 null，字段按可空声明，提交时再兜底成 0
  amount: null as number | null,
  expenseIds: [] as string[],
  remark: ''
});

const isEdit = computed(() => props.reimbursement !== null);

watch(
  () => [show.value, props.reimbursement] as const,
  () => {
    if (!show.value) return;
    const source = props.reimbursement;
    const user = getLoginUser();
    form.reimbursementNo = source?.reimbursementNo ?? '';
    form.applicantId = source?.applicantId ?? user?.userId ?? null;
    form.applicantName = source?.applicantName ?? user?.name ?? '';
    form.deptName = '';
    form.amount = source?.amount ?? null;
    form.expenseIds = [...(source?.expenseIds ?? [])];
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

/** 勾选的费用变化时重算金额；编辑态不覆盖用户手工改过的金额 */
watch(
  () => form.expenseIds.join(','),
  () => {
    if (isEdit.value) return;
    const sum = form.expenseIds.reduce((acc, id) => acc + (props.expenseAmounts[id] ?? 0), 0);
    form.amount = Number(sum.toFixed(2));
  }
);

function handleSubmit(): void {
  if (!form.reimbursementNo.trim()) return;
  const payload: CrmReimbursementCmd = {
    reimbursementNo: form.reimbursementNo.trim(),
    applicantId: form.applicantId ?? undefined,
    applicantName: form.applicantName || undefined,
    amount: form.amount ?? 0,
    expenseIds: [...form.expenseIds],
    remark: form.remark.trim() || undefined
  };
  if (props.reimbursement) payload.id = props.reimbursement.id;
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '1080px', maxHeight: '85vh' }"
    class="finance-form"
    :title="isEdit ? '编辑报销单' : '添加报销单'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="96" size="small">
      <h4 class="finance-form__group">报销信息</h4>
      <NFormItem label="报销单号：" required>
        <NInput
          :value="form.reimbursementNo"
          placeholder="如 REI-2026-001"
          @update:value="v => (form.reimbursementNo = v)"
        />
      </NFormItem>
      <NFormItem label="报销人员：">
        <NInput :value="form.applicantName" disabled />
      </NFormItem>
      <NFormItem label="报销部门：">
        <NInput :value="form.deptName" disabled placeholder="—" />
      </NFormItem>
      <NFormItem label="费用编号/名称">
        <NSelect
          :value="form.expenseIds"
          :options="expenseOptions"
          multiple
          filterable
          clearable
          placeholder="勾选本次报销的费用"
          @update:value="v => (form.expenseIds = v)"
        />
      </NFormItem>
      <NFormItem label="报销合计金额：" required>
        <NInputNumber
          :value="form.amount"
          :min="0"
          :precision="2"
          class="finance-form__field"
          @update:value="v => (form.amount = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <NText depth="3" class="finance-form__hint">
      报销金额按勾选费用自动汇总，可手工微调；保存后状态为「审批中」，需提交审批后由财务审批。
    </NText>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.finance-form__field {
  width: 100%;
}

.finance-form__hint {
  display: block;
  font-size: 12px;
}
</style>
