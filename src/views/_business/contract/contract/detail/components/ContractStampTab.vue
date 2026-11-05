<script setup lang="ts">
/**
 * 合同印章管理Tab组件
 *
 * 功能说明：
 * 1. 印章类型 - 公章、财务章、合同章、法人章等
 * 2. 印章信息 - 印章图片、保管人、使用范围
 * 3. 用印申请 - 用印事由、文件名称、份数
 * 4. 用印记录 - 所有用印操作记录
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NCard,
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
  NImage,
  NImageGroup,
  NInput,
  NModal,
  NNumberAnimation,
  NPopconfirm,
  NSelect,
  NSpace,
  NStatistic,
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
// StampOutline 在 @vicons/ionicons5 中不存在，改用图标 RibbonOutline
import {
  AddOutline,
  AlertCircleOutline,
  BusinessOutline,
  CheckmarkCircleOutline,
  CreateOutline,
  DocumentTextOutline,
  DownloadOutline,
  EyeOutline,
  PersonOutline,
  RemoveOutline,
  RibbonOutline,
  TimeOutline
} from '@vicons/ionicons5';

// ==================== 类型定义 ====================

/** 印章类型枚举 */
type StampType = 'official' | 'financial' | 'contract' | 'legal' | 'other';

/** 印章信息 */
interface StampInfo {
  id: number;
  name: string;
  type: StampType;
  typeName: string;
  imageUrl?: string;
  keeperId?: number;
  keeperName?: string;
  keeperAvatar?: string;
  keeperPhone?: string;
  keeperDept?: string;
  usageScope?: string;
  usageScopeName?: string;
  location?: string;
  status: 'active' | 'inactive' | 'borrowed' | 'lost';
  statusName: string;
  createTime?: string;
  remark?: string;
}

/** 用印申请 */
interface StampApply {
  id: number;
  applyNo: string;
  stampId: number;
  stampName: string;
  stampTypeName: string;
  applicantId: number;
  applicantName: string;
  applicantAvatar?: string;
  applicantDept?: string;
  reason: string;
  fileName: string;
  fileCount: number;
  copyCount: number;
  status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';
  statusName: string;
  statusType: 'default' | 'info' | 'success' | 'warning' | 'error';
  applyTime: string;
  approveTime?: string;
  completeTime?: string;
  approverName?: string;
  approverComment?: string;
  useTime?: string;
  returnTime?: string;
}

/** 用印记录 */
interface StampRecord {
  id: number;
  recordNo: string;
  stampId: number;
  stampName: string;
  stampTypeName: string;
  applyId: number;
  applyNo: string;
  userId: number;
  userName: string;
  userAvatar?: string;
  userDept?: string;
  useDate: string;
  useTime: string;
  returnTime?: string;
  fileName: string;
  fileCount: number;
  copyCount: number;
  reason: string;
  operatorName?: string;
  remark?: string;
  attachments?: string[];
}

/** 用印申请表单 */
interface StampApplyFormData {
  stampId: number | null;
  reason: string;
  fileName: string;
  fileCount: number;
  copyCount: number;
  useDate: string;
  remark: string;
}

/** 印章统计 */
interface StampStatistics {
  total: number;
  active: number;
  borrowed: number;
  inactive: number;
}

/** 申请统计 */
interface ApplyStatistics {
  pending: number;
  approved: number;
  completed: number;
  rejected: number;
}

const props = withDefaults(defineProps<Props>(), {
  stampList: () => [],
  applyList: () => [],
  recordList: () => [],
  stampStatistics: () => ({
    total: 0,
    active: 0,
    borrowed: 0,
    inactive: 0
  }),
  applyStatistics: () => ({
    pending: 0,
    approved: 0,
    completed: 0,
    rejected: 0
  }),
  editable: false,
  stampOptions: () => [],
  userOptions: () => []
});

const emit = defineEmits<{
  (e: 'apply-stamp', data: StampApplyFormData): void;
  (e: 'approve-apply', apply: StampApply): void;
  (e: 'reject-apply', apply: StampApply, comment: string): void;
  (e: 'complete-apply', apply: StampApply): void;
  (e: 'cancel-apply', apply: StampApply): void;
  (e: 'add-stamp'): void;
  (e: 'edit-stamp', stamp: StampInfo): void;
  (e: 'view-stamp', stamp: StampInfo): void;
  (e: 'borrow-stamp', stamp: StampInfo): void;
  (e: 'return-stamp', stamp: StampInfo): void;
  (e: 'export-records', filters?: RecordExportFilters): void;
}>();

