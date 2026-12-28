<script setup lang="ts">
// 20261225-chenweihua：FE-W08-06 审计绩效考核。
// 考核方案卡；考核列表（自评 / 上级评 / 校准 / 结果四阶段，部门 / 年度 / 等级 + 关键词筛选 + 分页）；打分弹窗；结果分布条形图（纯 CSS）。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NPopconfirm,
  NSelect,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { resCoreApi } from '../api/res-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import type { PerfGrade, PerfReview, PerfScheme } from '../demo/ext/res-core';
import { PERF_STAGE_MAP } from '../demo/ext/res-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'AuditResourcePerformance' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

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
    addTrace(
      '提交阶段评分',
      `${scoreModal.item.code} · ${PERF_STAGE_MAP[scoreModal.item.stage]} ${scoreModal.score} 分`
    );
    toastOk('评分已提交，阶段已推进');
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
    addTrace('考核结果定稿', `${finalizeModal.item.code} · ${finalizeModal.grade} 档`);
    toastOk('考核结果已定稿');
    finalizeModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    finalizeModal.saving = false;
  }
}

// ---------------- 详情抽屉 ----------------

const detail = reactive({ show: false, item: null as PerfReview | null });

function openDetail(item: PerfReview): void {
  detail.item = item;
  detail.show = true;
}

// ---------------- 新增考核记录 / 删除 / 导出 ----------------

const reviewModal = reactive({
  show: false,
  saving: false,
  form: { staffName: '', dept: '', year: new Date().getFullYear() }
});

function openReviewCreate(): void {
  reviewModal.form = { staffName: '', dept: depts.value[0] || '审计一部', year: new Date().getFullYear() };
  reviewModal.show = true;
}

async function submitReviewCreate(): Promise<void> {
  const f = reviewModal.form;
  if (!f.staffName.trim()) {
    toastError('请填写被考核人姓名');
    return;
  }
  if (!f.dept.trim()) {
    toastError('请填写所属部门');
    return;
  }
  reviewModal.saving = true;
  try {
    await resCoreApi.perf.reviewCreate({ ...f, year: Number(f.year) });
    addTrace('新增考核记录', `${f.staffName.trim()} · ${f.dept} · ${f.year}`);
    toastOk('考核记录已创建，进入自评阶段（前端演示内存态，刷新复位）');
    reviewModal.show = false;
    query.pageNum = 1;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    reviewModal.saving = false;
  }
}

