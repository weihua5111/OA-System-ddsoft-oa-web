<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { FormRule } from 'naive-ui';
import {
  NButton,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSwitch,
  NScrollbar,
  NSpace,
  NUpload,
  NImage,
  NDatePicker
} from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { fetchCreatePartner, fetchUpdatePartner } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.Partner | null;
  siteId: CommonType.IdType;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  operateType: 'add',
  rowData: null,
  siteId: 1
});

const emit = defineEmits<Emits>();

// 抽屉宽度 - 页面宽度的75%
const drawerWidth = computed(() => {
  return `${Math.round(window.innerWidth * 0.8)}px`;
});

const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean();
const formRef = ref();

const formModel = reactive({
  id: null as CommonType.IdType | null,
  siteId: props.siteId,
  name: '',
  logo: '',
  partnerType: '1',
  website: '',
  description: '',
  contact: '',
  phone: '',
  startDate: null as number | null,
  endDate: null as number | null,
  sortOrder: 0,
  isEnabled: '1' as Api.Cms.YesOrNo
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑合作伙伴' : '新增合作伙伴'));

const rules: Record<string, FormRule> = {
  name: { required: true, message: '请输入合作伙伴名称', trigger: 'blur' }
};

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        name: val.name,
        logo: val.logo || '',
        partnerType: val.partnerType || '1',
        website: val.website || '',
        description: val.description || '',
        contact: val.contact || '',
        phone: val.phone || '',
        startDate: val.startDate ? new Date(val.startDate).getTime() : null,
        endDate: val.endDate ? new Date(val.endDate).getTime() : null,
        sortOrder: val.sortOrder || 0,
        isEnabled: val.isEnabled as Api.Cms.YesOrNo
      });
    }
  },
  { immediate: true }
);

watch(dialogVisible, val => {
  if (!val) resetForm();
});

function resetForm() {
  formRef.value?.restoreValidation();
  Object.assign(formModel, {
    id: null,
    siteId: props.siteId,
    name: '',
    logo: '',
    partnerType: '1',
    website: '',
    description: '',
    contact: '',
    phone: '',
    startDate: null,
    endDate: null,
    sortOrder: 0,
    isEnabled: '1'
  });
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  startLoading();
  try {
    const submitData = {
      ...formModel,
      startDate: formModel.startDate ? new Date(formModel.startDate).toISOString().split('T')[0] : undefined,
      endDate: formModel.endDate ? new Date(formModel.endDate).toISOString().split('T')[0] : undefined
    };

    const { error } = isEdit.value
      ? await fetchUpdatePartner(submitData as Api.Cms.PartnerUpdateParams)
      : await fetchCreatePartner(submitData as Api.Cms.PartnerCreateParams);

    if (!error) {
      window.$message?.success(isEdit.value ? '更新成功' : '创建成功');
      emit('update:visible', false);
      emit('submitted');
    }
  } finally {
    endLoading();
  }
}

function handleUploadFinish({ file }: { file: UploadFileInfo }) {
  if (file.url) {
    formModel.logo = file.url;
  }
  return false;
}
</script>

<template>
  <NDrawer v-model:show="dialogVisible" :width="drawerWidth" :mask-closable="false">
    <NDrawerContent :title="title" closable>
      <NSpin :show="loading">
        <NScrollbar style="max-height: calc(100vh - 140px)">
          <NForm ref="formRef" :model="formModel" :rules="rules" label-placement="top" class="px-4">
            <NGrid :cols="2" :x-gap="16" :y-gap="12">
              <NFormItem label="合作伙伴名称" path="name" class="col-span-2">
                <NInput v-model:value="formModel.name" placeholder="请输入合作伙伴名称" :maxlength="100" />
              </NFormItem>

              <NFormItem label="Logo图片" class="col-span-2">
                <NSpace vertical>
                  <NUpload :max="1" accept="image/*" @finish="handleUploadFinish" />
                  <NImage v-if="formModel.logo" :src="formModel.logo" width="120" />
                </NSpace>
              </NFormItem>

              <NFormItem label="合作类型">
                <NSelect
                  v-model:value="formModel.partnerType"
                  :options="[
                    { label: '战略合作', value: '1' },
                    { label: '供应商', value: '2' },
                    { label: '渠道商', value: '3' },
                    { label: '其他', value: '4' }
                  ]"
                  style="width: 100%"
                />
              </NFormItem>

              <NFormItem label="排序">
                <NInputNumber v-model:value="formModel.sortOrder" :min="0" :max="999" style="width: 100%" />
              </NFormItem>

              <NFormItem label="官方网站" class="col-span-2">
                <NInput v-model:value="formModel.website" placeholder="请输入官方网站" />
              </NFormItem>

              <NFormItem label="联系人">
                <NInput v-model:value="formModel.contact" placeholder="请输入联系人" :maxlength="50" />
              </NFormItem>

              <NFormItem label="联系电话">
                <NInput v-model:value="formModel.phone" placeholder="请输入联系电话" :maxlength="20" />
              </NFormItem>

              <NFormItem label="合作开始日期">
                <NDatePicker v-model:value="formModel.startDate" type="date" clearable style="width: 100%" />
              </NFormItem>

              <NFormItem label="合作结束日期">
                <NDatePicker v-model:value="formModel.endDate" type="date" clearable style="width: 100%" />
              </NFormItem>

              <NFormItem label="是否启用">
                <NSwitch v-model:value="formModel.isEnabled" :checked-value="'1'" :unchecked-value="'0'" />
              </NFormItem>

              <NFormItem label="合作伙伴描述" class="col-span-2">
                <NInput
                  v-model:value="formModel.description"
                  type="textarea"
                  :rows="3"
                  placeholder="请输入合作伙伴描述"
                  :maxlength="300"
                />
              </NFormItem>
            </NGrid>
          </NForm>
        </NScrollbar>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="emit('update:visible', false)">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">
            {{ isEdit ? $t('common.update') : $t('common.add') }}
          </NButton>
        </NSpace>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped lang="scss">
.col-span-2 {
  grid-column: span 2;
}
</style>
