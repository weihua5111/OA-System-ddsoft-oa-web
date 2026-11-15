<script setup lang="ts">
/**
 * ContractSignTab - 合同签署Tab组件
 *
 * Functionality:
 * 1. Signatory Configuration - Add signatories, set signing order
 * 2. Signing Process - Initiate signing -> Signing in progress -> Signed
 * 3. Signing Status - Real-time signing progress tracking
 * 4. Signing Records - Signatory, time, IP address records
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NProgress,
  NSelect,
  NSpace,
  NSpin,
  NStep,
  NSteps,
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
// PenOutline 在 @vicons/ionicons5 中不存在，改用图标 PencilOutline
import {
  AddOutline,
  AlertCircleOutline,
  ArrowForwardOutline,
  CellularOutline,
  CheckmarkCircleOutline,
  CloudUploadOutline,
  DocumentTextOutline,
  PencilOutline,
  PersonOutline,
  RefreshOutline,
  ShieldOutline,
  StopCircleOutline,
  TimeOutline
} from '@vicons/ionicons5';

// ==================== Types ====================

/** Signatory Info */
interface Signatory {
  id: number;
  name: string;
  avatar?: string;
  organization?: string;
  position?: string;
  email?: string;
  phone?: string;
  signingOrder: number;
  status: SignatoryStatus;
  signedTime?: string;
  ipAddress?: string;
  deviceInfo?: string;
}

/** Signatory Status */
type SignatoryStatus = 'pending' | 'current' | 'signed' | 'rejected' | 'expired';

/** Signing Status */
type SigningStatus = 'not_started' | 'in_progress' | 'completed' | 'rejected' | 'expired' | 'cancelled';

/** Signing Record */
interface SigningRecord {
  id: string;
  signatoryId: number;
  signatoryName: string;
  signatoryAvatar?: string;
  action: SigningAction;
  actionTime: string;
  ipAddress?: string;
  deviceInfo?: string;
  remark?: string;
}

/** Signing Action */
type SigningAction = 'initiate' | 'view' | 'sign' | 'reject' | 'remind' | 'resend' | 'expire' | 'cancel';

/** Signatory Form Data */
interface SignatoryFormData {
  name: string;
  email: string;
  phone?: string;
  organization?: string;
  position?: string;
  signingOrder: number;
}

/** Signing Config */
interface SigningConfig {
  enableReminders: boolean;
  reminderDays: number;
  autoRemind: boolean;
  enableIpTracking: boolean;
  enableDeviceTracking: boolean;
  allowReject: boolean;
  allowWithdraw: boolean;
  signingDeadline?: string;
  expirationDays: number;
}

/** Signatory Option for Select */
interface SignatoryOption {
  label: string;
  value: number;
  avatar?: string;
  organization?: string;
}

const props = withDefaults(defineProps<Props>(), {
  signingStatus: 'not_started',
  signatoryList: () => [],
  signingRecords: () => [],
  signingConfig: () => ({
    enableReminders: true,
    reminderDays: 3,
    autoRemind: true,
    enableIpTracking: true,
    enableDeviceTracking: true,
    allowReject: true,
    allowWithdraw: false,
    expirationDays: 7
  }),
  editable: false,
  userOptions: () => [],
  loading: false
});

const emit = defineEmits<{
  (e: 'initiate-signing'): void;
  (e: 'add-signatory', data: SignatoryFormData): void;
  (e: 'remove-signatory', signatoryId: number): void;
  (e: 'reorder-signatories', signatoryIds: number[]): void;
  (e: 'send-reminder', signatoryId: number): void;
  (e: 'resend-notification', signatoryId: number): void;
  (e: 'cancel-signing'): void;
  (e: 'withdraw-signing'): void;
  (e: 'update-config', config: SigningConfig): void;
  (e: 'select-user'): void;
}>();

// ==================== Constants ====================

/** Signatory Status Map */
const STATUS_MAP: Record<
  SignatoryStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'error' | 'warning'; icon: unknown }
