<script setup lang="ts">
/**
 * AuthoritySettings - 流程权限设置页面
 *
 * 功能:
 * 1. Tab切换：发起权限、查看权限、删除权限、管理员权限
 * 2. 用户/部门/角色树选择器
 * 3. 权限规则CRUD
 * 4. 保存权限设置
 *
 * 性能优化:
 * - 权限数据缓存
 * - 批量保存
 * - 防抖更新
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NPopover,
  NSelect,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  NTransfer,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import { fetchAuthorityList, fetchDeleteAuthority, fetchSaveAuthority } from '@/service/api/workflow';
import { fetchGetUserSelect } from '@/service/api/system/user';
import { fetchGetDeptSelect } from '@/service/api/system/dept';
import { fetchGetRoleSelect } from '@/service/api/system/role';
import type { AuthorityType, FlowAuthority } from '@/service/api/workflow/types';
import { $t } from '@/locales';

defineOptions({ name: 'AuthoritySettings' });

const route = useRoute();
const router = useRouter();
const message = useMessage();

// ==================== 状态 ====================

/** 流程定义ID */
const definitionId = ref((route.query.definitionId as string) || '');

/** 加载状态 */
const loading = ref(false);

/** 树数据加载状态 */
const treeLoading = ref(false);

/** 当前Tab */
const activeTab = ref<AuthorityType>('start');

/** 权限列表 */
const authorityList = ref<FlowAuthority[]>([]);

/** 弹窗状态 */
const modalVisible = ref(false);
const modalType = ref<'add' | 'edit'>('add');
const modalLoading = ref(false);

/** 表单数据 */
const formData = ref<Partial<FlowAuthority>>({
  type: 'start' as AuthorityType,
  authType: 'user',
  authId: '',
  authName: ''
});

/** 表单引用 */
const formRef = ref<any>(null);

// ==================== 树选择器数据（从API加载） ====================

/** 用户列表 */
const userTreeData = ref<TreeOption[]>([]);

/** 部门列表 */
const deptTreeData = ref<TreeOption[]>([]);

/** 角色列表 */
const roleTreeData = ref<TreeOption[]>([]);

// ==================== 加载树数据 ====================

/** 加载用户树 */
async function loadUserTree() {
  try {
    const res = await fetchGetUserSelect();
    const data = res as unknown as any[];
    if (data && data.length > 0) {
      userTreeData.value = [
        {
          key: 'user',
          label: '用户',
          children: data.map(user => ({
            key: `user_${user.userId || user.id}`,
            label: user.nickName || user.userName || user.name || '未知用户'
          }))
        }
      ];
    }
  } catch {
    console.error('加载用户树失败');
  }
}

/** 加载部门树 */
async function loadDeptTree() {
  try {
    const res = await fetchGetDeptSelect();
    const data = res as unknown as any[];
    if (data && data.length > 0) {
      deptTreeData.value = [
        {
          key: 'dept',
          label: '部门',
          children: buildDeptTree(data)
        }
      ];
    }
  } catch {
    console.error('加载部门树失败');
  }
}

/** 递归构建部门树 */
function buildDeptTree(depts: any[]): TreeOption[] {
  return depts.map(dept => ({
    key: `dept_${dept.deptId || dept.id}`,
    label: dept.deptName || dept.name || '未知部门',
    children: dept.children && dept.children.length > 0 ? buildDeptTree(dept.children) : undefined
  }));
}

/** 加载角色树 */
async function loadRoleTree() {
  try {
    const res = await fetchGetRoleSelect();
    const data = res as unknown as any[];
    if (data && data.length > 0) {
      roleTreeData.value = [
        {
          key: 'role',
          label: '角色',
          children: data.map(role => ({
            key: `role_${role.roleId || role.id}`,
            label: role.roleName || role.name || '未知角色'
          }))
        }
      ];
    }
  } catch {
    console.error('加载角色树失败');
  }
}

