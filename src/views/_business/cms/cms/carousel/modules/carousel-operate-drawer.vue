<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import {
  NButton,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NForm,
  NFormItem,
  NGrid,
  NImage,
  NInput,
  NInputNumber,
  NScrollbar,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NUpload
} from 'naive-ui';
import type { FormRule, UploadFileInfo } from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { fetchCreateCarousel, fetchUpdateCarousel } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.Carousel | null;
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
  title: '',
  imageUrl: '',
  linkUrl: '',
  linkType: '1',
  description: '',
  startTime: null as number | null,
  endTime: null as number | null,
  sortOrder: 0,
  isEnabled: '1' as Api.Cms.YesOrNo
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑轮播图' : '新增轮播图'));

const rules: Record<string, FormRule> = {
  title: { required: true, message: '请输入轮播图标题', trigger: 'blur' },
  imageUrl: { required: true, message: '请上传轮播图片', trigger: 'blur' }
};

watch(
  () => props.rowData,
  val => {
    if (val && isEdit.value) {
      Object.assign(formModel, {
        id: val.id,
        siteId: val.siteId,
        title: val.title,
        imageUrl: val.imageUrl,
        linkUrl: val.linkUrl || '',
        linkType: val.linkType || '1',
        description: val.description || '',
        startTime: val.startTime ? new Date(val.startTime).getTime() : null,
        endTime: val.endTime ? new Date(val.endTime).getTime() : null,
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
    title: '',
    imageUrl: '',
    linkUrl: '',
    linkType: '1',
    description: '',
    startTime: null,
    endTime: null,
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
      startTime: formModel.startTime ? new Date(formModel.startTime).toISOString() : undefined,
      endTime: formModel.endTime ? new Date(formModel.endTime).toISOString() : undefined
    };

    const { error } = isEdit.value
      ? await fetchUpdateCarousel(submitData as Api.Cms.CarouselUpdateParams)
      : await fetchCreateCarousel(submitData as Api.Cms.CarouselCreateParams);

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
    formModel.imageUrl = file.url;
  }
  return false;
}

function handlePreviewImage() {
  if (formModel.imageUrl) {
    window.$preview?.show(formModel.imageUrl);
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
                  <NFormItem label="轮播标题" path="title" class="col-span-2">
                    <NInput v-model:value="formModel.title" placeholder="请输入轮播图标题" :maxlength="100" />
                  </NFormItem>

                  <NFormItem label="轮播图片" path="imageUrl" class="col-span-2">
                    <NSpace vertical>
                      <NUpload
                        :max="1"
                        accept="image/*"
                        :default-file-list="
                          formModel.imageUrl
                            ? [{ id: '1', name: 'image', url: formModel.imageUrl, status: 'finished' }]
                            : []
                        "
                        @finish="handleUploadFinish"
                      >
                        <NButton type="primary" size="small">
                          <template #icon>
                            <NIcon aria-hidden="true"><i class="i-material-symbols:add-photo-alternate" /></NIcon>
                          </template>
                          上传图片
                        </NButton>
                      </NUpload>
                      <NImage v-if="formModel.imageUrl" :src="formModel.imageUrl" width="200" />
                      <NButton v-if="formModel.imageUrl" type="primary" text size="small" @click="handlePreviewImage">
                        预览大图
                      </NButton>
                    </NSpace>
                  </NFormItem>

                  <NFormItem label="跳转链接" class="col-span-2">
                    <NInput v-model:value="formModel.linkUrl" placeholder="请输入跳转链接，如 https://example.com" />
                  </NFormItem>

                  <NFormItem label="跳转类型">
                    <NSelect
                      v-model:value="formModel.linkType"
                      :options="[
                        { label: '跳转URL', value: '1' },
                        { label: '打开文章', value: '2' },
                        { label: '打开页面', value: '3' },
                        { label: '无跳转', value: '0' }
                      ]"
                      style="width: 100%"
                    />
                  </NFormItem>

                  <NFormItem label="排序">
                    <NInputNumber v-model:value="formModel.sortOrder" :min="0" :max="999" style="width: 100%" />
                  </NFormItem>

                  <NFormItem label="是否启用">
                    <NSwitch v-model:value="formModel.isEnabled" checked-value="1" unchecked-value="0" />
                  </NFormItem>
                </NGrid>
              </NTabPane>

              <NTabPane name="display" tab="显示设置">
                <NGrid :cols="1" :x-gap="16" :y-gap="12">
                  <NFormItem label="有效期开始">
                    <NDatePicker v-model:value="formModel.startTime" type="datetime" clearable style="width: 100%" />
                  </NFormItem>

                  <NFormItem label="有效期结束">
                    <NDatePicker v-model:value="formModel.endTime" type="datetime" clearable style="width: 100%" />
                  </NFormItem>

                  <NFormItem label="描述" class="col-span-2">
                    <NInput
                      v-model:value="formModel.description"
                      type="textarea"
                      :rows="3"
                      placeholder="请输入轮播图描述"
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
