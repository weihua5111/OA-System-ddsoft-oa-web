<script setup lang="ts">
// 20261225-chenweihua：FE-W09-04 单位与干部画像。
// 单位 / 干部 / 供应商三类画像 Tab 切换，关键词筛选 + 分页列表 + 详情抽屉（五维雷达、评分条、历史问题与风险标签）。
// 数据出口：insightCoreApi.profile。
import { computed, defineOptions, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
  NTag
} from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { insightCoreApi } from '../api/insight-core-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import type { ProfileKind, UnitProfile } from '../demo/ext/insight-core';
import { AUDIT_EXPORT_PAGE_SIZE } from '../constants/pagination';

defineOptions({ name: 'AuditInsightProfile' });

const loading = ref(false);
const err = ref('');
const rows = ref<UnitProfile[]>([]);
const total = ref(0);
const activeKind = ref<ProfileKind>('UNIT');
const keyword = ref('');
const pageNum = ref(1);
const pageSize = 8;

const detail = ref<UnitProfile | null>(null);
const detailDrawer = ref(false);

const DIMS = [
  { key: 'compliance', label: '合规' },
  { key: 'internalControl', label: '内控' },
  { key: 'risk', label: '风险' },
  { key: 'rectify', label: '整改' },
  { key: 'quality', label: '质效' }
] as const;

const kindTab = computed<Record<ProfileKind, string>>(() => ({
  UNIT: '单位画像',
  CADRE: '干部画像',
  SUPPLIER: '供应商画像'
}));

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const page = await insightCoreApi.profile.page({
      kind: activeKind.value,
      keyword: keyword.value.trim() || undefined,
      pageNum: pageNum.value,
      pageSize
    });
    rows.value = page.rows;
    total.value = page.total;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}

function switchKind(kind: ProfileKind): void {
  activeKind.value = kind;
  pageNum.value = 1;
  load();
}

function search(): void {
  pageNum.value = 1;
  load();
}

async function openDetail(p: UnitProfile): Promise<void> {
  try {
    detail.value = await insightCoreApi.profile.detail(p.id);
    syncScoreForm(detail.value);
    detailDrawer.value = true;
  } catch (e) {
    toastError(e);
  }
}

// ---------------- C07：标签 / 评分 / 历史问题维护 + 导出 ----------------

const tagInput = ref('');
const scoreForm = reactive<Record<(typeof DIMS)[number]['key'], number>>({
  compliance: 80,
  internalControl: 80,
  risk: 80,
  rectify: 80,
  quality: 80
});

function syncScoreForm(p: UnitProfile): void {
  DIMS.forEach(d => {
    scoreForm[d.key] = p.score[d.key];
  });
}

async function refreshDetail(): Promise<void> {
  if (!detail.value) return;
  detail.value = await insightCoreApi.profile.detail(detail.value.id);
  syncScoreForm(detail.value);
  await load();
}

