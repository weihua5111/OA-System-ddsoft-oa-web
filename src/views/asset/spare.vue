<script setup lang="ts">
// 20261219-chenweihua：备件与库存（档案 + 库存策略 + 出入库流水 + ABC 分类 + 批次追溯）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell。被依赖：路由 /asset/spare。
// 约束：出库不得使库存为负；安全库存/再订货点按公式计算；批次可反查用到哪些工单（04 册 R-SP-020/021/022）。
import { computed, h, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, NButton, useDialog, useMessage } from 'naive-ui';
import { addStockIn, getSparePartPage, getStockInPage, postStockIn } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import type { StockInSaveDTO } from '@/types/api/asset';
import AsBackendPending from './components/AsBackendPending.vue';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import SpareAbcPanel from './components/SpareAbcPanel.vue';
import SpareDetailDrawer from './components/SpareDetailDrawer.vue';
import SpareOutModal from './components/SpareOutModal.vue';
import SparePartModal from './components/SparePartModal.vue';
import StockInModal from './components/StockInModal.vue';
import { type TagTone, moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { db, fmtMoney } from './demo';
import { mapSparePartVO, mapStockInVO } from './demo/m2-map';
import { isBackendMode } from './demo/source';
import type { SparePart, SpareTxn, StockIn } from './demo/types';
import { ASSET_M2_PERMS } from './perms';

defineOptions({ name: 'AssetSpare' });

const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const activeTab = ref('part');
const stockInShow = ref(false);
// 20261220-chenweihua：入库过账属写操作，无权限时隐藏该行操作列。
const stockInActions = computed((): ('view' | 'edit')[] => (hasAuth(ASSET_M2_PERMS.stockInPost.code) ? ['view'] : []));
/** 后台态 db.* 会被清空，备件与入库单分别用本地 ref 承接接口数据 */
const backendParts = ref<SparePart[]>([]);
const backendStockIns = ref<StockIn[]>([]);
const backendPartRevisions = ref<Record<string, number>>({});
const detail = ref<SparePart | null>(null);
const spareShow = ref(false);
const spareMode = ref<'add' | 'edit'>('add');
const activeSpare = ref<SparePart | null>(null);
const outShow = ref(false);
const outPart = ref<SparePart | null>(null);

async function loadSpareData(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const [parts, ins] = await Promise.all([
      getSparePartPage({ pageNum: 1, pageSize: 200 }),
      getStockInPage({ pageNum: 1, pageSize: 200 })
    ]);
    backendParts.value = parts.rows.map(mapSparePartVO);
    const revisions: Record<string, number> = {};
    parts.rows.forEach(vo => {
      revisions[vo.id] = vo.revision ?? 0;
    });
    backendPartRevisions.value = revisions;
    backendStockIns.value = ins.rows.map(mapStockInVO);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态，不回退演示种子
    backendParts.value = [];
    backendStockIns.value = [];
    backendPartRevisions.value = {};
  }
}

onMounted(loadSpareData);
watch(isBackendMode, loadSpareData);

const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

const partRows = computed(() => (isBackendMode() ? backendParts.value : db.spareParts));
const stockInRows = computed(() => (isBackendMode() ? backendStockIns.value : db.stockIns));
const rows = computed(() =>
  partRows.value.map(p => ({
    ...p,
    available: p.onHand - p.reserved,
    stockValue: p.onHand * p.price
  }))
);
/** KPI 与当前数据源同源：演示态取 db.spareParts，后台态取接口回填的备件行 */
const partKpi = computed(() => {
  const list = partRows.value;
  return {
    value: list.reduce((s, p) => s + p.onHand * p.price, 0),
    count: list.length,
    belowRop: list.filter(p => p.onHand - p.reserved < p.reorderPoint).length,
    stockout: list.filter(p => p.onHand - p.reserved <= 0).length,
    obsolete: list.filter(p => p.noTxnDays > 180).length
  };
});
const activeSpareRevision = computed(() =>
  activeSpare.value && isBackendMode() ? backendPartRevisions.value[activeSpare.value.id] : undefined
);

const abcTone: Record<string, TagTone> = { A: 'error', B: 'warning', C: 'default' };
const txnTone: Record<string, TagTone> = { 采购入库: 'success', 退库: 'success', 盘点调整: 'warning' };

/** 可用库存语义色：≤0 缺货、低于安全库存预警、其余正常 */
function stockTone(available: number, safety: number): TagTone {
  if (available <= 0) return 'error';
  if (available < safety) return 'warning';
  return 'success';
}

function openDetail(part: SparePart): void {
  detail.value = part;
}

function openAddSpare(): void {
  spareMode.value = 'add';
  activeSpare.value = null;
  spareShow.value = true;
}

