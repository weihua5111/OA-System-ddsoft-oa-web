<script setup lang="ts">
/**
 * 合同负责人管理Tab组件
 *
 * 功能说明：
 * 1. 负责人信息 - 当前负责人、历史负责人列表
 * 2. 负责人变更 - 变更申请、审批、记录
 * 3. 权限配置 - 查看权限、编辑权限、审批权限
 * 4. 交接记录 - 工作交接内容记录
 * 5. 通知配置 - 负责人变更自动通知
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NDivider,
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
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NTimeline,
  NTimelineItem,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AddOutline,
  AlertCircleOutline,
  BusinessOutline,
  CallOutline,
  DocumentTextOutline,
  PersonAddOutline,
  PersonOutline,
  ShieldOutline,
  TimeOutline
} from '@vicons/ionicons5';

// ==================== 类型定义 ====================

/** 负责人信息 */
interface OwnerInfo {
  id: number;
  name: string;
  avatar?: string;
  department?: string;
  position?: string;
  phone?: string;
  email?: string;
  startDate?: string;
  isCurrent?: boolean;
}

/** 负责人历史记录 */
interface OwnerHistory {
  id: string;
  ownerId: number;
  ownerName: string;
  ownerAvatar?: string;
  startDate: string;
  endDate?: string;
  changeReason?: string;
  handoverNote?: string;
  changeType: 'assign' | 'transfer' | 'remove';
  changeTypeName: string;
  operatorName?: string;
}

/** 负责人权限配置 */
interface OwnerPermission {
  userId: number;
  userName: string;
  userAvatar?: string;
  department?: string;
  permissions: {
    view: boolean;
    edit: boolean;
    approve: boolean;
    delete: boolean;
  };
  createTime?: string;
}

/** 权限类型 */
type PermissionType = 'view' | 'edit' | 'approve' | 'delete';

/** 交接记录 */
interface HandoverRecord {
  id: string;
  fromOwner: string;
  fromOwnerAvatar?: string;
  toOwner: string;
  toOwnerAvatar?: string;
  handoverDate: string;
  content: string;
  status: 'pending' | 'confirmed';
  confirmDate?: string;
  attachments?: string[];
}

/** 通知配置 */
interface NotificationConfig {
  enableEmailNotification: boolean;
  enableSmsNotification: boolean;
  enableInAppNotification: boolean;
  notifyOnOwnerChange: boolean;
  notifyOnPermissionChange: boolean;
  notifyOnHandover: boolean;
  notifyUsers: string[];
}

/** 变更表单数据 */
interface OwnerChangeFormData {
  changeType: 'assign' | 'transfer';
  newOwnerId: number | null;
  changeReason: string;
  handoverContent: string;
  effectiveDate: string;
  remark: string;
}

/** 交接表单数据 */
interface HandoverFormData {
  content: string;
  attachments: string[];
  remark: string;
}

const props = withDefaults(defineProps<Props>(), {
  currentOwner: null,
  historyList: () => [],
  permissionList: () => [],
  handoverList: () => [],
  notificationConfig: () => ({
    enableEmailNotification: true,
    enableSmsNotification: false,
    enableInAppNotification: true,
    notifyOnOwnerChange: true,
    notifyOnPermissionChange: true,
    notifyOnHandover: true,
    notifyUsers: []
  }),
  editable: false,
  userOptions: () => []
});

const emit = defineEmits<{
  (e: 'change-owner', data: OwnerChangeFormData): void;
  (e: 'update-permission', data: OwnerPermission): void;
  (e: 'create-handover', data: HandoverFormData): void;
  (e: 'confirm-handover', record: HandoverRecord): void;
  (e: 'update-notification', config: NotificationConfig): void;
  (e: 'select-user'): void;
}>();

// ==================== 常量定义 ====================

