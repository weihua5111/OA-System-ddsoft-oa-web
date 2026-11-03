<script setup lang="ts">
/**
 * 群发任务新增 / 编辑弹窗（短信 / 邮件共用）
 *
 * 20261026-chenweihua：
 * - 表单里不出现状态字段 —— 群发状态是「未提交 → 待审核 → 待发送 → 已发送」的流转，
 *   由审核与发送两个独立动作推进，表单改状态会绕过审核直接置为已发送；
 * - 目标口径切换时清空已选目标：客户 id 与联系人 id 是两套不同的主键，
 *   混在一起提交后端根本没法解析成同一批收件人。
 */
import { computed, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { MASS_SEND_TARGET_TYPE_OPTIONS } from '@/views/crms/marketing/massSend';
import type { MassSendPayload, MassSendRow, MassSendTargetType } from '@/views/crms/marketing/massSend';
import type { MassSendContactOption } from '@/views/crms/marketing/components/useMassSendTargets';
import type { CrmPickerOption } from '@/views/crms/utils/crm-picker';

interface Props {
  /** 编辑时的原始任务；为 null 表示新增 */
  task: MassSendRow | null;
  /** 客户候选项 */
  customerOptions: CrmPickerOption[];
  /** 联系人候选项 */
  contactOptions: MassSendContactOption[];
  /** 候选项加载中 */
  optionsLoading: boolean;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  submit: [payload: MassSendPayload];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

const form = reactive({
  taskName: '',
  content: '',
  targetType: 'customer' as MassSendTargetType,
  targetIds: [] as string[],
  remark: ''
});

const isEdit = computed(() => props.task !== null);

/** 目标候选项随口径切换 */
const targetOptions = computed<CrmPickerOption[]>(() =>
  form.targetType === 'customer' ? props.customerOptions : props.contactOptions
);

/** 打开时按原始任务回填；新增时用空表单 */
watch(
  () => [show.value, props.task] as const,
  () => {
    if (!show.value) return;
    const source = props.task;
    form.taskName = source?.taskName ?? '';
    form.content = source?.content ?? '';
    form.targetType = source?.targetType === 'contact' ? 'contact' : 'customer';
    form.targetIds = source?.targetIds ? [...source.targetIds] : [];
    form.remark = source?.remark ?? '';
  },
  { immediate: true }
);

/** 口径切换后旧目标不再可用 */
watch(
  () => form.targetType,
  () => {
    form.targetIds = [];
  }
);

function handleSubmit(): void {
  const taskName = form.taskName.trim();
  if (!taskName) {
    message.warning('请填写任务名称');
    return;
  }
  if (!form.content.trim()) {
    message.warning('请填写群发内容');
    return;
  }
  if (!form.targetIds.length) {
    message.warning('请选择群发目标');
    return;
  }
  const payload: MassSendPayload = {
    taskName,
    content: form.content.trim(),
    targetType: form.targetType,
    targetIds: [...form.targetIds],
    targetCount: form.targetIds.length,
    remark: form.remark.trim() || undefined
  };
  emit('submit', payload);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '960px', maxHeight: '85vh' }"
    class="mass-send-form"
    :title="isEdit ? '编辑群发任务' : '新增群发任务'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="88" size="small">
      <NFormItem label="任务名称" required>
        <NInput
          :value="form.taskName"
          placeholder="一句话说清这次群发是做什么"
          @update:value="v => (form.taskName = v)"
        />
      </NFormItem>
      <NFormItem label="群发内容" required>
        <NInput
          :value="form.content"
          type="textarea"
          :rows="5"
          placeholder="群发正文"
          @update:value="v => (form.content = v)"
        />
      </NFormItem>
      <NFormItem label="目标口径">
        <NSelect
          :value="form.targetType"
          :options="MASS_SEND_TARGET_TYPE_OPTIONS"
          class="mass-send-form__field"
          @update:value="v => (form.targetType = v)"
        />
      </NFormItem>
      <NFormItem label="群发目标" required>
        <NSelect
          :value="form.targetIds"
          multiple
          filterable
          :options="targetOptions"
          :loading="optionsLoading"
          max-tag-count="responsive"
          placeholder="选择群发目标"
          class="mass-send-form__field"
          @update:value="v => (form.targetIds = v)"
        />
      </NFormItem>
      <NFormItem label="备注">
        <NInput
          :value="form.remark"
          type="textarea"
          :rows="2"
          placeholder="选填"
          @update:value="v => (form.remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mass-send-form {
  width: 960px;
}

.mass-send-form__field {
  width: 100%;
}
</style>
