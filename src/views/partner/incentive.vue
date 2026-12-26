<script setup lang="ts">
// 20261114-chenweihua：统一激励台账（政策 → 试算 → 计提 → 台账 → 伙伴总成本，伙伴总成本单一口径）。
// 依赖：demo/incentive(idb/政策动作/字典)、demo/store(db)、components/Pv* 四个子组件。被依赖：路由 /partner/incentive。
// 约束：计提金额一律来自 simulateAccrual/runAccrual，页面不得实现返利公式；按动销口径的政策无动销数据时不计提。
import { computed, reactive, ref } from 'vue';
import {
  CURRENT_PERIOD,
  addPolicy,
  baseTypeLabel,
  calcTypeLabel,
  idb,
  incentiveTypeLabel,
  savePolicy
} from './demo/incentive';
import type { IncentivePolicy } from './demo/incentive';
import { db, pushToast } from './demo/store';
import PvPage from './components/PvPage.vue';
import PvHelpTip from './components/PvHelpTip.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvIncentivePolicyPanel from './components/PvIncentivePolicyPanel.vue';
import PvAccrualSimulator from './components/PvAccrualSimulator.vue';
import PvAccrualLedger from './components/PvAccrualLedger.vue';
import PvPartnerCostPanel from './components/PvPartnerCostPanel.vue';

defineOptions({ name: 'PvIncentiveLedger' });

type AccrualFilter = 'all' | 'confirmed' | 'settled';
type PolicyFilter = 'all' | 'active' | 'over';

const accrualFilter = ref<AccrualFilter>('all');
const policyFilter = ref<PolicyFilter>('all');

const modalShow = ref(false);
const editingId = ref<string | null>(null);
const form = reactive({
  type: 'rebate',
  name: '',
  partnerScope: 'all',
  baseType: 'sell_in',
  calcType: 'amount',
  threshold: 0,
  rate: 2,
  tierBonusRate: 0,
  bonusTierScope: '',
  period: '2026-Q3',
  status: 'active',
  budget: 100,
  desc: ''
});

const typeOptions = Object.entries(incentiveTypeLabel).map(([value, label]) => ({ label, value }));
const baseOptions = Object.entries(baseTypeLabel).map(([value, label]) => ({ label, value }));
const calcOptions = Object.entries(calcTypeLabel).map(([value, label]) => ({ label, value }));
const statusOptions = [
  { label: '草稿', value: 'draft' },
  { label: '生效中', value: 'active' },
  { label: '已暂停', value: 'paused' },
  { label: '已过期', value: 'expired' }
];

/**
 * 当期计提记录：跨周期混算会让「本期」失真，统计口径统一取 CURRENT_PERIOD。
 */
const periodAccruals = computed(() => idb.accruals.filter(a => a.period === CURRENT_PERIOD));
const totalAmount = computed(() => Number(periodAccruals.value.reduce((s, a) => s + a.accrualAmount, 0).toFixed(2)));
const confirmedAmount = computed(() =>
  Number(
    periodAccruals.value
      .filter(a => a.payoutStatus === 'confirmed')
      .reduce((s, a) => s + a.accrualAmount, 0)
      .toFixed(2)
  )
);
const settledAmount = computed(() =>
  Number(
    periodAccruals.value
      .filter(a => a.payoutStatus === 'paid' || a.payoutStatus === 'deducted')
      .reduce((s, a) => s + a.accrualAmount, 0)
      .toFixed(2)
  )
);
const activePolicyCount = computed(() => idb.policies.filter(p => p.status === 'active').length);
/**
 * 总体预算使用率：当期计提总额 ÷ 当期生效政策的预算合计。
 * 分母只取当期 active 政策，否则历史周期预算会稀释当期使用率。
 */
const budgetUsage = computed(() => {
  const budget = idb.policies
    .filter(p => p.status === 'active' && p.period === CURRENT_PERIOD)
    .reduce((s, p) => s + p.budget, 0);
  if (!budget) return 0;
  return totalAmount.value / budget;
});

