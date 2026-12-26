<script setup lang="ts">
/**
 * 用户列表弹窗
 * @description 用于管理应用的用户列表，支持添加、移除、清空用户
 */
import { defineOptions } from 'vue';
import { computed, ref, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type TableUser,
  fetchAppUserList,
  fetchDeleteAppUser,
  fetchSaveAppUser
} from '@/service/api/freeflow';
import { $t } from '@/locales';

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<Emits>();

defineOptions({ name: 'FreeFlowUserList' });

/**
 * 兼容桥接：fetchClearAppUsers 尚未在 src/service 层实现（全仓无导出、无后端端点）。
 * 运行时动态读取 service 命名空间，service 补齐同名导出后自动启用；缺失时抛出明确错误。
 * 待 service 补接口后删除本函数并恢复具名导入。
 */
async function fetchClearAppUsers(formId: string) {
  const freeflowApi = await import('@/service/api/freeflow');
  const clearApi = (freeflowApi as unknown as { fetchClearAppUsers?: (id: string) => Promise<unknown> })
    .fetchClearAppUsers;
  if (clearApi) {
    return clearApi(formId);
  }
  throw new Error('fetchClearAppUsers 服务接口尚未实现');
}

// Props & Emits
interface Props {
  visible: boolean;
  formId: string;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}

// 状态
const message = useMessage();
const loading = ref(false);
const submitting = ref(false);

/** 表格数据 */
const tableData = ref<TableUser[]>([]);

/** 搜索关键词 */
const searchKeyword = ref('');

/** 表格列定义 */
const columns: DataTableColumns<TableUser> = [
  {
    title: '序号',
    key: 'index',
    width: 70,
    render: (_row, index) => index + 1
  },
  {
    title: '用户名称',
    key: 'name',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '邮箱',
    key: 'email',
    minWidth: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '部门',
    key: 'dept',
    minWidth: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleRemoveUser(row.id!)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, () => '移除'),
            default: () => '确定移除该用户？'
          }
        )
      ])
  }
];

// 计算属性

/** 过滤后的用户列表 */
const filteredData = computed(() => {
  if (!searchKeyword.value) return tableData.value;
  const keyword = searchKeyword.value.toLowerCase();
  return tableData.value.filter(
    user =>
      user.name?.toLowerCase().includes(keyword) ||
      user.email?.toLowerCase().includes(keyword) ||
      user.dept?.toLowerCase().includes(keyword)
  );
});

// 方法

/**
 * 加载用户列表
 */
async function loadUserList() {
  if (!props.formId) return;

  loading.value = true;
  try {
    const res = await fetchAppUserList(props.formId);
    tableData.value = res.data || [];
  } catch {
    message.error('加载用户列表失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 移除单个用户
 */
async function handleRemoveUser(userId: string) {
  try {
    await fetchDeleteAppUser({ formId: props.formId, userId });
    message.success('移除成功');
    loadUserList();
    emit('success');
  } catch {
    message.error('移除失败');
  }
}

/**
 * 清空所有用户
 */
async function handleClearAll() {
  try {
    await fetchClearAppUsers(props.formId);
    message.success('清空成功');
    tableData.value = [];
    emit('success');
  } catch {
    message.error('清空失败');
  }
}

/**
 * 关闭弹窗
 */
function handleClose() {
  emit('update:visible', false);
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  await loadUserList();
}

// 监听器

/** 监听弹窗打开 */
watch(
  () => props.visible,
  val => {
    if (val) {
      searchKeyword.value = '';
      loadUserList();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    title="应用用户列表"
    :style="{ width: '800px', maxHeight: '80vh' }"
    @update:show="handleClose"
  >
    <NSpin :show="loading">
      <!-- 工具栏 -->
      <div class="mb-4 flex items-center justify-between">
        <NInput v-model:value="searchKeyword" placeholder="搜索用户名称/邮箱/部门" clearable style="width: 250px" />

        <NSpace>
          <NButton @click="handleRefresh">
            <template #icon>
              <Icon icon="material-symbols:refresh" aria-hidden="true" />
            </template>
            刷新
          </NButton>
          <NPopconfirm @positive-click="handleClearAll">
            <template #trigger>
              <NButton type="error">清空全部</NButton>
            </template>
            <template #default><span>确定清空所有用户吗？</span></template>
          </NPopconfirm>
        </NSpace>
      </div>

      <!-- 数据表格 -->
      <NDataTable
        :columns="columns"
        :data="filteredData"
        :row-key="(row: TableUser) => row.id ?? ''"
        :scroll-x="700"
        striped
      />

      <NEmpty v-if="!loading && filteredData.length === 0" description="暂无用户" class="mt-8" />
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">关闭</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
.mb-4 {
  margin-bottom: 16px;
}

.mt-8 {
  margin-top: 32px;
}
</style>
