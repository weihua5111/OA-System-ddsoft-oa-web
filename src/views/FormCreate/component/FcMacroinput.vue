<script setup lang="ts">
import { ref, watch } from 'vue';

const props = defineProps<{
  column?: Record<string, any>;
  value?: string;
}>();

const emit = defineEmits<{
  (e: 'input', val: string): void;
  (e: 'change', val: string): void;
}>();

const inputValue = ref(props.value || '');

function handleInput(val: string) {
  emit('input', val);
}

function handleChange(val: string) {
  emit('change', val);
}

watch(
  () => props.value,
  val => {
    inputValue.value = val || '';
  },
  { immediate: true }
);
</script>

<template>
  <div class="fc-macroinput">
    <ElInput
      v-model="inputValue"
      :placeholder="column?.placeholder || ''"
      :readonly="column?.readonly"
      :disabled="column?.disabled"
      :clearable="!column?.readonly"
      @input="handleInput"
      @change="handleChange"
    ></ElInput>
  </div>
</template>

<style scoped>
.fc-macroinput {
  width: 100%;
}
</style>
