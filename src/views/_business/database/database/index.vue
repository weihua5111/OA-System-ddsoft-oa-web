<script setup lang="ts">
/**
 * 数据库管理主页 - 连接列表
 */
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NFormItemGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchConnectionList, fetchDeleteConnection, fetchSaveConnection } from '@/service/api/database';
import { useAuth } from '@/hooks/business/auth';
import { DATABASE_PORTS, DATABASE_TYPE_LABELS, type DatabaseConnection, type DatabaseType } from './types';
import ConnectionForm from './components/ConnectionForm.vue';

defineOptions({
  name: 'DatabaseIndex'
});

const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

/** 加载状态 */
const loading = ref(false);
const saving = ref(false);

/** 分页参数 */
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
});

/** 搜索参数 */
const searchParams = reactive({
  keyword: '',
  type: undefined as DatabaseType | undefined
});

/** 连接列表数据 */
const connectionList = ref<DatabaseConnection[]>([]);

/** 选中行 */
const checkedRowKeys = ref<string[]>([]);

/** 弹窗状态 */
const modalVisible = ref(false);
const modalTitle = ref('新增连接');
const editingId = ref<string | null>(null);

/** 表单数据 */
const formData = ref<Partial<DatabaseConnection>>({
  name: '',
  type: 'mysql',
  host: 'localhost',
  port: 3306,
  database: '',
  username: '',
  password: '',
  charset: 'utf8mb4',
  connectTimeout: 30,
  ssl: false,
  remark: ''
});

/** 表单引用 */
const formRef = ref();

/** 数据库类型选项 */
const typeOptions = Object.entries(DATABASE_TYPE_LABELS).map(([value, label]) => ({
  label,
  value
}));

/** 获取连接图标 */
function getTypeIcon(type: DatabaseType | undefined): string {
  const icons: Record<string, string> = {
    mysql: 'i-tabler-brand-mysql',
    postgresql: 'i-tabler-brand-postgresql',
    oracle: 'i-tabler-brand-oracle',
    sqlserver: 'i-tabler-brand-microsoft',
    mariadb: 'i-tabler-database',
    sqlite: 'i-tabler-file-type-sqlite'
  };
  return icons[type || ''] || 'i-tabler-database';
}

/** 获取状态标签类型 */
function getStatusType(status: string | undefined): 'success' | 'warning' | 'error' {
  const types: Record<string, 'success' | 'warning' | 'error'> = {
    connected: 'success',
    disconnected: 'warning',
    error: 'error'
  };
  return types[status || ''] || 'warning';
}

/** 获取状态标签文字 */
function getStatusText(status: string | undefined): string {
  const texts: Record<string, string> = {
    connected: '已连接',
    disconnected: '未连接',
    error: '连接错误'
  };
  return texts[status || ''] || '未知';
}

/** 表格列定义 */
const columns: DataTableColumns<DatabaseConnection> = [
  {
    type: 'selection',
    width: 50,
    align: 'center'
  },
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center',
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1
  },
  {
    title: '连接名称',
    key: 'name',
    minWidth: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '数据库类型',
    key: 'type',
    width: 120,
    align: 'center',
    render: row => {
      const icon = getTypeIcon(row.type);
      const label = DATABASE_TYPE_LABELS[row.type!] || row.type;
      return h('div', { class: 'flex items-center gap-8px' }, [h('span', { class: icon }), h('span', {}, label)]);
    }
  },
  {
    title: '主机',
    key: 'host',
    minWidth: 120,
    ellipsis: { tooltip: true },
    render: row => `${row.host}:${row.port}`
  },
  {
    title: '数据库',
    key: 'database',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          type: getStatusType(row.status),
          bordered: false
        },
        () => getStatusText(row.status)
      )
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160,
    align: 'center'
  },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    align: 'center',
    fixed: 'right',
    render: row => {
      const buttons = [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            quaternary: true,
            onClick: () => openSqlEditor(row)
          },
          () => 'SQL'
        )
      ];

      if (hasAuth('system:database:edit')) {
        buttons.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'info',
              quaternary: true,
              onClick: () => openEditModal(row)
            },
            () => '编辑'
          )
        );
      }

      if (hasAuth('system:database:remove')) {
        buttons.push(
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleDelete(row.id!)
            },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'error',
                    quaternary: true
                  },
                  () => '删除'
                ),
              default: () => '确定删除该连接吗？'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, () => buttons);
    }
  }
];

/** 加载数据 */
async function loadData() {
  loading.value = true;
  try {
    const result = await fetchConnectionList({
      pageNum: pagination.page,
      pageSize: pagination.pageSize,
      keyword: searchParams.keyword || undefined,
      type: searchParams.type
    });
    connectionList.value = result.list;
    pagination.total = result.total;
  } catch {
    message.error('加载连接列表失败');
  } finally {
    loading.value = false;
  }
}

/** 分页变化 */
function handlePageChange(page: number) {
  pagination.page = page;
  loadData();
}

function handlePageSizeChange(pageSize: number) {
  pagination.pageSize = pageSize;
  pagination.page = 1;
  loadData();
}

/** 搜索 */
function handleSearch() {
  pagination.page = 1;
  loadData();
}

/** 重置搜索 */
function handleReset() {
  searchParams.keyword = '';
  searchParams.type = undefined;
  handleSearch();
}

/** 打开新增弹窗 */
function openAddModal() {
  editingId.value = null;
  modalTitle.value = '新增连接';
  formData.value = {
    name: '',
    type: 'mysql',
    host: 'localhost',
    port: 3306,
    database: '',
    username: '',
    password: '',
    charset: 'utf8mb4',
    connectTimeout: 30,
    ssl: false,
    remark: ''
  };
  modalVisible.value = true;
}

