<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue';
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NRadioGroup,
  NRadio,
  NCheckboxGroup,
  NCheckbox,
  NSelect,
  NInputNumber,
  NButton,
  NSpace,
  NUpload,
  NTag,
  NGrid,
  NGi,
  useMessage,
  type UploadFileInfo
} from 'naive-ui';
import type { FormRules } from 'naive-ui';
import { fetchGetColumnList, fetchGetClassList } from '@/service/api/module';
import { fetchSaveVideo, fetchUpdateVideo } from '@/service/api/module';
import { fetchGetMenuTypeList, fetchGetMenuByType } from '@/service/api/menu';
import type FileUpload from '@/components/custom/file-upload.vue';
import { $t } from '@/locales';
import { getToken } from '@/store/modules/auth/shared';
import { getServiceBaseURL } from '@/utils/service';

defineOptions({
  name: 'AddVideoModal'
});

interface Props {
  visible: boolean;
  data?: VideoFormData | null;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'submitted'): void;
}

interface VideoFormData {
  id?: string;
  articleTitle: string;
  subtitle: string;
  content: string;
  coverFileList: UploadFileInfo[];
  videoFileList: UploadFileInfo[];
  onlineVideo: string;
  videoType: '1' | '2';
  columnId: string;
  classId: string;
  articleLabel: string[];
  power: string[];
  showCompanyUser: { id: string; name: string; photo: string }[];
  showCompanyDept: { id: string; name: string }[];
  showCompanyRole: string[];
  files: { fileName: string; filePath: string }[];
  special: string;
  catalogue: string;
  menuId: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  data: null
});

const emit = defineEmits<Emits>();

const message = useMessage();
const { baseURL } = getServiceBaseURL(import.meta.env);

const headers = computed(() => ({
  Authorization: `Bearer ${getToken()}`
}));

const uploadAction = `${baseURL}/admin/FileUploadServer/uploadFile`;
const document = { direName: 'fly' };

const formRef = ref();
const confirmLoading = ref(false);
const tagInputVisible = ref(false);
const tagInputValue = ref('');

const formData = reactive<VideoFormData>({
  articleTitle: '',
  subtitle: '',
  content: '',
  coverFileList: [],
  videoFileList: [],
  onlineVideo: '',
  videoType: '1',
  columnId: '',
  classId: '',
  articleLabel: [],
  power: [],
  showCompanyUser: [],
  showCompanyDept: [],
  showCompanyRole: [],
  files: [],
  special: '',
  catalogue: '',
  menuId: ''
});

const columnList = ref<{ id: string; name: string }[]>([]);
const classifyList = ref<{ id: string; name: string }[]>([]);
const specialList = ref<{ id: string; name: string }[]>([]);
const catalogueList = ref<{ id: string; name: string }[]>([]);
const menuList = ref<{ id: string; name: string; parentId: number }[]>([]);
const roleOptions = ref<{ id: string; name: string }[]>([]);

const powerOptions = [
  { label: $t('page.module.user'), value: '1' },
  { label: $t('page.module.dept'), value: '2' },
  { label: $t('page.module.role'), value: '3' }
];

const rules: FormRules = {
  articleTitle: [{ required: true, message: $t('page.module.titleRequired'), trigger: 'blur' }],
  columnId: [{ required: true, message: $t('page.module.columnRequired'), trigger: 'change' }]
};

function initForm() {
  if (props.data) {
    Object.assign(formData, props.data);
  } else {
    Object.assign(formData, {
      articleTitle: '',
      subtitle: '',
      content: '',
      coverFileList: [],
      videoFileList: [],
      onlineVideo: '',
      videoType: '1',
      columnId: '',
      classId: '',
      articleLabel: [],
      power: [],
      showCompanyUser: [],
      showCompanyDept: [],
      showCompanyRole: [],
      files: [],
      special: '',
      catalogue: '',
      menuId: ''
    });
  }
}

async function loadOptions() {
  try {
    const columnRes = await fetchGetColumnList({ moduleId: 2 });
    if (columnRes.data) {
      columnList.value = columnRes.data;
    }

    const specialRes = await fetchGetMenuTypeList({});
    if (specialRes.data) {
      catalogueList.value = specialRes.data;
    }

    const roleRes = await fetchGetMenuByType({ type: 3, parentId: 0 });
    if (roleRes.data) {
      roleOptions.value = roleRes.data.map((item: any) => ({
        id: item.id,
        name: item.name
      }));
    }
  } catch (error) {
    message.error($t('common.getDataError'));
  }
}

