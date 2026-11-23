<script lang="ts" setup>
import { ref } from 'vue';

defineProps({
  accept: {
    type: String,
    default: 'image/*'
  }
});

const emit = defineEmits<{
  (event: 'change', payload: FileList): void;
}>();

const inputRef = ref<HTMLInputElement>();

const handleClick = () => {
  if (!inputRef.value) return;
  inputRef.value.value = '';
  inputRef.value.click();
};
const handleChange = (e: Event) => {
  const files = (e.target as HTMLInputElement).files;
  if (files) emit('change', files);
};
</script>

<template>
  <div
    class="file-input"
    role="button"
    tabindex="0"
    @click="handleClick()"
    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
  >
    <slot></slot>
    <input
      ref="inputRef"
      class="input"
      type="file"
      name="upload"
      :accept="accept"
      @change="$event => handleChange($event)"
    />
  </div>
</template>

<style lang="scss" scoped>
.input {
  display: none;
}
</style>
