<script setup lang="ts">
// 20261225-chenweihua：FE-W02-03 审计对象画像（动态 id）。
// 顶部画像头 + 指标趋势折线 / 五维雷达、历年项目、未整改问题、风险分构成、预警记录、举报记录、干部评价；
// 互链风险库与问题清单；记录不存在时 NEmpty + 返回列表。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import GapBReadonlyBadge from '../components/gap/gapB-ReadonlyBadge.vue';
import PanelCard from '../components/PanelCard.vue';
import AiAdvice from '../components/AiAdvice.vue';
import { planningApi } from '../api/planning-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { OBJ_CATEGORY_MAP } from '../demo/ext/planning-ext';
import { c04Advice, downloadMarkdown } from '../demo/ext/depth-C04';
import type { AuditObject, ObjCategory, ObjGrade, ObjStatus } from '../demo/ext/planning-ext';

defineOptions({ name: 'AuditUniverseDetail' });

const route = useRoute();
const router = useRouter();
const objId = String(route.params.id || '');

const STATUS_MAP: Record<ObjStatus, string> = { ACTIVE: '在用', CRITICAL: '重点关注', INACTIVE: '停用' };
const GRADE_MAP: Record<ObjGrade, string> = { A: '低风险', B: '中低风险', C: '中高风险', D: '高风险' };
const DIM_LABELS = ['内控环境', '业务复杂度', '资金规模', '合规风险', '历史问题'];

function gradeTagType(g: ObjGrade): 'success' | 'info' | 'warning' | 'error' {
  if (g === 'D') return 'error';
  if (g === 'C') return 'warning';
  if (g === 'B') return 'info';
  return 'success';
}

