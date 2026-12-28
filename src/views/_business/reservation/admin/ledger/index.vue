<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 五类台账页 /reservation/admin/ledger：预约/报名/工单/报修/上门共用一页；
 * 状态/日期筛选走接口入参，关键字在当前页本地过滤，终态单据可填写原因重开。
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NDatePicker, NInput, NModal, NSpace, NTabPane, NTabs } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchOrderPage, reopenOrder } from '@/service/api/reservation';
import RsvEmpty from '../../components/RsvEmpty.vue';
import RsvIcon from '../../components/RsvIcon.vue';
import RsvPageHead from '../../components/RsvPageHead.vue';
import RsvStat from '../../components/RsvStat.vue';
import StatusTag from '../../components/StatusTag.vue';
import { shortTime } from '../../shared/meta';

const router = useRouter();
const MODAL_STYLE = { width: '420px' };
const OPS_STYLE = { display: 'inline-flex', flexWrap: 'wrap', gap: '2px' } as const;
const bizForms: Api.Reservation.BizForm[] = ['booking', 'signup', 'workorder', 'repair', 'onsite'];
const BIZ_LABELS: Record<Api.Reservation.BizForm, string> = {
  booking: '预约台账',
  signup: '报名台账',
  workorder: '工单台账',
  repair: '维修台账',
  onsite: '上门台账'
};
const PRIO_LABELS: Record<string, string> = { urgent: '紧急', high: '高', normal: '普通', low: '低' };
const STATUS_LABELS: Record<string, string> = {
  draft: '草稿',
  submitted: '已提交',
  accepted: '已受理',
  assigned: '已派单',
  provider_confirmed: '受约人已确认',
  confirmed: '已确认',
  pending_payment: '待支付',
  pending_service_form: '待填服务表单',
  ready: '待服务',
  servicing: '服务中',
  finished: '已完工',
  result_confirmed: '结果已确认',
  completed: '已完成',
  cancelled: '已取消',
  rejected: '已驳回',
  noshow: '爽约',
  expired: '已过期',
  passed: '已过号'
};
const TERMINAL = new Set(['completed', 'cancelled', 'rejected', 'noshow', 'expired', 'passed']);
const REOPENABLE = new Set(['cancelled', 'rejected', 'noshow', 'expired', 'passed']);

const active = ref<Api.Reservation.BizForm>('booking');
const rows = ref<Api.Reservation.Order[]>([]);
const total = ref(0);
const pageNum = ref(1);
const pageSize = 20;
const loading = ref(false);
const loadFailed = ref(false);
const keyword = ref('');
const statusFilter = ref('');
const dateFrom = ref('');
const dateTo = ref('');
const reopenTarget = ref<Api.Reservation.Order | null>(null);
const reopenReason = ref('');
const reopening = ref(false);
/** 各形态差异列：公共列（单号/服务/申请人/状态/时间）之外的部分 */
const EXTRA_COLS: Record<
  Api.Reservation.BizForm,
  Array<{ key: keyof Api.Reservation.Order & string; title: string }>
