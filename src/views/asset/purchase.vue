<script setup lang="ts">
// F0-6：购置验收 → 自动建账（采购订单列表 + 新建 + 验收 + 在途跟踪）。
// 依赖：AsPage/AsKpi/AsPanel/AsTable、demo/index、demo/f0-map、demo/source、service/api/asset、cell。
// 被依赖：路由 /asset/purchase。
// 约束：验收完成自动生成资产卡片（复用编码规则）；重复验收被拒；验收属破坏操作需二次确认。
import { computed, onMounted, ref, watch } from 'vue';
import { type DataTableColumns, useDialog, useMessage } from 'naive-ui';
import { acceptPurchase, getPurchase, getPurchasePage } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import AsKpi from './components/AsKpi.vue';
import AsPage from './components/AsPage.vue';
import AsPanel from './components/AsPanel.vue';
import AsTable from './components/AsTable.vue';
import PurchaseOrderModal from './components/PurchaseOrderModal.vue';
import { moneyCell, numCell, tagCell, toneFrom } from './components/cell';
import { db, fmtMoney } from './demo';
import { mapPurchaseOrderVO } from './demo/f0-map';
import { isBackendMode } from './demo/source';
import type { PurchaseOrder } from './demo/f0-types';
import { ASSET_F0_PERMS } from './perms';

defineOptions({ name: 'AssetPurchase' });

const message = useMessage();
const dialog = useDialog();
// 20261220-chenweihua：写操作按钮按 perms.ts 权限码门控，读操作不门控。
const { hasAuth } = useAuth();
const orderShow = ref(false);
const detail = ref<PurchaseOrder | null>(null);
const detailShow = computed({
  get: () => detail.value !== null,
  set: (v: boolean) => {
    if (!v) detail.value = null;
  }
});

const backendOrders = ref<PurchaseOrder[]>([]);
const orderRows = computed(() => (isBackendMode() ? backendOrders.value : db.purchaseOrders));
// 20261220-chenweihua：验收属写操作，无权限时行操作仅保留查看。
const orderActions = computed((): ('view' | 'edit')[] =>
  hasAuth(ASSET_F0_PERMS.purchaseAccept.code) ? ['view', 'edit'] : ['view']
);

async function loadAll(): Promise<void> {
  if (!isBackendMode()) return;
  try {
    const page = await getPurchasePage({ pageNum: 1, pageSize: 200 });
    backendOrders.value = page.rows.map(mapPurchaseOrderVO);
  } catch {
    // 请求层已原样弹出后端错误，此处只置空态
    backendOrders.value = [];
  }
}

onMounted(loadAll);
watch(isBackendMode, loadAll);

const orderStatusTone: Record<string, 'default' | 'info' | 'success' | 'warning'> = {
  草稿: 'default',
  在途: 'info',
  部分验收: 'warning',
  已验收: 'success'
};

const orderColumns: DataTableColumns<PurchaseOrder> = [
  {
    title: '订单',
    key: 'orderNo',
    width: 200,
    render: (r: PurchaseOrder) => `${r.orderNo} · ${r.contractNo || '无合同'}`
  },
  { title: '供应商', key: 'supplier', minWidth: 200, ellipsis: { tooltip: true } },
  { title: '下单日期', key: 'orderDate', width: 116 },
  { title: '预计到货', key: 'expectedDate', width: 116 },
  {
    title: '数量',
    key: 'totalQty',
    width: 80,
    render: (r: PurchaseOrder) => numCell(`${r.receivedQty}/${r.totalQty}`)
  },
  { title: '金额', key: 'totalAmount', width: 130, render: (r: PurchaseOrder) => moneyCell(fmtMoney(r.totalAmount)) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: (r: PurchaseOrder) => tagCell(r.status, toneFrom(orderStatusTone, r.status))
  }
];

const itemColumns: DataTableColumns<any> = [
  { title: '资产名称', key: 'assetName', width: 200 },
  { title: '分类', key: 'category', width: 120 },
  { title: '规格', key: 'spec', width: 140, ellipsis: { tooltip: true } },
  { title: '订购', key: 'qty', width: 80, render: (r: any) => numCell(r.qty) },
  { title: '已验收', key: 'receivedQty', width: 80, render: (r: any) => numCell(r.receivedQty) },
  { title: '单价', key: 'unitPrice', width: 120, render: (r: any) => moneyCell(fmtMoney(r.unitPrice)) }
];

const inTransit = computed(() => orderRows.value.filter(o => o.status === '在途' || o.status === '部分验收'));
const accepted = computed(() => orderRows.value.filter(o => o.status === '已验收'));
const totalAmount = computed(() => orderRows.value.reduce((s, o) => s + o.totalAmount, 0));

async function openDetail(row: PurchaseOrder): Promise<void> {
  if (isBackendMode()) {
    try {
      detail.value = mapPurchaseOrderVO(await getPurchase(row.id));
    } catch {
      detail.value = null;
    }
    return;
  }
  detail.value = row;
}