> = {
  pending: { label: '待处理', type: 'default', icon: TimeOutline },
  current: { label: '当前', type: 'info', icon: PencilOutline },
  signed: { label: '已签署', type: 'success', icon: CheckmarkCircleOutline },
  rejected: { label: '已拒绝', type: 'error', icon: StopCircleOutline },
  expired: { label: '已过期', type: 'warning', icon: AlertCircleOutline }
};

/** Signing Status Map */
const SIGNING_STATUS_MAP: Record<
  SigningStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'error' | 'warning' }
> = {
  not_started: { label: '未开始', type: 'default' },
  in_progress: { label: '进行中', type: 'info' },
  completed: { label: '已完成', type: 'success' },
  rejected: { label: '已拒绝', type: 'error' },
  expired: { label: '已过期', type: 'warning' },
  cancelled: { label: '已取消', type: 'default' }
};

/** Action Map */
const ACTION_MAP: Record<
  SigningAction,
  { label: string; type: 'default' | 'info' | 'success' | 'error' | 'warning'; color: string }
> = {
  initiate: { label: '已发起', type: 'info', color: '#18a058' },
  view: { label: '已查看', type: 'default', color: '#2080f0' },
  sign: { label: '已签署', type: 'success', color: '#18a058' },
  reject: { label: '已拒绝', type: 'error', color: '#d03050' },
  remind: { label: '已提醒', type: 'warning', color: '#f0a020' },
  resend: { label: '已重发', type: 'info', color: '#2080f0' },
  expire: { label: '已过期', type: 'warning', color: '#f0a020' },
  cancel: { label: '已取消', type: 'error', color: '#d03050' }
};

// ==================== Props & Emits ====================

interface Props {
  /** Contract ID */
  // 20261105-chenweihua 类型由 number 改为 string：detail/index.vue 传的是路由参数
  // route.params.id（字符串雪花 ID，如 2118021826160349185），声明成 number 每次渲染都会抛
  // [Vue warn] Invalid prop: type check failed for prop "contractId"。
  // 另外雪花 ID 超出 JS 安全整数范围，转成 number 会丢精度，全模块统一按 string 传递。
  contractId: string;
  /** Signing Status */
  signingStatus?: SigningStatus;
  /** Signatory List */
  signatoryList?: Signatory[];
  /** Signing Records */
  signingRecords?: SigningRecord[];
  /** Signing Config */
  signingConfig?: SigningConfig;
  /** Is Editable */
  editable?: boolean;
  /** User Options */
  userOptions?: SignatoryOption[];
  /** Loading State */
  loading?: boolean;
}

// ==================== Reactive Data ====================

const message = useMessage();

/** Current Tab */
const currentTab = ref<string>('signatories');

/** Add Signatory Drawer */
const addSignatoryDrawerVisible = ref(false);
const addSignatoryDrawerTitle = ref('添加签署方');

/** Config Drawer */
const configDrawerVisible = ref(false);

/** Form Reference */
const signatoryFormRef = ref();

/** Signatory Form Data */
const signatoryFormData = reactive<SignatoryFormData>({
  name: '',
  email: '',
  phone: '',
  organization: '',
  position: '',
  signingOrder: 1
});

/** Form Validation Rules */
const signatoryFormRules: Record<string, FormItemRule[]> = {
  name: [{ required: true, message: '请输入签署人姓名', trigger: 'blur' }],
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入有效的邮箱', trigger: 'blur' }
  ],
  signingOrder: [{ required: true, type: 'number', message: '请输入签署顺序', trigger: 'blur' }]
};

/** Local Config */
const localSigningConfig = ref<SigningConfig>({ ...props.signingConfig });

/** Signing Status Steps */
const signingSteps = computed(() => {
  const steps = [
    { title: '发起', description: '启动签署流程' },
    { title: '进行中', description: '等待签署方' },
    { title: '已完成', description: '全部签署完成' }
  ];

  let currentStep = 0;
  switch (props.signingStatus) {
    case 'not_started':
      currentStep = 0;
      break;
    case 'in_progress':
      currentStep = 1;
      break;
    case 'completed':
      currentStep = 2;
      break;
    case 'rejected':
    case 'expired':
    case 'cancelled':
      currentStep = -1;
      break;
  }

  return { steps, currentStep };
});

