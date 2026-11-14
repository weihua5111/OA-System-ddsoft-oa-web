<script setup lang="ts">
// 20261113-chenweihua：供应商协同 SRM 完整工作台（决策 D4 临时演示层）。
// 依赖：PvEntity/PvChart、demo/business、demo/store。被依赖：路由 /partner/srm。
// 约束：继承主项目主题；七页签全 CRUD + 状态流转；审批仅预留；后端落地后移除。
import { computed, h, ref } from 'vue';
import { NButton } from 'naive-ui';
import { awardRfq, bdb } from './demo/business';
import { pushToast } from './demo/store';
import PvPage from './components/PvPage.vue';
import type { PvStatItem } from './demo/theme';
import PvStatCard from './components/PvStatCard.vue';
import PvEntity, { type FieldDef, type WorkflowDef } from './components/PvEntity.vue';
import PvChart from './components/PvChart.vue';

// 文件名由路由约定固定为 srm.vue（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerSrm' });

const tab = ref('req');
/**
 * 20261114-chenweihua：字段定义工厂收敛为 3 参（key / label / 其余属性对象），
 * 原 6 参写法超出项目 max-params ≤ 3 硬约束；各字段的属性含义与顺序保持不变。
 */
const F = (key: string, label: string, rest: Omit<FieldDef, 'key' | 'label'> = {}): FieldDef => ({
  key,
  label,
  type: 'text',
  ...rest
});
const reqStatus = { draft: ['草稿', ''], approved: ['已审批', 'info'], sourced: ['已寻源', 'success'] } as Record<
  string,
  [string, string]
>;
const rfqStatus = {
  quoting: ['报价中', 'info'],
  comparing: ['比价中', 'warning'],
  awarded: ['已定标', 'success'],
  closed: ['已关闭', '']
} as Record<string, [string, string]>;
const poStatus = {
  pending: ['待确认', 'warning'],
  confirmed: ['已确认', 'info'],
  partial: ['部分发货', 'warning'],
  completed: ['已完成', 'success'],
  closed: ['已关闭', '']
} as Record<string, [string, string]>;
const dlStatus = {
  shipped: ['在途', 'info'],
  received: ['已收货', 'info'],
  inspecting: ['质检中', 'warning'],
  accepted: ['已接受', 'success'],
  rejected: ['已拒收', 'error']
} as Record<string, [string, string]>;
const qcResult = {
  pass: ['合格', 'success'],
  concession: ['让步接收', 'warning'],
  reject: ['不合格', 'error']
} as Record<string, [string, string]>;
const recStatus = {
  draft: ['草稿', ''],
  sent: ['待确认', 'warning'],
  confirmed: ['已确认', 'success'],
  disputed: ['有差异', 'error']
} as Record<string, [string, string]>;
const invStatus = {
  registered: ['待匹配', 'warning'],
  matched: ['匹配', 'success'],
  mismatched: ['不匹配', 'error']
} as Record<string, [string, string]>;
const payStatus = {
  planned: ['计划', ''],
  applied: ['已申请', 'warning'],
  approved: ['已审批', 'info'],
  paid: ['已付款', 'success']
} as Record<string, [string, string]>;
const retStatus = {
  apply: ['申请', 'warning'],
  approved: ['已审批', 'info'],
  refunded: ['已退款', 'success']
} as Record<string, [string, string]>;
const opts = (m: Record<string, [string, string]>) => Object.entries(m).map(([value, c]) => ({ label: c[0], value }));

