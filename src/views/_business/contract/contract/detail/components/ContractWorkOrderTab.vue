<script setup lang="ts">
/**
 * 合同工单管理 Tab 组件
 *
 * 功能说明：
 * 1. 工单列表 - 分页展示关联工单
 * 2. 新建工单 - 抽屉表单：类型、描述、优先级、期望处理时间
 * 3. 工单处理 - 接单、处理中、已完成、已关闭
 * 4. 工单评论 - 评论列表
 * 5. 满意度评价 - 星级评分 + 评价内容
 * 6. SLA超时预警 - 超时标签高亮
 */
import { computed, h, ref } from 'vue';
import {
  NAlert,
  NAvatar,
  NButton,
  NButtonGroup,
  NCard,
  NDataTable,
  NDatePicker,
  NDivider,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NInputGroup,
  NInputGroupLabel,
  NPagination,
  NPopconfirm,
  NRate,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import type {
  WorkOrderComment,
  WorkOrderFormData,
  WorkOrderItem,
  WorkOrderPriority,
  WorkOrderStatus
} from '../../types';
import { WORK_ORDER_PRIORITY_MAP, WORK_ORDER_STATUS_MAP, WORK_ORDER_TYPE_OPTIONS } from '../../types';

const props = withDefaults(defineProps<Props>(), {
  list: () => [],
  loading: false,
  total: 0,
  canCreate: true
});

const emit = defineEmits<{
  (e: 'reload'): void;
  (e: 'create', data: WorkOrderFormData): void;
  (e: 'process', item: WorkOrderItem, action: 'accept' | 'handle' | 'complete' | 'close'): void;
  (e: 'comment', workOrderId: string, content: string): void;
  (e: 'rate', workOrderId: string, score: number, comment?: string): void;
  (e: 'view', item: WorkOrderItem): void;
}>();

/** ========== 优先级选项 ========== */

const PRIORITY_OPTIONS: Array<{
  label: string;
  value: WorkOrderPriority;
  type: 'default' | 'info' | 'warning' | 'error';
}> = [
  { label: '低', value: 'low', type: 'default' },
  { label: '中', value: 'medium', type: 'info' },
  { label: '高', value: 'high', type: 'warning' },
  { label: '紧急', value: 'urgent', type: 'error' }
];

/** ========== Props & Emits ========== */

interface Props {
  /** 合同ID */
  contractId: string;
  /** 工单列表数据 */
  list: WorkOrderItem[];
  /** 加载状态 */
  loading?: boolean;
  /** 总数 */
  total?: number;
  /** 是否可新建工单 */
  canCreate?: boolean;
}

/** ========== 状态 ========== */

const message = useMessage();

/** 抽屉状态 */
const drawerVisible = ref(false);
const drawerTitle = ref('新建工单');

/** 当前查看/处理的工单 */
const currentWorkOrder = ref<WorkOrderItem | null>(null);

/** 评论列表 */
const commentList = ref<WorkOrderComment[]>([]);
const commentLoading = ref(false);
const newComment = ref('');

/** 评价弹窗 */
const rateDrawerVisible = ref(false);
const rateScore = ref(5);
const rateComment = ref('');

/** 表单数据 */
const formData = ref<WorkOrderFormData>({
  type: 'consult',
  title: '',
  description: '',
  priority: 'medium',
  expectTime: undefined
});

const formRef = ref();
const formRules = {
  title: { required: true, message: '请输入工单标题', trigger: 'blur' }
};

/** 分页 */
const page = ref(1);
const pageSize = ref(10);

/** 状态筛选 */
const statusFilter = ref<WorkOrderStatus | 'all'>('all');

/** 筛选后的列表 */
const filteredList = computed(() => {
  if (statusFilter.value === 'all') {
    return props.list;
  }
  return props.list.filter(item => item.status === statusFilter.value);
});

/** 统计数据 */
const statistics = computed(() => {
  const total = props.list.length;
  const processing = props.list.filter(item => ['assigned', 'processing'].includes(item.status)).length;
  const completed = props.list.filter(item => item.status === 'completed').length;
  const closed = props.list.filter(item => ['closed', 'cancelled'].includes(item.status)).length;
  return { total, processing, completed, closed };
});

/** ========== 表格列定义 ========== */

const columns: DataTableColumns<WorkOrderItem> = [
  {
    title: '工单编号',
    key: 'id',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      return h('span', { class: 'work-order-id' }, `${row.id.substring(0, 8)}...`);
    }
  },
  {
    title: '标题',
    key: 'title',
    width: 180,
    ellipsis: { tooltip: true }
  },
  {
    title: '类型',
    key: 'typeName',
    width: 80,
    align: 'center'
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    align: 'center',
    render(row) {
      const status = WORK_ORDER_STATUS_MAP[row.status];
      return h(
        NTag,
        {
          type: status.type,
          size: 'small',
          round: true,
          bordered: false
        },
        { default: () => status.label }
      );
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    align: 'center',
    render(row) {
      const priority = WORK_ORDER_PRIORITY_MAP[row.priority];
      return h(
        NTag,
        {
          type: priority.type,
          size: 'small',
          round: true,
          bordered: false
        },
        { default: () => priority.label }
      );
    }
  },
  {
    title: '处理人',
    key: 'handlerName',
    width: 100,
    align: 'center',
    render(row) {
      if (row.handlerName) {
        return h(
          NSpace,
          { size: 'small', align: 'center' },
          {
            default: () => [
              h(
                NAvatar,
                { size: 'small', src: row.handlerAvatar, round: true },
                {
                  default: () => h(NIcon, { component: PersonOutline, size: 14 })
                }
              ),
              h('span', {}, row.handlerName)
            ]
          }
        );
      }
      return h(NText, { depth: 3 }, { default: () => '待分配' });
    }
  },
  {
    title: '期望时间',
    key: 'expectTime',
    width: 120,
    render(row) {
      if (!row.expectTime) return '-';
      const time = row.expectTime.substring(0, 16);
      if (row.slaOverdue) {
        return h(
          NSpace,
          { size: 'small', align: 'center' },
          {
            default: () => [
              h(NIcon, { component: AlertCircleOutline, color: '#f56c6c', size: 14 }),
              h('span', { class: 'sla-overdue' }, time)
            ]
          }
        );
      }
      return time;
    }
  },
  {
    title: 'SLA',
    key: 'slaOverdue',
    width: 80,
    align: 'center',
    render(row) {
      if (row.slaOverdue) {
        return h(NTag, { type: 'error', size: 'small' }, { default: () => '已超时' });
      }
      return h(NText, { depth: 3 }, { default: () => '-' });
    }
  },
  {
    title: '评论',
    key: 'commentCount',
    width: 70,
    align: 'center',
    render(row) {
      return h(
        NSpace,
        { size: 'small', align: 'center' },
        {
          default: () => [
            h(NIcon, { component: ChatbubbleOutline, size: 14, depth: 3 }),
            h('span', { depth: 3 }, row.commentCount || 0)
          ]
        }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 180,
    fixed: 'right',
    render(row) {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => {
            const actions: Array<ReturnType<typeof h>> = [];

            actions.push(
              h(
                NButton,
                {
                  size: 'small',
                  type: 'info',
                  text: true,
                  onClick: () => handleViewDetail(row)
                },
                { default: () => '查看' }
              )
            );

            if (row.status === 'assigned') {
              actions.push(
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'success',
                    text: true,
                    onClick: () => handleProcess(row, 'accept')
                  },
                  { default: () => '接单' }
                )
              );
            }

            if (row.status === 'processing') {
              actions.push(
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'warning',
                    text: true,
                    onClick: () => handleProcess(row, 'complete')
                  },
                  { default: () => '完成' }
                )
              );
            }

            if (row.status === 'completed' && !row.satisfactionScore) {
              actions.push(
                h(
                  NButton,
                  {
                    size: 'small',
                    type: 'primary',
                    text: true,
                    onClick: () => handleOpenRate(row)
                  },
                  { default: () => '评价' }
                )
              );
            }

            if (!['closed', 'cancelled', 'completed'].includes(row.status)) {
              actions.push(
                h(
                  NPopconfirm,
                  {
                    onPositiveClick: () => handleProcess(row, 'close')
                  },
                  {
                    trigger: () => h(NButton, { size: 'small', type: 'error', text: true }, { default: () => '关闭' }),
                    default: () => '确定关闭该工单？'
                  }
                )
              );
            }

            return actions;
          }
        }
      );
    }
  }
];

