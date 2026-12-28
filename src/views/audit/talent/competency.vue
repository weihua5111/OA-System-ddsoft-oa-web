<script setup lang="ts">
// 20261225-chenweihua：FE-W22-02 胜任力模型与人员评估。
// 模型维度卡（专业知识 / 审计技能 / 数据分析 / 沟通协调 / 职业道德，权重与均分条）；人员评估表按岗位 /
// 匹配等级筛选分页；详情抽屉纯 SVG 雷达；「发起评估」选择人员后生成新评估记录。数据出口：talentCoreApi。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { talentCoreApi } from '../api/talent-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { c12Advice, downloadCsv, fileStamp, pushTrace } from '../demo/ext/depth-C12';
import type { DepthTrace } from '../demo/ext/depth-C12';
import { COMPETENCY_LEVEL_MAP, COMPETENCY_LEVEL_OPTIONS } from '../demo/ext/talent-core';
import type { CompetencyAssess, CompetencyDim, CompetencyLevel } from '../demo/ext/talent-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';
import AuditFilterBar from '../components/AuditFilterBar.vue';

defineOptions({ name: 'TalentCompetency' });

const traces = ref<DepthTrace[]>([]);
function addTrace(action: string, note?: string): void {
  pushTrace(traces.value, action, { note });
}

const loading = ref(false);
const err = ref('');
const rows = ref<CompetencyAssess[]>([]);
const total = ref(0);
const modelDims = ref<CompetencyDim[]>([]);
const positions = ref<string[]>([]);
const staffOptions = ref<Array<{ label: string; value: string }>>([]);

const query = reactive({
  position: null as string | null,
  level: null as CompetencyLevel | null,
  keyword: '',
  pageNum: 1,
  pageSize: 8
});

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / query.pageSize)));
const rangeText = computed(() => {
  if (!total.value) return '共 0 条';
  const start = (query.pageNum - 1) * query.pageSize + 1;
  const end = Math.min(total.value, query.pageNum * query.pageSize);
  return `第 ${start}-${end} 条 / 共 ${total.value} 条`;
});

const positionOptions = computed(() => positions.value.map(p => ({ label: p, value: p })));

/** 各维度均分（基于已完成评估记录），用于模型卡得分条 */
const dimAvg = computed<number[]>(() => {
  return modelDims.value.map((_, i) => {
    if (!rows.value.length) return 0;
    const sum = rows.value.reduce((s, a) => s + (a.dims[i]?.score || 0), 0);
    return Math.round((sum / rows.value.length) * 10) / 10;
  });
});