const supplierOpts = [
  '华鼎精密',
  '蓝鲸电子',
  '恒通新材',
  '晶科新能源',
  '天工智能',
  '东方宏业',
  '中远联合',
  '捷顺供应链'
].map(v => ({ label: v, value: v }));
const reqFields = [
  F('reqNo', '需求单号', { type: 'text', width: 140, group: '需求信息' }),
  F('dept', '需求部门', {
    type: 'select',
    width: 120,
    options: ['生产部', '研发部', '设备部', '行政部'].map(v => ({ label: v, value: v })),
    required: true,
    group: '需求信息'
  }),
  F('material', '物料/服务', {
    type: 'text',
    required: true,
    group: '需求信息',
    placeholder: '物料名称或规格'
  }),
  F('qty', '数量', { type: 'number', width: 90, required: true, group: '需求信息', unit: '件' }),
  F('budget', '预算', {
    type: 'wan',
    width: 100,
    required: true,
    group: '需求信息',
    help: '预算控制：超预算需升级审批'
  }),
  F('needDate', '需求日期', { type: 'date', width: 120, required: true, group: '需求信息' }),
  F('requester', '申请人', { type: 'text', width: 100, group: '需求信息' }),
  F('status', '状态', { type: 'status', width: 100, group: '审批与说明' }),
  F('remark', '需求说明', { type: 'textarea', group: '审批与说明', span: 2 }),
  F('attachments', '附件', {
    type: 'upload',
    group: '审批与说明',
    span: 2,
    help: '需求说明/图纸/规格书，支持多文件'
  })
];
const reqWf: WorkflowDef[] = [
  { label: '审批', when: ['draft'], to: 'approved' },
  { label: '转寻源', when: ['approved'], to: 'sourced', tone: 'success' }
];
const lineTypeOpts = ['物料', '服务', '软件', '设备', '配件'].map(v => ({ label: v, value: v }));
const rfqLines = {
  key: 'items',
  title: '询价明细',
  fields: [
    { key: 'material', label: '名称', type: 'text' as const },
    { key: 'type', label: '类型', type: 'select' as const, options: lineTypeOpts, width: 90 },
    { key: 'spec', label: '规格型号', type: 'text' as const },
    { key: 'params', label: '参数要求', type: 'text' as const },
    { key: 'qty', label: '数量', type: 'number' as const, width: 70 }
  ]
};
const rfqFields = [
  F('rfqNo', '询价单号', { type: 'text', width: 140, group: '询价信息' }),
  F('title', '询价项目', { type: 'text', required: true, group: '询价信息' }),
  F('category', '品类', {
    type: 'select',
    width: 120,
    options: ['金属原料', '化工原料', '电子元器件', '物流仓储', 'IT 服务'].map(v => ({ label: v, value: v })),
    required: true,
    group: '询价信息'
  }),
  F('deadline', '报价截止', { type: 'date', width: 120, required: true, group: '询价信息' }),
  F('suppliers', '邀请供应商', {
    type: 'multiselect',
    options: supplierOpts,
    required: true,
    group: '询价信息',
    help: '比价规范：至少邀请 3 家供应商'
  }),
  F('status', '状态', { type: 'status', width: 100, group: '评审' }),
  F('attachments', '附件', { type: 'upload', group: '评审', span: 2, help: '询价图纸/技术协议' })
];
const paFields = [
  F('material', '物料', { type: 'text', required: true, group: '协议信息' }),
  F('supplier', '供应商', { type: 'select', width: 140, options: supplierOpts, required: true, group: '协议信息' }),
  F('price', '含税价', { type: 'number', width: 90, required: true, group: '价格', unit: '元' }),
  F('taxRate', '税率', { type: 'percent', width: 80, group: '价格' }),
  F('tier', '阶梯价', { type: 'text', width: 120, group: '价格', placeholder: '如 1000+ 阶梯' }),
  F('validTo', '有效期至', { type: 'date', width: 120, required: true, group: '价格' })
];
const poLines = {
  key: 'lines',
  title: '订单行',
  totalKey: 'amount',
  fields: [
    { key: 'material', label: '名称', type: 'text' as const },
    { key: 'type', label: '类型', type: 'select' as const, options: lineTypeOpts, width: 80 },
    { key: 'spec', label: '规格型号', type: 'text' as const },
    { key: 'params', label: '参数要求', type: 'text' as const },
    { key: 'qty', label: '数量', type: 'number' as const, width: 60 },
    { key: 'price', label: '单价(元)', type: 'money' as const, width: 90 },
    { key: 'taxRate', label: '税率%', type: 'number' as const, width: 70 }
  ]
};
const poFields = [
  F('poNo', '订单号', { type: 'text', width: 140, group: '订单信息' }),
  F('supplier', '供应商', { type: 'select', options: supplierOpts, required: true, group: '订单信息' }),
  F('deliveryDate', '交期', { type: 'date', width: 120, required: true, group: '订单信息' }),
  F('amount', '订单金额(元)', { type: 'money', width: 120, group: '订单信息', help: '由订单行自动合计' }),
  F('status', '状态', 'status', 100, undefined, { group: '执行' }),
  F('remark', '备注', 'textarea', undefined, undefined, { group: '执行', span: 2 }),
  F('attachments', '附件', 'upload', undefined, undefined, { group: '执行', span: 2, help: '合同/技术协议/图纸' })
];
const poWf: WorkflowDef[] = [
  { label: '确认', when: ['pending'], to: 'confirmed' },
  { label: '完成', when: ['confirmed', 'partial'], to: 'completed', tone: 'success' },
  { label: '关闭', when: ['completed'], to: 'closed', tone: 'warning' }
];
const dlFields = [
  F('asnNo', 'ASN', { type: 'text', width: 140 }),
  F('poNo', '订单', { type: 'text', width: 130 }),
  F('supplier', '供应商', { type: 'text' }),
  F('qty', '数量', { type: 'number', width: 90 }),
  F('batch', '批次', { type: 'text', width: 110 }),
  F('eta', '预计到货', { type: 'date', width: 110 }),
  F('status', '状态', { type: 'status', width: 100 })
];
const dlWf: WorkflowDef[] = [
  { label: '收货', when: ['shipped'], to: 'received' },
  { label: '送检', when: ['received'], to: 'inspecting' },
  { label: '接受', when: ['inspecting'], to: 'accepted', tone: 'success' },
  { label: '拒收', when: ['inspecting'], to: 'rejected', tone: 'error' }
];
const qcFields = [
  F('qcNo', '质检单', { type: 'text', width: 140 }),
  F('material', '物料', { type: 'text' }),
  F('sampleSize', '抽样', { type: 'number', width: 70 }),
  F('passRate', '合格率%', { type: 'percent', width: 90 }),
  F('result', '结论', { type: 'status', width: 100 }),
  F('date', '日期', { type: 'date', width: 110 })
];
const recFields = [
  F('recNo', '对账单', { type: 'text', width: 140 }),
  F('supplier', '供应商', { type: 'text' }),
  F('period', '期间', { type: 'text', width: 90 }),
  F('amount', '金额(元)', { type: 'money', width: 120 }),
  F('status', '状态', { type: 'status', width: 100 })
];
const recWf: WorkflowDef[] = [
  { label: '确认', when: ['sent'], to: 'confirmed', tone: 'success' },
  { label: '标记差异', when: ['sent'], to: 'disputed', tone: 'error' }
];
const invFields = [
  F('invNo', '发票', { type: 'text', width: 140 }),
  F('supplier', '供应商', { type: 'text' }),
  F('amount', '金额(元)', { type: 'money', width: 120 }),
  F('taxRate', '税率%', { type: 'percent', width: 80 }),
  F('status', '三单匹配', { type: 'status', width: 100 })
];
const payFields = [
  F('payNo', '付款单', { type: 'text', width: 140 }),
  F('supplier', '供应商', { type: 'text' }),
  F('amount', '金额(元)', { type: 'money', width: 120 }),
  F('terms', '账期', { type: 'text', width: 90 }),
  F('dueDate', '到期', { type: 'date', width: 110 }),
  F('status', '状态', { type: 'status', width: 100 })
];
const payWf: WorkflowDef[] = [
  { label: '申请', when: ['planned'], to: 'applied' },
  { label: '审批', when: ['applied'], to: 'approved' },
  { label: '付款', when: ['approved'], to: 'paid', tone: 'success' }
];
const retFields = [
  F('retNo', '退货单', { type: 'text', width: 140 }),
  F('poNo', '订单', { type: 'text', width: 130 }),
  F('supplier', '供应商', { type: 'text' }),
  F('reason', '事由', { type: 'text' }),
  F('amount', '金额(元)', { type: 'money', width: 110 }),
  F('type', '类型', { type: 'text', width: 120 }),
  F('status', '状态', { type: 'status', width: 100 })
];
const retWf: WorkflowDef[] = [
  { label: '审批', when: ['apply'], to: 'approved' },
  { label: '退款', when: ['approved'], to: 'refunded', tone: 'success' }
];

