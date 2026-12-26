<script setup lang="ts">
// 20261114-chenweihua：经销商授权管理页（区域/产品线/有效期/额度四要素 + 续期审批 + 额度占用 + 越权拦截）。
// 依赖：demo/authorization（数据与派生口径）、Pv* 壳组件。被依赖：路由 /partner/authorization。
// 约束：临期/占用/越权判定一律取数据层函数，页面不实现规则；写操作只走数据层动作函数。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  AUTH_EXPIRING_DAYS,
  type Authorization,
  LIMIT_WARN_RATIO,
  adb,
  authGradeLabel,
  authIssuesOf,
  authStatusLabel,
  authStatusTagType,
  authorizationMetrics,
  daysToAuthExpiry,
  isAuthExpiringSoon,
  occupancyOf,
  partnerName,
  resumeAuthorization
} from './demo/authorization';
import type { PvStatItem } from './demo/theme';
import PvAuthConsistency from './components/PvAuthConsistency.vue';
import PvAuthModals from './components/PvAuthModals.vue';
import PvAuthOccupancy from './components/PvAuthOccupancy.vue';
import PvAuthOrderPanel from './components/PvAuthOrderPanel.vue';
import PvAuthRenewPanel from './components/PvAuthRenewPanel.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
// 20261226-chenweihua：每页条数按表格可用高度自适应，行填满一屏再翻页
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvAuthorization' });

// 筛选
const keyword = ref('');
const gradeFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<'all' | 'expiring' | 'issue'>('all');
const locateId = ref('');
const searchValues = ref<Record<string, string | null>>({ grade: null, status: null, special: null });

const gradeOptions = Object.entries(authGradeLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(authStatusLabel).map(([value, label]) => ({ label, value }));

const metrics = computed(() => authorizationMetrics());

// 20261114-chenweihua：元组表 + map 收敛指标卡，避免逐张展开对象撑过 500 行
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['all', '授权总数', m.total, 'mdi:certificate-outline', 'primary'],
    ['active', '生效中', m.activeCount, 'mdi:check-circle-outline', 'success'],
    ['expiring', `${AUTH_EXPIRING_DAYS} 天内到期`, m.expiringCount, 'mdi:calendar-clock', 'info'],
    ['abnormal', '异常状态', m.abnormalCount, 'mdi:alert-circle-outline', 'warning'],
    ['violation', '越权订单', m.violationOrders, 'mdi:shield-alert-outline', 'danger'],
    ['renewal', '待审续期', m.pendingRenewals, 'mdi:file-sign', 'warning']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});

