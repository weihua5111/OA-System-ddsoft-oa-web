<script setup lang="ts">
/**
 * Contract Archive Tab Component
 *
 * Features:
 * 1. Archive Information - archive time, archivist, location (physical/electronic)
 * 2. Borrow Application - borrow reason, approval flow, borrow period
 * 3. Borrow Records - borrow/return status, borrow history
 * 4. Archive Statistics - archived count, pending, borrowing
 * 5. Electronic Archive - PDF full-text search, tag management
 */
import { computed, h, reactive, ref } from 'vue';
import {
  NAlert,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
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
  NInputGroup,
  NInputGroupLabel,
  NModal,
  NSelect,
  NSpace,
  NSplit,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, FormItemRule, SelectOption } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  AlertCircleOutline,
  ArchiveOutline,
  BookOutline,
  CheckmarkCircleOutline,
  CloudUploadOutline,
  CreateOutline,
  DocumentAttachOutline,
  DocumentTextOutline,
  EyeOutline,
  LocationOutline,
  PersonOutline,
  PricetagsOutline,
  SearchOutline,
  TimeOutline
} from '@vicons/ionicons5';

// ==================== Type Definitions ====================

/** Archive status */
type ArchiveStatus = 'not_archived' | 'pending' | 'archived';

/** Archive type */
type ArchiveType = 'electronic' | 'physical' | 'both';

/** Borrow status */
type BorrowStatus = 'borrowed' | 'returned' | 'overdue';

/** Approval status */
type ApproveStatus = 'pending' | 'approved' | 'rejected';

/** Archive information */
interface ArchiveInfo {
  id: string;
  contractId: string;
  archiveNo: string;
  archiveDate: string;
  archiveType: ArchiveType;
  archiveLocation?: string;
  electronicPath?: string;
  archivePerson: string;
  archivePersonId?: number;
  archiveStatus: ArchiveStatus;
  remark?: string;
  electronicFileId?: string;
  tags?: string[];
}

/** Borrow record */
interface BorrowRecord {
  id: string;
  archiveId: string;
  borrowNo: string;
  borrower: string;
  borrowerId?: number;
  borrowDate: string;
  returnDate?: string;
  dueDate: string;
  status: BorrowStatus;
  reason: string;
  approveStatus: ApproveStatus;
  approveComment?: string;
  approver?: string;
  approveTime?: string;
}

/** Archive statistics */
interface ArchiveStats {
  totalArchives: number;
  electronicArchives: number;
  physicalArchives: number;
  borrowingCount: number;
  overdueCount: number;
  pendingArchives: number;
}

/** Borrow form data */
interface BorrowFormData {
  borrowReason: string;
  dueDate: number | null;
  contactPhone: string;
  remark: string;
}

/** Tag form data */
interface TagFormData {
  name: string;
  color: string;
  description: string;
}

const props = withDefaults(defineProps<Props>(), {
  archiveInfo: null,
  borrowRecords: () => [],
  stats: null,
  contractId: '',
  editable: false
});

const emit = defineEmits<{
  (e: 'applyArchive'): void;
  (e: 'applyBorrow', data: BorrowFormData): void;
  (e: 'returnBorrow', record: BorrowRecord): void;
  (e: 'viewArchive'): void;
  (e: 'downloadFile'): void;
  (e: 'manageTags'): void;
  (e: 'searchContent', keyword: string): void;
}>();

// ==================== Constant Definitions ====================

/** Archive status mapping */
const ARCHIVE_STATUS_MAP: Record<
  ArchiveStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  not_archived: { label: '未归档', type: 'default' },
  pending: { label: '待归档', type: 'warning' },
  archived: { label: '已归档', type: 'success' }
};

/** Archive type mapping */
const ARCHIVE_TYPE_MAP: Record<ArchiveType, { label: string; color: string }> = {
  electronic: { label: '电子', color: '#0088fe' },
  physical: { label: '纸质', color: '#67c23a' },
  both: { label: '电子+纸质', color: '#e6a23c' }
};

/** Borrow status mapping */
const BORROW_STATUS_MAP: Record<
  BorrowStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  borrowed: { label: '借用中', type: 'warning' },
  returned: { label: '已归还', type: 'success' },
  overdue: { label: '已逾期', type: 'error' }
};

