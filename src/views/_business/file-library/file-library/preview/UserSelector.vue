<script setup lang="tsx">
/**
 * 用户选择器组件
 *
 * 用于选择用户以便分享文件
 */
import { ref, computed, watch } from 'vue';
import {
  NModal,
  NCard,
  NButton,
  NInput,
  NSpace,
  NTable,
  NCheckbox,
  NCheckboxGroup,
  NSpin,
  NPagination,
  NEmpty,
  NIcon,
  useMessage
} from 'naive-ui';
import { fetchGetFileLibraryFullInfo } from '@/service/api/file-library';

defineOptions({
  name: 'UserSelector'
});

interface User {
  id: string | number;
  name: string;
  username?: string;
  department?: string;
  avatar?: string;
}

interface Props {
  /** 是否显示 */
  visible?: boolean;
  /** 多选模式 */
  multiple?: boolean;
  /** 标题 */
  title?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  multiple: true,
  title: '选择用户'
});

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'ok', users: User[]): void;
  (e: 'cancel'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const keyword = ref('');
const userList = ref<User[]>([]);
const selectedUsers = ref<User[]>([]);
const currentPage = ref(1);
const pageSize = ref(10);
const total = ref(0);

// 模拟用户数据（实际使用时替换为 API 调用）
const mockUsers: User[] = [
  { id: 1, name: '张三', username: 'zhangsan', department: '技术部' },
  { id: 2, name: '李四', username: 'lisi', department: '市场部' },
  { id: 3, name: '王五', username: 'wangwu', department: '财务部' },
  { id: 4, name: '赵六', username: 'zhaoliu', department: '人力资源部' },
  { id: 5, name: '钱七', username: 'qianqi', department: '技术部' },
  { id: 6, name: '孙八', username: 'sunba', department: '市场部' },
  { id: 7, name: '周九', username: 'zhoujiu', department: '技术部' },
  { id: 8, name: '吴十', username: 'wushi', department: '产品部' }
];

/**
 * 加载用户列表
 */
async function loadUsers() {
  loading.value = true;
  try {
    // 模拟 API 调用
    await new Promise(resolve => setTimeout(resolve, 300));

    let filtered = mockUsers;
    if (keyword.value) {
      filtered = mockUsers.filter(user =>
        user.name.includes(keyword.value) ||
        user.username?.includes(keyword.value) ||
        user.department?.includes(keyword.value)
      );
    }

    total.value = filtered.length;
    const start = (currentPage.value - 1) * pageSize.value;
    userList.value = filtered.slice(start, start + pageSize.value);
  } finally {
    loading.value = false;
  }
}

/**
 * 搜索用户
 */
function handleSearch() {
  currentPage.value = 1;
  loadUsers();
}

/**
 * 页码变化
 */
function handlePageChange(page: number) {
  currentPage.value = page;
  loadUsers();
}

/**
 * 选择用户
 */
function handleSelectUser(user: User) {
  if (!props.multiple) {
    selectedUsers.value = [user];
    return;
  }

  const index = selectedUsers.value.findIndex(u => u.id === user.id);
  if (index > -1) {
    selectedUsers.value.splice(index, 1);
  } else {
    selectedUsers.value.push(user);
  }
}

/**
 * 确认选择
 */
function handleConfirm() {
  if (selectedUsers.value.length === 0) {
    message.warning('请至少选择一个用户');
    return;
  }
  emit('ok', [...selectedUsers.value]);
  handleClose();
}

/**
 * 关闭
 */
function handleClose() {
  emit('update:visible', false);
  keyword.value = '';
  selectedUsers.value = [];
}

/**
 * 清除选择
 */
function handleClear() {
  selectedUsers.value = [];
}

// 检查用户是否被选中
function isSelected(user: User): boolean {
  return selectedUsers.value.some(u => u.id === user.id);
}

// 表格列定义
const columns = [
  {
    title: '姓名',
    key: 'name',
    width: 120
  },
  {
    title: '用户名',
    key: 'username'
  },
  {
    title: '部门',
    key: 'department'
  },
  {
    title: '选择',
    key: 'action',
    width: 80,
    render: (row: User) => {
      return h(NCheckbox, {
        checked: isSelected(row),
        onUpdateChecked: () => handleSelectUser(row)
      });
    }
  }
];

// 监听 visible 变化
watch(
  () => props.visible,
  visible => {
    if (visible) {
      loadUsers();
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="title"
    :width="600"
    :mask-closable="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <NSpin :show="loading">
      <!-- 搜索 -->
      <NSpace class="search-area" vertical>
        <NSpace>
          <NInput
            v-model:value="keyword"
            placeholder="搜索用户姓名、用户名或部门"
            clearable
            @keyup.enter="handleSearch"
            style="width: 300px"
          >
            <template #prefix>
              <NIcon aria-hidden="true">
                <icon-material-symbols:search />
              </NIcon>
            </template>
          </NInput>
          <NButton type="primary" @click="handleSearch">搜索</NButton>
        </NSpace>

        <!-- 已选用户 -->
        <div v-if="selectedUsers.length > 0" class="selected-users">
          <span class="label">已选：</span>
          <NTag
            v-for="user in selectedUsers"
            :key="user.id"
            closable
            @close="handleSelectUser(user)"
            size="small"
          >
            {{ user.name }}
          </NTag>
        </div>
      </NSpace>

      <!-- 用户列表 -->
      <div class="user-list">
        <NEmpty v-if="userList.length === 0" description="未找到用户" />
        <NTable v-else :columns="columns" :data="userList" :bordered="false" size="small">
          <template #empty>
            <NEmpty description="未找到用户" />
          </template>
        </NTable>
      </div>

      <!-- 分页 -->
      <div v-if="total > pageSize" class="pagination">
        <NPagination
          v-model:page="currentPage"
          :page-count="Math.ceil(total / pageSize)"
          :page-slot="5"
          @update:page="handlePageChange"
        />
      </div>
    </NSpin>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClear" :disabled="selectedUsers.length === 0">清除</NButton>
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleConfirm" :disabled="selectedUsers.length === 0">
          确定 ({{ selectedUsers.length }})
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.search-area {
  margin-bottom: 16px;
}

.selected-users {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 8px;

  .label {
    font-size: 13px;
    color: #666;
  }
}

.user-list {
  min-height: 200px;
  max-height: 400px;
  overflow-y: auto;
}

.pagination {
  display: flex;
  justify-content: center;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid #f0f0f0;
}
</style>