// ==================== Computed ====================

/** Signatory Progress */
const signingProgress = computed(() => {
  const total = props.signatoryList.length;
  const signed = props.signatoryList.filter(s => s.status === 'signed').length;
  return total > 0 ? Math.round((signed / total) * 100) : 0;
});

/** Signed Count */
const signedCount = computed(() => props.signatoryList.filter(s => s.status === 'signed').length);

/** Pending Count */
const pendingCount = computed(
  () => props.signatoryList.filter(s => s.status === 'pending' || s.status === 'current').length
);

/** Signatory Table Columns */
const signatoryColumns = computed<DataTableColumns<Signatory>>(() => [
  {
    title: '顺序',
    key: 'signingOrder',
    width: 80,
    align: 'center',
    render(row) {
      return h('div', { class: 'order-badge' }, [h(NBadge, { value: row.signingOrder, type: 'info', size: 'small' })]);
    }
  },
  {
    title: '签署方',
    key: 'name',
    width: 200,
    render(row) {
      return h('div', { class: 'signatory-cell' }, () => {
        const children: ReturnType<typeof h>[] = [
          h(NAvatar, { src: row.avatar, size: 'small', round: true }, { default: () => row.name.charAt(0) }),
          h('div', { class: 'signatory-info' }, [h('span', { class: 'signatory-name' }, row.name)])
        ];
        if (row.organization) {
          children.push(h('span', { class: 'signatory-org' }, row.organization));
        }
        return children;
      });
    }
  },
  {
    title: '联系方式',
    key: 'email',
    width: 200,
    ellipsis: { tooltip: true },
    render(row) {
      return h('div', { class: 'contact-cell' }, () => {
        const children: ReturnType<typeof h>[] = [h('span', null, row.email)];
        if (row.phone) {
          children.push(h('span', { class: 'contact-phone' }, row.phone));
        }
        return children;
      });
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 120,
    align: 'center',
    render(row) {
      const statusInfo = STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          round: true,
          bordered: false
        },
        {
          default: () => [
            h(NIcon, { component: statusInfo.icon, size: 14, style: { marginRight: '4px' } }),
            statusInfo.label
          ]
        }
      );
    }
  },
  {
    title: '签署时间',
    key: 'signedTime',
    width: 160,
    render(row) {
      return row.signedTime ? row.signedTime.substring(0, 16) : '-';
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [];

      if (props.editable && row.status !== 'signed') {
        if (props.signingConfig.enableReminders && row.status === 'pending') {
          actions.push(
            h(
              NButton,
              {
                size: 'small',
                text: true,
                onClick: () => handleSendReminder(row.id)
              },
              { default: () => '催办' }
            )
          );
        }

        actions.push(
          h(
            NButton,
            {
              size: 'small',
              text: true,
              onClick: () => handleResendNotification(row.id)
            },
            { default: () => '重发' }
          )
        );

        if (props.signingStatus === 'not_started') {
          actions.push(
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleRemoveSignatory(row.id)
              },
              {
                trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '移除' }),
                default: () => '确定移除此签署人吗？'
              }
            )
          );
        }
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** Signing Record Columns */
const recordColumns = computed<DataTableColumns<SigningRecord>>(() => [
  {
    title: '签署人',
    key: 'signatoryName',
    width: 150,
    render(row) {
      return h('div', { class: 'signatory-cell' }, [
        h(
          NAvatar,
          { src: row.signatoryAvatar, size: 'small', round: true },
          { default: () => row.signatoryName.charAt(0) }
        ),
        h('span', { class: 'signatory-name' }, row.signatoryName)
      ]);
    }
  },
  {
    title: '动作',
    key: 'action',
    width: 120,
    align: 'center',
    render(row) {
      const actionInfo = ACTION_MAP[row.action];
      return h(
        NTag,
        {
          type: actionInfo.type,
          size: 'small',
          round: true,
          bordered: false,
          color: { color: `${actionInfo.color}20`, textColor: actionInfo.color }
        },
        { default: () => actionInfo.label }
      );
    }
  },
  {
    title: '时间',
    key: 'actionTime',
    width: 160,
    render(row) {
      return row.actionTime.substring(0, 16);
    }
  },
  {
    title: 'IP 地址',
    key: 'ipAddress',
    width: 140,
    ellipsis: { tooltip: true },
    render(row) {
      return row.ipAddress || '-';
    }
  },
  {
    title: '设备',
    key: 'deviceInfo',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return row.deviceInfo || '-';
    }
  },
  {
    title: '备注',
    key: 'remark',
    ellipsis: { tooltip: true },
    render(row) {
      return row.remark || '-';
    }
  }
]);

