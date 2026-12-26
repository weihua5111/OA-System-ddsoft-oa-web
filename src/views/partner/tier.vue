<script setup lang="ts">
// 20261114-chenweihua：分层治理（Kraljic 矩阵 + 治理强度策略 + 分层明细与象限调整）。
// 依赖：demo/governance（分层数据与 updateTier）、demo/store（伙伴主档）、components/Pv* 壳组件。
// 被依赖：伙伴治理域菜单「分层治理」。约束：象限变更只走 updateTier（政策字段由数据层重算，页面只读展示）；
//       分层 ≠ 绩效等级，等级在伙伴档案角色（roles[].grade）里独立维护，页面必须显式说明这一点。
import { type ComponentPublicInstance, computed, h, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NPopconfirm, NSelect } from 'naive-ui';
import type { PartnerTier, Quadrant } from './demo/governance';
import {
  RISK_SPLIT,
  SPEND_SPLIT,
  gdb,
  governanceLevelLabel,
  quadrantLabel,
  tierPolicySeed,
  updateTier
} from './demo/governance';
import { db } from './demo/store';
import { roleLabel } from './demo/theme';
import PvKraljicMatrix from './components/PvKraljicMatrix.vue';
import PvPage from './components/PvPage.vue';
import PvSearchBar from './components/PvSearchBar.vue';
import PvStatCard from './components/PvStatCard.vue';
import PvTierPolicyTable from './components/PvTierPolicyTable.vue';
import { useFitPageSize } from './components/useFitPageSize';

// 文件名由实现约定固定为 tier.vue，组件名显式声明以满足多词命名约束
defineOptions({ name: 'PartnerTierPage' });

const quadrantFilter = ref<string | null>(null);
const keyword = ref('');

/** 待确认的象限调整：选择器先落这里，二次确认后才真正写数据层 */
const pendingAdjust = ref<{ id: string; quadrant: Quadrant } | null>(null);

const quadrantOptions = (Object.keys(quadrantLabel) as Quadrant[]).map(q => ({ label: quadrantLabel[q], value: q }));

function pName(id: string): string {
  const p = db.partners.find(x => x.id === id);
  return p ? `${p.shortName}` : '—';
}

const filtered = computed(() =>
  gdb.tiers.filter(
    t =>
      (!quadrantFilter.value || t.quadrant === quadrantFilter.value) &&
      (!keyword.value ||
        `${pName(t.partnerId)}${t.tierName}${t.owner}${roleLabel[t.roleType] ?? ''}`.includes(keyword.value))
  )
);
// 20261226-chenweihua：每页条数按表格可用高度自适应（兜底 12 条），行填满一屏再翻页
const { setTable: setTableRaw, pagination } = useFitPageSize({ fallback: 12, count: () => filtered.value.length });
// Vue 3.5 函数 ref 入参为 Element | ComponentPublicInstance | null；useFitPageSize 的 setTable 形参是仅含可选 $el 的弱类型，这里在边界精确转发，运行时行为不变。
const setTable = (el: Element | ComponentPublicInstance | null): void => {
  setTableRaw(el as unknown as Parameters<typeof setTableRaw>[0]);
};

/**
 * 顶部指标卡：key 即象限筛选值（null＝全部伙伴），点卡片即筛选。
 * 首卡同时给两个数：gdb.tiers 只含纳入分层治理的伙伴，伙伴总数取主档 db.partners，
 * 只写其中一个会被误读成「伙伴总数」。
 */
const statCards = computed(() => {
  const count = (q: Quadrant) => gdb.tiers.filter(t => t.quadrant === q).length;
  return [
    {
      key: null,
      label: '已分层伙伴 / 伙伴总数',
      value: `${gdb.tiers.length} / ${db.partners.length}`,
      icon: 'mdi:account-group-outline',
      tone: 'primary'
    },
    { key: 'strategic', label: '战略伙伴', value: count('strategic'), icon: 'mdi:star-outline', tone: 'primary' },
    { key: 'leverage', label: '优选杠杆', value: count('leverage'), icon: 'mdi:trending-up', tone: 'success' },
    { key: 'bottleneck', label: '瓶颈保障', value: count('bottleneck'), icon: 'mdi:alert-outline', tone: 'warning' },
    { key: 'routine', label: '常规事务', value: count('routine'), icon: 'mdi:minus-circle-outline', tone: 'default' }
  ] as {
    key: string | null;
    label: string;
    value: string | number;
    icon: string;
    tone: 'primary' | 'success' | 'warning' | 'danger' | 'default';
  }[];
});

