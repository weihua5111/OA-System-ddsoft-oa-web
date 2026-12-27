<script setup lang="ts">
// 20261225-chenweihua：FE-W08-06 审计绩效考核。
// 考核方案卡；考核列表（自评 / 上级评 / 校准 / 结果四阶段，部门 / 年度 / 等级 + 关键词筛选 + 分页）；打分弹窗；结果分布条形图（纯 CSS）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NInputNumber, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import { resCoreApi } from '../api/res-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type { PerfGrade, PerfReview, PerfScheme } from '../demo/ext/res-core';
import { PERF_STAGE_MAP } from '../demo/ext/res-core';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditResourcePerformance' });

const loading = ref(false);
const err = ref('');
const schemes = ref<PerfScheme[]>([]);
const rows = ref<PerfReview[]>([]);
const total = ref(0);
const depts = ref<string[]>([]);
const dist = ref<Array<{ grade: PerfGrade; label: string; count: number }>>([]);

const query = reactive({
  keyword: '',
  dept: null as string | null,
  year: null as number | null,
  grade: null as string | null,
  pageNum: 1,
  pageSize: 8
});

const yearOptions = computed(() => {
  const y = new Date().getFullYear();
  return [y, y - 1, y - 2].map(v => ({ label: `${v} 年度`, value: v }));
});
const gradeOptions = (['A', 'B', 'C', 'D'] as PerfGrade[]).map(g => ({ label: `${g} 档`, value: g }));

const stageTagType: Record<string, 'default' | 'info' | 'warning' | 'success'> = {
  SELF: 'default',
  LEADER: 'info',
  CALIBRATE: 'warning',
  RESULT: 'success'
};

const gradeTagType: Record<string, 'success' | 'primary' | 'warning' | 'error'> = {
  A: 'success',
  B: 'primary',
  C: 'warning',
  D: 'error'
};

const gradeColor: Record<PerfGrade, string> = {
  A: 'var(--pv-success)',
  B: 'var(--pv-primary)',
  C: 'var(--pv-warning)',
  D: 'var(--pv-error)'
};

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const maxDist = computed(() => Math.max(1, ...dist.value.map(d => d.count)));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [sc, page, dp, distData] = await Promise.all([
      resCoreApi.perf.schemes(),
      resCoreApi.perf.reviewPage(query),
      resCoreApi.perf.depts(),
      resCoreApi.perf.gradeDist()
    ]);
    schemes.value = sc;
    rows.value = page.rows;
    total.value = page.total;
    depts.value = dp;
    dist.value = distData;
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

function search(): void {
  query.pageNum = 1;
  load();
}

// ---------------- 打分弹窗 ----------------

const scoreModal = reactive({
  show: false,
  item: null as PerfReview | null,
  score: 80,
  summary: '',
  saving: false
});

function openScore(item: PerfReview): void {
  scoreModal.item = item;
  scoreModal.score = item.stage === 'SELF' ? item.selfScore : item.leaderScore || 80;
  scoreModal.summary = item.summary;
  scoreModal.show = true;
}

async function submitScore(): Promise<void> {
  if (!scoreModal.item) return;
  const score = Number(scoreModal.score);
  if (scoreModal.score === null || scoreModal.score === undefined || Number.isNaN(score)) {
    toastError('请填写 0-100 的评分');
    return;
  }
  if (score < 0 || score > 100) {
    toastError('评分必须在 0-100 之间');
    return;
  }
  if (!scoreModal.summary.trim()) {
    toastError('请填写考核说明，作为评分依据留痕');
    return;
  }
  scoreModal.saving = true;
  try {
    await resCoreApi.perf.score(scoreModal.item.id, {
      stage: scoreModal.item.stage,
      score: Number(scoreModal.score),
      summary: scoreModal.summary
    });
    toastOk('评分已提交');
    scoreModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    scoreModal.saving = false;
  }
}

// ---------------- 定稿弹窗 ----------------

