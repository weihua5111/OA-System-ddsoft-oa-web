<script setup lang="ts">
/**
 * Contract Permission Tab Component
 *
 * Features:
 * 1. Permission Overview - Total users, admins, participants, viewers
 * 2. User Permissions - User permission table with CRUD operations
 * 3. Role Permissions - Role-based permission configuration
 * 4. Department Permissions - Department-level access control
 * 5. Permission Logs - Audit trail for permission changes
 * 6. Batch Authorization - Bulk permission assignment
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NStatistic,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  BusinessOutline,
  CreateOutline,
  EyeOutline,
  PersonAddOutline,
  PersonOutline,
  RefreshOutline,
  ShieldOutline,
  TimeOutline,
  TrashOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';

// ==================== Type Definitions ====================

/** Permission action types */
type PermissionAction = 'view' | 'edit' | 'approve' | 'delete' | 'export' | 'share';

/** Role type */
type RoleType = 'admin' | 'owner' | 'participant' | 'viewer' | 'cc';

/** Target type for permission logs */
type TargetType = 'user' | 'role' | 'dept';

/** Log action type */
type LogAction = 'grant' | 'revoke' | 'modify';

/** Role permission configuration */
interface RolePermission {
  roleId: string;
  roleName: string;
  roleType: RoleType;
  permissions: PermissionAction[];
  memberCount: number;
  description: string;
}

/** User permission */
interface UserPermission {
  userId: number;
  userName: string;
  userAvatar?: string;
  deptName?: string;
  permissions: {
    view: boolean;
    edit: boolean;
    approve: boolean;
    delete: boolean;
    export: boolean;
    share: boolean;
  };
  expireDate?: number | null;
  roleId?: string;
  roleName?: string;
}

/** Department permission */
interface DeptPermission {
  deptId: number;
  deptName: string;
  permissions: {
    view: boolean;
    edit: boolean;
    export: boolean;
  };
  memberCount: number;
  children?: DeptPermission[];
}

/** Permission log entry */
interface PermissionLog {
  id: string;
  operator: string;
  operatorTime: string;
  action: LogAction;
  target: string;
  targetType: TargetType;
  details: string;
  ipAddress?: string;
}

/** Permission overview stats */
interface PermissionStats {
  totalUsers: number;
  adminCount: number;
  participantCount: number;
  viewerCount: number;
  deptCount: number;
}

/** User permission form data */
interface UserPermissionFormData {
  userId: number | null;
  userName: string;
  permissions: {
    view: boolean;
    edit: boolean;
    approve: boolean;
    delete: boolean;
    export: boolean;
    share: boolean;
  };
  expireDate: number | null;
  roleId: string | null;
}

const props = withDefaults(defineProps<Props>(), {
  userPermissions: () => [],
  rolePermissions: () => [],
  deptPermissions: () => [],
  permissionLogs: () => [],
  stats: () => ({
    totalUsers: 0,
    adminCount: 0,
    participantCount: 0,
    viewerCount: 0,
    deptCount: 0
  }),
  canManage: false
});

const emit = defineEmits<{
  (e: 'grant', data: UserPermissionFormData): void;
  (e: 'revoke', userId: number): void;
  (e: 'modify', data: UserPermissionFormData): void;
  (e: 'batchGrant', data: { userIds: number[]; roleId: string; permissions: UserPermission['permissions'] }): void;
  (e: 'roleUpdate', roleId: string, permissions: PermissionAction[]): void;
  (e: 'deptUpdate', data: DeptPermission): void;
}>();

// ==================== Constants ====================

/** Role type configuration */
const ROLE_TYPE_MAP: Record<RoleType, { label: string; color: string; description: string }> = {
  admin: { label: '管理员', color: '#f56c6c', description: '拥有全部权限' },
  owner: { label: '合同负责人', color: '#e6a23c', description: '合同负责人，拥有全部权限' },
  participant: { label: '参与人', color: '#409eff', description: '可查看和编辑' },
  viewer: { label: '只读用户', color: '#909399', description: '仅可查看' },
  cc: { label: '抄送人', color: '#67c23a', description: '接收通知' }
};

/** Permission action labels */
const PERMISSION_ACTION_LABELS: Record<PermissionAction, string> = {
  view: '查看',
  edit: '编辑',
  approve: '审批',
  delete: '删除',
  export: '导出',
  share: '共享'
};

