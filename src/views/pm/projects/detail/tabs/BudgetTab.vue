<script setup lang="ts">
// 20261127-chenweihua：预算 tab——预算行 CRUD + EVM 面板 + 挣值图 + 费用记录 + 超支预警。
// summary 单点驱动 EVM/图表；预算行或费用变动后重查 summary 保持同源；无预算（bac=0）引导建行。
import { computed, ref, watch } from 'vue';
import { pmBudgetApi } from '@/service/api/pm';
import { pmSettle } from '../../components/pm-data';
import BudgetItemsTable from '../components/budget/BudgetItemsTable.vue';
import CostRecords from '../components/budget/CostRecords.vue';
import EvmPanel from '../components/budget/EvmPanel.vue';
import type { EvmSummaryExt } from '../components/budget/budgetShared';

const props = defineProps<{ projectId: string }>();

const loading = ref(false);
const loadFailed = ref(false);
const summary = ref<EvmSummaryExt | null>(null);
const eacMode = ref<'typical' | 'atypical'>('typical');
const itemsRef = ref<InstanceType<typeof BudgetItemsTable> | null>(null);

/** bac=0（或空）视为未设预算：EVM 退化为空态引导，不报错（验收 §2.11） */
const hasBudget = computed(() => Number(summary.value?.bac ?? 0) > 0);
const corrective = computed(() => Boolean(summary.value?.needCorrectiveAction));
const suggestion = computed(
  () =>
    summary.value?.correctiveSuggestion ||
    '预计完工成本已超预算 10% 以上，建议发起变更纠偏：复核范围与资源投入、压缩非必要支出，必要时重设基线。'
);

async function loadSummary() {
  loading.value = true;
  loadFailed.value = false;
  const res = await pmSettle(() => pmBudgetApi.summary(props.projectId, eacMode.value));
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  summary.value = (res.data as EvmSummaryExt | null) ?? null;
}

/** 预算行/费用变动 → 重查 summary（EVM、图表、预警同源刷新） */
function onChanged() {
  loadSummary();
}

function onModeChange(v: string) {
  eacMode.value = v === 'atypical' ? 'atypical' : 'typical';
  loadSummary();
}

function guideCreate() {
  itemsRef.value?.openCreate();
}

watch(
  () => props.projectId,
  () => {
    loadSummary();
  },
  { immediate: true }
);
</script>

<template>
  <div class="budget-tab">
    <NAlert v-if="corrective" type="warning" :bordered="false" class="corrective-alert" title="超支预警">
      {{ suggestion }}
    </NAlert>

    <NSpin :show="loading">
      <div class="evm-wrap">
        <NResult v-if="loadFailed" status="error" title="预算汇总加载失败" description="网络异常或无管理预算权限">
          <template #footer>
            <NButton @click="loadSummary">重试</NButton>
          </template>
        </NResult>
        <div v-else-if="summary && !hasBudget" class="pv-panel no-budget">
          <NEmpty description="未设预算（BAC = 0）">
            <template #extra>
              <NButton size="small" type="primary" @click="guideCreate">建预算行</NButton>
            </template>
          </NEmpty>
          <p class="no-budget-hint">建立预算行后即可计算 BAC/PV/EV/AC 与 SPI/CPI；无预算项目当前退化为工时口径。</p>
        </div>
        <EvmPanel
          v-else-if="summary"
          :summary="summary"
          :eac-mode="eacMode"
          :project-id="projectId"
          @update:eac-mode="onModeChange"
        />
      </div>
    </NSpin>

    <BudgetItemsTable ref="itemsRef" :project-id="projectId" @changed="onChanged" />
    <CostRecords :project-id="projectId" @changed="onChanged" />
  </div>
</template>

<style scoped>
.budget-tab {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 4px;
}
.corrective-alert {
  border-radius: var(--app-radius, 6px);
}
.evm-wrap {
  min-height: 120px;
}
/* 20261127-chenweihua：兜底面板外观——.pv-panel 实际作用域在 .pm-page/.pv-app 下，详情外壳未必带该祖先 */
.no-budget {
  background: rgb(var(--container-bg-color));
  border: 1px solid rgb(var(--base-text-color) / 0.08);
  border-radius: 6px;
  padding: 24px 16px;
  min-width: 0;
}
.no-budget-hint {
  margin: 12px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-3);
}
</style>
