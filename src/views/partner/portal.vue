<script setup lang="ts">
// 20261113-chenweihua：外部门户预览 M11 演示页（决策 D4 临时演示层）。
// 依赖：demo/business、demo/store、PvPage、partner-shell。被依赖：路由 /partner/portal。
// 约束：模拟伙伴自助视角（供应商/经销商工作台）；数据隔离演示；开关关闭走后台；后端落地后移除。
import { computed, h, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { bdb, confirmPo, confirmRebate, confirmReconciliation } from './demo/business';
import { pushToast } from './demo/store';
import PvPage from './components/PvPage.vue';
import type { PvStatItem } from './demo/theme';
import PvStatCard from './components/PvStatCard.vue';
import PartnerFrame from './partner-shell.vue';

const role = ref<'supplier' | 'dealer'>('supplier');
const wan = (n: number) => `${(n / 10000).toFixed(1)}万`;
/*
  20261113-chenweihua：门户指标由「一条面板 + 竖分隔线」改成与其它伙伴页统一的图标卡（PvStatCard）。
  tone 传颜色语义名，具体色值仍由 PvStatCard 内的 --sc 派生，页面不再逐个写 var(--pv-*)。
  数组统一标注 PvStatItem[]，让 tone 保持字面量类型而不是被推宽成 string。
*/
const supKpis = computed<PvStatItem[]>(() => [
  {
    label: '待确认订单',
    value: bdb.purchaseOrders.filter(p => p.status === 'pending').length,
    icon: 'mdi:clipboard-clock-outline',
    tone: 'warning'
  },
  {
    label: '在途交付',
    value: bdb.deliveries.filter(d => d.status === 'shipped').length,
    icon: 'mdi:truck-fast-outline',
    tone: 'info'
  },
  {
    label: '待确认对账',
    value: bdb.reconciliations.filter(r => r.status === 'sent').length,
    icon: 'mdi:file-document-check-outline',
    tone: 'warning'
  },
  {
    label: '已付款',
    value: bdb.payments.filter(p => p.status === 'paid').length,
    icon: 'mdi:currency-cny',
    tone: 'success'
  }
]);
const deaKpis = computed<PvStatItem[]>(() => [
  { label: '我的报单', value: bdb.sellOrders.length, icon: 'mdi:file-document-outline', tone: 'primary' },
  {
    label: '待兑现返利',
    value: bdb.rebateSettlements.filter(r => r.status !== 'paid').length,
    icon: 'mdi:cash-plus',
    tone: 'warning'
  },
  {
    label: '库存健康度',
    value: Math.round(bdb.stockReports.reduce((s, r) => s + r.health, 0) / bdb.stockReports.length),
    icon: 'mdi:warehouse',
    tone: 'success'
  },
  {
    label: '生效授权',
    value: bdb.authorizations.filter(a => a.status === 'active').length,
    icon: 'mdi:shield-check-outline',
    tone: 'info'
  }
]);
const cnStatus: Record<string, string> = {
  pending: '待确认',
  confirmed: '已确认',
  partial: '部分发货',
  completed: '已完成',
  closed: '已关闭',
  shipped: '在途',
  received: '已收货',
  inspected: '质检中',
  accepted: '已接受',
  rejected: '已拒收',
  sent: '待确认',
  disputed: '有差异',
  draft: '草稿',
  planned: '待付款',
  applied: '已申请',
  approved: '已审批',
  paid: '已付款',
  calc: '待兑现'
};
const tag = (t: string, type: any) => h(NTag, { size: 'small', bordered: false, type }, () => cnStatus[t] ?? t);
</script>

<template>
  <PartnerFrame>
    <PvPage
      title="伙伴门户（预览）"
      desc="模拟伙伴自助视角：同一入口按角色分流工作台。真实门户为独立账号体系 + token 隔离（P1），此处为内部预览。"
    >
      <template #actions>
        <NRadioGroup v-model:value="role" size="small">
          <NRadioButton value="supplier">供应商工作台</NRadioButton>
          <NRadioButton value="dealer">经销商工作台</NRadioButton>
        </NRadioGroup>
      </template>

      <template v-if="role === 'supplier'">
        <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
          <NGi v-for="k in supKpis" :key="k.label">
            <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
          </NGi>
        </NGrid>
        <h4 class="sub">我的采购订单 · 确认/拒单</h4>
        <NDataTable
          size="small"
          :bordered="false"
          :data="bdb.purchaseOrders"
          :columns="[
            { title: '订单', key: 'poNo', width: 140 },
            { title: '金额', key: 'amount', width: 110, render: (r: any) => wan(r.amount) },
            { title: '交期', key: 'deliveryDate', width: 110 },
            {
              title: '状态',
              key: 'status',
              width: 100,
              render: (r: any) => tag(r.status, r.status === 'pending' ? 'warning' : 'info')
            },
            {
              title: '操作',
              key: 'act',
              width: 90,
              render: (r: any) =>
                r.status === 'pending'
                  ? h(
                      NButton,
                      {
                        size: 'tiny',
                        type: 'primary',
                        onClick: () => {
                          confirmPo(r.id);
                          pushToast('success', '订单已确认');
                        }
                      },
                      () => '确认'
                    )
                  : '—'
            }
          ]"
        />
        <h4 class="sub">我的对账单 · 确认</h4>
        <NDataTable
          size="small"
          :bordered="false"
          :data="bdb.reconciliations"
          :columns="[
            { title: '对账单', key: 'recNo', width: 140 },
            { title: '期间', key: 'period', width: 90 },
            { title: '金额', key: 'amount', width: 110, render: (r: any) => wan(r.amount) },
            {
              title: '状态',
              key: 'status',
              width: 100,
              render: (r: any) => tag(r.status, r.status === 'confirmed' ? 'success' : 'warning')
            },
            {
              title: '操作',
              key: 'act',
              width: 90,
              render: (r: any) =>
                r.status === 'sent'
                  ? h(
                      NButton,
                      {
                        size: 'tiny',
                        type: 'primary',
                        onClick: () => {
                          confirmReconciliation(r.id);
                          pushToast('success', '对账已确认');
                        }
                      },
                      () => '确认'
                    )
                  : '—'
            }
          ]"
        />
      </template>

      <template v-else>
        <NGrid cols="1 s:2 m:4" :x-gap="12" :y-gap="12" responsive="screen">
          <NGi v-for="k in deaKpis" :key="k.label">
            <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
          </NGi>
        </NGrid>
        <h4 class="sub">我的报单</h4>
        <NDataTable
          size="small"
          :bordered="false"
          :data="bdb.sellOrders"
          :columns="[
            { title: '订单', key: 'orderNo', width: 140 },
            { title: '金额(万)', key: 'amount', width: 100 },
            { title: '日期', key: 'date', width: 110 },
            {
              title: '状态',
              key: 'status',
              width: 100,
              render: (r: any) => tag(r.status, r.status === 'closed' || r.status === 'completed' ? 'info' : 'success')
            }
          ]"
        />
        <h4 class="sub">我的返利 · 确认</h4>
        <NDataTable
          size="small"
          :bordered="false"
          :data="bdb.rebateSettlements"
          :columns="[
            { title: '政策', key: 'policy', width: 140 },
            { title: '周期', key: 'period', width: 90 },
            { title: '返利(万)', key: 'amount', width: 100 },
            {
              title: '状态',
              key: 'status',
              width: 100,
              render: (r: any) => tag(r.status, r.status === 'paid' ? 'success' : 'warning')
            },
            {
              title: '操作',
              key: 'act',
              width: 90,
              render: (r: any) =>
                r.status === 'calc'
                  ? h(
                      NButton,
                      {
                        size: 'tiny',
                        type: 'primary',
                        onClick: () => {
                          confirmRebate(r.id);
                          pushToast('success', '返利已确认');
                        }
                      },
                      () => '确认'
                    )
                  : '—'
            }
          ]"
        />
      </template>
    </PvPage>
  </PartnerFrame>
</template>

<style scoped>
.sub {
  margin: 16px 0 8px;
  font-size: 13px;
  color: var(--pv-primary);
  font-weight: 600;
}
</style>
