<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { FormRule, SelectOption, TreeOption } from 'naive-ui';
import {
  NButton,
  NColorPicker,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NGrid,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NSplit,
  NSpin,
  NSwitch,
  NTree,
  NScrollbar,
  NCard,
  NImage,
  NText,
  NDatePicker
} from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { fetchPublishArticle, fetchUpdateArticle, fetchGetCategoryTree } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.Article | null;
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

const { bool: loading, setTrue: startLoading, setFalse: endLoading } = useBoolean();

const formRef = ref();
const categoryOptions = ref<TreeOption[]>([]);

// 表单数据
const formModel = reactive({
  id: null as CommonType.IdType | null,
  siteId: props.siteId,
  categoryId: null as CommonType.IdType | null,
  articleTitle: '',
  link: '',
  color: '',
  articleImage: '',
  articleKeyword: '',
  articleDescription: '',
  articleContent: '',
  copyfrom: '',
  allowComment: '0' as Api.Cms.YesOrNo,
  articleType: '0',
  posid: '',
  isTop: '1' as Api.Cms.YesOrNo,
  isRecommend: '1' as Api.Cms.YesOrNo,
  isHot: '1' as Api.Cms.YesOrNo,
  weight: 0,
  weightDate: null as number | null,
  publishStatus: '0' as Api.Cms.PublishStatus
});

const isEdit = computed(() => props.operateType === 'edit');

const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});

const title = computed(() => (isEdit.value ? '编辑文章' : '新增文章'));

// 表单验证规则
const rules: Record<string, FormRule> = {
  articleTitle: { required: true, message: '请输入文章标题', trigger: 'blur' },
  categoryId: { required: true, type: 'number', message: '请选择分类', trigger: 'change' }
};

// 是/否选项
const yesOrNoOptions: SelectOption[] = [
  { label: '是', value: '0' },
  { label: '否', value: '1' }
];

// 监听编辑数据变化
watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        categoryId: val.categoryId,
        articleTitle: val.articleTitle,
        link: val.link || '',
        color: val.color || '',
        articleImage: val.articleImage || '',
        articleKeyword: val.articleKeyword || '',
        articleDescription: val.articleDescription || '',
        articleContent: val.articleContent || '',
        copyfrom: val.copyfrom || '',
        allowComment: val.allowComment as Api.Cms.YesOrNo,
        articleType: val.articleType || '0',
        posid: val.posid || '',
        isTop: val.isTop as Api.Cms.YesOrNo,
        isRecommend: val.isRecommend as Api.Cms.YesOrNo,
        isHot: val.isHot as Api.Cms.YesOrNo,
        weight: val.weight || 0,
        weightDate: val.weightDate ? new Date(val.weightDate).getTime() : null,
        publishStatus: val.publishStatus as Api.Cms.PublishStatus
      });
    }
  },
  { immediate: true }
);

watch(dialogVisible, val => {
  if (!val) {
    resetForm();
  } else {
    loadCategoryOptions();
  }
});

async function loadCategoryOptions() {
  try {
    const data = await fetchGetCategoryTree({ siteId: props.siteId });
    // 转换为 TreeOption 格式（与 NSelect 的 render-label 匹配）
    categoryOptions.value = (data || []).map((cat: any) => ({
      key: cat.id,
      label: cat.categoryName,
      categoryId: cat.id,
      children: (cat.children || []).map((child: any) => ({
        key: child.id,
        label: child.categoryName,
        categoryId: child.id,
        children: (child.children || []).map((grandchild: any) => ({
          key: grandchild.id,
          label: grandchild.categoryName,
          categoryId: grandchild.id
        }))
      }))
    }));
  } catch {
    categoryOptions.value = [];
  }
}