function pickCard(key?: string | null): void {
  if (key === 'expiring') {
    specialFilter.value = specialFilter.value === 'expiring' ? 'all' : 'expiring';
    searchValues.value.special = specialFilter.value === 'all' ? null : specialFilter.value;
  } else if (key === 'active') {
    statusFilter.value = statusFilter.value === 'active' ? null : 'active';
    searchValues.value.status = statusFilter.value;
  } else if (key === 'violation') {
    document.getElementById('auth-orders')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } else if (key === 'renewal') {
    document.getElementById('auth-renewals')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

const filteredAuths = computed(() =>
  adb.auths.filter(a => {
    if (gradeFilter.value && a.grade !== gradeFilter.value) return false;
    if (statusFilter.value && a.status !== statusFilter.value) return false;
    if (specialFilter.value === 'expiring' && !isAuthExpiringSoon(a)) return false;
    if (specialFilter.value === 'issue' && !authIssuesOf(a).length) return false;
    const k = keyword.value.trim().toLowerCase();
    if (!k) return true;
    return a.authNo.toLowerCase().includes(k) || partnerName(a.partnerId).toLowerCase().includes(k);
  })
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 8 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 8, count: () => filteredAuths.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/** 一致性面板「定位到清单」：清筛选并按授权号搜索，保证目标行落在第一页 */
function locate(authId: string): void {
  const a = adb.auths.find(x => x.id === authId);
  if (!a) return;
  locateId.value = authId;
  keyword.value = a.authNo;
  gradeFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = 'all';
  searchValues.value = { grade: null, status: null, special: null };
}

// 表格
function tinyBtn(label: string, onClick: () => void, primary = false) {
  return h(
    NButton,
    { size: 'tiny', quaternary: !primary, type: primary ? 'primary' : 'default', onClick },
    { default: () => label }
  );
}

function occClass(ratio: number): string {
  if (ratio > 1) return 'num danger';
  if (ratio >= LIMIT_WARN_RATIO) return 'num warn';
  return 'num';
}

const modals = ref<InstanceType<typeof PvAuthModals> | null>(null);

const authColumns: DataTableColumns<Authorization> = [
  {
    title: '授权号 / 伙伴',
    key: 'authNo',
    minWidth: 170,
    render: a =>
      h('div', { class: locateId.value === a.id ? 'p-name located' : 'p-name' }, [
        h('div', a.authNo),
        h('div', { class: 'p-sub' }, partnerName(a.partnerId))
      ])
  },
  { title: '等级', key: 'grade', width: 100, render: a => authGradeLabel[a.grade] },
  { title: '授权区域', key: 'regions', width: 130, render: a => a.regions.join(' / ') },
  { title: '产品线', key: 'lines', width: 150, render: a => a.lines.join(' / ') },
  {
    title: '有效期',
    key: 'period',
    width: 200,
    render: a => {
      const warn = isAuthExpiringSoon(a);
      const days = daysToAuthExpiry(a);
      return h(
        'span',
        { class: warn ? 'num warn' : 'num' },
        `${a.validFrom} ~ ${a.validTo}${warn ? `（余 ${days} 天）` : ''}`
      );
    }
  },
  { title: '额度(万)', key: 'creditLimit', width: 90, render: a => h('span', { class: 'num' }, a.creditLimit) },
  {
    title: '额度占用',
    key: 'occupancy',
    width: 150,
    render: a => {
      const occ = occupancyOf(a);
      return h(
        'span',
        { class: occClass(occ.ratio) },
        `${occ.used} / ${a.creditLimit}（${(occ.ratio * 100).toFixed(0)}%）`
      );
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 85,
    render: a =>
      h(NTag, { size: 'small', type: authStatusTagType[a.status], bordered: false }, () => authStatusLabel[a.status])
  },
  {
    title: '结构校验',
    key: 'issues',
    width: 95,
    render: a => {
      const n = authIssuesOf(a).length;
      return n
        ? h(NTag, { size: 'small', type: 'error', bordered: false }, () => `${n} 项异常`)
        : h(NTag, { size: 'small', type: 'success', bordered: false }, () => '通过');
    }
  },
  {
    title: '操作',
    key: 'op',
    minWidth: 200,
    render: a =>
      h('div', { class: 'ops' }, [
        a.status === 'active' || a.status === 'expired' ? tinyBtn('申请续期', () => modals.value?.openRenew(a)) : null,
        a.status === 'active' ? tinyBtn('暂停', () => modals.value?.openSuspend(a)) : null,
        a.status === 'suspended' ? tinyBtn('解除暂停', () => resumeAuthorization(a.id), true) : null,
        a.status !== 'terminated'
          ? tinyBtn('终止', () => modals.value?.openTerminate(a))
          : h('span', { class: 'muted' }, '合作已结束')
      ])
  }
];

function onKeyword(v: string): void {
  keyword.value = v;
  locateId.value = '';
}
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'grade') gradeFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = (value as 'all' | 'expiring' | 'issue') ?? 'all';
}
function onReset(): void {
  keyword.value = '';
  gradeFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = 'all';
  locateId.value = '';
  searchValues.value = { grade: null, status: null, special: null };
}
</script>

<template>
  <!-- 20261226-chenweihua：原「为什么授权要管四要素、越权必须拦截」NAlert 说明并入页头 desc 疑问号，不再用整块提示占用版面 -->
  <PvPage
    title="经销商授权管理"
    desc="授权区域 / 产品线 / 有效期 / 授信额度四要素 + 续期审批 + 额度占用 + 越权下单拦截；授权是渠道订单的总开关。 为什么授权要管四要素、越权必须拦截：区域与产品线决定「在哪卖、卖什么」，有效期决定「卖到什么时候」，授信额度决定「能先卖多少」——四要素缺一，渠道订单就失去依据。越区、越线、过期、暂停、超额的订单一律在入口拦截；历史越权订单保留留痕供整改追溯；续期审批通过才延长有效期，复核人不得与申请人相同，防止自批自续。"
  >
    <!-- 20261226-chenweihua：页级检索条从「授权清单」面板提到页头行，与标题同排，面板只留标题与表格 -->
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索授权号 / 伙伴"
        :filters="[
          { key: 'grade', label: '等级', options: gradeOptions },
          { key: 'status', label: '状态', options: statusOptions },
          {
            key: 'special',
            label: '专项',
            options: [
              { label: '仅即将到期', value: 'expiring' },
              { label: '仅结构异常', value: 'issue' }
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
      <NButton type="primary" @click="modals?.openCreate()">＋ 新建授权</NButton>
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
      <h3 class="p-title">授权清单</h3>
      <NDataTable
        :ref="setTable"
        size="small"
        :bordered="false"
        striped
        :columns="authColumns"
        :data="filteredAuths"
        :row-key="(a: Authorization) => a.id"
        :pagination="pagination"
        :scroll-x="1400"
        :max-height="440"
      />
    </section>

    <PvAuthOccupancy />
    <PvAuthConsistency :locate-id="locateId" @locate="locate" />
    <PvAuthRenewPanel id="auth-renewals" />
    <PvAuthOrderPanel id="auth-orders" />

    <PvAuthModals ref="modals" />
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
:deep(.p-name) {
  font-weight: 500;
  color: var(--pv-text);
}
:deep(.p-name.located) {
  color: var(--pv-primary);
}
:deep(.p-sub) {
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
:deep(.muted) {
  color: var(--pv-faint);
}
:deep(.ops) {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
}
</style>