// ==================== 常量定义 ====================

/** 印章类型映射 */
const STAMP_TYPE_MAP: Record<StampType, { label: string; color: string }> = {
  official: { label: '公章', color: '#0088fe' },
  financial: { label: '财务章', color: '#00c48c' },
  contract: { label: '合同章', color: '#ff9800' },
  legal: { label: '法人章', color: '#9c27b0' },
  other: { label: '其他', color: '#607d8b' }
};

/** 印章状态映射 */
const STAMP_STATUS_MAP: Record<string, { label: string; type: 'success' | 'warning' | 'error' | 'info' | 'default' }> =
  {
    active: { label: '正常使用', type: 'success' },
    inactive: { label: '已停用', type: 'default' },
    borrowed: { label: '外借中', type: 'warning' },
    lost: { label: '已挂失', type: 'error' }
  };

/** 申请状态映射 */
const APPLY_STATUS_MAP: Record<string, { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }> =
  {
    pending: { label: '待审批', type: 'warning' },
    approved: { label: '已通过', type: 'success' },
    rejected: { label: '已拒绝', type: 'error' },
    completed: { label: '已完成', type: 'info' },
    cancelled: { label: '已取消', type: 'default' }
  };

// ==================== Props & Emits ====================

interface Props {
  /** 印章列表 */
  stampList?: StampInfo[];
  /** 用印申请列表 */
  applyList?: StampApply[];
  /** 用印记录列表 */
  recordList?: StampRecord[];
  /** 印章统计 */
  stampStatistics?: StampStatistics;
  /** 申请统计 */
  applyStatistics?: ApplyStatistics;
  /** 是否可编辑 */
  editable?: boolean;
  /** 印章选项 */
  stampOptions?: Array<{ label: string; value: number; typeName?: string }>;
  /** 用户选项 */
  userOptions?: Array<{ label: string; value: number; avatar?: string; department?: string }>;
}

/** 导出记录过滤器 */
interface RecordExportFilters {
  stampId?: number;
  startDate?: string;
  endDate?: string;
  userId?: number;
}

// ==================== 响应式数据 ====================

const message = useMessage();

/** 当前Tab */
const currentTab = ref<string>('stamps');

/** 申请抽屉显示状态 */
const applyDrawerVisible = ref(false);
const applyDrawerTitle = ref('Apply Stamp');

/** 拒绝弹窗 */
const rejectModalVisible = ref(false);
const rejectComment = ref('');

/** 印章详情抽屉 */
const stampDetailVisible = ref(false);
const currentStamp = ref<StampInfo | null>(null);

/** 导出弹窗 */
const exportModalVisible = ref(false);
const exportFilters = reactive<RecordExportFilters>({
  stampId: undefined,
  startDate: '',
  endDate: ''
});
const exporting = ref(false);

/** 表单引用 */
const applyFormRef = ref();

/** 申请表单数据 */
const applyFormData = reactive<StampApplyFormData>({
  stampId: null,
  reason: '',
  fileName: '',
  fileCount: 1,
  copyCount: 1,
  useDate: '',
  remark: ''
});

/** 表单验证规则 */
const applyFormRules: Record<string, FormItemRule[]> = {
  stampId: [{ required: true, message: 'Please select a stamp', trigger: 'change' }],
  reason: [{ required: true, message: 'Please enter usage reason', trigger: 'blur' }],
  fileName: [{ required: true, message: 'Please enter file name', trigger: 'blur' }],
  fileCount: [{ required: true, type: 'number', min: 1, message: 'File count must be at least 1', trigger: 'blur' }],
  useDate: [{ required: true, message: 'Please select usage date', trigger: 'change' }]
};

// ==================== 计算属性 ====================

/** 按类型分组的印章 */
const stampsByType = computed(() => {
  const grouped: Record<StampType, StampInfo[]> = {
    official: [],
    financial: [],
    contract: [],
    legal: [],
    other: []
  };
  props.stampList.forEach(stamp => {
    if (grouped[stamp.type]) {
      grouped[stamp.type].push(stamp);
    }
  });
  return grouped;
});

