<script setup lang="ts">
/**
 * 服务工单组件 - ServiceWorkOrders.vue
 * @author chenweihua
 */
import { computed, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NForm,
  NFormItem,
  NIcon,
  NInput,
  NPagination,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  NText
} from 'naive-ui';
import type { DataTableColumns, PaginationProps, SelectBaseOption } from 'naive-ui';
import { createServiceWorkOrder, fetchServiceWorkOrders } from '@/service/api/modules/service';
import { getLocale } from '@/utils/format';
import type { ServiceWorkOrderDTO } from '../types';

const props = defineProps<Props>();

const emit = defineEmits<{
  workOrderCreate: [];
}>();

defineOptions({
  name: 'ServiceWorkOrders'
});

interface Props {
  serviceId?: string | number;
}

const loading = ref(false);
const submitting = ref(false);
const workOrderList = ref<ServiceWorkOrderDTO[]>([]);
const total = ref(0);
const drawerVisible = ref(false);
const detailVisible = ref(false);
const currentOrder = ref<ServiceWorkOrderDTO | null>(null);

// 抽屉宽度 - 页面宽度的80%
const drawerWidth = computed(() => {
  return `${Math.round(window.innerWidth * 0.8)}px`;
});

const pagination = ref<PaginationProps>({
  page: 1,
  pageSize: 10,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  onUpdatePage: (page: number) => {
    pagination.value.page = page;
    loadWorkOrders();
  },
  onUpdatePageSize: (pageSize: number) => {
    pagination.value.pageSize = pageSize;
    pagination.value.page = 1;
    loadWorkOrders();
  }
});

// 状态筛选
const statusFilter = ref<number | null>(null);
const statusOptions: SelectBaseOption[] = [
  { label: '全部状态', value: null },
  { label: '待处理', value: 0 },
  { label: '处理中', value: 1 },
  { label: '已完成', value: 2 },
  { label: '已取消', value: 3 }
];

// 优先级选项
const priorityOptions: SelectBaseOption[] = [
  { label: '低', value: 1 },
  { label: '中', value: 2 },
  { label: '高', value: 3 },
  { label: '紧急', value: 4 }
];

// 新建工单表单
const newOrderForm = ref({
  title: '',
  description: '',
  priority: 2
});

const columns: DataTableColumns<ServiceWorkOrderDTO> = [
  {
    title: '工单号',
    key: 'orderNo',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '标题',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: '服务名称',
    key: 'serviceName',
    width: 150,
    ellipsis: { tooltip: true }
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render(row) {
      const statusMap: Record<number, { type: 'default' | 'info' | 'success' | 'warning' | 'error'; label: string }> = {
        0: { type: 'warning', label: '待处理' },
        1: { type: 'info', label: '处理中' },
        2: { type: 'success', label: '已完成' },
        3: { type: 'default', label: '已取消' }
      };
      const status = statusMap[row.status ?? 0] || statusMap[0];
      return h(NTag, { type: status.type, size: 'small' }, { default: () => status.label });
    }
  },
  {
    title: '优先级',
    key: 'priority',
    width: 80,
    render(row) {
      const priorityMap: Record<number, { type: 'default' | 'info' | 'success' | 'warning' | 'error'; label: string }> =
        {
          1: { type: 'default', label: '低' },
          2: { type: 'info', label: '中' },
          3: { type: 'warning', label: '高' },
          4: { type: 'error', label: '紧急' }
        };
      const priority = priorityMap[row.priority ?? 2] || priorityMap[2];
      return h(NTag, { type: priority.type, size: 'small' }, { default: () => priority.label });
    }
  },
  {
    title: '创建人',
    key: 'createUserName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '创建时间',
    key: 'createTime',
    width: 160
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render(row) {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NButton,
          {
            size: 'small',
            type: 'primary',
            ghost: true,
            onClick: () => viewDetail(row)
          },
          { default: () => '详情' }
        )
      ]);
    }
  }
];

