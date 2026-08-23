<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { FormRule, SelectOption } from 'naive-ui';
import {
  NButton,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTree,
  NScrollbar,
  NTabs,
  NTabPane
} from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { fetchCreateCategory, fetchUpdateCategory } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.Category | null;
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
  parentId: 0 as CommonType.IdType,
  categoryName: '',
  categoryCode: '',
  categoryIcon: '',
  categoryDesc: '',
  categoryType: '',
  href: '',
  target: '_blank',
  inMenu: '0' as Api.Cms.YesOrNo,
  inList: '0' as Api.Cms.YesOrNo,
  showModes: '0',
  allowComment: '0' as Api.Cms.YesOrNo,
  isAudit: '0' as Api.Cms.YesOrNo,
  isPublic: '0' as Api.Cms.YesOrNo,
  sortOrder: 0,
  weight: 0,
  status: '0' as Api.Common.EnableStatus
});

const isEdit = computed(() => props.operateType === 'edit');

const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const title = computed(() => (isEdit.value ? '编辑栏目' : '新增栏目'));

const rules: Record<string, FormRule> = {
  categoryName: { required: true, message: '请输入栏目名称', trigger: 'blur' }
};

const yesOrNoOptions: SelectOption[] = [
  { label: '是', value: '0' },
  { label: '否', value: '1' }
];

const targetOptions: SelectOption[] = [
  { label: '新窗口', value: '_blank' },
  { label: '当前窗口', value: '_self' }
];

const showModesOptions: SelectOption[] = [
  { label: '默认', value: '0' },
  { label: '图片列表', value: '1' },
  { label: '标题列表', value: '2' }
];

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        parentId: val.parentId,
        categoryName: val.categoryName,
        categoryCode: val.categoryCode || '',
        categoryIcon: val.categoryIcon || '',
        categoryDesc: val.categoryDesc || '',
        categoryType: val.categoryType || '',
        href: val.href || '',
        target: val.target || '_blank',
        inMenu: val.inMenu as Api.Cms.YesOrNo,
        inList: val.inList as Api.Cms.YesOrNo,
        showModes: val.showModes || '0',
        allowComment: val.allowComment as Api.Cms.YesOrNo,
        isAudit: val.isAudit as Api.Cms.YesOrNo,
        isPublic: val.isPublic as Api.Cms.YesOrNo,
        sortOrder: val.sortOrder || 0,
        weight: val.weight || 0,
        status: val.status || '0'
      });
    } else if (val && !isEdit.value && val.id) {
      Object.assign(formModel, {
        parentId: val.id,
        siteId: props.siteId
      });
    }
  },
  { immediate: true }
);

watch(dialogVisible, val => {
  if (!val) {
    resetForm();
  }
});

function resetForm() {
  formRef.value?.restoreValidation();
  Object.assign(formModel, {
    id: null,
    siteId: props.siteId,
    parentId: 0,
    categoryName: '',
    categoryCode: '',
    categoryIcon: '',
    categoryDesc: '',
    categoryType: '',
    href: '',
    target: '_blank',
    inMenu: '0',
    inList: '0',
    showModes: '0',
    allowComment: '0',
    isAudit: '0',
    isPublic: '0',
    sortOrder: 0,
    weight: 0,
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
      ? await fetchUpdateCategory(formModel as Api.Cms.CategoryUpdateParams)
      : await fetchCreateCategory(formModel as Api.Cms.CategoryCreateParams);

    if (!error) {
      window.$message?.success(isEdit.value ? '更新成功' : '创建成功');
      emit('update:visible', false);
      emit('submitted');
    }
  } finally {
    endLoading();
  }
}

function handleCancel() {
  emit('update:visible', false);
}
</script>

<template>
  <NDrawer v-model:show="dialogVisible" :width="drawerWidth" :mask-closable="false">
    <NDrawerContent :title="title" closable>
      <NSpin :show="loading">
        <NScrollbar style="max-height: calc(100vh - 140px)">
          <NForm
            ref="formRef"
            :model="formModel"
            :rules="rules"
            label-placement="top"
            class="px-4"
          >
            <NTabs type="line" animated>
              <NTabPane name="basic" tab="基本信息">
                <NGrid :cols="2" :x-gap="16" :y-gap="12">
                  <NFormItem label="栏目名称" path="categoryName" class="col-span-2">
                    <NInput v-model:value="formModel.categoryName" placeholder="请输入栏目名称" :maxlength="50" />
                  </NFormItem>

                  <NFormItem label="栏目编码">
                    <NInput v-model:value="formModel.categoryCode" placeholder="请输入栏目编码" :maxlength="30" />
                  </NFormItem>

                  <NFormItem label="上级栏目">
                    <NInput :model-value="formModel.parentId === 0 ? '顶级栏目' : ''" disabled />
                  </NFormItem>

                  <NFormItem label="栏目类型">
                    <NInput v-model:value="formModel.categoryType" placeholder="请输入栏目类型" :maxlength="20" />
                  </NFormItem>

                  <NFormItem label="排序">
                    <NInputNumber v-model:value="formModel.sortOrder" :min="0" :max="999" style="width: 100%" />
                  </NFormItem>

                  <NFormItem label="权重">
                    <NInputNumber v-model:value="formModel.weight" :min="0" :max="999" style="width: 100%" />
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
                </NGrid>
              </NTabPane>

              <NTabPane name="display" tab="显示设置">
                <NGrid :cols="2" :x-gap="16" :y-gap="12">
                  <NFormItem label="导航显示">
                    <NSwitch v-model:value="formModel.inMenu" :checked-value="'0'" :unchecked-value="'1'" />
                  </NFormItem>

                  <NFormItem label="列表显示">
                    <NSwitch v-model:value="formModel.inList" :checked-value="'0'" :unchecked-value="'1'" />
                  </NFormItem>

                  <NFormItem label="允许评论">
                    <NSwitch v-model:value="formModel.allowComment" :checked-value="'0'" :unchecked-value="'1'" />
                  </NFormItem>

                  <NFormItem label="需要审核">
                    <NSwitch v-model:value="formModel.isAudit" :checked-value="'0'" :unchecked-value="'1'" />
                  </NFormItem>

                  <NFormItem label="是否公开">
                    <NSwitch v-model:value="formModel.isPublic" :checked-value="'0'" :unchecked-value="'1'" />
                  </NFormItem>

                  <NFormItem label="展现方式">
                    <NSelect v-model:value="formModel.showModes" :options="showModesOptions" style="width: 100%" />
                  </NFormItem>

                  <NFormItem label="外链地址" class="col-span-2">
                    <NInput v-model:value="formModel.href" placeholder="如有外部链接请填写" />
                  </NFormItem>

                  <NFormItem label="打开方式">
                    <NSelect v-model:value="formModel.target" :options="targetOptions" style="width: 100%" />
                  </NFormItem>
                </NGrid>
              </NTabPane>

              <NTabPane name="other" tab="其他设置">
                <NGrid :cols="1" :x-gap="16" :y-gap="12">
                  <NFormItem label="栏目描述">
                    <NInput
                      v-model:value="formModel.categoryDesc"
                      type="textarea"
                      :rows="3"
                      placeholder="请输入栏目描述"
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
          <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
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