const finalizeModal = reactive({
  show: false,
  item: null as PerfReview | null,
  grade: 'B' as PerfGrade,
  saving: false
});

function openFinalize(item: PerfReview): void {
  finalizeModal.item = item;
  finalizeModal.grade = item.grade || 'B';
  finalizeModal.show = true;
}

async function submitFinalize(): Promise<void> {
  if (!finalizeModal.item) return;
  finalizeModal.saving = true;
  try {
    await resCoreApi.perf.finalize(finalizeModal.item.id, finalizeModal.grade);
    toastOk('考核结果已定稿');
    finalizeModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    finalizeModal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'code', width: 110, render: (r: PerfReview) => h('span', { class: 'mono' }, r.code) },
  {
    title: '姓名',
    key: 'staffName',
    width: 90,
    render: (r: PerfReview) => h('span', { class: 'staff-name' }, r.staffName)
  },
  { title: '部门', key: 'dept', width: 120, render: (r: PerfReview) => h('span', { class: 'sub-text' }, r.dept) },
  {
    title: '阶段',
    key: 'stage',
    width: 90,
    render: (r: PerfReview) =>
      h(NTag, { size: 'small', bordered: false, type: stageTagType[r.stage] }, () => PERF_STAGE_MAP[r.stage])
  },
  {
    title: '自评',
    key: 'selfScore',
    width: 80,
    render: (r: PerfReview) => h('span', { class: 'row-total' }, r.selfScore || '-')
  },
  {
    title: '上级评',
    key: 'leaderScore',
    width: 80,
    render: (r: PerfReview) => h('span', { class: 'row-total' }, r.leaderScore || '-')
  },
  {
    title: '结果分',
    key: 'resultScore',
    width: 80,
    render: (r: PerfReview) => h('span', { class: 'row-total' }, r.resultScore || '-')
  },
  {
    title: '等级',
    key: 'grade',
    width: 80,
    render: (r: PerfReview) =>
      r.grade
        ? h(NTag, { size: 'small', bordered: false, type: gradeTagType[r.grade] }, () => `${r.grade} 档`)
        : h('span', { class: 'sub-text' }, '待定')
  },
  {
    title: '操作',
    key: 'ops',
    width: 150,
    render: (r: PerfReview) => {
      if (r.stage === 'RESULT') return h('div', { class: 'ops' });
      return h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openScore(r) }, () => '打分'),
        h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openFinalize(r) }, () => '定稿')
      ]);
    }
  }
];
</script>