/** 用印申请表格列定义 */
const applyColumns = computed<DataTableColumns<StampApply>>(() => [
  {
    title: 'Apply No',
    key: 'applyNo',
    width: 160,
    render(row) {
      return h('span', { class: 'apply-no' }, row.applyNo);
    }
  },
  {
    title: 'Stamp',
    key: 'stampName',
    width: 140,
    render(row) {
      return h(
        NSpace,
        { align: 'center', size: 4 },
        {
          default: () => [h(NIcon, { component: RibbonOutline, size: 14 }), h('span', null, row.stampName)]
        }
      );
    }
  },
  {
    title: 'Applicant',
    key: 'applicantName',
    width: 120,
    render(row) {
      return h('div', { class: 'user-cell' }, [
        h(
          NAvatar,
          {
            size: 'small',
            src: row.applicantAvatar,
            round: true
          },
          { default: () => row.applicantName.charAt(0) }
        ),
        h('span', { class: 'user-name' }, row.applicantName)
      ]);
    }
  },
  {
    title: 'File',
    key: 'fileName',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'file-name' }, row.fileName);
    }
  },
  {
    title: 'Count',
    key: 'fileCount',
    width: 80,
    align: 'center',
    render(row) {
      return `x${row.fileCount}`;
    }
  },
  {
    title: 'Status',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = APPLY_STATUS_MAP[row.status];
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
    title: 'Apply Time',
    key: 'applyTime',
    width: 140,
    render(row) {
      return row.applyTime.substring(0, 16);
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [];
      if (row.status === 'pending' && props.editable) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'primary',
              text: true,
              onClick: () => handleApproveApply(row)
            },
            { default: () => 'Approve' }
          ),
          h(
            NButton,
            {
              size: 'small',
              type: 'error',
              text: true,
              onClick: () => openRejectModal(row)
            },
            { default: () => 'Reject' }
          )
        );
      } else if (row.status === 'approved' && props.editable) {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleCompleteApply(row)
            },
            { default: () => 'Complete' }
          )
        );
      } else if (row.status === 'pending') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'warning',
              text: true,
              onClick: () => handleCancelApply(row)
            },
            { default: () => 'Cancel' }
          )
        );
      }
      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

/** 用印记录表格列定义 */
const recordColumns = computed<DataTableColumns<StampRecord>>(() => [
  {
    title: 'Record No',
    key: 'recordNo',
    width: 160,
    render(row) {
      return h('span', { class: 'record-no' }, row.recordNo);
    }
  },
  {
    title: 'Stamp',
    key: 'stampName',
    width: 120,
    render(row) {
      return h(
        NSpace,
        { align: 'center', size: 4 },
        {
          default: () => [h(NIcon, { component: RibbonOutline, size: 14 }), h('span', null, row.stampName)]
        }
      );
    }
  },
  {
    title: 'User',
    key: 'userName',
    width: 120,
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
    title: 'File',
    key: 'fileName',
    width: 180,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'file-name' }, row.fileName);
    }
  },
  {
    title: 'Use Date',
    key: 'useDate',
    width: 100,
    render(row) {
      return row.useDate;
    }
  },
  {
    title: 'Return Date',
    key: 'returnTime',
    width: 100,
    render(row) {
      return row.returnTime || '-';
    }
  },
  {
    title: 'Operator',
    key: 'operatorName',
    width: 100,
    render(row) {
      return row.operatorName || '-';
    }
  },
  {
    title: 'Actions',
    key: 'actions',
    width: 80,
    fixed: 'right',
    render(row) {
      return h(
        NButton,
        {
          size: 'small',
          text: true,
          type: 'info',
          onClick: () => viewRecordDetail(row)
        },
        { default: () => 'View' }
      );
    }
  }
]);

/** 印章选项 */
const stampSelectOptions = computed<SelectOption[]>(() => {
  return props.stampOptions.map(opt => ({
    label: opt.label,
    value: opt.value,
    typeName: opt.typeName
  }));
});

// ==================== 方法 ====================

/** 打开申请抽屉 */
function openApplyDrawer() {
  resetApplyForm();
  applyDrawerTitle.value = 'Apply Stamp';
  applyDrawerVisible.value = true;
}

