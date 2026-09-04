<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    title="数据选择器配置"
    :style="{ width: '80%' }"
    :close-on-esc="false"
    @after-leave="handleClose"
  >
    <n-form label-placement="left" label-width="120px" :model="formData">
      <n-form-item label="选择器名称">
        <n-input v-model:value="formData.selectorName" placeholder="请输入选择器名称" />
      </n-form-item>
      <n-form-item label="数据来源">
        <n-select
          v-model:value="formData.selectorType"
          :options="selectorTypeOptions"
          style="width: 200px"
        />
      </n-form-item>
    </n-form>
    <template #footer>
      <n-flex justify="flex-end" :size="12">
        <n-button @click="handleClose">取消</n-button>
        <n-button type="primary" @click="handleConfirm">确定</n-button>
      </n-flex>
    </template>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { NModal, NForm, NFormItem, NInput, NSelect, NFlex, NButton } from 'naive-ui';


const props = defineProps<{
  modelValue?: boolean;
  data?: {
    name?: string;
    type?: string;
    [key: string]: any;
  };
}>();

const emit = defineEmits(['update:modelValue', 'confirm']);

const visible = ref(false);

const formData = ref({
  selectorName: '',
  selectorType: 'excel',
});

const selectorTypeOptions = [
  { label: '电子表格', value: 'excel' },
  { label: '本地数据库', value: 'localDatabase' },
  { label: '第三方数据库', value: 'foreignDatabase' },
];

watch(
  () => props.modelValue,
  (val) => {
    visible.value = val;
  },
  { immediate: true },
);

watch(
  () => props.data,
  (val) => {
    if (val && Object.keys(val).length > 0) {
      formData.value.selectorName = val.name || '';
      formData.value.selectorType =
        val.type === '1' ? 'excel' : val.type === '2' ? 'localDatabase' : 'foreignDatabase';
    }
  },
  { immediate: true },
);

function handleClose() {
  visible.value = false;
  emit('update:modelValue', false);
}

function handleConfirm() {
  emit('confirm', formData.value);
  handleClose();
}
</script>

<style scoped>
.data-selector-container {
  padding: 20px 0;
}
</style>
