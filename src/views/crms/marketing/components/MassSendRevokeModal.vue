<script setup lang="ts">
/**
 * 撤销群发弹窗（原型《短信群发》《邮件群发》《群发审核》里的「撤销群发」面板）
 *
 * 20261030-chenweihua：原型要求撤销必须填原因（空着不让撤），
 * 这里保留这条校验；但后端的撤销接口只收 id、不收原因 ——
 * 原因先在前端拦住并如实提示「暂不落库」，不能假装已经存下来了。
 */
import { computed, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';

interface Props {
  /** 被撤销的任务名 */
  taskName?: string | null;
  /** 提交中 */
  submitting: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  /** 提交撤销：reason 为撤销原因 */
  submit: [reason: string];
}>();

const show = defineModel<boolean>('show', { required: true });

const message = useMessage();

/** 撤销原因 */
const reason = ref('');

/** 弹窗标题 */
const title = computed(() => (props.taskName ? `撤销群发「${props.taskName}」` : '撤销群发'));

/** 原型里的必填提示（一直显示，让人知道这一栏不是可选的） */
const REQUIRED_TIP = '撤销群发，需要填写撤销原因';

/** 后端接口没有原因入参的说明 */
const REASON_TIP = '后端撤销接口目前不收原因，撤销原因暂时不落库（进度总表 BP-07）。';

watch(
  () => show.value,
  value => {
    if (value) reason.value = '';
  }
);

function handleSubmit(): void {
  const text = reason.value.trim();
  if (!text) {
    message.warning(REQUIRED_TIP);
    return;
  }
  emit('submit', text);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :style="{ width: '760px', maxHeight: '85vh' }"
    class="mass-send-revoke"
    :title="title"
    :bordered="false"
    :segmented="{ content: true }"
    @update:show="v => (show = v)"
  >
    <NForm class="crm-form-grid" label-placement="left" size="small">
      <NFormItem label="撤销原因">
        <NInput
          :value="reason"
          type="textarea"
          :rows="3"
          placeholder="请填写撤销群发原因"
          @update:value="v => (reason = v)"
        />
      </NFormItem>
    </NForm>

    <NText depth="3" class="mass-send-revoke__tip">{{ REQUIRED_TIP }}</NText>
    <NAlert type="warning" :bordered="false" size="small">
      {{ REASON_TIP }}
    </NAlert>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="show = false">取消</NButton>
        <NButton type="primary" :loading="props.submitting" @click="handleSubmit">撤销群发</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mass-send-revoke {
  width: 760px;
}

.mass-send-revoke__tip {
  display: block;
  margin-bottom: 8px;
}
</style>
