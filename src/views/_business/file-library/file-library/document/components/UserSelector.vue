<script setup lang="ts">
/**
 * 用户选择器组件
 * 用于选择用户进行文件分享等操作
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NPagination,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DataTableRowKey } from 'naive-ui';
import { Icon } from '@iconify/vue';

const props = withDefaults(defineProps<Props>(), {
  multiple: true,
  maxCount: 10,
  selectedIds: () => [],
  title: '选择用户'
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', users: UserItem[]): void;
  (e: 'cancel'): void;
}>();

defineOptions({
  name: 'UserSelector'
});

interface UserItem {
  id: string | number;
  userName: string;
  nickName: string;
  deptName?: string;
  avatar?: string;
  role?: string;
}

interface Props {
  /** 是否显示 */
  visible: boolean;
  /** 是否多选模式 */
  multiple?: boolean;
  /** 最大选择数量 */
  maxCount?: number;
  /** 已选中的用户ID列表 */
  selectedIds?: (string | number)[];
  /** 标题 */
  title?: string;
}

const message = useMessage();

// 状态
const loading = ref(false);
const searchKeyword = ref('');
const userList = ref<UserItem[]>([]);
const selectedUsers = ref<UserItem[]>([]);
const currentPage = ref(1);
const pageSize = ref(10);

// 渲染用户名称单元格
function renderUserName(row: UserItem) {
  return h('div', { class: 'user-name-cell' }, [
    h(NTag, { size: 'small', round: true }, () => row.nickName?.charAt(0) || 'U'),
    h('span', {}, row.nickName || '-')
  ]);
}

// 表格列定义
const columns: DataTableColumns<UserItem> = [
  ...(props.multiple
    ? [
        {
          type: 'selection'
        }
      ]
    : []),
  {
    title: '用户名称',
    key: 'nickName',
    render: renderUserName
  },
  {
    title: '用户名',
    key: 'userName',
    ellipsis: { tooltip: true }
  },
  {
    title: '部门',
    key: 'deptName',
    ellipsis: { tooltip: true },
    render: row => row.deptName || '-'
  }
];

// 总数
const totalCount = computed(() => userList.value.length);

// 分页后的数据
const paginatedData = computed(() => {
  const start = (currentPage.value - 1) * pageSize.value;
  const end = start + pageSize.value;
  return userList.value.slice(start, end);
});

// 加载用户列表
async function loadUserList() {
  loading.value = true;
  try {
    // TODO: 调用获取用户列表API
    // const res = await fetchGetUserList({ keyword: searchKeyword.value });
    // if (res.code === 0 || res.code === '0') {
    //   userList.value = res.data || [];
    // }

    // 模拟数据
    setTimeout(() => {
      userList.value = [
        { id: 1, userName: 'admin', nickName: '管理员', deptName: '技术部' },
        { id: 2, userName: 'user1', nickName: '用户1', deptName: '运营部' },
        { id: 3, userName: 'user2', nickName: '用户2', deptName: '市场部' }
      ];
      loading.value = false;
    }, 500);
  } catch (error) {
    console.error('获取用户列表失败:', error);
    message.error('获取用户列表失败');
    loading.value = false;
  }
}

// 搜索
function handleSearch() {
  currentPage.value = 1;
  loadUserList();
}

// 页面变化
function handlePageChange(page: number) {
  currentPage.value = page;
}

// 选中变化
function handleSelectionChange(keys: DataTableRowKey[]) {
  const selected = userList.value.filter(u => keys.includes(u.id));

  if (selected.length > props.maxCount) {
    message.warning(`最多只能选择 ${props.maxCount} 个用户`);
    return;
  }

  selectedUsers.value = selected;
}

// 确认选择
function handleConfirm() {
  if (selectedUsers.value.length === 0) {
    message.warning('请先选择用户');
    return;
  }

  emit('confirm', selectedUsers.value);
  handleClose();
}

// 取消选择
function handleCancel() {
  emit('cancel');
  handleClose();
}

// 关闭弹窗
function handleClose() {
  emit('update:visible', false);
  selectedUsers.value = [];
}

// 监听显示状态
watch(
  () => props.visible,
  visible => {
    if (visible) {
      loadUserList();
      // 初始化已选中的用户
      if (props.selectedIds.length > 0) {
        // TODO: 根据ID列表获取用户详情
      }
    }
  }
);
</script>

<template>
  <NModal
    :show="props.visible"
    preset="card"
    :title="props.title"
    :style="{ width: '800px' }"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <!-- 搜索栏 -->
    <div class="search-bar">
      <NInput
        v-model:value="searchKeyword"
        placeholder="搜索用户名或昵称..."
        clearable
        style="width: 240px"
        @keydown.enter="handleSearch"
      >
        <template #prefix>
          <Icon icon="ion:-search" aria-hidden="true" />
        </template>
      </NInput>
      <NButton type="primary" @click="handleSearch">搜索</NButton>
    </div>

    <!-- 用户列表 -->
    <NDataTable
      :columns="columns"
      :data="paginatedData"
      :loading="loading"
      :row-key="(row: UserItem) => row.id"
      :pagination="false"
      :row-class-name="() => 'user-row'"
      @update:selected-row-keys="handleSelectionChange"
    />

    <!-- 分页 -->
    <div v-if="totalCount > pageSize" class="pagination">
      <NPagination
        v-model:page="currentPage"
        :page-size="pageSize"
        :item-count="totalCount"
        @update:page="handlePageChange"
      />
    </div>

    <!-- 已选用户 -->
    <div v-if="selectedUsers.length > 0" class="selected-users">
      <div class="label">已选择 {{ selectedUsers.length }} / {{ props.maxCount }} 个用户：</div>
      <NSpace>
        <NTag
          v-for="user in selectedUsers"
          :key="user.id"
          closable
          @close="() => (selectedUsers = selectedUsers.filter(u => u.id !== user.id))"
        >
          {{ user.nickName }}
        </NTag>
      </NSpace>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确认</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.search-bar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.user-name-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.selected-users {
  margin-top: 16px;
  padding: 12px;
  background: #f0f9ff;
  border-radius: 8px;

  .label {
    font-size: 14px;
    color: #666;
    margin-bottom: 8px;
  }
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 16px;
}

:deep(.user-row) {
  cursor: pointer;
  transition: background 0.2s;

  &:hover {
    background: var(--hover-bg-color);
  }
}
</style>