/** 打开编辑弹窗 */
function openEditModal(row: DatabaseConnection) {
  editingId.value = row.id!;
  modalTitle.value = '编辑连接';
  formData.value = { ...row };
  modalVisible.value = true;
}

/** 打开SQL执行器 */
function openSqlEditor(row: DatabaseConnection) {
  router.push({
    path: '/database/sql',
    query: { connectionId: row.id }
  });
}

/** 保存连接 */
async function handleSave() {
  try {
    await formRef.value?.validate();
  } catch {
    return;
  }

  saving.value = true;
  try {
    await fetchSaveConnection({
      id: editingId.value,
      ...formData.value
    } as DatabaseConnection);
    message.success(editingId.value ? '更新成功' : '添加成功');
    modalVisible.value = false;
    loadData();
  } catch {
    message.error(editingId.value ? '更新失败' : '添加失败');
  } finally {
    saving.value = false;
  }
}

/** 删除连接 */
async function handleDelete(id: string) {
  try {
    await fetchDeleteConnection(id);
    message.success('删除成功');
    loadData();
  } catch {
    message.error('删除失败');
  }
}

/** 批量删除 */
async function handleBatchDelete() {
  if (checkedRowKeys.value.length === 0) {
    message.warning('请选择要删除的连接');
    return;
  }

  try {
    await fetchBatchDeleteConnection(checkedRowKeys.value);
    message.success('批量删除成功');
    checkedRowKeys.value = [];
    loadData();
  } catch {
    message.error('批量删除失败');
  }
}

/** 监听数据库类型变化 */
function handleTypeChange(type: DatabaseType) {
  if (!editingId.value) {
    formData.value.port = DATABASE_PORTS[type];
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="database-index">
    <!-- 搜索栏 -->
    <NCard :bordered="false" size="small" class="mb-16px">
      <NForm :model="searchParams" :show-feedback="false" label-placement="left" :label-width="80">
        <NGrid :cols="4" :x-gap="16" responsive="screen" item-responsive>
          <NFormItemGi span="4 m:2" label="连接名称">
            <NInput
              v-model:value="searchParams.keyword"
              placeholder="请输入连接名称"
              clearable
              @keyup.enter="handleSearch"
            />
          </NFormItemGi>
          <NFormItemGi span="4 m:2" label="数据库类型">
            <NSelect
              v-model:value="searchParams.type"
              :options="typeOptions"
              placeholder="请选择数据库类型"
              clearable
            />
          </NFormItemGi>
          <NFormItemGi span="4 m:2" class="flex items-center justify-end">
            <NSpace>
              <NButton @click="handleReset">重置</NButton>
              <NButton type="primary" @click="handleSearch">查询</NButton>
            </NSpace>
          </NFormItemGi>
        </NGrid>
      </NForm>
    </NCard>

    <!-- 数据表格 -->
    <NCard :bordered="false" size="small" class="card-wrapper">
      <template #header>
        <div class="flex items-center justify-between">
          <span class="text-16px font-medium">数据库连接列表</span>
          <NSpace>
            <NPopconfirm v-if="checkedRowKeys.length > 0" @positive-click="handleBatchDelete">
              <template #trigger>
                <NButton type="error" size="small" ghost>
                  <template #icon>
                    <NIcon aria-hidden="true"><i class="i-material-symbols-delete-outline" /></NIcon>
                  </template>
                  批量删除
                </NButton>
              </template>
              <span>确定删除选中的 {{ checkedRowKeys.length }} 个连接吗？</span>
            </NPopconfirm>

            <NButton v-if="hasAuth('system:database:add')" type="primary" size="small" @click="openAddModal">
              <template #icon>
                <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
              </template>
              新增连接
            </NButton>
          </NSpace>
        </div>
      </template>

      <NSpin :show="loading">
        <NDataTable
          v-model:checked-row-keys="checkedRowKeys"
          :columns="columns"
          :data="connectionList"
          :row-key="(row: DatabaseConnection) => row.id!"
          :pagination="{
            page: pagination.page,
            pageSize: pagination.pageSize,
            pageSizes: [10, 20, 50],
            showSizePicker: true,
            pageCount: Math.ceil(pagination.total / pagination.pageSize),
            onUpdatePage: handlePageChange,
            onUpdatePageSize: handlePageSizeChange
          }"
          :scroll-x="1200"
          size="small"
          striped
        />

        <NEmpty v-if="!loading && connectionList.length === 0" description="暂无数据" class="mt-40px" />
      </NSpin>
    </NCard>

    <!-- 新增/编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      :title="modalTitle"
      preset="dialog"
      :width="600"
      :positive-text="saving ? '保存中...' : '保存'"
      negative-text="取消"
      :loading="saving"
      @positive-click="handleSave"
      @negative-click="modalVisible = false"
    >
      <ConnectionForm ref="formRef" v-model="formData" :loading="saving" @update:model="formData = $event" />
    </NModal>
  </div>
</template>

<style scoped>
.database-index {
  height: 100%;
}

.mb-16px {
  margin-bottom: 16px;
}

.mt-40px {
  margin-top: 40px;
}

.card-wrapper {
  flex: 1;
}

.text-16px {
  font-size: 16px;
}

.font-medium {
  font-weight: 500;
}

.gap-8px {
  gap: 8px;
}

.flex {
  display: flex;
}

.items-center {
  align-items: center;
}

.justify-between {
  justify-content: space-between;
}
</style>
