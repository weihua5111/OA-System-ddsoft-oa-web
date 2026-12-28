<script setup lang="ts">
// 20261225-chenweihua：FE-W02-05 计划编辑器。
// 左侧建议池（点击加入条目）、右侧计划条目表（对象 / 项目类型 / 工时 / 起止日期 / 审计组，可删除）；
// 校验提示：必审对象遗漏（黄）、工时超预算 / 重复对象（红）；预算工时汇总；保存草稿 / 提交审批。
import { computed, defineOptions, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NDatePicker, NEmpty, NInputNumber, NPopconfirm, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c04Advice, downloadCsv } from '../demo/ext/depth-C04';
import type { AuditPlan, EntryCmd, PlanEntry } from '../demo/ext/planning-ext';

defineOptions({ name: 'AuditPlanEditor' });

const route = useRoute();
const router = useRouter();
const planId = String(route.query.planId || '');

const PROJECT_TYPES = ['综合审计', '专项审计', '常规审计', '经责审计', '跟踪审计'];
const TEAMS = ['审计一组', '审计二组', '审计三组'];

interface EditorEntry extends EntryCmd {
  objectName: string;
  required: boolean;
}

const loading = ref(false);
const saving = ref(false);
const err = ref('');
const plan = ref<AuditPlan | null>(null);
const entries = ref<EditorEntry[]>([]);
const pool = ref<Array<{ objectId: string; objectName: string; riskScore: number; grade: string; inPlan: boolean }>>(
  []
);
const requiredIds = ref<string[]>([]);
const saved = ref(false);

const readOnly = computed(() => plan.value?.status === 'PUBLISHED');

const totalHours = computed(() => entries.value.reduce((a, e) => a + (Number(e.planHours) || 0), 0));
const overBudget = computed(() => totalHours.value > (plan.value?.budgetHours || 0));
const duplicateIds = computed(() => {
  const seen = new Map<string, number>();
  entries.value.forEach(e => seen.set(e.objectId, (seen.get(e.objectId) || 0) + 1));
  return new Set([...seen.entries()].filter(([, n]) => n > 1).map(([id]) => id));
});
const missingRequired = computed(() => requiredIds.value.filter(id => !entries.value.some(e => e.objectId === id)));

