<script setup lang="ts">
// 20261225-chenweihua：FE-W16-03 依赖与利用。
// 外部 / 他方工作底稿或报告可依赖性评估：来源方、事项、可信度评分、评估结论；来源类型 / 结论 / 关键词筛选；
// 评估弹窗（五维打分展示 + 结论认定）；详情抽屉含采用记录；新增利用记录。
import { defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import { assuranceCoreApi } from '../api/assurance-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { RelianceConclusion, RelianceItem, RelianceScores } from '../demo/ext/assurance-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditAssuranceReliance' });

const SOURCE_MAP: Record<string, string> = {
  EXTERNAL_AUDIT: '外部审计',
  RELATED_DEPT: '相关部门',
  REGULATOR: '监管 / 巡视',
  THIRD_PARTY: '第三方机构'
};

const CONCLUSION_MAP: Record<RelianceConclusion, string> = {
  RELIABLE: '可依赖',
  PARTIAL: '部分依赖',
  UNRELIABLE: '不可依赖'
};
const CONCLUSION_TAG: Record<RelianceConclusion, 'success' | 'warning' | 'error'> = {
  RELIABLE: 'success',
  PARTIAL: 'warning',
  UNRELIABLE: 'error'
};

const SCORE_LABELS: Array<{ key: keyof RelianceScores; label: string }> = [
  { key: 'independence', label: '独立性' },
  { key: 'competence', label: '专业胜任' },
  { key: 'objectivity', label: '客观性' },
  { key: 'relevance', label: '相关性' },
  { key: 'timeliness', label: '时效性' }
];

const loading = ref(false);
const err = ref('');
const rows = ref<RelianceItem[]>([]);

const query = reactive({ sourceType: null as string | null, conclusion: null as string | null, keyword: '' });

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    rows.value = await assuranceCoreApi.reliance.list({
      sourceType: query.sourceType,
      conclusion: query.conclusion,
      keyword: query.keyword.trim()
    });
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 详情 ----------------

const detail = reactive({ show: false, item: null as RelianceItem | null });

async function openDetail(item: RelianceItem): Promise<void> {
  try {
    detail.item = await assuranceCoreApi.reliance.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 评估弹窗 ----------------

const evalModal = reactive({
  show: false,
  saving: false,
  id: '',
  conclusion: 'PARTIAL' as RelianceConclusion,
  conclusionText: ''
});

function openEvaluate(item: RelianceItem): void {
  evalModal.id = item.id;
  evalModal.conclusion = item.conclusion;
  evalModal.conclusionText = item.conclusionText;
  evalModal.show = true;
}

async function submitEvaluate(): Promise<void> {
  if (!evalModal.conclusionText.trim()) {
    toastError('请填写评估结论说明');
    return;
  }
  evalModal.saving = true;
  try {
    await assuranceCoreApi.reliance.evaluate(evalModal.id, evalModal.conclusion, evalModal.conclusionText.trim());
    toastOk('评估结论已保存并留痕');
    evalModal.show = false;
    await load();
    if (detail.item && detail.item.id === evalModal.id) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    evalModal.saving = false;
  }
}

// ---------------- 采用记录弹窗 ----------------

const adoptModal = reactive({
  show: false,
  saving: false,
  id: '',
  scenario: '',
  adoptedBy: '',
  remark: ''
});

function openAdopt(item: RelianceItem): void {
  adoptModal.id = item.id;
  adoptModal.scenario = '';
  adoptModal.adoptedBy = '';
  adoptModal.remark = '';
  adoptModal.show = true;
}

async function submitAdopt(): Promise<void> {
  if (!adoptModal.scenario.trim()) {
    toastError('请填写利用场景');
    return;
  }
  if (!adoptModal.adoptedBy.trim()) {
    toastError('请填写采用方');
    return;
  }
  adoptModal.saving = true;
  try {
    await assuranceCoreApi.reliance.adopt(adoptModal.id, {
      scenario: adoptModal.scenario.trim(),
      adoptedBy: adoptModal.adoptedBy.trim(),
      remark: adoptModal.remark.trim()
    });
    toastOk('利用记录已登记并留痕');
    adoptModal.show = false;
    await load();
    if (detail.item && detail.item.id === adoptModal.id) await openDetail(detail.item);
  } catch (e) {
    toastError(e);
  } finally {
    adoptModal.saving = false;
  }
}

const scoreAvg = (s: RelianceScores): number =>
  Math.round((s.independence + s.competence + s.objectivity + s.relevance + s.timeliness) / 5);

const relianceColumns = [
  { title: '编号', key: 'code', width: 110, render: (r: RelianceItem) => h('span', { class: 'mono' }, r.code) },
  {
    title: '来源方与事项',
    key: 'matter',
    minWidth: 220,
    render: (r: RelianceItem) =>
      h('div', {}, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.matter),
        h('div', { class: 'sub-text' }, r.sourceParty)
      ])
  },
  {
    title: '来源类型',
    key: 'sourceType',
    width: 120,
    render: (r: RelianceItem) => SOURCE_MAP[r.sourceType] || r.sourceType
  },
  {
    title: '可信度评分',
    key: 'credibilityScore',
    width: 150,
    render: (r: RelianceItem) =>
      h('div', { class: 'score-cell' }, [
        h('div', { class: 'score-track' }, [
          h('div', { class: 'score-fill', style: { width: `${r.credibilityScore}%` } })
        ]),
        h('span', { class: 'score-num' }, String(r.credibilityScore))
      ])
  },
  {
    title: '结论',
    key: 'conclusion',
    width: 110,
    render: (r: RelianceItem) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: CONCLUSION_TAG[r.conclusion] },
        () => CONCLUSION_MAP[r.conclusion]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 170,
    render: (r: RelianceItem) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情'),
        h(NButton, { text: true, type: 'info', size: 'tiny', onClick: () => openEvaluate(r) }, () => '评估'),
        h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openAdopt(r) }, () => '登记利用')
      ])
  }
];
</script>

