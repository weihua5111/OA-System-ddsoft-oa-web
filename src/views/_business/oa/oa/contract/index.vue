<script setup lang="ts">
/**
 * 合同管理主入口页面
 *
 * 功能：
 * 1. 整合合同首页（仪表盘）、合同列表、合同详情、新增编辑、合同计划
 * 2. Tab页切换不同功能模块
 * 3. 统一布局和样式
 *
 * @author chenweihua
 * @version 1.0.0
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NBadge,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NSpin,
  NStatistic,
  NTabPane,
  NTabs,
  NTag,
  useDialog,
  useMessage
} from 'naive-ui';
import {
  AddOutline,
  CheckmarkCircleOutline,
  CreateOutline,
  DocumentTextOutline,
  HomeOutline,
  ListOutline,
  PeopleOutline,
  RefreshOutline,
  TimeOutline,
  TrendingUpOutline,
  WarningOutline
} from '@vicons/ionicons5';

// 引入子组件
import { type Contract, type ContractHomeStat, fetchContractHomeStat, fetchContractList } from '@/service/api/oa';
import { getLocale } from '@/utils/format';
import ContractHome from './ContractHome.vue';
import ContractList from './ContractList.vue';
import ContractDetail from './ContractDetail.vue';
import AddContract from './AddContract.vue';
import ContractPlan from './ContractPlan.vue';

function formatNumber(value: number | undefined | null): string {
  if (value === undefined || value === null) return '-';
  return value.toLocaleString(getLocale());
}

// 引入API

// 路由
const router = useRouter();
const route = useRoute();

// 消息实例
const message = useMessage();
const dialog = useDialog();

// 状态定义

/** 当前活跃Tab */
const activeTab = ref('home');

/** 加载状态 */
const loading = ref(false);

/** 首页统计数据 */
const homeStat = ref<ContractHomeStat>({
  myCreate: 0,
  caosong: 0,
  canyu: 0,
  jiangdaoqi: 0,
  fengxian: 0,
  guidang: 0
});

/** 最近合同列表 */
const recentContracts = ref<Contract[]>([]);

/** 合同ID（用于详情、编辑、计划页面） */
const contractId = computed(() => {
  return (route.params.id as string) || (route.query.id as string) || '';
});

/** 当前操作类型 */
const operationType = computed(() => {
  return (route.query.type as string) || '';
});

/** 当前页面模式 */
const pageMode = computed(() => {
  if (operationType.value === 'add') return 'add';
  if (operationType.value === 'edit') return 'edit';
  if (operationType.value === 'plan') return 'plan';
  if (contractId.value) return 'detail';
  return 'list';
});

/** Tab配置 */
const tabList = [
  { name: 'home', label: '首页', icon: HomeOutline },
  { name: 'list', label: '列表', icon: ListOutline },
  { name: 'add', label: '新建', icon: AddOutline }
];

/** 当前Tab配置 */
const currentTabConfig = computed(() => {
  return tabList.find(t => t.name === activeTab.value) || tabList[0];
});

/** 统计卡片配置 */
const statCardList = computed(() => [
  {
    id: 1,
    name: '我新建的合同',
    total: homeStat.value.myCreate,
    icon: CreateOutline,
    color: '#1890FF',
    tab: 'home'
  },
  {
    id: 2,
    name: '抄送我的合同',
    total: homeStat.value.caosong,
    icon: PeopleOutline,
    color: '#722ED1',
    tab: 'home'
  },
  {
    id: 3,
    name: '我参与的合同',
    total: homeStat.value.canyu,
    icon: DocumentTextOutline,
    color: '#52C41A',
    tab: 'home'
  },
  {
    id: 4,
    name: '即将到期',
    total: homeStat.value.jiangdaoqi,
    icon: TimeOutline,
    color: '#FA8C16',
    tab: 'home'
  },
  {
    id: 5,
    name: '风险合同',
    total: homeStat.value.fengxian,
    icon: WarningOutline,
    color: '#F5222D',
    tab: 'home'
  },
  {
    id: 6,
    name: '归档合同',
    total: homeStat.value.guidang,
    icon: CheckmarkCircleOutline,
    color: '#8C8C8C',
    tab: 'home'
  }
]);

// 方法定义

/**
 * 加载首页统计数据
 */
async function loadHomeStat() {
  try {
    const { data, error } = await fetchContractHomeStat();
    if (!error && data) {
      homeStat.value = data;
    }
  } catch (error) {
    console.error('加载首页统计失败:', error);
  }
}

