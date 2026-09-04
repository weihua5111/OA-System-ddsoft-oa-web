<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NForm, NFormItem, NGrid, NInput, NSwitch, NScrollbar, NSpace, NSelect, NAlert } from 'naive-ui';
import type { FormRule } from 'naive-ui';


import { useBoolean } from '@sa/hooks';
import { fetchCreateBeianConfig, fetchUpdateBeianConfig } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.BeianConfig | null;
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

const platformOptions = [
  { label: '阿里云', value: 'aliyun' },
  { label: '腾讯云', value: 'tencent' },
  { label: '华为云', value: 'huawei' },
  { label: '百度云', value: 'baidu' },
  { label: '其他', value: 'other' }
];

const formModel = reactive({
  id: null as CommonType.IdType | null,
  siteId: props.siteId,
  beianNo: '',
  beianUrl: '',
  platform: 'aliyun',
  subjectName: '',
  websiteName: '',
  isVisible: '1' as Api.Cms.YesOrNo
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑备案号配置' : '新增备案号配置'));

const rules: Record<string, FormRule> = {
  beianNo: { required: true, message: '请输入ICP备案号', trigger: 'blur' },
  subjectName: { required: true, message: '请输入主体名称', trigger: 'blur' },
  websiteName: { required: true, message: '请输入网站名称', trigger: 'blur' }
};

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        beianNo: val.beianNo,
        beianUrl: val.beianUrl || '',
        platform: val.platform || 'aliyun',
        subjectName: val.subjectName || '',
        websiteName: val.websiteName || '',
        isVisible: val.isVisible as Api.Cms.YesOrNo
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
    beianNo: '',
    beianUrl: '',
    platform: 'aliyun',
    subjectName: '',
    websiteName: '',
    isVisible: '1'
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
      ? await fetchUpdateBeianConfig(formModel as Api.Cms.BeianConfigUpdateParams)
      : await fetchCreateBeianConfig(formModel as Api.Cms.BeianConfigCreateParams);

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
              根据《互联网信息服务管理办法》及《非经营性互联网信息服务备案管理办法》，网站必须进行ICP备案，备案号需在网站底部展示。
            </NAlert>

            <NGrid :cols="1" :x-gap="16" :y-gap="12">
              <NFormItem label="ICP备案号" path="beianNo">
                <NInput
                  v-model:value="formModel.beianNo"
                  placeholder="请输入ICP备案号，如：京ICP备XXXXXXXX号"
                  :maxlength="50"
                />
              </NFormItem>

              <NFormItem label="备案链接" path="beianUrl">
                <NInput
                  v-model:value="formModel.beianUrl"
                  placeholder="请输入备案查询链接，如：https://beian.miit.gov.cn"
                  :maxlength="200"
                />
              </NFormItem>

              <NFormItem label="备案平台">
                <NSelect
                  v-model:value="formModel.platform"
                  :options="platformOptions"
                  placeholder="请选择备案平台"
                  style="width: 100%"
                />
              </NFormItem>

              <NFormItem label="主体名称" path="subjectName">
                <NInput v-model:value="formModel.subjectName" placeholder="请输入备案主体名称" :maxlength="100" />
              </NFormItem>

              <NFormItem label="网站名称" path="websiteName">
                <NInput v-model:value="formModel.websiteName" placeholder="请输入网站名称" :maxlength="100" />
              </NFormItem>

              <NFormItem label="是否在底部显示">
                <NSwitch v-model:value="formModel.isVisible" :checked-value="'1'" :unchecked-value="'0'" />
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
