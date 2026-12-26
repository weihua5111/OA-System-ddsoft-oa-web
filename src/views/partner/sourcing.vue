<script setup lang="ts">
// 20261114-chenweihua：寻源比价（RFQ 询价 → 供应商报价 → 比价矩阵 → 定标与份额分配）。
// 依赖：demo/sourcing（数据层与全部口径函数）、components/Pv* 壳组件。
// 被依赖：伙伴采购执行域菜单「寻源比价」。
// 约束：比价得分 / 节约额 / 响应率 / 定标周期一律取数据层派生函数，页面不重算；
//       定标份额校验在数据层 awardRfq（页面绕过也一样拦得住）；
//       页面只做列表与编排，新增 / 报价 / 取消等表单放在 PvRfq* 弹窗组件里。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NPopconfirm, NTag } from 'naive-ui';
import type { Rfq, RfqStatus, RfqStrategy } from './demo/sourcing';
import {
  awardRfq,
  categoryLabel,
  quoteResponseRate,
  rfqStatusLabel,
  rfqStrategyLabel,
  sdb,
  setQuoteShortlist,
  sourcingMetrics
} from './demo/sourcing';
import PvAwardPanel from './components/PvAwardPanel.vue';
import PvCompareMatrix from './components/PvCompareMatrix.vue';
import PvPage from './components/PvPage.vue';
import PvRfqActionModals from './components/PvRfqActionModals.vue';
import PvRfqCreateModal from './components/PvRfqCreateModal.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PartnerSourcingPage' });

const keyword = ref('');
const statusFilter = ref<string | null>(null);
const categoryFilter = ref<string | null>(null);
const strategyFilter = ref<string | null>(null);

const metrics = computed(() => sourcingMetrics());

const statusOptions = (Object.keys(rfqStatusLabel) as RfqStatus[]).map(s => ({ label: rfqStatusLabel[s], value: s }));
const categoryOptions = Object.keys(categoryLabel).map(c => ({ label: categoryLabel[c], value: c }));
const strategyOptions = Object.keys(rfqStrategyLabel).map(s => ({
  label: rfqStrategyLabel[s as RfqStrategy],
  value: s
}));

const filtered = computed(() =>
  sdb.rfqs.filter(
    r =>
      (!statusFilter.value || r.status === statusFilter.value) &&
      (!categoryFilter.value || r.category === categoryFilter.value) &&
      (!strategyFilter.value || r.strategy === strategyFilter.value) &&
      (!keyword.value || `${r.rfqNo}${r.title}${r.buyer}${r.category}`.includes(keyword.value))
  )
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 12 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 12, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

const statCards = computed(
  () =>
    [
      {
        label: '询价单总数',
        value: metrics.value.rfqCount,
        icon: 'mdi:file-document-outline',
        tone: 'primary'
      },
      {
        label: '报价中 / 定标中',
        value: `${sdb.rfqs.filter(r => r.status === 'quoting').length} / ${sdb.rfqs.filter(r => r.status === 'evaluating').length}`,
        icon: 'mdi:clock-outline',
        tone: 'info'
      },
      {
        label: '已定标笔数',
        value: metrics.value.awardedCount,
        icon: 'mdi:check-decagram-outline',
        tone: 'success'
      },
      {
        label: '平均供应商响应率',
        value: `${(metrics.value.avgResponse * 100).toFixed(1)}%`,
        icon: 'mdi:account-convert-outline',
        tone: 'primary'
      },
      {
        label: '已定标节约额(万元)',
        value: metrics.value.savedAmount.toLocaleString(),
        icon: 'mdi:trending-down',
        tone: 'success'
      },
      {
        label: '平均定标周期(天)',
        value: metrics.value.avgAwardDays,
        icon: 'mdi:timer-sand',
        tone: 'warning'
      }
    ] as {
      label: string;
      value: string | number;
      icon: string;
      tone: 'primary' | 'success' | 'warning' | 'danger' | 'default' | 'info';
    }[]
);

const searchFilters = computed(() => [
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'category', label: '品类', options: categoryOptions },
  { key: 'strategy', label: '寻源策略', options: strategyOptions }
]);

const searchValues = computed(() => ({
  status: statusFilter.value,
  category: categoryFilter.value,
  strategy: strategyFilter.value
}));