> = {
  booking: [{ key: 'slotTime', title: '预约时段' }],
  signup: [{ key: 'slotTime', title: '活动场次' }],
  workorder: [
    { key: 'prio', title: '优先级' },
    { key: 'slaFirstResponseAt', title: '首次响应时限' },
    { key: 'slaResolveAt', title: '解决时限' }
  ],
  repair: [
    { key: 'prio', title: '优先级' },
    { key: 'providerUserName', title: '受约人' }
  ],
  onsite: [
    { key: 'providerUserName', title: '受约人' },
    { key: 'slotTime', title: '上门时段' }
  ]
};
const pageCount = computed(() => Math.max(1, Math.ceil(total.value / pageSize)));
const hasFilter = computed(() => Boolean(keyword.value.trim() || statusFilter.value || dateFrom.value || dateTo.value));
const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return rows.value;
  return rows.value.filter(row =>
    [
      row.orderNo,
      row.serviceName,
      row.applicantName,
      row.deptName,
      row.providerUserName,
      STATUS_LABELS[String(row.status ?? '')] ?? row.status
    ].some(v =>
      String(v ?? '')
        .toLowerCase()
        .includes(kw)
    )
  );
});
const statusDist = computed<Record<string, number>>(() => {
  const out: Record<string, number> = {};
  for (const r of rows.value) if (r.status) out[String(r.status)] = (out[String(r.status)] ?? 0) + 1;
  return out;
});
const statusOptions = computed<string[]>(() => {
  const set = new Set(Object.keys(statusDist.value));
  if (statusFilter.value) set.add(statusFilter.value);
  return [...set];
});
const stats = computed(() => {
  const list = rows.value;
  return {
    active: list.filter(r => r.status && !TERMINAL.has(String(r.status))).length,
    completed: list.filter(r => r.status === 'completed').length,
    abnormal: list.filter(r => ['cancelled', 'rejected', 'expired', 'noshow'].includes(String(r.status))).length
  };
});
const emptyView = computed(() => {
  if (loadFailed.value) {
    return { icon: 'warn', title: '台账加载失败', description: '请检查网络或稍后重试；已填写的筛选条件不会丢失。' };
  }
  if (loading.value) {
    return { icon: 'refresh', title: '正在加载台账…', description: '正在按当前形态与筛选条件获取单据列表。' };
  }
  if (hasFilter.value) {
    return {
      icon: 'search',
      title: '没有符合筛选条件的台账记录',
      description: '可以调整关键字、状态或日期范围，或清空筛选查看全部记录。'
    };
  }
  return { icon: 'search', title: '暂无台账记录', description: '该业务形态下产生预约单据后会显示在这里。' };
});

function rowKey(row: Api.Reservation.Order) {
  return String(row.id);
}

function extraCell(row: Api.Reservation.Order, key: string): string {
  const val = (row as unknown as Record<string, unknown>)[key];
  if (key === 'prio') return val ? (PRIO_LABELS[String(val)] ?? String(val)) : '--';
  if (key === 'slotTime' || key === 'slaFirstResponseAt' || key === 'slaResolveAt') return shortTime(val as string);
  return val === undefined || val === null || val === '' ? '--' : String(val);
}

function viewDetail(row: Api.Reservation.Order) {
  if (!row.id) return;
  router.push({ path: '/reservation/order-detail', query: { id: String(row.id) } });
}

function renderOps(row: Api.Reservation.Order) {
  const list = [
    h(NButton, { size: 'tiny', quaternary: true, type: 'primary', onClick: () => viewDetail(row) }, () => '查看详情')
  ];
  if (canReopen(row.status)) {
    list.push(
      h(NButton, { size: 'tiny', quaternary: true, type: 'warning', onClick: () => openReopen(row) }, () => '重开')
    );
  }
  return h('div', { style: OPS_STYLE }, list);
}

const cols = computed<DataTableColumns<Api.Reservation.Order>>(() => [
  { title: '单号', key: 'orderNo', width: 152, render: row => row.orderNo || '--' },
  { title: '服务', key: 'serviceName', render: row => row.serviceName || '--' },
  { title: '申请人', key: 'applicantName', width: 96, render: row => row.applicantName || '--' },
  {
    title: '状态',
    key: 'status',
    width: 116,
    render: row => (row.status ? h(StatusTag, { status: row.status, small: true }) : '--')
  },
  ...EXTRA_COLS[active.value].map(col => ({
    ...col,
    render: (row: Api.Reservation.Order) => extraCell(row, col.key)
  })),
  { title: '创建时间', key: 'createTime', width: 140, render: row => shortTime(row.createTime) },
  { title: '操作', key: '__ops', width: 150, render: (row: Api.Reservation.Order) => renderOps(row) }
]);

async function load() {
  loading.value = true;
  loadFailed.value = false;
  try {
    const params: Parameters<typeof fetchOrderPage>[0] = {
      pageNum: pageNum.value,
      pageSize,
      bizForm: active.value
    };
    if (statusFilter.value) params.status = statusFilter.value;
    if (dateFrom.value) params.dateFrom = dateFrom.value;
    if (dateTo.value) params.dateTo = dateTo.value;
    const res = await fetchOrderPage(params);
    if (res?.error) {
      rows.value = [];
      total.value = 0;
      loadFailed.value = true;
      return;
    }
    rows.value = res.data?.rows ?? [];
    total.value = res.data?.total ?? 0;
  } catch (e) {
    // 20261008-审计修复：补 catch 防 Uncaught (in promise)
    // eslint-disable-next-line no-console
    console.error('[ledger] load failed:', e);
    rows.value = [];
    total.value = 0;
    loadFailed.value = true;
  } finally {
    loading.value = false;
  }
}

