<script setup lang="ts">
// 20261115-chenweihua：经销商提货配额管理页（规格书 X2：按区域/经销商设提货配额，配额占用与释放，防压货与窜货源头治理）。
// 依赖：demo/quota（口径与写操作）、demo/authorization（区域/产品线词汇与授信额度）。被依赖：路由 /partner/quota。
// 约束：阈值、占用率、异常判定全部取数据层，页面不重算；占用/释放都走数据层动作函数，页面不直接改配额对象。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { type DataTableColumns, NButton, NTag } from 'naive-ui';
import {
  QUOTA_WARN_RATIO,
  type Quota,
  type QuotaUsage,
  partnerName,
  qdb,
  quotaIssuesOf,
  quotaMetrics,
  quotaStatusLabel,
  quotaStatusTagType,
  toggleQuotaFreeze,
  usageOf,
  usageTypeLabel,
  usedRatioOf
} from './demo/quota';
import { REGIONS } from './demo/authorization';
import type { PvStatItem } from './demo/theme';
import PvPage from './components/PvPage.vue';
import PvQuotaModals from './components/PvQuotaModals.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PartnerQuotaPage' });

const keyword = ref('');
const regionFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<'all' | 'over' | 'warn'>('all');
const selectedQuotaId = ref<string>('');
const searchValues = ref<Record<string, string | null>>({ region: null, status: null, special: null });

const metrics = computed(() => quotaMetrics());

const regionOptions = REGIONS.map(r => ({ label: r, value: r }));
const statusOptions = Object.entries(quotaStatusLabel).map(([value, label]) => ({ label, value }));

/** 指标卡：占用率统一由数据层给的 0–1 比率换算成百分比展示 */
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['all', '配额总数', m.total, 'mdi:clipboard-list-outline', 'primary'],
    ['active', '生效中', m.activeCount, 'mdi:check-circle-outline', 'success'],
    ['over', '已超额', m.overCount, 'mdi:alert-circle-outline', 'danger'],
    ['warn', `占用率≥${Math.round(QUOTA_WARN_RATIO * 100)}%`, m.warnCount, 'mdi:gauge-medium', 'warning'],
    ['frozen', '已冻结', m.frozenCount, 'mdi:snowflake-alert', 'warning'],
    ['ratio', '本期占用率', `${(m.usedRatio * 100).toFixed(1)}%`, 'mdi:percent-outline', 'info']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});

function pickCard(key?: string | null): void {
  if (key === 'over') {
    specialFilter.value = specialFilter.value === 'over' ? 'all' : 'over';
    searchValues.value.special = specialFilter.value === 'all' ? null : specialFilter.value;
  } else if (key === 'warn') {
    specialFilter.value = specialFilter.value === 'warn' ? 'all' : 'warn';
    searchValues.value.special = specialFilter.value === 'all' ? null : specialFilter.value;
  } else if (key === 'active') {
    statusFilter.value = statusFilter.value === 'active' ? null : 'active';
    searchValues.value.status = statusFilter.value;
  }
}

const filtered = computed(() =>
  qdb.quotas.filter(q => {
    if (regionFilter.value && q.region !== regionFilter.value) return false;
    if (statusFilter.value && q.status !== statusFilter.value) return false;
    const ratio = usedRatioOf(q);
    if (specialFilter.value === 'over' && !(ratio > 1)) return false;
    if (specialFilter.value === 'warn' && !(ratio >= QUOTA_WARN_RATIO && ratio <= 1)) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return q.quotaNo.toLowerCase().includes(k) || partnerName(q.partnerId).toLowerCase().includes(k);
  })
);