const searchFilters = computed(() => [{ key: 'quadrant', label: '象限', options: quadrantOptions }]);
const searchValues = computed(() => ({ quadrant: quadrantFilter.value }));

function onQuadrantChange(t: PartnerTier, value: Quadrant): void {
  if (value === t.quadrant) return;
  pendingAdjust.value = { id: t.id, quadrant: value };
}

async function confirmAdjust(t: PartnerTier): Promise<void> {
  if (!pendingAdjust.value || pendingAdjust.value.id !== t.id) return;
  await updateTier(t.id, { quadrant: pendingAdjust.value.quadrant });
  pendingAdjust.value = null;
}

/** 取消确认：丢掉待调整值，数据层保持原象限 */
function cancelAdjust(t: PartnerTier): void {
  if (pendingAdjust.value && pendingAdjust.value.id === t.id) pendingAdjust.value = null;
}

/** 矩阵上点散点 → 检索框定位该伙伴 */
function pickPartner(partnerId: string): void {
  keyword.value = pName(partnerId);
}

const columns: DataTableColumns<PartnerTier> = [
  {
    title: '伙伴',
    key: 'partnerId',
    minWidth: 130,
    render: t => h('span', { class: 'tg-partner' }, pName(t.partnerId))
  },
  { title: '角色', key: 'roleType', width: 90, render: t => roleLabel[t.roleType] ?? t.roleType },
  {
    title: '采购额(万元)',
    key: 'spendAmount',
    width: 120,
    sorter: (a, b) => a.spendAmount - b.spendAmount,
    render: t => h('span', { class: 'tg-num' }, t.spendAmount.toLocaleString())
  },
  {
    title: '风险分',
    key: 'riskLevel',
    width: 90,
    sorter: (a, b) => a.riskLevel - b.riskLevel,
    render: t => h('span', { class: t.riskLevel >= RISK_SPLIT ? 'tg-risk' : 'tg-num' }, t.riskLevel)
  },
  {
    title: '象限',
    key: 'quadrant',
    width: 110,
    sorter: (a, b) => a.quadrant.localeCompare(b.quadrant),
    render: t => h('span', { class: ['tg-quad', `quad-${t.quadrant}`] }, quadrantLabel[t.quadrant])
  },
  {
    title: '分层',
    key: 'tierName',
    width: 110,
    render: t => h('span', { class: 'tg-tier' }, `${t.tierCode} ${t.tierName}`)
  },
  {
    title: '治理强度',
    key: 'governanceLevel',
    width: 100,
    render: t => h('span', { class: 'tg-gov' }, governanceLevelLabel[t.governanceLevel])
  },
  { title: '复审周期', key: 'reviewCycle', width: 90, render: t => `${t.reviewCycle} 个月` },
  { title: '审批层级', key: 'approvalLevel', width: 120 },
  { title: '付款账期', key: 'paymentTerm', width: 90, render: t => `${t.paymentTerm} 天` },
  {
    title: 'QBR',
    key: 'qbrEnabled',
    width: 80,
    render: t => h('span', { class: t.qbrEnabled ? 'tg-yes' : 'tg-no' }, t.qbrEnabled ? '纳入' : '不纳入')
  },
  { title: '负责人', key: 'owner', width: 120 },
  {
    title: '更新时间',
    key: 'updatedAt',
    width: 110,
    sorter: (a, b) => a.updatedAt.localeCompare(b.updatedAt)
  },
  {
    title: '象限调整',
    key: 'actions',
    width: 210,
    fixed: 'right',
    render: t => {
      const pending = pendingAdjust.value && pendingAdjust.value.id === t.id ? pendingAdjust.value : null;
      // 选择器回显待确认的象限，未确认时数据层不动
      const select = h(NSelect, {
        size: 'tiny',
        value: pending ? pending.quadrant : t.quadrant,
        options: quadrantOptions,
        style: 'width: 108px',
        'onUpdate:value': (v: string | number | null) => onQuadrantChange(t, v === null ? t.quadrant : (v as Quadrant))
      });
      if (!pending) return h('div', { class: 'tg-actions' }, [select]);
      return h('div', { class: 'tg-actions' }, [
        select,
        h(
          NPopconfirm,
          { onPositiveClick: () => confirmAdjust(t), onNegativeClick: () => cancelAdjust(t) },
          {
            trigger: () => h(NButton, { size: 'tiny', type: 'primary' }, () => '确认调整'),
            default: () =>
              `分层 ≠ 绩效等级，等级在伙伴档案角色里独立维护。确认将象限调整为「${quadrantLabel[pending.quadrant]}」？治理强度、复审周期、审批层级与账期将按策略自动重算。`
          }
        )
      ]);
    }
  }
];