/** 顶部指标卡：点击即筛选（计提台账按状态 / 政策区按生效与预算预警） */
const statCards = computed(() => [
  {
    key: 'accrual',
    label: '本期计提总额（万）',
    value: totalAmount.value.toFixed(2),
    icon: 'mdi:cash-multiple',
    tone: 'primary' as const,
    active: accrualFilter.value === 'all' && policyFilter.value === 'all'
  },
  {
    key: 'confirmed',
    label: '已确认（万）',
    value: confirmedAmount.value.toFixed(2),
    icon: 'mdi:check-decagram-outline',
    tone: 'info' as const,
    active: accrualFilter.value === 'confirmed'
  },
  {
    key: 'settled',
    label: '已兑付（万）',
    value: settledAmount.value.toFixed(2),
    icon: 'mdi:wallet-outline',
    tone: 'success' as const,
    active: accrualFilter.value === 'settled'
  },
  {
    key: 'policy',
    label: '生效政策数',
    value: activePolicyCount.value,
    icon: 'mdi:file-document-multiple-outline',
    tone: 'default' as const,
    active: policyFilter.value === 'active'
  },
  {
    key: 'budget',
    label: `预算使用率（${CURRENT_PERIOD}）`,
    value: `${(budgetUsage.value * 100).toFixed(1)}%`,
    icon: 'mdi:chart-donut',
    tone: budgetUsage.value >= 0.8 ? ('danger' as const) : ('warning' as const),
    active: policyFilter.value === 'over'
  }
]);

function pickCard(key: string): void {
  if (key === 'accrual') {
    accrualFilter.value = 'all';
    policyFilter.value = 'all';
  } else if (key === 'confirmed') {
    accrualFilter.value = 'confirmed';
    policyFilter.value = 'all';
  } else if (key === 'settled') {
    accrualFilter.value = 'settled';
    policyFilter.value = 'all';
  } else if (key === 'policy') {
    policyFilter.value = 'active';
    accrualFilter.value = 'all';
  } else {
    policyFilter.value = 'over';
    accrualFilter.value = 'all';
  }
}

function openAdd(): void {
  editingId.value = null;
  Object.assign(form, {
    type: 'rebate',
    name: '',
    partnerScope: 'all',
    baseType: 'sell_in',
    calcType: 'amount',
    threshold: 0,
    rate: 2,
    tierBonusRate: 0,
    bonusTierScope: '',
    period: CURRENT_PERIOD,
    status: 'active',
    budget: 100,
    desc: ''
  });
  modalShow.value = true;
}

function openEdit(p: IncentivePolicy): void {
  editingId.value = p.id;
  Object.assign(form, {
    type: p.type,
    name: p.name,
    partnerScope: p.partnerScope,
    baseType: p.baseType,
    calcType: p.calcType,
    threshold: p.threshold,
    rate: Number((p.rate * 100).toFixed(2)),
    tierBonusRate: Number((p.tierBonusRate * 100).toFixed(2)),
    bonusTierScope: p.bonusTierScope,
    period: p.period,
    status: p.status,
    budget: p.budget,
    desc: p.desc
  });
  modalShow.value = true;
}

/**
 * 保存前逐项校验：缺项必须点名提示，不能静默 return（用户不知道哪里没填）。
 */