async function handleColumnChange(columnId: string) {
  if (columnId) {
    try {
      const res = await fetchGetClassList({ columnId });
      if (res.data) {
        classifyList.value = res.data;
      }
    } catch {
      message.error($t('common.getDataError'));
    }
  } else {
    classifyList.value = [];
  }
  formData.classId = '';
}

async function handleCatalogueChange(catalogueId: string) {
  if (catalogueId) {
    try {
      const res = await fetchGetMenuByType({ type: catalogueId, parentId: 0 });
      if (res.data) {
        menuList.value = res.data;
      }
    } catch {
      message.error($t('common.getDataError'));
    }
  } else {
    menuList.value = [];
  }
  formData.menuId = '';
}

function handleCoverChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  formData.coverFileList = options.fileList;
}

function handleVideoChange(options: { file: UploadFileInfo; fileList: UploadFileInfo[] }) {
  formData.videoFileList = options.fileList;
}

function handleFileChange(options: { file: UploadFileInfo }) {
  const file = options.file;
  if (file.status === 'done' && file.response?.code === 200) {
    formData.files.push({
      fileName: file.response.data.name,
      filePath: file.response.data.relativeUrl
    });
  }
}

function removeFile(index: number) {
  formData.files.splice(index, 1);
}

function closeTag(removedTag: string) {
  formData.articleLabel = formData.articleLabel.filter(tag => tag !== removedTag);
}

function showTagInput() {
  tagInputVisible.value = true;
}

function confirmTag() {
  const value = tagInputValue.value;
  if (value && !formData.articleLabel.includes(value)) {
    formData.articleLabel.push(value);
  }
  tagInputValue.value = '';
  tagInputVisible.value = false;
}

async function handleSubmit() {
  try {
    await formRef.value?.validate();

    if (formData.videoType === '1' && formData.videoFileList.length === 0) {
      message.warning($t('page.module.videoRequired'));
      return;
    }

    if (formData.videoType === '2' && !formData.onlineVideo) {
      message.warning($t('page.module.onlineVideoRequired'));
      return;
    }

    confirmLoading.value = true;

    const submitData = {
      articleType: 6,
      typeClassId: 1,
      articleTitle: formData.articleTitle,
      subtitle: formData.subtitle,
      content: formData.content,
      articleLabel: formData.articleLabel,
      homePageImag: formData.coverFileList[0]?.response?.data?.relativeUrl || '',
      videoType: formData.videoType,
      onlineVideo: formData.onlineVideo,
      columnId: formData.columnId,
      classId: formData.classId,
      special: formData.special,
      catalogue: formData.catalogue,
      menuId: formData.menuId,
      power: formData.power.join(','),
      showCompanyUser: formData.showCompanyUser.map(u => JSON.stringify(u)),
      showCompanyDept: formData.showCompanyDept.map(d => JSON.stringify(d)),
      showCompanyRole: formData.showCompanyRole,
      files: formData.files,
      videoFileList: formData.videoFileList.map(f => ({
        name: f.name,
        url: f.response?.data?.relativeUrl || f.url
      }))
    };

    if (props.data?.id) {
      await fetchUpdateVideo({ ...submitData, id: props.data.id });
    } else {
      await fetchSaveVideo(submitData);
    }

    message.success(props.data?.id ? $t('common.editSuccess') : $t('common.addSuccess'));
    emit('update:visible', false);
    emit('submitted');
  } catch (error) {
    console.error(error);
  } finally {
    confirmLoading.value = false;
  }
}

function handleCancel() {
  emit('update:visible', false);
}