function onFilter(key: string, value: string | null): void {
  if (key === 'status') statusFilter.value = value;
  else if (key === 'category') categoryFilter.value = value;
  else strategyFilter.value = value;
}

function resetSearch(): void {
  keyword.value = '';
  statusFilter.value = null;
  categoryFilter.value = null;
  strategyFilter.value = null;
}

// 新建询价单
const createVisible = ref(false);

// 行级操作弹窗（邀请 / 报价 / 取消）
const actionTarget = ref<Rfq | null>(null);
const action = ref<'invite' | 'quote' | 'cancel' | null>(null);

function openAction(rfq: Rfq, kind: 'invite' | 'quote' | 'cancel'): void {
  actionTarget.value = rfq;
  action.value = kind;
}

// 比价矩阵
const matrixVisible = ref(false);
const matrixModalStyle = { width: '1080px' };
const matrixTarget = ref<Rfq | null>(null);

const matrixQuotes = computed(() =>
  matrixTarget.value ? sdb.quotes.filter(q => q.rfqId === matrixTarget.value?.id) : []
);

function openMatrix(rfq: Rfq): void {
  matrixTarget.value = rfq;
  matrixVisible.value = true;
}

async function onShortlist(payload: { quoteId: string; shortlisted: boolean }): Promise<void> {
  await setQuoteShortlist(payload.quoteId, payload.shortlisted);
}

// 定标
const awardVisible = ref(false);
const awardModalStyle = { width: '880px' };
const awardTarget = ref<Rfq | null>(null);

const awardQuotes = computed(() =>
  awardTarget.value ? sdb.quotes.filter(q => q.rfqId === awardTarget.value?.id) : []
);

function openAward(rfq: Rfq): void {
  awardTarget.value = rfq;
  awardVisible.value = true;
}

async function submitAward(rows: { partnerId: string; share: number; reason: string }[]): Promise<void> {
  if (!awardTarget.value) return;
  await awardRfq(awardTarget.value.id, rows);
  awardVisible.value = false;
}

/** 状态标签的色调映射拆成函数，避免在列定义里嵌套三元 */
function statusTagType(status: RfqStatus): 'success' | 'default' | 'warning' | 'info' {
  if (status === 'awarded') return 'success';
  if (status === 'cancelled' || status === 'expired') return 'default';
  if (status === 'evaluating') return 'warning';
  return 'info';
}

const columns: DataTableColumns<Rfq> = [
  { title: '询价单号', key: 'rfqNo', width: 130 },
  { title: '标题', key: 'title', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '品类',
    key: 'category',
    width: 100,
    render: r => h('span', { class: 'sc-cat' }, categoryLabel[r.category] ?? r.category)
  },
  {
    title: '策略',
    key: 'strategy',
    width: 100,
    render: r => h('span', { class: 'sc-strategy' }, rfqStrategyLabel[r.strategy])
  },
  {
    title: '预估金额(万元)',
    key: 'estAmount',
    width: 130,
    sorter: (a, b) => a.estAmount - b.estAmount,
    render: r => h('span', { class: 'sc-num' }, r.estAmount.toLocaleString())
  },
  {
    title: '响应率',
    key: 'response',
    width: 90,
    render: r => {
      const rate = quoteResponseRate(r.id);
      return h('span', { class: rate < 0.5 ? 'sc-low' : 'sc-num' }, `${(rate * 100).toFixed(0)}%`);
    }
  },
  {
    title: '截止日期',
    key: 'deadline',
    width: 110,
    sorter: (a, b) => a.deadline.localeCompare(b.deadline)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: r =>
      h(NTag, { size: 'small', bordered: false, type: statusTagType(r.status) }, () => rfqStatusLabel[r.status])
  },
  { title: '采购员', key: 'buyer', width: 120 },
  {
    title: '操作',
    key: 'actions',
    width: 320,
    fixed: 'right',
    render: r =>
      h('div', { class: 'sc-actions' }, [
        h(NButton, { size: 'tiny', tertiary: true, onClick: () => openMatrix(r) }, () => '比价'),
        r.status === 'draft'
          ? h(NButton, { size: 'tiny', tertiary: true, onClick: () => openAction(r, 'invite') }, () => '邀请供应商')
          : h(NButton, { size: 'tiny', tertiary: true, onClick: () => openAction(r, 'quote') }, () => '录入报价'),
        r.status === 'evaluating' || r.status === 'quoting'
          ? h(NButton, { size: 'tiny', type: 'primary', onClick: () => openAward(r) }, () => '定标')
          : null,
        r.status !== 'awarded' && r.status !== 'cancelled'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => openAction(r, 'cancel') },
              {
                trigger: () => h(NButton, { size: 'tiny', tertiary: true, type: 'error' }, () => '取消'),
                default: () => '取消后该询价单不可再报价，确定取消？'
              }
            )
          : null
      ])
  }
];
</script>

