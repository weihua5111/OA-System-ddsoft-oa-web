<template>
  <n-modal v-model:show="showModal" preset="card" title="发布表单到市场" style="width: 500px" @confirm="handleConfirm">
    <n-form ref="formRef" :model="formData" label-placement="top">
      <n-form-item label="选择表单" path="formId">
        <n-select
          v-model:value="formData.formId"
          :options="formOptions"
          placeholder="请选择要发布的表单"
          filterable
          @update:value="handleFormSelect"
        />
      </n-form-item>

      <n-form-item label="定价设置" path="price">
        <n-input-number
          v-model:value="formData.price"
          :min="0"
          :precision="2"
          placeholder="0表示免费"
          style="width: 100%"
        >
          <template #suffix>元</template>
        </n-input-number>
      </n-form-item>

      <n-form-item label="标签设置">
        <n-space>
          <n-checkbox v-model:checked="formData.recommend">推荐</n-checkbox>
          <n-checkbox v-model:checked="formData.boutique">精品</n-checkbox>
          <n-checkbox v-model:checked="formData.selected">精选</n-checkbox>
        </n-space>
      </n-form-item>

      <n-form-item label="简介" path="description">
        <n-input
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入表单简介"
          :rows="3"
          :maxlength="500"
          show-count
        />
      </n-form-item>
    </n-form>
  </n-modal>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue';
import { useMessage } from 'naive-ui';

import { fetchApplicationList } from '@/service/api/onlineform/application';
import { publishFormToMarket } from '@/service/api/onlineform/formMarket';
import type { FormApplication } from '@/service/api/onlineform/application-types';
import type { FormMarketPublishParams } from '@/service/api/onlineform/formMarket';

interface Props {
  visible: boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

const showModal = ref(props.visible);
const formRef = ref();
const formOptions = ref<{ label: string; value: string }[]>([]);
const selectedForm = ref<FormApplication | null>(null);

const formData = reactive<FormMarketPublishParams>({
  formId: '',
  price: 0,
  recommend: false,
  boutique: false,
  selected: false,
  description: ''
});

watch(
  () => props.visible,
  (val) => {
    showModal.value = val;
    if (val) {
      loadFormOptions();
    }
  }
);

watch(showModal, (val) => {
  emit('update:visible', val);
});

async function loadFormOptions() {
  try {
    const res = await fetchApplicationList({ pageSize: 100 });
    formOptions.value = res.data?.map((item: FormApplication) => ({
      label: item.appName || '',
      value: item.id || ''
    })) || [];
  } catch {
    message.error('加载表单列表失败');
  }
}

function handleFormSelect(formId: string) {
  const form = formOptions.value.find((f) => f.value === formId);
  if (form) {
    selectedForm.value = { id: formId, appName: form.label } as FormApplication;
  }
}

async function handleConfirm() {
  if (!formData.formId) {
    message.warning('请选择要发布的表单');
    return;
  }

  try {
    await publishFormToMarket({
      formId: formData.formId,
      price: formData.price || 0,
      recommend: formData.recommend ? '1' : '0',
      boutique: formData.boutique ? '1' : '0',
      selected: formData.selected ? '1' : '0',
      description: formData.description
    });
    message.success('发布成功，等待审核');
    showModal.value = false;
    resetForm();
    emit('success');
  } catch {
    message.error('发布失败');
  }
}

function resetForm() {
  formData.formId = '';
  formData.price = 0;
  formData.recommend = false;
  formData.boutique = false;
  formData.selected = false;
  formData.description = '';
}
</script>