function openEditSpare(row: SparePart): void {
  spareMode.value = 'edit';
  activeSpare.value = row;
  spareShow.value = true;
}

function openOut(row: SparePart): void {
  // 20261220-chenweihua：出库暂无权限码（待补），不门控；后台端点未提供，只提示不假成功。
  if (isBackendMode()) {
    message.warning('出库功能待后端批次 2 接入，暂不可用');
    return;
  }
  outPart.value = row;
  outShow.value = true;
}

async function onSpareSaved(): Promise<void> {
  // 后台态重拉备件列表；演示态 db 响应式，列表与 KPI 自动刷新
  if (isBackendMode()) await loadSpareData();
}

function rowButton(label: string, onClick: () => void) {
  return h(NButton, { size: 'tiny', text: true, type: 'primary', onClick }, { default: () => label });
}

const partColumns: DataTableColumns<any> = [
  { title: '备件', key: 'code', width: 220, render: (r: any) => twoLineCell(r.name, `${r.code} · ${r.spec}`) },
  { title: '分类', key: 'category', width: 88 },
  { title: 'ABC', key: 'abc', width: 72, render: (r: any) => tagCell(`${r.abc} 类`, toneFrom(abcTone, r.abc)) },
  { title: '关键备件', key: 'critical', width: 88, render: (r: any) => (r.critical ? tagCell('关键', 'error') : '—') },
  { title: '现有', key: 'onHand', width: 80, render: (r: any) => numCell(r.onHand) },
  { title: '预留', key: 'reserved', width: 80, render: (r: any) => numCell(r.reserved) },
  {
    title: '可用',
    key: 'available',
    width: 88,
    render: (r: any) => tagCell(String(r.available), stockTone(r.available, r.safetyStock))
  },
  { title: '安全库存', key: 'safetyStock', width: 96, render: (r: any) => numCell(r.safetyStock) },
  { title: '再订货点', key: 'reorderPoint', width: 96, render: (r: any) => numCell(r.reorderPoint) },
  { title: '提前期', key: 'leadTimeDays', width: 88, render: (r: any) => `${r.leadTimeDays} 天` },
  { title: '单价', key: 'price', width: 110, render: (r: any) => moneyCell(fmtMoney(r.price)) },
  { title: '库位', key: 'location', width: 148, ellipsis: { tooltip: true } },
  {
    title: '呆滞',
    key: 'noTxnDays',
    width: 96,
    render: (r: any) => tagCell(`${r.noTxnDays} 天`, r.noTxnDays > 180 ? 'warning' : 'default')
  },
  {
    title: '操作',
    key: '__actions',
    width: 148,
    fixed: 'right',
    render: (r: any) => {
      const buttons = [rowButton('查看', () => openDetail(r))];
      if (hasAuth(ASSET_M2_PERMS.spareEdit.code)) buttons.push(rowButton('编辑', () => openEditSpare(r)));
      buttons.push(rowButton('出库', () => openOut(r)));
      return h('div', { class: 'as-row-actions' }, buttons);
    }
  }
];

const txnColumns: DataTableColumns<any> = [
  { title: '备件', key: 'partCode', width: 220, render: (r: any) => twoLineCell(r.partName, r.partCode) },
  {
    title: '类型',
    key: 'type',
    width: 110,
    render: (r: any) => tagCell(r.type, toneFrom(txnTone, r.type, 'info'))
  },
  { title: '数量', key: 'qty', width: 88, render: (r: any) => tagCell(String(r.qty), r.qty < 0 ? 'error' : 'default') },
  { title: '库位', key: 'location', width: 148 },
  { title: '批次', key: 'batch', width: 148 },
  { title: '关联单据', key: 'refNo', width: 168 },
  { title: '操作人', key: 'operator', width: 96 },
  { title: '时间', key: 'time', width: 148 }
];

function recalcAbc(): void {
  // 20261220-chenweihua：ABC 重算暂无权限码（待补），不门控；后台端点未提供，只提示待接入。
  if (isBackendMode()) {
    message.warning('ABC 重算待后端批次 2 接入，暂不可用');
    return;
  }
  const list = db.spareParts;
  const total = list.reduce((s, p) => s + p.onHand * p.price, 0);
  if (total <= 0) {
    message.warning('当前备件库存金额为 0，无法按价值重算 ABC 分类');
    return;
  }
  const sorted = [...list].sort((a, b) => b.onHand * b.price - a.onHand * a.price);
  let acc = 0;
  let changed = 0;
  sorted.forEach(p => {
    const share = ((p.onHand * p.price) / total) * 100;
    let abc: SparePart['abc'] = 'C';
    if (acc < 70) abc = 'A';
    else if (acc < 90) abc = 'B';
    if (p.abc !== abc) changed += 1;
    p.abc = abc;
    acc += share;
  });
  message.success(`ABC 重算完成（按库存金额累计占比 70%/20%/10%）：${changed} 个备件分类发生变化`);
}

