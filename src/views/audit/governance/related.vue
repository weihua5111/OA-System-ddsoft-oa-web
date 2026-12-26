<script setup lang="ts">
// 20261225-chenweihua：FE-W18-08 关联交易审计。
// 关联方清单 + 关联交易台账（类型/审批状态筛选 + 分页）+ 异常标记（占比超阈值红标）；详情抽屉。
// 数据出口：govItEsgApi.related。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { govItEsgApi } from '../api/gov-it-esg-ext-api';
import { errText, toastError } from '../feedback';
import {
  FAIRNESS_MAP,
  RELATED_APPROVAL_MAP,
  RELATED_APPROVAL_OPTIONS,
  RELATED_DEAL_TYPE_MAP,
  RELATION_TYPE_MAP,
  type RelatedApproval,
  type RelatedDealType,
  type RelatedParty,
  type RelatedTransaction
} from '../demo/ext/gov-it-esg';

defineOptions({ name: 'AuditGovRelated' });

const loading = ref(false);
const err = ref('');
const parties = ref<RelatedParty[]>([]);
const rows = ref<RelatedTransaction[]>([]);
const total = ref(0);

const query = reactive({
  type: null as RelatedDealType | null,
  approval: null as RelatedApproval | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const DEAL_TYPE_OPTIONS = (Object.keys(RELATED_DEAL_TYPE_MAP) as RelatedDealType[]).map(k => ({
  label: RELATED_DEAL_TYPE_MAP[k],
  value: k
}));

const partyName = (id: string) => parties.value.find(p => p.id === id)?.name || id;
const partyRelation = (id: string) => {
  const p = parties.value.find(x => x.id === id);
  return p ? RELATION_TYPE_MAP[p.relationType] : '';
};

const fairnessTagType = (f: string): 'success' | 'warning' | 'error' => {
  if (f === 'FAIR') return 'success';
  if (f === 'DEBATABLE') return 'warning';
  return 'error';
};

const approvalTagType = (a: string): 'success' | 'warning' | 'error' => {
  if (a === 'APPROVED') return 'success';
  if (a === 'PENDING') return 'warning';
  return 'error';
};

const ABNORMAL_RATIO = 15;

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [partyList, txPage] = await Promise.all([
      govItEsgApi.related.parties(),
      govItEsgApi.related.txPage({
        type: query.type || undefined,
        approval: query.approval || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      })
    ]);
    parties.value = partyList || [];
    rows.value = txPage.rows || [];
    total.value = txPage.total || 0;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.type = null;
  query.approval = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

const detail = reactive({ show: false, item: null as RelatedTransaction | null });

async function openDetail(item: RelatedTransaction): Promise<void> {
  try {
    detail.item = await govItEsgApi.related.txDetail(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

const columns = [
  { title: '编号', key: 'code', width: 100, render: (r: RelatedTransaction) => h('span', { class: 'mono' }, r.code) },
  {
    title: '交易对手',
    key: 'counterpartyId',
    minWidth: 170,
    render: (r: RelatedTransaction) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => partyName(r.counterpartyId)),
        h('div', { class: 'sub-text' }, partyRelation(r.counterpartyId))
      ])
  },
  { title: '类型', key: 'type', width: 100, render: (r: RelatedTransaction) => RELATED_DEAL_TYPE_MAP[r.type] },
  {
    title: '金额（万元）',
    key: 'amountWan',
    width: 110,
    render: (r: RelatedTransaction) => h('span', { class: 'nowrap' }, r.amountWan.toLocaleString())
  },
  {
    title: '占比',
    key: 'ratioPct',
    width: 120,
    render: (r: RelatedTransaction) =>
      h('div', { class: 'ratio-cell' }, [
        h('span', { class: { abnormal: r.ratioPct > ABNORMAL_RATIO } }, `${r.ratioPct}%`),
        r.ratioPct > ABNORMAL_RATIO ? h(NTag, { size: 'tiny', bordered: false, type: 'error' }, () => '占比偏高') : null
      ])
  },
  {
    title: '定价公允性',
    key: 'fairness',
    width: 110,
    render: (r: RelatedTransaction) =>
      h(NTag, { size: 'small', bordered: false, type: fairnessTagType(r.fairness) }, () => FAIRNESS_MAP[r.fairness])
  },
  {
    title: '审批状态',
    key: 'approval',
    width: 100,
    render: (r: RelatedTransaction) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: approvalTagType(r.approval) },
        () => RELATED_APPROVAL_MAP[r.approval]
      )
  },
  {
    title: '交易日期',
    key: 'dealAt',
    width: 100,
    render: (r: RelatedTransaction) => h('span', { class: 'nowrap' }, r.dealAt)
  },
  {
    title: '操作',
    key: 'ops',
    width: 90,
    render: (r: RelatedTransaction) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
  }
];
</script>

