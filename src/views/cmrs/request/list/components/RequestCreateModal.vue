<script setup lang="ts">
/**
 * 发起办工申请弹窗
 *
 * 20261026-chenweihua：
 * - 业务类型只列契约 §3.6 里真实存在的办公事务类枚举（请假 / 出差 / 借款 / 请示 / 拜访），
 *   不编造一个「办工申请」的 bizType —— 后端枚举是白名单，编出来的值会被直接拒掉；
 * - 申请人取当前登录人，编号与申请时间由服务端生成，前端不传。
 */
import { reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { CRM_APPROVAL_BIZ_TYPE_LABEL } from '@/types/api/cmrs';
import { buildCrmOptions } from '@/views/cmrs/utils/dict';
import type { CrmApprovalBizType, CrmApprovalCmd } from '@/types/api/cmrs';

defineProps<Props>();

const emit = defineEmits<{
  submit: [payload: CrmApprovalCmd];
}>();

/** 办公事务类业务类型：办工申请的实际口径（契约 §3.6 中与办公事务相关的枚举） */
const REQUEST_BIZ_TYPES: CrmApprovalBizType[] = ['leave', 'travel', 'loan', 'request', 'visit'];

interface Props {
  /** 提交中 */
  submitting: boolean;
}

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 只保留办公事务类的业务类型 */
const bizTypeOptions = buildCrmOptions(CRM_APPROVAL_BIZ_TYPE_LABEL).filter(item =>
  REQUEST_BIZ_TYPES.includes(item.value as CrmApprovalBizType)
);

const form = reactive({
  bizType: 'request' as CrmApprovalBizType,
  bizName: '',
  bizAmount: null as number | null,
  remark: ''
});

watch(show, () => {
  if (!show.value) return;
  form.bizType = 'request';
  form.bizName = '';
  form.bizAmount = null;
  form.remark = '';
});

function handleSubmit(): void {
  const bizName = form.bizName.trim();
  if (!bizName) {
    message.warning('请填写申请事由');
    return;
  }
  const payload: CrmApprovalCmd = {
    bizType: form.bizType,
    bizName,
    bizAmount: form.bizAmount,
    formData: form.remark.trim() ? { remark: form.remark.trim() } : {}
  };
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="request-create"
    title="发起办工申请"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm label-placement="left" label-width="88" size="small">
      <NFormItem label="申请类型" required>
        <NSelect :value="form.bizType" :options="bizTypeOptions" @update:value="v => (form.bizType = v)" />
      </NFormItem>
      <NFormItem label="申请事由" required>
        <NInput
          :value="form.bizName"
          placeholder="例如：下周三客户现场支持出差"
          @update:value="v => (form.bizName = v)"
        />
      </NFormItem>
      <NFormItem label="金额">
        <NInputNumber
          :value="form.bizAmount"
          :min="0"
          :precision="2"
          class="request-create__field"
          @update:value="v => (form.bizAmount = v)"
        />
      </NFormItem>
      <NFormItem label="申请说明">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="3"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交申请</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.request-create {
  width: 520px;
}

.request-create__field {
  width: 100%;
}
</style>
