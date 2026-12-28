<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 我的预约 /reservation/my：页头 + 概览统计 + 形态页签 + 状态/关键字筛选 + 富订单卡片 + 分页。
 *
 * 口径：统计与状态筛选基于当前页 rows（客户端过滤），分页请求仍保持 fetchOrderPage 原口径（按 bizForm）。
 * 依赖：fetchOrderPage、usePortalText、StatusTag/RsvPageHead/RsvStat/RsvEmpty/RsvIcon、shared/meta
 */
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NSkeleton, NTabPane, NTabs, type InputInst } from 'naive-ui';
import { fetchOrderPage } from '@/service/api/reservation';
import { usePortalText } from '@/hooks/reservation';
import RsvPageHead from '../components/RsvPageHead.vue';
import RsvStat from '../components/RsvStat.vue';
import RsvEmpty from '../components/RsvEmpty.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { BIZ_FORM_LIST } from '../shared/meta';
import MyOrderCard from './MyOrderCard.vue';

type StatusFilter = 'all' | 'pending' | 'active' | 'done' | 'cancelled';

const router = useRouter();
const { t } = usePortalText();

const bizForms = BIZ_FORM_LIST;
const activeTab = ref<Api.Reservation.BizForm>('booking');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 10;
const loading = ref(false);
const loadFailed = ref(false);
const keyword = ref('');
const statusFilter = ref<StatusFilter>('all');

/** 状态归组：仅用于当前页统计与筛选，不改变订单真实状态 */
const STATUS_GROUP: Record<string, Exclude<StatusFilter, 'all'>> = {
  draft: 'pending',
  submitted: 'pending',
  accepted: 'pending',
  assigned: 'pending',
  provider_confirmed: 'pending',
  pending_payment: 'pending',
  pending_service_form: 'pending',
  confirmed: 'active',
  ready: 'active',
  servicing: 'active',
  finished: 'active',
  result_confirmed: 'active',
  completed: 'done',
  cancelled: 'cancelled',
  rejected: 'cancelled',
  noshow: 'cancelled',
  expired: 'cancelled',
  passed: 'cancelled'
};

const FILTERS: Array<{ key: StatusFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待处理' },
  { key: 'active', label: '进行中' },
  { key: 'done', label: '已完成' },
  { key: 'cancelled', label: '已取消' }
];

function groupOf(status: string) {
  return STATUS_GROUP[status] ?? 'pending';
}

/**
 * Tab 名：navLabels.{my_booking}/... → 通用档 my_{bizForm} → nav.my。
 * 20261007-chenweihua：通用档在 portal-copy.ts 的 COMMON_COPY.nav 里，
 * 五个形态的键都在，门户未配文案时也能显示正确名称。
 */
function tabName(f: Api.Reservation.BizForm) {
  return t('nav', `my_${f}`);
}

const counts = computed<Record<StatusFilter, number>>(() => {
  const base: Record<StatusFilter, number> = { all: rows.value.length, pending: 0, active: 0, done: 0, cancelled: 0 };
  for (const o of rows.value) {
    base[groupOf(o.status)] += 1;
  }
  return base;
});