const stockInColumns: DataTableColumns<any> = [
  { title: '入库单', key: 'stockInNo', width: 200, render: (r: StockIn) => twoLineCell(r.supplierName, r.stockInNo) },
  { title: '采购订单', key: 'purchaseOrderNo', width: 150, render: (r: StockIn) => r.purchaseOrderNo ?? '—' },
  { title: '仓库', key: 'warehouse', width: 120 },
  { title: '数量', key: 'totalQty', width: 80, render: (r: StockIn) => numCell(r.totalQty) },
  { title: '金额', key: 'totalAmount', width: 120, render: (r: StockIn) => moneyCell(fmtMoney(r.totalAmount)) },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (r: StockIn) =>
      tagCell(r.status === 'POSTED' ? '已过账' : '草稿', r.status === 'POSTED' ? 'success' : 'warning')
  },
  { title: '过账时间', key: 'postTime', width: 148, render: (r: StockIn) => r.postTime ?? '—' }
];

async function saveStockIn(payload: StockInSaveDTO): Promise<void> {
  if (isBackendMode()) {
    try {
      const vo = await addStockIn(payload);
      backendStockIns.value.unshift(mapStockInVO(vo));
      stockInShow.value = false;
      message.success(`入库单已保存：${vo.stockInNo ?? '—'}（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误，表单保持打开供修改
    }
    return;
  }
  const no = `RK-20261219-${String(db.stockIns.length + 1).padStart(4, '0')}`;
  db.stockIns.unshift({
    id: `SI${Date.now()}`,
    stockInNo: no,
    supplierName: payload.supplierName ?? '',
    purchaseOrderNo: payload.purchaseOrderNo ?? '',
    warehouse: payload.warehouse ?? '',
    location: payload.location ?? '',
    status: 'DRAFT',
    totalQty: payload.items.reduce((sum, item) => sum + (item.quantity ?? 0), 0),
    totalAmount: payload.items.reduce((sum, item) => sum + (item.quantity ?? 0) * (item.unitPrice ?? 0), 0),
    remark: payload.remark,
    items: payload.items.map(item => ({
      partCode: item.partCode ?? '',
      partName: item.partName ?? '',
      spec: item.spec ?? '',
      unit: item.unit ?? '',
      quantity: item.quantity ?? 0,
      unitPrice: item.unitPrice ?? 0,
      batchNo: item.batchNo ?? '',
      location: item.location ?? ''
    }))
  });
  stockInShow.value = false;
  message.success(`入库单草稿已保存：${no}（演示数据仅存于当前会话）`);
}

/** 过账是库存增加的唯一入口且不可撤销，必须二次确认 */
function postIn(row: StockIn): void {
  if (row.status === 'POSTED') {
    message.warning('该入库单已过账，不可重复过账');
    return;
  }
  dialog.warning({
    title: '采购入库过账',
    content: `确认过账 ${row.stockInNo}？将增加库存并写入出入库流水，过账后不可撤销。`,
    positiveText: '确认过账',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (!isBackendMode()) {
        row.status = 'POSTED';
        row.postTime = '2026-12-19 10:30';
        row.items.forEach(item => {
          const part = db.spareParts.find(p => p.code === item.partCode);
          if (part) part.onHand += item.quantity;
          const txn: SpareTxn = {
            id: `T${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
            partCode: item.partCode,
            partName: item.partName,
            type: '采购入库',
            qty: item.quantity,
            location: item.location,
            batch: item.batchNo,
            refNo: row.stockInNo,
            operator: '吴磊',
            time: '2026-12-19 10:30'
          };
          db.spareTxns.unshift(txn);
        });
        message.success(`${row.stockInNo} 已过账，库存已增加（演示数据仅存于当前会话）`);
        return;
      }
      try {
        const vo = await postStockIn(row.id);
        const index = backendStockIns.value.findIndex(s => s.id === row.id);
        if (index >= 0) backendStockIns.value[index] = mapStockInVO(vo);
        await loadSpareData();
        message.success(`${row.stockInNo} 已过账，库存已增加（已同步后台）`);
      } catch {
        // 请求层已原样弹出后端错误，本地状态保持不变
      }
    }
  });
}
</script>

