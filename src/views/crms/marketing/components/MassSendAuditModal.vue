<script setup lang="ts">
/**
 * 群发任务审核弹窗（短信 / 邮件共用）
 *
 * 20261026-chenweihua：审核只有「通过 / 不通过 + 意见」两个输入，
 * 拆出来是为了两个群发页面的审核弹窗长得一模一样；不通过时意见必填 ——
 * 只给一个「已驳回」而不说理由，群里根本不知道要改什么。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';

interface Props {
  /** 任务名称（审核对象的提示文案） */
  taskName?: string | null;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交审核：pass 为通过与否，remark 为审核意见 */
  submit: [payload: { pass: boolean; remark: string }];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 是否通过 */
const pass = ref(true);
/** 审核意见 */
const remark = ref('');

const isEdit = computed(() => Boolean(props.taskName));

watch(
  () => show.value,
  value => {
    if (!value) return;
    pass.value = true;
    remark.value = '';
  }
);

function handleSubmit(): void {
  if (!pass.value && !remark.value.trim()) {
    message.warning('不通过时必须填写审核意见');
    return;
  }
  emit('submit', { pass: pass.value, remark: remark.value.trim() });
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="mass-send-audit"
    :title="isEdit ? `审核群发任务「${taskName}」` : '审核群发任务'"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" label-width="72" size="small">
      <NFormItem label="审核结果">
        <NRadioGroup :value="pass" @update:value="v => (pass = v)">
          <NRadioButton :value="true">通过</NRadioButton>
          <NRadioButton :value="false">不通过</NRadioButton>
        </NRadioGroup>
      </NFormItem>
      <NFormItem label="审核意见" :required="!pass">
        <NInput
          :value="remark"
          type="textarea"
          :rows="3"
          placeholder="不通过时必填"
          @update:value="v => (remark = v)"
        />
      </NFormItem>
    </NForm>
    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="submitting" @click="handleSubmit">提交审核</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mass-send-audit {
  width: 760px;
}
</style>