const hasFilter = computed(() => Boolean(keyword.value.trim()) || statusFilter.value !== 'all');

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return rows.value.filter(o => {
    if (statusFilter.value !== 'all' && groupOf(o.status) !== statusFilter.value) return false;
    if (!kw) return true;
    return [o.serviceName, o.orderNo, o.applicantName].some(v =>
      String(v ?? '')
        .toLowerCase()
        .includes(kw)
    );
  });
});

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const res = await fetchOrderPage({ pageNum: pageNum.value, pageSize, bizForm: activeTab.value });
    rows.value = res.data?.rows ?? [];
    total.value = res.data?.total ?? 0;
  } catch (e) {
    // 20261008-审计修复：flatRequest 对 biz 500 直接 re-throw，补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[my] load failed:', e);
    rows.value = [];
    total.value = 0;
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function switchTab(f: string) {
  activeTab.value = f as Api.Reservation.BizForm;
  pageNum.value = 1;
  keyword.value = '';
  statusFilter.value = 'all';
  load();
}

function open(id: string) {
  router.push(`/reservation/order-detail?id=${id}`);
}

function goReview(id: string) {
  router.push(`/reservation/review?orderId=${id}`);
}

function goPay(id: string) {
  router.push(`/reservation/order-detail?id=${id}&action=pay`);
}

function prevPage() {
  if (pageNum.value <= 1) return;
  pageNum.value -= 1;
  load();
}

function nextPage() {
  if (pageNum.value >= totalPages.value) return;
  pageNum.value += 1;
  load();
}

function clearFilter() {
  keyword.value = '';
  statusFilter.value = 'all';
}

// 20261228-chenweihua：搜索框默认收起为图标按钮，悬浮或点击展开（与服务广场一致）
const searchOpen = ref(false);
const searchFocused = ref(false);
const searchInput = ref<InputInst | null>(null);

/** 点击搜索按钮：展开并聚焦输入框 */
function openSearch() {
  searchOpen.value = true;
  nextTick(() => searchInput.value?.focus());
}

/** 鼠标移出搜索区：无关键字且未聚焦时收起 */
function onSearchLeave() {
  if (!keyword.value && !searchFocused.value) searchOpen.value = false;
}

/** 输入框聚焦：保持展开 */
function onSearchFocus() {
  searchFocused.value = true;
  searchOpen.value = true;
}

/** 输入框失焦：无关键字时收起 */
function onSearchBlur() {
  searchFocused.value = false;
  if (!keyword.value) searchOpen.value = false;
}

function goPlaza() {
  router.push('/reservation');
}

onMounted(load);
</script>

<template>
  <div class="rsv-page rsv-my">
    <RsvPageHead
      eyebrow="预约中心"
      title="我的预约"
      subtitle="按业务形态查看预约单，支持状态与关键字快速筛选"
      icon="list"
    >
      <template #actions>
        <NButton secondary :loading="loading" @click="load">
          <template #icon>
            <RsvIcon name="refresh" :size="15" />
          </template>
          刷新
        </NButton>
      </template>
    </RsvPageHead>

    <!-- 当前页概览：口径 = 当前页 rows，不伪造成全量统计 -->
    <section class="rsv-grid--stats">
      <RsvStat
        label="当前页订单"
        :value="counts.all"
        :hint="`共 ${total} 条 · 每页 ${pageSize} 条`"
        icon="list"
        tone="primary"
      />
      <RsvStat label="待处理" :value="counts.pending" hint="待受理 / 待派单 / 待支付等" icon="clock" tone="warning" />
      <RsvStat label="进行中" :value="counts.active" hint="已确认至待评价" icon="bolt" tone="info" />
      <RsvStat label="已完成" :value="counts.done" hint="已办结订单" icon="check" tone="success" />
    </section>

    <section class="rsv-panel rsv-my__filter">
      <!-- 20261228-chenweihua：状态筛选与页签同一行靠右，搜索按钮保持最右 -->
      <div class="rsv-my__top">
        <NTabs :value="activeTab" type="line" @update:value="switchTab">
          <!-- 20261228-chenweihua：naive-ui 只渲染 NTabPane 的 #tab 插槽，仅写 :tab 属性时真实页面页签文字空白 -->
          <NTabPane v-for="f in bizForms" :key="f" :name="f" :tab="tabName(f)">
            <template #tab>
              {{ tabName(f) }}
            </template>
          </NTabPane>
        </NTabs>

        <div class="rsv-my__chips">
          <button
            v-for="f in FILTERS"
            :key="f.key"
            type="button"
            class="filter-chip"
            :class="{ active: statusFilter === f.key }"
            @click="statusFilter = f.key"
          >
            {{ f.label }}
            <em>{{ counts[f.key] }}</em>
          </button>
        </div>

        <!-- 20261228-chenweihua：搜索收拢为图标按钮，悬浮或点击展开 -->
        <div
          class="my-search"
          :class="{ 'is-open': searchOpen }"
          @mouseenter="searchOpen = true"
          @mouseleave="onSearchLeave"
        >
          <NInput
            ref="searchInput"
            :value="keyword"
            clearable
            class="my-search__input"
            placeholder="搜索服务名称、单号或申请人"
            @update:value="(v: string) => (keyword = v)"
            @focus="onSearchFocus"
            @blur="onSearchBlur"
          >
            <template #prefix>
              <RsvIcon name="search" :size="15" />
            </template>
          </NInput>
          <button type="button" class="my-search__trigger" aria-label="搜索预约" @click="openSearch">
            <RsvIcon name="search" :size="15" />
          </button>
        </div>
      </div>
    </section>

    <section v-if="loading && !rows.length" class="rsv-my__list" aria-busy="true">
      <div v-for="n in 4" :key="n" class="rsv-panel rsv-my__sk">
        <NSkeleton circle :width="42" :height="42" />
        <div class="rsv-my__sk-body">
          <NSkeleton text width="45%" :height="18" />
          <NSkeleton text width="70%" />
        </div>
      </div>
    </section>

    <section v-else-if="loadFailed && !rows.length" class="rsv-panel">
      <RsvEmpty icon="warn" title="预约列表加载失败" description="网络异常或服务暂不可用，请稍后重试">
        <NButton type="primary" @click="load">重新加载</NButton>
      </RsvEmpty>
    </section>

    <section v-else-if="filteredRows.length" class="rsv-my__list">
      <MyOrderCard v-for="o in filteredRows" :key="o.id" :order="o" @detail="open" @review="goReview" @pay="goPay" />
    </section>

    <section v-else class="rsv-panel">
      <RsvEmpty
        :icon="hasFilter ? 'search' : 'list'"
        :title="hasFilter ? '没有符合条件的预约单' : '暂无预约记录'"
        :description="
          hasFilter
            ? '换个状态或关键字试试，也可以清空筛选查看全部。'
            : '从服务广场选择服务并提交预约后，记录会显示在这里。'
        "
      >
        <NButton v-if="hasFilter" type="primary" secondary @click="clearFilter">清空筛选条件</NButton>
        <NButton v-else type="primary" @click="goPlaza">去预约服务</NButton>
      </RsvEmpty>
    </section>

    <!-- 简易分页：上一页/下一页 + 页码文本，避免引入重表格 -->
    <footer class="rsv-my__pager">
      <NButton size="small" secondary :disabled="pageNum <= 1 || loading" @click="prevPage">上一页</NButton>
      <span class="rsv-my__page-text">{{ pageNum }} / {{ totalPages }}</span>
      <NButton size="small" secondary :disabled="pageNum >= totalPages || loading" @click="nextPage">下一页</NButton>
    </footer>
  </div>
</template>

<style scoped>
.rsv-my__filter {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 6px 16px 14px;
}
.rsv-my__top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.rsv-my__top :deep(.n-tabs) {
  flex: 1;
  min-width: 0;
}
/* 20261228-chenweihua：收起时仅显示搜索图标按钮，展开后显示输入框 */
.my-search {
  position: relative;
  flex: none;
  width: 36px;
  height: 34px;
  transition: width 0.2s ease;
}
.my-search.is-open {
  width: 240px;
}
.my-search__input {
  width: 100%;
  transition: opacity 0.16s ease;
}
.my-search:not(.is-open) .my-search__input {
  opacity: 0;
  pointer-events: none;
}
.my-search__trigger {
  position: absolute;
  inset: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid var(--pv-border);
  border-radius: 6px;
  background: var(--pv-surface);
  color: var(--pv-text-2);
  cursor: pointer;
  transition:
    opacity 0.16s ease,
    color 0.15s ease,
    border-color 0.15s ease;
}
.my-search__trigger:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.my-search.is-open .my-search__trigger {
  opacity: 0;
  pointer-events: none;
}
.rsv-my__chips {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  margin-left: auto;
  gap: 8px;
}
.filter-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border: 1px solid var(--pv-border);
  border-radius: 999px;
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.15s ease;
}
.filter-chip em {
  font-style: normal;
  font-size: 11px;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}
.filter-chip:hover {
  border-color: var(--pv-primary);
  color: var(--pv-primary);
}
.filter-chip.active {
  border-color: transparent;
  color: rgb(255 255 255);
  background: var(--pv-primary);
}
.rsv-my__list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rsv-my__sk {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px;
}
.rsv-my__sk-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.rsv-my__pager {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}
.rsv-my__page-text {
  font-size: 12.5px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
</style>
