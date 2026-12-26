<script setup lang="ts">
// 20261115-chenweihua：样品验证管理页（规格书 X1：在线送检 → 验收结论+报告 → 合格率统计关联准入终审）。
// 依赖：demo/sample（口径与动作）、PvSampleModals（送检/验收/结论/取消）、PvSampleStats（合格率面板）。
// 被依赖：路由 /partner/samples。约束：验收人≠送检人、报告附件必填、不合格原因必填，口径全在数据层；
//       比率数据层返回 0–1，页面 ×100 展示；写操作只走动作函数，校验失败点名提示且弹窗不关。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  type SampleCheck,
  type SampleStatus,
  compareSamples,
  isPendingOverdue,
  partnerName,
  sampleCategoryLabel,
  sampleMetrics,
  sampleStatusLabel,
  sampleStatusTagType,
  sdb
} from './demo/sample';
import { db } from './demo/store';
import type { PvStatItem } from './demo/theme';
import PvPage from './components/PvPage.vue';
import PvSampleModals from './components/PvSampleModals.vue';
import PvSampleStats from './components/PvSampleStats.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import { useFitPageSize } from './components/useFitPageSize';

defineOptions({ name: 'PvSamples' });

const modals = ref<InstanceType<typeof PvSampleModals> | null>(null);

// 筛选
const keyword = ref('');
const partnerFilter = ref<string | null>(null);
const categoryFilter = ref<string | null>(null);
const statusFilter = ref<string | null>(null);
const specialFilter = ref<string | null>(null);
const searchValues = ref<Record<string, string | null>>({
  partner: null,
  category: null,
  status: null,
  special: null
});
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const categoryOptions = Object.entries(sampleCategoryLabel).map(([value, label]) => ({ label, value }));
const statusOptions = Object.entries(sampleStatusLabel).map(([value, label]) => ({ label, value }));
const specialOptions = [{ label: '待验收超期', value: 'overdue' }];
const filterDefs = [
  { key: 'partner', label: '伙伴', options: partnerOptions.value },
  { key: 'category', label: '类别', options: categoryOptions },
  { key: 'status', label: '状态', options: statusOptions },
  { key: 'special', label: '专项', options: specialOptions }
];
function onFilter(key: string, value: string | null): void {
  searchValues.value[key] = value;
  if (key === 'partner') partnerFilter.value = value;
  if (key === 'category') categoryFilter.value = value;
  if (key === 'status') statusFilter.value = value;
  if (key === 'special') specialFilter.value = value;
}
function onReset(): void {
  keyword.value = '';
  partnerFilter.value = null;
  categoryFilter.value = null;
  statusFilter.value = null;
  specialFilter.value = null;
  searchValues.value = { partner: null, category: null, status: null, special: null };
}

// 指标卡
const metrics = computed(() => sampleMetrics());
const pct = (v: number | null): string => (v === null ? '—' : `${Math.round(v * 100)}%`);
const tab = ref('records');
const statCards = computed<PvStatItem[]>(() => {
  const m = metrics.value;
  const rows: [string, string, string | number, string, PvStatItem['tone']][] = [
    ['total', '送检总数', m.total, 'mdi:flask-outline', 'primary'],
    ['pending', '待验收', m.pending, 'mdi:inbox-outline', 'warning'],
    ['testing', '验证中', m.testing, 'mdi:microscope', 'info'],
    ['passRate', '合格率', pct(m.passRate), 'mdi:percent-outline', 'success'],
    ['overdue', '验收超期', m.pendingOverdue, 'mdi:timer-alert-outline', 'danger'],
    ['failed', '不合格', m.failed, 'mdi:close-circle-outline', 'danger']
  ];
  return rows.map(([key, label, value, icon, tone]) => ({ key, label, value, icon, tone }));
});
function cardActive(key?: string | null): boolean {
  if (!key) return false;
  if (key === 'overdue') return specialFilter.value === 'overdue';
  if (key === 'pending') return statusFilter.value === 'submitted';
  if (key === 'testing') return statusFilter.value === 'testing';
  if (key === 'failed') return statusFilter.value === 'failed';
  return false;
}
function setStatusFilter(v: SampleStatus | null): void {
  statusFilter.value = statusFilter.value === v ? null : v;
  searchValues.value.status = statusFilter.value;
  specialFilter.value = null;
  searchValues.value.special = null;
  tab.value = 'records';
}
function pickCard(key?: string | null): void {
  if (!key) return;
  if (key === 'overdue') {
    specialFilter.value = specialFilter.value === 'overdue' ? null : 'overdue';
    searchValues.value.special = specialFilter.value;
    statusFilter.value = null;
    searchValues.value.status = null;
    tab.value = 'records';
  } else if (key === 'pending') setStatusFilter('submitted');
  else if (key === 'testing') setStatusFilter('testing');
  else if (key === 'failed') setStatusFilter('failed');
}

