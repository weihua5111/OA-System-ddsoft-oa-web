<script setup lang="ts">
// 20261113-chenweihua：供应商协同 SRM 完整工作台（决策 D4 临时演示层）。
// 依赖：PvEntity/PvChart、demo/business、demo/store。被依赖：路由 /partner/srm。
// 约束：继承主项目主题；七页签全 CRUD + 状态流转；审批仅预留；后端落地后移除。
import { computed, h, ref } from 'vue';
import { NButton } from 'naive-ui';
import { awardRfq, bdb } from './demo/business';
import { pushToast } from './demo/store';
// 20261115-chenweihua：字段定义、状态字典、流转定义搬到 demo/srm-schema.ts，本页只留渲染与动作。
import {
  dlFields,
  dlStatus,
  dlWf,
  invFields,
  invStatus,
  opts,
  paFields,
  payFields,
  payStatus,
  payWf,
  poFields,
  poLines,
  poStatus,
  poWf,
  qcFields,
  qcResult,
  recFields,
  recStatus,
  recWf,
  reqFields,
  reqStatus,
  reqWf,
  retFields,
  retStatus,
  retWf,
  rfqFields,
  rfqLines,
  rfqStatus
} from './demo/srm-schema';
import PvPage from './components/PvPage.vue';
// 20261226-chenweihua：详情块静态说明收成标题旁问号悬停提示
import PvHelpTip from './components/PvHelpTip.vue';
import type { PvStatItem } from './demo/theme';
import PvStatCard from './components/PvStatCard.vue';
import PvEntity from './components/PvEntity.vue';
import PvChart from './components/PvChart.vue';

// 文件名由路由约定固定为 srm.vue（单词），显式给出多词组件名以满足 vue/multi-word-component-names
defineOptions({ name: 'PartnerSrm' });

const tab = ref('req');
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
// 20261115-mavis：awardRfq 已接后台路由（审计 F2）——返回 true 才是本地演示写入，
// 后台态的成功/失败由数据层与全局请求层提示，页面不再无条件弹成功。
async function doAward(row: any, supplier: string): Promise<void> {
  if (await awardRfq(row.id, supplier)) pushToast('success', `已定标给「${supplier}」（审批预留）`);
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
              <!-- 20261226-chenweihua：静态口径（门户确认/拒单随 P1 上线）收进标题旁问号，行数据说明保留 -->
              <div class="extra-title">
                <span>订单行 / 变更留痕</span>
                <PvHelpTip>门户确认/拒单与变更留痕随 P1 门户上线。</PvHelpTip>
              </div>
              <p class="note">共 {{ row.items }} 行 · 下单 {{ row.orderDate }} · 交期 {{ row.deliveryDate }}。</p>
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
              <!-- 20261226-chenweihua：静态规则由整块说明收进标题旁问号悬停提示，不再占版面 -->
              <div class="extra-title">
                <span>三单匹配校验</span>
                <PvHelpTip>三单全部匹配才允许进入付款申请（财务硬控制）。</PvHelpTip>
              </div>
              <div class="match-row">
                <span :class="row.poOk ? 'ok' : 'no'">{{ row.poOk ? '✓' : '✗' }} 订单</span>
                <span :class="row.receiptOk ? 'ok' : 'no'">{{ row.receiptOk ? '✓' : '✗' }} 收货</span>
                <span :class="row.invoiceOk ? 'ok' : 'no'">{{ row.invoiceOk ? '✓' : '✗' }} 发票</span>
              </div>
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
/* 20261226-chenweihua：详情块标题行——标题与问号提示同一行 */
.extra-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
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