// 20261226-chenweihua：象限调整与分层口径由页头两处整块提示并入页头疑问号（PvPage desc），不再占用版面
const pageDesc =
  'Kraljic 矩阵按「采购额影响 × 供应风险」自动落象限；象限决定治理强度（复审周期 / 审批层级 / 付款账期 / 是否 QBR），等级决定绩效结果，两者独立维护。' +
  ' 分层决定治理强度，等级决定绩效结果：象限由采购额与供应风险判定，只回答「投多少治理资源」；绩效等级（A–E）在伙伴档案的角色（roles[].grade）里独立维护，回答「合作结果如何」。两者互不覆盖，调整象限不会改写伙伴等级。' +
  ' 象限调整需二次确认；治理强度等字段由策略自动重算，页面只读展示。' +
  ` 分层口径：采购额 ≥ ${SPEND_SPLIT} 万为高影响，风险分 ≥ ${RISK_SPLIT} 为高风险；首卡为「已分层伙伴 / 伙伴总数」。`;
</script>

<template>
  <!-- 20261226-chenweihua：口径说明由整块 NAlert 收进页头疑问号（PvPage desc），不再占用首屏版面；两处页头提示一并并入 -->
  <PvPage title="分层治理" :desc="pageDesc">
    <template #nav>
      <PvSearchBar
        :keyword="keyword"
        placeholder="搜索伙伴 / 分层 / 负责人"
        :filters="searchFilters"
        :values="searchValues"
        @update:keyword="(v: string) => (keyword = v)"
        @filter="(k: string, v: string | null) => k === 'quadrant' && (quadrantFilter = v)"
      />
    </template>

    <NGrid cols="1 s:2 m:3 l:5" :x-gap="12" :y-gap="12" responsive="screen">
      <NGi v-for="c in statCards" :key="c.label">
        <PvStatCard
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :tone="c.tone"
          clickable
          :active="quadrantFilter === c.key"
          @click="quadrantFilter = c.key"
        />
      </NGi>
    </NGrid>

    <NCard title="Kraljic 分层矩阵" size="small" :bordered="false">
      <PvKraljicMatrix :tiers="gdb.tiers" @pick="pickPartner" />
    </NCard>

    <NCard title="治理强度策略" size="small" :bordered="false">
      <PvTierPolicyTable :policies="tierPolicySeed" />
    </NCard>

    <NDataTable
      :ref="setTable"
      remote
      :columns="columns"
      :data="filtered"
      :row-key="(t: PartnerTier) => t.id"
      :bordered="false"
      size="small"
      :pagination="pagination"
      :scroll-x="1600"
    />
  </PvPage>
</template>

<style scoped>
:deep(.tg-partner) {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
:deep(.tg-num) {
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
:deep(.tg-risk) {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--pv-error);
}
:deep(.tg-quad) {
  display: inline-flex;
  padding: 1px 7px;
  font-size: 12px;
  border: 1px solid;
  border-radius: 4px;
}
:deep(.quad-strategic) {
  color: var(--pv-primary);
  border-color: color-mix(in srgb, var(--pv-primary) 40%, transparent);
  background: var(--pv-primary-soft);
}
:deep(.quad-leverage) {
  color: var(--pv-success);
  border-color: color-mix(in srgb, var(--pv-success) 40%, transparent);
  background: color-mix(in srgb, var(--pv-success) 12%, transparent);
}
:deep(.quad-bottleneck) {
  color: var(--pv-warning);
  border-color: color-mix(in srgb, var(--pv-warning) 40%, transparent);
  background: color-mix(in srgb, var(--pv-warning) 12%, transparent);
}
:deep(.quad-routine) {
  color: var(--pv-muted);
  border-color: var(--pv-border);
  background: var(--pv-fill);
}
:deep(.tg-tier) {
  font-size: 13px;
  color: var(--pv-text-2);
}
:deep(.tg-gov) {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-primary);
}
:deep(.tg-yes) {
  font-size: 12px;
  color: var(--pv-success);
}
:deep(.tg-no) {
  font-size: 12px;
  color: var(--pv-faint);
}
:deep(.tg-actions) {
  display: flex;
  gap: 6px;
  align-items: center;
}
</style>