function levelTagType(level: CompetencyLevel): 'success' | 'info' | 'warning' | 'error' {
  if (level === 'EXCELLENT') return 'success';
  if (level === 'MATCHED') return 'info';
  if (level === 'GAP') return 'warning';
  return 'error';
}

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [page, model, pos] = await Promise.all([
      talentCoreApi.competency.page({
        position: query.position,
        level: query.level,
        keyword: query.keyword.trim() || undefined,
        pageNum: query.pageNum,
        pageSize: query.pageSize
      }),
      talentCoreApi.competency.model(),
      talentCoreApi.competency.positions()
    ]);
    rows.value = page.rows || [];
    total.value = page.total || 0;
    modelDims.value = model || [];
    positions.value = pos || [];
    if (!rows.value.length && total.value > 0 && query.pageNum > 1) {
      query.pageNum -= 1;
      await load();
    }
  } catch (e) {
    err.value = errText(e);
    rows.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

async function loadStaffOptions(): Promise<void> {
  try {
    const page = await talentCoreApi.staff.page({ pageNum: 1, pageSize: 50 });
    staffOptions.value = (page.rows || []).map(s => ({ label: `${s.name} · ${s.dept}`, value: s.id }));
  } catch {
    staffOptions.value = [];
  }
}

onMounted(async () => {
  await Promise.all([load(), loadStaffOptions()]);
});

function search(): void {
  query.pageNum = 1;
  load();
}

function reset(): void {
  query.position = null;
  query.level = null;
  query.keyword = '';
  query.pageNum = 1;
  load();
}

// ---------------- 详情抽屉（雷达） ----------------

const detail = reactive({ show: false, item: null as CompetencyAssess | null });
const RADAR = { cx: 150, cy: 150, r: 88 };

function radarPoint(i: number, n: number, val: number): { x: number; y: number } {
  const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
  const rr = (Math.min(100, Math.max(0, val)) / 100) * RADAR.r;
  return { x: RADAR.cx + rr * Math.cos(angle), y: RADAR.cy + rr * Math.sin(angle) };
}

function radarPolygon(vals: number[]): string {
  return vals
    .map((v, i) => {
      const p = radarPoint(i, vals.length, v);
      return `${p.x},${p.y}`;
    })
    .join(' ');
}

function radarLabel(i: number, n: number): { x: number; y: number } {
  const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
  const rr = RADAR.r + 22;
  return { x: RADAR.cx + rr * Math.cos(angle), y: RADAR.cy + rr * Math.sin(angle) };
}

function radarRing(val: number): string {
  return radarPolygon(modelDims.value.map(() => val));
}

async function openDetail(item: CompetencyAssess): Promise<void> {
  try {
    detail.item = await talentCoreApi.competency.get(item.id);
    detail.show = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 发起评估 ----------------

const launchModal = reactive({ show: false, saving: false, staffId: null as string | null });

function openLaunch(): void {
  launchModal.staffId = null;
  launchModal.show = true;
}

async function submitLaunch(): Promise<void> {
  if (!launchModal.staffId) {
    toastError('请选择待评估人员');
    return;
  }
  launchModal.saving = true;
  try {
    await talentCoreApi.competency.launch(launchModal.staffId);
    addTrace('发起胜任力评估', launchModal.staffId);
    toastOk('评估已发起（前端演示内存态，刷新复位）');
    launchModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    launchModal.saving = false;
  }
}

// ---------------- 评分录入 / 删除 / 导出 / 模型权重 ----------------

const scoreModal = reactive({ show: false, saving: false, id: '', staffName: '', scores: [] as number[] });

function openScore(a: CompetencyAssess): void {
  scoreModal.id = a.id;
  scoreModal.staffName = a.staffName;
  scoreModal.scores = a.dims.map(d => d.score);
  scoreModal.show = true;
}

async function submitScore(): Promise<void> {
  if (scoreModal.scores.some(v => v === null || Number.isNaN(Number(v)) || Number(v) < 0 || Number(v) > 100)) {
    toastError('各维度得分须为 0-100 的数字');
    return;
  }
  scoreModal.saving = true;
  try {
    await talentCoreApi.competency.saveScores(scoreModal.id, scoreModal.scores.map(Number));
    addTrace('录入胜任力评分', scoreModal.staffName);
    toastOk('评分已保存，综合得分与匹配等级已重算');
    scoreModal.show = false;
    await load();
    if (detail.item?.id === scoreModal.id) {
      try {
        detail.item = await talentCoreApi.competency.get(scoreModal.id);
      } catch (e) {
        toastError(e);
      }
    }
  } catch (e) {
    toastError(e);
  } finally {
    scoreModal.saving = false;
  }
}

async function removeAssess(a: CompetencyAssess): Promise<void> {
  try {
    await talentCoreApi.competency.remove(a.id);
    addTrace('删除评估记录', `${a.id} · ${a.staffName}`);
    toastOk('评估记录已删除');
    if (detail.item?.id === a.id) detail.show = false;
    await load();
  } catch (e) {
    toastError(e);
  }
}

async function exportAssess(): Promise<void> {
  try {
    const page = await talentCoreApi.competency.page({ ...query, pageNum: 1, pageSize: AUDIT_EXPORT_PAGE_SIZE });
    if (!page.rows.length) {
      toastError('当前筛选结果为空，无可导出评估');
      return;
    }
    downloadCsv(
      `胜任力评估-${fileStamp()}.csv`,
      ['编号', '姓名', '部门', '岗位', '综合得分', '匹配度', '匹配等级', ...modelDims.value.map(d => d.name)],
      page.rows.map(a => [
        a.id,
        a.staffName,
        a.dept,
        a.position,
        a.overall,
        a.matchDegree,
        COMPETENCY_LEVEL_MAP[a.matchLevel],
        ...a.dims.map(d => d.score)
      ])
    );
    addTrace('导出胜任力评估 CSV', `${page.rows.length} 条（按当前筛选全量）`);
    toastOk(`已导出 ${page.rows.length} 条评估（CSV，含 BOM）`);
  } catch (e) {
    toastError(e);
  }
}

const modelModal = reactive({ show: false, saving: false, weights: [] as number[] });
const modelWeightSum = computed(() => modelModal.weights.reduce((a, b) => a + (Number(b) || 0), 0));

function openModelEdit(): void {
  modelModal.weights = modelDims.value.map(d => d.weight);
  modelModal.show = true;
}

async function submitModel(): Promise<void> {
  if (modelModal.weights.some(w => Number.isNaN(Number(w)) || Number(w) < 0 || Number(w) > 100)) {
    toastError('权重须为 0-100 的数字');
    return;
  }
  if (Math.abs(modelWeightSum.value - 100) > 0.01) {
    toastError(`权重合计须为 100%，当前为 ${modelWeightSum.value}%`);
    return;
  }
  modelModal.saving = true;
  try {
    await talentCoreApi.competency.modelSave(modelModal.weights.map(Number));
    addTrace('调整胜任力模型权重', modelModal.weights.join('/'));
    toastOk('模型权重已保存，存量评估综合得分已重算');
    modelModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modelModal.saving = false;
  }
}

const columns = [
  { title: '编号', key: 'id', width: 110, render: (a: CompetencyAssess) => h('span', { class: 'mono' }, a.id) },
  {
    title: '人员',
    key: 'staffName',
    width: 110,
    render: (a: CompetencyAssess) =>
      h('button', { class: 'link', type: 'button', onClick: () => openDetail(a) }, () => a.staffName)
  },
  { title: '部门', key: 'dept', width: 130 },
  { title: '岗位', key: 'position', width: 120 },
  {
    title: '维度得分',
    key: 'dims',
    minWidth: 220,
    render: (a: CompetencyAssess) =>
      h(
        'div',
        { class: 'dim-cell' },
        a.dims.map(d => h('span', { key: d.name, class: 'dim-chip' }, `${d.name} ${d.score}`))
      )
  },
  {
    title: '综合得分',
    key: 'overall',
    width: 90,
    render: (a: CompetencyAssess) => h('span', { class: 'num' }, String(a.overall))
  },
  {
    title: '匹配度',
    key: 'matchDegree',
    width: 90,
    render: (a: CompetencyAssess) => h('span', { class: 'num' }, `${a.matchDegree}%`)
  },
  {
    title: '匹配等级',
    key: 'matchLevel',
    width: 110,
    render: (a: CompetencyAssess) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: levelTagType(a.matchLevel) },
        () => COMPETENCY_LEVEL_MAP[a.matchLevel]
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 200,
    render: (a: CompetencyAssess) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(a) }, () => '雷达'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openScore(a) }, () => '评分'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeAssess(a) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除评估记录「${a.staffName} · ${a.id}」？`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="胜任力模型"
    desc="五维胜任力模型权重与人员评估结果，含维度雷达、综合得分、匹配度与差距项（演示写操作仅保存在当前页面内存，刷新复位）"
  >
    <AiAdvice :advice="c12Advice('talent/competency')" page-key="talent/competency" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.position"
          size="small"
          placeholder="岗位"
          clearable
          :options="positionOptions"
          style="width: 170px"
          @update:value="search"
        />
        <NSelect
          v-model:value="query.level"
          size="small"
          placeholder="匹配等级"
          clearable
          :options="COMPETENCY_LEVEL_OPTIONS"
          style="width: 130px"
          @update:value="search"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="人员 / 编号 / 部门"
          clearable
          style="width: 220px"
          @keyup.enter="search"
        />
        <NButton size="small" type="primary" @click="search">查询</NButton>
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportAssess">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openLaunch">发起评估</NButton>
    </template>

    <div class="model-toolbar">
      <span class="toolbar-title">胜任力模型维度（权重合计 100%）</span>
      <NButton size="tiny" type="primary" @click="openModelEdit">调整权重</NButton>
    </div>
    <div class="model-cards">
      <div v-for="(d, i) in modelDims" :key="d.name" class="model-card">
        <div class="model-head">
          <span class="model-name">{{ d.name }}</span>
          <span class="model-weight">权重 {{ d.weight }}%</span>
        </div>
        <div class="bar">
          <div class="bar-fill" :style="{ width: `${Math.min(100, dimAvg[i] || 0)}%` }"></div>
        </div>
        <div class="bar-foot">
          <span>当前均分</span>
          <span class="num">{{ dimAvg[i] || 0 }}</span>
        </div>
      </div>
      <NEmpty v-if="!modelDims.length" description="暂无胜任力模型维度" size="small" />
    </div>

    <div v-if="err" class="err">
      加载失败：{{ err }}
      <NButton size="tiny" type="primary" @click="load">重试</NButton>
    </div>

    <div class="card">
      <NSpin :show="loading">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(a: CompetencyAssess) => a.id"
        >
          <template #empty>
            <NEmpty description="暂无胜任力评估记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openLaunch">发起评估</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </NSpin>

      <div class="pager">
        <span class="pager-text">{{ rangeText }}</span>
        <NButton size="tiny" :disabled="query.pageNum <= 1" @click="((query.pageNum -= 1), load())">上一页</NButton>
        <span class="pager-cur">{{ query.pageNum }} / {{ pageCount }}</span>
        <NButton size="tiny" :disabled="query.pageNum >= pageCount" @click="((query.pageNum += 1), load())">
          下一页
        </NButton>
      </div>
    </div>

    <PanelCard title="操作轨迹（当前会话，演示态刷新复位）" class="trace-panel">
      <NEmpty v-if="!traces.length" description="暂无操作轨迹" size="small" />
      <div v-for="(t, i) in traces" :key="i" class="trace-list">
        <div class="trace-item">
          <span class="trace-at">{{ t.at }}</span>
          <span class="trace-action">{{ t.action }}</span>
          <span class="trace-note">{{ t.note }}</span>
          <span class="trace-op">{{ t.operator }}</span>
        </div>
      </div>
    </PanelCard>

    <!-- 评估详情抽屉 -->
    <NDrawer v-model:show="detail.show" :width="620" placement="right">
      <NDrawerContent v-if="detail.item" closable>
        <template #footer>
          <div class="drawer-footer">
            <NButton @click="detail.show = false">关闭</NButton>
            <NButton type="primary" @click="openScore(detail.item)">录入评分</NButton>
            <NPopconfirm @positive-click="removeAssess(detail.item)">
              <template #trigger>
                <NButton type="error">删除评估</NButton>
              </template>
              确认删除该评估记录？删除后不可恢复。
            </NPopconfirm>
          </div>
        </template>
        <div class="d-head">
          <div class="d-name">{{ detail.item.staffName }} · 胜任力评估</div>
          <div class="d-meta">
            <span class="mono">{{ detail.item.id }}</span>
            <span>{{ detail.item.dept }} / {{ detail.item.position }}</span>
            <NTag size="small" :bordered="false" :type="levelTagType(detail.item.matchLevel)">
              {{ COMPETENCY_LEVEL_MAP[detail.item.matchLevel] }}
            </NTag>
          </div>
        </div>

        <div class="radar-wrap">
          <svg viewBox="0 0 300 300" role="img" aria-label="胜任力雷达图">
            <polygon v-for="ring in [25, 50, 75, 100]" :key="ring" :points="radarRing(ring)" class="ring" />
            <line
              v-for="(d, i) in detail.item.dims"
              :key="`axis-${d.name}`"
              :x1="RADAR.cx"
              :y1="RADAR.cy"
              :x2="radarPoint(i, detail.item.dims.length, 100).x"
              :y2="radarPoint(i, detail.item.dims.length, 100).y"
              class="axis"
            />
            <polygon :points="radarPolygon(detail.item.dims.map(() => 75))" class="benchmark" />
            <polygon :points="radarPolygon(detail.item.dims.map(d => d.score))" class="data-poly" />
            <g v-for="(d, i) in detail.item.dims" :key="`label-${d.name}`">
              <circle
                :cx="radarPoint(i, detail.item.dims.length, d.score).x"
                :cy="radarPoint(i, detail.item.dims.length, d.score).y"
                r="3"
                class="data-dot"
              />
              <text
                :x="radarLabel(i, detail.item.dims.length).x"
                :y="radarLabel(i, detail.item.dims.length).y"
                text-anchor="middle"
                class="radar-label"
              >
                {{ d.name }}
              </text>
            </g>
          </svg>
        </div>

        <div class="d-grid">
          <div>
            <label>综合得分</label>
            {{ detail.item.overall }}
          </div>
          <div>
            <label>匹配度</label>
            {{ detail.item.matchDegree }}%
          </div>
          <div>
            <label>基准线</label>
            75 分（虚线参照）
          </div>
        </div>

        <div class="d-block">
          <label>差距项</label>
          <div v-if="detail.item.gapItems.length" class="gap-list">
            <div v-for="(g, i) in detail.item.gapItems" :key="i" class="gap-row">· {{ g }}</div>
          </div>
          <NEmpty v-else description="各维度均达到基准要求，无明显差距项" size="small" />
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 发起评估弹窗 -->
    <NDrawer v-model:show="launchModal.show" :width="480" placement="right">
      <NDrawerContent title="发起胜任力评估" closable>
        <div class="f-row">
          <label>待评估人员</label>
          <NSelect
            v-model:value="launchModal.staffId"
            size="small"
            placeholder="选择审计人员"
            :options="staffOptions"
            filterable
          />
        </div>
        <template #footer>
          <div class="m-foot">
            <NButton size="small" @click="launchModal.show = false">取消</NButton>
            <NButton size="small" type="primary" :loading="launchModal.saving" @click="submitLaunch">发起评估</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 评分录入弹窗 -->
    <NModal v-model:show="scoreModal.show" preset="card" title="录入维度评分" style="width: 520px">
      <div class="f-row">
        <label>评估对象</label>
        <span>{{ scoreModal.staffName }}（{{ scoreModal.id }}）</span>
      </div>
      <div v-for="(d, i) in modelDims" :key="d.name" class="f-row">
        <label>{{ d.name }}（权重 {{ d.weight }}%）</label>
        <NInputNumber
          v-model:value="scoreModal.scores[i]"
          :min="0"
          :max="100"
          :show-button="false"
          style="width: 160px"
        />
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="scoreModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="scoreModal.saving" @click="submitScore">保存并重算</NButton>
        </div>
      </template>
    </NModal>

    <!-- 模型权重弹窗 -->
    <NModal v-model:show="modelModal.show" preset="card" title="调整胜任力模型权重" style="width: 520px">
      <div v-for="(d, i) in modelDims" :key="d.name" class="f-row">
        <label>{{ d.name }}</label>
        <NInputNumber
          v-model:value="modelModal.weights[i]"
          :min="0"
          :max="100"
          :show-button="false"
          style="width: 160px"
        />
        <span class="unit">%</span>
      </div>
      <div class="weight-sum" :class="{ bad: Math.abs(modelWeightSum - 100) > 0.01 }">
        合计：{{ modelWeightSum }}%（须为 100%）
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="modelModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modelModal.saving" @click="submitModel">保存权重</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.model-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.model-card {
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.model-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}
.model-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.model-weight {
  font-size: 12px;
  color: var(--pv-muted);
}
.bar {
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.bar-fill {
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-primary);
}
.bar-foot {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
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
  padding: 12px 16px 16px;
  min-width: 0;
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.link,
.dt :deep(.link) {
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--pv-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}
.link:hover,
.dt :deep(.link:hover) {
  color: var(--pv-primary);
  text-decoration: underline;
}
.dim-cell,
.dt :deep(.dim-cell) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dim-chip,
.dt :deep(.dim-chip) {
  font-size: 11px;
  color: var(--pv-text-2);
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
.pager-cur {
  font-variant-numeric: tabular-nums;
  color: var(--pv-text-2);
}
.err {
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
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
.radar-wrap {
  display: flex;
  justify-content: center;
  padding: 8px 0;
}
.radar-wrap svg {
  width: 100%;
  max-width: 340px;
  height: auto;
}
.ring {
  fill: none;
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.axis {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.benchmark {
  fill: none;
  stroke: var(--pv-muted);
  stroke-width: 1;
  stroke-dasharray: 4 4;
}
.data-poly {
  fill: rgb(var(--primary-color) / 0.18);
  stroke: var(--pv-primary);
  stroke-width: 1.5;
}
.data-dot {
  fill: var(--pv-primary);
}
.radar-label {
  font-size: 11px;
  fill: var(--pv-text-2);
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
.d-block {
  margin-bottom: 12px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.gap-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.gap-row {
  color: var(--pv-text);
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.muted {
  font-size: 12px;
  color: var(--pv-muted);
}
.model-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 4px 0 10px;
}
.toolbar-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text);
}
.drawer-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}
.trace-panel {
  margin-top: 12px;
}
.trace-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.trace-item {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.trace-at {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: var(--pv-muted);
}
.trace-action {
  font-weight: 600;
  color: var(--pv-text);
}
.trace-note {
  flex: 1;
  min-width: 120px;
}
.trace-op {
  color: var(--pv-muted);
}
.weight-sum {
  margin-top: 10px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.weight-sum.bad {
  color: var(--pv-error, #d03050);
  font-weight: 600;
}
.unit {
  font-size: 12px;
  color: var(--pv-muted);
}
</style>
