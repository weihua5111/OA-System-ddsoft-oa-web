<script setup lang="ts">
// 20261225-chenweihua：FE-W27-02 实施细则领域详情。
// 顶部领域概览 + 6 个 Tab（目标 / 风险 / 流程 / 控制点 / 授权矩阵 / 检查表）；5 个一键生成按钮在内存生成草稿并展示结果清单；
// 找不到 id 显示空态并返回领域库。数据出口：rulebookApi。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { rulebookApi } from '../api/rulebook-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { AuthMatrixRow, ChecklistItem, GeneratedDraft, RulebookDomain } from '../demo/ext/rulebook-ext';

defineOptions({ name: 'AuditRulebookDetail' });

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const err = ref('');
const domain = ref<RulebookDomain | null>(null);
const auths = ref<AuthMatrixRow[]>([]);
const checklists = ref<ChecklistItem[]>([]);
const drafts = ref<GeneratedDraft[]>([]);
const activeTab = ref('goals');

const LEVEL_MAP: Record<string, { label: string; type: 'error' | 'warning' | 'success' }> = {
  HIGH: { label: '高风险', type: 'error' },
  MEDIUM: { label: '中风险', type: 'warning' },
  LOW: { label: '低风险', type: 'success' }
};

const DRAFT_TYPES: { type: string; label: string }[] = [
  { type: 'RISK', label: '生成风险草稿' },
  { type: 'CONTROL', label: '生成控制草稿' },
  { type: 'SOD', label: '生成 SoD 规则' },
  { type: 'CSA', label: '生成 CSA 问卷' },
  { type: 'TEST', label: '生成测试程序' }
];

const draftTypeLabel = (type: string): string =>
  DRAFT_TYPES.find(d => d.type === type)?.label.replace('生成 ', '') || type;

const routeId = computed(() => String(route.params.id || ''));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const d = await rulebookApi.domain.detail(routeId.value);
    domain.value = d;
    const [a, c, dr] = await Promise.all([
      rulebookApi.auth.list({ domainId: d.id }),
      rulebookApi.checklist.page({ domainId: d.id, pageSize: 50 }),
      rulebookApi.draft.list(d.id)
    ]);
    auths.value = a;
    checklists.value = c.rows || [];
    drafts.value = dr;
  } catch (e) {
    err.value = errText(e);
    domain.value = null;
  } finally {
    loading.value = false;
  }
}

async function generate(type: string): Promise<void> {
  if (!domain.value) return;
  try {
    const draft = await rulebookApi.draft.generate(domain.value.id, type);
    toastOk(`${draftTypeLabel(type)} ${draft.code} 已生成`);
    drafts.value = await rulebookApi.draft.list(domain.value.id);
  } catch (e) {
    toastError(e);
  }
}

function back(): void {
  router.push('/audit/rulebook/list');
}

onMounted(load);

type GoalRow = RulebookDomain['goals'][number];
type RiskRow = RulebookDomain['risks'][number];
type ProcessRow = RulebookDomain['processes'][number];
type ControlRow = RulebookDomain['controls'][number];

const goalColumns = [
  { title: '编号', key: 'code', width: 120, render: (g: GoalRow) => h('span', { class: 'mono' }, g.code) },
  {
    title: '目标标题',
    key: 'title',
    minWidth: 160,
    render: (g: GoalRow) => h('span', { class: 'cell-name' }, g.title)
  },
  { title: '目标说明', key: 'description', minWidth: 220 }
];

const riskColumns = [
  { title: '编号', key: 'code', width: 120, render: (r: RiskRow) => h('span', { class: 'mono' }, r.code) },
  { title: '风险名称', key: 'name', minWidth: 160, render: (r: RiskRow) => h('span', { class: 'cell-name' }, r.name) },
  {
    title: '等级',
    key: 'level',
    width: 100,
    render: (r: RiskRow) =>
      h(NTag, { size: 'small', bordered: false, type: LEVEL_MAP[r.level].type }, () => LEVEL_MAP[r.level].label)
  },
  { title: '风险描述', key: 'description', minWidth: 220 }
];

