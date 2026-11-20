<script setup lang="ts">
/**
 * CRM公海池页面
 * @author chenweihua
 * @date 2026-04-22
 */
import { defineOptions } from 'vue';
import { computed, h, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NIcon,
  NInput,
  NModal,
  NSelect,
  NSpace,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchPublicPoolCustomers, grabCustomer } from '../api';
import { CrmIndustryOptions, type CrmPublicPoolCustomer } from '../types';

defineOptions({ name: 'CrmPublicPool' });

const message = useMessage();

// ==================== 状态定义 ====================

const loading = ref(false);
const grabbing = ref(false);
const dataList = ref<CrmPublicPoolCustomer[]>([]);
const total = ref(0);
const selectedRowKeys = ref<string[]>([]);

const pagination = ref({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 30, 50],
  showSizePicker: true,
  showQuickJumper: true
});

// 搜索筛选
const searchKeyword = ref('');
const filterIndustry = ref<string | null>(null);

// 计算属性 - 替换模板中的filter方法调用
const longTimeNoFollowCount = computed(() => dataList.value.filter(c => c.daysInPool > 30).length);
const filterCity = ref<string | null>(null);

// ==================== 表格列定义 ====================

const columns: DataTableColumns<CrmPublicPoolCustomer> = [
  {
    type: 'selection',
    width: 50,
    fixed: 'left'
  },
  {
    title: '客户名称',
    key: 'customerName',
    width: 200,
    fixed: 'left',
    ellipsis: { tooltip: true },
    render(row) {
      return h(
        'div',
        {
          style: { display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }
        },
        [
          h(
            NAvatar,
            {
              size: 'small',
              round: true,
              style: { backgroundColor: '#94a3b8', flexShrink: 0 }
            },
            { default: () => row.customerName.charAt(0) }
          ),
          h(
            'span',
            {
              style: {
                flex: 1,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap'
              }
            },
            row.customerName
          )
        ]
      );
    }
  },
  {
    title: '联系人',
    key: 'contactName',
    width: 100
  },
  {
    title: '联系电话',
    key: 'contactPhone',
    width: 130
  },
  {
    title: '行业',
    key: 'industry',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '城市',
    key: 'city',
    width: 80
  },
  {
    title: '来源',
    key: 'source',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '跟进次数',
    key: 'followCount',
    width: 90,
    align: 'center'
  },
  {
    title: '最近跟进',
    key: 'lastFollowTime',
    width: 120,
    render(row) {
      return row.lastFollowTime ? row.lastFollowTime.substring(0, 10) : '-';
    }
  },
  {
    title: '进入公海',
    key: 'intoPoolTime',
    width: 120,
    render(row) {
      return row.intoPoolTime ? row.intoPoolTime.substring(0, 10) : '-';
    }
  },
  {
    title: '公海天数',
    key: 'daysInPool',
    width: 90,
    align: 'center',
    render(row) {
      const color = row.daysInPool > 30 ? '#ef4444' : row.daysInPool > 15 ? '#f59e0b' : '#22c55e';
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: { backgroundColor: `${color}15`, color }
        },
        { default: () => `${row.daysInPool}天` }
      );
    }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render(row) {
      return h(
        NButton,
        {
          size: 'small',
          type: 'primary',
          onClick: () => handleGrab(row)
        },
        { default: () => '抢取' }
      );
    }
  }
];

// ==================== 数据加载 ====================

async function loadData() {
  loading.value = true;
  try {
    const params = {
      pageNo: pagination.value.page as number,
      pageSize: pagination.value.pageSize as number,
      keyword: searchKeyword.value || undefined,
      industry: filterIndustry.value || undefined,
      city: filterCity.value || undefined
    };
    const res = await fetchPublicPoolCustomers(params);
    dataList.value = res.data.rows || [];
    total.value = res.data.total || 0;
  } catch {
    message.error('加载公海池列表失败');
  } finally {
    loading.value = false;
  }
}

// ==================== 操作 ====================

async function handleGrab(row: CrmPublicPoolCustomer) {
  grabbing.value = true;
  try {
    await grabCustomer(row.id);
    message.success(`成功抢取客户"${row.customerName}"`);
    loadData();
  } catch {
    message.error('抢取失败');
  } finally {
    grabbing.value = false;
  }
}

async function handleBatchGrab() {
  if (selectedRowKeys.value.length === 0) {
    message.warning('请先选择要抢取的客户');
    return;
  }

  grabbing.value = true;
  let successCount = 0;
  try {
    for (const id of selectedRowKeys.value) {
      await grabCustomer(id);
      successCount++;
    }
    message.success(`成功抢取${successCount}个客户`);
    selectedRowKeys.value = [];
    loadData();
  } catch {
    message.error('批量抢取失败');
  } finally {
    grabbing.value = false;
  }
}

