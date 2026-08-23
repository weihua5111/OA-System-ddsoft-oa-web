<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { FormRule } from 'naive-ui';
import {
  NButton,
  NColorPicker,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NScrollbar,
  NTabs,
  NTabPane
} from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { fetchCreateLink, fetchUpdateLink } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.Link | null;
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
  linkName: '',
  linkUrl: '',
  linkLogo: '',
  linkDescription: '',
  linkTitle: '',
  color: '#333333',
  linkType: '1',
  categoryId: null as CommonType.IdType | null,
  sortOrder: 0,
  weight: 0,
  weightDate: null as string | null,
  isBlank: '0' as Api.Cms.YesOrNo,
  auditStatus: '1' as Api.Cms.AuditStatus
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑链接' : '新增链接'));

const rules: Record<string, FormRule> = {
  linkName: { required: true, message: '请输入链接名称', trigger: 'blur' },
  linkUrl: { required: true, message: '请输入链接地址', trigger: 'blur' }
};

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        linkName: val.linkName,
        linkUrl: val.linkUrl,
        linkLogo: val.linkLogo || '',
        linkDescription: val.linkDescription || '',
        linkTitle: val.linkTitle || '',
        color: val.color || '#333333',
        linkType: val.linkType || '1',
        categoryId: val.categoryId,
        sortOrder: val.sortOrder || 0,
        weight: val.weight || 0,
        weightDate: val.weightDate,
        isBlank: val.isBlank as Api.Cms.YesOrNo,
        auditStatus: val.auditStatus as Api.Cms.AuditStatus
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
    linkName: '',
    linkUrl: '',
    linkLogo: '',
    linkDescription: '',
    linkTitle: '',
    color: '#333333',
    linkType: '1',
    categoryId: null,
    sortOrder: 0,
    weight: 0,
    weightDate: null,
    isBlank: '0',
    auditStatus: '1'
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
      ? await fetchUpdateLink(formModel as Api.Cms.LinkUpdateParams)
      : await fetchCreateLink(formModel as Api.Cms.LinkCreateParams);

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
            <NTabs type="line" animated>
              <NTabPane name="basic" tab="基本信息">
                <NGrid :cols="2" :x-gap="16" :y-gap="12">
                  <NFormItem label="链接名称" path="linkName" class="col-span-2">
                    <NInput v-model:value="formModel.linkName" placeholder="请输入链接名称" :maxlength="100" />
                  </NFormItem>

                  <NFormItem label="链接地址" path="linkUrl" class="col-span-2">
                    <NInput v-model:value="formModel.linkUrl" placeholder="请输入链接地址，如 https://example.com" />
                  </NFormItem>

                  <NFormItem label="链接类型">
                    <NSelect
                      v-model:value="formModel.linkType"
                      :options="[
                        { label: '友情链接', value: '1' },
                        { label: '合作伙伴', value: '2' },
                        { label: '其他链接', value: '3' }
                      ]"
                      style="width: 100%"
                    />
                  </NFormItem>

                  <NFormItem label="审核状态">
                    <NSelect
                      v-model:value="formModel.auditStatus"
                      :options="[
                        { label: '待审核', value: '0' },
                        { label: '已通过', value: '1' },
                        { label: '已驳回', value: '2' }
                      ]"
                      style="width: 100%"
                    />
                  </NFormItem>

                  <NFormItem label="排序">
                    <NInputNumber v-model:value="formModel.sortOrder" :min="0" :max="999" style="width: 100%" />
                  </NFormItem>

                  <NFormItem label="权重">
                    <NInputNumber v-model:value="formModel.weight" :min="0" :max="999" style="width: 100%" />
                  </NFormItem>

                  <NFormItem label="新窗口打开">
                    <NSwitch v-model:value="formModel.isBlank" :checked-value="'0'" :unchecked-value="'1'" />
                  </NFormItem>
                </NGrid>
              </NTabPane>

              <NTabPane name="display" tab="显示设置">
                <NGrid :cols="2" :x-gap="16" :y-gap="12">
                  <NFormItem label="Logo地址">
                    <NInput v-model:value="formModel.linkLogo" placeholder="请输入Logo图片地址" />
                  </NFormItem>

                  <NFormItem label="文字颜色">
                    <NColorPicker v-model:value="formModel.color" :show-alpha="false" :modes="['hex']" />
                  </NFormItem>

                  <NFormItem label="链接标题" class="col-span-2">
                    <NInput v-model:value="formModel.linkTitle" placeholder="请输入链接标题" :maxlength="100" />
                  </NFormItem>

                  <NFormItem label="链接描述" class="col-span-2">
                    <NInput
                      v-model:value="formModel.linkDescription"
                      type="textarea"
                      :rows="3"
                      placeholder="请输入链接描述"
                      :maxlength="200"
                    />
                  </NFormItem>
                </NGrid>
              </NTabPane>
            </NTabs>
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