// 列表（待验收超期最前 → 状态序 → 送检日期降序）
function matchDims(s: SampleCheck): boolean {
  if (partnerFilter.value && s.partnerId !== partnerFilter.value) return false;
  if (categoryFilter.value && s.category !== categoryFilter.value) return false;
  if (statusFilter.value && s.status !== statusFilter.value) return false;
  if (specialFilter.value === 'overdue' && !isPendingOverdue(s)) return false;
  return true;
}
const filtered = computed(() => {
  const k = keyword.value.trim().toLowerCase();
  return sdb.samples
    .filter(s => {
      if (!matchDims(s)) return false;
      if (!k) return true;
      return (
        s.sampleNo.toLowerCase().includes(k) ||
        s.name.toLowerCase().includes(k) ||
        partnerName(s.partnerId).toLowerCase().includes(k) ||
        s.submittedBy.toLowerCase().includes(k)
      );
    })
    .sort((a, b) => {
      const ao = isPendingOverdue(a) ? 0 : 1;
      const bo = isPendingOverdue(b) ? 0 : 1;
      return ao - bo || compareSamples(a, b);
    });
});
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 10 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 10, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

// 表格
const detailTarget = ref<SampleCheck | null>(null);
function renderActions(s: SampleCheck) {
  const btns = [];
  if (s.status === 'submitted') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => modals.value?.openStart(s) },
        { default: () => '启动验收' }
      ),
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'warning', onClick: () => modals.value?.openCancel(s) },
        { default: () => '取消' }
      )
    );
  }
  if (s.status === 'testing') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'success', onClick: () => modals.value?.openConclude(s) },
        { default: () => '出具结论' }
      ),
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'warning', onClick: () => modals.value?.openCancel(s) },
        { default: () => '取消' }
      )
    );
  }
  if (s.status === 'failed') {
    btns.push(
      h(
        NButton,
        { size: 'tiny', quaternary: true, type: 'primary', onClick: () => modals.value?.openSubmit(s) },
        { default: () => '重新送检' }
      )
    );
  }
  btns.push(
    h(NButton, { size: 'tiny', quaternary: true, onClick: () => (detailTarget.value = s) }, { default: () => '详情' })
  );
  return h('div', { class: 'row-actions' }, btns);
}
function renderStatus(s: SampleCheck) {
  // 20261226-chenweihua：状态与超期标记同行显示，不再上下两行
  return h('div', { class: 't-row' }, [
    h(NTag, { size: 'small', type: sampleStatusTagType[s.status], bordered: false }, () => sampleStatusLabel[s.status]),
    isPendingOverdue(s) ? h('span', { class: 'overdue-flag' }, '超期未验收') : null
  ]);
}
// 20261226-chenweihua：所有列统一单行（flex + 省略号），悬浮 title 可看完整文本
const columns: DataTableColumns<SampleCheck> = [
  {
    title: '样品',
    key: 'sampleNo',
    minWidth: 280,
    render: s => {
      const pn = partnerName(s.partnerId);
      return h('div', { class: 't-row', title: `${s.sampleNo} ${s.name} | ${pn}` }, [
        h('span', { class: 't-no' }, s.sampleNo),
        h('span', { class: 't-name' }, s.name),
        h('span', { class: 't-sep' }, '|'),
        h('span', { class: 't-sub' }, pn)
      ]);
    }
  },
  {
    title: '类别 / 规格',
    key: 'category',
    width: 200,
    render: s => {
      const cat = sampleCategoryLabel[s.category];
      return h('div', { class: 't-row', title: `${cat} / ${s.spec}` }, [
        h('span', { class: 't-name' }, cat),
        h('span', { class: 't-sep' }, '/'),
        h('span', { class: 't-sub' }, s.spec)
      ]);
    }
  },
  { title: '数量', key: 'quantity', width: 70, render: s => h('span', { class: 'num' }, s.quantity) },
  {
    title: '轮次',
    key: 'round',
    width: 80,
    render: s => h('span', { class: s.round > 1 ? 'round-badge' : 'num' }, s.round > 1 ? `第${s.round}轮` : '首轮')
  },
  {
    title: '送检',
    key: 'submit',
    width: 190,
    render: s =>
      h('div', { class: 't-row', title: `${s.submittedBy} ${s.submittedAt}` }, [
        h('span', { class: 't-name' }, s.submittedBy),
        h('span', { class: 't-sub num' }, s.submittedAt)
      ])
  },
  {
    title: '验收',
    key: 'inspect',
    width: 190,
    render: s => {
      if (!s.inspector) return h('span', { class: 'muted' }, '—');
      const at = s.concludedAt ?? s.startedAt ?? '—';
      return h('div', { class: 't-row', title: `${s.inspector} ${at}` }, [
        h('span', { class: 't-name' }, s.inspector),
        h('span', { class: 't-sub num' }, at)
      ]);
    }
  },
  { title: '状态', key: 'status', width: 140, render: renderStatus },
  { title: '操作', key: 'actions', width: 170, fixed: 'right', render: renderActions }
];