function accept(row: PurchaseOrder): void {
  if (row.status === '已验收') {
    message.warning('该订单已验收，重复验收被拒绝');
    return;
  }
  const remain = row.totalQty - row.receivedQty;
  dialog.warning({
    title: '验收并自动建账',
    content: `确认验收「${row.orderNo}」剩余 ${remain} 件资产？验收通过后将自动生成资产卡片（复用编码规则）并写入验收记录，不可撤销。`,
    positiveText: '确认验收',
    negativeText: '取消',
    onPositiveClick: async () => {
      if (isBackendMode()) {
        try {
          const vo = await acceptPurchase(row.id);
          Object.assign(row, mapPurchaseOrderVO(vo));
          message.success('验收完成，资产卡片已自动生成（已同步后台）');
        } catch {
          // 请求层已原样弹出后端错误（含重复验收拒绝）
        }
        return;
      }
      row.receivedQty = row.totalQty;
      row.status = '已验收';
      row.acceptor = '王建国';
      row.acceptDate = '2026-12-20 10:10';
      // 演示态按验收数量补建资产卡片（编码规则前缀 + 流水号）。
      row.items.forEach(item => {
        const left = item.qty - item.receivedQty;
        for (let i = 0; i < left; i += 1) {
          db.assets.unshift({
            id: `A${Date.now()}${i}`,
            assetNo: `SV-HQ-2026-${String(db.assets.length + 1).padStart(6, '0')}`,
            name: item.assetName,
            categoryId: db.categories[0]?.id ?? '',
            categoryPath: item.category,
            brand: '',
            model: item.spec,
            unit: '台',
            quantity: 1,
            dept: '待分配',
            owner: '',
            keeper: '',
            locationId: '',
            locationPath: '待入库',
            status: 'IDLE',
            useStatus: '闲置',
            idleDays: 0,
            criticality: 'C',
            isFixedAsset: true,
            isItAsset: false,
            originalValue: item.unitPrice,
            accumulatedDepreciation: 0,
            impairment: 0,
            netValue: item.unitPrice,
            usefulLifeMonths: 60,
            salvageRate: 0.05,
            depMethod: 'STRAIGHT',
            depStartPeriod: '',
            isDepreciatedFull: false,
            valueConfirmed: true,
            purchaseDate: '2026-12-20',
            enableDate: '',
            repairCount: 0,
            repairCost: 0,
            downtimeHours: 0,
            ext: {},
            labelNo: ''
          });
        }
        item.receivedQty = item.qty;
      });
      message.success(`验收完成，已自动生成 ${remain} 张资产卡片（演示数据仅存于当前会话）`);
    }
  });
}
</script>

<template>
  <AsPage
    title="购置验收与自动建账"
    desc="采购计划 → 订单 → 在途追踪 → 验收入账；验收通过自动生成资产卡片（复用编码规则），过程资料挂附件。"
  >
    <template #actions>
      <NButton v-if="hasAuth(ASSET_F0_PERMS.purchaseAdd.code)" size="small" type="primary" @click="orderShow = true">
        ＋ 新建采购订单
      </NButton>
    </template>

    <div class="kpi-grid">
      <AsKpi
        label="在途订单"
        :value="inTransit.length"
        sub="含部分验收"
        icon="mdi:truck-delivery-outline"
        tone="primary"
      />
      <AsKpi
        label="已验收"
        :value="accepted.length"
        sub="已自动生成卡片"
        icon="mdi:check-decagram-outline"
        tone="success"
      />
      <AsKpi
        label="采购总额"
        :value="fmtMoney(totalAmount)"
        sub="按订单金额汇总"
        icon="mdi:cash-register"
        tone="warning"
      />
      <AsKpi
        label="订单总数"
        :value="orderRows.length"
        sub="含草稿"
        icon="mdi:file-document-multiple-outline"
        tone="info"
      />
    </div>

    <AsPanel title="采购订单" :extra="`${orderRows.length} 单 · 「查看」看明细与验收状态`">
      <AsTable
        :rows="orderRows"
        :columns="orderColumns"
        :search-keys="['orderNo', 'supplier', 'contractNo']"
        search-placeholder="搜索订单 / 供应商 / 合同"
        :filters="[
          {
            key: 'status',
            label: '状态',
            options: ['草稿', '在途', '部分验收', '已验收'].map(v => ({ label: v, value: v }))
          }
        ]"
        :actions="orderActions"
        :action-labels="{ view: '查看', edit: '验收' }"
        :page-size="10"
        @view="openDetail"
        @edit="accept"
      />
    </AsPanel>

    <PurchaseOrderModal v-model:show="orderShow" @saved="loadAll" />

    <NDrawer v-model:show="detailShow" :width="760" placement="right">
      <NDrawerContent v-if="detail" :title="`${detail.orderNo} · ${detail.supplier}`" closable>
        <NDescriptions :column="2" size="small" label-placement="left" bordered>
          <NDescriptionsItem label="合同号">{{ detail.contractNo || '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="状态">{{ detail.status }}</NDescriptionsItem>
          <NDescriptionsItem label="下单日期">{{ detail.orderDate }}</NDescriptionsItem>
          <NDescriptionsItem label="预计到货">{{ detail.expectedDate || '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="订购 / 已验收">{{ detail.receivedQty }} / {{ detail.totalQty }}</NDescriptionsItem>
          <NDescriptionsItem label="订单金额">{{ fmtMoney(detail.totalAmount) }}</NDescriptionsItem>
          <NDescriptionsItem label="验收人">{{ detail.acceptor ?? '—' }}</NDescriptionsItem>
          <NDescriptionsItem label="验收时间">{{ detail.acceptDate ?? '—' }}</NDescriptionsItem>
        </NDescriptions>
        <div class="block-title">采购明细（{{ detail.items.length }}）</div>
        <NDataTable
          size="small"
          :bordered="false"
          :columns="itemColumns"
          :data="detail.items"
          :row-key="(row: any) => row.assetName"
        />
        <template #footer>
          <NSpace>
            <NButton
              v-if="hasAuth(ASSET_F0_PERMS.purchaseAccept.code)"
              size="small"
              type="primary"
              :disabled="detail.status === '已验收'"
              @click="accept(detail)"
            >
              验收建账
            </NButton>
          </NSpace>
        </template>
      </NDrawerContent>
    </NDrawer>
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
</style>