/** Log action configuration */
const LOG_ACTION_MAP: Record<LogAction, { label: string; type: 'success' | 'warning' | 'info' }> = {
  grant: { label: '授权', type: 'success' },
  revoke: { label: '收回', type: 'warning' },
  modify: { label: '修改', type: 'info' }
};

/** Default role permissions */
const DEFAULT_ROLE_PERMISSIONS: Record<RoleType, PermissionAction[]> = {
  admin: ['view', 'edit', 'approve', 'delete', 'export', 'share'],
  owner: ['view', 'edit', 'approve', 'delete', 'export', 'share'],
  participant: ['view', 'edit', 'export'],
  viewer: ['view', 'export'],
  cc: ['view']
};

// ==================== Props & Emits ====================

interface Props {
  /** Contract ID */
  contractId: string;
  /** User permissions list */
  userPermissions?: UserPermission[];
  /** Role permissions list */
  rolePermissions?: RolePermission[];
  /** Department permissions list */
  deptPermissions?: DeptPermission[];
  /** Permission logs */
  permissionLogs?: PermissionLog[];
  /** Permission statistics */
  stats?: PermissionStats;
  /** Whether current user can manage permissions */
  canManage?: boolean;
}

// ==================== Reactive Data ====================

const message = useMessage();
const dialog = useDialog();

/** Active tab */
const activeTab = ref<string>('user');

/** User permission drawer */
const userDrawerVisible = ref(false);
const userDrawerTitle = ref('新增用户权限');
const isEditMode = ref(false);
const editingUserId = ref<number | null>(null);

/** User permission form */
const formRef = ref();
const formData = reactive<UserPermissionFormData>({
  userId: null,
  userName: '',
  permissions: {
    view: true,
    edit: false,
    approve: false,
    delete: false,
    export: false,
    share: false
  },
  expireDate: null,
  roleId: null
});

/** Form validation rules */
const formRules: Record<string, FormItemRule[]> = {
  userName: [{ required: true, message: '请选择用户', trigger: 'blur' }],
  'permissions.view': [
    {
      validator: (_rule, value: boolean) => {
        if (!value) {
          return new Error('必须包含查看权限');
        }
        return true;
      },
      trigger: ['change', 'blur']
    }
  ]
};

/** Batch authorization modal */
const batchModalVisible = ref(false);
const batchRoleId = ref<string | null>(null);
const batchUserIds = ref<number[]>([]);
const batchPermissions = ref<PermissionAction[]>([]);

/** Role options for select */
const roleOptions = computed<SelectOption[]>(() => {
  return Object.entries(DEFAULT_ROLE_PERMISSIONS).map(([role, perms]) => ({
    value: role,
    label: ROLE_TYPE_MAP[role as RoleType].label,
    description: ROLE_TYPE_MAP[role as RoleType].description
  }));
});

/** Permission action options for checkboxes */
const permissionActionOptions = computed(() => {
  return Object.entries(PERMISSION_ACTION_LABELS).map(([value, label]) => ({
    value: value as PermissionAction,
    label
  }));
});

// ==================== Computed ====================

/** Filtered logs */
const filteredLogs = computed(() => {
  return props.permissionLogs.sort((a, b) => {
    return new Date(b.operatorTime).getTime() - new Date(a.operatorTime).getTime();
  });
});