/** 变更类型映射 */
const CHANGE_TYPE_MAP: Record<string, { label: string; color: string }> = {
  assign: { label: 'Assign', color: '#0088fe' },
  transfer: { label: 'Transfer', color: '#e6a23c' },
  remove: { label: 'Remove', color: '#f56c6c' }
};

/** 权限类型映射 */
const PERMISSION_TYPE_MAP: Record<PermissionType, { label: string; key: string }> = {
  view: { label: 'View', key: 'view' },
  edit: { label: 'Edit', key: 'edit' },
  approve: { label: 'Approve', key: 'approve' },
  delete: { label: 'Delete', key: 'delete' }
};

/** 交接状态映射 */
const HANDOVER_STATUS_MAP: Record<string, { label: string; type: 'warning' | 'success' }> = {
  pending: { label: 'Pending', type: 'warning' },
  confirmed: { label: 'Confirmed', type: 'success' }
};

// ==================== Props & Emits ====================

interface Props {
  /** 当前负责人信息 */
  currentOwner?: OwnerInfo | null;
  /** 负责人历史列表 */
  historyList?: OwnerHistory[];
  /** 权限配置列表 */
  permissionList?: OwnerPermission[];
  /** 交接记录列表 */
  handoverList?: HandoverRecord[];
  /** 通知配置 */
  notificationConfig?: NotificationConfig;
  /** 是否可编辑（发起变更） */
  editable?: boolean;
  /** 用户选项列表 */
  userOptions?: Array<{ label: string; value: number; avatar?: string; department?: string }>;
}

// ==================== 响应式数据 ====================

const message = useMessage();

// 计算属性 - 替换模板中的filter方法调用
const pendingHandoverCount = computed(() => handoverList.value.filter(h => h.status === 'pending').length);

/** 当前Tab */
const currentTab = ref<string>('history');

/** 变更抽屉显示状态 */
const changeDrawerVisible = ref(false);
const changeDrawerTitle = ref('Owner Change');

/** 交接抽屉显示状态 */
const handoverDrawerVisible = ref(false);
const handoverDrawerTitle = ref('Create Handover');

/** 表单引用 */
const changeFormRef = ref();
const handoverFormRef = ref();

/** 变更表单数据 */
const changeFormData = reactive<OwnerChangeFormData>({
  changeType: 'assign',
  newOwnerId: null,
  changeReason: '',
  handoverContent: '',
  effectiveDate: '',
  remark: ''
});

/** 交接表单数据 */
const handoverFormData = reactive<HandoverFormData>({
  content: '',
  attachments: [],
  remark: ''
});

/** 表单验证规则 */
const changeFormRules: Record<string, FormItemRule[]> = {
  newOwnerId: [{ required: true, message: 'Please select new owner', trigger: 'change' }],
  changeReason: [{ required: true, message: 'Please enter change reason', trigger: 'blur' }],
  effectiveDate: [{ required: true, message: 'Please select effective date', trigger: 'change' }]
};

const handoverFormRules: Record<string, FormItemRule[]> = {
  content: [{ required: true, message: 'Please enter handover content', trigger: 'blur' }]
};

/** 用户选择弹窗 */
const userSelectModalVisible = ref(false);
const selectedUserIds = ref<number[]>([]);

/** 通知配置本地状态 */
const localNotificationConfig = ref<NotificationConfig>({ ...props.notificationConfig });

// ==================== 计算属性 ====================

/** 历史记录时间线数据 */
const timelineData = computed(() => {
  return props.historyList.map(item => ({
    ...item,
    type: item.changeType,
    color: CHANGE_TYPE_MAP[item.changeType]?.color || '#909399'
  }));
});

