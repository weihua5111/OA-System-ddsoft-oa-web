<script setup lang="ts">
import { computed, h, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NIcon,
  NInput,
  NInputGroup,
  NModal,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTree
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { AddOutline as AddIcon } from '@vicons/ionicons5';

const props = withDefaults(defineProps<Props>(), {
  modelValue: null,
  multiple: false,
  limit: 1
});

const emit = defineEmits<{
  'update:modelValue': [value: UserItem | UserItem[] | null];
  ok: [users: UserItem[]];
}>();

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
    render: row => {
      return h(
        NTag,
        {
          type: row.status === 1 ? 'success' : 'default',
          size: 'small'
        },
        { default: () => (row.status === 1 ? '正常' : '禁用') }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: row => {
      const isSelected = selectedUsers.value.some(u => u.id === row.id);
      return h(
        NButton,
        {
          size: 'small',
          type: isSelected ? 'warning' : 'primary',
          quaternary: isSelected,
          onClick: (e: Event) => {
            e.stopPropagation();
            handleSelectUser(row);
          }
        },
        { default: () => (isSelected ? '取消' : '选择') }
      );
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
  } else if (props.multiple) {
    if (selectedUsers.value.length < props.limit) {
      selectedUsers.value.push(user);
    }
  } else {
    selectedUsers.value = [user];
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

function handleTreeSelect(keys: Array<string | number>, option: Array<TreeOption | null>) {
  if (option.length > 0 && option[0]!.isLeaf) {
    const user: UserItem = {
      id: option[0]!.key as string,
      name: option[0]!.label as string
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

<template>
  <div class="user-selector">
    <NModal
      v-model:show="visible"
      preset="card"
      title="选择客服人员"
      style="width: 800px; max-width: 90vw"
      :mask-closable="false"
    >
      <NTabs type="line" animated>
        <NTabPane name="search" tab="搜索选择">
          <NSpace vertical>
            <NInputGroup>
              <NInput v-model:value="searchKeyword" placeholder="输入姓名或账号搜索" clearable style="width: 300px" />
              <NButton type="primary" @click="handleSearch">搜索</NButton>
            </NInputGroup>

            <NDataTable
              :columns="columns"
              :data="userList"
              :loading="loading"
              :pagination="pagination"
              :row-key="(row: UserItem) => row.id"
              :row-props="
                (row: UserItem) => ({
                  style: 'cursor: pointer',
                  onClick: () => handleSelectUser(row)
                })
              "
            />
          </NSpace>
        </NTabPane>

        <NTabPane name="dept" tab="部门选择">
          <NTree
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
        </NTabPane>
      </NTabs>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" @click="handleConfirm">确定</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 触发按钮 -->
    <NInput :value="selectedUserName" placeholder="点击选择客服人员" readonly @click="visible = true">
      <template #suffix>
        <NIcon aria-hidden="true"><PersonIcon /></NIcon>
      </template>
    </NInput>
  </div>
</template>

<style scoped>
.user-selector {
  display: inline-block;
  width: 100%;
}

.user-selector :deep(.n-input) {
  cursor: pointer;
}
</style>