/** User permission columns */
const userPermissionColumns = computed<DataTableColumns<UserPermission>>(() => [
  {
    title: '用户',
    key: 'userName',
    width: 180,
    render(row) {
      return h('div', { class: 'user-cell' }, [
        h('div', { class: 'user-avatar' }, row.userName?.charAt(0) || '?'),
        h('div', { class: 'user-info' }, [
          h('div', { class: 'user-name' }, row.userName),
          h('div', { class: 'user-dept' }, row.deptName || '-')
        ])
      ]);
    }
  },
  {
    title: '角色',
    key: 'roleName',
    width: 120,
    render(row) {
      const roleType = row.roleId as RoleType;
      const roleInfo = ROLE_TYPE_MAP[roleType] || ROLE_TYPE_MAP.viewer;
      return h(
        NTag,
        {
          size: 'small',
          color: { color: `${roleInfo.color}20`, textColor: roleInfo.color },
          bordered: false
        },
        { default: () => roleInfo.label }
      );
    }
  },
  {
    title: '权限',
    key: 'permissions',
    width: 300,
    render(row) {
      const permTags: unknown[] = [];
      const perms = row.permissions;
      if (perms.view) permTags.push(h(NTag, { size: 'small', type: 'info', round: true }, { default: () => '查看' }));
      if (perms.edit)
        permTags.push(h(NTag, { size: 'small', type: 'warning', round: true }, { default: () => '编辑' }));
      if (perms.approve)
        permTags.push(h(NTag, { size: 'small', type: 'success', round: true }, { default: () => '审批' }));
      if (perms.delete)
        permTags.push(h(NTag, { size: 'small', type: 'error', round: true }, { default: () => '删除' }));
      if (perms.export)
        permTags.push(h(NTag, { size: 'small', type: 'default', round: true }, { default: () => '导出' }));
      if (perms.share) permTags.push(h(NTag, { size: 'small', type: 'info', round: true }, { default: () => '共享' }));
      return h(NSpace, { size: 'small' }, { default: () => permTags });
    }
  },
  {
    title: '失效日期',
    key: 'expireDate',
    width: 120,
    render(row) {
      if (!row.expireDate) return h('span', { class: 'text-muted' }, '永不过期');
      const date = new Date(row.expireDate);
      const now = new Date();
      const isExpired = date < now;
      return h(
        'span',
        {
          class: isExpired ? 'text-danger' : 'text-muted'
        },
        date.toLocaleDateString(getLocale())
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [];
      if (props.canManage) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              text: true,
              onClick: () => handleEditUser(row)
            },
            {
              default: () => '编辑',
              icon: () => h(NIcon, { component: CreateOutline, size: 14 })
            }
          ),
          h(
            NPopconfirm,
            {
              onPositiveClick: () => handleRevokeUser(row.userId)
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
                  {
                    default: () => '移除',
                    icon: () => h(NIcon, { component: TrashOutline, size: 14 })
                  }
                ),
              default: () => '确定要移除该权限吗？'
            }
          )
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** Role permission columns */
const rolePermissionColumns = computed<DataTableColumns<RolePermission>>(() => [
  {
    title: '角色',
    key: 'roleName',
    width: 150,
    render(row) {
      const roleInfo = ROLE_TYPE_MAP[row.roleType];
      return h('div', { class: 'role-cell' }, [
        h(
          NTag,
          {
            size: 'small',
            color: { color: `${roleInfo.color}20`, textColor: roleInfo.color },
            bordered: false
          },
          { default: () => roleInfo.label }
        ),
        h('span', { class: 'role-desc' }, roleInfo.description)
      ]);
    }
  },
  {
    title: '权限',
    key: 'permissions',
    render(row) {
      const permTags: unknown[] = row.permissions.map(perm => {
        const isActive = true;
        return h(
          NTag,
          {
            size: 'small',
            type: isActive ? 'success' : 'default',
            round: true,
            style: { marginRight: '4px' }
          },
          { default: () => PERMISSION_ACTION_LABELS[perm] }
        );
      });
      return h(NSpace, { size: 'small' }, { default: () => permTags });
    }
  },
  {
    title: '成员数',
    key: 'memberCount',
    width: 100,
    align: 'center',
    render(row) {
      return h('span', { class: 'member-count' }, [
        h(NIcon, { component: PersonOutline, size: 14 }),
        h('span', {}, ` ${row.memberCount}`)
      ]);
    }
  },
  {
    title: '说明',
    key: 'description',
    ellipsis: { tooltip: true }
  }
]);

/** Department permission columns */
const deptPermissionColumns = computed<DataTableColumns<DeptPermission>>(() => [
  {
    title: '部门',
    key: 'deptName',
    width: 200,
    render(row) {
      return h('div', { class: 'dept-cell' }, [
        h(NIcon, { component: BusinessOutline, size: 16, style: { color: '#409eff' } }),
        h('span', { style: { marginLeft: '8px' } }, row.deptName)
      ]);
    }
  },
  {
    title: '成员数',
    key: 'memberCount',
    width: 100,
    align: 'center',
    render(row) {
      return h('span', { class: 'member-count' }, row.memberCount);
    }
  },
  {
    title: '查看',
    key: 'view',
    width: 80,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.permissions.view,
        disabled: !props.canManage,
        onUpdateValue: () => handleDeptPermissionChange(row, 'view')
      });
    }
  },
  {
    title: '编辑',
    key: 'edit',
    width: 80,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.permissions.edit,
        disabled: !props.canManage,
        onUpdateValue: () => handleDeptPermissionChange(row, 'edit')
      });
    }
  },
  {
    title: '导出',
    key: 'export',
    width: 80,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.permissions.export,
        disabled: !props.canManage,
        onUpdateValue: () => handleDeptPermissionChange(row, 'export')
      });
    }
  }
]);