async function submit(): Promise<void> {
  if (!form.name.trim()) {
    pushToast('warning', '请填写政策名称');
    return;
  }
  if (!form.period.trim()) {
    pushToast('warning', '请填写政策周期（如 2026-Q3）');
    return;
  }
  if (form.rate <= 0) {
    pushToast('warning', '请填写计提比例（需大于 0）');
    return;
  }
  if (form.budget <= 0) {
    pushToast('warning', '请填写政策预算（需大于 0）');
    return;
  }
  if (form.tierBonusRate > 0 && !form.bonusTierScope.trim()) {
    pushToast('warning', '已填写分层加成比例，请同时填写加成适用分层码（如 T1），否则加成不会命中任何伙伴');
    return;
  }
  const payload = {
    type: form.type as IncentivePolicy['type'],
    name: form.name.trim(),
    partnerScope: form.partnerScope.trim() || 'all',
    baseType: form.baseType as IncentivePolicy['baseType'],
    calcType: form.calcType as IncentivePolicy['calcType'],
    threshold: form.threshold,
    rate: Number((form.rate / 100).toFixed(4)),
    tierBonusRate: Number((form.tierBonusRate / 100).toFixed(4)),
    bonusTierScope: form.bonusTierScope.trim(),
    period: form.period.trim(),
    status: form.status as IncentivePolicy['status'],
    budget: form.budget,
    desc: form.desc.trim()
  };
  if (editingId.value) await savePolicy(editingId.value, payload);
  else await addPolicy(payload);
  modalShow.value = false;
}

function setText(field: 'name' | 'partnerScope' | 'period' | 'desc' | 'bonusTierScope', v: string | null): void {
  form[field] = v ?? '';
}
function setNumber(field: 'threshold' | 'budget', v: number | null): void {
  form[field] = v ?? 0;
}

// 20261226-chenweihua：统计口径由指标卡下方的整块说明并入页头疑问号（PvPage desc），不再占用首屏版面
const pageDesc =
  '一笔交易、一次计提、多项目引用；返利/MDF/SPIF/发货扣款/价格保护共用同一批交易，伙伴总成本单一口径。' +
  ' 为什么返利与 MDF 必须共用同一批交易：同一笔进货既产生阶梯返利，又按比例划拨市场发展基金（MDF），两者是同一批交易的两个视角。若各项目各算一遍，会出现重复计提、预算失控、伙伴看到的成本口径对不上。因此本页把交易只进一次、由政策分别命中，伙伴激励总成本在「伙伴激励总成本」区合并成一行。所有计提金额一律由数据层 simulateAccrual / runAccrual 产出，页面不实现任何返利公式。' +
  ` 统计口径：${CURRENT_PERIOD} 当期计提记录（跨周期计提不计入本期）；总体预算使用率 = 当期计提总额 ÷ 当期生效政策预算合计，逐政策使用率见下方政策表。`;
</script>

