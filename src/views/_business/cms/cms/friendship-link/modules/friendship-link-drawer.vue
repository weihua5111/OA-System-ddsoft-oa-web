<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue';
import type { FormRule } from 'naive-ui';
import { NForm, NFormItem, NGrid, NInput, NInputNumber, NSelect, NSwitch, NScrollbar, NSpace, NUpload, NImage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { useBoolean } from '@sa/hooks';
import { fetchCreateFriendshipLink, fetchUpdateFriendshipLink } from '@/service/api/cms';
import { $t } from '@/locales';

interface Props {
  visible: boolean;
  operateType: NaiveUI.TableOperateType;
  rowData?: Api.Cms.FriendshipLink | null;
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
  description: '',
  contact: '',
  email: '',
  phone: '',
  sortOrder: 0,
  auditStatus: '1' as Api.Cms.AuditStatus
});

const isEdit = computed(() => props.operateType === 'edit');
const dialogVisible = computed({
  get: () => props.visible,
  set: val => emit('update:visible', val)
});
const title = computed(() => (isEdit.value ? '编辑友链' : '新增友链'));

const rules: Record<string, FormRule> = {
  linkName: { required: true, message: '请输入友链名称', trigger: 'blur' },
  linkUrl: { required: true, message: '请输入友链地址', trigger: 'blur' }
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
        description: val.description || '',
        contact: val.contact || '',
        email: val.email || '',
        phone: val.phone || '',
        sortOrder: val.sortOrder || 0,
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
    description: '',
    contact: '',
    email: '',
    phone: '',
    sortOrder: 0,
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
      ? await fetchUpdateFriendshipLink(formModel as Api.Cms.FriendshipLinkUpdateParams)
      : await fetchCreateFriendshipLink(formModel as Api.Cms.FriendshipLinkCreateParams);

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
    formModel.linkLogo = file.url;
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
              <NFormItem label="友链名称" path="linkName" class="col-span-2">
                <NInput v-model:value="formModel.linkName" placeholder="请输入友链名称" :maxlength="100" />
              </NFormItem>

              <NFormItem label="友链地址" path="linkUrl" class="col-span-2">
                <NInput v-model:value="formModel.linkUrl" placeholder="请输入友链地址，如 https://example.com" />
              </NFormItem>

              <NFormItem label="Logo图片" class="col-span-2">
                <NSpace vertical>
                  <NUpload :max="1" accept="image/*" @finish="handleUploadFinish" />
                  <NImage v-if="formModel.linkLogo" :src="formModel.linkLogo" width="120" />
                </NSpace>
              </NFormItem>

              <NFormItem label="联系人">
                <NInput v-model:value="formModel.contact" placeholder="请输入联系人" :maxlength="50" />
              </NFormItem>

              <NFormItem label="排序">
                <NInputNumber v-model:value="formModel.sortOrder" :min="0" :max="999" style="width: 100%" />
              </NFormItem>

              <NFormItem label="联系电话">
                <NInput v-model:value="formModel.phone" placeholder="请输入联系电话" :maxlength="20" />
              </NFormItem>

              <NFormItem label="联系邮箱">
                <NInput v-model:value="formModel.email" placeholder="请输入联系邮箱" :maxlength="100" />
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

              <NFormItem label="友链描述" class="col-span-2">
                <NInput
                  v-model:value="formModel.description"
                  type="textarea"
                  :rows="3"
                  placeholder="请输入友链描述"
                  :maxlength="200"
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