function switchForm(f: string) {
  active.value = f as Api.Reservation.BizForm;
  pageNum.value = 1;
  load();
}

function setStatus(s: string) {
  statusFilter.value = s;
  pageNum.value = 1;
  load();
}

function onDate(which: 'from' | 'to', v: string | null) {
  if (which === 'from') dateFrom.value = v ?? '';
  else dateTo.value = v ?? '';
  pageNum.value = 1;
  load();
}

function clearFilters() {
  keyword.value = '';
  statusFilter.value = '';
  dateFrom.value = '';
  dateTo.value = '';
  pageNum.value = 1;
  load();
}

function emptyAction() {
  if (loadFailed.value) load();
  else clearFilters();
}

function turnPage(step: number) {
  const next = pageNum.value + step;
  if (next < 1 || next > pageCount.value) return;
  pageNum.value = next;
  load();
}

/** 终态订单可重开（取消/驳回/爽约/过期/过号）；重开需要原因 */
function canReopen(status?: string): boolean {
  if (!status) return false;
  return REOPENABLE.has(status);
}

function openReopen(row: Api.Reservation.Order) {
  reopenTarget.value = row;
  reopenReason.value = '';
}

async function confirmReopen() {
  if (!reopenTarget.value) return;
  if (!reopenReason.value.trim()) {
    window.$message?.warning('请填写重开原因');
    return;
  }
  reopening.value = true;
  try {
    const res = await reopenOrder({ id: String(reopenTarget.value.id), reason: reopenReason.value });
    if (!res.error) {
      reopenTarget.value = null;
      reopenReason.value = '';
      window.$message?.success('订单已重开');
      load();
    } else {
      window.$message?.error((res.error as Error).message || '重开失败');
    }
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[ledger] reopen failed:', e);
    window.$message?.error((e as Error)?.message || '重开失败');
  } finally {
    reopening.value = false;
  }
}
onMounted(load);
</script>