<template>
  <!-- 20261226-chenweihua：口径说明由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面；检索条右侧的份额校验提示一并并入 -->
  <PvPage
    title="寻源比价"
    desc="RFQ 询价 → 供应商报价 → 比价矩阵 → 定标与份额分配。综合得分按价格 60% / 交期 25% / 商务条款 15% 加权，多源供应的授标份额合计必须等于 100%。 节约额只认「目标价 − 中标价」这一个口径：已定标节约额按各授标对象的中标报价相对目标价的差额乘以授标份额累加；未入围、未授标的报价不计入节约。响应率 = 已报价的供应商去重数 ÷ 邀请供应商数，定标周期 = 授标日 − 询价单创建日。 定标份额合计必须为 100%，校验在数据层强制执行。"
  >
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索询价单号 / 标题 / 采购员"
        :filters="searchFilters"
        :values="searchValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="resetSearch"
      />
    </template>
    <template #actions>
      <NButton type="primary" @click="createVisible = true">新建询价单</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard :label="c.label" :value="c.value" :icon="c.icon" :tone="c.tone" />
      </NGi>
    </NGrid>

    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="filtered"
      :row-key="(r: Rfq) => r.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1500"
    />
    <!--
      20261115-chenweihua：弹窗从 PvPage 的兄弟位置挪进 PvPage 内部。
      去掉 PartnerFrame 包裹后模板必须单根（vue/no-multiple-template-root），
      这也是其余演示页的既有写法；NModal teleport 到 body，挪位置不影响渲染与布局。
    -->
    <PvRfqCreateModal :show="createVisible" @update:show="(v: boolean) => (createVisible = v)" />

    <PvRfqActionModals
      :target="actionTarget"
      :action="action"
      @update:action="(v: 'invite' | 'quote' | 'cancel' | null) => (action = v)"
    />

    <!-- 比价矩阵 -->
    <NModal
      :show="matrixVisible"
      title="比价矩阵"
      preset="card"
      :style="matrixModalStyle"
      @update:show="(v: boolean) => (matrixVisible = v)"
    >
      <p class="sc-hint">询价单：{{ matrixTarget?.rfqNo }} {{ matrixTarget?.title }}</p>
      <PvCompareMatrix v-if="matrixTarget" :rfq="matrixTarget" :quotes="matrixQuotes" @shortlist="onShortlist" />
      <template #footer>
        <div class="sc-foot">
          <NButton @click="matrixVisible = false">关闭</NButton>
        </div>
      </template>
    </NModal>

    <!-- 定标 -->
    <NModal
      :show="awardVisible"
      title="定标决策"
      preset="card"
      :style="awardModalStyle"
      @update:show="(v: boolean) => (awardVisible = v)"
    >
      <p class="sc-hint">询价单：{{ awardTarget?.rfqNo }} {{ awardTarget?.title }}</p>
      <PvAwardPanel
        v-if="awardTarget"
        :rfq="awardTarget"
        :quotes="awardQuotes"
        @award="submitAward"
        @cancel="awardVisible = false"
      />
    </NModal>
  </PvPage>
</template>

<style scoped>
.sc-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.sc-foot {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
:deep(.sc-cat) {
  font-size: 12px;
  color: var(--pv-text-2);
}
:deep(.sc-strategy) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-primary);
}
:deep(.sc-num) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.sc-low) {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-error);
}
:deep(.sc-actions) {
  display: flex;
  gap: 6px;
  align-items: center;
}
</style>