/** 重置申请表单 */
function resetApplyForm() {
  applyFormData.stampId = null;
  applyFormData.reason = '';
  applyFormData.fileName = '';
  applyFormData.fileCount = 1;
  applyFormData.copyCount = 1;
  applyFormData.useDate = '';
  applyFormData.remark = '';
}

/** 提交用印申请 */
function handleSubmitApply() {
  applyFormRef.value?.validate((errors: unknown) => {
    if (errors) {
      message.error('Please fill in all required fields');
      return;
    }

    emit('apply-stamp', { ...applyFormData });
    applyDrawerVisible.value = false;
    message.success('Stamp application submitted successfully');
    resetApplyForm();
  });
}

/** 关闭申请抽屉 */
function handleCloseApplyDrawer() {
  applyDrawerVisible.value = false;
  resetApplyForm();
}

/** 审批通过 */
function handleApproveApply(apply: StampApply) {
  emit('approve-apply', apply);
  message.success('Application approved');
}

/** 打开拒绝弹窗 */
function openRejectModal(apply: StampApply) {
  rejectComment.value = '';
  rejectModalVisible.value = true;
}

/** 确认拒绝 */
function confirmRejectApply(apply: StampApply) {
  if (!rejectComment.value.trim()) {
    message.error('Please enter rejection reason');
    return;
  }
  emit('reject-apply', apply, rejectComment.value);
  rejectModalVisible.value = false;
  message.success('Application rejected');
}

/** 完成用印 */
function handleCompleteApply(apply: StampApply) {
  emit('complete-apply', apply);
  message.success('Stamp usage completed');
}

/** 取消申请 */
function handleCancelApply(apply: StampApply) {
  emit('cancel-apply', apply);
  message.success('Application cancelled');
}

/** 查看印章详情 */
function viewStampDetail(stamp: StampInfo) {
  currentStamp.value = stamp;
  stampDetailVisible.value = true;
}

/** 查看记录详情 */
function viewRecordDetail(record: StampRecord) {
  message.info(`Viewing record: ${record.recordNo}`);
}

/** 添加印章 */
function handleAddStamp() {
  emit('add-stamp');
}

/** 编辑印章 */
function handleEditStamp(stamp: StampInfo) {
  emit('edit-stamp', stamp);
}

/** 借用印章 */
function handleBorrowStamp(stamp: StampInfo) {
  emit('borrow-stamp', stamp);
}

/** 归还印章 */
function handleReturnStamp(stamp: StampInfo) {
  emit('return-stamp', stamp);
}

/** 获取印章状态颜色 */
function getStampStatusColor(status: string): string {
  const colors: Record<string, string> = {
    active: '#52c41a',
    inactive: '#d9d9d9',
    borrowed: '#faad14',
    lost: '#ff4d4f'
  };
  return colors[status] || '#d9d9d9';
}

/** 格式化文件数量显示 */
function formatFileCount(fileCount: number, copyCount: number): string {
  if (copyCount > 1) {
    return `${fileCount}份 x ${copyCount}份`;
  }
  return `${fileCount}份`;
}

/** 打开导出弹窗 */
function openExportModal() {
  exportFilters.stampId = undefined;
  exportFilters.startDate = '';
  exportFilters.endDate = '';
  exportModalVisible.value = true;
}

/** 确认导出 */
function confirmExport() {
  exporting.value = true;
  try {
    emit('export-records', { ...exportFilters });
    message.success('导出任务已创建，请稍后查看下载');
    exportModalVisible.value = false;
  } finally {
    exporting.value = false;
  }
}

/** 导出全部记录 */
function exportAllRecords() {
  exporting.value = true;
  try {
    emit('export-records', {});
    message.success('正在导出全部记录...');
  } finally {
    exporting.value = false;
  }
}
</script>

