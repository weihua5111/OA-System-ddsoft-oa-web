<script setup lang="ts">
import { reactive, ref, watch } from 'vue';
import { useMessage } from 'naive-ui';
import { fetchApplicationList } from '@/service/api/onlineform/application';
import { publishFormToMarket } from '@/service/api/onlineform/formMarket';
import type { FormApplication } from '@/service/api/onlineform/application-types';

interface Props {
  visible: boolean;
}

/**
 * 弹窗内复选框使用 boolean 模型；提交时再按 FormMarketPublishParams 转成 '0' | '1'。
 * 不直接用发布契约类型作为 reactive 模型，避免 boolean 与字符串枚举互相污染。
 */
interface PublishFormState {
  formId: string;
  price: number;
  recommend: boolean;
  boutique: boolean;
  selected: boolean;
  description: string;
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

const formData = reactive<PublishFormState>({
  formId: '',
  price: 0,
  recommend: false,
  boutique: false,
  selected: false,
  description: ''
});

watch(
  () => props.visible,
  val => {
    showModal.value = val;
    if (val) {
      loadFormOptions();
    }
  }
);

watch(showModal, val => {
  emit('update:visible', val);
});

async function loadFormOptions() {
  try {
    const res = await fetchApplicationList({ pageSize: 100 });
    formOptions.value =
      res.data?.map((item: FormApplication) => ({
        label: item.appName || '',
        value: item.id || ''
      })) || [];
  } catch {
    message.error('加载表单列表失败');
  }
}

function handleFormSelect(formId: string) {
  const form = formOptions.value.find(f => f.value === formId);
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

<template>
  <NModal v-model:show="showModal" preset="card" title="发布表单到市场" style="width: 500px" @confirm="handleConfirm">
    <NForm ref="formRef" :model="formData" label-placement="top">
      <NFormItem label="选择表单" path="formId">
        <NSelect
          v-model:value="formData.formId"
          :options="formOptions"
          placeholder="请选择要发布的表单"
          filterable
          @update:value="handleFormSelect"
        />
      </NFormItem>

      <NFormItem label="定价设置" path="price">
        <NInputNumber
          v-model:value="formData.price"
          :min="0"
          :precision="2"
          placeholder="0表示免费"
          style="width: 100%"
        >
          <template #suffix>元</template>
        </NInputNumber>
      </NFormItem>

      <NFormItem label="标签设置">
        <NSpace>
          <NCheckbox v-model:checked="formData.recommend">推荐</NCheckbox>
          <NCheckbox v-model:checked="formData.boutique">精品</NCheckbox>
          <NCheckbox v-model:checked="formData.selected">精选</NCheckbox>
        </NSpace>
      </NFormItem>

      <NFormItem label="简介" path="description">
        <NInput
          v-model:value="formData.description"
          type="textarea"
          placeholder="请输入表单简介"
          :rows="3"
          :maxlength="500"
          show-count
        />
      </NFormItem>
    </NForm>
  </NModal>
</template>