// ==================== Methods ====================

/** Open Add Signatory Drawer */
function openAddSignatoryDrawer() {
  resetSignatoryForm();
  const maxOrder = props.signatoryList.reduce((max, s) => Math.max(max, s.signingOrder), 0);
  signatoryFormData.signingOrder = maxOrder + 1;
  addSignatoryDrawerTitle.value = '添加签署人';
  addSignatoryDrawerVisible.value = true;
}

/** Reset Signatory Form */
function resetSignatoryForm() {
  signatoryFormData.name = '';
  signatoryFormData.email = '';
  signatoryFormData.phone = '';
  signatoryFormData.organization = '';
  signatoryFormData.position = '';
  const maxOrder = props.signatoryList.reduce((max, s) => Math.max(max, s.signingOrder), 0);
  signatoryFormData.signingOrder = maxOrder + 1;
}

/** Submit Add Signatory */
function handleSubmitSignatory() {
  signatoryFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('请填写所有必填项');
      return;
    }

    emit('add-signatory', { ...signatoryFormData });
    addSignatoryDrawerVisible.value = false;
    message.success('签署人添加成功');
    resetSignatoryForm();
  });
}

/** Close Add Signatory Drawer */
function handleCloseSignatoryDrawer() {
  addSignatoryDrawerVisible.value = false;
  resetSignatoryForm();
}

/** Handle Remove Signatory */
function handleRemoveSignatory(signatoryId: number) {
  emit('remove-signatory', signatoryId);
  message.success('签署人已移除');
}

/** Handle Send Reminder */
function handleSendReminder(signatoryId: number) {
  emit('send-reminder', signatoryId);
  message.success('提醒已发送');
}

/** Handle Resend Notification */
function handleResendNotification(signatoryId: number) {
  emit('resend-notification', signatoryId);
  message.success('通知已重发');
}

/** Handle Initiate Signing */
function handleInitiateSigning() {
  emit('initiate-signing');
}

/** Handle Cancel Signing */
function handleCancelSigning() {
  emit('cancel-signing');
}

/** Handle Withdraw Signing */
function handleWithdrawSigning() {
  emit('withdraw-signing');
}

/** Open Config Drawer */
function openConfigDrawer() {
  localSigningConfig.value = { ...props.signingConfig };
  configDrawerVisible.value = true;
}

/** Save Config */
function handleSaveConfig() {
  emit('update-config', { ...localSigningConfig.value });
  configDrawerVisible.value = false;
  message.success('配置已保存');
}

/** Handle Select User */
function handleSelectUser() {
  emit('select-user');
}

/** Move Signatory Up */
function moveSignatoryUp(index: number) {
  if (index === 0) return;
  const newList = [...props.signatoryList];
  [newList[index - 1], newList[index]] = [newList[index], newList[index - 1]];
  emit(
    'reorder-signatories',
    newList.map(s => s.id)
  );
}