async function loadWorkOrders() {
  if (!props.serviceId) return;
  loading.value = true;
  try {
    const res = await fetchServiceWorkOrders({
      serviceId: props.serviceId,
      pageNo: pagination.value.page,
      pageSize: pagination.value.pageSize,
      status: statusFilter.value ?? undefined
    });
    if (res.data) {
      workOrderList.value = res.data.rows || [];
      total.value = res.data.total || 0;
    }
  } catch (error) {
    console.error('Failed to load work orders', error);
  } finally {
    loading.value = false;
  }
}

async function handleCreateWorkOrder() {
  if (!newOrderForm.value.title.trim() || !newOrderForm.value.description.trim()) {
    return;
  }
  submitting.value = true;
  try {
    await createServiceWorkOrder({
      serviceId: props.serviceId!,
      title: newOrderForm.value.title,
      description: newOrderForm.value.description,
      priority: newOrderForm.value.priority
    });
    drawerVisible.value = false;
    newOrderForm.value = { title: '', description: '', priority: 2 };
    loadWorkOrders();
    emit('workOrderCreate');
  } catch (error) {
    console.error('Failed to create work order', error);
  } finally {
    submitting.value = false;
  }
}

function viewDetail(order: ServiceWorkOrderDTO) {
  currentOrder.value = order;
  detailVisible.value = true;
}

function handleStatusChange(value: number | null) {
  statusFilter.value = value;
  pagination.value.page = 1;
  loadWorkOrders();
}