<template>
  <AuditPage title="审计绩效考核" desc="年度考核方案、自评 / 上级评 / 校准 / 结果四阶段打分与等级分布">
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.dept"
          size="small"
          placeholder="部门"
          clearable
          :options="depts.map(d => ({ label: d, value: d }))"
          style="width: 140px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.year"
          size="small"
          placeholder="年度"
          clearable
          :options="yearOptions"
          style="width: 120px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.grade"
          size="small"
          placeholder="等级"
          clearable
          :options="gradeOptions"
          style="width: 110px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="姓名 / 编号 / 摘要"
          clearable
          style="width: 200px"
          @keyup.enter="search"
        />
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <div class="scheme-grid">
      <div v-for="s in schemes" :key="s.id" class="scheme-card">
        <div class="scheme-head">
          <span class="scheme-title">{{ s.title }}</span>
          <NTag size="tiny" :bordered="false" type="info">{{ s.cycle }}</NTag>
        </div>
        <div class="scheme-desc">{{ s.desc }}</div>
        <div class="dim-list">
          <div v-for="(d, i) in s.dimension" :key="d" class="dim-item">
            <span>{{ d }}</span>
            <span class="dim-weight">权重 {{ s.weight[i] }}%</span>
          </div>
        </div>
      </div>
      <NEmpty v-if="!schemes.length" description="暂无考核方案" size="small" />
    </div>

    <div class="cols">
      <PanelCard title="考核列表" :extra="`共 ${total} 条`">
        <template #default>
          <NDataTable
            class="dt"
            :columns="columns"
            :data="rows"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: PerfReview) => r.id"
          >
            <template #empty>
              <NEmpty description="暂无考核记录" size="small" />
            </template>
          </NDataTable>
          <div class="pager">
            <span class="pager-text">第 {{ query.pageNum }} / {{ pageCount }} 页</span>
            <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
            <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
              下一页
            </NButton>
          </div>
        </template>
      </PanelCard>

      <PanelCard title="结果等级分布">
        <template #default>
          <div v-for="d in dist" :key="d.grade" class="dist-row">
            <span class="dist-label">{{ d.label }}</span>
            <div class="dist-track">
              <div
                class="dist-fill"
                :style="{ width: `${(d.count / maxDist) * 100}%`, background: gradeColor[d.grade] }"
              ></div>
            </div>
            <span class="dist-count">{{ d.count }} 人</span>
          </div>
          <NEmpty v-if="!dist.length" description="暂无等级分布" size="small" />
          <div class="dist-note">等级在考核校准完成、结果定稿后生成；未出结果的记录不计入分布。</div>
        </template>
      </PanelCard>
    </div>

    <!-- 打分弹窗 -->
    <NDrawer v-model:show="scoreModal.show" :width="480" placement="right">
      <NDrawerContent :title="`${scoreModal.item ? PERF_STAGE_MAP[scoreModal.item.stage] : ''}评分`" closable>
        <div class="d-block">
          <label>被考核人</label>
          <p>{{ scoreModal.item?.staffName }} · {{ scoreModal.item?.dept }}</p>
        </div>
        <div class="d-block">
          <label>评分（0-100）</label>
          <NInputNumber
            v-model:value="scoreModal.score"
            size="small"
            :min="0"
            :max="100"
            :step="1"
            style="width: 180px"
          />
        </div>
        <div class="d-block">
          <label>考核说明</label>
          <NInput v-model:value="scoreModal.summary" type="textarea" size="small" :rows="4" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="scoreModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="scoreModal.saving" @click="submitScore">提交评分</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 定稿弹窗 -->
    <NDrawer v-model:show="finalizeModal.show" :width="480" placement="right">
      <NDrawerContent title="考核结果定稿" closable>
        <div class="d-block">
          <label>被考核人</label>
          <p>{{ finalizeModal.item?.staffName }} · {{ finalizeModal.item?.dept }}</p>
        </div>
        <div class="d-block">
          <label>最终等级</label>
          <NSelect v-model:value="finalizeModal.grade" size="small" :options="gradeOptions" style="width: 180px" />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="finalizeModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="finalizeModal.saving" @click="submitFinalize">
              确认定稿
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.scheme-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 16px;
}
.scheme-card {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.scheme-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.scheme-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.scheme-desc {
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
  margin-bottom: 12px;
}
.dim-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dim-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text);
}
.dim-weight {
  font-size: 11px;
  color: var(--pv-muted);
}
.cols {
  display: grid;
  grid-template-columns: minmax(0, 8fr) minmax(0, 4fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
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
.staff-name,
.dt :deep(.staff-name) {
  font-size: 12px;
  color: var(--pv-text);
  font-weight: 600;
}
.sub-text,
.dt :deep(.sub-text) {
  font-size: 11px;
  color: var(--pv-muted);
}
.row-total,
.dt :deep(.row-total) {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--pv-text);
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  white-space: nowrap;
}
.pager {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.pager-text {
  margin-right: auto;
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.dist-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}
.dist-label {
  width: 56px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.dist-track {
  flex: 1;
  min-width: 0;
  height: 10px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.dist-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
}
.dist-count {
  width: 64px;
  text-align: right;
  font-size: 12px;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.dist-note {
  margin-top: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.5;
}
.d-block {
  margin-bottom: 12px;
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
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
@media (max-width: 1280px) {
  .cols {
    grid-template-columns: 1fr;
  }
}
</style>