/** Approval status mapping */
const APPROVE_STATUS_MAP: Record<
  ApproveStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: '待审批', type: 'warning' },
  approved: { label: '已通过', type: 'success' },
  rejected: { label: '已驳回', type: 'error' }
};

/** Tag color options */
const TAG_COLORS: string[] = [
  '#0088fe',
  '#67c23a',
  '#e6a23c',
  '#f56c6c',
  '#909399',
  '#7c3aed',
  '#db2777',
  '#0891b2',
  '#65a30d',
  '#ca8a04'
];

// ==================== Props & Emits ====================

interface Props {
  /** Archive information data */
  archiveInfo?: ArchiveInfo | null;
  /** Borrow records list */
  borrowRecords?: BorrowRecord[];
  /** Archive statistics */
  stats?: ArchiveStats | null;
  /** Contract ID */
  contractId: string;
  /** Editable flag */
  editable?: boolean;
}

// ==================== Reactive Data ====================

const message = useMessage();

/** Current tab */
const activeTab = ref<string>('archive-info');

/** Borrow drawer visibility */
const borrowDrawerVisible = ref(false);
const borrowFormRef = ref();
const borrowFormData = reactive<BorrowFormData>({
  borrowReason: '',
  dueDate: null,
  contactPhone: '',
  remark: ''
});

/** Archive detail drawer visibility */
const archiveDetailDrawerVisible = ref(false);

/** Search keyword for electronic archive */
const searchKeyword = ref('');

/** Tag management modal visibility */
const tagModalVisible = ref(false);
const tagFormData = reactive<TagFormData>({
  name: '',
  color: TAG_COLORS[0],
  description: ''
});

/** Current tags */
const currentTags = ref<string[]>(props.archiveInfo?.tags || []);

/** Form validation rules */
const borrowFormRules: Record<string, FormItemRule[]> = {
  borrowReason: [{ required: true, message: '请输入借用事由', trigger: 'blur' }],
  dueDate: [{ required: true, type: 'number', message: '请选择应归还日期', trigger: 'change' }],
  contactPhone: [
    { required: true, message: '请输入联系电话', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }
  ]
};

/** Due date range (7-30 days) */
const dueDateRange = computed<[number, number]>(() => {
  const now = Date.now();
  return [now + 7 * 24 * 60 * 60 * 1000, now + 30 * 24 * 60 * 60 * 1000];
});

/** Filtered borrow records */
const activeBorrows = computed(() =>
  props.borrowRecords.filter(r => r.status === 'borrowed' || r.status === 'overdue')
);

const returnedBorrows = computed(() => props.borrowRecords.filter(r => r.status === 'returned'));

// ==================== Table Column Definitions ====================