const loading = ref(false);
const err = ref('');
const obj = ref<AuditObject | null>(null);
const notFound = ref(false);

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    obj.value = await planningApi.object.get(objId);
  } catch (e) {
    err.value = errText(e);
    obj.value = null;
    notFound.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 编辑 / 状态流转 / 导出（详情页操作区） ----------------

const categoryOptions = (Object.keys(OBJ_CATEGORY_MAP) as ObjCategory[]).map(c => ({
  label: OBJ_CATEGORY_MAP[c],
  value: c
}));
const statusOptions = [
  { label: '在用', value: 'ACTIVE' },
  { label: '重点关注', value: 'CRITICAL' },
  { label: '停用', value: 'INACTIVE' }
];

const editModal = reactive({
  show: false,
  saving: false,
  form: {
    name: '',
    category: 'UNIT' as ObjCategory,
    ownerName: '',
    ownerDept: '',
    tags: '',
    required: false,
    status: 'ACTIVE' as ObjStatus,
    desc: ''
  }
});

function openEdit(): void {
  if (!obj.value) return;
  const o = obj.value;
  editModal.form = {
    name: o.name,
    category: o.category,
    ownerName: o.ownerName,
    ownerDept: o.ownerDept,
    tags: o.tags.join('，'),
    required: o.required,
    status: o.status,
    desc: o.desc
  };
  editModal.show = true;
}

async function submitEdit(): Promise<void> {
  if (!editModal.form.name.trim()) {
    toastError('请填写对象名称');
    return;
  }
  editModal.saving = true;
  try {
    await planningApi.object.update(objId, { ...editModal.form, name: editModal.form.name.trim() });
    toastOk('对象信息与状态已保存');
    editModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    editModal.saving = false;
  }
}

function exportProfile(): void {
  const o = obj.value;
  if (!o) return;
  const md = [
    `# 审计对象画像 · ${o.name}`,
    '',
    `- 对象编号：${o.code}`,
    `- 类别：${OBJ_CATEGORY_MAP[o.category]}`,
    `- 状态：${STATUS_MAP[o.status]}`,
    `- 风险分 / 等级：${o.riskScore}（${GRADE_MAP[o.grade]}）`,
    `- 责任人 / 部门：${o.ownerName} / ${o.ownerDept}`,
    `- 上次审计：${o.lastAuditDate || '-'}`,
    `- 标签：${o.tags.join('、') || '-'}`,
    `- 是否必审：${o.required ? '是' : '否'}`,
    '',
    `## 对象说明`,
    o.desc || '-',
    '',
    '## 历年审计项目',
    ...o.historyProjects.map(item => `- ${item.year} ${item.projectNo} ${item.name}：${item.result}`),
    ...(o.historyProjects.length ? [] : ['- 无']),
    '',
    '## 未整改问题',
    ...o.openIssues.map(item => `- [${item.level}][${item.status}] ${item.id} ${item.title}`),
    ...(o.openIssues.length ? [] : ['- 无']),
    '',
    '## 预警记录',
    ...o.warnings.map(item => `- ${item.date} [${item.level}] ${item.title}`),
    ...(o.warnings.length ? [] : ['- 无']),
    '',
    '## 举报与线索',
    ...o.reports.map(item => `- ${item.date} ${item.title}`),
    ...(o.reports.length ? [] : ['- 无']),
    '',
    '## 干部评价',
    ...o.leaderEval.map(item => `- ${item.item}：${item.score} / 5`)
  ].join('\n');
  downloadMarkdown(`审计对象画像_${o.code}.md`, md);
  toastOk('对象画像已导出（Markdown）');
}

// 趋势折线：trend 为近 5 期风险分
const trendLine = computed(() => {
  if (!obj.value) return null;
  const data = obj.value.trend;
  const w = 520;
  const chartH = 160;
  const pad = 24;
  const max = 100;
  const min = 0;
  const stepX = data.length > 1 ? (w - pad * 2) / (data.length - 1) : 0;
  const pts = data.map((v, i) => ({
    x: pad + i * stepX,
    y: chartH - pad - ((v - min) / (max - min)) * (chartH - pad * 2)
  }));
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
  const labels = data.map((_, i) => `T-${data.length - i}`);
  return { pts, path, labels, w, h: chartH };
});

// 五维雷达：factors 1–5 归一化
const radar = computed(() => {
  if (!obj.value) return null;
  const cx = 120;
  const cy = 110;
  const r = 80;
  const point = (i: number, value: number): { x: number; y: number } => {
    const angle = (-90 + i * 72) * (Math.PI / 180);
    const norm = Math.min(1, Math.max(0, value / 5));
    return { x: cx + r * norm * Math.cos(angle), y: cy + r * norm * Math.sin(angle) };
  };
  const rings = [0.25, 0.5, 0.75, 1].map(f =>
    Array.from({ length: 5 }, (_, i) => {
      const angle = (-90 + i * 72) * (Math.PI / 180);
      return { x: cx + r * f * Math.cos(angle), y: cy + r * f * Math.sin(angle) };
    })
  );
  const dataPoints = obj.value.factors.map((f, i) => point(i, f));
  const axisLabels = DIM_LABELS.map((label, i) => {
    const angle = (-90 + i * 72) * (Math.PI / 180);
    return {
      label,
      x: cx + (r + 18) * Math.cos(angle),
      y: cy + (r + 18) * Math.sin(angle)
    };
  });
  return { rings, dataPoints, axisLabels, cx, cy };
});

const openIssues = computed(() => obj.value?.openIssues || []);
const warnings = computed(() => obj.value?.warnings || []);
const history = computed(() => obj.value?.historyProjects || []);
const reports = computed(() => obj.value?.reports || []);
const leaderEval = computed(() => obj.value?.leaderEval || []);

type HistoryRow = AuditObject['historyProjects'][number];
type IssueRow = AuditObject['openIssues'][number];
type WarningRow = AuditObject['warnings'][number];
type ReportRow = AuditObject['reports'][number];
type LeaderRow = AuditObject['leaderEval'][number];

const historyColumns = [
  { title: '年度', key: 'year', width: 100 },
  {
    title: '项目编号',
    key: 'projectNo',
    width: 140,
    render: (r: HistoryRow) => h('span', { class: 'mono' }, r.projectNo)
  },
  { title: '项目名称', key: 'name', minWidth: 160 },
  { title: '结果摘要', key: 'result', minWidth: 200 }
];

const issueColumns = [
  { title: '问题编号', key: 'id', width: 120, render: (r: IssueRow) => h('span', { class: 'mono' }, r.id) },
  { title: '问题描述', key: 'title', minWidth: 220 },
  { title: '等级', key: 'level', width: 90 },
  { title: '状态', key: 'status', width: 100 }
];

const warningColumns = [
  { title: '日期', key: 'date', width: 120 },
  {
    title: '级别',
    key: 'level',
    width: 90,
    render: (r: WarningRow) =>
      h(NTag, { size: 'tiny', bordered: false, type: r.level === '红色' ? 'error' : 'warning' }, () => r.level)
  },
  { title: '预警事项', key: 'title', minWidth: 220 }
];

const reportColumns = [
  { title: '登记日期', key: 'date', width: 120 },
  { title: '线索事项', key: 'title', minWidth: 220 },
  { title: '处理状态', key: 'status', width: 110, render: () => '已办结' }
];

const leaderColumns = [
  { title: '评价维度', key: 'item', minWidth: 160 },
  { title: '评分（1–5）', key: 'score', width: 120, render: (r: LeaderRow) => h('span', { class: 'mono' }, r.score) },
  {
    title: '评价分布',
    key: 'dist',
    width: 200,
    render: (r: LeaderRow) =>
      h('div', { class: 'leader-bar' }, [
        h('span', { class: 'factor-track' }, [
          h('span', { class: 'factor-fill', style: { width: `${(r.score / 5) * 100}%` } })
        ])
      ])
  }
];
</script>

<template>
  <AuditPage
    :title="obj ? obj.name : '审计对象画像'"
    desc="对象基本信息、风险趋势、历年项目、问题与预警、干部评价的综合画像"
  >
    <AiAdvice :advice="c04Advice('universe/detail')" page-key="universe/detail" />
    <template #actions>
      <GapBReadonlyBadge
        reason="审计对象画像为综合只读视图：风险趋势、历年项目、未整改问题、预警与干部评价均为跨模块只读投影，本页仅支持检索跳转、导出画像与既有档案编辑/状态流转（提交前二次确认），不提供关联记录删除。"
      />
      <NButton size="small" @click="router.push('/audit/universe/list')">返回对象库</NButton>
      <NButton size="small" @click="router.push('/audit/risk/list')">风险库</NButton>
      <NButton size="small" @click="router.push('/audit/issue/list')">问题清单</NButton>
      <NButton size="small" :disabled="!obj" @click="exportProfile">导出画像</NButton>
      <NButton size="small" type="primary" :disabled="!obj" @click="openEdit">编辑 / 状态流转</NButton>
    </template>

    <NSpin :show="loading">
      <div v-if="err && !notFound" class="err">
        <span>加载失败：{{ err }}</span>
        <NButton size="tiny" @click="load">重试</NButton>
      </div>
      <div v-if="notFound && !loading" class="missing">
        <NEmpty description="未找到对应审计对象" size="small" />
        <div class="missing-actions">
          <NButton size="small" type="primary" @click="router.push('/audit/universe/list')">返回对象库</NButton>
        </div>
      </div>

      <div v-else-if="obj" class="profile">
        <section class="head-card">
          <div class="head-main">
            <div class="head-name">
              {{ obj.name }}
              <span class="head-code">{{ obj.code }}</span>
            </div>
            <div class="head-meta">
              <NTag size="small" :bordered="false" type="info">{{ OBJ_CATEGORY_MAP[obj.category] }}</NTag>
              <NTag size="small" :bordered="false" :type="gradeTagType(obj.grade)">{{ GRADE_MAP[obj.grade] }}</NTag>
              <NTag size="small" :bordered="false" :type="obj.status === 'CRITICAL' ? 'error' : 'success'">
                {{ STATUS_MAP[obj.status] }}
              </NTag>
              <span>责任人：{{ obj.ownerName }}</span>
              <span>部门：{{ obj.ownerDept }}</span>
              <span>上次审计：{{ obj.lastAuditDate || '-' }}</span>
            </div>
            <div class="head-desc">{{ obj.desc }}</div>
          </div>
          <div class="head-score">
            <div class="score-num">{{ obj.riskScore }}</div>
            <div class="score-label">风险分（{{ GRADE_MAP[obj.grade] }}）</div>
          </div>
        </section>

        <NTabs type="line" size="small" animated>
          <NTabPane name="trend" :tab="`指标趋势（${obj.trend.length}）`">
            <div class="grid-2">
              <PanelCard title="风险分趋势" extra="近 5 期风险分">
                <div v-if="trendLine" class="chart-box">
                  <svg :viewBox="`0 0 ${trendLine.w} ${trendLine.h}`" class="trend-svg">
                    <line
                      v-for="g in [0, 25, 50, 75, 100]"
                      :key="g"
                      x1="24"
                      :y1="trendLine.h - 24 - (g / 100) * (trendLine.h - 48)"
                      :x2="trendLine.w - 24"
                      :y2="trendLine.h - 24 - (g / 100) * (trendLine.h - 48)"
                      class="grid-line"
                    />
                    <path :d="trendLine.path" class="trend-path" />
                    <circle v-for="(p, i) in trendLine.pts" :key="i" :cx="p.x" :cy="p.y" r="4" class="trend-dot" />
                    <text v-for="(p, i) in trendLine.pts" :key="'t' + i" :x="p.x" :y="p.y - 10" class="trend-label">
                      {{ obj.trend[i] }}
                    </text>
                  </svg>
                </div>
              </PanelCard>
              <PanelCard title="风险分构成雷达" extra="5 维度（1–5）">
                <div v-if="radar" class="chart-box">
                  <svg viewBox="0 0 240 220" class="radar-svg">
                    <polygon
                      v-for="(ring, i) in radar.rings"
                      :key="i"
                      :points="ring.map(p => `${p.x},${p.y}`).join(' ')"
                      class="radar-ring"
                    />
                    <polygon :points="radar.dataPoints.map(p => `${p.x},${p.y}`).join(' ')" class="radar-fill" />
                    <circle v-for="p in radar.dataPoints" :key="p.x" :cx="p.x" :cy="p.y" r="3" class="radar-dot" />
                    <text v-for="l in radar.axisLabels" :key="l.label" :x="l.x" :y="l.y" class="radar-axis">
                      {{ l.label }}
                    </text>
                  </svg>
                </div>
              </PanelCard>
            </div>
          </NTabPane>

          <NTabPane name="history" :tab="`历年项目（${history.length}）`">
            <PanelCard title="历年审计项目">
              <NDataTable
                class="dt"
                :columns="historyColumns"
                :data="history"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: HistoryRow) => r.projectNo"
              >
                <template #empty>
                  <NEmpty description="暂无历年审计项目" size="small" />
                </template>
              </NDataTable>
            </PanelCard>
          </NTabPane>

          <NTabPane name="issues" :tab="`未整改问题（${openIssues.length}）`">
            <PanelCard title="未整改 / 整改中问题" :extra="`共 ${openIssues.length} 项`">
              <NDataTable
                class="dt"
                :columns="issueColumns"
                :data="openIssues"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: IssueRow) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无未整改问题" size="small" />
                </template>
              </NDataTable>
            </PanelCard>
          </NTabPane>

          <NTabPane name="factor" tab="风险分构成">
            <PanelCard title="维度评分构成" extra="分值 1–5">
              <div class="factor-list">
                <div v-for="(f, i) in obj.factors" :key="DIM_LABELS[i]" class="factor-row">
                  <span class="factor-label">{{ DIM_LABELS[i] }}</span>
                  <span class="factor-track">
                    <span class="factor-fill" :style="{ width: `${(f / 5) * 100}%` }" />
                  </span>
                  <span class="factor-val">{{ f }} / 5</span>
                </div>
                <NEmpty v-if="!obj.factors.length" description="暂无维度评分" size="small" />
              </div>
            </PanelCard>
          </NTabPane>

          <NTabPane name="warning" :tab="`预警记录（${warnings.length}）`">
            <PanelCard title="风险预警记录">
              <NDataTable
                class="dt"
                :columns="warningColumns"
                :data="warnings"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: WarningRow) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无预警记录" size="small" />
                </template>
              </NDataTable>
            </PanelCard>
          </NTabPane>

          <NTabPane name="report" tab="举报记录">
            <PanelCard title="举报与线索记录">
              <NDataTable
                class="dt"
                :columns="reportColumns"
                :data="reports"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: ReportRow) => r.id"
              >
                <template #empty>
                  <NEmpty description="暂无举报记录" size="small" />
                </template>
              </NDataTable>
            </PanelCard>
          </NTabPane>

          <NTabPane name="leader" :tab="`干部评价（${leaderEval.length}）`">
            <PanelCard title="任期 / 履职评价">
              <NDataTable
                class="dt"
                :columns="leaderColumns"
                :data="leaderEval"
                :bordered="false"
                size="small"
                :pagination="false"
                :row-key="(r: LeaderRow) => r.item"
              >
                <template #empty>
                  <NEmpty description="暂无干部评价" size="small" />
                </template>
              </NDataTable>
            </PanelCard>
          </NTabPane>
        </NTabs>
      </div>
    </NSpin>

    <NModal v-model:show="editModal.show" preset="card" title="编辑审计对象 / 状态流转" style="width: 560px">
      <div class="form">
        <div class="f-row">
          <label>
            对象名称
            <i>*</i>
          </label>
          <NInput v-model:value="editModal.form.name" size="small" maxlength="60" />
        </div>
        <div class="f-row">
          <label>对象类别</label>
          <NSelect v-model:value="editModal.form.category" size="small" :options="categoryOptions" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="editModal.form.ownerName" size="small" />
        </div>
        <div class="f-row">
          <label>所属部门</label>
          <NInput v-model:value="editModal.form.ownerDept" size="small" />
        </div>
        <div class="f-row">
          <label>标签</label>
          <NInput v-model:value="editModal.form.tags" size="small" placeholder="多个标签用逗号分隔" />
        </div>
        <div class="f-row">
          <label>是否必审</label>
          <NSelect
            :value="editModal.form.required ? '1' : '0'"
            size="small"
            :options="[
              { label: '是，纳入必审清单', value: '1' },
              { label: '否', value: '0' }
            ]"
            @update:value="(v: string) => (editModal.form.required = v === '1')"
          />
        </div>
        <div class="f-row">
          <label>对象状态</label>
          <NSelect v-model:value="editModal.form.status" size="small" :options="statusOptions" />
        </div>
        <div class="f-row span2">
          <label>对象说明</label>
          <NInput v-model:value="editModal.form.desc" type="textarea" size="small" :rows="3" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="editModal.show = false">取消</NButton>
          <NPopconfirm @positive-click="submitEdit">
            <template #trigger>
              <NButton size="small" type="primary" :loading="editModal.saving">保存并流转状态</NButton>
            </template>
            确认保存对象信息与状态流转？状态变更将写入对象台账轨迹。
          </NPopconfirm>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.missing {
  padding: 32px 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}
