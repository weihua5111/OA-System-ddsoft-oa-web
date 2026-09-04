<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import { NForm, NFormItem, NGrid, NInput, NSwitch, NScrollbar, NSpace, NSelect, NAlert } from 'naive-ui';
import type { FormRule } from 'naive-ui';


import { useBoolean } from '@sa/hooks';
import { fetchCreateSeoConfig, fetchUpdateSeoConfig } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.SeoConfig | null;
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

const pageKeyOptions = [
  { label: '首页', value: 'index' },
  { label: '文章列表', value: 'article' },
  { label: '文章详情', value: 'article_detail' },
  { label: '关于我们', value: 'about' },
  { label: '联系我们', value: 'contact' },
  { label: '留言板', value: 'guestbook' },
  { label: '自定义页面', value: 'page' }
];

const formModel = reactive({
  id: null as CommonType.IdType | null,
  siteId: props.siteId,
  pageKey: 'index',
  pageTitle: '',
  seoTitle: '',
  seoKeywords: '',
  seoDescription: '',
  extraMeta: '',
  isEnabled: '1' as Api.Cms.YesOrNo
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑SEO配置' : '新增SEO配置'));

const rules: Record<string, FormRule> = {
  pageKey: { required: true, message: '请选择页面标识', trigger: 'change' },
  pageTitle: { required: true, message: '请输入页面标题', trigger: 'blur' }
};

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        pageKey: val.pageKey,
        pageTitle: val.pageTitle,
        seoTitle: val.seoTitle || '',
        seoKeywords: val.seoKeywords || '',
        seoDescription: val.seoDescription || '',
        extraMeta: val.extraMeta || '',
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
    pageKey: 'index',
    pageTitle: '',
    seoTitle: '',
    seoKeywords: '',
    seoDescription: '',
    extraMeta: '',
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
    const { error } = isEdit.value
      ? await fetchUpdateSeoConfig(formModel as Api.Cms.SeoConfigUpdateParams)
      : await fetchCreateSeoConfig(formModel as Api.Cms.SeoConfigCreateParams);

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
              SEO配置帮助搜索引擎更好地理解页面内容，提高网站在搜索结果中的排名。
            </NAlert>

            <NGrid :cols="1" :x-gap="16" :y-gap="12">
              <NFormItem label="页面标识" path="pageKey">
                <NSelect
                  v-model:value="formModel.pageKey"
                  :options="pageKeyOptions"
                  placeholder="请选择页面标识"
                />
              </NFormItem>

              <NFormItem label="页面标题" path="pageTitle">
                <NInput v-model:value="formModel.pageTitle" placeholder="请输入页面显示标题" :maxlength="100" />
              </NFormItem>

              <NFormItem label="SEO标题" path="seoTitle">
                <NInput
                  v-model:value="formModel.seoTitle"
                  placeholder="请输入SEO标题，建议60字符以内"
                  :maxlength="200"
                  show-count
                />
              </NFormItem>

              <NFormItem label="SEO关键字" path="seoKeywords">
                <NInput
                  v-model:value="formModel.seoKeywords"
                  type="textarea"
                  :rows="2"
                  placeholder="请输入SEO关键字，多个用英文逗号分隔"
                  :maxlength="500"
                  show-count
                />
              </NFormItem>

              <NFormItem label="SEO描述" path="seoDescription">
                <NInput
                  v-model:value="formModel.seoDescription"
                  type="textarea"
                  :rows="3"
                  placeholder="请输入SEO描述，建议160字符以内"
                  :maxlength="500"
                  show-count
                />
              </NFormItem>

              <NFormItem label="额外Meta标签">
                <NInput
                  v-model:value="formModel.extraMeta"
                  type="textarea"
                  :rows="3"
                  placeholder="请输入额外的Meta标签，如：<meta name=&quot;author&quot; content=&quot;xxx&quot;>"
                  :maxlength="1000"
                />
              </NFormItem>

              <NFormItem label="是否启用">
                <NSwitch v-model:value="formModel.isEnabled" :checked-value="'1'" :unchecked-value="'0'" />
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
