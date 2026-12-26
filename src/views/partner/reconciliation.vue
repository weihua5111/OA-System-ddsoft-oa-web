<script setup lang="ts">
// 20261114-chenweihua：发票对账与付款（三单匹配 → 差异处理 → 付款计划 → 付款申请与审批）。
// 依赖：demo/settlement(发票/口径/动作)、demo/store(伙伴主档)、components/Pv* 壳组件。被依赖：路由 /partner/reconciliation。
// 约束：指标口径与阈值全部来自数据层，页面不写死数字；写操作只调用数据层动作函数，页面不改数据层对象。
//       发票清单与三单匹配矩阵由 PvThreeWayMatch 承载（同 incentive.vue → PvAccrualLedger 的分工），页面只做汇总与登记入口。
import { computed, reactive, ref } from 'vue';
import { NButton, NPopconfirm } from 'naive-ui';
import {
  DIFF_RATE_ALERT,
  MATCH_SLA_DAYS,
  OVERDUE_INVOICE_DAYS,
  TAX_RATE_OPTIONS,
  TIMELY_RATE_TARGET,
  createInvoice,
  invoiceStatusLabel,
  partnerName,
  resetSettlement,
  sdb,
  settlementMetrics
} from './demo/settlement';
import type { PvStatTone } from './demo/theme';
import { demoMode } from './demo/mode';
import { db } from './demo/store';
import PvPage from './components/PvPage.vue';
// 20261226-chenweihua：面板说明收成标题旁问号悬停提示
import PvHelpTip from './components/PvHelpTip.vue';
import PvPaymentApproval from './components/PvPaymentApproval.vue';
import PvPaymentPlan from './components/PvPaymentPlan.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvThreeWayMatch from './components/PvThreeWayMatch.vue';

defineOptions({ name: 'PartnerReconciliation' });

const keyword = ref('');
const statusFilter = ref<string | null>(null);
const partnerFilter = ref<string | null>(null);

const metrics = computed(() => settlementMetrics());

const statusOptions = Object.keys(invoiceStatusLabel).map(k => ({
  label: invoiceStatusLabel[k as keyof typeof invoiceStatusLabel],
  value: k
}));
// 20261115-mavis：computed 而非 setup 快照（审计 F5 同类）——后台态伙伴主档异步回填后下拉要能跟上
const partnerOptions = computed(() => db.partners.map(p => ({ label: p.shortName, value: p.id })));
const searchFilters = computed(() => [
  { key: 'status', label: '发票状态', options: statusOptions },
  // 脚本 computed 内不会自动解包 ref，必须取 .value（模板 :options 才会自动解包）
  { key: 'partner', label: '供应商', options: partnerOptions.value }
]);
const searchValues = computed(() => ({ status: statusFilter.value, partner: partnerFilter.value }));

const filtered = computed(() =>
  sdb.invoices.filter(i => {
    if (statusFilter.value && i.status !== statusFilter.value) return false;
    if (partnerFilter.value && i.partnerId !== partnerFilter.value) return false;
    if (!keyword.value) return true;
    const hay = `${i.invoiceNo}${i.poNo}${i.receiptNo}${partnerName(i.partnerId)}`.toLowerCase();
    return hay.includes(keyword.value.toLowerCase());
  })
);

function card(spec: { key: string; label: string; value: string; icon: string; tone: PvStatTone; active: boolean }) {
  return spec;
}

const statCards = computed(() => {
  const m = metrics.value;
  return [
    card({
      key: 'total',
      label: '发票总数 / 待匹配',
      value: `${m.invoiceCount} / ${m.pendingMatchCount}`,
      icon: 'mdi:receipt-text-outline',
      tone: 'primary',
      active: statusFilter.value === 'pending'
    }),
    card({
      key: 'diff',
      label: `差异率（预警 ${(DIFF_RATE_ALERT * 100).toFixed(0)}%）`,
      value: `${(m.diffRate * 100).toFixed(1)}%`,
      icon: 'mdi:alert-decagram-outline',
      tone: m.diffRate >= DIFF_RATE_ALERT ? 'danger' : 'success',
      active: statusFilter.value === 'diff'
    }),
    card({
      key: 'timely',
      label: `对账及时率（目标 ${(TIMELY_RATE_TARGET * 100).toFixed(0)}%）`,
      value: `${(m.reconcileTimelyRate * 100).toFixed(1)}%`,
      icon: 'mdi:clock-check-outline',
      tone: m.reconcileTimelyRate >= TIMELY_RATE_TARGET ? 'success' : 'warning',
      active: false
    }),
    card({
      key: 'pay',
      label: '待付款金额（万元）',
      value: m.pendingPayAmount.toFixed(2),
      icon: 'mdi:wallet-outline',
      tone: 'warning',
      active: false
    }),
    card({
      key: 'paid',
      label: '本期已付金额（万元）',
      value: m.paidPeriodAmount.toFixed(2),
      icon: 'mdi:cash-check',
      tone: 'success',
      active: false
    }),
    card({
      key: 'overdue',
      label: `逾期未处理（>${OVERDUE_INVOICE_DAYS} 天）`,
      value: String(m.overdueInvoiceCount),
      icon: 'mdi:timer-sand',
      tone: 'danger',
      active: false
    })
  ];
});

