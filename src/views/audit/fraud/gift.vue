<script setup lang="ts">
// 20261225-chenweihua：FE-W07-09 礼品登记与上交。
// 礼品台账（状态/类型 + 关键词 + 分页），登记弹窗，上交/退回/报备为内存操作，顶部统计卡汇总。
// 数据出口：fraudIntegrityApi.gift。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NEmpty, NInput, NModal, NPopconfirm, NSelect, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import PanelCard from '../components/PanelCard.vue';
import { fraudIntegrityApi } from '../api/fraud-integrity-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp, removeSelectedRows } from '../demo/ext/depth-C07';
import type { GiftItem, GiftStatus, GiftType } from '../demo/ext/fraud-integrity';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

// 类型适配：NInput 的 value/type 声明未覆盖 number 场景（运行时原生透传）；
// 以下仅做模板类型收口，显示与赋值行为和原 v-model + type="number" 完全一致。
const numberInputType = 'number' as string as 'text';
const inputText = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const setInputValue = (target: object, key: string, value: string): void => {
  (target as Record<string, unknown>)[key] = value;
};

defineOptions({ name: 'FraudGift' });

const loading = ref(false);
const err = ref('');
const rows = ref<GiftItem[]>([]);
const total = ref(0);
const stats = reactive({ total: 0, registered: 0, reported: 0, handed: 0, returned: 0 });

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}
function nowText(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

// 演示态处置轨迹（模块级响应式，会话内保留）
type TrailEntry = { at: string; action: string; operator: string; note?: string };
const trailMap = reactive<Record<string, TrailEntry[]>>({});
const GIFT_INITIAL_ACTION: Record<GiftItem['status'], string> = {
  REGISTERED: '礼品登记',
  REPORTED: '已报备（演示初始状态）',
  HANDED: '已上交（演示初始状态）',
  RETURNED: '已退回（演示初始状态）'
};

function ensureTrail(g: GiftItem): TrailEntry[] {
  if (!trailMap[g.id]) {
    trailMap[g.id] = [
      { at: g.registerDate, action: '礼品登记', operator: '登记人', note: `${g.name}（${g.type}）` },
      ...(g.status !== 'REGISTERED'
        ? [
            {
              at: g.registerDate,
              action: GIFT_INITIAL_ACTION[g.status],
              operator: '纪检监察部'
            }
          ]
        : [])
    ];
  }
  return trailMap[g.id];
}
function pushTrail(id: string, action: string, note?: string): void {
  trailMap[id] ||= [];
  trailMap[id].unshift({ at: nowText(), action, operator: '纪检监察部（演示）', note });
}

const historyModal = reactive({ show: false, item: null as GiftItem | null });
function openHistory(g: GiftItem): void {
  ensureTrail(g);
  historyModal.item = g;
  historyModal.show = true;
}

const query = reactive({
  status: null as GiftStatus | null,
  type: null as GiftType | null,
  keyword: '',
  pageNum: 1,
  pageSize: 10
});

const STATUS_MAP: Record<GiftStatus, { label: string; type: 'default' | 'info' | 'success' | 'warning' }> = {
  REGISTERED: { label: '已登记', type: 'default' },
  REPORTED: { label: '已报备', type: 'info' },
  HANDED: { label: '已上交', type: 'success' },
  RETURNED: { label: '已退回', type: 'warning' }
};
const STATUS_OPTIONS = (Object.keys(STATUS_MAP) as GiftStatus[]).map(v => ({
  label: STATUS_MAP[v].label,
  value: v
}));
const TYPE_OPTIONS: GiftType[] = ['礼品', '礼金', '有价证券', '宴请', '其他'];

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await fraudIntegrityApi.gift.page({
      status: query.status,
      type: query.type,
      keyword: query.keyword.trim() || undefined,
      pageNum: query.pageNum,
      pageSize: query.pageSize
    });
    rows.value = page.rows || [];
    total.value = page.total || 0;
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

async function loadStats(): Promise<void> {
  const s = await fraudIntegrityApi.gift.stats();
  Object.assign(stats, s);
}

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.status = null;
  query.type = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

onMounted(async () => {
  await Promise.all([load(), loadStats()]);
});

// ---------------- 登记 ----------------

const modal = reactive({
  show: false,
  saving: false,
  editingId: null as string | null,
  form: { name: '', type: '礼品' as GiftType, giver: '', giverUnit: '', value: 0, desc: '' }
});

function openCreate(): void {
  modal.editingId = null;
  modal.form = { name: '', type: '礼品', giver: '', giverUnit: '', value: 0, desc: '' };
  modal.show = true;
}

function openEdit(g: GiftItem): void {
  modal.editingId = g.id;
  modal.form = {
    name: g.name,
    type: g.type,
    giver: g.giver,
    giverUnit: g.giverUnit,
    value: g.value,
    desc: g.desc
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  if (!modal.form.name.trim()) {
    toastError('请填写礼品名称');
    return;
  }
  const value = Number(modal.form.value);
  if (!Number.isFinite(value) || value < 0) {
    toastError('礼品金额必须为不小于 0 的数字');
    return;
  }
  modal.saving = true;
  try {
    if (modal.editingId) {
      await fraudIntegrityApi.gift.update(modal.editingId, { ...modal.form, value });
      pushTrail(modal.editingId, '编辑礼品登记', modal.form.name);
      toastOk('礼品记录已更新');
    } else {
      await fraudIntegrityApi.gift.create({ ...modal.form, value });
      toastOk('礼品已登记');
    }
    modal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function removeRow(g: GiftItem): Promise<void> {
  try {
    await fraudIntegrityApi.gift.remove(g.id);
    toastOk('礼品记录已删除（演示内存态，刷新后复位）');
    if (historyModal.item?.id === g.id) historyModal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  }
}

const checkedRowKeys = ref<Array<string | number>>([]);
const batchRemoving = ref(false);

function onCheckChange(keys: Array<string | number>): void {
  checkedRowKeys.value = keys;
}

async function batchRemoveRows(): Promise<void> {
  if (!checkedRowKeys.value.length || batchRemoving.value) return;
  batchRemoving.value = true;
  const selectedIds = new Set(checkedRowKeys.value);
  // HANDED（已上交）记录受数据层保护禁止删除，批量时先剔除并提示
  const targets = rows.value.filter(r => selectedIds.has(r.id) && r.status !== 'HANDED');
  const skipped = selectedIds.size - targets.length;
  try {
    const count = await removeSelectedRows({
      rows: targets,
      keys: targets.map(r => r.id),
      keyOf: r => r.id,
      remove: r => fraudIntegrityApi.gift.remove(r.id)
    });
    checkedRowKeys.value = [];
    toastOk(
      `已批量删除 ${count} 条礼品记录${skipped ? `，跳过 ${skipped} 条已上交记录` : ''}（演示内存态，刷新后复位）`
    );
    if (historyModal.item && selectedIds.has(historyModal.item.id)) historyModal.show = false;
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  } finally {
    batchRemoving.value = false;
  }
}

async function exportRows(): Promise<void> {
  try {
    const page = await fraudIntegrityApi.gift.page({
      status: query.status,
      type: query.type,
      keyword: query.keyword.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的礼品记录');
      return;
    }
    downloadCsv(
      `礼品登记台账_${fileStamp()}.csv`,
      ['编号', '礼品名称', '类型', '赠送方', '赠送方单位', '金额(元)', '状态', '登记日期', '情况说明'],
      page.rows.map(g => [
        g.code,
        g.name,
        g.type,
        g.giver,
        g.giverUnit,
        g.value,
        STATUS_MAP[g.status].label,
        g.registerDate,
        g.desc
      ])
    );
    toastOk(`已导出 ${page.rows.length} 条礼品记录（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 上交 / 退回 / 报备 ----------------

async function hand(row: GiftItem): Promise<void> {
  try {
    await fraudIntegrityApi.gift.hand(row.id);
    pushTrail(row.id, '礼品上交', `状态流转：${STATUS_MAP[row.status].label} → 已上交`);
    toastOk('礼品已上交，轨迹已记录');
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  }
}

async function back(row: GiftItem): Promise<void> {
  try {
    await fraudIntegrityApi.gift.return(row.id);
    pushTrail(row.id, '礼品退回', `状态流转：${STATUS_MAP[row.status].label} → 已退回`);
    toastOk('礼品已退回，轨迹已记录');
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  }
}

async function report(row: GiftItem): Promise<void> {
  try {
    await fraudIntegrityApi.gift.report(row.id);
    pushTrail(row.id, '礼品报备', `状态流转：${STATUS_MAP[row.status].label} → 已报备`);
    toastOk('已报备，轨迹已记录');
    await Promise.all([load(), loadStats()]);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 礼品台账表格列 ----------------

const giftColumns: DataTableColumns<GiftItem> = [
  { type: 'selection' },
  { title: '编号', key: 'code', width: 100, render: (g: GiftItem) => h('span', { class: 'mono' }, g.code) },
  {
    title: '礼品名称',
    key: 'name',
    render: (g: GiftItem) => h('div', { class: 'ellipsis', title: g.name }, g.name)
  },
  { title: '类型', key: 'type', width: 90, render: (g: GiftItem) => g.type },
  {
    title: '赠送方',
    key: 'giver',
    render: (g: GiftItem) =>
      h('div', {}, [h('div', { class: 'cell-main' }, g.giver), h('div', { class: 'cell-sub' }, g.giverUnit)])
  },
  {
    title: '金额(元)',
    key: 'value',
    width: 100,
    render: (g: GiftItem) => h('span', { class: 'num' }, g.value.toLocaleString())
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (g: GiftItem) =>
      h(NTag, { size: 'tiny', bordered: false, type: STATUS_MAP[g.status].type }, () => STATUS_MAP[g.status].label)
  },
  {
    title: '登记日期',
    key: 'registerDate',
    width: 110,
    render: (g: GiftItem) => h('span', { class: 'num' }, g.registerDate)
  },
  {
    title: '操作',
    key: 'ops',
    width: 360,
    fixed: 'right',
    render: (g: GiftItem) => {
      const canAct = g.status === 'REGISTERED' || g.status === 'REPORTED';
      const editable = g.status !== 'HANDED';
      return h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openHistory(g) }, () => '轨迹'),
        editable
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(g) }, () => '编辑')
          : null,
        editable
          ? h(
              NPopconfirm,
              { onPositiveClick: () => removeRow(g) },
              {
                trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
                default: () => `确认删除礼品记录「${g.code}」？已上交记录受台账保护不可删除。`
              }
            )
          : null,
        g.status === 'REGISTERED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => report(g) },
              {
                trigger: () => h(NButton, { text: true, type: 'info', size: 'tiny' }, () => '报备'),
                default: () => `确认将「${g.code}」向纪检监察部报备？`
              }
            )
          : null,
        canAct
          ? h(
              NPopconfirm,
              { onPositiveClick: () => hand(g) },
              {
                trigger: () => h(NButton, { text: true, type: 'success', size: 'tiny' }, () => '上交'),
                default: () => `确认将「${g.code}」登记上交？`
              }
            )
          : null,
        canAct
          ? h(
              NPopconfirm,
              { onPositiveClick: () => back(g) },
              {
                trigger: () => h(NButton, { text: true, type: 'warning', size: 'tiny' }, () => '退回'),
                default: () => `确认将「${g.code}」退回赠送方？`
              }
            )
          : null,
        g.status === 'HANDED' || g.status === 'RETURNED' ? h('span', { class: 'muted' }, '已办结') : null
      ]);
    }
  }
];
</script>

<template>
  <AuditPage title="礼品登记与上交" desc="对外往来中收受礼品、礼金、有价证券与宴请的登记、报备、上交与退回跟踪">
    <PageAiAdvice page-key="fraud/gift" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.status"
          size="small"
          placeholder="状态"
          clearable
          :options="STATUS_OPTIONS"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.type"
          size="small"
          placeholder="类型"
          clearable
          :options="TYPE_OPTIONS.map(t => ({ label: t, value: t }))"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="名称 / 赠送方 / 说明"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportRows">导出 CSV</NButton>
      <NPopconfirm @positive-click="batchRemoveRows">
        <template #trigger>
          <NButton size="small" type="error" ghost :disabled="!checkedRowKeys.length" :loading="batchRemoving">
            批量删除
            <template v-if="checkedRowKeys.length">（{{ checkedRowKeys.length }}）</template>
          </NButton>
        </template>
        确认删除选中的 {{ checkedRowKeys.length }} 条礼品记录？已上交（HANDED）记录将自动跳过。
      </NPopconfirm>
      <NButton size="small" type="primary" @click="openCreate">登记礼品</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">登记总数</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.registered }}</span>
        <span class="stat-label">已登记</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.reported }}</span>
        <span class="stat-label">已报备</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.handed }}</span>
        <span class="stat-label">已上交</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.returned }}</span>
        <span class="stat-label">已退回</span>
      </div>
    </div>

    <PanelCard title="礼品台账">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <NDataTable
        class="dt"
        :columns="giftColumns"
        :data="rows"
        :bordered="false"
        size="small"
        :pagination="false"
        :row-key="r => r.id"
        :checked-row-keys="checkedRowKeys"
        @update:checked-row-keys="onCheckChange"
      >
        <template #empty>
          <NEmpty description="当前筛选下暂无礼品记录" size="small">
            <template #extra>
              <NButton size="small" type="primary" @click="openCreate">登记礼品</NButton>
            </template>
          </NEmpty>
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
    </PanelCard>

    <!-- 登记 / 编辑弹窗 -->
    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editingId ? '编辑礼品登记' : '登记礼品'"
      style="width: 640px"
    >
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            礼品名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" placeholder="礼品 / 礼金 / 证券 / 宴请" />
        </div>
        <div class="f-row">
          <label>类型</label>
          <NSelect
            v-model:value="modal.form.type"
            size="small"
            :options="TYPE_OPTIONS.map(t => ({ label: t, value: t }))"
          />
        </div>
        <div class="f-row">
          <label>金额（元）</label>
          <NInput
            :value="inputText(modal.form.value)"
            size="small"
            :type="numberInputType"
            min="0"
            @update:value="(v: string) => setInputValue(modal.form, 'value', v)"
          />
        </div>
        <div class="f-row">
          <label>赠送方</label>
          <NInput v-model:value="modal.form.giver" size="small" placeholder="赠送人员 / 单位" />
        </div>
        <div class="f-row">
          <label>赠送方类别</label>
          <NInput v-model:value="modal.form.giverUnit" size="small" placeholder="外部供应商 / 合作方等" />
        </div>
        <div class="f-row span2">
          <label>情况说明</label>
          <NInput v-model:value="modal.form.desc" type="textarea" size="small" :rows="2" maxlength="300" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 处置轨迹 -->
    <NModal v-model:show="historyModal.show" preset="card" title="礼品处置轨迹" class="history-modal">
      <div v-if="historyModal.item" class="history-body">
        <div class="history-head">
          <span class="mono">{{ historyModal.item.code }}</span>
          <NTag size="small" :bordered="false" :type="STATUS_MAP[historyModal.item.status].type">
            {{ STATUS_MAP[historyModal.item.status].label }}
          </NTag>
          <span>{{ historyModal.item.name }}</span>
        </div>
        <ul class="trail-list">
          <li v-for="(t, i) in trailMap[historyModal.item.id] || []" :key="i" class="trail-item">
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
      </div>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
}
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.cell-main) {
  color: var(--pv-text);
}
.dt :deep(.cell-sub) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.muted) {
  font-size: 11px;
  color: var(--pv-muted);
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
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.history-modal {
  width: 560px;
  max-width: 92vw;
}
.history-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
  font-size: 12px;
  color: var(--pv-text-2);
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
</style>