/** 权限表格列定义 */
const permissionColumns = computed<DataTableColumns<OwnerPermission>>(() => [
  {
    title: 'User',
    key: 'userName',
    width: 180,
    render(row) {
      return h('div', { class: 'user-cell' }, [
        h(
          NAvatar,
          {
            size: 'small',
            src: row.userAvatar,
            round: true
          },
          { default: () => row.userName.charAt(0) }
        ),
        h('span', { class: 'user-name' }, row.userName)
      ]);
    }
  },
  {
    title: 'Department',
    key: 'department',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: 'View',
    key: 'view',
    width: 80,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.permissions.view,
        disabled: !props.editable,
        onUpdateValue: () => handlePermissionChange(row, 'view')
      });
    }
  },
  {
    title: 'Edit',
    key: 'edit',
    width: 80,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.permissions.edit,
        disabled: !props.editable,
        onUpdateValue: () => handlePermissionChange(row, 'edit')
      });
    }
  },
  {
    title: 'Approve',
    key: 'approve',
    width: 90,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.permissions.approve,
        disabled: !props.editable,
        onUpdateValue: () => handlePermissionChange(row, 'approve')
      });
    }
  },
  {
    title: 'Delete',
    key: 'delete',
    width: 80,
    align: 'center',
    render(row) {
      return h(NSwitch, {
        value: row.permissions.delete,
        disabled: !props.editable,
        onUpdateValue: () => handlePermissionChange(row, 'delete')
      });
    }
  },
  {
    title: 'Create Time',
    key: 'createTime',
    width: 140,
    render(row) {
      return row.createTime ? row.createTime.substring(0, 16) : '-';
    }
  }
]);

/** 交接记录表格列定义 */
const handoverColumns = computed<DataTableColumns<HandoverRecord>>(() => [
  {
    title: 'From Owner',
    key: 'fromOwner',
    width: 120,
    render(row) {
      return h('div', { class: 'owner-cell' }, [
        h(
          NAvatar,
          { size: 'small', src: row.fromOwnerAvatar, round: true },
          { default: () => row.fromOwner.charAt(0) }
        ),
        h('span', null, row.fromOwner)
      ]);
    }
  },
  {
    title: 'To Owner',
    key: 'toOwner',
    width: 120,
    render(row) {
      return h('div', { class: 'owner-cell' }, [
        h(NAvatar, { size: 'small', src: row.toOwnerAvatar, round: true }, { default: () => row.toOwner.charAt(0) }),
        h('span', null, row.toOwner)
      ]);
    }
  },
  {
    title: 'Content',
    key: 'content',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'span',
        { class: 'handover-content' },
        row.content.length > 50 ? `${row.content.substring(0, 50)}...` : row.content
      );
    }
  },
  {
    title: 'Date',
    key: 'handoverDate',
    width: 140,
    render(row) {
      return row.handoverDate.substring(0, 16);
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = HANDOVER_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [];
      if (row.status === 'pending') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              text: true,
              onClick: () => handleConfirmHandover(row)
            },
            { default: () => 'Confirm' }
          )
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** 变更类型选项 */
const changeTypeOptions = computed<SelectOption[]>(() => [
  { label: 'New Assign', value: 'assign' },
  { label: 'Transfer', value: 'transfer' }
]);

// ==================== 方法 ====================

/** 打开变更抽屉 */
function openChangeDrawer() {
  resetChangeForm();
  changeDrawerTitle.value = 'Owner Change';
  changeDrawerVisible.value = true;
}

/** 重置变更表单 */
function resetChangeForm() {
  changeFormData.changeType = 'assign';
  changeFormData.newOwnerId = null;
  changeFormData.changeReason = '';
  changeFormData.handoverContent = '';
  changeFormData.effectiveDate = '';
  changeFormData.remark = '';
}

/** 打开交接抽屉 */
function openHandoverDrawer() {
  resetHandoverForm();
  handoverDrawerTitle.value = 'Create Handover';
  handoverDrawerVisible.value = true;
}

/** 重置交接表单 */
function resetHandoverForm() {
  handoverFormData.content = '';
  handoverFormData.attachments = [];
  handoverFormData.remark = '';
}