// 详情（含轮次链）
const detailModalStyle = { width: '600px' };
const detailChain = computed(() => {
  const t = detailTarget.value;
  if (!t) return [];
  const chain: SampleCheck[] = [t];
  let cur = t;
  while (cur.prevId) {
    const prevId = cur.prevId;
    const prev = sdb.samples.find(s => s.id === prevId);
    if (!prev) break;
    chain.unshift(prev);
    cur = prev;
  }
  return chain;
});
const summary = computed(() => {
  const m = metrics.value;
  return `待验收 ${m.pending}（超期 ${m.pendingOverdue}）· 验证中 ${m.testing} · 合格率 ${pct(m.passRate)} · 不合格待复送 ${m.failed}`;
});
// 20261226-chenweihua：验收口径与汇总指标收进页头疑问号（与 desc 同款），不再用整块提示占用首屏高度
const pageDesc = computed(
  () =>
    '供应商在线送检（样品信息+工艺说明）→ 采购方验收（合格/不合格+报告附件）→ 合格率统计关联伙伴档案与准入终审；不合格可整改后重新送检，轮次全程留痕。' +
    ' 验收口径：验收人不得与送检人相同（不相容职务分离）；出具结论必须附验收报告，不合格必须写明原因；送检超 5 天未启动验收计入超期。' +
    ` ${summary.value}。`
);
</script>