/** ========== 方法 ========== */

/** 打开新建工单抽屉 */
function handleOpenCreate() {
  drawerTitle.value = '新建工单';
  currentWorkOrder.value = null;
  formData.value = {
    type: 'consult',
    title: '',
    description: '',
    priority: 'medium',
    expectTime: undefined
  };
  drawerVisible.value = true;
}

/** 查看工单详情 */
function handleViewDetail(item: WorkOrderItem) {
  currentWorkOrder.value = item;
  drawerTitle.value = '工单详情';
  loadComments(item.id);
  drawerVisible.value = true;
}

/** 工单处理 */
function handleProcess(item: WorkOrderItem, action: 'accept' | 'handle' | 'complete' | 'close') {
  emit('process', item, action);
}

/** 打开评价抽屉 */
function handleOpenRate(item: WorkOrderItem) {
  currentWorkOrder.value = item;
  rateScore.value = 5;
  rateComment.value = '';
  rateDrawerVisible.value = true;
}

/** 提交评价 */
function handleSubmitRate() {
  if (!currentWorkOrder.value) return;
  emit('rate', currentWorkOrder.value.id, rateScore.value, rateComment.value);
  rateDrawerVisible.value = false;
  message.success('评价成功');
}

/** 加载评论 */
async function loadComments(workOrderId: string) {
  commentLoading.value = true;
  try {
    // TODO: 调用API获取评论列表
    // const res = await fetchWorkOrderComments(workOrderId);
    // commentList.value = res.data || [];
    commentList.value = [
      {
        id: '1',
        workOrderId,
        content: '工单已收到，正在处理中。',
        userId: 1,
        userName: '张三',
        userAvatar: '',
        createTime: '2026-04-25 10:30:00'
      },
      {
        id: '2',
        workOrderId,
        content: '问题已定位，预计今天内解决。',
        userId: 2,
        userName: '李四',
        userAvatar: '',
        createTime: '2026-04-25 11:00:00'
      }
    ];
  } catch {
    message.error('加载评论失败');
  } finally {
    commentLoading.value = false;
  }
}