<template>
  <div class="contract-stamp-tab">
    <!-- Statistics Cards -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="statistics-grid">
      <NGi>
        <NCard :bordered="false" class="stat-card stat-card--total">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="RibbonOutline" :size="32" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <NNumberAnimation :from="0" :to="stampStatistics.total" />
              </div>
              <div class="stat-label">Total Stamps</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" class="stat-card stat-card--active">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="CheckmarkCircleOutline" :size="32" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <NNumberAnimation :from="0" :to="stampStatistics.active" />
              </div>
              <div class="stat-label">Active Stamps</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" class="stat-card stat-card--borrowed">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="TimeOutline" :size="32" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <NNumberAnimation :from="0" :to="stampStatistics.borrowed" />
              </div>
              <div class="stat-label">Borrowed</div>
            </div>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard :bordered="false" class="stat-card stat-card--pending">
          <div class="stat-content">
            <div class="stat-icon">
              <NIcon :component="AlertCircleOutline" :size="32" aria-hidden="true" />
            </div>
            <div class="stat-info">
              <div class="stat-value">
                <NNumberAnimation :from="0" :to="applyStatistics.pending" />
              </div>
              <div class="stat-label">Pending Applications</div>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Tabs Container -->
    <NCard :bordered="false" class="tabs-card">
      <NTabs v-model:value="currentTab" type="line" animated>
        <!-- Stamps Tab -->
        <NTabPane name="stamps" tab="Stamps">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="RibbonOutline" :size="16" aria-hidden="true" />
              <span>Stamps</span>
              <NTag v-if="stampList.length > 0" size="small" round type="info">
                {{ stampList.length }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">{{ stampList.length }} stamps in total</NAlert>
              </div>
              <div v-if="editable" class="action-bar__right">
                <NButton type="primary" @click="handleAddStamp">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  Add Stamp
                </NButton>
              </div>
            </div>

            <!-- Stamp Type Groups -->
            <div class="stamp-groups">
              <div v-for="(stamps, type) in stampsByType" v-show="stamps.length > 0" :key="type" class="stamp-group">
                <div class="group-header">
                  <NSpace align="center" :size="8">
                    <NTag
                      :color="{
                        color: STAMP_TYPE_MAP[type as StampType]?.color + '20',
                        textColor: STAMP_TYPE_MAP[type as StampType]?.color
                      }"
                      size="small"
                      round
                    >
                      {{ STAMP_TYPE_MAP[type as StampType]?.label }}
                    </NTag>
                    <span class="group-count">{{ stamps.length }} stamps</span>
                  </NSpace>
                </div>
                <div class="stamp-cards">
                  <NCard v-for="stamp in stamps" :key="stamp.id" :bordered="false" class="stamp-card" hoverable>
                    <div class="stamp-card-content">
                      <div class="stamp-image" :class="{ 'stamp-image--borrowed': stamp.status === 'borrowed' }">
                        <NImage
                          v-if="stamp.imageUrl"
                          :src="stamp.imageUrl"
                          :width="80"
                          :height="80"
                          object-fit="contain"
                          preview-disabled
                        >
                          <template #placeholder>
                            <div class="stamp-placeholder">
                              <NIcon :component="RibbonOutline" :size="32" aria-hidden="true" />
                            </div>
                          </template>
                        </NImage>
                        <div v-else class="stamp-placeholder">
                          <NIcon :component="RibbonOutline" :size="32" aria-hidden="true" />
                        </div>
                        <div class="stamp-status-dot" :style="{ backgroundColor: getStampStatusColor(stamp.status) }" />
                      </div>
                      <div class="stamp-info">
                        <div class="stamp-name">{{ stamp.name }}</div>
                        <div class="stamp-meta">
                          <span class="meta-item">
                            <NIcon :component="PersonOutline" :size="12" aria-hidden="true" />
                            {{ stamp.keeperName || 'Unassigned' }}
                          </span>
                          <span class="meta-item">
                            <NIcon :component="BusinessOutline" :size="12" aria-hidden="true" />
                            {{ stamp.keeperDept || '-' }}
                          </span>
                        </div>
                        <div class="stamp-status">
                          <NTag :type="STAMP_STATUS_MAP[stamp.status]?.type" size="small" round>
                            {{ STAMP_STATUS_MAP[stamp.status]?.label }}
                          </NTag>
                        </div>
                        <div v-if="stamp.usageScopeName" class="stamp-scope">
                          {{ stamp.usageScopeName }}
                        </div>
                      </div>
                      <div class="stamp-actions">
                        <NButton size="small" text type="info" @click="viewStampDetail(stamp)">
                          <template #icon>
                            <NIcon :component="EyeOutline" aria-hidden="true" />
                          </template>
                          View
                        </NButton>
                        <NButton
                          v-if="editable && stamp.status === 'active'"
                          size="small"
                          text
                          type="warning"
                          @click="handleBorrowStamp(stamp)"
                        >
                          <template #icon>
                            <NIcon :component="RemoveOutline" aria-hidden="true" />
                          </template>
                          Borrow
                        </NButton>
                        <NButton
                          v-if="editable && stamp.status === 'borrowed'"
                          size="small"
                          text
                          type="success"
                          @click="handleReturnStamp(stamp)"
                        >
                          <template #icon>
                            <NIcon :component="CheckmarkCircleOutline" aria-hidden="true" />
                          </template>
                          Return
                        </NButton>
                        <NButton v-if="editable" size="small" text type="primary" @click="handleEditStamp(stamp)">
                          <template #icon>
                            <NIcon :component="CreateOutline" aria-hidden="true" />
                          </template>
                          Edit
                        </NButton>
                      </div>
                    </div>
                  </NCard>
                </div>
              </div>
            </div>

            <NEmpty v-if="stampList.length === 0" description="No stamps configured">
              <template #extra>
                <NButton v-if="editable" type="primary" size="small" @click="handleAddStamp">Add First Stamp</NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Applications Tab -->
        <NTabPane name="applications" tab="Applications">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="DocumentTextOutline" :size="16" aria-hidden="true" />
              <span>Applications</span>
              <NTag v-if="applyStatistics.pending > 0" size="small" round type="warning">
                {{ applyStatistics.pending }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">{{ applyList.length }} applications</NAlert>
              </div>
              <div class="action-bar__right">
                <NButton type="primary" @click="openApplyDrawer">
                  <template #icon>
                    <NIcon :component="AddOutline" aria-hidden="true" />
                  </template>
                  New Application
                </NButton>
              </div>
            </div>

            <NDataTable
              :columns="applyColumns"
              :data="applyList"
              :pagination="false"
              :row-key="(row: StampApply) => row.id"
              size="small"
              striped
              :scroll-x="1200"
            />

            <NEmpty v-if="applyList.length === 0" description="No applications" class="empty-state">
              <template #extra>
                <NButton type="primary" size="small" @click="openApplyDrawer">Create First Application</NButton>
              </template>
            </NEmpty>
          </div>
        </NTabPane>

        <!-- Records Tab -->
        <NTabPane name="records" tab="Records">
          <template #tab>
            <NSpace align="center" :size="4">
              <NIcon :component="TimeOutline" :size="16" aria-hidden="true" />
              <span>Records</span>
              <NTag v-if="recordList.length > 0" size="small" round type="info">
                {{ recordList.length }}
              </NTag>
            </NSpace>
          </template>

          <div class="tab-content">
            <div class="action-bar">
              <div class="action-bar__left">
                <NAlert type="info" :show-icon="false" :bordered="false">{{ recordList.length }} usage records</NAlert>
              </div>
              <div class="action-bar__right">
                <NButton :disabled="recordList.length === 0" @click="openExportModal">
                  <template #icon>
                    <NIcon :component="DownloadOutline" aria-hidden="true" />
                  </template>
                  导出记录
                </NButton>
              </div>
            </div>

            <NDataTable
              :columns="recordColumns"
              :data="recordList"
              :pagination="false"
              :row-key="(row: StampRecord) => row.id"
              size="small"
              striped
              :scroll-x="1100"
            />

            <NEmpty v-if="recordList.length === 0" description="No usage records" class="empty-state" />
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- Apply Drawer -->
    <NDrawer v-model:show="applyDrawerVisible" :width="560" @close="handleCloseApplyDrawer">
      <NDrawerContent :title="applyDrawerTitle" closable>
        <NForm
          ref="applyFormRef"
          :model="applyFormData"
          :rules="applyFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="Select Stamp" path="stampId">
            <NSelect
              v-model:value="applyFormData.stampId"
              :options="stampSelectOptions"
              placeholder="Please select a stamp"
              value-field="value"
              label-field="label"
            />
          </NFormItem>

          <NFormItem label="Usage Reason" path="reason">
            <NInput
              v-model:value="applyFormData.reason"
              type="textarea"
              placeholder="Please explain the reason for using the stamp"
              :rows="3"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="File Name" path="fileName">
            <NInput
              v-model:value="applyFormData.fileName"
              placeholder="Please enter the file name to be stamped"
              maxlength="200"
              show-count
            />
          </NFormItem>

          <NGrid :cols="2" :x-gap="16">
            <NGi>
              <NFormItem label="File Count" path="fileCount">
                <NInput v-model:value="applyFormData.fileCount" type="number" placeholder="Number of files" :min="1" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="Copy Count" path="copyCount">
                <NInput v-model:value="applyFormData.copyCount" type="number" placeholder="Number of copies" :min="1" />
              </NFormItem>
            </NGi>
          </NGrid>

          <NFormItem label="Usage Date" path="useDate">
            <NInput v-model:value="applyFormData.useDate" type="text" placeholder="YYYY-MM-DD" />
          </NFormItem>

          <NFormItem label="Remarks">
            <NInput
              v-model:value="applyFormData.remark"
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
              <NButton @click="handleCloseApplyDrawer">Cancel</NButton>
              <NButton type="primary" @click="handleSubmitApply">Submit</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Stamp Detail Drawer -->
    <NDrawer v-model:show="stampDetailVisible" :width="480" @close="stampDetailVisible = false">
      <NDrawerContent :title="currentStamp?.name || 'Stamp Detail'" closable>
        <div v-if="currentStamp" class="stamp-detail">
          <div class="stamp-detail-image">
            <NImage
              v-if="currentStamp.imageUrl"
              :src="currentStamp.imageUrl"
              :width="120"
              :height="120"
              object-fit="contain"
            >
              <template #placeholder>
                <div class="stamp-placeholder large">
                  <NIcon :component="RibbonOutline" :size="48" aria-hidden="true" />
                </div>
              </template>
            </NImage>
            <div v-else class="stamp-placeholder large">
              <NIcon :component="RibbonOutline" :size="48" aria-hidden="true" />
            </div>
          </div>

          <NDivider />

          <NDescriptions :column="1" label-placement="left" size="large">
            <NDescriptionsItem label="Type">
              <NTag
                :color="{
                  color: STAMP_TYPE_MAP[currentStamp.type]?.color + '20',
                  textColor: STAMP_TYPE_MAP[currentStamp.type]?.color
                }"
                size="small"
                round
              >
                {{ currentStamp.typeName }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="Status">
              <NTag :type="STAMP_STATUS_MAP[currentStamp.status]?.type" size="small" round>
                {{ currentStamp.statusName }}
              </NTag>
            </NDescriptionsItem>
            <NDescriptionsItem label="Keeper">
              <NSpace align="center" :size="8">
                <NAvatar v-if="currentStamp.keeperAvatar" :src="currentStamp.keeperAvatar" :size="24" round>
                  {{ currentStamp.keeperName?.charAt(0) }}
                </NAvatar>
                <span>{{ currentStamp.keeperName || 'Unassigned' }}</span>
              </NSpace>
            </NDescriptionsItem>
            <NDescriptionsItem label="Department">
              {{ currentStamp.keeperDept || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Phone">
              {{ currentStamp.keeperPhone || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Usage Scope">
              {{ currentStamp.usageScopeName || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Location">
              {{ currentStamp.location || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Created">
              {{ currentStamp.createTime || '-' }}
            </NDescriptionsItem>
            <NDescriptionsItem label="Remarks">
              {{ currentStamp.remark || '-' }}
            </NDescriptionsItem>
          </NDescriptions>
        </div>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="stampDetailVisible = false">Close</NButton>
              <NButton v-if="editable" type="primary" @click="handleEditStamp(currentStamp!)">Edit Stamp</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Reject Modal -->
    <NModal
      v-model:show="rejectModalVisible"
      preset="dialog"
      title="Reject Application"
      positive-text="Confirm"
      negative-text="Cancel"
      @positive-click="confirmRejectApply"
      @negative-click="rejectModalVisible = false"
    >
      <div class="reject-form">
        <NFormItem label="Rejection Reason" label-placement="top">
          <NInput
            v-model:value="rejectComment"
            type="textarea"
            placeholder="Please enter the reason for rejection"
            :rows="3"
            maxlength="200"
            show-count
          />
        </NFormItem>
      </div>
    </NModal>

    <!-- Export Records Modal -->
    <NModal
      v-model:show="exportModalVisible"
      preset="dialog"
      title="导出印章使用记录"
      positive-text="导出"
      negative-text="取消"
      :loading="exporting"
      @positive-click="confirmExport"
      @negative-click="exportModalVisible = false"
    >
      <div class="export-form">
        <NFormItem label="印章名称">
          <NSelect
            v-model:value="exportFilters.stampId"
            :options="stampSelectOptions"
            placeholder="全部印章"
            clearable
          />
        </NFormItem>
        <NFormItem label="开始日期">
          <NInput v-model:value="exportFilters.startDate" type="text" placeholder="YYYY-MM-DD" />
        </NFormItem>
        <NFormItem label="结束日期">
          <NInput v-model:value="exportFilters.endDate" type="text" placeholder="YYYY-MM-DD" />
        </NFormItem>
        <NAlert type="info" :show-icon="false" :bordered="false">将导出符合条件的印章使用记录为Excel文件</NAlert>
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.contract-stamp-tab {
  padding: 16px;
}

/* Statistics Grid */
.statistics-grid {
  margin-bottom: 16px;
}

.stat-card {
  border-radius: 12px;
  transition: transform 0.2s;
}

.stat-card:hover {
  transform: translateY(-2px);
}

.stat-card--total {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
}

.stat-card--active {
  background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%);
  color: #fff;
}

.stat-card--borrowed {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  color: #fff;
}

.stat-card--pending {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
  color: #fff;
}

.stat-content {
  display: flex;
  align-items: center;
  gap: 16px;
}

.stat-icon {
  flex-shrink: 0;
  opacity: 0.9;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-label {
  font-size: 13px;
  opacity: 0.9;
  margin-top: 4px;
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

/* Stamp Groups */
.stamp-groups {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.stamp-group {
  padding: 0;
}

.group-header {
  margin-bottom: 12px;
}

.group-count {
  color: #64748b;
  font-size: 13px;
}

.stamp-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 16px;
}

/* Stamp Card */
.stamp-card {
  border-radius: 12px;
  transition: box-shadow 0.2s;
}

.stamp-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.stamp-card-content {
  display: flex;
  align-items: flex-start;
  gap: 16px;
}

.stamp-image {
  position: relative;
  flex-shrink: 0;
  width: 80px;
  height: 80px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.stamp-image--borrowed {
  opacity: 0.6;
}

.stamp-placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  color: #d9d9d9;
}

.stamp-placeholder.large {
  width: 120px;
  height: 120px;
  background: var(--hover-bg-color);
  border-radius: 12px;
}

.stamp-status-dot {
  position: absolute;
  bottom: 4px;
  right: 4px;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  border: 2px solid #fff;
}

.stamp-info {
  flex: 1;
  min-width: 0;
}

.stamp-name {
  font-size: 15px;
  font-weight: 600;
  color: #1e293b;
  margin-bottom: 6px;
}

.stamp-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-bottom: 8px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #64748b;
}

.stamp-status {
  margin-bottom: 4px;
}

.stamp-scope {
  font-size: 11px;
  color: #94a3b8;
  background: var(--hover-bg-color);
  padding: 2px 8px;
  border-radius: 4px;
  display: inline-block;
}

.stamp-actions {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex-shrink: 0;
}

/* Empty State */
.empty-state {
  padding: 48px 0;
}

/* Stamp Detail */
.stamp-detail {
  padding: 0;
}

.stamp-detail-image {
  display: flex;
  justify-content: center;
  padding: 16px 0;
}

.stamp-detail-image img {
  border-radius: 12px;
  background: var(--hover-bg-color);
  padding: 16px;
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

/* Apply No */
:deep(.apply-no) {
  font-family: monospace;
  color: #0088fe;
}

/* Record No */
:deep(.record-no) {
  font-family: monospace;
  color: #00c48c;
}

/* File Name */
:deep(.file-name) {
  color: #475569;
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid #f0f0f0;
}

/* Reject Form */
.reject-form {
  padding: 8px 0;
}

/* Deep styles */
:deep(.n-card-header) {
  padding-bottom: 12px;
}

:deep(.n-tabs-tab) {
  padding: 12px 16px;
}

:deep(.n-descriptions-item-label) {
  width: 100px;
  color: #64748b;
}
</style>