/** Move Signatory Down */
function moveSignatoryDown(index: number) {
  if (index === props.signatoryList.length - 1) return;
  const newList = [...props.signatoryList];
  [newList[index], newList[index + 1]] = [newList[index + 1], newList[index]];
  emit(
    'reorder-signatories',
    newList.map(s => s.id)
  );
}
</script>

<template>
  <div class="contract-sign-tab">
    <!-- Signing Status Overview Card -->
    <NCard :bordered="false" class="signing-status-card">
      <div class="status-overview">
        <div class="status-left">
          <div class="status-icon" :class="`status-icon--${props.signingStatus}`">
            <NIcon :component="PencilOutline" :size="32" aria-hidden="true" />
          </div>
          <div class="status-info">
            <div class="status-title">
              <NTag :type="SIGNING_STATUS_MAP[props.signingStatus].type" size="medium" round>
                {{ SIGNING_STATUS_MAP[props.signingStatus].label }}
              </NTag>
              <span v-if="props.signingStatus === 'in_progress'" class="status-count">
                {{ signedCount }}/{{ signatoryList.length }} 已签署
              </span>
            </div>
            <div class="status-meta">
              <span class="meta-item">
                <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
                {{ signatoryList.length }} 名签署人
              </span>
              <span v-if="signingConfig?.signingDeadline" class="meta-item">
                <NIcon :component="TimeOutline" :size="14" aria-hidden="true" />
                截止时间：{{ signingConfig.signingDeadline }}
              </span>
            </div>
          </div>
        </div>
        <div class="status-right">
          <!-- Signing Progress -->
          <div v-if="props.signingStatus === 'in_progress'" class="progress-container">
            <NProgress
              type="line"
              :percentage="signingProgress"
              :height="8"
              :border-radius="4"
              :fill-border-radius="4"
              :show-indicator="false"
              status="success"
            />
            <span class="progress-text">{{ signingProgress }}%</span>
          </div>

          <!-- Action Buttons -->
          <NSpace>
            <NButton
              v-if="props.signingStatus === 'not_started' && signatoryList.length > 0 && editable"
              type="primary"
              @click="handleInitiateSigning"
            >
              <template #icon>
                <NIcon :component="CloudUploadOutline" aria-hidden="true" />
              </template>
              发起签署
            </NButton>

            <NButton
              v-if="props.signingStatus === 'in_progress' && editable"
              type="warning"
              @click="handleCancelSigning"
            >
              <template #icon>
                <NIcon :component="StopCircleOutline" aria-hidden="true" />
              </template>
              取消
            </NButton>

            <NButton v-if="props.signingStatus === 'completed' && editable" type="default" @click="openConfigDrawer">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
              新建签署
            </NButton>

            <NButton v-if="editable && signatoryList.length === 0" type="primary" @click="openAddSignatoryDrawer">
              <template #icon>
                <NIcon :component="AddOutline" aria-hidden="true" />
              </template>
              添加签署人
            </NButton>
          </NSpace>
        </div>
      </div>

      <!-- Signing Steps -->
      <div v-if="props.signingStatus !== 'not_started' && props.signingStatus !== 'cancelled'" class="signing-steps">
        <NSteps :current="signingSteps.currentStep" size="small">
          <NStep
            v-for="step in signingSteps.steps"
            :key="step.title"
            :title="step.title"
            :description="step.description"
          />
        </NSteps>
      </div>
    </NCard>

    <!-- Tabs Container -->
    <NCard :bordered="false" class="tabs-card">
      <NTabs v-model:value="currentTab" type="line" animated>
        <!-- Signatories Tab -->
        <NTabPane name="signatories" tab="签署人">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="PersonOutline" :size="16" aria-hidden="true" />
              <span>签署人</span>
              <NTag v-if="signatoryList.length > 0" size="small" round type="info">
                {{ signatoryList.length }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <!-- Action Bar -->
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">
                  <template v-if="props.signingStatus === 'in_progress'">
                    已有 {{ signedCount }}/{{ signatoryList.length }} 名签署人完成签署
                  </template>
                  <template v-else>已配置 {{ signatoryList.length }} 名签署人</template>
                </NAlert>
              </div>
              <div v-if="editable && props.signingStatus === 'not_started'" class="action-bar__right">
                <NButton type="primary" @click="openAddSignatoryDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  添加签署人
                </NButton>
              </div>
            </div>

            <!-- Signatory List with Reorder -->
            <div v-if="signatoryList.length > 0" class="signatory-list">
              <div
                v-for="(signatory, index) in signatoryList"
                :key="signatory.id"
                class="signatory-item"
                :class="{ 'signatory-item--current': signatory.status === 'current' }"
              >
                <div class="signatory-order">
                  <NBadge :value="signatory.signingOrder" type="info" size="small" />
                  <NSpace v-if="editable && props.signingStatus === 'not_started'" vertical :size="4">
                    <NButton size="tiny" quaternary :disabled="index === 0" @click="moveSignatoryUp(index)">
                      <NIcon
                        :component="ArrowForwardOutline"
                        :style="{ transform: 'rotate(-90deg)' }"
                        aria-hidden="true"
                      />
                    </NButton>
                    <NButton
                      size="tiny"
                      quaternary
                      :disabled="index === signatoryList.length - 1"
                      @click="moveSignatoryDown(index)"
                    >
                      <NIcon
                        :component="ArrowForwardOutline"
                        :style="{ transform: 'rotate(90deg)' }"
                        aria-hidden="true"
                      />
                    </NButton>
                  </NSpace>
                </div>

                <div class="signatory-content">
                  <div class="signatory-main">
                    <NAvatar :src="signatory.avatar" :size="48" round>
                      {{ signatory.name?.charAt(0) || 'U' }}
                    </NAvatar>
                    <div class="signatory-details">
                      <div class="signatory-name">{{ signatory.name }}</div>
                      <div class="signatory-meta">
                        <span v-if="signatory.organization" class="meta-item">
                          <NIcon :component="CellularOutline" :size="12" aria-hidden="true" />
                          {{ signatory.organization }}
                        </span>
                        <span v-if="signatory.position" class="meta-item">
                          {{ signatory.position }}
                        </span>
                      </div>
                      <div class="signatory-contact">
                        <span>{{ signatory.email }}</span>
                        <span v-if="signatory.phone" class="contact-separator">|</span>
                        <span v-if="signatory.phone">{{ signatory.phone }}</span>
                      </div>
                    </div>
                  </div>

                  <div class="signatory-status">
                    <NTag :type="STATUS_MAP[signatory.status].type" size="medium" round bordered>
                      <template #icon>
                        <NIcon :component="STATUS_MAP[signatory.status].icon" :size="14" aria-hidden="true" />
                      </template>
                      {{ STATUS_MAP[signatory.status].label }}
                    </NTag>

                    <div v-if="signatory.signedTime" class="signed-info">
                      <div class="signed-time">
                        <NIcon :component="TimeOutline" :size="12" aria-hidden="true" />
                        {{ signatory.signedTime.substring(0, 16) }}
                      </div>
                      <div v-if="signatory.ipAddress" class="signed-ip">
                        <NIcon :component="CellularOutline" :size="12" aria-hidden="true" />
                        {{ signatory.ipAddress }}
                      </div>
                    </div>
                  </div>

                  <div class="signatory-actions">
                    <NButton
                      v-if="editable && signatory.status !== 'signed'"
                      size="small"
                      type="primary"
                      ghost
                      @click="handleSendReminder(signatory.id)"
                    >
                      <template #icon>
                        <NIcon :component="AlertCircleOutline" :size="14" aria-hidden="true" />
                      </template>
                      催办
                    </NButton>
                    <NButton
                      v-if="editable && signatory.status !== 'signed' && props.signingStatus === 'not_started'"
                      size="small"
                      type="error"
                      ghost
                      @click="handleRemoveSignatory(signatory.id)"
                    >
                      移除
                    </NButton>
                  </div>
                </div>

                <!-- Arrow to next -->
                <div v-if="index < signatoryList.length - 1" class="signatory-arrow">
                  <NIcon :component="ArrowForwardOutline" :size="20" aria-hidden="true" />
                </div>
              </div>
            </div>

            <!-- Empty State -->
            <NEmpty v-else description="暂未配置签署人" class="empty-state">
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="openAddSignatoryDrawer">
                  添加首个签署人
                </NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Records Tab -->
        <NTabPane name="records" tab="签署记录">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="DocumentTextOutline" :size="16" aria-hidden="true" />
              <span>签署记录</span>
              <NTag v-if="signingRecords.length > 0" size="small" round type="info">
                {{ signingRecords.length }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <NDataTable
              :columns="recordColumns"
              :data="signingRecords"
              :pagination="false"
              :row-key="(row: SigningRecord) => row.id"
              size="small"
              striped
              :scroll-x="1000"
            />

            <NEmpty v-if="signingRecords.length === 0" description="暂无签署记录" class="empty-state" />
          </div>
        </NTabPane>

        <!-- Configuration Tab -->
        <NTabPane name="config" tab="签署配置">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="ShieldOutline" :size="16" aria-hidden="true" />
              <span>签署配置</span>
            </NSpace>
          </template>

          <div class="tab-content">
            <NCard title="签署设置" :bordered="false" size="small">
              <NForm label-placement="left" label-width="180">
                <NFormItem label="启用提醒">
                  <NSwitch v-model:value="localSigningConfig.enableReminders" />
                </NFormItem>
                <NFormItem v-if="localSigningConfig.enableReminders" label="提醒间隔（天）">
                  <NSelect
                    v-model:value="localSigningConfig.reminderDays"
                    :options="[
                      { label: '1 天', value: 1 },
                      { label: '3 天', value: 3 },
                      { label: '7 天', value: 7 }
                    ]"
                    style="width: 200px"
                  />
                </NFormItem>
                <NFormItem label="自动提醒">
                  <NSwitch v-model:value="localSigningConfig.autoRemind" />
                </NFormItem>
                <NFormItem label="允许拒签">
                  <NSwitch v-model:value="localSigningConfig.allowReject" />
                </NFormItem>
                <NFormItem label="允许撤回">
                  <NSwitch v-model:value="localSigningConfig.allowWithdraw" />
                </NFormItem>
              </NForm>
            </NCard>

            <NDivider />

            <NCard title="追踪设置" :bordered="false" size="small">
              <NForm label-placement="left" label-width="180">
                <NFormItem label="IP 地址追踪">
                  <NSwitch v-model:value="localSigningConfig.enableIpTracking" />
                </NFormItem>
                <NFormItem label="设备追踪">
                  <NSwitch v-model:value="localSigningConfig.enableDeviceTracking" />
                </NFormItem>
                <NFormItem label="有效期（天）">
                  <NSelect
                    v-model:value="localSigningConfig.expirationDays"
                    :options="[
                      { label: '7 天', value: 7 },
                      { label: '14 天', value: 14 },
                      { label: '30 天', value: 30 }
                    ]"
                    style="width: 200px"
                  />
                </NFormItem>
              </NForm>
            </NCard>

            <div class="config-actions">
              <NSpace justify="end">
                <NButton @click="configDrawerVisible = false">取消</NButton>
                <NButton type="primary" @click="handleSaveConfig">保存配置</NButton>
              </NSpace>
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Add Signatory Drawer -->
    <NDrawer v-model:show="addSignatoryDrawerVisible" :width="480" @close="handleCloseSignatoryDrawer">
      <NDrawerContent :title="addSignatoryDrawerTitle" closable>
        <NForm
          ref="signatoryFormRef"
          :model="signatoryFormData"
          :rules="signatoryFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="签署人姓名" path="name">
            <NInput v-model:value="signatoryFormData.name" placeholder="请输入签署人姓名" />
          </NFormItem>

          <NFormItem label="邮箱" path="email">
            <NInput v-model:value="signatoryFormData.email" placeholder="请输入邮箱" />
          </NFormItem>

          <NFormItem label="电话">
            <NInput v-model:value="signatoryFormData.phone" placeholder="请输入电话号码" />
          </NFormItem>

          <NFormItem label="所属单位">
            <NInput v-model:value="signatoryFormData.organization" placeholder="请输入单位名称" />
          </NFormItem>

          <NFormItem label="职位">
            <NInput v-model:value="signatoryFormData.position" placeholder="请输入职位" />
          </NFormItem>

          <NFormItem label="签署顺序" path="signingOrder">
            <NInput v-model:value="signatoryFormData.signingOrder" type="number" placeholder="请输入签署顺序" />
          </NFormItem>

          <NDivider />

          <NButton type="primary" block @click="handleSelectUser">
            <template #icon>
              <NIcon :component="PersonOutline" aria-hidden="true" />
            </template>
            从用户列表选择
          </NButton>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseSignatoryDrawer">取消</NButton>
              <NButton type="primary" @click="handleSubmitSignatory">添加</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Loading Overlay -->
    <NSpin v-if="loading" class="loading-overlay" />
  </div>
