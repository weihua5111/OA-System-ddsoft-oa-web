<script setup lang="ts">
// 20261219-chenweihua：备件与库存（档案 + 库存策略 + 出入库流水 + ABC 分类 + 批次追溯）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、components/cell。被依赖：路由 /asset/spare。
// 约束：出库不得使库存为负；安全库存/再订货点按公式计算；批次可反查用到哪些工单（04 册 R-SP-020/021/022）。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { addStockIn, getSparePartPage, getSpareTxns, getStockInPage, postStockIn } from '@/service/api/asset';
import type { SpareTxnVO, StockInSaveDTO } from '@/types/api/asset';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import StockInModal from './components/StockInModal.vue';
import { type TagTone, moneyCell, numCell, tagCell, toneFrom, twoLineCell } from './components/cell';
import { db, fmtMoney, kpi } from './demo';
import { mapSparePartVO, mapSpareTxnVO, mapStockInVO } from './demo/m2-map';
import { blockDemoWrite, isBackendMode } from './demo/source';
import type { SparePart, SpareTxn, StockIn } from './demo/types';

defineOptions({ name: 'AssetSpare' });

const message = useMessage();
const dialog = useDialog();
const activeTab = ref('part');
const stockInShow = ref(false);
/** 后台态 db.* 会被清空，备件与入库单分别用本地 ref 承接接口数据 */
const backendParts = ref<SparePart[]>([]);
const backendStockIns = ref<StockIn[]>([]);
const backendTxns = ref<SpareTxnVO[]>([]);

async function loadSpareData(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const [parts, ins] = await Promise.all([
      getSparePartPage({ pageNum: 1, pageSize: 200 }),
      getStockInPage({ pageNum: 1, pageSize: 200 })
    ]);
    backendParts.value = parts.rows.map(mapSparePartVO);
    backendStockIns.value = ins.rows.map(mapStockInVO);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态，不回退演示种子
    backendParts.value = [];
    backendStockIns.value = [];
  }
}

onMounted(loadSpareData);
watch(isBackendMode, loadSpareData);

const detail = ref<SparePart | null>(null);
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

const abcTone: Record<string, TagTone> = { A: 'error', B: 'warning', C: 'default' };
const txnTone: Record<string, TagTone> = { 采购入库: 'success', 退库: 'success', 盘点调整: 'warning' };
const abcStrategy: Record<string, string> = {
  A: '精确预测 · 连续盘点 · 严格安全库存',
  B: '定期检查 · 定量订货',
  C: '简化管理 · 双仓法'
};

/** 可用库存语义色：≤0 缺货、低于安全库存预警、其余正常 */
function stockTone(available: number, safety: number): TagTone {
  if (available <= 0) return 'error';
  if (available < safety) return 'warning';
  return 'success';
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

const abcRows = computed(() => {
  const total = rows.value.reduce((s, r) => s + r.stockValue, 0);
  return (['A', 'B', 'C'] as const).map(cls => {
    const list = rows.value.filter(r => r.abc === cls);
    const value = list.reduce((s, r) => s + r.stockValue, 0);
    return {
      abc: cls,
      kinds: list.length,
      kindRatio: rows.value.length ? (list.length / rows.value.length) * 100 : 0,
      value,
      valueRatio: total ? (value / total) * 100 : 0,
      strategy: abcStrategy[cls]
    };
  });
});

const abcColumns: DataTableColumns<any> = [
  { title: '类别', key: 'abc', width: 88, render: (r: any) => tagCell(`${r.abc} 类`, toneFrom(abcTone, r.abc)) },
  { title: '品种数', key: 'kinds', width: 96, render: (r: any) => numCell(r.kinds) },
  { title: '品种占比', key: 'kindRatio', width: 110, render: (r: any) => `${r.kindRatio.toFixed(1)}%` },
  { title: '库存金额', key: 'value', width: 130, render: (r: any) => moneyCell(fmtMoney(r.value)) },
  { title: '金额占比', key: 'valueRatio', width: 110, render: (r: any) => `${r.valueRatio.toFixed(1)}%` },
  { title: '管理策略', key: 'strategy', minWidth: 240 }
];

const backendTxnRows = computed(() => backendTxns.value.map(mapSpareTxnVO));

const detailTxns = computed(() => {
  if (!detail.value) return [];
  return isBackendMode() ? backendTxnRows.value : db.spareTxns.filter(t => t.partCode === detail.value!.code);
});

/** 详情抽屉打开时按备件拉取后台流水，演示态直接读 db.spareTxns */
async function openDetail(part: SparePart): Promise<void> {
  detail.value = part;
  if (!isBackendMode()) return;
  try {
    backendTxns.value = await getSpareTxns(part.id);
  } catch {
    // 请求层已原样弹出后端错误，流水区显示空态
    backendTxns.value = [];
  }
}

function recalcAbc(): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  message.info('ABC 重算已执行（按近 12 个月消耗金额），结果需人工确认后生效（04 册 R-SP-001）');
}

