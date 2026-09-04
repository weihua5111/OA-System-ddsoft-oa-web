<script setup lang="ts">
import { ref } from 'vue';
import { NModal, NCard, NSpace, NInput, NForm, NFormItem, NButton, NIcon } from 'naive-ui';

import { $t } from '@/locales';
import { fetchGetUserListForSelect } from '../api';
import type { UserItem } from '../types';

defineOptions({
  name: 'SuperiorSelect'
});

interface Props {
  userList: UserItem[];
  limit?: number;
}

const props = withDefaults(defineProps<Props>(), {
  userList: () => [],
  limit: 1
});

interface Emits {
  (e: 'ok', users: UserItem[]): void;
  (e: 'update:visible', value: boolean): void;
}

const emit = defineEmits<Emits>();

const visible = defineModel<boolean>('visible', { default: false });

const selectedRowKeys = ref<CommonType.IdType[]>([]);
const tableData = ref<UserItem[]>([]);
const loading = ref(false);
const pagination = ref({
  page: 1,
  pageSize: 20,
  total: 0
});

const searchParams = ref({
  userName: '',
  loginName: '',
  phonenumber: ''
});

const columns = [
  { title: $t('page.system.user.loginName'), key: 'loginName', width: 120 },
  { title: $t('page.system.user.userName'), key: 'userName', width: 100 },
  { title: $t('page.system.user.phonenumber'), key: 'phonenumber', width: 120 },
  { title: $t('page.system.user.email'), key: 'email', width: 160 }
];

async function loadData() {
  loading.value = true;
  try {
    const { data, error } = await fetchGetUserListForSelect({
      ...searchParams.value,
      pageNum: pagination.value.page,
      pageSize: pagination.value.pageSize
    });
    if (error) return;
    tableData.value = data?.records || [];
    pagination.value.total = data?.total || 0;
  } finally {
    loading.value = false;
  }
}

function handleConfirm() {
  const selectedUsers = tableData.value.filter(item => selectedRowKeys.value.includes(item.userId!));
  emit('ok', selectedUsers);
  handleClose();
}

function handleClose() {
  visible.value = false;
  selectedRowKeys.value = [];
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchParams.value = { userName: '', loginName: '', phonenumber: '' };
  handleSearch();
}

function handlePageChange(page: number) {
  pagination.value.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.value.pageSize = pageSize;
  pagination.value.page = 1;
  loadData();
}
</script>

<template>
  <NModal
    v-model:show="visible"
    preset="card"
    :title="$t('page.system.user.selectSuperior')"
    :width="680"
    :mask-closable="false"
  >
    <NSpace vertical :size="16">
      <NCard title="搜索条件"
        v-model:value="searchParams"
        :disabled="loading"
        @update:value="handleSearch"
      >
        <NFormItem label="用户名称">
          <NInput v-model:value="searchParams.userName" placeholder="请输入用户名称" clearable />
        </NFormItem>
        <NFormItem label="登录账号">
          <NInput v-model:value="searchParams.loginName" placeholder="请输入登录账号" clearable />
        </NFormItem>
        <NFormItem label="手机号码">
          <NInput v-model:value="searchParams.phonenumber" placeholder="请输入手机号码" clearable />
        </NFormItem>
        <template #reset>
          <NButton @click="handleReset">重置</NButton>
        </template>
        <template #trigger>
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <n-icon aria-hidden="true"><search-outline /></n-icon>
            </template>
            搜索
          </NButton>
        </template>
      </NCard>

      <NDataTable
        v-model:checked-row-keys="selectedRowKeys"
        :columns="columns"
        :data="tableData"
        :loading="loading"
        :row-key="row => row.userId"
        :pagination="pagination"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
        :max-height="400"
        :min-height="300"
      />
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" @click="handleConfirm">{{ $t('common.confirm') }}</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped></style>
