<script setup lang="ts">
import { h, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NImage,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NUpload,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, UploadFileInfo } from 'naive-ui';
import { fetchDeleteLogo, fetchGetLogoList, fetchSaveLogo } from '@/service/api/app-admin';
import { getToken } from '@/store/modules/auth/shared';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { getServiceBaseURL } from '@/utils/service';
import { $t } from '@/locales';

defineOptions({
  name: 'LogoManagement'
});

const message = useMessage();
const { baseURL } = getServiceBaseURL(import.meta.env);

const headers = {
  Authorization: `Bearer ${getToken()}`
};

const uploadAction = `${baseURL}/fe/FileUploadServer/uploadFile`;

const searchParams = reactive({
  name: ''
});

const pagination: PaginationProps = reactive({
  page: 1,
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100],
  showQuickJumper: true,
  onChange: (page: number) => {
    pagination.page = page;
    fetchData();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.pageSize = pageSize;
    pagination.page = 1;
    fetchData();
  }
});

const loading = ref(false);
const data = ref<Logo[]>([]);
const total = ref(0);

interface Logo {
  id: string;
  name: string;
  url: string;
  type: string;
  createTime: string;
}

const modalVisible = ref(false);
const fileList = ref<UploadFileInfo[]>([]);

const columns: DataTableColumns<Logo> = [
  {
    type: 'selection',
    width: 50
  },
  {
    title: $t('page.appAdmin.logoName'),
    key: 'name',
    width: 200
  },
  {
    title: $t('page.appAdmin.preview'),
    key: 'url',
    width: 120,
    render(row) {
      return h(NImage, {
        src: row.url,
        width: 64,
        height: 64,
        objectFit: 'contain'
      });
    }
  },
  {
    title: $t('page.appAdmin.logoType'),
    key: 'type',
    width: 120
  },
  {
    title: $t('page.appAdmin.createTime'),
    key: 'createTime',
    width: 180
  },
  {
    title: $t('common.operate'),
    key: 'operate',
    width: 150,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row.id)
          },
          {
            trigger: () =>
              h(
                NButton,
                {
                  size: 'small',
                  text: true,
                  type: 'error'
                },
                { default: () => $t('common.delete') }
              ),
            default: () => $t('common.confirmDelete')
          }
        )
      ]);
    }
  }
];

async function fetchData() {
  loading.value = true;
  try {
    const params = {
      pageNum: pagination.page as number,
      pageSize: pagination.pageSize as number,
      name: searchParams.name || undefined
    };
    const res = await fetchGetLogoList(params);
    if (res.data) {
      data.value = res.data.records || [];
      total.value = res.data.total || 0;
    }
  } catch {
    message.error($t('common.getDataError'));
  } finally {
    loading.value = false;
  }
}

function handleSearch() {
  pagination.page = 1;
  fetchData();
}

function handleReset() {
  searchParams.name = '';
  handleSearch();
}

function handleAdd() {
  fileList.value = [];
  modalVisible.value = true;
}

function handleFileChange(options: { fileList: UploadFileInfo[] }) {
  fileList.value = options.fileList;
}

async function handleSubmit() {
  if (fileList.value.length === 0) {
    message.warning($t('page.appAdmin.pleaseSelectLogo'));
    return;
  }

  try {
    const file = fileList.value[0];
    const url = file.response?.data?.relativeUrl || file.url;
    await fetchSaveLogo({
      name: file.name || 'Logo',
      url,
      type: 'logo'
    });
    message.success($t('common.addSuccess'));
    modalVisible.value = false;
    fetchData();
  } catch {
    message.error($t('common.addError'));
  }
}

async function handleDelete(id: string) {
  try {
    await fetchDeleteLogo(id);
    message.success($t('common.deleteSuccess'));
    fetchData();
  } catch {
    message.error($t('common.deleteError'));
  }
}

// Initial load
fetchData();
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden">
    <NCard :title="$t('page.appAdmin.logoManagement')" :bordered="false" size="small">
      <template #header-extra>
        <NSpace>
          <NButton type="primary" size="small" @click="handleAdd">
            <template #icon>
              <icon-material-symbols:add />
            </template>
            {{ $t('common.add') }}
          </NButton>
        </NSpace>
      </template>

      <NForm inline label-placement="left" class="mb-16px">
        <NFormItem :label="$t('page.appAdmin.logoName')">
          <NInput
            v-model:value="searchParams.name"
            :placeholder="$t('page.appAdmin.logoNamePlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem>
          <NSpace>
            <NButton type="primary" @click="handleSearch">{{ $t('common.search') }}</NButton>
            <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
          </NSpace>
        </NFormItem>
      </NForm>

      <NDataTable
        :columns="columns"
        :data="data"
        :loading="loading"
        :pagination="pagination"
        :row-key="(row: Logo) => row.id"
        :scroll-x="800"
        class="sm:h-full"
      />
    </NCard>

    <NModal
      v-model:show="modalVisible"
      :title="$t('page.appAdmin.uploadLogo')"
      preset="card"
      :style="{ width: '500px' }"
    >
      <NUpload
        v-model:file-list="fileList"
        :action="uploadAction"
        :before-upload="({ file }: { file: UploadFileInfo }) => beforeUploadGuard(file)"
        :headers="headers"
        :max="1"
        accept=".jpg,.png,.ico,.svg"
        list-type="picture-card"
        @update:file-list="handleFileChange"
      >
        <icon-material-symbols:add-photo-alternate-outline />
      </NUpload>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalVisible = false">{{ $t('common.cancel') }}</NButton>
          <NButton type="primary" @click="handleSubmit">{{ $t('common.submit') }}</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped></style>