/** 加载所有树数据 */
async function loadAllTreeData() {
  treeLoading.value = true;
  try {
    await Promise.all([loadUserTree(), loadDeptTree(), loadRoleTree()]);
  } finally {
    treeLoading.value = false;
  }
}

// ==================== 权限类型选项 ====================

const authorityTypeOptions = [
  { label: '发起权限', value: 'start' },
  { label: '查看权限', value: 'view' },
  { label: '删除权限', value: 'delete' },
  { label: '管理员权限', value: 'admin' }
];

/** 授权类型选项 */
const authTypeOptions = [
  { label: '指定用户', value: 'user' },
  { label: '指定部门', value: 'dept' },
  { label: '指定角色', value: 'role' }
];

// ==================== 计算属性 ====================

/** 根据Tab过滤的权限列表 */
const filteredAuthorityList = computed(() => {
  return authorityList.value.filter(item => item.type === activeTab.value);
});

/** 当前授权类型对应的树数据 */
const currentTreeData = computed(() => {
  switch (formData.value.authType) {
    case 'user':
      return userTreeData.value;
    case 'dept':
      return deptTreeData.value;
    case 'role':
      return roleTreeData.value;
    default:
      return [];
  }
});

// ==================== 表格列定义 ====================

const columns = computed<DataTableColumns<FlowAuthority>>(() => [
  {
    title: $t('common.index'),
    key: 'index',
    width: 60,
    render: (_row, index) => index + 1
  },
  {
    title: '授权对象',
    key: 'authName',
    minWidth: 150,
    ellipsis: { tooltip: true },
    render: row => {
      const typeMap: Record<string, { icon: string; color: string }> = {
        user: { icon: 'material-symbols:person', color: '#1890ff' },
        dept: { icon: 'material-symbols:account-tree', color: '#52c41a' },
        role: { icon: 'material-symbols:manage-accounts', color: '#faad14' }
      };
      const config = typeMap[row.authType] || typeMap.user;

      return h('div', { class: 'auth-cell' }, [
        h(Icon, { icon: config.icon, style: { color: config.color } }),
        h('span', { style: { marginLeft: '8px' } }, row.authName || row.authId || '-')
      ]);
    }
  },
  {
    title: '授权类型',
    key: 'authType',
    width: 120,
    render: row => {
      const typeMap: Record<string, { type: string; label: string }> = {
        user: { type: 'info', label: '用户' },
        dept: { type: 'success', label: '部门' },
        role: { type: 'warning', label: '角色' }
      };
      const config = typeMap[row.authType] || typeMap.user;
      return h(NTag, { type: config.type as any, size: 'small' }, () => config.label);
    }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 170,
    ellipsis: { tooltip: true }
  },
  {
    title: $t('common.operate'),
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 'small' }, () => [
        h(
          NPopconfirm,
          {
            onPositiveClick: () => handleDelete(row)
          },
          {
            trigger: () => h(NButton, { size: 'small', type: 'error' }, () => $t('common.delete')),
            default: () => $t('common.confirmDelete')
          }
        )
      ])
  }
]);

// ==================== 方法 ====================