/**
 * 加载最近合同列表
 */
async function loadRecentContracts() {
  try {
    const { data, error } = await fetchContractList({ pageNo: 1, pageSize: 5 });
    if (!error && data) {
      recentContracts.value = data.list;
    }
  } catch (error) {
    console.error('加载最近合同失败:', error);
  }
}

/**
 * Tab切换
 */
function handleTabChange(tab: string) {
  activeTab.value = tab;

  // 根据Tab更新路由
  switch (tab) {
    // 20261105-chenweihua 父路由 name 已由 'oa_contract' 改为 'oa-contract'（连字符），
    // 这里直接指向真正承载首页的子路由，不依赖父级 redirect。
    case 'home':
      router.replace({ name: 'oa_contract_home', query: {} });
      break;
    case 'list':
      router.replace({ name: 'oa_contract_list', query: {} });
      break;
    case 'add':
      router.replace({ name: 'oa_contract_add', query: { type: 'add' } });
      break;
  }
}

/**
 * 返回首页
 */
function handleGoHome() {
  activeTab.value = 'home';
  router.replace({ name: 'oa_contract_home' });
}

/**
 * 返回列表
 */
function handleGoList() {
  activeTab.value = 'list';
  router.replace({ name: 'oa_contract_list' });
}

/**
 * 新建合同
 */
function handleAdd() {
  router.push({ name: 'oa_contract_add', query: { type: 'add' } });
}

/**
 * 查看合同详情
 */
function handleViewDetail(id: string) {
  router.push({ name: 'oa_contract_detail', params: { id } });
}

/**
 * 编辑合同
 */
function handleEdit(target: string | Contract) {
  // ContractList 的 edit 事件回传 id 字符串，ContractDetail 回传 Contract 对象，统一归一化为 id
  const id = typeof target === 'string' ? target : target.id;
  router.push({ name: 'oa_contract_add', query: { id, type: 'edit' } });
}

/**
 * 合同计划
 */
function handlePlan(id: string) {
  router.push({ name: 'oa_contract_plan', params: { id } });
}

/**
 * 删除合同
 */
function handleDelete(id: string) {
  dialog.warning({
    title: '确认删除',
    content: '确定要删除该合同吗？此操作不可恢复！',
    positiveText: '确定删除',
    negativeText: '取消',
    onPositiveClick: async () => {
      message.success('删除成功');
      handleGoList();
    }
  });
}

/**
 * 保存成功回调
 */
function handleSaveSuccess() {
  message.success('保存成功');
  handleGoList();
}

/**
 * 刷新数据
 */
async function handleRefresh() {
  loading.value = true;
  try {
    await Promise.all([loadHomeStat(), loadRecentContracts()]);
    message.success('刷新成功');
  } finally {
    loading.value = false;
  }
}

/**
 * 统计卡片点击
 */
function handleStatCardClick(stat: (typeof statCardList.value)[0]) {
  // 跳转到列表并筛选
  activeTab.value = 'list';
  router.push({
    name: 'oa_contract_list',
    query: { category: stat.name }
  });
}

// 监听器

/**
 * 监听路由变化
 */
watch(
  () => route.name,
  name => {
    // 20261105-chenweihua 访问 /oa/contract 会被父级 redirect 解析到 home，
    // 此时 route.name 是子路由名 oa_contract_home，不再是父级名。
    if (name === 'oa-contract' || name === 'oa_contract_home') {
      activeTab.value = 'home';
    } else if (name === 'oa_contract_list') {
      activeTab.value = 'list';
    } else if (name === 'oa_contract_add') {
      activeTab.value = 'add';
    } else if (name === 'oa_contract_detail') {
      activeTab.value = 'detail';
    } else if (name === 'oa_contract_plan') {
      activeTab.value = 'plan';
    }
  },
  { immediate: true }
);

// 生命周期

onMounted(async () => {
  // 加载首页数据
  if (activeTab.value === 'home') {
    await Promise.all([loadHomeStat(), loadRecentContracts()]);
  }
});
</script>