const selectedQuota = computed(() => qdb.quotas.find(q => q.id === selectedQuotaId.value) ?? filtered.value[0]);
const usages = computed<QuotaUsage[]>(() => (selectedQuota.value ? usageOf(selectedQuota.value.id) : []));
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableARaw, pagination: paginationA } = useFitPageSize({
  fallback: 8,
  count: () => filtered.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableA = (el: Element | ComponentPublicInstance | null): void => {
  setTableARaw(el as unknown as Parameters<typeof setTableARaw>[0]);
};
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 6 条），行填满一屏再翻页
const { setTable: setTableBRaw, pagination: paginationB } = useFitPageSize({
  fallback: 6,
  count: () => usages.value.length
});
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTableB = (el: Element | ComponentPublicInstance | null): void => {
  setTableBRaw(el as unknown as Parameters<typeof setTableBRaw>[0]);
};

// 弹窗组件的 ref 要在列定义之前声明：列渲染函数里会调用它，声明在使用之后会触发 no-use-before-define
const modals = ref<InstanceType<typeof PvQuotaModals> | null>(null);

function tinyBtn(label: string, onClick: () => void, primary = false) {
  return h(
    NButton,
    { size: 'tiny', quaternary: !primary, type: primary ? 'primary' : 'default', onClick },
    { default: () => label }
  );
}

/** 占用率展示：>100% 时明确标「已超额」，不把真实值截断掉 */
function ratioText(q: Quota): string {
  const ratio = usedRatioOf(q);
  const pct = `${(ratio * 100).toFixed(0)}%`;
  if (ratio > 1) return `${pct}（超额 ${((ratio - 1) * 100).toFixed(0)}%）`;
  if (ratio >= QUOTA_WARN_RATIO) return `${pct}（接近上限）`;
  return pct;
}

/** 占用率着色：超额 / 接近上限 / 正常三档 */
function ratioClass(q: Quota): string {
  const ratio = usedRatioOf(q);
  if (ratio > 1) return 'num danger';
  if (ratio >= QUOTA_WARN_RATIO) return 'num warn';
  return 'num';
}

const columns = computed<DataTableColumns<Quota>>(() => [
  { title: '配额编号', key: 'quotaNo', width: 150 },
  { title: '经销商', key: 'partnerId', width: 120, render: q => partnerName(q.partnerId) },
  { title: '区域', key: 'region', width: 80 },
  { title: '产品线', key: 'line', width: 100 },
  { title: '期间', key: 'period', width: 90 },
  { title: '上限(万)', key: 'limitAmount', width: 90, render: q => h('span', { class: 'num' }, q.limitAmount) },
  { title: '已占用(万)', key: 'usedAmount', width: 100, render: q => h('span', { class: 'num' }, q.usedAmount) },
  {
    title: '占用率',
    key: 'ratio',
    width: 150,
    render: q => h('span', { class: ratioClass(q) }, ratioText(q))
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: q =>
      h(NTag, { size: 'small', type: quotaStatusTagType[q.status], bordered: false }, () => quotaStatusLabel[q.status])
  },
  {
    title: '异常项',
    key: 'issues',
    width: 150,
    render: q => {
      const issues = quotaIssuesOf(q);
      return issues.length
        ? h(NTag, { size: 'small', type: 'error', bordered: false }, () => issues[0])
        : h(NTag, { size: 'small', type: 'success', bordered: false }, () => '正常');
    }
  },
  {
    title: '操作',
    key: 'op',
    minWidth: 210,
    render: q =>
      h('div', { class: 'ops' }, [
        q.status === 'active' ? tinyBtn('占用', () => modals.value?.openOccupy(q)) : null,
        q.usedAmount > 0 ? tinyBtn('释放', () => modals.value?.openRelease(q)) : null,
        tinyBtn('调整上限', () => modals.value?.openAdjust(q)),
        q.status === 'active' ? tinyBtn('冻结', () => toggleQuotaFreeze(q.id, true)) : null,
        q.status === 'frozen' ? tinyBtn('解冻', () => toggleQuotaFreeze(q.id, false), true) : null
      ])
  }
]);

/** 20261115-chenweihua：DataTableColumns 本身就是列数组类型，不能再套一层 [] */
const usageColumns: DataTableColumns<QuotaUsage> = [
  { title: '时间', key: 'occurAt', width: 110 },
  {
    title: '类型',
    key: 'type',
    width: 80,
    render: u =>
      h(
        NTag,
        { size: 'small', type: u.type === 'occupy' ? 'warning' : 'success', bordered: false },
        () => usageTypeLabel[u.type]
      )
  },
  { title: '金额(万)', key: 'amount', width: 100, render: u => h('span', { class: 'num' }, u.amount) },
  { title: '关联单号', key: 'orderNo', width: 140 },
  { title: '操作人', key: 'operator', width: 110 },
  { title: '原因', key: 'reason', minWidth: 160 }
];

function onKeyword(v: string): void {
  keyword.value = v;
}
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'region') regionFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = (value as 'all' | 'over' | 'warn') ?? 'all';
}
function onReset(): void {
  keyword.value = '';
  regionFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = 'all';
  searchValues.value = { region: null, status: null, special: null };
}
</script>