function outStock(row: any): void {
  if (blockDemoWrite(msg => message.warning(msg))) return;

  if (row.available <= 0) {
    message.error(`「${row.name}」可用库存为 0，出库不得使库存为负（04 册 R-SP-020）`);
    return;
  }
  message.success(`已生成领用出库草稿：${row.name} × 1（演示）`);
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
      <NButton size="small" type="primary" @click="stockInShow = true">＋ 采购入库</NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="库存金额"
        :value="fmtMoney(kpi.spareValue.value)"
        :sub="`${db.spareParts.length} 个备件 · 按现有库存计`"
        icon="mdi:package-variant-closed"
        tone="primary"
      />
      <AsKpi
        label="低于再订货点"
        :value="kpi.spareBelowRop.value"
        sub="触发补货预警"
        icon="mdi:trending-down"
        tone="warning"
      />
      <AsKpi
        label="缺货"
        :value="kpi.spareStockout.value"
        sub="可用库存为 0 且有工单需求"
        icon="mdi:alert-octagon-outline"
        tone="danger"
      />
      <AsKpi label="呆滞备件" :value="kpi.spareObsolete.value" sub="超 180 天无消耗" icon="mdi:sleep" tone="info" />
    </div>

    <AsPanel title="备件数据">
      <template #extra>
        <NSpace :size="4">
          <NButton
            size="tiny"
            :type="activeTab === 'part' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'part'"
          >
            备件档案
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'txn' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'txn'"
          >
            出入库流水
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'abc' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'abc'"
          >
            ABC 分析
          </NButton>
          <NButton
            size="tiny"
            :type="activeTab === 'stockin' ? 'primary' : 'default'"
            quaternary
            @click="activeTab = 'stockin'"
          >
            采购入库单
          </NButton>
        </NSpace>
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
        :actions="['view', 'edit']"
        :action-labels="{ edit: '出库' }"
        :page-size="10"
        @view="(r: any) => openDetail(r)"
        @edit="outStock"
      />
      <AsTable
        v-else-if="activeTab === 'txn'"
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
      <NDataTable
        v-else-if="activeTab === 'abc'"
        size="small"
        :bordered="false"
        :columns="abcColumns"
        :data="abcRows"
        :row-key="(r: any) => r.abc"
      />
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
        :actions="['view']"
        :action-labels="{ view: '过账' }"
        :page-size="10"
        @view="(r: any) => postIn(r)"
      />
    </AsPanel>

    <NDrawer v-model:show="detailShow" :width="760" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.name} · ${detail.code}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="规格">{{ detail.spec }}</NDescriptionsItem>
          <NDescriptionsItem label="单位">{{ detail.unit }}</NDescriptionsItem>
          <NDescriptionsItem label="ABC / 关键">
            {{ detail.abc }} 类 / {{ detail.critical ? '关键备件' : '一般' }}
          </NDescriptionsItem>
          <NDescriptionsItem label="单价">{{ fmtMoney(detail.price) }}</NDescriptionsItem>
          <NDescriptionsItem label="现有 / 预留 / 可用">
            {{ detail.onHand }} / {{ detail.reserved }} / {{ detail.onHand - detail.reserved }}
          </NDescriptionsItem>
          <NDescriptionsItem label="安全库存 / 再订货点">
            {{ detail.safetyStock }} / {{ detail.reorderPoint }}
          </NDescriptionsItem>
          <NDescriptionsItem label="采购提前期">{{ detail.leadTimeDays }} 天</NDescriptionsItem>
          <NDescriptionsItem label="库位">{{ detail.location }}</NDescriptionsItem>
          <NDescriptionsItem label="最近出入库">{{ detail.lastTxnDate }}</NDescriptionsItem>
          <NDescriptionsItem label="无消耗天数">{{ detail.noTxnDays }} 天</NDescriptionsItem>
        </NDescriptions>

        <div class="block-title">出入库与批次追溯（{{ detailTxns.length }}）</div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="txnColumns"
          :data="detailTxns"
          :row-key="(r: any) => r.id"
        />
        <NEmpty v-if="!detailTxns.length" description="暂无出入库记录" size="small" />

        <div class="rule-note">
          规则：出库使用条件更新保证不为负；工单创建可预留备件，取消时释放预留；呆滞备件生成处置建议（调拨/退货/报废）。
        </div>
      </NDrawerContent>
    </NDrawer>

    <StockInModal v-model:show="stockInShow" :parts="rows" @save="saveStockIn" />
  </AsPage>
</template>

<style scoped>
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 16px;
}

.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}
</style>
