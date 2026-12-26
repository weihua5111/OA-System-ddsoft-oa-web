<script setup lang="ts">
/**
 * 合同首页 - 合同统计概览
 * @author chenweihua
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NProgress,
  NSpace,
  NSpin,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { request } from '@/service/request';
import type { ContractListItem } from '@/service/api/contract-types';
import { getLocale } from '@/utils/format';

// 20261226 p04：service 层尚未导出合同首页统计/即将到期/逾期列表接口（见分区汇报），
// 按 /oa/contract 既有约定在视图内补精确类型化适配，保持页面数据流程不变。
type HomeContract = ContractListItem;

interface ContractHomeStatsResp {
  totalAmount?: number;
  receivedAmount?: number;
  pendingAmount?: number;
  overdueAmount?: number;
  normalCount?: number;
  expiringCount?: number;
  overdueCount?: number;
}

async function fetchContractHomeStats(): Promise<ContractHomeStatsResp> {
  const { data, error } = await request<ContractHomeStatsResp>({
    url: '/oa/contract/home/stats',
    method: 'get'
  });
  if (error || !data) throw error ?? new Error('合同统计加载失败');
  return data;
}

async function fetchContractExpiringList(params: { days?: number; pageSize?: number }) {
  const { data, error } = await request<{ list: HomeContract[] }>({
    url: '/oa/contract/expiring/list',
    method: 'get',
    params
  });
  if (error || !data) throw error ?? new Error('即将到期列表加载失败');
  return data;
}

async function fetchContractOverdueList(params: { pageSize?: number }) {
  const { data, error } = await request<{ list: HomeContract[] }>({
    url: '/oa/contract/overdue/list',
    method: 'get',
    params
  });
  if (error || !data) throw error ?? new Error('逾期列表加载失败');
  return data;
}

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

defineOptions({ name: 'CommunityContractHome' });

const router = useRouter();
const message = useMessage();

// 统计数据
const statsData = reactive({
  totalAmount: 0,
  receivedAmount: 0,
  pendingAmount: 0,
  overdueAmount: 0,
  normalCount: 0,
  expiringCount: 0,
  overdueCount: 0
});

// 即将到期列表
const expiringList = ref<HomeContract[]>([]);
const expiringLoading = ref(false);

// 已逾期列表
const overdueList = ref<HomeContract[]>([]);
const overdueLoading = ref(false);

// 计算进度
const overdueProgress = computed(() => {
  const total = statsData.normalCount + statsData.overdueCount;
  return total > 0 ? Math.round((statsData.overdueCount / total) * 100) : 0;
});

// 列定义
const expiringColumns: DataTableColumns<HomeContract> = [
  { title: '合同名称', key: 'name', ellipsis: { tooltip: true } },
  { title: '到期日期', key: 'endDate', width: 120, render: row => row.endDate?.substring(0, 10) || '-' },
  {
    title: '剩余天数',
    key: 'daysLeft',
    width: 100,
    render: row => {
      const days = calculateDaysLeft(row.endDate);
      if (days < 0) return h(NTag, { type: 'error', size: 'small' }, { default: () => '已逾期' });
      if (days <= 7) return h(NTag, { type: 'warning', size: 'small' }, { default: () => `${days}天` });
      return h(NTag, { type: 'info', size: 'small' }, { default: () => `${days}天` });
    }
  },
  { title: '金额', key: 'amount', width: 120, render: row => `¥${(row.amount || 0).toLocaleString(getLocale())}` }
];

const overdueColumns: DataTableColumns<HomeContract> = [
  { title: '合同名称', key: 'name', ellipsis: { tooltip: true } },
  { title: '到期日期', key: 'endDate', width: 120, render: row => row.endDate?.substring(0, 10) || '-' },
  {
    title: '逾期天数',
    key: 'overdueDays',
    width: 100,
    render: row => {
      const days = formatAbs(calculateDaysLeft(row.endDate));
      return h(NTag, { type: 'error', size: 'small' }, { default: () => `${days}天` });
    }
  },
  { title: '金额', key: 'amount', width: 120, render: row => `¥${(row.amount || 0).toLocaleString(getLocale())}` }
];

// 计算剩余天数
function calculateDaysLeft(endDate?: string | null): number {
  if (!endDate) return 999;
  const end = new Date(endDate);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  return Math.ceil((end.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

// 加载统计数据
async function loadStats() {
  try {
    const res = await fetchContractHomeStats();
    Object.assign(statsData, res);
  } catch (e) {
    message.error('加载统计数据失败');
  }
}

// 加载即将到期列表
async function loadExpiringList() {
  expiringLoading.value = true;
  try {
    const res = await fetchContractExpiringList({ days: 30, pageSize: 5 });
    expiringList.value = res.list ?? [];
  } catch (e) {
    message.error('加载即将到期列表失败');
  } finally {
    expiringLoading.value = false;
  }
}

// 加载已逾期列表
async function loadOverdueList() {
  overdueLoading.value = true;
  try {
    const res = await fetchContractOverdueList({ pageSize: 5 });
    overdueList.value = res.list ?? [];
  } catch (e) {
    message.error('加载已逾期列表失败');
  } finally {
    overdueLoading.value = false;
  }
}

// 跳转到合同列表
function goToList(status?: string) {
  router.push({ path: '/community/contract/list', query: status ? { status } : {} });
}

// 跳转到合同详情
function goToDetail(id: string | number) {
  router.push({ path: `/community/contract/detail/${id}` });
}

onMounted(() => {
  loadStats();
  loadExpiringList();
  loadOverdueList();
});

const formatAbs = (value: number) => {
  return Math.abs(value);
};
</script>

<template>
  <div class="community-contract-home p-16px">
    <!-- 统计概览 -->
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-16px">
      <NGi>
        <NCard size="small" hoverable class="cursor-pointer" @click="goToList()">
          <NStatistic label="合同总额">
            <template #suffix><NTag type="primary" size="small">元</NTag></template>
            <div class="text-20px font-bold">¥{{ formatNumber(statsData.totalAmount) }}</div>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable class="cursor-pointer" @click="goToList('received')">
          <NStatistic label="已收款">
            <div class="text-20px text-green font-bold">¥{{ formatNumber(statsData.receivedAmount) }}</div>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable class="cursor-pointer" @click="goToList('pending')">
          <NStatistic label="待收款">
            <div class="text-20px text-orange font-bold">¥{{ formatNumber(statsData.pendingAmount) }}</div>
          </NStatistic>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" hoverable class="cursor-pointer" @click="goToList('overdue')">
          <NStatistic label="已逾期">
            <div class="text-20px text-red font-bold">¥{{ formatNumber(statsData.overdueAmount) }}</div>
          </NStatistic>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 履约状态统计 -->
    <NGrid :cols="3" :x-gap="16" :y-gap="16" class="mb-16px">
      <NGi>
        <NCard size="small" title="履约中">
          <div class="flex items-center justify-between">
            <NStatistic>
              <template #default>
                <span class="text-24px text-green font-bold">{{ statsData.normalCount }}</span>
              </template>
            </NStatistic>
            <NButton text type="primary" @click="goToList('active')">查看</NButton>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" title="即将到期">
          <div class="flex items-center justify-between">
            <NStatistic>
              <template #default>
                <span class="text-24px text-orange font-bold">{{ statsData.expiringCount }}</span>
              </template>
            </NStatistic>
            <NButton text type="primary" @click="goToList('expiring')">查看</NButton>
          </div>
        </NCard>
      </NGi>
      <NGi>
        <NCard size="small" title="已逾期">
          <div class="flex items-center justify-between">
            <NStatistic>
              <template #default>
                <span class="text-24px text-red font-bold">{{ statsData.overdueCount }}</span>
              </template>
            </NStatistic>
            <NProgress
              v-if="statsData.overdueCount > 0"
              type="line"
              :percentage="overdueProgress"
              :height="12"
              :show-indicator="false"
              status="error"
              class="w-100px"
            />
            <NButton text type="primary" @click="goToList('overdue')">查看</NButton>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 预警列表 -->
    <NGrid :cols="2" :x-gap="16" :y-gap="16">
      <!-- 即将到期 -->
      <NGi>
        <NCard title="即将到期（30天内）" size="small">
          <template #header-extra>
            <NButton text type="primary" size="small" @click="goToList('expiring')">更多</NButton>
          </template>
          <NSpin :show="expiringLoading">
            <NAlert v-if="expiringList.length === 0" type="warning" :show-icon="false">暂无即将到期的合同</NAlert>
            <template v-else>
              <div
                v-for="item in expiringList"
                :key="item.id"
                class="flex cursor-pointer items-center justify-between border-b border-gray-100 p-8px hover:bg-gray-50"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="min-w-0 flex-1">
                  <div class="truncate text-14px">{{ item.name }}</div>
                  <div class="text-12px text-gray-500">
                    到期: {{ item.endDate?.substring(0, 10) }} | ¥{{ formatNumber(item.amount || 0) }}
                  </div>
                </div>
                <NTag :type="calculateDaysLeft(item.endDate) <= 7 ? 'warning' : 'info'" size="small">
                  {{ calculateDaysLeft(item.endDate) > 0 ? `剩余${calculateDaysLeft(item.endDate)}天` : '即将到期' }}
                </NTag>
              </div>
            </template>
          </NSpin>
        </NCard>
      </NGi>

      <!-- 已逾期 -->
      <NGi>
        <NCard title="已逾期合同" size="small">
          <template #header-extra>
            <NButton text type="primary" size="small" @click="goToList('overdue')">更多</NButton>
          </template>
          <NSpin :show="overdueLoading">
            <NAlert v-if="overdueList.length === 0" type="success" :show-icon="false">暂无已逾期的合同</NAlert>
            <template v-else>
              <div
                v-for="item in overdueList"
                :key="item.id"
                class="flex cursor-pointer items-center justify-between border-b border-gray-100 p-8px hover:bg-gray-50"
                role="button"
                tabindex="0"
                @click="goToDetail(item.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="min-w-0 flex-1">
                  <div class="truncate text-14px">{{ item.name }}</div>
                  <div class="text-12px text-gray-500">
                    到期: {{ item.endDate?.substring(0, 10) }} | ¥{{ formatNumber(item.amount || 0) }}
                  </div>
                </div>
                <NTag type="error" size="small">逾期{{ formatAbs(calculateDaysLeft(item.endDate)) }}天</NTag>
              </div>
            </template>
          </NSpin>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped lang="scss">
.community-contract-home {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}
</style>
