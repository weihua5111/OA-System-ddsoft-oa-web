<script setup lang="ts">
// 20261226：需求追溯 FE-W19-02（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：W19-04 价值审计。
// 价值创造指标（EVA / 经济增加值 / 降本增效 / 管理提升项）与价值贡献明细表（类型 / 认定状态筛选 + 分页）；
// 价值贡献排行榜（纯 CSS 条）、记录详情抽屉、价值认定内存操作。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import SpecialMethodPanel from '../special/parts/SpecialMethodPanel.vue';
import { c10StratCoreApi, stratCoreApi } from '../api/strat-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { exportTableCsv, fileStamp, requireFields } from '../demo/ext/depth-C10';
import type { ValueCmd, ValueItem, ValueStatus, ValueType } from '../demo/ext/strat-core';
import { VALUE_STATUS_MAP, VALUE_TYPE_MAP, VALUE_TYPE_OPTIONS } from '../demo/ext/strat-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditStrategyValue' });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function todayStr(): string {
  return nowText().slice(0, 10);
}

// 演示态认定轨迹（模块级响应式，会话内保留）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
function ensureTrail(id: string, seed: TrailEntry[]): TrailEntry[] {
  if (!trailMap[id]) trailMap[id] = seed;
  return trailMap[id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  const list = trailMap[id];
  list.unshift({ at: nowText(), action, operator: '审计专员（演示）', note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<ValueItem[]>([]);
const total = ref(0);
const summary = ref({ eva: 0, economicAdded: 0, costDown: 0, mgmtItems: 0, confirmed: 0 });

const query = reactive({
  type: null as ValueType | null,
  status: null as ValueStatus | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const s = (query.pageNum - 1) * query.pageSize + 1;
  const e = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${s}-${e} 条 / 共 ${total.value} 条`;
});

const statusOptions = Object.entries(VALUE_STATUS_MAP).map(([value, label]) => ({ label, value }));

const rankList = computed(() => [...rows.value].sort((a, b) => b.contribution - a.contribution).slice(0, 6));
const maxContribution = computed(() => Math.max(1, ...rows.value.map(r => r.contribution)));

function statusTagType(s: ValueStatus): 'warning' | 'success' | 'error' {
  if (s === 'CONFIRMED') return 'success';
  if (s === 'REJECTED') return 'error';
  return 'warning';
}

function typeTagType(t: ValueType): 'info' | 'success' | 'warning' | 'default' {
  if (t === 'EVA') return 'info';
  if (t === 'COST_DOWN') return 'success';
  if (t === 'EFFICIENCY') return 'warning';
  return 'default';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, sum] = await Promise.all([
      stratCoreApi.value.page({
        type: query.type || undefined,
        status: query.status || undefined,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      stratCoreApi.value.summary()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    summary.value = sum;
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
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
  query.status = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as ValueItem | null });

function initialRecognizeAction(status: ValueStatus): string {
  if (status === 'CONFIRMED') return '认定通过（演示初始状态）';
  if (status === 'REJECTED') return '认定驳回（演示初始状态）';
  return '认定状态更新（演示初始状态）';
}

function openDetail(item: ValueItem): void {
  ensureTrail(item.id, [
    {
      at: item.year ? `${item.year}-12-31` : todayStr(),
      action: '价值贡献登记',
      operator: item.ownerName || '审计组'
    },
    ...(item.status !== 'PENDING' && item.recognizedAt
      ? [{ at: item.recognizedAt, action: initialRecognizeAction(item.status), operator: '审计组' }]
      : [])
  ]);
  detail.item = item;
  detail.show = true;
}

const RECOGNIZE_TEXT: Record<ValueStatus, string> = {
  CONFIRMED: '已认定通过',
  REJECTED: '已驳回未通过',
  PENDING: '已恢复待认定'
};

const RECOGNIZE_ACTION: Record<ValueStatus, string> = {
  CONFIRMED: '认定通过',
  REJECTED: '认定驳回',
  PENDING: '恢复待认定'
};

async function recognize(status: ValueStatus): Promise<void> {
  if (!detail.item) return;
  const target = detail.item;
  try {
    await stratCoreApi.value.recognize(target.id, status);
    pushTrail(
      target.id,
      RECOGNIZE_ACTION[status],
      `认定状态：${VALUE_STATUS_MAP[target.status]} → ${VALUE_STATUS_MAP[status]}`
    );
    toastOk(`${RECOGNIZE_TEXT[status]}，轨迹已记录`);
    await load();
    if (detail.item) detail.item = { ...detail.item, status, recognizedAt: status === 'PENDING' ? null : todayStr() };
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 新增 / 编辑 / 删除 / 导出 ----------------

const valueModal = reactive({ show: false, saving: false, editingId: '', form: emptyValue() });

function emptyValue(): ValueCmd {
  return {
    projectName: '',
    type: 'EVA',
    contribution: 0,
    dept: '',
    ownerName: '',
    year: new Date().getFullYear(),
    note: ''
  };
}

function openCreate(): void {
  valueModal.editingId = '';
  valueModal.form = emptyValue();
  valueModal.show = true;
}

function openEdit(item: ValueItem): void {
  if (item.status === 'CONFIRMED') {
    toastError('已认定记录为只读，如需调整请先在详情中驳回');
    return;
  }
  valueModal.editingId = item.id;
  valueModal.form = {
    projectName: item.projectName,
    type: item.type,
    contribution: item.contribution,
    dept: item.dept,
    ownerName: item.ownerName,
    year: item.year,
    note: item.note
  };
  valueModal.show = true;
}

async function submitValue(): Promise<void> {
  const f = valueModal.form;
  const msg = requireFields([
    { label: '价值项目名称', value: f.projectName },
    { label: '归属部门', value: f.dept },
    { label: '责任人', value: f.ownerName }
  ]);
  if (msg) {
    toastError(msg);
    return;
  }
  if (!Number.isFinite(Number(f.contribution)) || Number(f.contribution) < 0) {
    toastError('贡献金额必须为不小于 0 的数字');
    return;
  }
  valueModal.saving = true;
  try {
    if (valueModal.editingId) {
      await c10StratCoreApi.value.update(valueModal.editingId, f);
      toastOk('价值记录已更新');
    } else {
      await c10StratCoreApi.value.create(f);
      toastOk('价值贡献记录已新增（待认定）');
    }
    valueModal.show = false;
    await load();
    if (detail.item && detail.item.id === valueModal.editingId) {
      const fresh = rows.value.find(r => r.id === valueModal.editingId);
      if (fresh) detail.item = fresh;
    }
  } catch (e) {
    toastError(e);
  } finally {
    valueModal.saving = false;
  }
}

async function removeValue(item: ValueItem): Promise<void> {
  try {
    await c10StratCoreApi.value.remove(item.id);
    toastOk(`价值记录 ${item.code} 已删除`);
    if (detail.item?.id === item.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportCsv(): Promise<void> {
  try {
    const page = await stratCoreApi.value.page({
      type: query.type || undefined,
      status: query.status || undefined,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出数据');
      return;
    }
    exportTableCsv(
      `价值审计明细-${fileStamp()}.csv`,
      [
        { title: '编号', key: 'code' },
        { title: '项目', key: 'projectName' },
        { title: '类型', render: (r: ValueItem) => VALUE_TYPE_MAP[r.type] },
        { title: '贡献(万元)', key: 'contribution' },
        { title: '状态', render: (r: ValueItem) => VALUE_STATUS_MAP[r.status] },
        { title: '部门', key: 'dept' },
        { title: '责任人', key: 'ownerName' },
        { title: '年度', key: 'year' },
        { title: '认定日期', key: 'recognizedAt' },
        { title: '说明', key: 'note' }
      ],
      page.rows
    );
    toastOk(`已按当前筛选导出 ${page.rows.length} 条价值记录（CSV）`);
  } catch (e) {
    toastError(e, '导出失败');
  }
}

const valueColumns = [
  { title: '编号', key: 'code', width: 108, render: (r: ValueItem) => h('span', { class: 'mono' }, r.code) },
  {
    title: '价值贡献项目',
    key: 'projectName',
    minWidth: 180,
    render: (r: ValueItem) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.projectName)
  },
  {
    title: '类型',
    key: 'type',
    width: 100,
    render: (r: ValueItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: typeTagType(r.type) }, () => VALUE_TYPE_MAP[r.type])
  },
  {
    title: '部门 / 责任人',
    key: 'dept',
    width: 150,
    render: (r: ValueItem) => h('span', { class: 'ellipsis' }, `${r.dept} · ${r.ownerName}`)
  },
  {
    title: '贡献（万元）',
    key: 'contribution',
    width: 110,
    render: (r: ValueItem) => h('span', { class: 'num' }, String(r.contribution))
  },
  {
    title: '认定状态',
    key: 'status',
    width: 100,
    render: (r: ValueItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: statusTagType(r.status) }, () => VALUE_STATUS_MAP[r.status])
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: ValueItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        r.status !== 'CONFIRMED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑')
          : null,
        h(
          NPopconfirm,
          { onPositiveClick: () => removeValue(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除价值记录 ${r.code}？仅作用于演示内存态。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage title="价值审计" desc="价值创造指标与贡献认定；EVA、经济增加值、降本增效与管理提升项按口径复核认定">
    <PageAiAdvice page-key="strategy/value" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="价值类型"
          clearable
          :options="VALUE_TYPE_OPTIONS"
          class="w-120"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="认定状态"
          clearable
          :options="statusOptions"
          class="w-110"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="项目 / 部门 / 责任人"
          clearable
          class="w-220"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增价值记录</NButton>
    </template>

    <div class="kpi-row">
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.eva }}</span>
        <span class="kpi-label">EVA 价值增值（万元）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.economicAdded }}</span>
        <span class="kpi-label">经济增加值（万元）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.costDown }}</span>
        <span class="kpi-label">降本增效金额（万元）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.mgmtItems }}</span>
        <span class="kpi-label">管理提升项（项）</span>
      </div>
      <div class="kpi-cell">
        <span class="kpi-num">{{ summary.confirmed }}</span>
        <span class="kpi-label">已认定记录（项）</span>
      </div>
    </div>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="layout">
      <div class="card">
        <NSpin :show="loading">
          <NDataTable
            class="dt"
            :columns="valueColumns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: ValueItem) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无价值贡献记录，可登记 EVA/降本增效等贡献" size="small">
                <NButton size="small" type="primary" @click="openCreate">新增价值记录</NButton>
              </NEmpty>
            </template>
          </NDataTable>
        </NSpin>
        <div class="pager">
          <span class="pager-text">{{ rangeText }}</span>
          <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
          <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </div>

      <div class="card">
        <div class="card-title">价值贡献排行榜</div>
        <div class="rank-list">
          <div v-for="(r, i) in rankList" :key="r.id" class="rank-row">
            <span class="rank-no">{{ i + 1 }}</span>
            <div class="rank-main">
              <div class="rank-head">
                <span class="rank-name" :title="r.projectName">{{ r.projectName }}</span>
                <span class="rank-val">{{ r.contribution }} 万元</span>
              </div>
              <div class="rank-track">
                <i
                  class="rank-fill"
                  :class="{ pending: r.status === 'PENDING', reject: r.status === 'REJECTED' }"
                  :style="{ width: `${Math.round((r.contribution / maxContribution) * 100)}%` }"
                />
              </div>
              <div class="rank-meta">
                {{ r.dept }} · {{ VALUE_TYPE_MAP[r.type] }}
                <NTag size="tiny" :bordered="false" :type="statusTagType(r.status)">
                  {{ VALUE_STATUS_MAP[r.status] }}
                </NTag>
              </div>
            </div>
          </div>
          <div v-if="!rankList.length && !loading"><NEmpty description="暂无排行数据" size="small" /></div>
        </div>
      </div>
    </div>

    <!-- 价值记录详情 -->
    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.projectName }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="typeTagType(detail.item.type)">
              {{ VALUE_TYPE_MAP[detail.item.type] }}
            </NTag>
            <NTag size="small" :bordered="false" :type="statusTagType(detail.item.status)">
              {{ VALUE_STATUS_MAP[detail.item.status] }}
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>价值类型</label>
            {{ VALUE_TYPE_MAP[detail.item.type] }}
          </div>
          <div>
            <label>贡献金额</label>
            {{ detail.item.contribution }} 万元
          </div>
          <div>
            <label>年度</label>
            {{ detail.item.year }} 年
          </div>
          <div>
            <label>归属部门</label>
            {{ detail.item.dept }}
          </div>
          <div>
            <label>责任人</label>
            {{ detail.item.ownerName }}
          </div>
          <div>
            <label>认定日期</label>
            {{ detail.item.recognizedAt || '待认定' }}
          </div>
        </div>
        <div class="d-block">
          <label>认定说明</label>
          <p>{{ detail.item.note || '-' }}</p>
        </div>
        <div class="d-block">
          <label>认定轨迹（{{ trailMap[detail.item.id]?.length || 0 }}）</label>
          <ul v-if="trailMap[detail.item.id]?.length" class="trail-list">
            <li v-for="(t, i) in trailMap[detail.item.id]" :key="i" class="trail-item">
              <span class="trail-dot" />
              <div class="trail-body">
                <div class="trail-head">
                  <b>{{ t.action }}</b>
                  <span class="mono">{{ t.at }}</span>
                </div>
                <div class="trail-meta">
                  {{ t.operator }}
                  <template v-if="t.note">· {{ t.note }}</template>
                </div>
              </div>
            </li>
          </ul>
          <NEmpty v-else description="暂无认定轨迹" size="small" />
        </div>
        <div class="m-foot">
          <NButton
            v-if="detail.item.status !== 'CONFIRMED'"
            size="small"
            type="primary"
            @click="openEdit(detail.item!)"
          >
            编辑
          </NButton>
          <NPopconfirm :positive-button-props="{ type: 'error' }" @positive-click="removeValue(detail.item!)">
            <template #trigger>
              <NButton size="small" type="error" ghost>删除</NButton>
            </template>
            确认删除该价值记录？仅作用于演示内存态。
          </NPopconfirm>
          <NPopconfirm v-if="detail.item.status !== 'CONFIRMED'" @positive-click="recognize('CONFIRMED')">
            <template #trigger>
              <NButton size="small" type="primary">认定通过</NButton>
            </template>
            确认认定「{{ detail.item.projectName }}」价值贡献通过？操作将记录认定轨迹。
          </NPopconfirm>
          <NPopconfirm v-if="detail.item.status !== 'REJECTED'" @positive-click="recognize('REJECTED')">
            <template #trigger>
              <NButton size="small" type="error">未通过</NButton>
            </template>
            确认驳回该价值贡献认定？驳回后可恢复待认定。
          </NPopconfirm>
          <NPopconfirm v-if="detail.item.status !== 'PENDING'" @positive-click="recognize('PENDING')">
            <template #trigger>
              <NButton size="small">恢复待认定</NButton>
            </template>
            确认将该记录恢复为待认定状态？
          </NPopconfirm>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal
      v-model:show="valueModal.show"
      preset="card"
      :title="valueModal.editingId ? '编辑价值贡献记录' : '新增价值贡献记录'"
      style="width: 620px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            项目名称
            <i>*</i>
          </label>
          <NInput v-model:value="valueModal.form.projectName" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>价值类型</label>
          <NSelect v-model:value="valueModal.form.type" size="small" :options="VALUE_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>贡献金额(万元)</label>
          <NInput v-model:number="valueModal.form.contribution" size="small" />
        </div>
        <div class="f-row">
          <label>
            归属部门
            <i>*</i>
          </label>
          <NInput v-model:value="valueModal.form.dept" size="small" />
        </div>
        <div class="f-row">
          <label>
            责任人
            <i>*</i>
          </label>
          <NInput v-model:value="valueModal.form.ownerName" size="small" />
        </div>
        <div class="f-row">
          <label>年度</label>
          <NInput v-model:number="valueModal.form.year" size="small" />
        </div>
        <div class="f-row span2">
          <label>说明</label>
          <NInput v-model:value="valueModal.form.note" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="valueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="valueModal.saving" @click="submitValue">保存</NButton>
        </div>
      </template>
    </NModal>
    <SpecialMethodPanel type-key="strategy/value" />
  </AuditPage>
</template>

<style scoped>
.kpi-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
.kpi-cell {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-left: 16px;
  border-left: 1px solid var(--pv-border-soft);
}
.kpi-cell:first-child {
  padding-left: 0;
  border-left: 0;
}
.kpi-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.w-110 {
  width: 110px;
}
.w-120 {
  width: 120px;
}
.w-220 {
  width: 220px;
}
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.card-title {
  margin-bottom: 12px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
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
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  max-width: 200px;
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text);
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
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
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
.rank-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rank-row {
  display: flex;
  gap: 10px;
  min-width: 0;
}
.rank-no {
  flex: 0 0 20px;
  height: 20px;
  line-height: 20px;
  text-align: center;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.rank-main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rank-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.rank-name {
  font-size: 12px;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.rank-val {
  flex: 0 0 auto;
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.rank-track {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.rank-fill {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color) / 0.7);
}
.rank-fill.pending {
  background: rgb(var(--warning-color) / 0.7);
}
.rank-fill.reject {
  background: rgb(var(--error-color) / 0.6);
}
.rank-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11px;
  color: var(--pv-muted);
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
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}
.trail-list {
  list-style: none;
  margin: 0;
  padding: 0 0 0 4px;
}
.trail-item {
  position: relative;
  display: flex;
  gap: 10px;
  padding: 0 0 14px 14px;
  border-left: 1px solid var(--pv-border-soft);
}
.trail-item:last-child {
  padding-bottom: 0;
}
.trail-dot {
  position: absolute;
  left: -4px;
  top: 3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--pv-primary);
}
.trail-body {
  min-width: 0;
}
.trail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.trail-head .mono {
  font-size: 11px;
  color: var(--pv-muted);
}
.trail-meta {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 110px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
</style>
