<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NGrid, NInput, NSelect, NSpace, NSpin, NScrollbar } from 'naive-ui';
import type { FormRule } from 'naive-ui';


import { useBoolean } from '@sa/hooks';
import { fetchCreateSite, fetchUpdateSite } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.Site | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

const props = withDefaults(defineProps<Props>(), { visible: false, operateType: 'add', rowData: null });
const emit = defineEmits<Emits>();

// 抽屉宽度 - 页面宽度的75%
const drawerWidth = computed(() => {
  return `${Math.round(window.innerWidth * 0.8)}px`;
});

const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean();
const formRef = ref();

const formModel = reactive({
  id: null as CommonType.IdType | null,
  siteName: '',
  siteDomain: '',
  siteLogo: '',
  siteDescription: '',
  keywords: '',
  copyright: '',
  icp: '',
  status: '0' as Api.Common.EnableStatus
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑站点' : '新增站点'));

const rules: Record<string, FormRule> = {
  siteName: { required: true, message: '请输入站点名称', trigger: 'blur' }
};

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, val);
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
    siteName: '',
    siteDomain: '',
    siteLogo: '',
    siteDescription: '',
    keywords: '',
    copyright: '',
    icp: '',
    status: '0'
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
    const { error } = isEdit.value
      ? await fetchUpdateSite(formModel as Api.Cms.SiteUpdateParams)
      : await fetchCreateSite(formModel as Api.Cms.SiteCreateParams);

    if (!error) {
      window.$message?.success(isEdit.value ? '更新成功' : '创建成功');
      emit('update:visible', false);
      emit('submitted');
    }
  } finally {
    endLoading();
  }
}
</script>

<template>
  <NDrawer v-model:show="dialogVisible" :width="drawerWidth" :mask-closable="false">
    <NDrawerContent :title="title" closable>
      <NSpin :show="loading">
        <NScrollbar style="max-height: calc(100vh - 140px)">
          <NForm ref="formRef" :model="formModel" :rules="rules" label-placement="top" class="px-4">
            <NFormItem label="站点名称" path="siteName">
              <NInput v-model:value="formModel.siteName" placeholder="请输入站点名称" :maxlength="100" />
            </NFormItem>

            <NFormItem label="站点域名">
              <NInput v-model:value="formModel.siteDomain" placeholder="请输入站点域名，如 https://www.example.com" />
            </NFormItem>

            <NFormItem label="站点Logo">
              <NInput v-model:value="formModel.siteLogo" placeholder="请输入Logo图片URL" />
            </NFormItem>

            <NFormItem label="站点描述">
              <NInput
                v-model:value="formModel.siteDescription"
                type="textarea"
                :rows="3"
                placeholder="请输入站点描述"
                :maxlength="500"
              />
            </NFormItem>

            <NFormItem label="关键字">
              <NInput v-model:value="formModel.keywords" placeholder="请输入关键字，多个用逗号分隔" />
            </NFormItem>

            <NFormItem label="版权信息">
              <NInput v-model:value="formModel.copyright" placeholder="请输入版权信息" />
            </NFormItem>

            <NFormItem label="ICP备案号">
              <NInput v-model:value="formModel.icp" placeholder="请输入ICP备案号" />
            </NFormItem>

            <NFormItem label="状态">
              <NSelect
                v-model:value="formModel.status"
                :options="[
                  { label: '正常', value: '0' },
                  { label: '停用', value: '1' }
                ]"
                style="width: 100%"
              />
            </NFormItem>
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