function pickCard(key: string): void {
  if (key === 'total') statusFilter.value = 'pending';
  else if (key === 'diff') statusFilter.value = 'diff';
  else statusFilter.value = null;
}

function onFilter(key: string, value: string | null): void {
  if (key === 'status') statusFilter.value = value;
  else if (key === 'partner') partnerFilter.value = value;
}

function onReset(): void {
  keyword.value = '';
  statusFilter.value = null;
  partnerFilter.value = null;
}

// 登记发票（入账前的重复号 / 税率区间 / 三单归属校验都在数据层）

const createShow = ref(false);
const createForm = reactive({
  invoiceNo: '',
  partnerId: '',
  poNo: '',
  receiptNo: '',
  qty: 0,
  unitPrice: 0,
  taxRate: 0.13,
  invoiceDate: new Date().toISOString().slice(0, 10),
  termDays: 60,
  remark: ''
});
const taxRateOptions = TAX_RATE_OPTIONS.map(r => ({ label: `${(r * 100).toFixed(0)}%`, value: r }));
const poOptions = computed(() => sdb.pos.map(p => ({ label: `${p.poNo} ${partnerName(p.partnerId)}`, value: p.poNo })));
const receiptOptions = computed(() =>
  sdb.receipts
    .filter(r => !createForm.poNo || r.poNo === createForm.poNo)
    .map(r => ({ label: `${r.receiptNo}（${r.qty}）`, value: r.receiptNo }))
);

function openCreate(): void {
  Object.assign(createForm, {
    invoiceNo: '',
    partnerId: '',
    poNo: '',
    receiptNo: '',
    qty: 0,
    unitPrice: 0,
    taxRate: 0.13,
    invoiceDate: new Date().toISOString().slice(0, 10),
    termDays: 60,
    remark: ''
  });
  createShow.value = true;
}

function setCreateNumber(field: 'qty' | 'unitPrice' | 'termDays', value: number | null): void {
  createForm[field] = value ?? 0;
}

async function submitCreate(): Promise<void> {
  const ok = await createInvoice({
    invoiceNo: createForm.invoiceNo,
    partnerId: createForm.partnerId,
    poNo: createForm.poNo,
    receiptNo: createForm.receiptNo,
    qty: createForm.qty,
    unitPrice: createForm.unitPrice,
    taxRate: createForm.taxRate,
    invoiceDate: createForm.invoiceDate,
    termDays: createForm.termDays,
    remark: createForm.remark
  });
  if (ok) createShow.value = false;
}

// 20261226-chenweihua：原「三单一致才允许付款，差异必须先处理」NAlert 说明并入页头疑问号（与 desc 同款），不再用整块提示占用版面
const pageDesc = computed(
  () =>
    '发票 ↔ PO ↔ 收货三单匹配，数量/单价/税率任一不一致即判差异；差异处理后才能进入付款计划，付款需经财务复核批准。' +
    ' 三单一致才允许付款，差异必须先处理：数量对收货单、单价与税率对 PO，三处任一不一致即判差异；' +
    '应计含税 = 收货数量 × PO 单价 × (1 + PO 税率)，差额 = 发票含税金额 − 应计含税金额（万元）。' +
    ' 差异处理分三条路：补票（挂账并挂起付款）、退票（退回供应商并作废发票）、差异挂账（挂账但允许按净额付款），三种处理都会记录处理人与处理时间。' +
    ` 对账及时率 = 开票后 ${MATCH_SLA_DAYS} 天内完成处理的发票数 ÷ 已完成对账的发票数；逾期未处理指开票超过 ${OVERDUE_INVOICE_DAYS} 天仍未匹配的发票。`
);
</script>