<template>
  <div class="oa-contract-container">
    <!-- 首页视图 - 完整仪表盘 -->
    <template v-if="activeTab === 'home' && pageMode === 'list'">
      <!-- 快捷操作入口 -->
      <NGrid :cols="4" :x-gap="12" :y-gap="12" class="quick-actions">
        <NGi>
          <NCard class="quick-action-card primary" hoverable @click="handleAdd">
            <div class="quick-action-content">
              <NIcon :component="AddOutline" :size="28" aria-hidden="true" />
              <span class="quick-action-text">新建合同</span>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="quick-action-card" hoverable @click="handleGoList">
            <div class="quick-action-content">
              <NIcon :component="ListOutline" :size="28" aria-hidden="true" />
              <span class="quick-action-text">合同列表</span>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="quick-action-card" hoverable @click="() => {}">
            <div class="quick-action-content">
              <NIcon :component="TrendingUpOutline" :size="28" aria-hidden="true" />
              <span class="quick-action-text">合同统计</span>
            </div>
          </NCard>
        </NGi>
        <NGi>
          <NCard class="quick-action-card" hoverable @click="handleRefresh">
            <div class="quick-action-content">
              <NIcon :component="RefreshOutline" :size="28" aria-hidden="true" />
              <span class="quick-action-text">刷新数据</span>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 合同统计卡片 -->
      <NGrid :cols="6" :x-gap="12" :y-gap="12" class="stats-grid">
        <NGi v-for="stat in statCardList" :key="stat.id">
          <NCard class="stat-card" hoverable @click="handleStatCardClick(stat)">
            <div class="stat-card-content">
              <div class="stat-icon" :style="{ background: stat.color }">
                <NIcon :component="stat.icon" :size="20" color="#fff" aria-hidden="true" />
              </div>
              <div class="stat-info">
                <div class="stat-value" :style="{ color: stat.color }">
                  <NStatistic :value="stat.total" />
                </div>
                <div class="stat-name">{{ stat.name }}</div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 主内容区域 - 两列布局 -->
      <NGrid :cols="3" :x-gap="12" :y-gap="12" class="main-grid">
        <!-- 最近合同列表 -->
        <NGi :span="2">
          <NCard title="最近合同" class="recent-card">
            <template #header-extra>
              <NButton text type="primary" @click="handleGoList">查看更多</NButton>
            </template>

            <div class="recent-list">
              <div
                v-for="contract in recentContracts"
                :key="contract.id"
                class="recent-item"
                role="button"
                tabindex="0"
                @click="handleViewDetail(contract.id)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="recent-item-left">
                  <div class="recent-title">{{ contract.title || contract.name }}</div>
                  <div class="recent-meta">
                    <span class="recent-no">{{ contract.contractNo }}</span>
                    <span class="recent-type">
                      {{ contract.type === 1 ? '正式合同' : contract.type === 2 ? '临时合同' : '编外合同' }}
                    </span>
                  </div>
                </div>
                <div class="recent-item-right">
                  <div class="recent-money">¥{{ formatNumber(contract.contractMoney || contract.amount || 0) }}</div>
                  <NTag
                    :type="
                      contract.status === 'signed' ? 'success' : contract.status === 'draft' ? 'default' : 'warning'
                    "
                    size="small"
                  >
                    {{ contract.status === 'signed' ? '已签署' : contract.status === 'draft' ? '草稿' : '待审批' }}
                  </NTag>
                </div>
              </div>

              <NEmpty v-if="recentContracts.length === 0" description="暂无合同数据" />
            </div>
          </NCard>
        </NGi>

        <!-- 右侧提醒和分类入口 -->
        <NGi>
          <!-- 合同到期提醒 -->
          <NCard title="合同到期提醒" class="remind-card">
            <template #header-extra>
              <NBadge :value="homeStat.jiangdaoqi" :max="99" />
            </template>

            <div class="remind-list">
              <div v-if="homeStat.jiangdaoqi > 0" class="remind-item warning">
                <NIcon :component="WarningOutline" :size="16" aria-hidden="true" />
                <span>{{ homeStat.jiangdaoqi }} 份合同即将到期</span>
              </div>
              <div v-if="homeStat.fengxian > 0" class="remind-item danger">
                <NIcon :component="WarningOutline" :size="16" aria-hidden="true" />
                <span>{{ homeStat.fengxian }} 份合同存在风险</span>
              </div>
              <NEmpty v-if="homeStat.jiangdaoqi === 0 && homeStat.fengxian === 0" description="暂无提醒" size="small" />
            </div>
          </NCard>

          <!-- 合同分类入口 -->
          <NCard title="合同分类" class="category-card" :content-style="{ padding: '12px' }">
            <NGrid :cols="2" :x-gap="8" :y-gap="8">
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="20" color="#1890FF" aria-hidden="true" />
                  <span>收入合同</span>
                </div>
              </NGi>
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="20" color="#52C41A" aria-hidden="true" />
                  <span>支出合同</span>
                </div>
              </NGi>
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="20" color="#722ED1" aria-hidden="true" />
                  <span>劳动合同</span>
                </div>
              </NGi>
              <NGi>
                <div class="category-item" @click="() => {}">
                  <NIcon :component="DocumentTextOutline" :size="20" color="#FA8C16" aria-hidden="true" />
                  <span>采购合同</span>
                </div>
              </NGi>
            </NGrid>
          </NCard>
        </NGi>
      </NGrid>

      <!-- 详细仪表盘组件 -->
      <ContractHome v-if="activeTab === 'home'" @view="handleViewDetail" />
    </template>

    <!-- 列表视图 -->
    <ContractList
      v-else-if="activeTab === 'list' && pageMode === 'list'"
      @view="handleViewDetail"
      @edit="handleEdit"
      @delete="handleDelete"
      @add="handleAdd"
    />

    <!-- 新建/编辑视图 -->
    <AddContract
      v-else-if="pageMode === 'add' || pageMode === 'edit'"
      :contract-id="contractId"
      @success="handleSaveSuccess"
      @cancel="handleGoList"
    />

    <!-- 详情视图 -->
    <ContractDetail
      v-else-if="pageMode === 'detail'"
      :contract-id="contractId"
      @edit="handleEdit"
      @delete="handleDelete"
    />

    <!-- 计划视图 -->
    <ContractPlan
      v-else-if="pageMode === 'plan'"
      :contract-id="contractId"
      @success="handleSaveSuccess"
      @close="handleGoList"
    />

    <!-- 默认显示首页 -->
    <ContractHome v-else @view="handleViewDetail" />
  </div>
