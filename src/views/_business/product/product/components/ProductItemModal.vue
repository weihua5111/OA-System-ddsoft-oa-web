<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NButton,
  NSpace,
  NSwitch,
  NGrid,
  NGi,
  useMessage
} from 'naive-ui';
import type { FormRules } from 'naive-ui';
import { fetchSaveProductItem, fetchUpdateProductItem } from '@/service/api/product';
import { $t } from '@/locales';

defineOptions({
  name: 'ProductItemModal'
});

interface Props {
  visible: boolean;
  operateType: 'add' | 'edit';
  rowData?: ProductItem | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

interface ProductItem {
  id?: string;
  name: string;
  categoryId: string;
  categoryName: string;
  specifications: string;
  price: number;
  status: number;
  remark: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  operateType: 'add',
  rowData: null
});

const emit = defineEmits<Emits>();

const message = useMessage();

const formRef = ref();
const confirmLoading = ref(false);

const formData = reactive<ProductItem>({
  name: '',
  categoryId: '',
  categoryName: '',
  specifications: '',
  price: 0,
  status: 1,
  remark: ''
});

const categoryOptions = [
  { label: $t('page.product.category1'), value: '1' },
  { label: $t('page.product.category2'), value: '2' },
  { label: $t('page.product.category3'), value: '3' }
];

const rules: FormRules = {
  name: [{ required: true, message: $t('page.product.itemNameRequired'), trigger: 'blur' }],
  price: [{ required: true, type: 'number', message: $t('page.product.priceRequired'), trigger: 'blur' }]
};

function initForm() {
  if (props.rowData) {
    Object.assign(formData, props.rowData);
  } else {
    Object.assign(formData, {
      name: '',
      categoryId: '',
      categoryName: '',
      specifications: '',
      price: 0,
      status: 1,
      remark: ''
    });
  }
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();

    confirmLoading.value = true;

    if (props.operateType === 'edit' && props.rowData?.id) {
      await fetchUpdateProductItem({ ...formData, id: props.rowData.id });
    } else {
      await fetchSaveProductItem(formData);
    }

    message.success(props.operateType === 'edit' ? $t('common.editSuccess') : $t('common.addSuccess'));
    emit('update:visible', false);
    emit('submitted');
  } catch (error) {
    console.error(error);
  } finally {
    confirmLoading.value = false;
  }
}

function handleCancel() {
  emit('update:visible', false);
}

watch(
  () => props.visible,
  visible => {
    if (visible) {
      initForm();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    :closable="true"
    :title="operateType === 'edit' ? $t('page.product.editItem') : $t('page.product.addItem')"
    :style="{ width: '600px' }"
    :trap-focus="true"
    @update:show="val => emit('update:visible', val)"
  >
    <NForm
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="100"
      class="pt-16px"
    >
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.product.itemName')" path="name">
            <NInput v-model:value="formData.name" :placeholder="$t('page.product.itemNamePlaceholder')" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.product.category')">
            <NSelect
              v-model:value="formData.categoryId"
              :options="categoryOptions"
              :placeholder="$t('page.product.categoryPlaceholder')"
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.product.price')" path="price">
            <NInputNumber v-model:value="formData.price" :min="0" :precision="2" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.product.status')">
            <NSwitch v-model:value="formData.status" :checked-value="1" :unchecked-value="0" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem :label="$t('page.product.specifications')">
        <NInput
          v-model:value="formData.specifications"
          type="textarea"
          :rows="3"
          :placeholder="$t('page.product.specificationsPlaceholder')"
        />
      </NFormItem>

      <NFormItem :label="$t('page.product.remark')">
        <NInput
          v-model:value="formData.remark"
          type="textarea"
          :rows="2"
          :placeholder="$t('page.product.remarkPlaceholder')"
        />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="confirmLoading" @click="handleSubmit">
          {{ $t('common.submit') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