/** Borrow records columns */
const borrowColumns = computed<DataTableColumns<BorrowRecord>>(() => [
  {
    title: '借用单号',
    key: 'borrowNo',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '借用人',
    key: 'borrower',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '借用日期',
    key: 'borrowDate',
    width: 140,
    render(row) {
      return row.borrowDate ? row.borrowDate.substring(0, 10) : '-';
    }
  },
  {
    title: '应归还日期',
    key: 'dueDate',
    width: 140,
    render(row) {
      return row.dueDate ? row.dueDate.substring(0, 10) : '-';
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = BORROW_STATUS_MAP[row.status];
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
    title: '审批状态',
    key: 'approveStatus',
    width: 100,
    align: 'center',
    render(row) {
      const statusInfo = APPROVE_STATUS_MAP[row.approveStatus];
      return h(
        NTag,
        {
          type: statusInfo.type,
          size: 'small',
          bordered: false
        },
        { default: () => statusInfo.label }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      const actions: unknown[] = [
        h(
          NButton,
          {
            size: 'small',
            type: 'info',
            text: true,
            onClick: () => handleViewBorrow(row)
          },
          {
            default: () => '查看'
          }
        )
      ];

      if (row.status === 'borrowed' || row.status === 'overdue') {
        actions.push(
          h(
            NButton,
            {
              size: 'small',
              type: 'success',
              text: true,
              onClick: () => handleReturn(row)
            },
            {
              default: () => '归还'
            }
          )
        );
      }

      return h(NSpace, { size: 'small' }, { default: () => actions });
    }
  }
]);

// ==================== Methods ====================

/** Handle apply archive */
function handleApplyArchive() {
  emit('applyArchive');
}

/** Open borrow drawer */
function openBorrowDrawer() {
  resetBorrowForm();
  borrowDrawerVisible.value = true;
}

/** Reset borrow form */
function resetBorrowForm() {
  borrowFormData.borrowReason = '';
  borrowFormData.dueDate = null;
  borrowFormData.contactPhone = '';
  borrowFormData.remark = '';
}

/** Submit borrow application */
function handleSubmitBorrow() {
  borrowFormRef.value?.validate((errors: unknown) => {
    if (errors) return;

    emit('applyBorrow', { ...borrowFormData });
    borrowDrawerVisible.value = false;
    message.success('借用申请提交成功');
    resetBorrowForm();
  });
}

/** Close borrow drawer */
function handleCloseBorrowDrawer() {
  borrowDrawerVisible.value = false;
  resetBorrowForm();
}

/** View borrow record detail */
function handleViewBorrow(record: BorrowRecord) {
  archiveDetailDrawerVisible.value = true;
}

/** Handle return borrow */
function handleReturn(record: BorrowRecord) {
  emit('returnBorrow', record);
}

/** Handle view archive */
function handleViewArchive() {
  emit('viewArchive');
}

/** Handle download file */
function handleDownloadFile() {
  emit('downloadFile');
}

/** Handle search */
function handleSearch() {
  emit('searchContent', searchKeyword.value);
}

/** Open tag management */
function openTagManagement() {
  tagModalVisible.value = true;
}

/** Add tag */
function handleAddTag() {
  if (!tagFormData.name.trim()) {
    message.warning('请输入标签名称');
    return;
  }
  if (!currentTags.value.includes(tagFormData.name)) {
    currentTags.value.push(tagFormData.name);
    message.success('标签添加成功');
  }
  tagFormData.name = '';
}

/** Remove tag */
function handleRemoveTag(tag: string) {
  const index = currentTags.value.indexOf(tag);
  if (index > -1) {
    currentTags.value.splice(index, 1);
    message.success('标签已移除');
  }
}

/** Get status badge type */
function getStatusBadgeType(status: ArchiveStatus): 'success' | 'warning' | 'info' {
  switch (status) {
    case 'archived':
      return 'success';
    case 'pending':
      return 'warning';
    default:
      return 'info';
  }
}
</script>

<template>
  <div class="contract-archive-tab">
    <!-- Statistics Cards -->
    <NGrid :cols="6" :x-gap="12" :y-gap="12" class="stats-grid">
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--total">
          <NStatistic label="归档总数">
            <template #prefix>
              <NIcon :component="ArchiveOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.totalArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--electronic">
          <NStatistic label="电子档案">
            <template #prefix>
              <NIcon :component="CloudUploadOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.electronicArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--physical">
          <NStatistic label="纸质档案">
            <template #prefix>
              <NIcon :component="DocumentTextOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.physicalArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--pending">
          <NStatistic label="待归档">
            <template #prefix>
              <NIcon :component="TimeOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.pendingArchives ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--borrowing">
          <NStatistic label="借用中">
            <template #prefix>
              <NIcon :component="BookOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.borrowingCount ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" :bordered="false" class="stat-card stat-card--overdue">
          <NStatistic label="已逾期">
            <template #prefix>
              <NIcon :component="AlertCircleOutline" :size="18" aria-hidden="true" />
            </template>
            <template #default>
              {{ stats?.overdueCount ?? 0 }}
            </template>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- Tabs Container -->
    <div class="tabs-container">
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- Archive Information Tab -->
        <NTabPane name="archive-info" tab="归档信息">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NSpace>
                <NButton
                  v-if="archiveInfo?.archiveStatus === 'archived'"
                  type="info"
                  size="small"
                  @click="handleViewArchive"
                >
                  <template #icon>
                    <NIcon :component="EyeOutline" aria-hidden="true" />
                  </template>
                  查看档案
                </NButton>
                <NButton
                  v-if="archiveInfo?.archiveStatus === 'archived' && archiveInfo?.electronicFileId"
                  type="default"
                  size="small"
                  @click="handleDownloadFile"
                >
                  <template #icon>
                    <NIcon :component="DocumentAttachOutline" aria-hidden="true" />
                  </template>
                  下载
                </NButton>
                <NButton
                  v-if="editable && archiveInfo?.archiveStatus !== 'archived'"
                  type="primary"
                  size="small"
                  @click="handleApplyArchive"
                >
                  <template #icon>
                    <NIcon :component="ArchiveOutline" aria-hidden="true" />
                  </template>
                  申请归档
                </NButton>
              </NSpace>
            </template>

            <div v-if="archiveInfo" class="archive-detail">
              <NDescriptions :column="2" label-placement="left" bordered size="small">
                <NDescriptionsItem label="档案编号">
                  <NTag type="info" size="small">{{ archiveInfo.archiveNo }}</NTag>
                </NDescriptionsItem>
                <NDescriptionsItem label="归档状态">
                  <NBadge
                    :type="getStatusBadgeType(archiveInfo.archiveStatus)"
                    :value="ARCHIVE_STATUS_MAP[archiveInfo.archiveStatus].label"
                  />
                </NDescriptionsItem>
                <NDescriptionsItem label="归档方式">
                  <NTag
                    :color="{
                      color: ARCHIVE_TYPE_MAP[archiveInfo.archiveType].color + '20',
                      textColor: ARCHIVE_TYPE_MAP[archiveInfo.archiveType].color
                    }"
                    size="small"
                  >
                    {{ ARCHIVE_TYPE_MAP[archiveInfo.archiveType].label }}
                  </NTag>
                </NDescriptionsItem>
                <NDescriptionsItem label="归档日期">
                  {{ archiveInfo.archiveDate ? archiveInfo.archiveDate.substring(0, 10) : '-' }}
                </NDescriptionsItem>
                <NDescriptionsItem label="归档人">
                  <NSpace :size="4">
                    <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
                    <span>{{ archiveInfo.archivePerson }}</span>
                  </NSpace>
                </NDescriptionsItem>
                <NDescriptionsItem label="存放位置">
                  <NSpace :size="4">
                    <NIcon :component="LocationOutline" :size="14" aria-hidden="true" />
                    <span>{{ archiveInfo.archiveLocation || '-' }}</span>
                  </NSpace>
                </NDescriptionsItem>
                <NDescriptionsItem label="电子档案路径" :span="2">
                  <NInput v-if="archiveInfo.electronicPath" :value="archiveInfo.electronicPath" readonly size="small">
                    <template #prefix>
                      <NIcon :component="CloudUploadOutline" aria-hidden="true" />
                    </template>
                  </NInput>
                  <span v-else>-</span>
                </NDescriptionsItem>
                <NDescriptionsItem label="备注" :span="2">
                  {{ archiveInfo.remark || '-' }}
                </NDescriptionsItem>
              </NDescriptions>

              <!-- Tags Section -->
              <div v-if="archiveInfo.tags && archiveInfo.tags.length > 0" class="tags-section">
                <NDivider>标签</NDivider>
                <NSpace :size="8">
                  <NTooltip v-for="tag in archiveInfo.tags" :key="tag">
                    <!--
 20261105-chenweihua 触发元素必须放进 #trigger：原先 NTag 和提示文案平铺在默认插槽，
                         NTooltip 取不到 trigger，每渲染一个标签就抛一条
                         [naive/getFirstSlotVNode]: slot[trigger] is empty，并连带抛
                         [vueuc/follower]: slot[default] should have exactly one child，提示也弹不出来。
                         本文件的借阅日期（L719）、当前标签（L973）是同一种写法，修法一致。 
-->
                    <template #trigger>
                      <NTag type="info" size="small" closable @close="handleRemoveTag(tag)">
                        {{ tag }}
                      </NTag>
                    </template>
                    点击移除
                  </NTooltip>
                  <NButton v-if="editable" text type="primary" size="small" @click="openTagManagement">
                    <template #icon>
                      <NIcon :component="PricetagsOutline" :size="14" aria-hidden="true" />
                    </template>
                    管理标签
                  </NButton>
                </NSpace>
              </div>
            </div>

            <NEmpty v-else description="暂无档案信息" />
          </NCard>
        </NTabPane>

        <!-- Borrow Application Tab -->
        <NTabPane name="borrow-apply" tab="借用申请">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NButton
                v-if="editable && archiveInfo?.archiveStatus === 'archived'"
                type="primary"
                @click="openBorrowDrawer"
              >
                <template #icon>
                  <NIcon :component="BookOutline" aria-hidden="true" />
                </template>
                借用申请
              </NButton>
            </template>

            <!-- Current Borrowing Info -->
            <div v-if="activeBorrows.length > 0" class="active-borrows">
              <NAlert type="warning" :bordered="false" show-icon>
                <template #header>当前有 {{ activeBorrows.length }} 条借用记录</template>
                <template #default>
                  <NSpace vertical :size="12">
                    <div v-for="borrow in activeBorrows" :key="borrow.id" class="borrow-item">
                      <NSpace justify="space-between" align="center">
                        <NSpace :size="16">
                          <span class="borrow-label">{{ borrow.borrower }}</span>
                          <NTooltip>
                            <!-- 20261105-chenweihua 触发元素放进 #trigger，原因见 Tags 处注释 -->
                            <template #trigger>
                              <span class="borrow-date">应归还：{{ borrow.dueDate?.substring(0, 10) }}</span>
                            </template>
                            借用日期：{{ borrow.borrowDate?.substring(0, 10) }}
                          </NTooltip>
                        </NSpace>
                        <NSpace :size="8">
                          <NTag :type="BORROW_STATUS_MAP[borrow.status].type" size="small">
                            {{ BORROW_STATUS_MAP[borrow.status].label }}
                          </NTag>
                          <NButton v-if="editable" type="success" size="small" @click="handleReturn(borrow)">
                            归还
                          </NButton>
                        </NSpace>
                      </NSpace>
                    </div>
                  </NSpace>
                </template>
              </NAlert>
              <NDivider />
            </div>

            <!-- Borrow Application Form Info -->
            <div class="apply-info">
              <NAlert type="info" :bordered="false">
                <template #header>借用办理流程</template>
                <template #default>
                  <ul class="info-list">
                    <li>选择需要借用的档案材料</li>
                    <li>填写借用事由与预计归还日期</li>
                    <li>提交申请等待审批</li>
                    <li>审批通过后领取档案材料</li>
                  </ul>
                </template>
              </NAlert>
            </div>
          </NCard>
        </NTabPane>

        <!-- Borrow Records Tab -->
        <NTabPane name="borrow-records" tab="借用记录">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NTag type="info" size="small">共 {{ borrowRecords.length }} 条记录</NTag>
            </template>

            <NDataTable
              :columns="borrowColumns"
              :data="borrowRecords"
              :pagination="{ pageSize: 10 }"
              :row-key="(row: BorrowRecord) => row.id"
              size="small"
              striped
              :scroll-x="1000"
            />

            <NEmpty v-if="borrowRecords.length === 0" description="暂无借用记录" />
          </NCard>
        </NTabPane>

        <!-- Electronic Archive Tab -->
        <NTabPane name="electronic-archive" tab="电子档案">
          <NCard :bordered="false" class="content-card">
            <template #header-extra>
              <NButton v-if="archiveInfo?.electronicFileId" type="default" size="small" @click="handleDownloadFile">
                <template #icon>
                  <NIcon :component="DocumentAttachOutline" aria-hidden="true" />
                </template>
                下载 PDF
              </NButton>
            </template>

            <div class="electronic-archive-content">
              <!-- Search Section -->
              <div class="search-section">
                <NInputGroup>
                  <NInputGroupLabel>
                    <NIcon :component="SearchOutline" aria-hidden="true" />
                  </NInputGroupLabel>
                  <NInput
                    v-model:value="searchKeyword"
                    placeholder="在电子档案中搜索..."
                    clearable
                    @keyup.enter="handleSearch"
                  />
                  <NButton type="primary" @click="handleSearch">搜索</NButton>
                </NInputGroup>
              </div>

              <!-- Electronic Archive Preview -->
              <div v-if="archiveInfo?.electronicFileId" class="preview-section">
                <NCard title="电子档案预览" size="small" :bordered="false">
                  <template #header-extra>
                    <NTag type="success" size="small">
                      <template #icon>
                        <NIcon :component="CheckmarkCircleOutline" :size="14" aria-hidden="true" />
                      </template>
                      可用
                    </NTag>
                  </template>
                  <div class="preview-placeholder">
                    <NIcon :component="DocumentTextOutline" :size="64" aria-hidden="true" />
                    <p>电子档案 PDF 预览</p>
                    <p class="preview-hint">点击下载查看完整文档</p>
                  </div>
                </NCard>
              </div>

              <!-- Metadata Section -->
              <div v-if="archiveInfo" class="metadata-section">
                <NCard title="档案元数据" size="small" :bordered="false">
                  <NDescriptions :column="2" label-placement="left" size="small">
                    <NDescriptionsItem label="文件编号">
                      {{ archiveInfo.electronicFileId || '-' }}
                    </NDescriptionsItem>
                    <NDescriptionsItem label="文件大小">-</NDescriptionsItem>
                    <NDescriptionsItem label="页数">-</NDescriptionsItem>
                    <NDescriptionsItem label="最后修改时间">
                      {{ archiveInfo.archiveDate?.substring(0, 10) || '-' }}
                    </NDescriptionsItem>
                  </NDescriptions>
                </NCard>
              </div>

              <NEmpty v-if="!archiveInfo?.electronicFileId" description="暂无电子档案" />
            </div>
          </NCard>
        </NTabPane>
      </NTabs>
    </div>

    <!-- Borrow Drawer -->
    <NDrawer v-model:show="borrowDrawerVisible" :width="480" @close="handleCloseBorrowDrawer">
      <NDrawerContent title="借用申请" closable>
        <template #header>
          <div class="drawer-header">
            <NIcon :component="BookOutline" :size="20" aria-hidden="true" />
            <span style="margin-left: 8px">借用申请</span>
          </div>
        </template>

        <NForm
          ref="borrowFormRef"
          :model="borrowFormData"
          :rules="borrowFormRules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <NFormItem label="借用事由" path="borrowReason">
            <NInput
              v-model:value="borrowFormData.borrowReason"
              type="textarea"
              placeholder="请说明借用该档案的原因"
              :rows="4"
              maxlength="500"
              show-count
            />
          </NFormItem>

          <NFormItem label="预计归还日期" path="dueDate">
            <NDatePicker
              v-model:value="borrowFormData.dueDate"
              type="date"
              :is-date-disabled="(ts: number) => ts < dueDateRange[0] || ts > dueDateRange[1]"
              :formatted-value="borrowFormData.dueDate"
              placeholder="请选择归还日期（7-30 天内）"
              style="width: 100%"
            />
            <template #feedback>
              <span style="font-size: 12px; color: #909399">借用期限应为 7 至 30 天</span>
            </template>
          </NFormItem>

          <NFormItem label="联系电话" path="contactPhone">
            <NInput
              v-model:value="borrowFormData.contactPhone"
              placeholder="请输入联系电话"
              maxlength="11"
            >
              <template #prefix>
                <NIcon :component="PersonOutline" aria-hidden="true" />
              </template>
            </NInput>
          </NFormItem>

          <NFormItem label="备注">
            <NInput
              v-model:value="borrowFormData.remark"
              type="textarea"
              placeholder="补充说明（选填）"
              :rows="3"
              maxlength="200"
              show-count
            />
          </NFormItem>
        </NForm>

        <template #footer>
          <div class="drawer-footer">
            <NSpace justify="end">
              <NButton @click="handleCloseBorrowDrawer">取消</NButton>
              <NButton type="primary" @click="handleSubmitBorrow">提交</NButton>
            </NSpace>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- Tag Management Modal -->
    <NModal v-model:show="tagModalVisible" preset="card" title="标签管理" style="width: 480px" :bordered="false">
      <div class="tag-management">
        <NForm :model="tagFormData" label-placement="top">
          <NGrid :cols="3" :x-gap="12">
            <NGi :span="2">
              <NFormItem label="标签名称">
                <NInput v-model:value="tagFormData.name" placeholder="请输入标签名称" />
              </NFormItem>
            </NGi>
            <NGi>
              <NFormItem label="颜色">
                <NSelect
                  v-model:value="tagFormData.color"
                  :options="TAG_COLORS.map(c => ({ label: '', value: c }))"
                  style="width: 100%"
                >
                  <template #render-label>
                    <div
                      :style="{
                        width: '100%',
                        height: '24px',
                        backgroundColor: tagFormData.color,
                        borderRadius: '4px'
                      }"
                    />
                  </template>
                </NSelect>
              </NFormItem>
            </NGi>
          </NGrid>
          <NFormItem label="描述">
            <NInput v-model:value="tagFormData.description" placeholder="标签描述（选填）" />
          </NFormItem>
          <NButton type="primary" size="small" @click="handleAddTag">
            <template #icon>
              <NIcon :component="CreateOutline" aria-hidden="true" />
            </template>
            添加标签
          </NButton>
        </NForm>

        <NDivider />

        <div class="current-tags">
          <div class="tags-label">当前标签：</div>
          <NSpace v-if="currentTags.length > 0" :size="8">
            <NTooltip v-for="tag in currentTags" :key="tag">
              <!-- 20261105-chenweihua 触发元素放进 #trigger，原因见 Tags 处注释 -->
              <template #trigger>
                <NTag type="info" closable @close="handleRemoveTag(tag)">
                  {{ tag }}
                </NTag>
              </template>
              点击移除
            </NTooltip>
          </NSpace>
          <NEmpty v-else description="暂无标签" size="small" />
        </div>
      </div>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="tagModalVisible = false">关闭</NButton>
          <NButton
            type="primary"
            @click="
              emit('manageTags', currentTags);
              tagModalVisible = false;
            "
          >
            保存
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.contract-archive-tab {
  padding: 16px;
  background: var(--hover-bg-color);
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

.stat-card--electronic {
  background: linear-gradient(135deg, #f3e8ff 0%, #e9d5ff 100%);
  border-left: 3px solid #7c3aed;
}

.stat-card--physical {
  background: linear-gradient(135deg, #e6f7e9 0%, #d4edda 100%);
  border-left: 3px solid #67c23a;
}

.stat-card--pending {
  background: linear-gradient(135deg, #fff9e6 0%, #fff3cc 100%);
  border-left: 3px solid #e6a23c;
}

.stat-card--borrowing {
  background: linear-gradient(135deg, #fff0f0 0%, #ffe0e0 100%);
  border-left: 3px solid #f56c6c;
}

.stat-card--overdue {
  background: linear-gradient(135deg, #fee2e2 0%, #fecaca 100%);
  border-left: 3px solid #dc2626;
}

/* Tabs Container */
.tabs-container {
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  padding: 16px;
}

.content-card {
  margin-top: 16px;
  border-radius: 8px;
}

/* Archive Detail */
.archive-detail {
  padding: 8px 0;
}

.tags-section {
  margin-top: 16px;
}

/* Borrow Item */
.borrow-item {
  padding: 8px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  border: 1px solid var(--line-color);
}

.borrow-label {
  font-weight: 500;
}

.borrow-date {
  color: var(--text-2);
  font-size: 13px;
}

/* Apply Info */
.apply-info {
  margin-top: 16px;
}

.info-list {
  margin: 0;
  padding-left: 20px;
  line-height: 1.8;
  color: var(--text-2);
}

/* Search Section */
.search-section {
  margin-bottom: 16px;
}

.preview-section {
  margin-bottom: 16px;
}

.preview-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  border: 2px dashed #e0e0e0;
  color: var(--text-3);
}

.preview-placeholder p {
  margin: 8px 0 0;
}

.preview-hint {
  font-size: 12px;
  color: var(--text-4);
}

.metadata-section {
  margin-bottom: 16px;
}

/* Drawer Header */
.drawer-header {
  display: flex;
  align-items: center;
  font-weight: 600;
}

/* Drawer Footer */
.drawer-footer {
  padding: 16px;
  border-top: 1px solid var(--line-color);
}

/* Tag Management */
.tag-management {
  padding: 8px 0;
}

.current-tags {
  margin-top: 16px;
}

.tags-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 12px;
}

/* Deep styles */
:deep(.n-statistic .n-statistic-value) {
  font-size: 20px;
  font-weight: 600;
}

:deep(.n-tabs-tab) {
  font-size: 14px;
}

:deep(.n-descriptions-table) {
  font-size: 13px;
}

:deep(.n-descriptions-item-label) {
  width: 120px;
  background: var(--hover-bg-color);
}
</style>