// 顶部指标卡：统一用 PvStatItem，tone 是语义名而非色值，类型收窄后直接对上 PvStatCard
const kpis = computed<PvStatItem[]>(() => [
  {
    label: '待审批需求',
    value: bdb.requisitions.filter(r => r.status === 'draft').length,
    icon: 'mdi:clipboard-clock-outline',
    tone: 'warning'
  },
  {
    label: '进行中寻源',
    value: bdb.rfqs.filter(r => r.status === 'quoting' || r.status === 'comparing').length,
    icon: 'mdi:scales',
    tone: 'info'
  },
  {
    label: '开放订单',
    value: bdb.purchaseOrders.filter(p => p.status !== 'closed' && p.status !== 'completed').length,
    icon: 'mdi:file-document-outline',
    tone: 'primary'
  },
  {
    label: '三单不匹配',
    value: bdb.invoices.filter(i => i.status === 'mismatched').length,
    icon: 'mdi:alert-circle-outline',
    tone: 'danger'
  },
  {
    label: '待退款',
    value: bdb.returns.filter(r => r.status !== 'refunded').length,
    icon: 'mdi:cash-refund',
    tone: 'warning'
  }
]);
const perfChart = computed(() => bdb.performance.map(p => ({ label: p.supplier, value: p.total })));
function priceHistory(price: number) {
  return [0.92, 0.95, 1.02, 0.98, 1.05, 1].map((m, i) => ({ label: `${i + 6}月`, value: Math.round(price * m) }));
}
function doAward(row: any, supplier: string): void {
  awardRfq(row.id, supplier);
  pushToast('success', `已定标给「${supplier}」（审批预留）`);
}
</script>