watch(
  () => props.visible,
  visible => {
    if (visible) {
      initForm();
      loadOptions();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    :closable="true"
    :title="data?.id ? $t('page.module.editVideo') : $t('page.module.addVideo')"
    :style="{ width: '900px' }"
    :trap-focus="true"
    @update:show="val => emit('update:visible', val)"
  >
    <NForm
      ref="formRef"
      :model="formData"
      :rules="rules"
      label-placement="left"
      label-width="100"
      class="pt-16px"
    >
      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.module.title')" path="articleTitle">
            <NInput v-model:value="formData.articleTitle" :placeholder="$t('page.module.titlePlaceholder')" />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.module.subtitle')">
            <NInput v-model:value="formData.subtitle" :placeholder="$t('page.module.subtitlePlaceholder')" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem :label="$t('page.module.content')">
        <NInput
          v-model:value="formData.content"
          type="textarea"
          :rows="4"
          :placeholder="$t('page.module.contentPlaceholder')"
        />
      </NFormItem>

      <NGrid :cols="2" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.module.cover')">
            <NUpload
              :action="uploadAction"
              :headers="headers"
              :data="document"
              :file-list="formData.coverFileList"
              :max="1"
              accept=".jpg,.png"
              list-type="picture-card"
              @update:file-list="handleCoverChange"
            >
              <icon-material-symbols:add-photo-alternate-outline />
            </NUpload>
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.module.permission')">
            <NCheckboxGroup v-model:value="formData.power" :options="powerOptions" />
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem :label="$t('page.module.videoType')">
        <NRadioGroup v-model:value="formData.videoType">
          <NRadio value="1">{{ $t('page.module.localVideo') }}</NRadio>
          <NRadio value="2">{{ $t('page.module.onlineVideo') }}</NRadio>
        </NRadioGroup>
      </NFormItem>

      <NFormItem v-if="formData.videoType === '1'" :label="$t('page.module.uploadVideo')">
        <NUpload
          :action="uploadAction"
          :headers="headers"
          :data="document"
          :file-list="formData.videoFileList"
          :max="1"
          accept=".mp4"
          @update:file-list="handleVideoChange"
        >
          <NButton>{{ $t('page.module.selectVideo') }}</NButton>
        </NUpload>
      </NFormItem>

      <NFormItem v-else :label="$t('page.module.videoUrl')">
        <NInput v-model:value="formData.onlineVideo" :placeholder="$t('page.module.videoUrlPlaceholder')" />
      </NFormItem>

      <NFormItem :label="$t('page.module.attachments')">
        <NUpload
          :action="uploadAction"
          :headers="headers"
          :data="document"
          @change="handleFileChange"
        >
          <NButton>{{ $t('page.module.selectFile') }}</NButton>
        </NUpload>
        <div v-if="formData.files.length > 0" class="mt-8px">
          <NTag
            v-for="(file, index) in formData.files"
            :key="index"
            closable
            @close="removeFile(index)"
            class="mr-8px mb-4px"
          >
            {{ file.fileName }}
          </NTag>
        </div>
      </NFormItem>

      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.module.column')" path="columnId">
            <NSelect
              v-model:value="formData.columnId"
              :options="columnList.map(c => ({ label: c.name, value: c.id }))"
              :placeholder="$t('page.module.columnPlaceholder')"
              @update:value="handleColumnChange"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.module.classType')">
            <NSelect
              v-model:value="formData.classId"
              :options="classifyList.map(c => ({ label: c.name, value: c.id }))"
              :placeholder="$t('page.module.classTypePlaceholder')"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.module.special')">
            <NSelect
              v-model:value="formData.special"
              :options="specialList.map(s => ({ label: s.name, value: s.id }))"
              :placeholder="$t('page.module.specialPlaceholder')"
              clearable
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <NFormItem :label="$t('page.module.catalogue')">
            <NSelect
              v-model:value="formData.catalogue"
              :options="catalogueList.map(c => ({ label: c.name, value: c.id }))"
              :placeholder="$t('page.module.cataloguePlaceholder')"
              @update:value="handleCatalogueChange"
            />
          </NFormItem>
        </NGi>
        <NGi>
          <NFormItem :label="$t('page.module.menuDirectory')">
            <NSelect
              v-model:value="formData.menuId"
              :options="menuList.map(m => ({ label: m.name, value: m.id }))"
              :placeholder="$t('page.module.menuDirectoryPlaceholder')"
              clearable
            />
          </NFormItem>
        </NGi>
      </NGrid>

      <NFormItem :label="$t('page.module.tags')">
        <div class="flex-wrap">
          <NTag v-for="tag in formData.articleLabel" :key="tag" closable @close="closeTag(tag)" class="mr-8px mb-4px">
            {{ tag }}
          </NTag>
          <NInput
            v-if="tagInputVisible"
            ref="tagInputRef"
            v-model:value="tagInputValue"
            size="small"
            style="width: 96px"
            @blur="confirmTag"
            @keyup.enter="confirmTag"
          />
          <NButton v-else size="small" dashed @click="showTagInput">
            <icon-material-symbols:add />
            {{ $t('common.add') }}
          </NButton>
        </div>
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :loading="confirmLoading" @click="handleSubmit">
          {{ $t('common.submit') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