<template>
  <!-- 20261226-chenweihua：页头 desc 改为计算属性以并入原 NAlert 的三单匹配与差异处理口径 -->
  <PvPage title="发票对账与付款" :desc="pageDesc">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索发票号 / PO 号 / 收货单号 / 伙伴"
        :filters="searchFilters"
        :values="searchValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="onFilter"
        @reset="onReset"
      />
    </template>
    <template #actions>
      <!-- 20261115-mavis：重置只在演示态提供（审计 F1）——后台态重播种子＝静默回退假数据 -->
      <NPopconfirm v-if="demoMode" @positive-click="resetSettlement">
        <template #trigger>
          <NButton quaternary size="small">重置演示数据</NButton>
        </template>
        重置后所有演示写操作都会丢失，确认重置？
      </NPopconfirm>
      <NButton type="primary" size="small" @click="openCreate">＋ 登记发票</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:6" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.key">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="c.active"
          @click="pickCard(c.key)"
        />
      </NGi>
    </NGrid>

    <section class="rc-panel">
      <!-- 20261226-chenweihua：面板说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="rc-panel-head">
        <h3 class="rc-panel-title">发票清单与三单匹配</h3>
        <PvHelpTip>清单列出每张发票的三单差异与处理留痕；下方矩阵逐项比对 PO / 收货 / 发票，红字即差异。</PvHelpTip>
      </div>
      <PvThreeWayMatch :invoices="filtered" />
    </section>

    <section class="rc-panel">
      <!-- 20261226-chenweihua：面板说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="rc-panel-head">
        <h3 class="rc-panel-title">付款计划</h3>
        <PvHelpTip>到期日 = 开票日 + 账期；净额 = 含税应付 − 抵扣合计（返利抵扣 / 质保金 / 代扣税费）。</PvHelpTip>
      </div>
      <PvPaymentPlan :invoices="filtered" />
    </section>

    <section class="rc-panel">
      <!-- 20261226-chenweihua：面板说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="rc-panel-head">
        <h3 class="rc-panel-title">付款申请与审批</h3>
        <PvHelpTip>申请 → 财务复核 → 付款确认；未批准的申请不允许付款，每一步都留人、留时间、留意见。</PvHelpTip>
      </div>
      <PvPaymentApproval :invoices="filtered" />
    </section>

    <NModal
      :show="createShow"
      preset="card"
      class="rc-modal"
      title="登记发票"
      @update:show="(v: boolean) => (createShow = v)"
    >
      <NForm label-placement="left" label-width="88" size="small">
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="发票号">
              <NInput
                :value="createForm.invoiceNo"
                placeholder="如 INV202611023"
                @update:value="(v: string) => (createForm.invoiceNo = v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="供应商">
              <NSelect
                :value="createForm.partnerId"
                :options="partnerOptions"
                placeholder="请选择供应商"
                @update:value="(v: string | number | null) => (createForm.partnerId = String(v ?? ''))"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="关联 PO">
              <NSelect
                :value="createForm.poNo"
                :options="poOptions"
                placeholder="请选择 PO"
                @update:value="(v: string | number | null) => (createForm.poNo = String(v ?? ''))"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="收货单">
              <NSelect
                :value="createForm.receiptNo"
                :options="receiptOptions"
                placeholder="请选择收货单"
                @update:value="(v: string | number | null) => (createForm.receiptNo = String(v ?? ''))"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="3" :x-gap="12">
          <NGi>
            <NFormItem label="开票数量">
              <NInputNumber
                :value="createForm.qty"
                :min="0"
                @update:value="(v: number | null) => setCreateNumber('qty', v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="单价（万/件）">
              <NInputNumber
                :value="createForm.unitPrice"
                :min="0"
                :step="0.0001"
                @update:value="(v: number | null) => setCreateNumber('unitPrice', v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="税率">
              <NSelect
                :value="createForm.taxRate"
                :options="taxRateOptions"
                @update:value="(v: string | number | null) => (createForm.taxRate = Number(v ?? 0.13))"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="3" :x-gap="12">
          <NGi>
            <NFormItem label="开票日期">
              <NInput
                :value="createForm.invoiceDate"
                placeholder="YYYY-MM-DD"
                @update:value="(v: string) => (createForm.invoiceDate = v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="账期（天）">
              <NInputNumber
                :value="createForm.termDays"
                :min="0"
                @update:value="(v: number | null) => setCreateNumber('termDays', v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="备注">
              <NInput
                :value="createForm.remark"
                placeholder="选填"
                @update:value="(v: string) => (createForm.remark = v)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">登记</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.rc-alert {
  border-radius: var(--pv-radius);
  line-height: 1.6;
}
.rc-panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：面板标题行——标题与问号提示同一行，替代原整块说明文字 */
.rc-panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.rc-panel-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
.rc-modal {
  width: 680px;
}
</style>