/** Log columns */
const logColumns = computed<DataTableColumns<PermissionLog>>(() => [
  {
    title: '时间',
    key: 'operatorTime',
    width: 160,
    render(row) {
      return row.operatorTime?.substring(0, 19) || '-';
    }
  },
  {
    title: '操作人',
    key: 'operator',
    width: 120,
    render(row) {
      return h('div', { class: 'operator-cell' }, [
        h('div', { class: 'operator-avatar' }, row.operator?.charAt(0) || '?'),
        h('span', { class: 'operator-name' }, row.operator)
      ]);
    }
  },
  {
    title: '操作',
    key: 'action',
    width: 100,
    render(row) {
      const actionInfo = LOG_ACTION_MAP[row.action];
      return h(
        NTag,
        {
          size: 'small',
          type: actionInfo.type,
          round: true
        },
        { default: () => actionInfo.label }
      );
    }
  },
  {
    title: '操作对象',
    key: 'target',
    width: 150,
    render(row) {
      const targetTypeColors: Record<TargetType, string> = {
        user: '#409eff',
        role: '#e6a23c',
        dept: '#67c23a'
      };
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          color: { color: `${targetTypeColors[row.targetType]}20`, textColor: targetTypeColors[row.targetType] }
        },
        { default: () => row.target }
      );
    }
  },
  {
    title: '详情',
    key: 'details',
    ellipsis: { tooltip: true }
  },
  {
    title: 'IP',
    key: 'ipAddress',
    width: 120,
    render(row) {
      return row.ipAddress || '-';
    }
  }
]);

// ==================== Methods ====================

/** Open add user permission drawer */
function openAddDrawer() {
  isEditMode.value = false;
  editingUserId.value = null;
  userDrawerTitle.value = '新增用户权限';
  resetForm();
  userDrawerVisible.value = true;
}

/** Edit user permission */
function handleEditUser(user: UserPermission) {
  isEditMode.value = true;
  editingUserId.value = user.userId;
  userDrawerTitle.value = '编辑用户权限';

  formData.userId = user.userId;
  formData.userName = user.userName;
  formData.permissions = { ...user.permissions };
  formData.expireDate = user.expireDate || null;
  formData.roleId = user.roleId || null;

  userDrawerVisible.value = true;
}

/** Reset form */
function resetForm() {
  formData.userId = null;
  formData.userName = '';
  formData.permissions = {
    view: true,
    edit: false,
    approve: false,
    delete: false,
    export: false,
    share: false
  };
  formData.expireDate = null;
  formData.roleId = null;
}

/** Handle role change */
function handleRoleChange(roleId: string | null) {
  formData.roleId = roleId;
  if (roleId && DEFAULT_ROLE_PERMISSIONS[roleId as RoleType]) {
    const defaultPerms = DEFAULT_ROLE_PERMISSIONS[roleId as RoleType];
    Object.keys(formData.permissions).forEach(key => {
      const k = key as PermissionAction;
      formData.permissions[k] = defaultPerms.includes(k);
    });
  }
}

/** Submit user permission form */
function handleSubmit() {
  formRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('请填写所有必填项');
      return;
    }

    if (isEditMode.value && editingUserId.value) {
      emit('modify', { ...formData });
      message.success('权限更新成功');
    } else {
      emit('grant', { ...formData });
      message.success('权限授予成功');
    }

    userDrawerVisible.value = false;
    resetForm();
  });
}

/** Close drawer */
function handleCloseDrawer() {
  userDrawerVisible.value = false;
  resetForm();
}

/** Revoke user permission */
function handleRevokeUser(userId: number) {
  emit('revoke', userId);
  message.success('权限移除成功');
}

