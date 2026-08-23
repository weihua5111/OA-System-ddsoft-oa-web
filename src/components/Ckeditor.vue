<script setup lang="ts">
import { computed } from 'vue';
import { Ckeditor as CkeditorComponent } from '@ckeditor/ckeditor5-vue';
import ClassicEditor from '@ckeditor/ckeditor5-build-classic';

defineOptions({ name: 'Ckeditor' });

interface Props {
  modelValue?: string;
  configs?: boolean | Record<string, unknown>;
  type?: string;
  placeholder?: string;
  border?: boolean;
  disabled?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  configs: true,
  type: 'ClassicEditor',
  placeholder: '应用说明',
  border: true,
  disabled: false
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
}>();

const editorData = computed({
  get: () => props.modelValue || '',
  set: value => emit('update:modelValue', value)
});

const editorConfig = computed(() => {
  // CKEditor 5 v44+ 强制要求 licenseKey；本项目按 GPL 2+ 自托管使用，传 'GPL' 即可消除 license-key-missing 警告
  // 允许外部 configs 覆盖 licenseKey（如提供商业授权），但若未指定则用 'GPL' 兜底
  const baseConfig = {
    licenseKey: 'GPL',
    placeholder: props.placeholder,
    toolbar: [
      'heading',
      '|',
      'bold',
      'italic',
      'link',
      'bulletedList',
      'numberedList',
      '|',
      'outdent',
      'indent',
      '|',
      'blockQuote',
      'insertTable',
      'undo',
      'redo'
    ]
  };

  if (typeof props.configs === 'object' && props.configs !== null) {
    const { licenseKey, ...rest } = props.configs as Record<string, unknown>;
    return {
      ...baseConfig,
      ...rest,
      licenseKey: licenseKey ?? baseConfig.licenseKey
    };
  }
  return baseConfig;
});

</script>

<template>
  <div class="legacy-ckeditor" :class="{ 'legacy-ckeditor--borderless': !border }">
    <CkeditorComponent
      v-model="editorData"
      :editor="ClassicEditor"
      :config="editorConfig"
      :disabled="disabled"
    />
  </div>
</template>

<style scoped>
.legacy-ckeditor {
  width: 100%;
}

.legacy-ckeditor--borderless :deep(.ck.ck-editor__main > .ck-editor__editable) {
  border: 0;
}

:deep(.ck.ck-editor__editable_inline) {
  min-height: 180px;
}
</style>
