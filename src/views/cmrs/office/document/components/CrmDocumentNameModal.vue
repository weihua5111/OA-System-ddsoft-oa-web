<script setup lang="ts">
/**
 * 文档「改名 / 新建文件夹」名称输入弹窗
 *
 * 20261027-chenweihua：这两个动作都需要用户输入一个名字，
 * 而 `useDialog()` 的 content 只能放文本、放不了输入框 ——
 * 所以单独做一个带输入框的弹窗，两处共用。
 */
import { ref, watch } from 'vue';

interface Props {
  /** 弹窗开关 */
  show: boolean;
  /** 弹窗标题 */
  title: string;
  /** 输入框提示 */
  placeholder?: string;
  /** 默认值 */
  defaultValue?: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  'update:show': [value: boolean];
  /** 用户确认（带输入值） */
  confirm: [value: string];
}>();

const value = ref('');

watch(
  () => props.show,
  shown => {
    if (!shown) return;
    value.value = props.defaultValue ?? '';
  }
);

function handleConfirm(): void {
  const next = value.value.trim();
  if (!next) return;
  emit('confirm', next);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="crm-document-name"
    :title="title"
    :bordered="false"
    @update:show="v => emit('update:show', v)"
  >
    <NInput
      :value="value"
      :placeholder="props.placeholder ?? '请输入名称'"
      @update:value="v => (value = v)"
      @keyup:enter="handleConfirm"
    />
    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :disabled="!value.trim()" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.crm-document-name {
  width: 420px;
}
</style>