/** Handle department permission change */
function handleDeptPermissionChange(dept: DeptPermission, permission: 'view' | 'edit' | 'export') {
  const updatedDept: DeptPermission = {
    ...dept,
    permissions: {
      ...dept.permissions,
      [permission]: !dept.permissions[permission]
    }
  };
  emit('deptUpdate', updatedDept);
}

/** Open batch authorization modal */
function openBatchModal() {
  batchUserIds.value = [];
  batchRoleId.value = null;
  batchPermissions.value = ['view'];
  batchModalVisible.value = true;
}

/** Confirm batch authorization */
function handleBatchConfirm() {
  if (batchUserIds.value.length === 0) {
    message.warning('请至少选择一位用户');
    return;
  }

  const permissionObj: UserPermission['permissions'] = {
    view: batchPermissions.value.includes('view'),
    edit: batchPermissions.value.includes('edit'),
    approve: batchPermissions.value.includes('approve'),
    delete: batchPermissions.value.includes('delete'),
    export: batchPermissions.value.includes('export'),
    share: batchPermissions.value.includes('share')
  };

  emit('batchGrant', {
    userIds: batchUserIds.value,
    roleId: batchRoleId.value || 'viewer',
    permissions: permissionObj
  });

  batchModalVisible.value = false;
  message.success(`已为 ${batchUserIds.value.length} 位用户完成批量授权`);
}

/** User search handler (simulated) */
function handleUserSearch(query: string) {
  formData.userName = query;
}
</script>