const poolAvailable = computed(() => pool.value.filter(p => !entries.value.some(e => e.objectId === p.objectId)));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    let pid = planId;
    if (!pid) {
      const planPage = await planningApi.plan.page({ pageNum: 1, pageSize: 50 });
      const editable = planPage.rows.find(p => p.status !== 'PUBLISHED');
      pid = (editable || planPage.rows[0])?.id || '';
    }
    if (!pid) throw new Error('暂无可用计划，请先在计划列表新建');
    const [p, list, poolRes, objPage] = await Promise.all([
      planningApi.plan.get(pid),
      planningApi.plan.entries(pid),
      planningApi.plan.editorPool(pid),
      planningApi.object.page({ pageNum: 1, pageSize: 500 })
    ]);
    plan.value = p;
    entries.value = (list as PlanEntry[]).map(e => ({
      objectId: e.objectId,
      objectName: e.objectName,
      projectType: e.projectType,
      planHours: e.planHours,
      startDate: e.startDate,
      endDate: e.endDate,
      team: e.team,
      required: false
    }));
    pool.value = poolRes;
    requiredIds.value = objPage.rows.filter(o => o.required).map(o => o.id);
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function dateText(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function addFromPool(item: { objectId: string; objectName: string }): void {
  if (entries.value.some(e => e.objectId === item.objectId)) return;
  entries.value.push({
    objectId: item.objectId,
    objectName: item.objectName,
    projectType: '常规审计',
    planHours: 80,
    startDate: dateText(0),
    endDate: dateText(90),
    team: '审计一组',
    required: requiredIds.value.includes(item.objectId)
  });
}

function removeEntry(objectId: string): void {
  entries.value = entries.value.filter(e => e.objectId !== objectId);
}

function toCmd(): EntryCmd[] {
  return entries.value.map(e => ({
    objectId: e.objectId,
    projectType: e.projectType,
    planHours: Number(e.planHours) || 0,
    startDate: e.startDate,
    endDate: e.endDate,
    team: e.team
  }));
}

function validateEntries(forSubmit: boolean): string {
  if (!entries.value.length) return '请至少从建议池加入一个审计对象';
  if (duplicateIds.value.size) return '存在重复对象，请先移除重复条目';
  for (const e of entries.value) {
    const name = `「${e.objectName}」`;
    if (!e.projectType) return `${name}未选择项目类型`;
    if (!e.team) return `${name}未选择审计组`;
    if (!Number(e.planHours) || Number(e.planHours) <= 0) return `${name}计划工时必须大于 0`;
    if (forSubmit) {
      if (!e.startDate || !e.endDate) return `${name}未设置审计起止日期`;
      if (e.endDate < e.startDate) return `${name}结束日期不能早于开始日期`;
    }
  }
  if (forSubmit && overBudget.value) return `计划工时超预算 ${totalHours.value - (plan.value?.budgetHours || 0)} 工时，请核减后再提交`;
  return '';
}

async function saveDraft(): Promise<void> {
  if (!plan.value || saving.value) return;
  saving.value = true;
  try {
    await planningApi.plan.saveEntries(plan.value.id, toCmd());
    saved.value = true;
    toastOk('草稿已保存，条目已写入计划并留痕');
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    saving.value = false;
  }
}

function exportEntries(): void {
  if (!entries.value.length) {
    toastError('暂无计划条目可导出');
    return;
  }
  downloadCsv(
    `计划条目_${plan.value?.title || ''}.csv`,
    ['审计对象', '项目类型', '计划工时', '开始日期', '结束日期', '审计组', '是否必审'],
    entries.value.map(e => [
      e.objectName,
      e.projectType,
      e.planHours,
      e.startDate,
      e.endDate,
      e.team,
      requiredIds.value.includes(e.objectId) ? '是' : '否'
    ])
  );
  toastOk(`已导出 ${entries.value.length} 条计划条目（CSV）`);
}

async function submitReview(): Promise<void> {
  if (!plan.value || saving.value) return;
  const message = validateEntries(true);
  if (message) {
    toastError(message);
    return;
  }
  saving.value = true;
  try {
    await planningApi.plan.saveEntries(plan.value.id, toCmd());
    await planningApi.plan.submitReview(plan.value.id);
    toastOk('计划已提交审批，提交记录已留痕');
    router.push('/audit/plan/list');
  } catch (e) {
    toastError(e);
  } finally {
    saving.value = false;
  }
}

const columns = [
  {
    title: '审计对象',
    key: 'objectName',
    minWidth: 180,
    render: (e: EditorEntry) =>
      h('div', [
        h('div', { class: 'obj-name' }, e.objectName),
        requiredIds.value.includes(e.objectId)
          ? h(NTag, { size: 'tiny', bordered: false, type: 'warning' }, () => '必审')
          : null
      ])
  },
  {
    title: '项目类型',
    key: 'projectType',
    width: 120,
    render: (e: EditorEntry) =>
      h(NSelect, {
        value: e.projectType,
        size: 'tiny',
        disabled: readOnly.value,
        options: PROJECT_TYPES.map(t => ({ label: t, value: t })),
        onUpdateValue: (v: string) => {
          e.projectType = v;
        }
      })
  },
  {
    title: '工时',
    key: 'planHours',
    width: 100,
    render: (e: EditorEntry) =>
      h(NInputNumber, {
        value: Number(e.planHours) || 0,
        size: 'tiny',
        min: 0,
        step: 10,
        showButton: false,
        disabled: readOnly.value,
        class: 'hour-input',
        onUpdateValue: (v: number | null) => {
          e.planHours = v ?? 0;
        }
      })
  },
  {
    title: '开始日期',
    key: 'startDate',
    width: 150,
    render: (e: EditorEntry) =>
      h(NDatePicker, {
        formattedValue: e.startDate,
        size: 'tiny',
        disabled: readOnly.value,
        valueFormat: 'yyyy-MM-dd',
        onUpdateFormattedValue: (v: string) => {
          e.startDate = v;
        }
      } as any)
  },
  {
    title: '结束日期',
    key: 'endDate',
    width: 150,
    render: (e: EditorEntry) =>
      h(NDatePicker, {
        formattedValue: e.endDate,
        size: 'tiny',
        disabled: readOnly.value,
        valueFormat: 'yyyy-MM-dd',
        onUpdateFormattedValue: (v: string) => {
          e.endDate = v;
        }
      } as any)
  },
  {
    title: '审计组',
    key: 'team',
    width: 130,
    render: (e: EditorEntry) =>
      h(NSelect, {
        value: e.team,
        size: 'tiny',
        disabled: readOnly.value,
        options: TEAMS.map(t => ({ label: t, value: t })),
        onUpdateValue: (v: string) => {
          e.team = v;
        }
      })
  },
  {
    title: '操作',
    key: 'ops',
    width: 80,
    render: (e: EditorEntry) =>
      h(
        NPopconfirm,
        { onPositiveClick: () => removeEntry(e.objectId) },
        {
          trigger: () =>
            h(NButton, { text: true, type: 'error', size: 'tiny', disabled: readOnly.value }, () => '移除'),
          default: () => `确认将「${e.objectName}」移出本计划？`
        }
      )
  }
];
</script>

<template>
  <AuditPage
    :title="plan ? `计划编辑器 · ${plan.title}` : '计划编辑器'"
    desc="从建议池选取审计对象，编排项目类型、工时、档期与审计组；校验通过后保存草稿或提交审批"
  >
    <AiAdvice :advice="c04Advice('plan/editor')" page-key="plan/editor" />
    <template #actions>
      <NButton size="small" @click="router.push('/audit/plan/list')">返回列表</NButton>
      <NButton size="small" :disabled="!entries.length" @click="exportEntries">导出条目</NButton>
      <NButton size="small" :disabled="readOnly || saving" :loading="saving" @click="saveDraft">保存草稿</NButton>
      <NButton size="small" type="primary" :disabled="readOnly || saving" :loading="saving" @click="submitReview">提交审批</NButton>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <div v-if="plan" class="editor">
        <div class="summary-bar">
          <span>
            条目数：
            <b>{{ entries.length }}</b>
          </span>
          <span>
            计划工时：
            <b>{{ totalHours }}</b>
            / 预算 {{ plan.budgetHours }}
          </span>
          <span v-if="overBudget" class="bad">工时超预算 {{ totalHours - plan.budgetHours }} 工时</span>
          <span v-else class="ok">工时在预算内</span>
          <NTag v-if="readOnly" size="small" :bordered="false" type="success">已发布 · 只读</NTag>
        </div>

        <div class="alerts">
          <div v-if="missingRequired.length" class="alert warn">
            黄色提示：必审对象尚未纳入计划（{{ missingRequired.length }} 项）：请在建议池或对象库中补充。
          </div>
          <div v-if="duplicateIds.size" class="alert error">
            红色提示：存在重复对象条目（{{ duplicateIds.size }} 项），请删除重复行。
          </div>
          <div v-if="overBudget" class="alert error">
            红色提示：计划工时已超预算 {{ totalHours - plan.budgetHours }} 工时，请核减条目或申请调整预算。
          </div>
        </div>

        <div class="layout">
          <PanelCard title="建议池" :extra="`待加入 ${poolAvailable.length} 项`">
            <div class="pool-list">
              <div v-for="p in poolAvailable" :key="p.objectId" class="pool-row">
                <div class="pool-main">
                  <div class="pool-name">{{ p.objectName }}</div>
                  <div class="pool-sub">风险分 {{ p.riskScore }} · 等级 {{ p.grade }}</div>
                </div>
                <NButton size="tiny" type="primary" :disabled="readOnly" @click="addFromPool(p)">加入</NButton>
              </div>
              <NEmpty v-if="!poolAvailable.length" description="建议池已全部加入或暂无对象" size="small" />
            </div>
          </PanelCard>

          <PanelCard title="计划条目" :extra="`共 ${entries.length} 条`">
            <NDataTable
              class="dt"
              :columns="columns"
              :data="entries"
              :bordered="false"
              size="small"
              :pagination="false"
              :scroll-x="960"
              :row-key="(r: EditorEntry) => r.objectId"
              :row-class-name="(r: EditorEntry) => (duplicateIds.has(r.objectId) ? 'dup' : '')"
            >
              <template #empty>
                <NEmpty description="从左侧建议池加入审计对象开始编排" size="small" />
              </template>
            </NDataTable>
          </PanelCard>
        </div>
      </div>
    </NSpin>
  </AuditPage>
</template>

<style scoped>
.editor {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.summary-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
  padding: 12px 16px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  font-size: 12px;
  color: var(--pv-text-2);
}
.summary-bar b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.bad {
  color: var(--pv-error);
  font-weight: 600;
}
.ok {
  color: rgb(var(--success-color));
}
.alerts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.alert {
  padding: 10px 16px;
  border-radius: var(--pv-radius);
  font-size: 12px;
}
.alert.warn {
  background: rgb(var(--warning-color) / 0.12);
  color: rgb(var(--warning-color));
  border: 1px solid rgb(var(--warning-color) / 0.35);
}
.alert.error {
  background: rgb(var(--error-color) / 0.1);
  color: var(--pv-error);
  border: 1px solid rgb(var(--error-color) / 0.35);
}
.layout {
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.pool-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pool-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  min-width: 0;
}
.pool-main {
  min-width: 0;
}
.pool-name {
  font-size: 12px;
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.pool-sub {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.n-data-table-tr.dup .n-data-table-td) {
  background: rgb(var(--error-color) / 0.06);
}
.dt :deep(.obj-name) {
  color: var(--pv-text);
  margin-bottom: 4px;
}
.dt :deep(.hour-input) {
  width: 72px;
}
.err {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