<template>
  <PvPage title="样品验证管理" :desc="pageDesc">
    <!--
      20261226-chenweihua：送检记录检索条提到页头行，与标题同排；它只作用于「送检记录」页签，
      切到「合格率统计」时按 v-if 隐藏，不误导成统计页的筛选项。
    -->
    <template #nav>
      <PvSearchBar
        v-if="tab === 'records'"
        placeholder="搜索送检号 / 样品 / 伙伴 / 送检人"
        :keyword="keyword"
        :filters="filterDefs"
        :values="searchValues"
        keyword-width="240px"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>

    <template #actions>
      <NButton type="primary" @click="modals?.openSubmit()">＋ 登记送检</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="cardActive(c.key)"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <NTabs :value="tab" type="line" @update:value="(v: string) => (tab = v)">
      <NTabPane name="records" tab="送检记录" display-directive="show:lazy">
        <div class="tab-body">
          <NDataTable
            :ref="setTable"
            :columns="columns"
            :data="filtered"
            :row-key="(r: SampleCheck) => r.id"
            :pagination="pagination"
            :scroll-x="1320"
            size="small"
          />
        </div>
      </NTabPane>
      <NTabPane name="stats" tab="合格率统计" display-directive="show:lazy">
        <PvSampleStats />
      </NTabPane>
    </NTabs>

    <PvSampleModals ref="modals" />

    <NModal
      :show="Boolean(detailTarget)"
      preset="card"
      title="送检详情"
      :style="detailModalStyle"
      @update:show="(v: boolean) => !v && (detailTarget = null)"
    >
      <template v-if="detailTarget">
        <NDescriptions :column="1" label-placement="left" bordered size="small">
          <NDescriptionsItem label="送检号">{{ detailTarget.sampleNo }}</NDescriptionsItem>
          <NDescriptionsItem label="样品">{{ detailTarget.name }} · {{ detailTarget.spec }}</NDescriptionsItem>
          <NDescriptionsItem label="伙伴">{{ partnerName(detailTarget.partnerId) }}</NDescriptionsItem>
          <NDescriptionsItem label="类别 / 数量">
            {{ sampleCategoryLabel[detailTarget.category] }} · {{ detailTarget.quantity }} 件
          </NDescriptionsItem>
          <NDescriptionsItem label="工艺说明">{{ detailTarget.processNote }}</NDescriptionsItem>
          <NDescriptionsItem label="送检">
            {{ detailTarget.submittedBy }} · {{ detailTarget.submittedAt }} · 第 {{ detailTarget.round }} 轮
          </NDescriptionsItem>
          <NDescriptionsItem label="状态">{{ sampleStatusLabel[detailTarget.status] }}</NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.inspector" label="验收">
            {{ detailTarget.inspector }} · 启动 {{ detailTarget.startedAt ?? '—' }}
            <template v-if="detailTarget.concludedAt">· 结论 {{ detailTarget.concludedAt }}</template>
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.reportUrl" label="报告附件">
            {{ detailTarget.reportUrl }}
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.score !== undefined" label="验证评分">
            {{ detailTarget.score }} 分
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.failReason" label="不合格原因">
            {{ detailTarget.failReason }}
          </NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.note" label="验收意见">{{ detailTarget.note }}</NDescriptionsItem>
          <NDescriptionsItem v-if="detailTarget.cancelReason" label="取消">
            {{ detailTarget.cancelOperator }} · {{ detailTarget.cancelledAt }} · {{ detailTarget.cancelReason }}
          </NDescriptionsItem>
        </NDescriptions>
        <div v-if="detailChain.length > 1" class="chain">
          <div class="chain-title">送检轮次链</div>
          <div v-for="c in detailChain" :key="c.id" class="chain-row">
            <NTag size="small" :type="sampleStatusTagType[c.status]" :bordered="false">
              第{{ c.round }}轮 · {{ sampleStatusLabel[c.status] }}
            </NTag>
            <span class="chain-date num">{{ c.submittedAt }}</span>
            <span v-if="c.failReason" class="chain-reason">{{ c.failReason }}</span>
          </div>
        </div>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="detailTarget = null">关闭</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.tab-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  /* 20261226-chenweihua：去掉页签内容区顶部多余留白 */
  padding-top: 0;
}
/* 20261226-chenweihua：单元格单行容器；主文本与次文本可压缩省略，分隔符与编号不压缩 */
.t-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}
.t-no {
  flex: 0 0 auto;
  font-weight: 600;
  color: var(--pv-text);
}
.t-name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.t-sep {
  flex: 0 0 auto;
  color: var(--pv-faint);
}
.t-sub {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-faint);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.num {
  font-variant-numeric: tabular-nums;
}
.muted {
  color: var(--pv-faint);
}
.round-badge {
  color: var(--pv-warning);
  font-weight: 600;
}
.overdue-flag {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-error);
  white-space: nowrap;
}
.row-actions {
  display: flex;
  gap: 2px;
  flex-wrap: nowrap;
  white-space: nowrap;
}
.chain {
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  background: var(--pv-fill);
}
.chain-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
  margin-bottom: 8px;
}
.chain-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: 12px;
}
.chain-date {
  color: var(--pv-muted);
}
.chain-reason {
  color: var(--pv-error);
}
</style>
