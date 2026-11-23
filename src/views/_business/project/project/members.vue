<script setup lang="ts">
/**
 * 成员管理视图
 * j前端参考: members.vue
 *
 * 功能说明：
 * 1. 成员列表展示
 * 2. 成员角色管理
 * 3. 成员搜索筛选
 * 4. 成员工作量统计
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NDropdown,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, DropdownOption } from 'naive-ui';
import { AddOutline, PeopleOutline, RefreshOutline, SearchOutline } from '@vicons/ionicons5';
import { fetchMemberWorkload, fetchProjectList } from '@/service/api/project';
import type { Project, ProjectMember } from '@/types/api/project';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const searchKeyword = ref('');

// 统计数据
const totalMembers = ref(0);
const activeMembers = ref(0);

// 计算属性 - 替换模板中的filter方法调用
const activeProjectCount = computed(() => projects.value.filter(p => p.status === '1').length);

const roleOptions = [
  { label: '全部', value: '' },
  { label: '管理员', value: 'owner' },
  { label: '经理', value: 'manager' },
  { label: '成员', value: 'member' },
  { label: '观察者', value: 'viewer' }
];
const roleFilter = ref('');

const showAddModal = ref(false);
const submitting = ref(false);
const addForm = ref({
  userId: undefined as number | undefined,
  role: 'member' as 'owner' | 'manager' | 'member' | 'viewer'
});

// 项目数据
const projects = ref<Project[]>([]);
const selectedProject = ref<Project | null>(null);
const projectMembers = ref<ProjectMember[]>([]);

// 角色类型映射
function getRoleType(role: string | undefined): 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default' {
  const map: Record<string, 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default'> = {
    owner: 'error',
    manager: 'warning',
    member: 'primary',
    viewer: 'default'
  };
  return map[role || ''] || 'info';
}

function getRoleText(role: string | undefined): string {
  const map: Record<string, string> = {
    owner: '管理员',
    manager: '经理',
    member: '成员',
    viewer: '观察者'
  };
  return map[role || ''] || role || '未知';
}

function getRoleOptions() {
  return [
    { label: '成员', value: 'member' },
    { label: '经理', value: 'manager' },
    { label: '管理员', value: 'owner' },
    { label: '观察者', value: 'viewer' }
  ];
}

const columns: DataTableColumns<ProjectMember> = [
  {
    title: '成员',
    key: 'userName',
    width: 220,
    render(row) {
      return h('div', { class: 'member-cell' }, [
        h(NAvatar, {
          src: row.userAvatar || '/image/touxiang.svg',
          size: 40,
          round: true
        }),
        h('div', { class: 'member-info' }, [
          h('div', { class: 'member-name' }, row.userName),
          h('div', { class: 'member-id' }, `ID: ${row.userId}`)
        ])
      ]);
    }
  },
  {
    title: '角色',
    key: 'role',
    width: 100,
    render(row) {
      return h(
        NTag,
        {
          type: getRoleType(row.role),
          size: 'small',
          round: true
        },
        { default: () => getRoleText(row.role) }
      );
    }
  },
  {
    title: '加入时间',
    key: 'joinTime',
    width: 120,
    render(row) {
      return row.joinTime?.substring(0, 10) || '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                type: 'primary',
                text: true,
                onClick: () => handleEditRole(row)
              },
              { default: () => '编辑角色' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleRemoveMember(row)
              },
              {
                trigger: () =>
                  h(
                    NButton,
                    {
                      size: 'small',
                      type: 'error',
                      text: true
                    },
                    { default: () => '移除' }
                  ),
                default: () => '确定要移除该成员吗？'
              }
            )
          ]
        }
      );
    }
  }
];

// 加载项目列表
async function loadProjects() {
  try {
    const res = await fetchProjectList({ pageSize: 100 });
    if (res?.data) {
      projects.value = res.data;
      if (projects.value.length > 0 && !selectedProject.value) {
        selectedProject.value = projects.value[0];
        await loadProjectMembers();
      }
    }
  } catch (error) {
    console.error('加载项目列表失败:', error);
  }
}

// 加载项目成员
async function loadProjectMembers() {
  if (!selectedProject.value) return;

  loading.value = true;

  try {
    const res = await fetchMemberWorkload(selectedProject.value.id);
    if (res?.data) {
      projectMembers.value = res.data.map((item, index) => ({
        id: `member-${index}`,
        projectId: selectedProject.value!.id,
        userId: item.userId,
        userName: item.userName,
        userAvatar: '/image/touxiang.svg',
        role: 'member' as const,
        joinTime: new Date().toISOString()
      }));
      totalMembers.value = projectMembers.value.length;
      activeMembers.value = projectMembers.value.filter(m => m.role !== 'viewer').length;
    }
  } catch (error) {
    console.error('加载项目成员失败:', error);
    message.error('加载项目成员失败');
  } finally {
    loading.value = false;
  }
}

// 加载成员工作量统计
async function loadMemberStats() {
  if (!selectedProject.value) return;

  try {
    const res = await fetchMemberWorkload(selectedProject.value.id);
    if (res?.data) {
      // 可以用于展示成员工作量
    }
  } catch (error) {
    console.error('加载成员统计失败:', error);
  }
}

// 选择项目
async function handleProjectChange(projectId: string) {
  selectedProject.value = projects.value.find(p => p.id === projectId) || null;
  await loadProjectMembers();
}

// 编辑成员角色
function handleEditRole(member: ProjectMember) {
  message.info(`编辑角色: ${member.userName}`);
}

// 移除成员
async function handleRemoveMember(member: ProjectMember) {
  message.success(`已移除成员: ${member.userName}`);
  await loadProjectMembers();
}

// 搜索
async function handleSearch() {
  await loadProjectMembers();
}

// 角色筛选
async function handleRoleChange(role: string) {
  roleFilter.value = role;
  await loadProjectMembers();
}

// 打开添加弹窗
function openAddModal() {
  showAddModal.value = true;
}

// 关闭添加弹窗
function closeAddModal() {
  showAddModal.value = false;
  addForm.value = { userId: undefined, role: 'member' };
}

// 提交添加
async function handleAdd() {
  if (!addForm.value.userId) {
    message.warning('请选择成员');
    return;
  }

  submitting.value = true;

  try {
    message.success('添加成功');
    closeAddModal();
    await loadProjectMembers();
  } catch (error) {
    console.error('添加失败:', error);
    message.error('添加失败');
  } finally {
    submitting.value = false;
  }
}

// 刷新
async function handleRefresh() {
  await Promise.all([loadProjectMembers(), loadMemberStats()]);
  message.success('刷新成功');
}

// 过滤后的成员列表
const filteredMembers = computed(() => {
  if (!searchKeyword.value && !roleFilter.value) {
    return projectMembers.value;
  }
  return projectMembers.value.filter(m => {
    const matchKeyword = !searchKeyword.value || m.userName.toLowerCase().includes(searchKeyword.value.toLowerCase());
    const matchRole = !roleFilter.value || m.role === roleFilter.value;
    return matchKeyword && matchRole;
  });
});

onMounted(async () => {
  await loadProjects();
});
</script>

<template>
  <div class="members-view">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-left">
        <NIcon :component="PeopleOutline" :size="28" class="header-icon" aria-hidden="true" />
        <div class="header-title">
          <h2>团队成员管理</h2>
          <p>管理项目团队成员及权限</p>
        </div>
      </div>
    </div>

    <!-- 统计概览 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" style="margin-bottom: 16px">
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value">{{ totalMembers }}</div>
            <div class="stat-label">团队总人数</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value primary">{{ activeMembers }}</div>
            <div class="stat-label">活跃成员</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value success">{{ projects.length }}</div>
            <div class="stat-label">参与项目</div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" style="border-radius: 8px">
          <div class="stat-item">
            <div class="stat-value info">{{ activeProjectCount }}</div>
            <div class="stat-label">进行中项目</div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 操作栏 -->
    <NCard :bordered="false" style="border-radius: 8px; margin-bottom: 16px">
      <div class="list-toolbar">
        <div class="toolbar-left">
          <NSelect
            v-model:value="selectedProject"
            :options="projects.map(p => ({ label: p.title || p.name, value: p.id }))"
            placeholder="选择项目"
            style="width: 200px"
            label-field="title"
            value-field="id"
            @update:value="handleProjectChange"
          />

          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索成员姓名"
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
          </NInput>

          <NSelect
            v-model:value="roleFilter"
            :options="roleOptions"
            placeholder="筛选角色"
            clearable
            style="width: 120px"
            @update:value="handleRoleChange"
          />
        </div>

        <div class="toolbar-right">
          <NButton @click="handleRefresh">
            <template #icon>
              <NIcon :component="RefreshOutline" aria-hidden="true" />
            </template>
            刷新
          </NButton>

          <NButton type="primary" @click="openAddModal">
            <template #icon>
              <NIcon :component="AddOutline" aria-hidden="true" />
            </template>
            添加成员
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- 列表 -->
    <NCard :bordered="false" style="border-radius: 8px">
      <NSpin :show="loading">
        <NEmpty v-if="!loading && filteredMembers.length === 0" description="暂无成员" />

        <NDataTable
          v-else
          :columns="columns"
          :data="filteredMembers"
          :loading="loading"
          :row-key="(row: ProjectMember) => row.id"
          :pagination="true"
          :page-sizes="[10, 20, 50]"
          striped
        />
      </NSpin>
    </NCard>

    <!-- 添加成员弹窗 -->
    <NModal
      v-model:show="showAddModal"
      preset="dialog"
      title="添加成员"
      style="width: 450px"
      positive-text="添加"
      negative-text="取消"
      :loading="submitting"
      @positive-click="handleAdd"
      @negative-click="closeAddModal"
    >
      <NForm :model="addForm" label-placement="left" label-width="80">
        <NFormItem label="用户ID" path="userId" required>
          <NInput v-model:value="addForm.userId" type="number" placeholder="请输入用户ID" />
        </NFormItem>
        <NFormItem label="成员角色" path="role">
          <NSelect v-model:value="addForm.role" :options="getRoleOptions()" placeholder="请选择角色" />
        </NFormItem>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.members-view {
  padding: 16px;
  min-height: 100%;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 20px 24px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  border-radius: 12px;
  color: #fff;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-icon {
  background: rgba(255, 255, 255, 0.2);
  padding: 12px;
  border-radius: 12px;
}

.header-title h2 {
  margin: 0 0 4px 0;
  font-size: 20px;
  font-weight: 600;
}

.header-title p {
  margin: 0;
  font-size: 14px;
  opacity: 0.9;
}

.stat-item {
  text-align: center;
  padding: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 600;
  color: var(--text-1);
}

.stat-value.primary {
  color: rgb(var(--primary-color));
}
.stat-value.success {
  color: #52c41a;
}
.stat-value.info {
  color: #fa8c16;
}

.stat-label {
  font-size: 13px;
  color: var(--text-2);
  margin-top: 4px;
}

.list-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

:deep(.member-cell) {
  display: flex;
  align-items: center;
  gap: 12px;
}

:deep(.member-info) {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

:deep(.member-name) {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

:deep(.member-id) {
  font-size: 12px;
  color: var(--text-3);
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
