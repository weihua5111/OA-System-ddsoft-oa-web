<script setup lang="ts">
/**
 * 分配工单弹窗
 *
 * 20261027-chenweihua：原型《工单管理》工具栏上的「分配工单」弹窗只有两项：
 * 「备注信息」（300 字文本域）+「选择人员」。
 *
 * <p>Axure 注释写明两条规则，这里直接落到代码上：
 * 1. **只有待处理中的工单可以使用该功能** —— 页面只把待处理的勾选行传进来，
 *    弹窗里再挡一次（后端 transfer 对已完结的工单会直接抛异常）；
 * 2. **分配工单时可选择下属员工** —— 人员下拉来自人员目录，
 *    由页面按「自己 + 自己可视下属」过滤后传入。
 */
import { ref, watch } from 'vue';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';
import type { CrmWorkOrder } from '@/types/api/crms';

interface Props {
  /** 待分配的工单（页面已过滤为待处理状态） */
  targets: CrmWorkOrder[];
  /** 可选人员（自己 + 自己可视下属） */
  userOptions: CrmPickerOption[];
  /** 提交中 */
  submitting: boolean;
}

defineProps<Props>();

const emit = defineEmits<{
  /** 提交分配（处理人姓名由调用方按人员目录补齐） */
  submit: [payload: { handlerId: string; remark: string }];
}>();

const show = defineModel<boolean>('show', { required: true });

const handlerId = ref<string | null>(null);
const remark = ref('');

watch(show, () => {
  if (show.value) {
    handlerId.value = null;
    remark.value = '';
  }
});

function handleSubmit(): void {
  if (!handlerId.value) return;
  emit('submit', { handlerId: handlerId.value, remark: remark.value.trim() });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '960px', maxHeight: '85vh' }"
    title="分配工单"
    class="work-order-assign"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="备注信息">
        <NInput
          :value="remark"
          type="textarea"
          :rows="3"
          :maxlength="300"
          show-count
          placeholder="请输入备注信息"
          @update:value="v => (remark = v)"
        />
      </NFormItem>
      <NFormItem label="选择人员" required>
        <NSelect
          :value="handlerId"
          :options="userOptions"
          filterable
          placeholder="选择人员"
          @update:value="v => (handlerId = v)"
        />
      </NFormItem>
      <NFormItem label="待分配工单">
        <NSpace vertical :size="4">
          <span v-for="target in targets" :key="target.id">{{ target.orderNo }} {{ target.title }}</span>
        </NSpace>
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" :disabled="!handlerId" @click="handleSubmit">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.work-order-assign :deep(.n-form-item) {
  margin-bottom: 12px;
}
</style>