<template>
  <AuditPage title="依赖与利用" desc="外部审计、他方部门与监管机构工作成果的可依赖性评估：五维打分与结论认定">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.sourceType"
          size="small"
          placeholder="来源类型"
          clearable
          :options="Object.keys(SOURCE_MAP).map(k => ({ label: SOURCE_MAP[k], value: k }))"
          style="width: 150px"
          @update:value="load"
        />
        <NSelect
          v-model:value="query.conclusion"
          size="small"
          placeholder="评估结论"
          clearable
          :options="
            (Object.keys(CONCLUSION_MAP) as RelianceConclusion[]).map(k => ({ label: CONCLUSION_MAP[k], value: k }))
          "
          style="width: 130px"
          @update:value="load"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 来源方 / 事项"
          clearable
          style="width: 220px"
          @keyup.enter="load"
        />
        <NButton size="small" type="primary" @click="load">查询</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="relianceColumns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="r => r.id"
        >
          <template #empty>
            <NEmpty description="暂无依赖评估记录" size="small" />
          </template>
        </NDataTable>
      </NSpin>
    </div>

    <NDrawer v-model:show="detail.show" :width="600" placement="right">
      <NDrawerContent v-if="detail.item" :title="`${detail.item.code} · ${detail.item.matter}`" closable>
        <div class="d-meta">
          <NTag size="small" :bordered="false" :type="CONCLUSION_TAG[detail.item.conclusion]">
            {{ CONCLUSION_MAP[detail.item.conclusion] }}
          </NTag>
          <span>评估人：{{ detail.item.evaluator }}</span>
          <span>{{ detail.item.evaluatedAt }}</span>
        </div>

        <div class="d-block">
          <label>来源方</label>
          <p>{{ detail.item.sourceParty }}（{{ SOURCE_MAP[detail.item.sourceType] || detail.item.sourceType }}）</p>
        </div>

        <div class="score-list">
          <div v-for="s in SCORE_LABELS" :key="s.key" class="score-row">
            <span class="score-label">{{ s.label }}</span>
            <div class="score-track wide">
              <div class="score-fill" :style="{ width: `${detail.item!.scores[s.key]}%` }" />
            </div>
            <span class="score-num">{{ detail.item.scores[s.key] }}</span>
          </div>
          <div class="score-row avg">
            <span class="score-label">综合可信度</span>
            <div class="score-track wide">
              <div class="score-fill avg" :style="{ width: `${scoreAvg(detail.item.scores)}%` }" />
            </div>
            <span class="score-num">{{ scoreAvg(detail.item.scores) }}</span>
          </div>
        </div>

        <div class="d-block">
          <label>评估结论</label>
          <p>{{ detail.item.conclusionText }}</p>
        </div>

        <div class="d-block">
          <label>采用记录（{{ detail.item.adopted.length }}）</label>
          <div v-if="detail.item.adopted.length" class="adopt-list">
            <div v-for="a in detail.item.adopted" :key="a.id" class="adopt-row">
              <div class="adopt-head">
                <span class="mono">{{ a.adoptedAt }}</span>
                <span>{{ a.scenario }}</span>
              </div>
              <div class="sub-text">
                采用方：{{ a.adoptedBy }}
                <span v-if="a.remark">· {{ a.remark }}</span>
              </div>
            </div>
          </div>
          <div v-else><NEmpty description="暂无采用记录" size="small" /></div>
        </div>
      </NDrawerContent>
    </NDrawer>

    <NModal v-model:show="evalModal.show" preset="card" title="可依赖性评估" style="width: 600px">
      <div class="form-grid">
        <div class="f-row">
          <label>评估结论</label>
          <NSelect
            v-model:value="evalModal.conclusion"
            size="small"
            :options="
              (Object.keys(CONCLUSION_MAP) as RelianceConclusion[]).map(k => ({ label: CONCLUSION_MAP[k], value: k }))
            "
          />
        </div>
        <div class="f-row span2">
          <label>
            结论说明<i>*</i>
          </label>
          <NInput v-model:value="evalModal.conclusionText" type="textarea" size="small" :rows="4" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="evalModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="evalModal.saving" @click="submitEvaluate">保存结论</NButton>
        </div>
      </template>
    </NModal>

    <NModal v-model:show="adoptModal.show" preset="card" title="登记利用记录" style="width: 560px">
      <div class="form-grid">
        <div class="f-row span2">
          <label>
            利用场景
            <i>*</i>
          </label>
          <NInput v-model:value="adoptModal.scenario" size="small" placeholder="如：资金管理控制测试样本选取" />
        </div>
        <div class="f-row">
          <label>
            采用方<i>*</i>
          </label>
          <NInput v-model:value="adoptModal.adoptedBy" size="small" placeholder="如：审计二组" />
        </div>
        <div class="f-row span2">
          <label>备注</label>
          <NInput v-model:value="adoptModal.remark" type="textarea" size="small" :rows="2" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="adoptModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="adoptModal.saving" @click="submitAdopt">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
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
  color: var(--pv-text-2);
  vertical-align: middle;
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.sub-text) {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.dt :deep(.score-cell) {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dt :deep(.score-track) {
  flex: 1;
  height: 8px;
  background: rgb(var(--base-text-color) / 0.1);
  border-radius: var(--pv-radius-sm);
  min-width: 60px;
}
.dt :deep(.score-fill) {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.dt :deep(.score-num) {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  min-width: 24px;
  text-align: right;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.sub-text {
  margin-top: 2px;
  font-size: 11px;
  color: var(--pv-muted);
}
.link {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover {
  color: var(--pv-primary);
  text-decoration: underline;
}
.ops {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  white-space: nowrap;
}
.score-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}
.score-track {
  flex: 1;
  height: 8px;
  background: rgb(var(--base-text-color) / 0.1);
  border-radius: var(--pv-radius-sm);
  min-width: 60px;
}
.score-track.wide {
  flex: 1;
}
.score-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.score-fill.avg {
  background: var(--pv-success);
}
.score-num {
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
  min-width: 24px;
  text-align: right;
}
.empty {
  padding: 20px;
  text-align: center;
  color: var(--pv-muted);
  font-size: 12px;
}
.empty-inline {
  color: var(--pv-muted);
  font-size: 12px;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-block {
  margin-top: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 4px;
  color: var(--pv-muted);
}
.d-block p {
  margin: 0;
  color: var(--pv-text);
  line-height: 1.55;
  white-space: pre-wrap;
}
.score-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 16px 0;
}
.score-row {
  display: grid;
  grid-template-columns: 80px minmax(0, 1fr) 32px;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.score-label {
  color: var(--pv-text-2);
}
.score-row.avg .score-label {
  font-weight: 600;
  color: var(--pv-text);
}
.adopt-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.adopt-row {
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.adopt-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pv-text);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row.span2 {
  grid-column: 1 / -1;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