/** 提交评论 */
function handleSubmitComment() {
  if (!currentWorkOrder.value || !newComment.value.trim()) return;
  emit('comment', currentWorkOrder.value.id, newComment.value.trim());
  newComment.value = '';
  loadComments(currentWorkOrder.value.id);
}

/** 提交新建工单 */
function handleSubmitForm() {
  formRef.value?.validate((errors: unknown) => {
    if (errors) return;
    emit('create', { ...formData.value });
    drawerVisible.value = false;
    message.success('工单创建成功');
  });
}

/** 分页变化 */
function handlePageChange(newPage: number) {
  page.value = newPage;
  emit('reload');
}

/** 状态筛选变化 */
function handleStatusFilterChange(value: WorkOrderStatus | 'all') {
  statusFilter.value = value;
  page.value = 1;
}
</script>

<template>
  <NCard title="工单管理" :bordered="false" class="work-order-tab">
    <template #header-extra>
      <NButton v-if="canCreate" size="small" type="primary" @click="handleOpenCreate">
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        新建工单
      </NButton>
    </template>

    <!-- 统计数据卡片 -->
    <div class="stats-row">
      <div class="stat-item stat-total">
        <NIcon :component="DocumentTextOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.total }}</span>
          <span class="stat-label">工单总数</span>
        </div>
      </div>
      <div class="stat-item stat-processing">
        <NIcon :component="TimeOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.processing }}</span>
          <span class="stat-label">处理中</span>
        </div>
      </div>
      <div class="stat-item stat-completed">
        <NIcon :component="CheckmarkCircleOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.completed }}</span>
          <span class="stat-label">已完成</span>
        </div>
      </div>
      <div class="stat-item stat-closed">
        <NIcon :component="CloseCircleOutline" size="24" aria-hidden="true" />
        <div class="stat-info">
          <span class="stat-value">{{ statistics.closed }}</span>
          <span class="stat-label">已关闭</span>
        </div>
      </div>
    </div>

    <!-- 操作栏 -->
    <div class="action-bar">
      <NSpace>
        <NButtonGroup size="small">
          <NButton :type="statusFilter === 'all' ? 'primary' : 'default'" @click="handleStatusFilterChange('all')">
            全部
          </NButton>
          <NButton
            :type="statusFilter === 'processing' ? 'primary' : 'default'"
            @click="handleStatusFilterChange('processing')"
          >
            处理中
          </NButton>
          <NButton
            :type="statusFilter === 'completed' ? 'primary' : 'default'"
            @click="handleStatusFilterChange('completed')"
          >
            已完成
          </NButton>
          <NButton
            :type="statusFilter === 'closed' ? 'primary' : 'default'"
            @click="handleStatusFilterChange('closed')"
          >
            已关闭
          </NButton>
        </NButtonGroup>
      </NSpace>
    </div>

    <!-- 工单列表 -->
    <NSpin :show="loading">
      <NDataTable
        :columns="columns"
        :data="filteredList"
        :pagination="false"
        :row-key="(row: WorkOrderItem) => row.id"
        size="small"
        striped
        :scroll-x="1000"
      />

      <NEmpty v-if="filteredList.length === 0 && !loading" description="暂无工单数据" />

      <!-- 分页 -->
      <div v-if="filteredList.length > 0" class="pagination-wrapper">
        <NPagination
          v-model:page="page"
          :page-size="pageSize"
          :page-sizes="[10, 20, 50]"
          :total="total"
          show-quick-jumper
          show-size-picker
          @update:page="handlePageChange"
          @update:page-size="emit('reload')"
        />
      </div>
    </NSpin>

    <!-- 工单详情/新建抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="560" placement="right">
      <NDrawerContent :title="drawerTitle" closable>
        <!-- 底部操作区：具名插槽必须是 NDrawerContent 的直接子节点，不可嵌在 v-if 模板内 -->
        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton v-if="!currentWorkOrder" type="primary" @click="handleSubmitForm">提交工单</NButton>
          </NSpace>
        </template>
        <!-- 新建工单表单 -->
        <template v-if="!currentWorkOrder">
          <NForm ref="formRef" :model="formData" :rules="formRules" label-placement="top">
            <NFormItem label="工单类型" path="type">
              <NSelect v-model:value="formData.type" :options="WORK_ORDER_TYPE_OPTIONS" placeholder="请选择工单类型" />
            </NFormItem>

            <NFormItem label="工单标题" path="title">
              <NInput v-model:value="formData.title" placeholder="请输入工单标题" maxlength="100" show-count />
            </NFormItem>

            <NFormItem label="工单描述" path="description">
              <NInput
                v-model:value="formData.description"
                type="textarea"
                placeholder="请详细描述工单内容"
                :rows="4"
                maxlength="500"
                show-count
              />
            </NFormItem>

            <NFormItem label="优先级" path="priority">
              <NButtonGroup size="small">
                <NButton
                  v-for="opt in PRIORITY_OPTIONS"
                  :key="opt.value"
                  :type="formData.priority === opt.value ? opt.type : 'default'"
                  @click="formData.priority = opt.value"
                >
                  {{ opt.label }}
                </NButton>
              </NButtonGroup>
            </NFormItem>

            <NFormItem label="期望处理时间" path="expectTime">
              <NDatePicker
                v-model:value="formData.expectTime"
                type="datetime"
                clearable
                placeholder="选择期望处理时间"
                style="width: 100%"
              />
            </NFormItem>
          </NForm>
        </template>

        <!-- 工单详情 -->
        <template v-else>
          <NAlert v-if="currentWorkOrder.slaOverdue" type="error" class="sla-alert">
            <template #icon>
              <NIcon :component="AlertCircleOutline" aria-hidden="true" />
            </template>
            此工单已超过SLA约定时间，请尽快处理！
          </NAlert>

          <NDivider>基本信息</NDivider>

          <div class="detail-info">
            <div class="detail-row">
              <span class="detail-label">工单编号：</span>
              <span class="detail-value">{{ currentWorkOrder.id }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">工单类型：</span>
              <span class="detail-value">{{ currentWorkOrder.typeName }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">工单状态：</span>
              <NTag :type="WORK_ORDER_STATUS_MAP[currentWorkOrder.status].type" size="small">
                {{ currentWorkOrder.statusName }}
              </NTag>
            </div>
            <div class="detail-row">
              <span class="detail-label">优先级：</span>
              <NTag :type="WORK_ORDER_PRIORITY_MAP[currentWorkOrder.priority].type" size="small">
                {{ currentWorkOrder.priorityName }}
              </NTag>
            </div>
            <div class="detail-row">
              <span class="detail-label">期望时间：</span>
              <span class="detail-value" :class="{ 'sla-overdue': currentWorkOrder.slaOverdue }">
                {{ currentWorkOrder.expectTime || '-' }}
              </span>
            </div>
            <div class="detail-row">
              <span class="detail-label">处理人：</span>
              <span class="detail-value">{{ currentWorkOrder.handlerName || '待分配' }}</span>
            </div>
            <div class="detail-row">
              <span class="detail-label">创建时间：</span>
              <span class="detail-value">{{ currentWorkOrder.createTime || '-' }}</span>
            </div>
          </div>

          <NDivider>工单描述</NDivider>
          <div class="detail-description">
            {{ currentWorkOrder.description || '暂无描述' }}
          </div>

          <!-- 满意度评价 -->
          <template v-if="currentWorkOrder.satisfactionScore">
            <NDivider>满意度评价</NDivider>
            <div class="satisfaction-info">
              <NRate :value="currentWorkOrder.satisfactionScore" readonly />
              <div v-if="currentWorkOrder.satisfactionComment" class="satisfaction-comment">
                {{ currentWorkOrder.satisfactionComment }}
              </div>
            </div>
          </template>

          <!-- 评论列表 -->
          <NDivider>
            <NSpace align="center">
              <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
              <span>评论 ({{ commentList.length }})</span>
            </NSpace>
          </NDivider>

          <NSpin :show="commentLoading">
            <div class="comment-list">
              <div v-for="comment in commentList" :key="comment.id" class="comment-item">
                <NAvatar :size="32" round src="{comment.userAvatar}">
                  {{ comment.userName?.charAt(0) }}
                </NAvatar>
                <div class="comment-content">
                  <div class="comment-header">
                    <span class="comment-user">{{ comment.userName }}</span>
                    <span class="comment-time">{{ comment.createTime }}</span>
                  </div>
                  <div class="comment-text">{{ comment.content }}</div>
                </div>
              </div>

              <NEmpty v-if="commentList.length === 0" description="暂无评论" size="small" />
            </div>
          </NSpin>

          <!-- 发表评论 -->
          <div class="comment-input">
            <NInputGroup>
              <NInput v-model:value="newComment" placeholder="输入评论内容..." @keydown.enter="handleSubmitComment" />
              <NButton type="primary" @click="handleSubmitComment">
                <template #icon>
                  <NIcon :component="SendOutline" aria-hidden="true" />
                </template>
              </NButton>
            </NInputGroup>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 评价抽屉 -->
    <NDrawer v-model:show="rateDrawerVisible" :width="400" placement="right">
      <NDrawerContent title="满意度评价" closable>
        <div class="rate-form">
          <div class="rate-score-label">
            <NIcon :component="StarOutline" size="20" aria-hidden="true" />
            <span>请对本次服务评分</span>
          </div>
          <NRate v-model:value="rateScore" />
          <div class="rate-score-hint">
            {{ ['', '非常不满意', '不满意', '一般', '满意', '非常满意'][rateScore] }}
          </div>

          <NDivider />

          <NInput
            v-model:value="rateComment"
            type="textarea"
            placeholder="请输入评价内容（选填）"
            :rows="4"
            maxlength="200"
            show-count
          />
        </div>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="rateDrawerVisible = false">取消</NButton>
            <NButton type="primary" @click="handleSubmitRate">提交评价</NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
  </NCard>
</template>

<style scoped>
.work-order-tab {
  margin-top: 16px;
}

.stats-row {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
}

.stat-item {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px;
  border-radius: 8px;
  background: var(--surface-bg-color);
}

.stat-item .n-icon {
  color: #666;
}

.stat-info {
  display: flex;
  flex-direction: column;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: #333;
}

.stat-label {
  font-size: 13px;
  color: #999;
}

.stat-total {
  background: linear-gradient(135deg, #e6f7ff 0%, #bae7ff 100%);
}
.stat-total .n-icon {
  color: #1890ff;
}

.stat-processing {
  background: linear-gradient(135deg, #fff7e6 0%, #ffd591 100%);
}
.stat-processing .n-icon {
  color: #fa8c16;
}

.stat-completed {
  background: linear-gradient(135deg, #f6ffed 0%, #b7eb8f 100%);
}
.stat-completed .n-icon {
  color: #52c41a;
}

.stat-closed {
  background: linear-gradient(135deg, #f5f5f5 0%, #d9d9d9 100%);
}
.stat-closed .n-icon {
  color: #8c8c8c;
}

.action-bar {
  margin-bottom: 16px;
}

.pagination-wrapper {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}

.work-order-id {
  font-family: monospace;
  color: #666;
}

.sla-overdue {
  color: #f56c6c;
}

.sla-alert {
  margin-bottom: 16px;
}

.detail-info {
  padding: 0 8px;
}

.detail-row {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}

.detail-label {
  width: 90px;
  color: #999;
  font-size: 14px;
}

.detail-value {
  flex: 1;
  color: #333;
  font-size: 14px;
}

.detail-description {
  padding: 12px;
  background: var(--surface-bg-color);
  border-radius: 6px;
  color: #666;
  line-height: 1.6;
  white-space: pre-wrap;
}

.satisfaction-info {
  text-align: center;
}

.satisfaction-info .n-rate {
  justify-content: center;
  margin-bottom: 8px;
}

.satisfaction-comment {
  color: #666;
  font-size: 14px;
  line-height: 1.6;
}

.comment-list {
  max-height: 300px;
  overflow-y: auto;
}

.comment-item {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.comment-content {
  flex: 1;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.comment-user {
  font-weight: 500;
  color: #333;
  font-size: 14px;
}

.comment-time {
  font-size: 12px;
  color: #999;
}

.comment-text {
  color: #666;
  font-size: 14px;
  line-height: 1.5;
}

.comment-input {
  margin-top: 16px;
}

.rate-form {
  padding: 16px 0;
}

.rate-score-label {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: #333;
  font-size: 14px;
}

.rate-score-hint {
  text-align: center;
  color: #666;
  font-size: 14px;
  margin-top: 8px;
}

:deep(.n-card-header) {
  padding-bottom: 8px;
}
</style>