async function removeReview(r: PerfReview): Promise<void> {
  try {
    await resCoreApi.perf.reviewRemove(r.id);
    addTrace('删除考核记录', `${r.code} · ${r.staffName}`);
    toastOk('考核记录已删除');
    if (detail.item?.id === r.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportReviews(): Promise<void> {
  try {
    const page = await resCoreApi.perf.reviewPage({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出记录');
      return;
    }
    downloadCsv(
      `审计绩效考核-${fileStamp()}.csv`,
      ['编号', '姓名', '部门', '年度', '阶段', '自评', '上级评', '结果分', '等级', '更新时间', '考核说明'],
      page.rows.map(r => [
        r.code,
        r.staffName,
        r.dept,
        r.year,
        PERF_STAGE_MAP[r.stage],
        r.selfScore,
        r.leaderScore,
        r.resultScore,
        r.grade ? `${r.grade} 档` : '待定',
        r.updatedAt,
        r.summary
      ])
    );
    addTrace('导出考核记录 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 条考核记录（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 考核方案维护 ----------------

interface SchemeDimRow {
  dimension: string;
  weight: number | null;
}

const schemeModal = reactive({
  show: false,
  saving: false,
  id: '',
  form: { year: new Date().getFullYear(), title: '', cycle: '年度', desc: '' },
  dims: [] as SchemeDimRow[]
});

function openSchemeCreate(): void {
  schemeModal.id = '';
  schemeModal.form = { year: new Date().getFullYear(), title: '', cycle: '年度', desc: '' };
  schemeModal.dims = [
    { dimension: '审计专业能力', weight: 40 },
    { dimension: '项目质量与时效', weight: 30 },
    { dimension: '合规与职业操守', weight: 30 }
  ];
  schemeModal.show = true;
}

function openSchemeEdit(s: PerfScheme): void {
  schemeModal.id = s.id;
  schemeModal.form = { year: s.year, title: s.title, cycle: s.cycle, desc: s.desc };
  schemeModal.dims = s.dimension.map((d, i) => ({ dimension: d, weight: s.weight[i] ?? null }));
  schemeModal.show = true;
}

function addDimRow(): void {
  schemeModal.dims.push({ dimension: '', weight: null });
}

function removeDimRow(idx: number): void {
  schemeModal.dims.splice(idx, 1);
}

const schemeWeightSum = computed(() => schemeModal.dims.reduce((sum, d) => sum + (Number(d.weight) || 0), 0));

async function submitScheme(): Promise<void> {
  const f = schemeModal.form;
  if (!f.title.trim()) {
    toastError('请填写方案名称');
    return;
  }
  if (!schemeModal.dims.length) {
    toastError('至少配置一个考核维度');
    return;
  }
  if (schemeModal.dims.some(d => !d.dimension.trim())) {
    toastError('存在未填写名称的考核维度');
    return;
  }
  if (schemeModal.dims.some(d => d.weight === null || Number.isNaN(Number(d.weight)) || Number(d.weight) < 0)) {
    toastError('每个维度都需要填写不小于 0 的权重');
    return;
  }
  if (Math.abs(schemeWeightSum.value - 100) > 0.01) {
    toastError(`维度权重合计须为 100%，当前为 ${schemeWeightSum.value}%`);
    return;
  }
  schemeModal.saving = true;
  try {
    await resCoreApi.perf.schemeSave({
      id: schemeModal.id || undefined,
      year: Number(f.year),
      title: f.title,
      cycle: f.cycle,
      desc: f.desc,
      dimension: schemeModal.dims.map(d => d.dimension.trim()),
      weight: schemeModal.dims.map(d => Number(d.weight))
    });
    addTrace(schemeModal.id ? '编辑考核方案' : '新增考核方案', f.title.trim());
    toastOk(schemeModal.id ? '方案已更新' : '方案已新增（前端演示内存态，刷新复位）');
    schemeModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    schemeModal.saving = false;
  }
}

async function removeScheme(s: PerfScheme): Promise<void> {
  try {
    await resCoreApi.perf.schemeRemove(s.id);
    addTrace('删除考核方案', s.title);
    toastOk('方案已删除');
    await load();
  } catch (e) {
    toastError(e);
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
    width: 250,
    render: (r: PerfReview) => {
      const btns = [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '详情')
      ];
      if (r.stage !== 'RESULT') {
        btns.push(h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openScore(r) }, () => '打分'));
        if (r.leaderScore) {
          btns.push(
            h(NButton, { text: true, type: 'success', size: 'tiny', onClick: () => openFinalize(r) }, () => '定稿')
          );
        } else {
          btns.push(
            h(
              NButton,
              { text: true, type: 'success', size: 'tiny', disabled: true, title: '需先完成上级评分' },
              () => '定稿'
            )
          );
        }
        btns.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => removeReview(r) },
            {
              trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
              default: () => `确认删除考核记录「${r.code} · ${r.staffName}」？已定稿记录不可删除。`
            }
          )
        );
      }
      return h('div', { class: 'ops' }, btns);
    }
  }
];
</script>

<template>
  <AuditPage
    title="审计绩效考核"
    desc="年度考核方案、自评 / 上级评 / 校准 / 结果四阶段打分与等级分布（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('resource/performance')" page-key="resource/performance" />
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
      <NButton size="small" @click="exportReviews">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openReviewCreate">新增考核记录</NButton>
    </template>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <PanelCard title="考核方案">
      <template #extra>
        <NButton size="tiny" type="primary" @click="openSchemeCreate">新增方案</NButton>
      </template>
      <div class="scheme-grid">
        <div v-for="s in schemes" :key="s.id" class="scheme-card">
          <div class="scheme-head">
            <span class="scheme-title">{{ s.title }}</span>
            <span class="scheme-ops">
              <NTag size="tiny" :bordered="false" type="info">{{ s.year }} · {{ s.cycle }}</NTag>
              <NButton text size="tiny" type="primary" @click="openSchemeEdit(s)">编辑</NButton>
              <NPopconfirm @positive-click="removeScheme(s)">
                <template #trigger>
                  <NButton text size="tiny" type="error">删除</NButton>
                </template>
                确认删除考核方案「{{ s.title }}」？历史考核记录不受影响。
              </NPopconfirm>
            </span>
          </div>
          <div class="scheme-desc">{{ s.desc || '暂无方案说明' }}</div>
          <div class="dim-list">
            <div v-for="(d, i) in s.dimension" :key="d" class="dim-item">
              <span>{{ d }}</span>
              <span class="dim-weight">权重 {{ s.weight[i] }}%</span>
            </div>
          </div>
        </div>
        <NEmpty v-if="!schemes.length" description="暂无考核方案" size="small">
          <template #extra>
            <NButton size="small" type="primary" @click="openSchemeCreate">新增方案</NButton>
          </template>
        </NEmpty>
      </div>
    </PanelCard>

    <div class="cols">
      <PanelCard title="考核列表">
        <template #extra>
          <span class="card-extra">共 {{ total }} 条</span>
          <NButton size="tiny" @click="exportReviews">导出 CSV</NButton>
        </template>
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
              <NEmpty description="当前筛选下暂无考核记录" size="small">
                <template #extra>
                  <NButton size="small" type="primary" @click="openReviewCreate">新增考核记录</NButton>
                </template>
              </NEmpty>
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

    <PanelCard title="本次会话操作轨迹" class="trace-card">
      <div v-if="!traces.length" class="trace-empty">
        暂无写操作记录；方案维护、考核记录新增 / 删除、评分、定稿与导出后在此留痕（仅本次会话）。
      </div>
      <ul v-else class="trace-list">
        <li v-for="(t, i) in traces" :key="i">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span v-if="t.note" class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </li>
      </ul>
    </PanelCard>

    <!-- 详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="520" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.item.staffName }} · {{ detail.item.dept }}</div>
          <div class="d-meta">
            <NTag size="small" :bordered="false" :type="stageTagType[detail.item.stage]">
              {{ PERF_STAGE_MAP[detail.item.stage] }}
            </NTag>
            <NTag v-if="detail.item.grade" size="small" :bordered="false" :type="gradeTagType[detail.item.grade]">
              {{ detail.item.grade }} 档
            </NTag>
            <span class="mono">{{ detail.item.code }}</span>
            <span>{{ detail.item.year }} 年度</span>
          </div>
        </div>
        <div class="d-grid">
          <div>
            <label>自评</label>
            {{ detail.item.selfScore || '-' }}
          </div>
          <div>
            <label>上级评</label>
            {{ detail.item.leaderScore || '-' }}
          </div>
          <div>
            <label>结果分</label>
            {{ detail.item.resultScore || '-' }}
          </div>
        </div>
        <div class="d-block">
          <label>考核说明 / 最新意见</label>
          <p>{{ detail.item.summary || '暂无' }}</p>
        </div>
        <div class="d-block">
          <label>最近更新</label>
          <p>{{ detail.item.updatedAt }}</p>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton
              v-if="detail.item.stage !== 'RESULT'"
              size="small"
              type="primary"
              @click="
                openScore(detail.item);
                detail.show = false;
              "
            >
              打分
            </NButton>
            <NPopconfirm v-if="detail.item.stage !== 'RESULT'" @positive-click="removeReview(detail.item)">
              <template #trigger>
                <NButton size="small" type="error">删除</NButton>
              </template>
              确认删除考核记录「{{ detail.item.code }}」？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增考核记录 -->
    <NDrawer v-model:show="reviewModal.show" :width="480" placement="right">
      <NDrawerContent title="新增考核记录" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              姓名
              <i>*</i>
            </label>
            <NInput v-model:value="reviewModal.form.staffName" size="small" placeholder="被考核人姓名" />
          </div>
          <div class="f-row">
            <label>
              部门
              <i>*</i>
            </label>
            <NInput v-model:value="reviewModal.form.dept" size="small" />
          </div>
          <div class="f-row">
            <label>
              年度
              <i>*</i>
            </label>
            <NInputNumber
              v-model:value="reviewModal.form.year"
              size="small"
              :min="2000"
              :max="2100"
              style="width: 100%"
            />
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" :disabled="reviewModal.saving" @click="reviewModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="reviewModal.saving" @click="submitReviewCreate">
              创建
            </NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 考核方案新增 / 编辑 -->
    <NDrawer v-model:show="schemeModal.show" :width="560" placement="right">
      <NDrawerContent :title="schemeModal.id ? '编辑考核方案' : '新增考核方案'" closable>
        <div class="form-grid">
          <div class="f-row span2">
            <label>
              方案名称
              <i>*</i>
            </label>
            <NInput v-model:value="schemeModal.form.title" size="small" />
          </div>
          <div class="f-row">
            <label>年度</label>
            <NInputNumber
              v-model:value="schemeModal.form.year"
              size="small"
              :min="2000"
              :max="2100"
              style="width: 100%"
            />
          </div>
          <div class="f-row">
            <label>考核周期</label>
            <NSelect
              v-model:value="schemeModal.form.cycle"
              size="small"
              :options="['年度', '半年度', '季度', '项目制'].map(c => ({ label: c, value: c }))"
            />
          </div>
          <div class="f-row span2">
            <label>方案说明</label>
            <NInput v-model:value="schemeModal.form.desc" type="textarea" size="small" :rows="2" />
          </div>
          <div class="f-row span2">
            <label>考核维度与权重（合计 {{ schemeWeightSum }}%）</label>
            <div class="dim-edit">
              <div v-for="(d, i) in schemeModal.dims" :key="i" class="dim-edit-row">
                <NInput v-model:value="d.dimension" size="small" placeholder="维度名称" />
                <NInputNumber v-model:value="d.weight" size="small" :min="0" :max="100" style="width: 110px" />
                <NButton size="tiny" type="error" text @click="removeDimRow(i)">移除</NButton>
              </div>
              <NButton size="tiny" dashed block @click="addDimRow">+ 增加维度</NButton>
            </div>
          </div>
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" :disabled="schemeModal.saving" @click="schemeModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="schemeModal.saving" @click="submitScheme">保存方案</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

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
.scheme-ops {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.card-extra {
  font-size: 12px;
  color: var(--pv-muted);
  margin-right: 8px;
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
}
.d-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.d-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  margin: 16px 0;
  font-size: 12px;
  color: var(--pv-text);
}
.d-grid label {
  display: block;
  margin-bottom: 2px;
  color: var(--pv-muted);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 84px minmax(0, 1fr);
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
.dim-edit {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
}
.dim-edit-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 110px 44px;
  gap: 8px;
  align-items: center;
}
.trace-card {
  margin-top: 16px;
}
.trace-empty {
  font-size: 12px;
  color: var(--pv-muted);
}
.trace-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.trace-list li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  font-size: 12px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.trace-at {
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  color: var(--pv-text-2);
}
.trace-op {
  margin-left: auto;
  color: var(--pv-muted);
}
.err {
  display: flex;
  align-items: center;
  gap: 12px;
}
@media (max-width: 1280px) {
  .cols {
    grid-template-columns: 1fr;
  }
  .form-grid {
    grid-template-columns: 1fr;
  }
}
</style>