.missing-actions {
  display: flex;
  gap: 12px;
}
.profile {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.head-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.head-main {
  min-width: 0;
}
.head-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
}
.head-code {
  margin-left: 8px;
  font-size: 12px;
  font-weight: 500;
  color: var(--pv-muted);
}
.head-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.head-desc {
  margin-top: 8px;
  font-size: 12px;
  color: var(--pv-text-2);
  line-height: 1.55;
}
.head-score {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 100px;
}
.score-num {
  font-size: 28px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.score-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.chart-box {
  display: flex;
  justify-content: center;
}
.trend-svg,
.radar-svg {
  width: 100%;
  max-width: 420px;
  height: auto;
}
.grid-line {
  stroke: rgb(var(--base-text-color) / 0.08);
  stroke-width: 1;
}
.trend-path {
  fill: none;
  stroke: rgb(var(--primary-color));
  stroke-width: 2;
}
.trend-dot {
  fill: rgb(var(--primary-color));
}
.trend-label {
  font-size: 11px;
  fill: var(--pv-muted);
  text-anchor: middle;
}
.radar-ring {
  fill: none;
  stroke: rgb(var(--base-text-color) / 0.12);
  stroke-width: 1;
}
.radar-fill {
  fill: rgb(var(--primary-color) / 0.18);
  stroke: rgb(var(--primary-color));
  stroke-width: 1.5;
}
.radar-dot {
  fill: rgb(var(--primary-color));
}
.radar-axis {
  font-size: 11px;
  fill: var(--pv-muted);
  text-anchor: middle;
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
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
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
.form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.f-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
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
.factor-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.factor-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-text-2);
}
.factor-label {
  flex: 0 0 96px;
  min-width: 0;
}
.factor-track,
.dt :deep(.factor-track) {
  flex: 1 1 auto;
  min-width: 0;
  height: 6px;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.factor-fill,
.dt :deep(.factor-fill) {
  display: block;
  height: 100%;
  border-radius: var(--pv-radius-sm);
  background: rgb(var(--primary-color));
}
.factor-val {
  flex: 0 0 56px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.leader-bar,
.dt :deep(.leader-bar) {
  width: 200px;
}
@media (max-width: 1280px) {
  .grid-2 {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