<template>
  <div class="contract-permission-tab">
    <!-- Permission Overview Stats -->
    <NGrid :cols="5" :x-gap="16" :y-gap="16" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--total">
          <NStatistic label="成员总数" :value="stats.totalUsers">
            <template #prefix>
              <NIcon :component="PersonOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--admin">
          <NStatistic label="管理员" :value="stats.adminCount">
            <template #prefix>
              <NIcon :component="ShieldOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--participant">
          <NStatistic label="参与人" :value="stats.participantCount">
            <template #prefix>
              <NIcon :component="PersonAddOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--viewer">
          <NStatistic label="只读成员" :value="stats.viewerCount">
            <template #prefix>
              <NIcon :component="EyeOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--dept">
          <NStatistic label="部门数" :value="stats.deptCount">
            <template #prefix>
              <NIcon :component="BusinessOutline" :size="20" aria-hidden="true" />
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Permission Tabs -->
    <NCard :bordered="false" class="tabs-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- User Permissions Tab -->
        <NTabPane name="user" tab="用户权限">
          <template #tab>
            <div class="tab-header">
              <NIcon :component="PersonOutline" aria-hidden="true" />
              <span>用户权限</span>
            </div>
          </template>

          <!-- Action Bar -->
          <div class="action-bar">
            <div class="action-bar__left">
              <NAlert type="info" :show-icon="false" :bordered="false">
                共 {{ userPermissions.length }} 条用户权限
              </NAlert>
            </div>
            <div class="action-bar__right">
              <NButton v-if="canManage" type="default" @click="openBatchModal">
                <template #icon>
                  <NIcon :component="RefreshOutline" aria-hidden="true" />
                </template>
                批量授权
              </NButton>
              <NButton v-if="canManage" type="primary" @click="openAddDrawer">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                新增权限
              </NButton>
            </div>
          </div>

          <!-- User Permission Table -->
          <NDataTable
            :columns="userPermissionColumns"
            :data="userPermissions"
            :pagination="false"
            :row-key="(row: UserPermission) => row.userId"
            size="small"
            striped
            :scroll-x="900"
          />

          <NEmpty v-if="userPermissions.length === 0" description="暂未配置用户权限" class="empty-state">
            <template #icon>
              <NIcon :component="PersonOutline" :size="48" aria-hidden="true" />
            </template>
            <template #extra>
              <NButton v-if="canManage" type="primary" size="small" @click="openAddDrawer">新增第一条权限</NButton>
            </template>
          </NEmpty>
        </NTabPane>

        <!-- Role Permissions Tab -->
        <NTabPane name="role" tab="角色权限">
          <template #tab>
            <div class="tab-header">
              <NIcon :component="ShieldOutline" aria-hidden="true" />
              <span>角色权限</span>
            </div>
          </template>

          <NAlert type="info" :bordered="false" style="margin-bottom: 16px">
            角色权限用于设定各角色类型的默认权限，点击角色即可自定义其权限。
          </NAlert>

          <NDataTable
            :columns="rolePermissionColumns"
            :data="rolePermissions"
            :pagination="false"
            :row-key="(row: RolePermission) => row.roleId"
            size="small"
            striped
            :scroll-x="800"
          />
        </NTabPane>

        <!-- Department Permissions Tab -->
        <NTabPane name="dept" tab="部门权限">
          <template #tab>
            <div class="tab-header">
              <NIcon :component="BusinessOutline" aria-hidden="true" />
              <span>部门权限</span>
            </div>
          </template>

          <div class="action-bar">
            <div class="action-bar__left">
              <NAlert type="info" :show-icon="false" :bordered="false">
                {{ deptPermissions.length }} 个部门已授权
              </NAlert>
            </div>
            <div class="action-bar__right">
              <NButton v-if="canManage" type="primary">
                <template #icon>
                  <NIcon :component="AddOutline" aria-hidden="true" />
                </template>
                添加部门
              </NButton>
            </div>
          </div>

          <NDataTable
            :columns="deptPermissionColumns"
            :data="deptPermissions"
            :pagination="false"
            :row-key="(row: DeptPermission) => row.deptId"
            size="small"
            striped
            :scroll-x="700"
          />

          <NEmpty v-if="deptPermissions.length === 0" description="暂未配置部门权限" class="empty-state">
            <template #icon>
              <NIcon :component="BusinessOutline" :size="48" aria-hidden="true" />
            </template>
          </NEmpty>
        </NTabPane>

        <!-- Permission Logs Tab -->
        <NTabPane name="log" tab="权限变更日志">
          <template #tab>
            <div class="tab-header">
              <NIcon :component="TimeOutline" aria-hidden="true" />
              <span>权限变更日志</span>
            </div>
          </template>

          <div class="action-bar">
            <div class="action-bar__left">
              <NAlert type="info" :show-icon="false" :bordered="false">
                共 {{ permissionLogs.length }} 条权限变更记录
              </NAlert>
            </div>
          </div>

          <NDataTable
            :columns="logColumns"
            :data="filteredLogs"
            :pagination="{ pageSize: 10 }"
            :row-key="(row: PermissionLog) => row.id"
            size="small"
            striped
            :scroll-x="1000"
          />

          <NEmpty v-if="permissionLogs.length === 0" description="暂无权限变更日志" class="empty-state">
            <template #icon>
              <NIcon :component="TimeOutline" :size="48" aria-hidden="true" />
            </template>
          </NEmpty>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- User Permission Drawer -->
    <NDrawer v-model:show="userDrawerVisible" :width="520" @close="handleCloseDrawer">
      <NDrawerContent :title="userDrawerTitle" closable>
        <template #header>
          <div class="drawer-header">
            <NIcon :component="PersonOutline" :size="20" aria-hidden="true" />
            <span>{{ userDrawerTitle }}</span>
          </div>
        </template>

        <NForm
          ref="formRef"
          :model="formData"
          :rules="formRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="用户" path="userName">
            <NInput v-model:value="formData.userName" placeholder="搜索并选择用户" @update:value="handleUserSearch">
              <template #prefix>
                <NIcon :component="PersonOutline" aria-hidden="true" />
              </template>
            </NInput>
          </NFormItem>

          <NFormItem label="角色类型">
            <NSelect
              v-model:value="formData.roleId"
              :options="roleOptions"
              placeholder="请选择角色类型"
              @update:value="handleRoleChange"
            />
          </NFormItem>

          <NFormItem label="权限" path="permissions">
            <NGrid :cols="2" :x-gap="12" :y-gap="12">
              <NGi>
                <div class="permission-item">
                  <span>查看</span>
                  <NSwitch v-model:value="formData.permissions.view" />
                </div>
              </NGi>
              <NGi>
                <div class="permission-item">
                  <span>编辑</span>
                  <NSwitch v-model:value="formData.permissions.edit" />
                </div>
              </NGi>
              <NGi>
                <div class="permission-item">
                  <span>审批</span>
                  <NSwitch v-model:value="formData.permissions.approve" />
                </div>
              </NGi>
              <NGi>
                <div class="permission-item">
                  <span>删除</span>
                  <NSwitch v-model:value="formData.permissions.delete" />
                </div>
              </NGi>
              <NGi>
                <div class="permission-item">
                  <span>导出</span>
                  <NSwitch v-model:value="formData.permissions.export" />
                </div>
              </NGi>
              <NGi>
                <div class="permission-item">
                  <span>分享</span>
                  <NSwitch v-model:value="formData.permissions.share" />
                </div>
              </NGi>
            </NGrid>
          </NFormItem>

          <NFormItem label="有效期至">
            <NDatePicker
              v-model:value="formData.expireDate"
              type="date"
              clearable
              placeholder="不填则永久有效"
              style="width: 100%"
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseDrawer">取消</NButton>
              <NButton type="primary" @click="handleSubmit">
                {{ isEditMode ? '更新' : '授予' }}
              </NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Batch Authorization Modal -->
    <NModal
      v-model:show="batchModalVisible"
      preset="dialog"
      title="批量授权"
      positive-text="确认"
      negative-text="取消"
      @positive-click="handleBatchConfirm"
    >
      <div class="batch-modal-content">
        <NFormItem label="选择用户">
          <NCheckboxGroup v-model:value="batchUserIds">
            <NGrid :cols="2" :x-gap="8" :y-gap="8">
              <NGi v-for="user in userPermissions" :key="user.userId">
                <NCheckbox :value="user.userId" :label="user.userName" />
              </NGi>
            </NGrid>
          </NCheckboxGroup>
        </NFormItem>

        <NFormItem label="角色类型">
          <NSelect
            v-model:value="batchRoleId"
            :options="roleOptions"
            placeholder="请选择角色类型"
            @update:value="handleRoleChange"
          />
        </NFormItem>

        <NFormItem label="权限">
          <NCheckboxGroup v-model:value="batchPermissions">
            <NSpace>
              <NCheckbox
                v-for="perm in permissionActionOptions"
                :key="perm.value"
                :value="perm.value"
                :label="perm.label"
              />
            </NSpace>
          </NCheckboxGroup>
        </NFormItem>

        <NAlert type="info" :bordered="false">{{ batchUserIds.length }} 位用户将被分配所选权限。</NAlert>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.contract-permission-tab {
  padding: 16px;
}

