<script setup lang="ts">
/**
 * 项目成员标签页
 * 项目成员管理：搜索、添加、导入导出、成员列表表格
 */
import { computed, h, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableBaseColumn, DataTableColumns } from 'naive-ui';
import {
  AddOutline,
  CloudUploadOutline,
  DownloadOutline,
  PeopleOutline,
  SearchOutline,
  TrashOutline
} from '@vicons/ionicons5';

// Mock数据
import { memberList } from '../mock';

const message = useMessage();

/** 成员数据 */
const data = ref([...memberList]);

/** 搜索关键词 */
const searchKeyword = ref('');

/** 筛选后的成员数据 */
const filteredData = computed(() => {
  if (!searchKeyword.value.trim()) return data.value;
  const keyword = searchKeyword.value.toLowerCase();
  return data.value.filter(
    item =>
      item.name.toLowerCase().includes(keyword) ||
      item.role.toLowerCase().includes(keyword) ||
      item.dept.toLowerCase().includes(keyword) ||
      item.email.toLowerCase().includes(keyword) ||
      item.phone.includes(keyword)
  );
});

/** 添加成员弹窗 */
const showAddModal = ref(false);

/** 设置角色弹窗 */
const showRoleModal = ref(false);
const currentMember = ref<any>(null);
const selectedRole = ref('');

/** 角色选项 */
const roleOptions = [
  { label: '项目经理', value: 'manager' },
  { label: '成员', value: 'member' },
  { label: '观察者', value: 'viewer' }
];

/** 角色类型映射 */
const roleTypeMap: Record<string, { type: 'primary' | 'info' | 'default'; label: string }> = {
  manager: { type: 'primary', label: '项目经理' },
  member: { type: 'info', label: '成员' },
  viewer: { type: 'default', label: '观察者' }
};

/** 头像颜色列表 */
const avatarColors = ['#1890ff', '#52c41a', '#faad14', '#722ed1', '#eb2f96', '#fa541c', '#13c2c2', '#2f54eb'];

function getAvatarColor(index: number): string {
  return avatarColors[index % avatarColors.length];
}

function getInitial(name: string): string {
  return name.charAt(0);
}

/** 工作量颜色 */
function getWorkloadColor(workload: number): string {
  if (workload >= 90) return '#f5222d';
  if (workload >= 70) return '#faad14';
  if (workload >= 50) return '#1890ff';
  return '#52c41a';
}

/** 表格列定义 */
const columns: DataTableColumns = [
  {
    title: '序号',
    key: 'index',
    width: 70,
    align: 'center',
    render: (_row: any, index: number) => h('span', { class: 'index-num' }, index + 1)
  },
  {
    title: '姓名',
    key: 'name',
    width: 160,
    render: (row: any, index: number) => {
      return h('div', { class: 'name-cell' }, [
        h(
          NAvatar,
          {
            size: 32,
            round: true,
            style: { background: getAvatarColor(index) }
          },
          { default: () => getInitial(row.name) }
        ),
        h('span', { class: 'name-text' }, row.name)
      ]);
    }
  },
  {
    title: '角色',
    key: 'roleType',
    width: 110,
    render: (row: any) => {
      const roleConfig = roleTypeMap[row.roleType] || roleTypeMap.member;
      return h(
        NTag,
        {
          type: roleConfig.type,
          size: 'small',
          round: true
        },
        { default: () => row.role }
      );
    }
  },
  {
    title: '部门',
    key: 'dept',
    width: 120
  },
  {
    title: '手机号',
    key: 'phone',
    width: 130
  },
  {
    title: '邮箱',
    key: 'email',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '加入日期',
    key: 'joinDate',
    width: 120
  },
  {
    title: '工作量',
    key: 'workload',
    width: 180,
    render: (row: any) => {
      return h('div', { class: 'workload-cell' }, [
        h(NProgress, {
          percentage: row.workload,
          'show-indicator': false,
          height: 6,
          color: getWorkloadColor(row.workload)
        }),
        h(
          'span',
          {
            class: 'workload-text',
            style: { color: getWorkloadColor(row.workload) }
          },
          `${row.workload}%`
        )
      ]);
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    align: 'center',
    render: (row: any) => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'tiny',
            type: 'primary',
            quaternary: true,
            onClick: () => handleSetRole(row)
          },
          { default: () => '设置角色' }
        ),
        h(
          NPopconfirm,
          {
            placement: 'top-end',
            onPositiveClick: () => handleRemove(row)
          },
          {
            default: () => '确定移除该成员？',
            trigger: () =>
              h(
                NButton,
                {
                  size: 'tiny',
                  type: 'error',
                  quaternary: true
                },
                { default: () => '移除' }
              )
          }
        )
      ]);
    }
  } as DataTableBaseColumn
];

/** 搜索 */
function handleSearch() {
  message.info(`搜索：${searchKeyword.value || '全部'}`);
}

/** 添加成员 */
function handleAdd() {
  showAddModal.value = true;
}

/** 确认添加 */
function confirmAdd() {
  message.success('成员添加成功');
  showAddModal.value = false;
}

/** 导入 */
function handleImport() {
  message.info('导入成员');
}

/** 导出 */
function handleExport() {
  message.info('导出成员列表');
}