/** 处理权限变更 */
function handlePermissionChange(permission: OwnerPermission, type: PermissionType) {
  const updatedPermission = {
    ...permission,
    permissions: {
      ...permission.permissions,
      [type]: !permission.permissions[type]
    }
  };
  emit('update-permission', updatedPermission);
}

/** 提交变更申请 */
function handleSubmitChange() {
  changeFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('Please fill in all required fields');
      return;
    }

    emit('change-owner', { ...changeFormData });
    changeDrawerVisible.value = false;
    message.success('Owner change submitted successfully');
    resetChangeForm();
  });
}

/** 提交交接记录 */
function handleSubmitHandover() {
  handoverFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('Please fill in all required fields');
      return;
    }

    emit('create-handover', { ...handoverFormData });
    handoverDrawerVisible.value = false;
    message.success('Handover created successfully');
    resetHandoverForm();
  });
}

/** 确认交接 */
function handleConfirmHandover(record: HandoverRecord) {
  emit('confirm-handover', record);
}

/** 关闭变更抽屉 */
function handleCloseChangeDrawer() {
  changeDrawerVisible.value = false;
  resetChangeForm();
}

/** 关闭交接抽屉 */
function handleCloseHandoverDrawer() {
  handoverDrawerVisible.value = false;
  resetHandoverForm();
}

/** 打开用户选择弹窗 */
function openUserSelectModal() {
  selectedUserIds.value = [...localNotificationConfig.value.notifyUsers.map(id => Number(id))];
  userSelectModalVisible.value = true;
}

/** 确认用户选择 */
function confirmUserSelection() {
  localNotificationConfig.value.notifyUsers = selectedUserIds.value.map(id => String(id));
  userSelectModalVisible.value = false;
  emit('update-notification', { ...localNotificationConfig.value });
}

/** 处理通知配置变更 */
function handleNotificationChange() {
  emit('update-notification', { ...localNotificationConfig.value });
}

/** 选择用户触发 */
function handleSelectUser() {
  emit('select-user');
}
</script>