/* Stats Grid */
.stats-grid {
  margin-bottom: 16px;
}

.stat-card {
  text-align: center;
  transition:
    transform 0.2s ease,
    box-shadow 0.2s ease;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-card--total {
  background: linear-gradient(135deg, #e8f4fd 0%, #d0e8fc 100%);
  border-left: 3px solid rgb(var(--primary-color));
}

.stat-card--admin {
  background: linear-gradient(135deg, #fce8e8 0%, #f5c6c6 100%);
  border-left: 3px solid #f56c6c;
}

.stat-card--participant {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--viewer {
  background: linear-gradient(135deg, #f3f4f6 0%, #e5e7eb 100%);
  border-left: 3px solid #909399;
}

.stat-card--dept {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

/* Tabs Card */
.tabs-card {
  border-radius: 8px;
}

.tab-header {
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Action Bar */
.action-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 0 4px;
}

.action-bar__left {
  flex: 1;
}

.action-bar__right {
  flex-shrink: 0;
  display: flex;
  gap: 8px;
}

/* Empty State */
.empty-state {
  padding: 48px 0;
}

/* Drawer Header */
.drawer-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid var(--line-color);
}

/* Permission Item */
.permission-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #f8f9fa;
  border-radius: 6px;
}

/* User Cell */
.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, #409eff 0%, #007aff 100%);
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 14px;
}

.user-info {
  display: flex;
  flex-direction: column;
}

.user-name {
  font-weight: 500;
  color: var(--text-1);
}

.user-dept {
  font-size: 12px;
  color: var(--text-3);
}

/* Role Cell */
.role-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.role-desc {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 4px;
}

/* Department Cell */
.dept-cell {
  display: flex;
  align-items: center;
}

/* Operator Cell */
.operator-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.operator-avatar {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #909399;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
  font-size: 12px;
}

.operator-name {
  font-weight: 500;
}

/* Member Count */
.member-count {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-2);
}

/* Text Colors */
.text-muted {
  color: var(--text-3);
}

.text-danger {
  color: #f56c6c;
}

/* Batch Modal Content */
.batch-modal-content {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 24px;
  font-weight: 600;
}

:deep(.n-tabs-tab) {
  padding: 12px 16px;
}

:deep(.n-tabs-nav) {
  padding: 0 16px;
}
</style>