<template>
  <AsPage
    title="备件与库存"
    desc="安全库存 = 日均消耗 × 提前期 × 安全系数；再订货点 = 日均消耗 × 提前期 + 安全库存；出库不得为负；批次可反查用到哪些工单。"
  >
    <template #actions>
      <NButton size="small" @click="recalcAbc">ABC 重算</NButton>
      <NButton v-if="hasAuth(ASSET_M2_PERMS.stockInAdd.code)" size="small" type="primary" @click="stockInShow = true">
        ＋ 采购入库
      </NButton>
    </template>

    <AsBackendPending :keys="['spareParts', 'spareTxns']" label="备件与库存" />

    <div class="kpi-grid">
      <AsKpi
        label="库存金额"
        :value="fmtMoney(partKpi.value)"
        :sub="`${partKpi.count} 个备件 · 按现有库存计`"
        icon="mdi:package-variant-closed"
        tone="primary"
      />
      <AsKpi
        label="低于再订货点"
        :value="partKpi.belowRop"
        sub="触发补货预警"
        icon="mdi:trending-down"
        tone="warning"
      />
      <AsKpi
        label="缺货"
        :value="partKpi.stockout"
        sub="可用库存为 0 且有工单需求"
        icon="mdi:alert-octagon-outline"
        tone="danger"
      />
      <AsKpi label="呆滞备件" :value="partKpi.obsolete" sub="超 180 天无消耗" icon="mdi:sleep" tone="info" />
    </div>

    <AsPanel title="备件数据">
      <template #extra>
        <NTabs v-model:value="activeTab" type="line" size="small">
          <NTab name="part">备件档案</NTab>
          <NTab name="txn">出入库流水</NTab>
          <NTab name="abc">ABC 分析</NTab>
          <NTab name="stockin">采购入库单</NTab>
        </NTabs>
      </template>

      <AsTable
        v-if="activeTab === 'part'"
        :rows="rows"
        :columns="partColumns"
        :search-keys="['code', 'name', 'spec', 'location']"
        search-placeholder="搜索备件编码 / 名称 / 规格 / 库位"
        :filters="[
          {
            key: 'abc',
            label: 'ABC 分类',
            options: [
              { label: 'A 类', value: 'A' },
              { label: 'B 类', value: 'B' },
              { label: 'C 类', value: 'C' }
            ]
          },
          { key: 'category', label: '分类', options: ['机械', '电气', 'IT', '耗材'].map(v => ({ label: v, value: v })) }
        ]"
        :actions="[]"
        :page-size="10"
      >
        <template #toolbar>
          <NButton v-if="hasAuth(ASSET_M2_PERMS.spareAdd.code)" size="small" @click="openAddSpare">＋ 新增备件</NButton>
        </template>
      </AsTable>
      <template v-else-if="activeTab === 'txn'">
        <NEmpty
          v-if="isBackendMode()"
          class="txn-pending"
          description="全量出入库流水待后端批次 2 接入，请在备件详情中查看单备件流水"
          size="small"
        />
        <AsTable
          v-else
          :rows="db.spareTxns"
          :columns="txnColumns"
          :search-keys="['partCode', 'partName', 'batch', 'refNo', 'operator']"
          search-placeholder="搜索备件 / 批次 / 关联单据"
          :filters="[
            {
              key: 'type',
              label: '类型',
              options: ['采购入库', '工单领用', '退库', '库位调拨', '盘点调整', '报废出库'].map(v => ({
                label: v,
                value: v
              }))
            }
          ]"
          :actions="[]"
          :page-size="10"
        />
      </template>
      <SpareAbcPanel v-else-if="activeTab === 'abc'" :rows="rows" />
      <AsTable
        v-else
        :rows="stockInRows"
        :columns="stockInColumns"
        :search-keys="['stockInNo', 'supplierName', 'purchaseOrderNo', 'warehouse']"
        search-placeholder="搜索入库单 / 供应商 / 采购订单"
        :filters="[
          {
            key: 'status',
            label: '状态',
            options: [
              { label: '草稿', value: 'DRAFT' },
              { label: '已过账', value: 'POSTED' }
            ]
          }
        ]"
        :actions="stockInActions"
        :action-labels="{ view: '过账' }"
        :page-size="10"
        @view="(r: any) => postIn(r)"
      />
    </AsPanel>

    <SparePartModal
      v-model:show="spareShow"
      :mode="spareMode"
      :record="activeSpare"
      :parts="partRows"
      :revision="activeSpareRevision"
      @saved="onSpareSaved"
    />
    <SpareOutModal v-model:show="outShow" :part="outPart" @saved="onSpareSaved" />
    <SpareDetailDrawer v-model:show="detailShow" :part="detail" :columns="txnColumns" />
    <StockInModal v-model:show="stockInShow" :parts="rows" @save="saveStockIn" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.txn-pending {
  padding: 32px 0;
}
</style>