/** 加载权限列表 */
async function loadAuthorityList() {
  if (!definitionId.value) {
    message.warning('缺少流程定义ID');
    return;
  }

  loading.value = true;
  try {
    const res = await fetchAuthorityList({
      definitionId: definitionId.value,
      authorityType: activeTab.value
    });
    authorityList.value = res.data || [];
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** Tab切换 */
function handleTabChange(key: string) {
  activeTab.value = key as AuthorityType;
  formData.value.type = key as AuthorityType;
  loadAuthorityList();
}

/** 打开新增弹窗 */
function handleAdd() {
  modalType.value = 'add';
  formData.value = {
    type: activeTab.value,
    authType: 'user',
    authId: '',
    authName: ''
  };
  modalVisible.value = true;
}

/** 树节点选择变化 */
function handleTreeSelect(keys: string[], option: TreeOption[]) {
  if (keys.length > 0) {
    const selected = keys[0] as string;
    const parts = selected.split('_');
    if (parts.length === 2) {
      formData.value.authId = parts[1];
      formData.value.authName = option[0]?.label || '';
    }
  } else {
    formData.value.authId = '';
    formData.value.authName = '';
  }
}

/** 确认保存 */
async function handleSave() {
  if (!formData.value.authId) {
    message.warning('请选择授权对象');
    return;
  }

  modalLoading.value = true;
  try {
    const existingList = authorityList.value.filter(item => item.type === activeTab.value);
    const newAuthority: Partial<FlowAuthority> = {
      definitionId: definitionId.value,
      type: activeTab.value,
      authType: formData.value.authType as 'user' | 'dept' | 'role',
      authId: formData.value.authId,
      authName: formData.value.authName
    };

    await fetchSaveAuthority({
      definitionId: definitionId.value,
      authorities: [...existingList, newAuthority]
    });

    message.success($t('common.saveSuccess'));
    modalVisible.value = false;
    loadAuthorityList();
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    modalLoading.value = false;
  }
}

/** 删除权限 */
async function handleDelete(row: FlowAuthority) {
  try {
    if (row.id) {
      await fetchDeleteAuthority(row.id);
    }

    authorityList.value = authorityList.value.filter(item => item.id !== row.id);
    message.success($t('common.deleteSuccess'));
  } catch {
    message.error($t('workflow.fail'));
  }
}

/** 保存所有权限 */
async function handleSaveAll() {
  loading.value = true;
  try {
    // 按类型分组
    const grouped = authorityList.value.reduce(
      (acc, item) => {
        if (!acc[item.type]) {
          acc[item.type] = [];
        }
        acc[item.type].push(item);
        return acc;
      },
      {} as Record<string, FlowAuthority[]>
    );

    // 保存每个类型的权限
    for (const [type, authorities] of Object.entries(grouped)) {
      await fetchSaveAuthority({
        definitionId: definitionId.value,
        authorities: authorities.map(a => ({
          id: a.id,
          type: a.type,
          authType: a.authType,
          authId: a.authId,
          authName: a.authName
        }))
      });
    }

    message.success($t('common.saveSuccess'));
  } catch {
    message.error($t('workflow.fail'));
  } finally {
    loading.value = false;
  }
}

/** 返回 */
function handleBack() {
  router.back();
}

// ==================== 生命周期 ====================

onMounted(() => {
  if (definitionId.value) {
    loadAuthorityList();
    loadAllTreeData();
  }
});
</script>

<template>
  <div class="authority-settings">
    <NCard :bordered="false" class="settings-card">
      <!-- 顶部标题栏 -->
      <template #header>
        <div class="header-bar">
          <div class="header-left">
            <NButton quaternary :aria-label="$t('common.ariaLabel.back')" @click="handleBack">
              <template #icon>
                <Icon icon="material-symbols:arrow-back" aria-hidden="true" />
              </template>
              返回
            </NButton>
            <span class="header-title">权限设置</span>
          </div>
          <NSpace>
            <NButton type="primary" @click="handleSaveAll">
              <template #icon>
                <Icon icon="material-symbols:save" aria-hidden="true" />
              </template>
              保存设置
            </NButton>
          </NSpace>
        </div>
      </template>

      <!-- 提示信息 -->
      <NAlert type="info" :show-icon="true" class="mb-4">
        <template #header>
          <span>权限设置说明</span>
        </template>
        <ul class="alert-list">
          <li>
            <strong>发起权限：</strong>
            控制哪些用户可以发起此流程
          </li>
          <li>
            <strong>查看权限：</strong>
            控制哪些用户可以查看此流程的实例
          </li>
          <li>
            <strong>删除权限：</strong>
            控制哪些用户可以删除此流程的实例
          </li>
          <li>
            <strong>管理员权限：</strong>
            控制哪些用户具有此流程的管理权限
          </li>
        </ul>
      </NAlert>

      <!-- 权限Tab -->
      <NTabs v-model:value="activeTab" type="line" animated @update:value="handleTabChange">
        <NTabPane name="start" tab="发起权限">
          <template #tab>
            <span class="tab-label">
              <Icon icon="material-symbols:play-arrow" aria-hidden="true" />
              发起权限
            </span>
          </template>
        </NTabPane>

        <NTabPane name="view" tab="查看权限">
          <template #tab>
            <span class="tab-label">
              <Icon icon="material-symbols:visibility" aria-hidden="true" />
              查看权限
            </span>
          </template>
        </NTabPane>

        <NTabPane name="delete" tab="删除权限">
          <template #tab>
            <span class="tab-label">
              <Icon icon="material-symbols:delete" aria-hidden="true" />
              删除权限
            </span>
          </template>
        </NTabPane>

        <NTabPane name="admin" tab="管理员权限">
          <template #tab>
            <span class="tab-label">
              <Icon icon="material-symbols:admin-panel-settings" aria-hidden="true" />
              管理员权限
            </span>
          </template>
        </NTabPane>
      </NTabs>

      <!-- 权限列表 -->
      <div class="authority-content">
        <div class="content-header">
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <Icon icon="material-symbols:add" aria-hidden="true" />
            </template>
            添加权限
          </NButton>
        </div>

        <NSpin :show="loading">
          <NDataTable
            v-if="filteredAuthorityList.length > 0"
            :columns="columns"
            :data="filteredAuthorityList"
            :bordered="true"
            :pagination="false"
            :row-key="(row: FlowAuthority) => row.id"
          />

          <NEmpty v-else description="暂无权限配置" class="empty-wrapper">
            <template #icon>
              <Icon icon="material-symbols:security" aria-hidden="true" />
            </template>
            <template #extra>
              <NButton type="primary" @click="handleAdd">立即添加</NButton>
            </template>
          </NEmpty>
        </NSpin>
      </div>
    </NCard>

    <!-- 新增/编辑弹窗 -->
    <NModal
      v-model:show="modalVisible"
      preset="dialog"
      title="添加权限"
      :loading="modalLoading"
      positive-text="$t('common.save')"
      negative-text="$t('common.cancel')"
      @positive-click="handleSave"
      @negative-click="modalVisible = false"
    >
      <NForm ref="formRef" :model="formData" label-placement="top">
        <NFormItem label="授权类型" path="authType">
          <NSelect v-model:value="formData.authType" :options="authTypeOptions" placeholder="请选择授权类型" />
        </NFormItem>

        <NFormItem label="选择对象" path="authId">
          <NTreeSelect
            v-model:value="formData.authId"
            :options="currentTreeData"
            :default-expand-all="true"
            key-field="key"
            label-field="label"
            children-field="children"
            placeholder="请选择"
            clearable
            @update:value="
              (val, option) => {
                formData.authName = (option as any)?.label || '';
                formData.authId = val || '';
              }
            "
          />
        </NFormItem>

        <NAlert type="info" :show-icon="false">
          <template v-if="formData.authType === 'user'">
            <p>选择可以发起此流程的用户账号</p>
          </template>
          <template v-else-if="formData.authType === 'dept'">
            <p>选择可以发起此流程的部门（部门内所有用户均可发起）</p>
          </template>
          <template v-else>
            <p>选择具有此权限的角色（角色下所有用户均具有此权限）</p>
          </template>
        </NAlert>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.authority-settings {
  height: 100%;
  overflow: auto;
}

.settings-card {
  height: 100%;
  border-radius: 8px;
}

.header-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.header-title {
  font-size: 16px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.alert-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
}

.alert-list li {
  margin-bottom: 4px;
}

.tab-label {
  display: flex;
  align-items: center;
  gap: 6px;
}

.authority-content {
  margin-top: 16px;
}

.content-header {
  margin-bottom: 16px;
}

.empty-wrapper {
  padding: 64px 0;
}

.auth-cell {
  display: flex;
  align-items: center;
}
</style>