<template>
  <div class="contract-owner-tab">
    <!-- Current Owner Card -->
    <NCard v-if="currentOwner" :bordered="false" class="owner-card">
      <div class="owner-info">
        <NAvatar :src="currentOwner.avatar" :size="80" round class="owner-avatar">
          {{ currentOwner.name?.charAt(0) || 'U' }}
        </NAvatar>
        <div class="owner-details">
          <div class="owner-name">{{ currentOwner.name }}</div>
          <div class="owner-meta">
            <span v-if="currentOwner.position" class="meta-item">
              <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
              {{ currentOwner.position }}
            </span>
            <span v-if="currentOwner.department" class="meta-item">
              <NIcon :component="BusinessOutline" :size="14" aria-hidden="true" />
              {{ currentOwner.department }}
            </span>
            <span v-if="currentOwner.phone" class="meta-item">
              <NIcon :component="CallOutline" :size="14" aria-hidden="true" />
              {{ currentOwner.phone }}
            </span>
          </div>
          <div v-if="currentOwner.startDate" class="owner-dates">
            <NIcon :component="TimeOutline" :size="14" aria-hidden="true" />
            Start Date: {{ currentOwner.startDate }}
          </div>
        </div>
        <div v-if="editable" class="owner-actions">
          <NButton type="primary" @click="openChangeDrawer">
            <template #icon>
              <NIcon :component="PersonAddOutline" aria-hidden="true" />
            </template>
            Change Owner
          </NButton>
        </div>
      </div>
    </NCard>

    <!-- Tabs Container -->
    <NCard :bordered="false" class="tabs-card">
      <NTabs v-model:value="currentTab" type="line" animated>
        <!-- History Tab -->
        <NTabPane name="history" tab="History">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="TimeOutline" :size="16" aria-hidden="true" />
              <span>History</span>
              <NTag v-if="historyList.length > 0" size="small" round type="info">
                {{ historyList.length }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <NEmpty v-if="historyList.length === 0" description="No owner change history">
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="openChangeDrawer">
                  First Assignment
                </NButton>
              </template>
            </NEmpty>

            <NTimeline v-else>
              <NTimelineItem
                v-for="item in timelineData"
                :key="item.id"
                :type="item.changeType === 'assign' ? 'success' : item.changeType === 'transfer' ? 'warning' : 'error'"
                :color="item.color"
                :title="item.ownerName"
                :content="item.changeReason"
              >
                <template #header>
                  <NSpace align="center" :size="8">
                    <NAvatar :src="item.ownerAvatar" :size="24" round>
                      {{ item.ownerName?.charAt(0) || 'U' }}
                    </NAvatar>
                    <span class="timeline-owner-name">{{ item.ownerName }}</span>
                    <NTag size="small" :bordered="false" :color="{ color: item.color + '20', textColor: item.color }">
                      {{ item.changeTypeName }}
                    </NTag>
                  </NSpace>
                </template>
                <div class="timeline-content">
                  <p v-if="item.changeReason" class="timeline-reason">
                    <strong>Reason:</strong>
                    {{ item.changeReason }}
                  </p>
                  <p v-if="item.handoverNote" class="timeline-handover">
                    <strong>Handover:</strong>
                    {{ item.handoverNote }}
                  </p>
                  <p class="timeline-dates">
                    {{ item.startDate }}
                    <template v-if="item.endDate">- {{ item.endDate }}</template>
                  </p>
                  <p v-if="item.operatorName" class="timeline-operator">Operator: {{ item.operatorName }}</p>
                </div>
              </NTimelineItem>
            </NTimeline>
          </div>
        </NTabPane>

        <!-- Permissions Tab -->
        <NTabPane name="permissions" tab="Permissions">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="ShieldOutline" :size="16" aria-hidden="true" />
              <span>Permissions</span>
              <NTag v-if="permissionList.length > 0" size="small" round type="info">
                {{ permissionList.length }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">
                  {{ permissionList.length }} users with permissions
                </NAlert>
              </div>
              <div v-if="editable" class="action-bar__right">
                <NButton type="primary" @click="handleSelectUser">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  Add User
                </NButton>
              </div>
            </div>

            <NDataTable
              :columns="permissionColumns"
              :data="permissionList"
              :pagination="false"
              :row-key="(row: OwnerPermission) => row.userId"
              size="small"
              striped
              :scroll-x="800"
            />

            <NEmpty v-if="permissionList.length === 0" description="No users with permissions" class="empty-state">
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="handleSelectUser">Add First User</NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Handover Tab -->
        <NTabPane name="handover" tab="Handover">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="DocumentTextOutline" :size="16" aria-hidden="true" />
              <span>Handover</span>
              <NTag v-if="handoverList.length > 0" size="small" round type="warning">
                {{ pendingHandoverCount || '' }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">
                  {{ handoverList.length }} handover records
                </NAlert>
              </div>
              <div v-if="editable" class="action-bar__right">
                <NButton type="primary" @click="openHandoverDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  New Handover
                </NButton>
              </div>
            </div>

            <NDataTable
              :columns="handoverColumns"
              :data="handoverList"
              :pagination="false"
              :row-key="(row: HandoverRecord) => row.id"
              size="small"
              striped
              :scroll-x="900"
            />

            <NEmpty v-if="handoverList.length === 0" description="No handover records" class="empty-state">
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="openHandoverDrawer">
                  Create First Handover
                </NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Notifications Tab -->
        <NTabPane name="notifications" tab="Notifications">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="AlertCircleOutline" :size="16" aria-hidden="true" />
              <span>Notifications</span>
            </NSpace>
          </template>

          <div class="tab-content">
            <NCard title="Notification Channels" :bordered="false" size="small">
              <NForm label-placement="left" label-width="160">
                <NFormItem label="Email Notification">
                  <NSwitch
                    v-model:value="localNotificationConfig.enableEmailNotification"
                    @update:value="handleNotificationChange"
                  />
                </NFormItem>
                <NFormItem label="SMS Notification">
                  <NSwitch
                    v-model:value="localNotificationConfig.enableSmsNotification"
                    @update:value="handleNotificationChange"
                  />
                </NFormItem>
                <NFormItem label="In-App Notification">
                  <NSwitch
                    v-model:value="localNotificationConfig.enableInAppNotification"
                    @update:value="handleNotificationChange"
                  />
                </NFormItem>
              </NForm>
            </NCard>

            <NDivider />

            <NCard title="Notification Events" :bordered="false" size="small">
              <NForm label-placement="left" label-width="180">
                <NFormItem label="Owner Change">
                  <NSwitch
                    v-model:value="localNotificationConfig.notifyOnOwnerChange"
                    @update:value="handleNotificationChange"
                  />
                </NFormItem>
                <NFormItem label="Permission Change">
                  <NSwitch
                    v-model:value="localNotificationConfig.notifyOnPermissionChange"
                    @update:value="handleNotificationChange"
                  />
                </NFormItem>
                <NFormItem label="Handover">
                  <NSwitch
                    v-model:value="localNotificationConfig.notifyOnHandover"
                    @update:value="handleNotificationChange"
                  />
                </NFormItem>
              </NForm>
            </NCard>

            <NDivider />

            <NCard title="Notify Users" :bordered="false" size="small">
              <div class="notify-users">
                <NSpace align="center" :size="8" style="margin-bottom: 12px">
                  <NTag
                    v-for="userId in localNotificationConfig.notifyUsers"
                    :key="userId"
                    size="medium"
                    round
                    closable
                  >
                    {{ userId }}
                  </NTag>
                  <NButton v-if="localNotificationConfig.notifyUsers.length === 0" size="small" tertiary type="info">
                    No users selected
                  </NButton>
                </NSpace>
                <NButton v-if="editable" size="small" @click="openUserSelectModal">Select Users</NButton>
              </div>
            </NCard>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Owner Change Drawer -->
    <NDrawer v-model:show="changeDrawerVisible" :width="560" @close="handleCloseChangeDrawer">
      <NDrawerContent :title="changeDrawerTitle" closable>
        <NForm
          ref="changeFormRef"
          :model="changeFormData"
          :rules="changeFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="Change Type" path="changeType">
            <NSelect
              v-model:value="changeFormData.changeType"
              :options="changeTypeOptions"
              placeholder="Please select change type"
            />
          </NFormItem>

          <NFormItem label="New Owner" path="newOwnerId">
            <NSelect
              v-model:value="changeFormData.newOwnerId"
              :options="userOptions"
              placeholder="Please select new owner"
              value-field="value"
              label-field="label"
              :render-label="
                (option: SelectOption) =>
                  h('div', { class: 'user-option' }, [
                    h(
                      NAvatar,
                      { src: (option as { avatar?: string }).avatar, size: 'small', round: true },
                      { default: () => (option.label as string).charAt(0) }
                    ),
                    h('span', null, option.label as string)
                  ])
              "
            />
          </NFormItem>

          <NFormItem label="Change Reason" path="changeReason">
            <NInput
              v-model:value="changeFormData.changeReason"
              type="textarea"
              placeholder="Please explain the reason for this owner change"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="Handover Content" path="handoverContent">
            <NInput
              v-model:value="changeFormData.handoverContent"
              type="textarea"
              placeholder="Please describe the handover content"
              :rows="4"
              maxlength="2000"
              show-count
            />
          </NFormItem>

          <NFormItem label="Effective Date" path="effectiveDate">
            <NInput v-model:value="changeFormData.effectiveDate" type="text" placeholder="YYYY-MM-DD" />
          </NFormItem>

          <NFormItem label="Remarks">
            <NInput
              v-model:value="changeFormData.remark"
              type="textarea"
              placeholder="Additional remarks"
              :rows="2"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseChangeDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleSubmitChange">Submit</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Handover Drawer -->
    <NDrawer v-model:show="handoverDrawerVisible" :width="560" @close="handleCloseHandoverDrawer">
      <NDrawerContent :title="handoverDrawerTitle" closable>
        <NForm
          ref="handoverFormRef"
          :model="handoverFormData"
          :rules="handoverFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="Handover Content" path="content">
            <NInput
              v-model:value="handoverFormData.content"
              type="textarea"
              placeholder="Please describe the work handover content in detail"
              :rows="6"
              maxlength="2000"
              show-count
            />
          </NFormItem>

          <NFormItem label="Remarks">
            <NInput
              v-model:value="handoverFormData.remark"
              type="textarea"
              placeholder="Additional remarks"
              :rows="2"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseHandoverDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleSubmitHandover">Submit</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- User Select Modal -->
    <NModal
      v-model:show="userSelectModalVisible"
      preset="dialog"
      title="Select Users to Notify"
      positive-text="Confirm"
      negative-text="Cancel"
      style="width: 600px"
      @positive-click="confirmUserSelection"
      @negative-click="userSelectModalVisible = false"
    >
      <div class="user-select-list">
        <NCheckboxGroup v-model:value="selectedUserIds">
          <NSpace vertical>
            <NCheckbox
              v-for="user in userOptions"
              :key="user.value"
              :value="user.value"
              :label="user.label"
              style="margin-bottom: 8px"
            >
              <NSpace align="center" :size="8">
                <NAvatar :src="user.avatar" :size="24" round>
                  {{ (user.label as string).charAt(0) }}
                </NAvatar>
                <span>{{ user.label }}</span>
                <span v-if="user.department" class="user-department">{{ user.department }}</span>
              </NSpace>
            </NCheckbox>
          </NSpace>
        </NCheckboxGroup>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.contract-owner-tab {
  padding: 16px;
}

/* Owner Card */
.owner-card {
  margin-bottom: 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
  border: 1px solid #bae6fd;
}

.owner-info {
  display: flex;
  align-items: flex-start;
  gap: 20px;
}

.owner-avatar {
  flex-shrink: 0;
  border: 3px solid #fff;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.owner-details {
  flex: 1;
  min-width: 0;
}

.owner-name {
  font-size: 20px;
  font-weight: 600;
  color: #1e293b;
  margin-bottom: 8px;
}

.owner-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 8px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #64748b;
}

.owner-dates {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #64748b;
}

.owner-actions {
  flex-shrink: 0;
}

/* Tabs Card */
.tabs-card {
  border-radius: 12px;
}

.tab-content {
  padding: 16px 0;
  min-height: 300px;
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
}

/* Timeline */
.timeline-content {
  margin-top: 8px;
}

.timeline-reason,
.timeline-handover {
  font-size: 13px;
  color: #475569;
  margin: 4px 0;
}

.timeline-dates {
  font-size: 12px;
  color: #94a3b8;
  margin: 4px 0;
}

.timeline-operator {
  font-size: 12px;
  color: #94a3b8;
  margin: 4px 0;
}

.timeline-owner-name {
  font-weight: 600;
  color: #1e293b;
}

/* User Cell */
:deep(.user-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.user-name) {
  font-weight: 500;
}

/* Owner Cell */
:deep(.owner-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Handover Content */
:deep(.handover-content) {
  color: #475569;
}

/* Empty State */
.empty-state {
  padding: 48px 0;
}

/* Notify Users */
.notify-users {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* User Option */
:deep(.user-option) {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* User Department */
.user-department {
  font-size: 12px;
  color: #94a3b8;
}

/* User Select List */
.user-select-list {
  max-height: 400px;
  overflow-y: auto;
  padding: 8px 0;
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid #f0f0f0;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-tabs-tab) {
  padding: 12px 16px;
}

:deep(.n-timeline-item-content) {
  padding-bottom: 24px;
}
</style>