<template>
  <div class="rsv-page lg">
    <RsvPageHead
      title="预约台账"
      icon="ledger"
      subtitle="按业务形态查看预约/报名/工单/维修/上门全量单据，支持状态与日期筛选、详情跳转与终态重开"
    >
      <template #actions>
        <NButton secondary size="small" :loading="loading" @click="load">
          <template #icon>
            <RsvIcon name="refresh" :size="15" />
          </template>
          刷新
        </NButton>
      </template>
    </RsvPageHead>

    <div class="rsv-grid--stats">
      <RsvStat label="总条数" :value="total" hint="当前形态全部台账记录" icon="ledger" />
      <RsvStat label="进行中" :value="stats.active" hint="当前页未完结单据" icon="clock" tone="info" />
      <RsvStat label="已完成" :value="stats.completed" hint="当前页已完成单据" icon="check" tone="success" />
      <RsvStat label="已取消 / 爽约" :value="stats.abnormal" hint="当前页异常终态单据" icon="warn" tone="warning" />
    </div>

    <section class="rsv-panel lg__panel">
      <div class="rsv-panel__head">
        <NTabs type="line" size="small" :value="active" @update:value="switchForm">
          <NTabPane v-for="f in bizForms" :key="f" :name="f" :tab="BIZ_LABELS[f]">
            <template #tab>{{ BIZ_LABELS[f] }}</template>
          </NTabPane>
        </NTabs>
        <span class="rsv-muted lg__num lg__total">共 {{ total }} 条</span>
      </div>

      <div class="rsv-panel__body lg__filters">
        <div class="rsv-toolbar">
          <NInput
            class="lg__search rsv-toolbar__grow"
            :value="keyword"
            size="small"
            clearable
            placeholder="搜索单号、服务、申请人或受约人"
            @update:value="(v: string) => (keyword = v)"
          >
            <template #prefix>
              <RsvIcon name="search" :size="14" />
            </template>
          </NInput>
          <NDatePicker
            class="lg__date"
            :formatted-value="dateFrom || null"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            placeholder="开始日期"
            @update:formatted-value="(v: string | null) => onDate('from', v)"
          />
          <span class="rsv-muted">至</span>
          <NDatePicker
            class="lg__date"
            :formatted-value="dateTo || null"
            type="date"
            size="small"
            value-format="yyyy-MM-dd"
            placeholder="结束日期"
            @update:formatted-value="(v: string | null) => onDate('to', v)"
          />
          <span class="rsv-muted lg__num lg__filtered">筛选出 {{ filteredRows.length }} 条</span>
          <NButton v-if="hasFilter" text type="primary" size="small" @click="clearFilters">清空筛选</NButton>
        </div>

        <div class="rsv-toolbar">
          <span class="rsv-faint">状态分布</span>
          <button
            type="button"
            class="rsv-chip lg__chip"
            :class="{ 'rsv-chip--primary lg__chip--on': statusFilter === '' }"
            @click="setStatus('')"
          >
            全部
            <em>{{ total }}</em>
          </button>
          <button
            v-for="s in statusOptions"
            :key="s"
            type="button"
            class="rsv-chip lg__chip"
            :class="{ 'rsv-chip--primary lg__chip--on': statusFilter === s }"
            @click="setStatus(s)"
          >
            {{ STATUS_LABELS[s] ?? s }}
            <em>{{ statusDist[s] ?? 0 }}</em>
          </button>
          <span v-if="!statusOptions.length" class="rsv-faint">暂无状态分布</span>
        </div>
      </div>

      <NDataTable
        v-if="filteredRows.length"
        class="lg__table"
        :columns="cols"
        :data="filteredRows"
        :loading="loading"
        :row-key="rowKey"
        size="small"
      />
      <RsvEmpty v-else :icon="emptyView.icon" :title="emptyView.title" :description="emptyView.description">
        <NButton v-if="loadFailed || hasFilter" type="primary" size="small" :loading="loading" @click="emptyAction">
          {{ loadFailed ? '重新加载' : '清空筛选' }}
        </NButton>
      </RsvEmpty>

      <div class="rsv-panel__head lg__pager">
        <span class="rsv-muted lg__num">第 {{ pageNum }} / {{ pageCount }} 页</span>
        <NSpace :size="8" align="center">
          <NButton size="small" :disabled="pageNum <= 1" @click="turnPage(-1)">&larr;</NButton>
          <span class="rsv-muted lg__num lg__page">{{ pageNum }} / {{ pageCount }}</span>
          <NButton size="small" :disabled="pageNum >= pageCount" @click="turnPage(1)">&rarr;</NButton>
        </NSpace>
      </div>
    </section>

    <NModal
      :show="!!reopenTarget"
      title="重开订单"
      preset="card"
      :style="MODAL_STYLE"
      @update:show="(v: boolean) => !v && (reopenTarget = null)"
    >
      <p v-if="reopenTarget" class="rsv-muted lg__reopen-tip">
        {{ reopenTarget.orderNo }} · {{ reopenTarget.serviceName }} · 重开后重新占用时段名额
      </p>
      <NInput
        :value="reopenReason"
        type="textarea"
        :rows="3"
        placeholder="请填写重开原因（必填，将记录到订单轨迹）"
        @update:value="(v: string) => (reopenReason = v)"
      />
      <template #footer>
        <NSpace justify="end" :size="8">
          <NButton size="small" quaternary @click="reopenTarget = null">取消</NButton>
          <NButton size="small" type="primary" :loading="reopening" :disabled="!reopenReason" @click="confirmReopen">
            确认重开
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.lg__panel {
  overflow: hidden;
}
/* 20261228-chenweihua：台账表格左右留白 12px，避免贴紧面板边缘 */
.lg__table {
  padding-left: 12px;
  padding-right: 12px;
}
.lg__num {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.lg__filters {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.lg__search {
  max-width: 360px;
}
.lg__date {
  width: 142px;
}
.lg__chip {
  border: 0;
  background: transparent;
  cursor: pointer;
}
.lg__chip em {
  font-style: normal;
  opacity: 0.72;
}
.lg__chip--on {
  font-weight: 600;
}
.lg__pager {
  border-top: 1px solid var(--pv-border-soft);
  border-bottom: 0;
  padding: 10px 18px;
}
@media (max-width: 640px) {
  .lg__search {
    max-width: none;
    flex-basis: 100%;
  }
  .lg__date {
    flex: 1 1 130px;
    width: auto;
  }
}
</style>