async function addTag(): Promise<void> {
  const p = detail.value;
  const tag = tagInput.value.trim();
  if (!p) return;
  if (!tag) {
    toastError('请输入风险标签内容');
    return;
  }
  if (p.riskTags.includes(tag)) {
    toastError('该标签已存在');
    return;
  }
  try {
    await insightCoreApi.profile.update(p.id, { riskTags: [...p.riskTags, tag] });
    tagInput.value = '';
    toastOk('风险标签已添加');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function removeTag(tag: string): Promise<void> {
  const p = detail.value;
  if (!p) return;
  try {
    await insightCoreApi.profile.update(p.id, { riskTags: p.riskTags.filter(t => t !== tag) });
    toastOk('风险标签已移除');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function saveScores(): Promise<void> {
  const p = detail.value;
  if (!p) return;
  try {
    await insightCoreApi.profile.update(p.id, { score: { ...scoreForm } });
    toastOk('五维评分已保存，综合分与等级已重算');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

const issueModal = reactive({
  show: false,
  saving: false,
  form: { code: '', title: '', dateTs: Date.now(), level: '一般' }
});
const ISSUE_LEVELS = ['重大', '重要', '一般'];

function openIssueAdd(): void {
  issueModal.form = { code: '', title: '', dateTs: Date.now(), level: '一般' };
  issueModal.show = true;
}

function dateToStr(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function submitIssue(): Promise<void> {
  const p = detail.value;
  if (!p) return;
  if (!issueModal.form.title.trim()) {
    toastError('请填写问题标题');
    return;
  }
  issueModal.saving = true;
  try {
    await insightCoreApi.profile.issueAdd(p.id, {
      code: issueModal.form.code.trim(),
      title: issueModal.form.title.trim(),
      date: dateToStr(issueModal.form.dateTs),
      level: issueModal.form.level
    });
    toastOk('历史问题已登记，问题计数已更新');
    issueModal.show = false;
    await refreshDetail();
  } catch (e) {
    toastError(e);
  } finally {
    issueModal.saving = false;
  }
}

async function removeIssue(code: string): Promise<void> {
  const p = detail.value;
  if (!p) return;
  try {
    await insightCoreApi.profile.issueRemove(p.id, code);
    toastOk('历史问题已删除，计数已重算');
    await refreshDetail();
  } catch (e) {
    toastError(e);
  }
}

async function exportProfiles(): Promise<void> {
  try {
    const page = await insightCoreApi.profile.page({
      kind: activeKind.value,
      keyword: keyword.value.trim() || undefined,
      pageNum: 1,
      pageSize: AUDIT_EXPORT_PAGE_SIZE
    });
    if (!page.rows.length) {
      toastError('当前筛选条件下没有可导出的画像对象');
      return;
    }
    downloadCsv(
      `单位干部画像_${fileStamp()}.csv`,
      ['编号', '名称', '类型', '所属/岗位', '综合评分', '合规', '内控', '风险', '整改', '质效', '问题数', '风险标签'],
      page.rows.map(p => [
        p.code,
        p.name,
        kindTab.value[p.kind],
        `${p.org}${p.post ? ` · ${p.post}` : ''}`,
        scoreTotal(p),
        p.score.compliance,
        p.score.internalControl,
        p.score.risk,
        p.score.rectify,
        p.score.quality,
        p.issueCount,
        p.riskTags.join('；')
      ])
    );
    toastOk(`已导出 ${page.rows.length} 个画像对象（CSV）`);
  } catch (e) {
    toastError(e);
  }
}

function scoreTotal(p: UnitProfile): number {
  const s = p.score;
  return Math.round((s.compliance + s.internalControl + s.risk + s.rectify + s.quality) / 5);
}

// ---------------- 雷达图 ----------------

const RADAR_CX = 90;
const RADAR_CY = 84;
const RADAR_R = 56;
const AXIS = DIMS.length;

function axisAngle(idx: number): number {
  return -Math.PI / 2 + (idx * 2 * Math.PI) / AXIS;
}

function radarPoint(value: number, idx: number): { x: number; y: number } {
  const r = (Math.max(0, Math.min(100, value)) / 100) * RADAR_R;
  return {
    x: RADAR_CX + r * Math.cos(axisAngle(idx)),
    y: RADAR_CY + r * Math.sin(axisAngle(idx))
  };
}

function radarPolygon(p: UnitProfile): string {
  const vals = DIMS.map(d => p.score[d.key]);
  return vals
    .map((v, i) => {
      const pt = radarPoint(v, i);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');
}

const ringLevels = [0.25, 0.5, 0.75, 1];

function ringPolygon(level: number): string {
  return DIMS.map((_, i) => {
    const r = RADAR_R * level;
    return `${(RADAR_CX + r * Math.cos(axisAngle(i))).toFixed(1)},${(RADAR_CY + r * Math.sin(axisAngle(i))).toFixed(1)}`;
  }).join(' ');
}

function levelTag(score: number): string {
  if (score >= 85) return '优秀';
  if (score >= 75) return '良好';
  if (score >= 65) return '一般';
  return '偏弱';
}

function levelType(score: number): 'success' | 'warning' | 'error' | 'default' {
  if (score >= 85) return 'success';
  if (score >= 75) return 'default';
  if (score >= 65) return 'warning';
  return 'error';
}

const columns = [
  { title: '名称', key: 'name', minWidth: 160, render: (p: UnitProfile) => h('span', { class: 'cell-main' }, p.name) },
  {
    title: '所属 / 岗位',
    key: 'org',
    minWidth: 180,
    render: (p: UnitProfile) => h('span', {}, [p.org, p.post ? ` · ${p.post}` : ''])
  },
  {
    title: '综合评分',
    key: 'score',
    width: 100,
    render: (p: UnitProfile) =>
      h(NTag, { size: 'tiny', bordered: false, type: levelType(scoreTotal(p)) }, () => `${scoreTotal(p)} 分`)
  },
  {
    title: '风险标签',
    key: 'riskTags',
    minWidth: 200,
    render: (p: UnitProfile) =>
      h(
        'div',
        { class: 'tag-row' },
        p.riskTags.length
          ? p.riskTags.map(t => h(NTag, { key: t, size: 'tiny', bordered: false, type: 'warning' }, () => t))
          : [h('span', { class: 'muted' }, '—')]
      )
  },
  {
    title: '历史问题',
    key: 'issueCount',
    width: 100,
    render: (p: UnitProfile) => h('span', { class: 'num' }, `${p.issueCount} 项`)
  }
];

function rowProps(p: UnitProfile): Record<string, unknown> {
  return { style: 'cursor: pointer', onClick: () => openDetail(p) };
}

onMounted(load);
</script>

<template>
  <AuditPage title="单位与干部画像" desc="被审计单位、干部与供应商的五维评分、历史问题与风险标签画像">
    <PageAiAdvice page-key="insight/profile" />
    <template #actions>
      <NInput
        v-model:value="keyword"
        size="small"
        clearable
        placeholder="名称 / 部门 / 风险标签"
        style="width: 220px"
        @keyup.enter="search"
      />
      <NButton size="small" @click="search">查询</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      <NButton size="small" @click="exportProfiles">导出 CSV</NButton>
    </template>

    <!-- 20261226-chenweihua：画像对象页签并入页头（nav 插槽），不再独占一行，收紧页头与内容区间距 -->
    <template #nav>
      <NTabs
        class="kind-tabs"
        :value="activeKind"
        size="small"
        type="line"
        @update:value="(v: ProfileKind) => switchKind(v)"
      >
        <NTabPane v-for="(label, k) in kindTab" :key="k" :name="k" :tab="label" />
      </NTabs>
    </template>

    <div v-if="err" class="err">
      <span>加载失败：{{ err }}</span>
      <NButton size="tiny" @click="load">重试</NButton>
    </div>

    <NSpin :show="loading">
      <section class="panel">
        <NDataTable
          class="dt"
          :columns="columns"
          :data="rows"
          :bordered="false"
          size="small"
          :pagination="false"
          :row-key="(p: UnitProfile) => p.id"
          :row-props="rowProps"
        >
          <template #empty>
            <NEmpty description="暂无匹配的画像对象" size="small" />
          </template>
        </NDataTable>
        <div class="pager">
          <span class="pager-text">共 {{ total }} 条</span>
          <NButton size="tiny" :disabled="pageNum <= 1" @click="((pageNum -= 1), load())">上一页</NButton>
          <span class="pager-cur">{{ pageNum }} / {{ Math.max(1, Math.ceil(total / pageSize)) }}</span>
          <NButton size="tiny" :disabled="pageNum >= Math.ceil(total / pageSize)" @click="((pageNum += 1), load())">
            下一页
          </NButton>
        </div>
      </section>
    </NSpin>

    <NDrawer v-model:show="detailDrawer" :width="620" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.name }}</div>
          <div class="d-meta">
            <span>{{ detail.org }}</span>
            <span v-if="detail.post">· {{ detail.post }}</span>
            <NTag size="tiny" :bordered="false" :type="levelType(scoreTotal(detail))">
              {{ levelTag(scoreTotal(detail)) }}
            </NTag>
          </div>
        </div>

        <div class="radar-grid">
          <svg viewBox="0 0 180 168" class="radar">
            <polygon
              v-for="lv in ringLevels"
              :key="lv"
              :points="ringPolygon(lv)"
              fill="none"
              stroke="var(--pv-border-soft)"
              stroke-width="1"
            />
            <line
              v-for="(d, i) in DIMS"
              :key="d.key"
              :x1="RADAR_CX"
              :y1="RADAR_CY"
              :x2="RADAR_CX + RADAR_R * Math.cos(axisAngle(i))"
              :y2="RADAR_CY + RADAR_R * Math.sin(axisAngle(i))"
              class="grid-line"
            />
            <text
              v-for="(d, i) in DIMS"
              :key="`l-${d.key}`"
              :x="RADAR_CX + (RADAR_R + 16) * Math.cos(axisAngle(i))"
              :y="RADAR_CY + (RADAR_R + 16) * Math.sin(axisAngle(i))"
              class="axis-text"
              text-anchor="middle"
            >
              {{ d.label }}
            </text>
            <polygon
              :points="radarPolygon(detail)"
              fill="rgb(var(--base-text-color) / 0.08)"
              stroke="var(--pv-primary)"
              stroke-width="1.6"
            />
            <circle
              v-for="(d, i) in DIMS"
              :key="`c-${d.key}`"
              :cx="radarPoint(detail.score[d.key], i).x"
              :cy="radarPoint(detail.score[d.key], i).y"
              r="2.4"
              fill="var(--pv-primary)"
            />
          </svg>
          <div class="score-bars">
            <div v-for="d in DIMS" :key="d.key" class="bar-row">
              <span class="bar-label">{{ d.label }}</span>
              <div class="hbar-track"><div class="hbar-fill" :style="{ width: detail.score[d.key] + '%' }" /></div>
              <span class="bar-val">{{ detail.score[d.key] }}</span>
            </div>
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>风险标签（{{ detail.riskTags.length }}）</label>
          </div>
          <div class="tag-row">
            <NTag
              v-for="t in detail.riskTags"
              :key="t"
              size="small"
              :bordered="false"
              type="warning"
              closable
              @close="removeTag(t)"
            >
              {{ t }}
            </NTag>
            <NEmpty v-if="!detail.riskTags.length" description="暂无风险标签，可在下方添加" size="small" />
          </div>
          <div class="add-line">
            <NInput v-model:value="tagInput" size="small" placeholder="新增风险标签，回车添加" @keyup.enter="addTag" />
            <NButton size="small" type="primary" ghost @click="addTag">添加标签</NButton>
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>五维评分维护（0-100，保存后重算综合分）</label>
            <NButton size="tiny" type="primary" @click="saveScores">保存评分</NButton>
          </div>
          <div class="score-edit-grid">
            <div v-for="d in DIMS" :key="d.key" class="score-edit-row">
              <span class="bar-label">{{ d.label }}</span>
              <NInputNumber v-model:value="scoreForm[d.key]" size="small" :min="0" :max="100" style="width: 110px" />
            </div>
          </div>
        </div>

        <div class="d-block">
          <div class="block-head">
            <label>历史问题（{{ detail.recent.length }}）</label>
            <NButton size="tiny" type="primary" ghost @click="openIssueAdd">登记问题</NButton>
          </div>
          <div v-if="detail.recent.length" class="issue-list">
            <div v-for="it in detail.recent" :key="it.code" class="issue-row">
              <span class="mono">{{ it.code }}</span>
              <span class="issue-title">{{ it.title }}</span>
              <NTag
                size="tiny"
                :bordered="false"
                :type="it.level === '重大' ? 'error' : it.level === '重要' ? 'warning' : 'default'"
              >
                {{ it.level }}
              </NTag>
              <span class="issue-date">{{ it.date }}</span>
              <NPopconfirm @positive-click="removeIssue(it.code)">
                <template #trigger>
                  <NButton size="tiny" text type="error">删除</NButton>
                </template>
                确认删除该历史问题？问题计数将同步重算。
              </NPopconfirm>
            </div>
          </div>
          <div v-else>
            <NEmpty description="暂无历史问题记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openIssueAdd">登记问题</NButton>
              </template>
            </NEmpty>
          </div>
        </div>

        <template #footer>
          <div class="d-foot">
            <NButton size="small" @click="detailDrawer = false">关闭</NButton>
            <NButton size="small" type="primary" @click="saveScores">保存评分与标签</NButton>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 登记历史问题 -->
    <NModal v-model:show="issueModal.show" preset="card" title="登记画像历史问题" style="width: 520px">
      <div class="issue-form">
        <div class="f-row">
          <label>问题编号</label>
          <NInput v-model:value="issueModal.form.code" size="small" placeholder="留空自动生成" />
        </div>
        <div class="f-row">
          <label>
            <i>*</i>
            问题标题
          </label>
          <NInput v-model:value="issueModal.form.title" size="small" maxlength="120" />
        </div>
        <div class="f-row">
          <label>发现日期</label>
          <NDatePicker v-model:value="issueModal.form.dateTs" type="date" size="small" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>严重程度</label>
          <NSelect
            v-model:value="issueModal.form.level"
            size="small"
            :options="ISSUE_LEVELS.map(l => ({ label: l, value: l }))"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="issueModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="issueModal.saving" @click="submitIssue">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
/* 20261226-chenweihua：页签仅作切换器，隐藏空的页签内容占位，避免撑高页头 */
.kind-tabs :deep(.n-tabs-pane-wrapper) {
  display: none;
}
.panel {
  min-width: 0;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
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
.cell-main,
.dt :deep(.cell-main) {
  color: var(--pv-text);
  font-weight: 500;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.tag-row,
.dt :deep(.tag-row) {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.muted,
.dt :deep(.muted) {
  font-size: 12px;
  color: var(--pv-muted);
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
  color: var(--pv-text-2);
  font-variant-numeric: tabular-nums;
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
  gap: 8px;
  margin-top: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.radar-grid {
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  gap: 20px;
  align-items: center;
  margin: 12px 0;
}
.radar {
  width: 180px;
}
.grid-line {
  stroke: var(--pv-border-soft);
  stroke-width: 1;
}
.axis-text {
  font-size: 11px;
  fill: var(--pv-muted);
}
.score-bars {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.bar-row {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr) 36px;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.bar-label {
  color: var(--pv-text-2);
}
.bar-val {
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.hbar-track {
  height: 8px;
  border-radius: 2px;
  background: var(--pv-fill);
  overflow: hidden;
}
.hbar-fill {
  height: 100%;
  background: var(--pv-primary);
  border-radius: 2px;
}
.d-block {
  margin-top: 16px;
  font-size: 12px;
}
.d-block label {
  display: block;
  margin-bottom: 8px;
  color: var(--pv-muted);
}
.issue-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.issue-row {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.issue-title {
  color: var(--pv-text);
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.issue-date {
  font-size: 11px;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
}
.block-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}
.block-head label {
  margin-bottom: 0;
}
.add-line {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.score-edit-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}
.score-edit-row {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.d-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.issue-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.f-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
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
  .radar-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