/** 设置角色 */
function handleSetRole(row: any) {
  currentMember.value = row;
  selectedRole.value = row.roleType;
  showRoleModal.value = true;
}

/** 确认设置角色 */
function confirmSetRole() {
  if (currentMember.value && selectedRole.value) {
    const roleConfig = roleTypeMap[selectedRole.value];
    const index = data.value.findIndex(m => m.id === currentMember.value.id);
    if (index !== -1) {
      data.value[index].roleType = selectedRole.value;
      data.value[index].role = roleConfig.label;
    }
    message.success(`已设置角色为：${roleConfig.label}`);
    showRoleModal.value = false;
    currentMember.value = null;
  }
}

/** 移除成员 */
function handleRemove(row: any) {
  const index = data.value.findIndex(m => m.id === row.id);
  if (index !== -1) {
    data.value.splice(index, 1);
  }
  message.success(`已移除成员：${row.name}`);
}
</script>

<template>
  <div class="members-tab">
    <!-- 顶部操作栏 -->
    <NCard size="small" class="action-card">
      <div class="action-bar">
        <div class="action-left">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索成员姓名、部门、邮箱..."
            clearable
            size="small"
            class="search-input"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" size="16" aria-hidden="true" />
            </template>
          </NInput>
        </div>
        <div class="action-right">
          <NSpace size="small">
            <NButton size="small" type="primary" @click="handleAdd">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加成员
            </NButton>
            <NButton size="small" @click="handleImport">
              <template #icon>
                <NIcon :component="CloudUploadOutline" aria-hidden="true" />
              </template>
              导入
            </NButton>
            <NButton size="small" @click="handleExport">
              <template #icon>
                <NIcon :component="DownloadOutline" aria-hidden="true" />
              </template>
              导出
            </NButton>
          </NSpace>
        </div>
      </div>
    </NCard>

    <!-- 成员列表表格 -->
    <NCard size="small" class="table-card">
      <template #header>
        <div class="table-header">
          <span class="table-title">
            <NIcon :component="PeopleOutline" size="16" class="title-icon" aria-hidden="true" />
            成员列表
            <NTag size="small" type="info" class="count-tag">{{ filteredData.length }} 人</NTag>
          </span>
        </div>
      </template>
      <NDataTable
        :columns="columns"
        :data="filteredData"
        :bordered="false"
        :single-line="false"
        size="small"
        striped
        :pagination="{
          pageSize: 10,
          showSizePicker: true,
          pageSizes: [10, 20, 50],
          prefix: ({ itemCount }) => `共 ${itemCount} 条`
        }"
        class="member-table"
      />
    </NCard>

    <!-- 添加成员弹窗 -->
    <NModal
      v-model:show="showAddModal"
      preset="dialog"
      title="添加成员"
      positive-text="确认添加"
      negative-text="取消"
      class="add-modal"
      @positive-click="confirmAdd"
      @negative-click="showAddModal = false"
    >
      <NForm label-placement="top" size="small">
        <NFormItem label="选择成员" required>
          <NSelect
            placeholder="请选择要添加的成员"
            :options="[
              { label: '张三', value: 10 },
              { label: '李四', value: 11 },
              { label: '王五', value: 12 }
            ]"
          />
        </NFormItem>
        <NFormItem label="项目角色" required>
          <NSelect v-model:value="selectedRole" placeholder="请选择角色" :options="roleOptions" />
        </NFormItem>
      </NForm>
    </NModal>

    <!-- 设置角色弹窗 -->
    <NModal
      v-model:show="showRoleModal"
      preset="dialog"
      title="设置角色"
      positive-text="确认"
      negative-text="取消"
      @positive-click="confirmSetRole"
      @negative-click="
        showRoleModal = false;
        currentMember = null;
      "
    >
      <div class="role-modal-content">
        <p class="role-desc">
          为成员
          <strong>{{ currentMember?.name }}</strong>
          设置项目角色
        </p>
        <NForm label-placement="top" size="small">
          <NFormItem label="项目角色">
            <NSelect v-model:value="selectedRole" placeholder="请选择角色" :options="roleOptions" />
          </NFormItem>
        </NForm>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.members-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.action-card {
  border-radius: 8px;
}

.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.action-left {
  flex: 1;
  max-width: 360px;
}

.search-input {
  width: 100%;
}

.action-right {
  flex-shrink: 0;
}

.table-card {
  border-radius: 8px;
}

.table-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.table-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-1);
}

.title-icon {
  color: rgb(var(--primary-color));
}

.count-tag {
  margin-left: 6px;
}

.member-table {
  margin-top: -4px;
}

.name-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.name-text {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1);
}

.index-num {
  font-size: 13px;
  color: var(--text-3);
}

.workload-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.workload-cell :deep(.n-progress) {
  flex: 1;
  min-width: 80px;
}

.workload-text {
  font-size: 12px;
  font-weight: 500;
  min-width: 36px;
  text-align: right;
}

.role-modal-content {
  padding: 8px 0;
}

.role-desc {
  margin: 0 0 12px 0;
  font-size: 13px;
  color: var(--text-2);
}

.role-desc strong {
  color: rgb(var(--primary-color));
}

:deep(.n-data-table .n-data-table-th) {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  background: var(--fill-2);
}

:deep(.n-data-table .n-data-table-td) {
  font-size: 13px;
  color: var(--text-2);
}
</style>