function handleSearch() {
  pagination.value.page = 1;
  loadData();
}

function handleReset() {
  searchKeyword.value = '';
  filterIndustry.value = null;
  filterCity.value = null;
  pagination.value.page = 1;
  loadData();
}

// ==================== 生命周期 ====================

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="public-pool-container">
    <div class="!p-0">
      <!-- 页面标题 -->
      <div class="mb-4">
        <h1 class="text-xl text-gray-800 font-bold">
          公海池
          <span class="ml-2 text-sm text-gray-500 font-normal">公海池中的客户可以自由抢取，抢完即止</span>
        </h1>
      </div>

      <!-- 统计卡片 -->
      <div class="grid grid-cols-4 mb-4 gap-4">
        <NCard size="small" class="!border-l-4 !border-l-blue-500">
          <div class="text-xs text-gray-500">公海客户总数</div>
          <div class="text-2xl text-blue-600 font-bold">{{ total }}</div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-orange-500">
          <div class="text-xs text-gray-500">长期未跟进</div>
          <div class="text-2xl text-orange-600 font-bold">
            {{ longTimeNoFollowCount }}
          </div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-green-500">
          <div class="text-xs text-gray-500">今日抢取</div>
          <div class="text-2xl text-green-600 font-bold">5</div>
        </NCard>
        <NCard size="small" class="!border-l-4 !border-l-purple-500">
          <div class="text-xs text-gray-500">本周新增</div>
          <div class="text-2xl text-purple-600 font-bold">12</div>
        </NCard>
      </div>

      <!-- 主内容卡片 -->
      <NCard>
        <!-- 搜索筛选区域 -->
        <div class="mb-4 flex flex-wrap items-center gap-3">
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索客户名称、联系人..."
            clearable
            style="width: 200px"
            @keyup.enter="handleSearch"
          />
          <NSelect
            v-model:value="filterIndustry"
            :options="CrmIndustryOptions"
            placeholder="所属行业"
            clearable
            filterable
            style="width: 130px"
          />
          <NSelect
            v-model:value="filterCity"
            :options="[
              { label: '北京', value: '北京' },
              { label: '上海', value: '上海' },
              { label: '广州', value: '广州' },
              { label: '深圳', value: '深圳' },
              { label: '杭州', value: '杭州' },
              { label: '成都', value: '成都' },
              { label: '武汉', value: '武汉' },
              { label: '南京', value: '南京' }
            ]"
            placeholder="所在城市"
            clearable
            style="width: 120px"
          />
          <NButton type="primary" @click="handleSearch">搜索</NButton>
          <NButton @click="handleReset">重置</NButton>
          <div class="flex-1"></div>
          <NButton type="primary" :disabled="selectedRowKeys.length === 0" :loading="grabbing" @click="handleBatchGrab">
            批量抢取 ({{ selectedRowKeys.length }})
          </NButton>
        </div>

        <!-- 提示信息 -->
        <div class="mb-4 flex items-center gap-2 border border-blue-200 rounded-lg bg-blue-50 p-3">
          <svg class="h-5 w-5 flex-shrink-0 text-blue-500" viewBox="0 0 20 20" fill="currentColor">
            <path
              fill-rule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
              clip-rule="evenodd"
            />
          </svg>
          <span class="text-sm text-blue-700">公海池中的客户超过30天未跟进会显示为红色提醒，请及时处理</span>
        </div>

        <!-- 数据表格 -->
        <NDataTable
          v-model:checked-row-keys="selectedRowKeys"
          :columns="columns"
          :data="dataList"
          :loading="loading"
          :pagination="pagination"
          :row-key="(row: CrmPublicPoolCustomer) => row.id"
          striped
          scroll-x="1400"
          @update:page="
            (page: number) => {
              pagination.page = page;
              loadData();
            }
          "
          @update:page-size="
            (size: number) => {
              pagination.pageSize = size;
              loadData();
            }
          "
        />

        <!-- 空状态 -->
        <NEmpty v-if="!loading && dataList.length === 0" description="公海池暂无客户" class="py-8" />
      </NCard>
    </div>
  </div>
</template>

<style scoped>
.public-pool-container {
  height: 100%;
  overflow: auto;
  background: var(--fill-2, rgb(247, 248, 250));
}

:deep(.n-card) {
  border-radius: 12px;
}

:deep(.n-data-table-th) {
  background-color: var(--fill-2);
  font-weight: 600;
  color: var(--text-2);
}

:deep(.n-data-table-td) {
  font-size: 14px;
}
</style>
