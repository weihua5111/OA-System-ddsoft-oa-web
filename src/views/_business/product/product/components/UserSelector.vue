<template>
  <div class="user-selector">
    <n-modal
      v-model:show="visible"
      preset="card"
      title="选择客服人员"
      style="width: 800px; max-width: 90vw"
      :mask-closable="false"
    >
      <n-tabs type="line" animated>
        <n-tab-pane name="search" tab="搜索选择">
          <n-space vertical>
            <n-input-group>
              <n-input
                v-model:value="searchKeyword"
                placeholder="输入姓名或账号搜索"
                clearable
                style="width: 300px"
              />
              <n-button type="primary" @click="handleSearch">搜索</n-button>
            </n-input-group>

            <n-data-table
              :columns="columns"
              :data="userList"
              :loading="loading"
              :pagination="pagination"
              :row-key="(row: UserItem) => row.id"
              :row-props="(row: UserItem) => ({
                style: 'cursor: pointer',
                onClick: () => handleSelectUser(row)
              })"
            />
          </n-space>
        </n-tab-pane>

        <n-tab-pane name="dept" tab="部门选择">
          <n-tree
            block-line
            expand-on-click
            :data="treeData"
            :loaded-keys="loadedKeys"
            :selected-keys="selectedKeys"
            virtual-scroll
            :render-suffix="renderSuffix"
            @load="handleLoad"
            @update:selected-keys="handleTreeSelect"
          />
        </n-tab-pane>
      </n-tabs>

      <template #footer>
        <n-space justify="end">
          <n-button @click="handleClose">取消</n-button>
          <n-button type="primary" @click="handleConfirm">确定</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 触发按钮 -->
    <n-input
      :value="selectedUserName"
      placeholder="点击选择客服人员"
      readonly
      @click="visible = true"
    >
      <template #suffix>
        <n-icon aria-hidden="true"><person-icon /></n-icon>
      </template>
    </n-input>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, h } from 'vue';
import { NModal, NInput, NInputGroup, NButton, NIcon, NSpace, NTabs, NTabPane, NDataTable, NTree, NTag, NText } from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';



defineOptions({
  name: 'UserSelector'
});

interface UserItem {
  id: string | number;
  name: string;
  account?: string;
  deptName?: string;
  phone?: string;
  status?: number;
}

interface Props {
  modelValue?: UserItem | null;
  multiple?: boolean;
  limit?: number;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  multiple: false,
  limit: 1
});

const emit = defineEmits<{
  'update:modelValue': [value: UserItem | UserItem[] | null];
  ok: [users: UserItem[]];
}>();

const visible = ref(false);
const searchKeyword = ref('');
const loading = ref(false);
const selectedUsers = ref<UserItem[]>([]);
const userList = ref<UserItem[]>([]);
const selectedKeys = ref<string[]>([]);
const loadedKeys = ref<string[]>([]);

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
});

const treeData = ref<TreeOption[]>([]);

const selectedUserName = computed(() => {
  if (props.modelValue) {
    return (props.modelValue as UserItem).name || '';
  }
  if (selectedUsers.value.length > 0) {
    return selectedUsers.value.map(u => u.name).join(',');
  }
  return '';
});

const columns: DataTableColumns<UserItem> = [
  { title: '姓名', key: 'name', width: 100 },
  { title: '账号', key: 'account', width: 150 },
  { title: '部门', key: 'deptName', width: 150 },
  { title: '电话', key: 'phone', width: 150 },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (row) => {
      return h(NTag, {
        type: row.status === 1 ? 'success' : 'default',
        size: 'small'
      }, { default: () => row.status === 1 ? '正常' : '禁用' });
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: (row) => {
      const isSelected = selectedUsers.value.some(u => u.id === row.id);
      return h(NButton, {
        size: 'small',
        type: isSelected ? 'warning' : 'primary',
        quaternary: isSelected,
        onClick: (e: Event) => {
          e.stopPropagation();
          handleSelectUser(row);
        }
      }, { default: () => isSelected ? '取消' : '选择' });
    }
  }
];

function renderSuffix({ option }: { option: TreeOption }) {
  if (option.children && option.children.length > 0) {
    const hasUsers = option.isLeaf === false && !option.children.some((c: TreeOption) => !c.isLeaf);
    if (!hasUsers) {
      return h(NIcon, null, { default: () => h(AddIcon) });
    }
  }
  return null;
}

async function handleSearch() {
  loading.value = true;
  try {
    // 模拟搜索请求
    // const res = await userApi.searchUsers({ keyword: searchKeyword.value });
    // userList.value = res.data || [];
    userList.value = [
      { id: '1', name: '张三', account: 'zhangsan', deptName: '技术部', phone: '13800138001', status: 1 },
      { id: '2', name: '李四', account: 'lisi', deptName: '销售部', phone: '13800138002', status: 1 },
      { id: '3', name: '王五', account: 'wangwu', deptName: '技术部', phone: '13800138003', status: 1 }
    ];
  } finally {
    loading.value = false;
  }
}

function handleSelectUser(user: UserItem) {
  const index = selectedUsers.value.findIndex(u => u.id === user.id);
  if (index > -1) {
    selectedUsers.value.splice(index, 1);
  } else {
    if (props.multiple) {
      if (selectedUsers.value.length < props.limit) {
        selectedUsers.value.push(user);
      }
    } else {
      selectedUsers.value = [user];
    }
  }
}

async function handleLoad(option: TreeOption) {
  // 模拟加载子部门
  // const res = await deptApi.getChildren(option.key as string);
  // option.children = res.data || [];
  option.children = [
    { label: '子部门A', key: `${option.key}-1`, isLeaf: false },
    { label: '子部门B', key: `${option.key}-2`, isLeaf: true }
  ];
}

function handleTreeSelect(keys: string[], option: TreeOption[]) {
  if (option.length > 0 && option[0].isLeaf) {
    const user: UserItem = {
      id: option[0].key as string,
      name: option[0].label as string
    };
    handleSelectUser(user);
  }
}

function handleClose() {
  visible.value = false;
}

function handleConfirm() {
  emit('update:modelValue', props.multiple ? selectedUsers.value : selectedUsers.value[0] || null);
  emit('ok', selectedUsers.value);
  visible.value = false;
}
</script>

<style scoped>
.user-selector {
  display: inline-block;
  width: 100%;
}

.user-selector :deep(.n-input) {
  cursor: pointer;
}
</style>