function resetForm() {
  formRef.value?.restoreValidation();
  Object.assign(formModel, {
    id: null,
    siteId: props.siteId,
    categoryId: null,
    articleTitle: '',
    link: '',
    color: '',
    articleImage: '',
    articleKeyword: '',
    articleDescription: '',
    articleContent: '',
    copyfrom: '',
    allowComment: '0',
    articleType: '0',
    posid: '',
    isTop: '1',
    isRecommend: '1',
    isHot: '1',
    weight: 0,
    weightDate: null,
    publishStatus: '0'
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
    // 字段映射：前端 formModel 字段名 → 后端 DTO 字段名
    const submitData = {
      siteId: formModel.siteId,
      categoryId: formModel.categoryId,
      title: formModel.articleTitle,
      link: formModel.link,
      color: formModel.color,
      image: formModel.articleImage,
      keywords: formModel.articleKeyword,
      description: formModel.articleDescription,
      content: formModel.articleContent,
      weight: formModel.weight ?? 0,
      weightDate: formModel.weightDate
        ? new Date(formModel.weightDate).toISOString().slice(0, 19).replace('T', ' ')
        : null,
      posid: formModel.posid,
      publishStatus: formModel.publishStatus
    };

    let result;
    if (isEdit.value) {
      Object.assign(submitData, { id: formModel.id });
      const { error } = await fetchUpdateArticle(submitData);
      result = !error;
    } else {
      const { error } = await fetchPublishArticle(submitData);
      result = !error;
    }

    if (result) {
      window.$message?.success(isEdit.value ? '更新成功' : '发布成功');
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
  <NDrawer v-model:show="dialogVisible" :width="800" :mask-closable="false">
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
            <NGrid :cols="2" :x-gap="16" :y-gap="12">
              <NFormItem label="文章标题" path="articleTitle" class="col-span-2">
                <NInput
                  v-model:value="formModel.articleTitle"
                  placeholder="请输入文章标题"
                  :maxlength="200"
                  show-count
                />
              </NFormItem>

              <NFormItem label="所属分类" path="categoryId">
                <NSelect
                  v-model:value="formModel.categoryId"
                  placeholder="请选择分类"
                  :options="categoryOptions"
                  :render-label="(option: TreeOption) => option.label as string"
                  clearable
                />
              </NFormItem>

              <NFormItem label="文章来源">
                <NInput
                  v-model:value="formModel.copyfrom"
                  placeholder="请输入文章来源"
                  :maxlength="100"
                />
              </NFormItem>

              <NFormItem label="外部链接">
                <NInput
                  v-model:value="formModel.link"
                  placeholder="如有外部链接请填写"
                />
              </NFormItem>

              <NFormItem label="标题颜色">
                <NColorPicker
                  v-model:value="formModel.color"
                  :show-alpha="false"
                  :modes="['hex']"
                  swatches="#FF0000,#FFA500,#FFFF00,#00FF00,#00FFFF,#0000FF,#8000FF,#FF00FF"
                />
              </NFormItem>

              <NFormItem label="关键字" class="col-span-2">
                <NInput
                  v-model:value="formModel.articleKeyword"
                  placeholder="请输入关键字，多个用逗号分隔"
                />
              </NFormItem>

              <NFormItem label="文章摘要" class="col-span-2">
                <NInput
                  v-model:value="formModel.articleDescription"
                  type="textarea"
                  :rows="3"
                  placeholder="请输入文章摘要"
                  :maxlength="500"
                  show-count
                />
              </NFormItem>

              <NFormItem label="文章内容" path="articleContent" class="col-span-2">
                <NInput
                  v-model:value="formModel.articleContent"
                  type="textarea"
                  :rows="10"
                  placeholder="请输入文章内容"
                  class="font-mono"
                />
              </NFormItem>

              <NFormItem label="封面图片" class="col-span-2">
                <NInput
                  v-model:value="formModel.articleImage"
                  placeholder="请输入图片URL"
                />
                <div v-if="formModel.articleImage" class="mt-8px">
                  <NImage
                    :src="formModel.articleImage"
                    width="200"
                    height="150"
                    object-fit="cover"
                    preview
                  />
                </div>
              </NFormItem>

              <NFormItem label="权重">
                <NInputNumber
                  v-model:value="formModel.weight"
                  :min="0"
                  :max="999"
                  placeholder="数值越大排序越靠前"
                />
              </NFormItem>

              <NFormItem label="权重过期时间">
                <NDatePicker
                  v-model:value="formModel.weightDate"
                  type="datetime"
                  placeholder="选择过期时间"
                  clearable
                  style="width: 100%"
                />
              </NFormItem>

              <NFormItem label="是否置顶">
                <NSwitch v-model:value="formModel.isTop" :checked-value="'0'" :unchecked-value="'1'" />
              </NFormItem>

              <NFormItem label="是否推荐">
                <NSwitch v-model:value="formModel.isRecommend" :checked-value="'0'" :unchecked-value="'1'" />
              </NFormItem>

              <NFormItem label="是否热门">
                <NSwitch v-model:value="formModel.isHot" :checked-value="'0'" :unchecked-value="'1'" />
              </NFormItem>

              <NFormItem label="允许评论">
                <NSwitch v-model:value="formModel.allowComment" :checked-value="'0'" :unchecked-value="'1'" />
              </NFormItem>
            </NGrid>
          </NForm>
        </NScrollbar>
      </NSpin>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">
            {{ isEdit ? $t('common.update') : '发布' }}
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