function formatDate(dateStr?: string) {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  return date.toLocaleDateString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function openCreateDrawer() {
  newOrderForm.value = { title: '', description: '', priority: 2 };
  drawerVisible.value = true;
}

onMounted(() => {
  loadWorkOrders();
});
</script>

<template>
  <div class="service-workorders">
    <!-- 操作栏 -->
    <div class="workorder-toolbar">
      <NSpace align="center">
        <NText>状态筛选：</NText>
        <NSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          style="width: 120px"
          placeholder="选择状态"
          clearable
          @update:value="handleStatusChange"
        />
      </NSpace>
      <NButton type="primary" @click="openCreateDrawer">
        <template #icon>
          <NIcon aria-hidden="true"><i class="i-material-symbols-add" /></NIcon>
        </template>
        新建工单
      </NButton>
    </div>

    <!-- 工单列表 -->
    <div class="workorder-list">
      <NSpin :show="loading">
        <NDataTable
          v-if="workOrderList.length > 0"
          :columns="columns"
          :data="workOrderList"
          :pagination="false"
          :row-key="(row: ServiceWorkOrderDTO) => row.id"
          striped
        />
        <NEmpty v-else description="暂无工单" />
      </NSpin>
    </div>

    <!-- 分页 -->
    <div v-if="total > 0" class="workorder-pagination">
      <NPagination
        v-model:page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :page-sizes="[10, 20, 50]"
        :item-count="total"
        show-size-picker
        show-quick-jumper
        @update:page="
          (page: number) => {
            pagination.page = page;
            loadWorkOrders();
          }
        "
        @update:page-size="
          (pageSize: number) => {
            pagination.pageSize = pageSize;
            loadWorkOrders();
          }
        "
      />
    </div>

    <!-- 新建工单抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="500" placement="right">
      <NDrawerContent title="新建服务工单" closable>
        <NForm :model="newOrderForm" label-placement="top">
          <NFormItem label="工单标题" required>
            <NInput v-model:value="newOrderForm.title" placeholder="请输入工单标题" :maxlength="100" show-count />
          </NFormItem>
          <NFormItem label="优先级">
            <NSelect v-model:value="newOrderForm.priority" :options="priorityOptions" placeholder="选择优先级" />
          </NFormItem>
          <NFormItem label="工单描述" required>
            <NInput
              v-model:value="newOrderForm.description"
              type="textarea"
              placeholder="请详细描述您的问题..."
              :rows="6"
              :maxlength="1000"
              show-count
            />
          </NFormItem>
        </NForm>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="drawerVisible = false">取消</NButton>
            <NButton
              type="primary"
              :loading="submitting"
              :disabled="!newOrderForm.title.trim() || !newOrderForm.description.trim()"
              @click="handleCreateWorkOrder"
            >
              提交
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 工单详情抽屉 -->
    <NDrawer v-model:show="detailVisible" :width="drawerWidth" placement="right">
      <NDrawerContent v-if="currentOrder" title="工单详情" closable>
        <div class="order-detail">
          <div class="detail-section">
            <div class="section-title">基本信息</div>
            <div class="detail-grid">
              <div class="detail-item">
                <span class="label">工单号：</span>
                <span class="value">{{ currentOrder.orderNo || '-' }}</span>
              </div>
              <div class="detail-item">
                <span class="label">状态：</span>
                <NTag
                  :type="currentOrder.status === 2 ? 'success' : currentOrder.status === 1 ? 'info' : 'warning'"
                  size="small"
                >
                  {{ currentOrder.statusName || ['待处理', '处理中', '已完成', '已取消'][currentOrder.status ?? 0] }}
                </NTag>
              </div>
              <div class="detail-item">
                <span class="label">优先级：</span>
                <NTag
                  :type="currentOrder.priority === 4 ? 'error' : currentOrder.priority === 3 ? 'warning' : 'info'"
                  size="small"
                >
                  {{ currentOrder.priorityName || ['低', '中', '高', '紧急'][currentOrder.priority ?? 2] }}
                </NTag>
              </div>
              <div class="detail-item">
                <span class="label">创建人：</span>
                <span class="value">{{ currentOrder.createUserName || '-' }}</span>
              </div>
            </div>
          </div>

          <div class="detail-section">
            <div class="section-title">关联服务</div>
            <div class="detail-grid">
              <div class="detail-item full-width">
                <span class="label">服务名称：</span>
                <span class="value">{{ currentOrder.serviceName || '-' }}</span>
              </div>
            </div>
          </div>

          <div class="detail-section">
            <div class="section-title">工单内容</div>
            <div class="detail-content">
              <div class="content-title">{{ currentOrder.title }}</div>
              <div class="content-desc">{{ currentOrder.description }}</div>
            </div>
          </div>

          <div class="detail-section">
            <div class="section-title">时间信息</div>
            <div class="detail-grid">
              <div class="detail-item">
                <span class="label">创建时间：</span>
                <span class="value">{{ formatDate(currentOrder.createTime) }}</span>
              </div>
              <div class="detail-item">
                <span class="label">更新时间：</span>
                <span class="value">{{ formatDate(currentOrder.updateTime) }}</span>
              </div>
              <div class="detail-item">
                <span class="label">完成时间：</span>
                <span class="value">{{ formatDate(currentOrder.finishTime) }}</span>
              </div>
            </div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped lang="scss">
.service-workorders {
  padding: 16px 0;
}

.workorder-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding: 12px 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.workorder-list {
  min-height: 200px;
}

.workorder-pagination {
  margin-top: 16px;
  display: flex;
  justify-content: flex-end;
}

.order-detail {
  .detail-section {
    margin-bottom: 24px;

    .section-title {
      font-size: 16px;
      font-weight: 600;
      color: var(--text-1);
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--line-color);
    }

    .detail-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;

      .detail-item {
        display: flex;
        align-items: center;
        gap: 8px;

        &.full-width {
          grid-column: span 2;
        }

        .label {
          color: var(--text-2);
          font-size: 14px;
          flex-shrink: 0;
        }

        .value {
          color: var(--text-1);
          font-size: 14px;
        }
      }
    }

    .detail-content {
      padding: 12px;
      background: var(--hover-bg-color);
      border-radius: 8px;

      .content-title {
        font-weight: 600;
        font-size: 15px;
        color: var(--text-1);
        margin-bottom: 8px;
      }

      .content-desc {
        font-size: 14px;
        color: var(--text-2);
        line-height: 1.6;
        white-space: pre-wrap;
      }
    }
  }
}
</style>