const processColumns = [
  { title: '编号', key: 'code', width: 120, render: (p: ProcessRow) => h('span', { class: 'mono' }, p.code) },
  {
    title: '流程名称',
    key: 'name',
    minWidth: 160,
    render: (p: ProcessRow) => h('span', { class: 'cell-name' }, p.name)
  },
  { title: '责任岗位', key: 'owner', width: 160 },
  { title: '流程说明', key: 'description', minWidth: 220 }
];

const controlColumns = [
  { title: '编号', key: 'code', width: 120, render: (c: ControlRow) => h('span', { class: 'mono' }, c.code) },
  {
    title: '控制点名称',
    key: 'name',
    minWidth: 160,
    render: (c: ControlRow) => h('span', { class: 'cell-name' }, c.name)
  },
  {
    title: '关联风险',
    key: 'riskRef',
    width: 140,
    render: (c: ControlRow) => h('span', { class: 'cell-sub' }, c.riskRef)
  },
  {
    title: '控制频率',
    key: 'frequency',
    width: 120,
    render: (c: ControlRow) => h('span', { class: 'cell-sub' }, c.frequency)
  },
  { title: '控制描述', key: 'description', minWidth: 220 }
];

const authColumns = [
  { title: '编号', key: 'code', width: 110, render: (a: AuthMatrixRow) => h('span', { class: 'mono' }, a.code) },
  {
    title: '事项',
    key: 'name',
    minWidth: 150,
    render: (a: AuthMatrixRow) => h('span', { class: 'cell-name' }, a.name)
  },
  {
    title: '金额区间（元）',
    key: 'amount',
    width: 150,
    render: (a: AuthMatrixRow) => h('span', { class: 'num' }, `${a.amountMin} - ${a.amountMax}`)
  },
  { title: '审批层级链', key: 'chain', minWidth: 200, render: (a: AuthMatrixRow) => a.approverChain.join(' → ') },
  { title: '最终审批人', key: 'finalApprover', width: 120 }
];

const checklistColumns = [
  { title: '题目编号', key: 'code', width: 110, render: (c: ChecklistItem) => h('span', { class: 'mono' }, c.code) },
  {
    title: '检查项描述',
    key: 'description',
    minWidth: 200,
    render: (c: ChecklistItem) => h('span', { class: 'cell-name' }, c.description)
  },
  {
    title: '检查方法',
    key: 'method',
    width: 110,
    render: (c: ChecklistItem) => h('span', { class: 'cell-sub' }, c.method)
  },
  {
    title: '关联控制',
    key: 'controlRef',
    width: 120,
    render: (c: ChecklistItem) => h('span', { class: 'cell-sub' }, c.controlRef)
  }
];
</script>