</template>

<style scoped>
.oa-contract-container {
  padding: 16px;
  min-height: 100%;
}

/* 快捷操作卡片 */
.quick-actions {
  margin-bottom: 12px;
}

.quick-action-card {
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.quick-action-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.quick-action-card.primary {
  background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
  color: #fff;
}

.quick-action-card.primary :deep(.n-card__content) {
  color: #fff;
}

.quick-action-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 8px 0;
}

.quick-action-text {
  font-size: 14px;
  font-weight: 500;
}

/* 统计卡片 */
.stats-grid {
  margin-bottom: 12px;
}

.stat-card {
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  border-radius: 8px;
}

.stat-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.stat-card-content {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stat-icon {
  width: 44px;
  height: 44px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stat-info {
  flex: 1;
  min-width: 0;
}

.stat-value {
  font-size: 22px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-value :deep(.n-statistic .n-statistic-value) {
  font-size: 22px;
  font-weight: 700;
}

.stat-name {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 主内容区域 */
.main-grid {
  margin-bottom: 12px;
}

/* 最近合同卡片 */
.recent-card {
  border-radius: 8px;
}

.recent-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.recent-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}

.recent-item:hover {
  background: var(--fill-3);
  transform: translateX(4px);
}

.recent-item-left {
  flex: 1;
  min-width: 0;
}

.recent-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.recent-meta {
  display: flex;
  gap: 12px;
  margin-top: 4px;
  font-size: 12px;
  color: var(--text-3);
}

.recent-item-right {
  text-align: right;
  flex-shrink: 0;
  margin-left: 12px;
}

.recent-money {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

/* 提醒卡片 */
.remind-card {
  border-radius: 8px;
  margin-bottom: 12px;
}

.remind-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.remind-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 13px;
}

.remind-item.warning {
  background: #fff7e6;
  color: #fa8c16;
}

.remind-item.danger {
  background: #fff1f0;
  color: #f5222d;
}

/* 分类卡片 */
.category-card {
  border-radius: 8px;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  font-size: 13px;
}

.category-item:hover {
  background: var(--fill-3);
  transform: translateX(2px);
}

/* 响应式 */
@media (max-width: 1200px) {
  .quick-actions :deep(.n-gi) {
    flex: 0 0 50%;
  }

  .stats-grid :deep(.n-gi) {
    flex: 0 0 33.333%;
  }
}

@media (max-width: 768px) {
  .oa-contract-container {
    padding: 8px;
  }

  .quick-actions :deep(.n-gi),
  .stats-grid :deep(.n-gi) {
    flex: 0 0 50%;
  }
}
</style>