<template>
  <PvPage
    title="供应商协同 SRM"
    desc="需求池 → 寻源比价 → 价格协议 → 采购订单 → 交付质检 → 对账结算（三单匹配）→ 退货索赔 → QCDS 绩效。全链路 CRUD + 状态流转，审批仅预留。"
  >
    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="k in kpis" :key="k.label">
        <PvStatCard :label="k.label" :value="k.value" :icon="k.icon" :tone="k.tone" />
      </NGi>
    </NGrid>
    <NTabs :value="tab" type="line" animated @update:value="(v: unknown) => (tab = v as string)">
      <NTabPane name="req" tab="需求池">
        <PvEntity
          :rows="bdb.requisitions"
          :fields="reqFields"
          :status-map="reqStatus"
          :workflow="reqWf"
          create-label="＋ 新建需求"
          :search-keys="['reqNo', 'material', 'dept']"
          search-placeholder="搜索需求单/物料/部门"
          :filters="[{ key: 'status', label: '状态', options: opts(reqStatus) }]"
        />
      </NTabPane>
      <NTabPane name="sourcing" tab="寻源比价">
        <PvEntity
          :rows="bdb.rfqs"
          :fields="rfqFields"
          :lines="rfqLines"
          :status-map="rfqStatus"
          create-label="＋ 新建询价"
          :search-keys="['rfqNo', 'title', 'category']"
          :filters="[{ key: 'status', label: '状态', options: opts(rfqStatus) }]"
        >
          <template #drawer-extra="{ row }">
            <div class="extra">
              <div class="extra-title">报价对比 · 定标（审批预留）</div>
              <div v-for="q in row.quotes" :key="q.supplier" class="quote-row">
                <span class="q-sup">{{ q.supplier }}</span>
                <span>报价 {{ q.price }}</span>
                <span>交期 {{ q.lead }}天</span>
                <strong>{{ q.score }}分</strong>
                <NButton
                  size="tiny"
                  type="primary"
                  :disabled="row.status === 'awarded' || row.status === 'closed'"
                  @click="doAward(row, q.supplier)"
                >
                  定标
                </NButton>
              </div>
              <div v-if="row.awardedTo" class="awarded">已定标：{{ row.awardedTo }}</div>
            </div>
          </template>
        </PvEntity>
        <h4 class="sub">价格协议（详情含历史价格曲线）</h4>
        <PvEntity
          :rows="bdb.priceAgreements"
          :fields="paFields"
          create-label="＋ 新建协议"
          :search-keys="['material', 'supplier']"
        >
          <template #drawer-extra="{ row }">
            <div class="extra">
              <div class="extra-title">历史价格曲线</div>
              <PvChart type="line" :data="priceHistory(row.price)" :height="120" />
            </div>
          </template>
        </PvEntity>
      </NTabPane>
      <NTabPane name="orders" tab="采购订单">
        <PvEntity
          :rows="bdb.purchaseOrders"
          :fields="poFields"
          :lines="poLines"
          :status-map="poStatus"
          :workflow="poWf"
          create-label="＋ 新建订单"
          :search-keys="['poNo', 'supplier']"
          :filters="[{ key: 'status', label: '状态', options: opts(poStatus) }]"
        >
          <template #drawer-extra="{ row }">
            <div class="extra">
              <div class="extra-title">订单行 / 变更留痕</div>
              <p class="note">
                共 {{ row.items }} 行 · 下单 {{ row.orderDate }} · 交期
                {{ row.deliveryDate }}。门户确认/拒单与变更留痕随 P1 门户上线。
              </p>
            </div>
          </template>
        </PvEntity>
      </NTabPane>
      <NTabPane name="delivery" tab="交付质检">
        <PvEntity
          :rows="bdb.deliveries"
          :fields="dlFields"
          :status-map="dlStatus"
          :workflow="dlWf"
          create-label="＋ 新建ASN"
          :search-keys="['asnNo', 'poNo', 'supplier', 'batch']"
          :filters="[{ key: 'status', label: '状态', options: opts(dlStatus) }]"
        />
        <h4 class="sub">质检 IQC（抽样 / 不合格处理）</h4>
        <PvEntity
          :rows="bdb.qualityChecks"
          :fields="qcFields"
          :status-map="qcResult"
          create-label="＋ 新建质检"
          :search-keys="['qcNo', 'material']"
          :filters="[{ key: 'result', label: '结论', options: opts(qcResult) }]"
        />
      </NTabPane>
      <NTabPane name="settlement" tab="对账结算">
        <PvEntity
          :rows="bdb.reconciliations"
          :fields="recFields"
          :status-map="recStatus"
          :workflow="recWf"
          create-label="＋ 新建对账"
          :search-keys="['recNo', 'supplier']"
          :filters="[{ key: 'status', label: '状态', options: opts(recStatus) }]"
        />
        <h4 class="sub">发票 · 三单匹配（订单/收货/发票）</h4>
        <PvEntity
          :rows="bdb.invoices"
          :fields="invFields"
          :status-map="invStatus"
          create-label="＋ 登记发票"
          :search-keys="['invNo', 'supplier']"
        >
          <template #drawer-extra="{ row }">
            <div class="extra">
              <div class="extra-title">三单匹配校验</div>
              <div class="match-row">
                <span :class="row.poOk ? 'ok' : 'no'">{{ row.poOk ? '✓' : '✗' }} 订单</span>
                <span :class="row.receiptOk ? 'ok' : 'no'">{{ row.receiptOk ? '✓' : '✗' }} 收货</span>
                <span :class="row.invoiceOk ? 'ok' : 'no'">{{ row.invoiceOk ? '✓' : '✗' }} 发票</span>
              </div>
              <p class="note">三单全部匹配才允许进入付款申请（财务硬控制）。</p>
            </div>
          </template>
        </PvEntity>
        <h4 class="sub">付款计划（账期）</h4>
        <PvEntity
          :rows="bdb.payments"
          :fields="payFields"
          :status-map="payStatus"
          :workflow="payWf"
          :search-keys="['payNo', 'supplier']"
          :filters="[{ key: 'status', label: '状态', options: opts(payStatus) }]"
        />
      </NTabPane>
      <NTabPane name="returns" tab="退货索赔">
        <PvEntity
          :rows="bdb.returns"
          :fields="retFields"
          :status-map="retStatus"
          :workflow="retWf"
          create-label="＋ 新建退货"
          :search-keys="['retNo', 'poNo', 'supplier']"
          :filters="[{ key: 'status', label: '状态', options: opts(retStatus) }]"
        />
      </NTabPane>
      <NTabPane name="performance" tab="绩效 QCDS">
        <div class="perf-grid">
          <div class="panel">
            <div class="p-head">QCDS 总分排名</div>
            <PvChart type="bars" :data="perfChart" :height="240" />
          </div>
          <div class="panel">
            <div class="p-head">评分明细（Q30/C20/D30/S20）</div>
            <NDataTable
              size="small"
              :bordered="false"
              :data="bdb.performance"
              :columns="[
                { title: '供应商', key: 'supplier' },
                { title: 'Q', key: 'q', width: 60 },
                { title: 'C', key: 'c', width: 60 },
                { title: 'D', key: 'd', width: 60 },
                { title: 'S', key: 's', width: 60 },
                { title: '总分', key: 'total', width: 70, render: (r: any) => h('strong', r.total) },
                { title: '等级', key: 'grade', width: 70 },
                {
                  title: '趋势',
                  key: 'trend',
                  width: 70,
                  render: (r: any) =>
                    h(
                      'span',
                      { style: { color: r.trend >= 0 ? 'var(--pv-success)' : 'var(--pv-error)' } },
                      r.trend >= 0 ? `+${r.trend}` : r.trend
                    )
                }
              ]"
            />
          </div>
        </div>
      </NTabPane>
    </NTabs>
  </PvPage>