</template>

<style scoped>
.contract-sign-tab {
  padding: 16px;
}

/* Signing Status Card */
.signing-status-card {
  margin-bottom: 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%);
  border: 1px solid #86efac;
}

.status-overview {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
}

.status-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.status-icon {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
}

.status-icon--not_started {
  background: linear-gradient(135deg, #94a3b8 0%, #64748b 100%);
}

.status-icon--in_progress {
  background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%);
}

.status-icon--completed {
  background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
}

.status-icon--rejected,
.status-icon--expired,
.status-icon--cancelled {
  background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
}

.status-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.status-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.status-count {
  font-size: 14px;
  color: var(--text-3);
  font-weight: 500;
}

.status-meta {
  display: flex;
  gap: 16px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: var(--text-3);
}

.status-right {
  display: flex;
  align-items: center;
  gap: 24px;
}

.progress-container {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 200px;
}

.progress-text {
  font-size: 14px;
  font-weight: 600;
  color: #22c55e;
  min-width: 48px;
}

.signing-steps {
  margin-top: 24px;
  padding-top: 24px;
  border-top: 1px dashed #86efac;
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

/* Signatory List */
.signatory-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.signatory-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 12px;
  border: 1px solid var(--line-color);
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
}

.signatory-item:hover {
  border-color: #e0e0e0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}

.signatory-item--current {
  background: rgb(var(--primary-color) / 0.06);
  border-color: #3b82f6;
  box-shadow: 0 2px 12px rgba(59, 130, 246, 0.15);
}

.signatory-order {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.signatory-content {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 24px;
}

.signatory-main {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.signatory-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.signatory-name {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
}

.signatory-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-3);
}

.signatory-meta .meta-item {
  display: flex;
  align-items: center;
  gap: 2px;
}

.signatory-contact {
  font-size: 12px;
  color: var(--text-3);
  margin-top: 2px;
}

.contact-separator {
  margin: 0 6px;
  color: #d1d5db;
}

.signatory-status {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.signed-info {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 11px;
  color: var(--text-3);
}

.signed-time,
.signed-ip {
  display: flex;
  align-items: center;
  gap: 4px;
}

.signatory-actions {
  display: flex;
  gap: 8px;
}

.signatory-arrow {
  color: #cbd5e1;
  transform: rotate(0deg);
}

/* Empty State */
.empty-state {
  padding: 48px 0;
}

/* Config Actions */
.config-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid var(--line-color);
}

/* Loading Overlay */
.loading-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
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

:deep(.signatory-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}

:deep(.signatory-name) {
  font-weight: 500;
}

:deep(.signatory-info) {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

:deep(.signatory-org) {
  font-size: 12px;
  color: var(--text-3);
}

:deep(.contact-cell) {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

:deep(.contact-phone) {
  font-size: 12px;
  color: var(--text-3);
}

:deep(.order-badge) {
  display: flex;
  align-items: center;
  justify-content: center;
}
</style>
