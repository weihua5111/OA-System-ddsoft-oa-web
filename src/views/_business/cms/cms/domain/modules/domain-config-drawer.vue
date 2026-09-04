<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NForm, NFormItem, NGrid, NInput, NSwitch, NScrollbar, NSpace, NSelect, NDatePicker, NAlert } from 'naive-ui';
import type { FormRule } from 'naive-ui';


import { useBoolean } from '@sa/hooks';
import { fetchCreateDomainConfig, fetchUpdateDomainConfig } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.DomainConfig | null;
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
  primaryDomain: '',
  domainType: '1',
  beianNo: '',
  sslCert: '',
  sslKey: '',
  expireDate: null as number | null,
  isDefault: '0' as Api.Cms.YesOrNo
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑域名配置' : '新增域名配置'));

const rules: Record<string, FormRule> = {
  primaryDomain: [
    { required: true, message: '请输入主域名', trigger: 'blur' },
    { type: 'string', pattern: /^[\w\-\.]+\.[a-zA-Z]+$/, message: '请输入有效的域名格式', trigger: 'blur' }
  ]
};

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        primaryDomain: val.primaryDomain,
        domainType: val.domainType || '1',
        beianNo: val.beianNo || '',
        sslCert: val.sslCert || '',
        sslKey: val.sslKey || '',
        expireDate: val.expireDate ? new Date(val.expireDate).getTime() : null,
        isDefault: val.isDefault as Api.Cms.YesOrNo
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
    primaryDomain: '',
    domainType: '1',
    beianNo: '',
    sslCert: '',
    sslKey: '',
    expireDate: null,
    isDefault: '0'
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
      expireDate: formModel.expireDate ? new Date(formModel.expireDate).toISOString() : undefined,
      status: '1'
    };

    const { error } = isEdit.value
      ? await fetchUpdateDomainConfig(submitData as Api.Cms.DomainConfigUpdateParams)
      : await fetchCreateDomainConfig(submitData as Api.Cms.DomainConfigCreateParams);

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
            <NAlert type="info" :show-icon="false" class="mb-16px">
              请正确配置域名信息，域名需要完成ICP备案并解析到服务器才能正常访问。
            </NAlert>

            <NGrid :cols="1" :x-gap="16" :y-gap="12">
              <NFormItem label="主域名" path="primaryDomain">
                <NInput
                  v-model:value="formModel.primaryDomain"
                  placeholder="请输入域名，如：example.com"
                  :maxlength="100"
                />
              </NFormItem>

              <NFormItem label="域名类型">
                <NSelect
                  v-model:value="formModel.domainType"
                  :options="[
                    { label: '主域名', value: '1' },
                    { label: '二级域名', value: '2' },
                    { label: '泛域名', value: '3' }
                  ]"
                  style="width: 100%"
                />
              </NFormItem>

              <NFormItem label="是否默认域名">
                <NSwitch v-model:value="formModel.isDefault" :checked-value="'1'" :unchecked-value="'0'" />
              </NFormItem>

              <NFormItem label="备案号">
                <NInput v-model:value="formModel.beianNo" placeholder="请输入ICP备案号" :maxlength="50" />
              </NFormItem>

              <NFormItem label="有效期至">
                <NDatePicker v-model:value="formModel.expireDate" type="date" clearable style="width: 100%" />
              </NFormItem>

              <NFormItem label="SSL证书">
                <NInput
                  v-model:value="formModel.sslCert"
                  type="textarea"
                  :rows="4"
                  placeholder="请粘贴SSL证书内容（-----BEGIN CERTIFICATE----- ... -----END CERTIFICATE-----）"
                  :maxlength="5000"
                />
              </NFormItem>

              <NFormItem label="SSL密钥">
                <NInput
                  v-model:value="formModel.sslKey"
                  type="textarea"
                  :rows="4"
                  placeholder="请粘贴SSL私钥内容（-----BEGIN PRIVATE KEY----- ... -----END PRIVATE KEY-----）"
                  :maxlength="5000"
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