<template>
  <AuditPage title="关联交易审计" desc="关联方清单与关联交易台账：交易类型、金额占比、定价公允性、审批状态与异常标记">
    <template #actions>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <NSpin :show="loading">
      <div class="card">
        <div class="card-head">
          <span class="card-title">关联方清单（{{ parties.length }}）</span>
        </div>
        <div class="party-grid">
          <div v-for="p in parties" :key="p.id" class="party-item">
            <div class="party-name">{{ p.name }}</div>
            <div class="party-meta">
              <NTag size="tiny" :bordered="false" type="info">{{ RELATION_TYPE_MAP[p.relationType] }}</NTag>
              <span>{{ p.contact }}</span>
            </div>
          </div>
          <NEmpty v-if="!parties.length" description="暂无关联方" size="small" />
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <span class="card-title">关联交易台账</span>
          <div class="filters">
            <NSelect
              v-model:value="query.type"
              size="small"
              placeholder="交易类型"
              clearable
              :options="DEAL_TYPE_OPTIONS"
              style="width: 120px"
              @update:value="search"
            />
            <NSelect
              v-model:value="query.approval"
              size="small"
              placeholder="审批状态"
              clearable
              :options="RELATED_APPROVAL_OPTIONS"
              style="width: 120px"
              @update:value="search"
            />
            <NInput
              v-model:value="query.keyword"
              size="small"
              placeholder="对手方 / 编号 / 负责人"
              clearable
              style="width: 200px"
              @keyup.enter="search"
            />
            <NButton size="small" type="primary" @click="search">查询</NButton>
            <NButton size="small" @click="reset">重置</NButton>
          </div>
        </div>
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(r: RelatedTransaction) => r.id"
        >
          <template #empty>
            <NEmpty description="暂无关联交易记录" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>
    </NSpin>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ partyName(detail.item.counterpartyId) }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" type="info">
              {{ RELATION_TYPE_MAP[parties.find(p => p.id === detail.item?.counterpartyId)?.relationType || ''] }}
            </NTag>
            <span>编号 {{ detail.item.code }}</span>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>交易类型</label>
            {{ RELATED_DEAL_TYPE_MAP[detail.item.type] }}
          </div>
          <div>
            <label>金额（万元）</label>
            {{ detail.item.amountWan.toLocaleString() }}
          </div>
          <div>
            <label>占同类交易比例</label>
            {{ detail.item.ratioPct }}%
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>定价公允性</label>
            {{ FAIRNESS_MAP[detail.item.fairness] }}
          </div>
          <div>
            <label>审批状态</label>
            {{ RELATED_APPROVAL_MAP[detail.item.approval] }}
          </div>
          <div>
            <label>交易日期</label>
            {{ detail.item.dealAt }}
          </div>
        </div>

        <div class="d-block">
          <label>经办部门</label>
          <p>{{ detail.item.ownerName }}</p>
        </div>
        <div class="d-block">
          <label>交易说明</label>
          <p>{{ detail.item.desc || '-' }}</p>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding-bottom: 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.party-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
}
.party-item {
  padding: 12px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.party-name {
  font-size: 13px;
  color: var(--pv-text);
}
.party-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 6px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.nowrap) {
  white-space: nowrap;
}
.dt :deep(.ratio-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.dt :deep(.abnormal) {
  color: var(--pv-error);
  font-weight: 600;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
</style>
