<script setup lang="ts">
/**
 * 义务中心 —— 签后持续管理的组合视图
 *
 * 依赖：仓储引擎数据、义务引擎、ContractPage、统一样式
 * 被依赖：合同中心路由
 * 约束：所有完成率/升级/周期展开都来自义务引擎，页面不自己算；
 *       每条义务可回溯来源条款，逾期项显示升级责任人。
 */
import { computed, h, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NTag } from 'naive-ui';
import { contractRepository } from '../adapters';
import type { EngineData } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import { escalationTarget, rollupStatus } from '../model/engines/obligation-engine';
import type { Obligation, ObligationStatus } from '../model/engines/obligation-engine';

defineOptions({ name: 'ContractHubObligations' });

const router = useRouter();
const data = ref<EngineData | null>(null);
contractRepository.loadEngineData().then(d => {
  data.value = d;
});

const TRIGGER_LABEL: Record<Obligation['trigger'], string> = {
  ONE_TIME: '一次性',
  RECURRING: '周期性',
  CONDITIONAL: '条件触发',
  PERPETUAL: '长期'
};
const STATUS_META: Record<
  ObligationStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  pending: { label: '待履行', type: 'default' },
  in_progress: { label: '进行中', type: 'info' },
  done: { label: '已完成', type: 'success' },
  overdue: { label: '已逾期', type: 'error' },
  waived: { label: '已豁免', type: 'default' }
};

const stats = computed(() => data.value?.obligationStats);
const overdueList = computed(() => data.value?.obligations.filter(o => o.status === 'overdue') ?? []);

const columns = computed(() => [
  {
    title: '义务事项',
    key: 'title',
    minWidth: 180,
    render: (row: Obligation) =>
      h('div', [
        h('div', { class: 'ob-title' }, row.title),
        h('div', { class: 'ob-clause' }, `来源：${row.sourceClause}`)
      ])
  },
  {
    title: '类型',
    key: 'trigger',
    width: 96,
    render: (row: Obligation) =>
      h(NTag, { size: 'small', bordered: false }, { default: () => TRIGGER_LABEL[row.trigger] })
  },
  {
    title: '合同',
    key: 'contractId',
    width: 120,
    render: (row: Obligation) => h('span', { class: 'ob-num' }, row.contractId.toUpperCase())
  },
  { title: '负责人', key: 'owner', width: 100 },
  {
    title: '升级责任人',
    key: 'escalation',
    width: 120,
    render: (row: Obligation) =>
      h('span', { class: row.status === 'overdue' ? 'ob-esc' : 'ob-muted' }, escalationTarget(row))
  },
  { title: '到期日', key: 'dueDate', width: 110 },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (row: Obligation) =>
      h(
        NTag,
        { size: 'small', type: STATUS_META[row.status].type, bordered: false },
        { default: () => STATUS_META[row.status].label }
      )
  },
  {
    title: '操作',
    key: 'op',
    width: 80,
    render: (row: Obligation) =>
      h(
        NButton,
        {
          size: 'tiny',
          quaternary: true,
          type: 'primary',
          onClick: () => router.push(`/contract-hub/detail/${row.contractId}`)
        },
        { default: () => '查看合同' }
      )
  }
]);

function childCount(id: string): number {
  return data.value?.occurrences.filter(o => o.parentId === id).length ?? 0;
}
function rollup(id: string): ObligationStatus {
  const children = data.value?.occurrences.filter(o => o.parentId === id) ?? [];
  return rollupStatus(children);
}
</script>

<template>
  <ContractPage
    title="义务中心"
    desc="把合同正文里的交付、对账、质保等约定变成可追踪的结构化义务。周期义务自动展开带日期的子实例，父状态由子实例汇总；逾期按天数升级到责任人。完成率只按已到期义务计算，且必须有履约证据。"
  >
    <div class="ob-kpis">
      <div class="ch-panel ob-kpi">
        <span class="ob-kpi-label">履行中义务</span>
        <strong class="ob-kpi-value ch-num">{{ data?.obligations.length ?? 0 }}</strong>
        <span class="ob-kpi-sub">含周期展开 {{ data?.occurrences.length ?? 0 }} 个实例</span>
      </div>
      <div class="ch-panel ob-kpi">
        <span class="ob-kpi-label">按时完成率</span>
        <strong class="ob-kpi-value ch-num">{{ stats?.complianceRate ?? 0 }}%</strong>
        <span class="ob-kpi-sub">已到期 {{ stats?.total ?? 0 }} 项 · 有证据 {{ stats?.onTime ?? 0 }} 项</span>
      </div>
      <div class="ch-panel ob-kpi">
        <span class="ob-kpi-label">逾期未履行</span>
        <strong class="ob-kpi-value ch-num ob-danger">{{ stats?.overdue ?? 0 }}</strong>
        <span class="ob-kpi-sub">已自动升级至责任人</span>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">义务台账</h3>
        <span class="ch-panel-extra">按到期日排列 · 点击可下钻到合同</span>
      </div>
      <NDataTable
        :columns="columns"
        :data="data?.obligations ?? []"
        :row-key="(row: Obligation) => row.id"
        :pagination="false"
        :bordered="false"
        size="small"
      />
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">周期展开与状态汇总</h3>
        <span class="ch-panel-extra">父义务 → 带日期子实例，验证月末归一化</span>
      </div>
      <div class="ob-rollup">
        <div
          v-for="o in (data?.obligations ?? []).filter(x => x.trigger === 'RECURRING')"
          :key="o.id"
          class="ob-rollup-item"
        >
          <div class="ob-rollup-head">
            <span class="ob-rollup-title">{{ o.title }}</span>
            <NTag size="small" :type="STATUS_META[rollup(o.id)].type" :bordered="false">
              {{ STATUS_META[rollup(o.id)].label }}
            </NTag>
          </div>
          <div class="ob-rollup-dates">
            <span
              v-for="occ in (data?.occurrences ?? []).filter(x => x.parentId === o.id)"
              :key="occ.id"
              class="ob-date-chip ch-num"
            >
              {{ occ.dueDate }}
            </span>
            <span class="ob-count">共 {{ childCount(o.id) }} 期</span>
          </div>
        </div>
        <div v-if="overdueList.length === 0 && data" class="ob-empty">当前无逾期义务</div>
      </div>
    </div>
  </ContractPage>
</template>

<style scoped>
.ob-kpis {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
}
.ob-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
}
.ob-kpi-label {
  color: var(--ch-muted);
  font-size: 12px;
}
.ob-kpi-value {
  color: var(--ch-text);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.2;
}
.ob-kpi-sub {
  color: var(--ch-faint);
  font-size: 11px;
}
.ob-danger {
  color: var(--ch-error);
}
.ob-title {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
}
.ob-clause {
  color: var(--ch-faint);
  font-size: 11px;
}
.ob-num {
  color: var(--ch-muted);
  font-size: 12px;
}
.ob-muted {
  color: var(--ch-faint);
  font-size: 12px;
}
.ob-esc {
  color: var(--ch-error);
  font-size: 12px;
  font-weight: 500;
}
.ob-rollup {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 0;
}
.ob-rollup-item {
  padding: 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius);
}
.ob-rollup-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
}
.ob-rollup-title {
  color: var(--ch-text);
  font-size: 13px;
  font-weight: 500;
}
.ob-rollup-dates {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.ob-date-chip {
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--ch-fill);
  color: var(--ch-text-2);
  font-size: 11px;
}
.ob-count {
  color: var(--ch-faint);
  font-size: 11px;
}
.ob-empty {
  padding: 12px;
  color: var(--ch-faint);
  font-size: 12px;
}
</style>