</template>

<style scoped>
.sub {
  margin: 16px 0 8px;
  font-size: 13px;
  color: var(--pv-primary);
  font-weight: 600;
}
.extra {
  margin-top: 16px;
}
.extra-title {
  font-size: 13px;
  color: var(--pv-muted);
  margin-bottom: 8px;
}
.quote-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 10px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius);
  margin-bottom: 6px;
  font-size: 13px;
}
.q-sup {
  font-weight: 700;
  flex: 1;
}
.awarded {
  margin-top: 8px;
  font-size: 13px;
  color: var(--pv-success);
  font-weight: 700;
}
.match-row {
  display: flex;
  gap: 16px;
  font-size: 13px;
  font-weight: 700;
}
.note {
  font-size: 12px;
  color: var(--pv-muted);
  margin: 8px 0 0;
}
.perf-grid {
  display: grid;
  grid-template-columns: 1fr 1.4fr;
  gap: 12px;
  align-items: start;
}
.panel {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
  padding: 16px;
}
.p-head {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
  margin-bottom: 12px;
}
:deep(.ok) {
  color: var(--pv-success);
}
:deep(.no) {
  color: var(--pv-error);
}
@media (max-width: 1000px) {
  .perf-grid {
    grid-template-columns: 1fr;
  }
}
</style>