<template>
  <!-- 20261226-chenweihua：口径说明由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面 -->
  <PvPage
    title="提货配额管理"
    desc="按经销商 × 区域 × 产品线 × 期间设提货配额，占用与释放全程留痕；配额与授信额度联动，超额即拦截，从源头防压货与窜货。 配额为什么是压货与窜货的源头治理：窜货与压货的根因是「能不能超量提货」没人管。配额把「谁、在哪个区域、哪条产品线、哪个月最多能提多少」定死：提货先占用配额，超额直接拦截；释放必须写原因，全程留流水。占用还要过第二道闸——该伙伴在授权台账里的授信额度，防止把额度压力转成压货。配额接近上限时预警，超过即视为压货嫌疑，需要核查。"
  >
    <!-- 20261226-chenweihua：页级检索条从「配额清单」面板提到页头行，与标题同排，面板只留标题与表格 -->
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索配额编号 / 经销商"
        :filters="[
          { key: 'region', label: '区域', options: regionOptions },
          { key: 'status', label: '状态', options: statusOptions },
          {
            key: 'special',
            label: '专项',
            options: [
              { label: '仅已超额', value: 'over' },
              { label: '仅接近上限', value: 'warn' }
            ]
          }
        ]"
        :values="searchValues"
        @update:keyword="onKeyword"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <template #actions>
      <NButton type="primary" @click="modals?.openCreate()">＋ 新建配额</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="c.key === specialFilter || (c.key === 'active' && statusFilter === 'active')"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <section class="panel">
      <h3 class="p-title">配额清单</h3>
      <NDataTable
        :ref="setTableA"
        size="small"
        :bordered="false"
        striped
        :columns="columns"
        :data="filtered"
        :row-key="(q: Quota) => q.id"
        :pagination="paginationA"
        :scroll-x="1500"
        :max-height="440"
        @update:checked-row-keys="(v: unknown) => (selectedQuotaId = (v as string[])[0] ?? '')"
      />
    </section>

    <section class="panel">
      <h3 class="p-title">
        占用释放流水
        <span v-if="selectedQuota" class="p-sub">
          — {{ selectedQuota.quotaNo }} · {{ partnerName(selectedQuota.partnerId) }} · 已占用
          {{ selectedQuota.usedAmount }} / {{ selectedQuota.limitAmount }} 万元
        </span>
      </h3>
      <NDataTable
        :ref="setTableB"
        size="small"
        :bordered="false"
        :columns="usageColumns"
        :data="usages"
        :row-key="(u: QuotaUsage) => u.id"
        :pagination="paginationB"
        :max-height="320"
      />
    </section>

    <PvQuotaModals ref="modals" />
  </PvPage>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
.p-title {
  margin: 0 0 4px;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.p-sub {
  font-size: 12px;
  font-weight: 400;
  color: var(--pv-muted);
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.warn) {
  color: var(--pv-warning);
}
:deep(.danger) {
  color: var(--pv-error);
  font-weight: 600;
}
:deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
</style>