<template>
  <AuditPage
    :title="domain ? domain.name : '实施细则领域详情'"
    desc="领域业务目标、风险、流程、控制点、授权矩阵与检查表题；一键生成风险 / 控制 / SoD / CSA / 测试程序草稿"
  >
    <template #actions>
      <NButton size="small" @click="back">返回领域库</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err" class="err">加载失败：{{ err }}</div>

      <div v-if="!domain && !loading" class="missing">
        <NEmpty description="未找到对应领域" size="small">
          <NButton size="small" type="primary" @click="back">返回实施细则领域库</NButton>
        </NEmpty>
      </div>

      <template v-if="domain">
        <PanelCard title="">
          <div class="overview">
            <div class="ov-item">
              <label>领域编号</label>
              <span class="mono">{{ domain.code }}</span>
            </div>
            <div class="ov-item">
              <label>领域名称</label>
              <span>{{ domain.name }}</span>
            </div>
            <div class="ov-item">
              <label>归口部门</label>
              <span>{{ domain.ownerDept }}</span>
            </div>
            <div class="ov-item">
              <label>责任人</label>
              <span>{{ domain.ownerName }}</span>
            </div>
            <div class="ov-item">
              <label>版本</label>
              <span>{{ domain.version }}</span>
            </div>
            <div class="ov-item">
              <label>更新日期</label>
              <span>{{ domain.updatedAt }}</span>
            </div>
          </div>
        </PanelCard>

        <PanelCard title="一键生成">
          <div class="gen-row">
            <NButton v-for="d in DRAFT_TYPES" :key="d.type" size="small" type="primary" @click="generate(d.type)">
              {{ d.label }}
            </NButton>
          </div>
          <div v-if="drafts.length" class="draft-result">
            <div class="draft-head">生成结果（{{ drafts.length }} 条草稿，待复核）</div>
            <div class="draft-list">
              <div v-for="dr in drafts" :key="dr.id" class="draft-item">
                <span class="mono">{{ dr.code }}</span>
                <span class="draft-title">{{ dr.title }}</span>
                <NTag size="small" :bordered="false" type="warning">{{ dr.status }}</NTag>
                <span class="cell-sub">{{ dr.createdAt }}</span>
              </div>
            </div>
          </div>
          <NEmpty
            v-else
            description="尚未生成草稿，点击上方按钮由 AI 生成风险 / 控制 / SoD / CSA / 测试程序草稿。"
            size="small"
          />
        </PanelCard>

        <PanelCard title="">
          <NTabs v-model:value="activeTab" type="line" size="small">
            <NTabPane name="goals" tab="业务与财务目标">
              <NDataTable
                class="dt"
                :columns="goalColumns"
                :data="domain.goals"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(g: GoalRow) => g.id"
              >
                <template #empty>
                  <NEmpty description="暂无业务与财务目标" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="risks" tab="经营与财务风险">
              <NDataTable
                class="dt"
                :columns="riskColumns"
                :data="domain.risks"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: RiskRow) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无经营与财务风险" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="processes" tab="关键业务流程">
              <NDataTable
                class="dt"
                :columns="processColumns"
                :data="domain.processes"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(p: ProcessRow) => p.id"
              >
                <template #empty>
                  <NEmpty description="暂无关键业务流程" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="controls" tab="关键控制点">
              <NDataTable
                class="dt"
                :columns="controlColumns"
                :data="domain.controls"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(c: ControlRow) => c.id"
              >
                <template #empty>
                  <NEmpty description="暂无关键控制点" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="auth" tab="授权矩阵">
              <NDataTable
                class="dt"
                :columns="authColumns"
                :data="auths"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(a: AuthMatrixRow) => a.id"
              >
                <template #empty>
                  <NEmpty description="暂无授权事项" size="small" />
                </template>
              </NDataTable>
            </NTabPane>

            <NTabPane name="checklist" tab="检查表">
              <NDataTable
                class="dt"
                :columns="checklistColumns"
                :data="checklists"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(c: ChecklistItem) => c.id"
              >
                <template #empty>
                  <NEmpty description="暂无检查表题" size="small" />
                </template>
              </NDataTable>
            </NTabPane>
          </NTabs>
        </PanelCard>
      </template>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px 16px;
}
.ov-item label {
  display: block;
  margin-bottom: 4px;
  font-size: 11px;
  color: var(--pv-muted);
}
.ov-item span {
  font-size: 13px;
  color: var(--pv-text);
}
.ov-item .mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 12px;
}
.gen-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.draft-result {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.draft-head {
  margin-bottom: 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.draft-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.draft-item {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.draft-title {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--pv-text);
}
.draft-empty {
  margin-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.cell-sub,
.dt :deep(.cell-sub) {
  font-size: 11px;
  color: var(--pv-muted);
}
.cell-name,
.dt :deep(.cell-name) {
  color: var(--pv-text);
  font-weight: 500;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-th) {
  padding: 10px 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-muted);
  background: var(--pv-fill);
  white-space: nowrap;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.missing {
  padding: 24px 0;
}
</style>