<template>
  <!-- 20261226-chenweihua：原「为什么返利与 MDF 必须共用同一批交易」NAlert 说明与统计口径并入页头 desc 疑问号，不再用整块提示占用版面 -->
  <PvPage title="统一激励台账" :desc="pageDesc">
    <template #actions>
      <NButton type="primary" @click="openAdd">＋ 新增政策</NButton>
    </template>

    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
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

    <section class="panel">
      <!-- 20261226-chenweihua：口径说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">激励政策</h3>
        <PvHelpTip>
          政策决定"给谁、按什么基准、按什么算法、多少钱"。计提基准按进货（sell-in）会随压货放大激励，
          按动销（sell-through）才反映真实出货；无动销数据时按动销口径不计提。
        </PvHelpTip>
      </div>
      <PvIncentivePolicyPanel :policies="idb.policies" :filter="policyFilter" @edit="openEdit" />
    </section>

    <section class="panel">
      <!-- 20261226-chenweihua：口径说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">计提（试算 → 确认计提）</h3>
        <PvHelpTip>
          先试算看清"哪几笔交易命中了哪条政策"，再确认写入计提台账；同一政策同期重复计提会覆盖既有记录。
        </PvHelpTip>
      </div>
      <PvAccrualSimulator :policies="idb.policies" />
    </section>

    <section class="panel">
      <!-- 20261226-chenweihua：口径说明由整块文字收成标题旁问号悬停提示，不再占版面 -->
      <div class="p-head">
        <h3 class="p-title">计提台账</h3>
        <PvHelpTip>计提 → 伙伴确认 → 生成抵扣单/付款单，每一步都有留痕，伙伴门户与总账同源。</PvHelpTip>
      </div>
      <PvAccrualLedger
        :accruals="idb.accruals"
        :policies="idb.policies"
        :status-filter="accrualFilter"
        @update:status-filter="(v: AccrualFilter) => (accrualFilter = v)"
      />
    </section>

    <section class="panel">
      <h3 class="p-title">伙伴激励总成本</h3>
      <PvPartnerCostPanel :partners="db.partners" />
    </section>

    <NModal
      :show="modalShow"
      preset="card"
      class="pv-modal-wide"
      :title="editingId ? '编辑激励政策' : '新增激励政策'"
      @update:show="(v: boolean) => (modalShow = v)"
    >
      <NForm label-placement="left" label-width="96" size="small">
        <NGrid :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="政策类型">
              <NSelect
                :value="form.type"
                :options="typeOptions"
                @update:value="(v: string | number | null) => (form.type = String(v))"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="状态">
              <NSelect
                :value="form.status"
                :options="statusOptions"
                @update:value="(v: string | number | null) => (form.status = String(v))"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="政策名称">
          <NInput
            :value="form.name"
            placeholder="如：2026 Q3 采购额阶梯返利"
            @update:value="(v: string | null) => setText('name', v)"
          />
        </NFormItem>
        <NFormItem label="适用伙伴范围">
          <NInput
            :value="form.partnerScope"
            placeholder="all 或分层码逗号分隔，如 T1,T2"
            @update:value="(v: string | null) => setText('partnerScope', v)"
          />
        </NFormItem>
        <NGrid :cols="3" :x-gap="12">
          <NGi>
            <NFormItem label="计提基准">
              <NSelect
                :value="form.baseType"
                :options="baseOptions"
                @update:value="(v: string | number | null) => (form.baseType = String(v))"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="计算方式">
              <NSelect
                :value="form.calcType"
                :options="calcOptions"
                @update:value="(v: string | number | null) => (form.calcType = String(v))"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="周期">
              <NInput
                :value="form.period"
                placeholder="2026-Q3"
                @update:value="(v: string | null) => setText('period', v)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="3" :x-gap="12">
          <NGi>
            <NFormItem label="门槛（万）">
              <NInputNumber
                :value="form.threshold"
                :min="0"
                @update:value="(v: number | null) => setNumber('threshold', v)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem :label="form.calcType === 'qty' ? '单件计提额（万/件）' : '比例（%）'">
              <NInputNumber
                :value="form.rate"
                :min="0"
                :max="100"
                :step="0.1"
                @update:value="(v: number | null) => (form.rate = v ?? 0)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="预算（万）">
              <NInputNumber
                :value="form.budget"
                :min="0"
                @update:value="(v: number | null) => setNumber('budget', v)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid v-if="form.calcType === 'tier'" :cols="2" :x-gap="12">
          <NGi>
            <NFormItem label="分层加成（%）">
              <NInputNumber
                :value="form.tierBonusRate"
                :min="0"
                :max="100"
                :step="0.1"
                @update:value="(v: number | null) => (form.tierBonusRate = v ?? 0)"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="加成适用分层码">
              <NInput
                :value="form.bonusTierScope"
                placeholder="如 T1；留空表示无分层加成"
                @update:value="(v: string | null) => setText('bonusTierScope', v)"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="政策说明">
          <NInput
            :value="form.desc"
            type="textarea"
            :rows="2"
            placeholder="口径说明，如：未导入动销数据不计提"
            @update:value="(v: string | null) => setText('desc', v)"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="modalShow = false">取消</NButton>
          <NButton type="primary" @click="submit">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </PvPage>
</template>

<style scoped>
.panel {
  padding: 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius);
}
/* 20261226-chenweihua：标题行——标题 + 问号口径说明同行 */
.p-head {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 10px;
}
.p-title {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--pv-text);
}
/* 弹窗宽度走类而不是内联 style：本域禁静态内联样式，宽度需求只有这一处 */
.pv-modal-wide {
  width: 640px;
}
</style>
