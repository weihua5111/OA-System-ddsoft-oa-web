<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B2-WP3）
 * B2 表单 / 输入类组件渲染器：mention（NMention）/ inputOtp（NInputOtp）。
 * 本地状态仅用于画布/预览内交互模拟；props 或 revision 变化时回到节点配置值。
 */
import { computed, ref, watch } from 'vue';
import { NInputOtp, NMention } from 'naive-ui';
import type { ComponentSchema } from '../../types/schema';
import { inputOtpView, mentionView } from '../../core/ui/read';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
}>();

defineOptions({ name: 'StudioB2FormKit' });

function viewOf<T>(read: (source: Record<string, unknown> | undefined) => T) {
  return computed<T>(() => {
    void props.revision;
    return read(props.node?.props);
  });
}

const mention = viewOf(mentionView);
const inputOtp = viewOf(inputOtpView);

const mentionState = ref(mention.value.value);
watch(mention, value => {
  mentionState.value = value.value;
});

function onMentionUpdate(value: string | null) {
  mentionState.value = value ?? '';
}

function toOtpChars(value: string, length: number): string[] {
  const chars = Array.from(value).slice(0, length);
  while (chars.length < length) chars.push('');
  return chars;
}

const otpState = ref<string[]>(toOtpChars(inputOtp.value.value, inputOtp.value.length));
watch(inputOtp, value => {
  otpState.value = toOtpChars(value.value, value.length);
});

function onOtpUpdate(value: string[]) {
  otpState.value = Array.isArray(value) ? [...value] : [];
}
</script>

<template>
  <div class="studio-basic-ui__pane studio-b2-form-kit">
    <NMention
      v-if="node.type === 'mention'"
      :value="mentionState"
      :options="mention.options"
      :prefix="mention.prefix"
      :separator="mention.separator"
      :placeholder="mention.placeholder"
      :disabled="mention.disabled"
      :size="mention.size"
      :to="false"
      @update:value="onMentionUpdate"
    />
    <NInputOtp
      v-else-if="node.type === 'inputOtp'"
      :value="otpState"
      :length="inputOtp.length"
      :mask="inputOtp.mask"
      :disabled="inputOtp.disabled"
      :size="inputOtp.size"
      :gap="inputOtp.gap"
      :placeholder="inputOtp.placeholder"
      @update:value="onOtpUpdate"
    />
  </div>
</template>

<style scoped>
.studio-basic-ui__pane {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 2px;
  overflow: hidden;
}

.studio-b2-form-kit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 6px;
}
</style>
