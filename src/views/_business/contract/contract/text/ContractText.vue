<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, NEmpty, NIcon, NModal, NSelect, NSpin, NTag } from 'naive-ui';
import {
  AlertOutlined,
  DiffOutlined,
  FileTextOutlined,
  InfoCircleOutlined,
  ReloadOutlined,
  WarningOutlined
} from '@vicons/antd';
import {
  diffContractVersions,
  getContractClauses,
  getContractOptions,
  getContractVersions,
  scanContractText
} from '../demo/api';
import { CLAUSE_CATEGORY_MAP, DEVIATION_MAP } from '../demo/constants';
import { formatDate } from '../demo/utils/format';
import { type DiffRow, isSectionTitle } from '../demo/utils/diff';
import type { ContractOption } from '../demo/api';
import type { ContractClauseRef, ContractVersion } from '../demo/types';
import PageBar from '../demo/PageBar.vue';

const route = useRoute();

/** 演示页支持从条款库/合同列表带参进入，也允许在页内切换合同 */
const contractId = ref(String(route.query.contractId ?? ''));
const contractOptions = ref<ContractOption[]>([]);
const contractLoading = ref(false);

async function loadContracts() {
  contractLoading.value = true;
  try {
    contractOptions.value = await getContractOptions();
    if (!contractId.value && contractOptions.value.length) {
      contractId.value = contractOptions.value[0].id;
    }
  } finally {
    contractLoading.value = false;
  }
}

const loading = ref(true);
const clauses = ref<ContractClauseRef[]>([]);
const versions = ref<ContractVersion[]>([]);
const scan = ref<{
  score: number;
  findings: Array<{ id: string; level: string; type: string; title: string; detail: string; suggestion: string }>;
  checkedAt: string;
} | null>(null);
const scanning = ref(false);

/** 条款筛选：全部 / 仅偏离 / 仅重大偏离 */
const filter = ref<'all' | 'deviation' | 'major'>('all');

const filteredClauses = computed(() => {
  if (filter.value === 'deviation') return clauses.value.filter(c => c.deviation !== 'none');
  if (filter.value === 'major') return clauses.value.filter(c => c.deviation === 'major');
  return clauses.value;
});

const deviationStat = computed(() => ({
  total: clauses.value.length,
  major: clauses.value.filter(c => c.deviation === 'major').length,
  minor: clauses.value.filter(c => c.deviation === 'minor').length
}));

async function load() {
  if (!contractId.value) {
    loading.value = false;
    return;
  }
  loading.value = true;
  try {
    const [c, v, s] = await Promise.all([
      getContractClauses(contractId.value),
      getContractVersions(contractId.value),
      scanContractText(contractId.value)
    ]);
    clauses.value = c;
    versions.value = v;
    scan.value = s;
  } finally {
    loading.value = false;
  }
}

async function rescan() {
  scanning.value = true;
  try {
    scan.value = await scanContractText(contractId.value);
  } finally {
    scanning.value = false;
  }
}

/* ------------------------------ 版本内容 ------------------------------ */
const contentOpen = ref(false);
const contentVersion = ref<ContractVersion | null>(null);

function viewVersion(v: ContractVersion) {
  contentVersion.value = v;
  contentOpen.value = true;
}

/* ------------------------------ 版本比对 ------------------------------ */
const diffOpen = ref(false);
const diffLoading = ref(false);
const diffRows = ref<DiffRow[]>([]);
const diffMeta = ref({ from: '', to: '', added: 0, removed: 0 });

const compareOptions = computed(() =>
  versions.value.map(v => ({ label: `${v.version}（${formatDate(v.createdAt)}）`, value: v.id }))
);
const fromVersionId = ref<string | null>(null);
const toVersionId = ref<string | null>(null);

async function openCompare() {
  if (versions.value.length < 2) return;
  const from = fromVersionId.value ?? versions.value[versions.value.length - 2].id;
  const to = toVersionId.value ?? versions.value[versions.value.length - 1].id;
  fromVersionId.value = from;
  toVersionId.value = to;
  await runCompare();
  diffOpen.value = true;
}

async function runCompare() {
  if (!fromVersionId.value || !toVersionId.value) return;
  diffLoading.value = true;
  try {
    const r = await diffContractVersions(contractId.value, fromVersionId.value, toVersionId.value);
    diffRows.value = r.rows;
    diffMeta.value = {
      from: r.from.version,
      to: r.to.version,
      added: r.stats.added,
      removed: r.stats.removed
    };
  } finally {
    diffLoading.value = false;
  }
}

function scoreColor(score: number) {
  if (score >= 85) return '#16a34a';
  if (score >= 70) return '#d97706';
  return '#dc2626';
}

const expanded = ref<Set<string>>(new Set());
function toggleExpand(id: string) {
  const next = new Set(expanded.value);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  expanded.value = next;
}

onMounted(async () => {
  await loadContracts();
  await load();
});

watch(contractId, () => {
  expanded.value = new Set();
  load();
});

/** 比对行展示时去掉内部章节标记 */
function lineText(line: string | null): string {
  return line ? line.replace(/^##\s*/, '') : '';
}
</script>

<template>
  <div class="ct-text-page ct-demo-page">
    <PageBar kicker="CONTRACT TEXT" title="合同文本" subtitle="条款引用与偏离、版本留痕与逐行比对、文本体检一次看全">
      <NSelect
        v-model:value="contractId"
        :options="contractOptions.map(c => ({ label: `${c.contractNo} ${c.name}`, value: c.id }))"
        :loading="contractLoading"
        filterable
        style="width: 340px"
        placeholder="选择合同"
      />
    </PageBar>

    <NEmpty v-if="!contractId && !loading" description="请选择一份合同查看文本" class="py-20" />

    <NSpin v-else :show="loading">
      <div class="clause-tab">
        <!-- 文本体检 -->
        <NCard :bordered="false" class="enterprise-card scan-card mb-3">
          <div class="scan-head">
            <div class="scan-score">
              <div class="score-ring" :style="{ borderColor: scan ? scoreColor(scan.score) : '#cbd5e1' }">
                <span class="score-num" :style="{ color: scan ? scoreColor(scan.score) : '#94a3b8' }">
                  {{ scan?.score ?? '-' }}
                </span>
                <span class="score-unit">分</span>
              </div>
              <div class="score-meta">
                <div class="score-title">
                  合同文本体检
                  <NTag v-if="scan && scan.findings.length" size="tiny" type="warning" :bordered="false">
                    {{ scan.findings.length }} 项待关注
                  </NTag>
                  <NTag v-else-if="scan" size="tiny" type="success" :bordered="false">未发现明显问题</NTag>
                </div>
                <div class="score-sub">
                  基于标准条款库比对：必备条款完整性、条款偏离度、金额与期限异常
                  <span v-if="scan" class="scan-time">· 最近体检 {{ scan.checkedAt }}</span>
                </div>
              </div>
            </div>
            <NButton size="small" secondary :loading="scanning" @click="rescan">
              <template #icon><NIcon :component="ReloadOutlined" /></template>
              重新体检
            </NButton>
          </div>

          <div v-if="scan && scan.findings.length" class="finding-list">
            <div v-for="f in scan.findings.slice(0, 4)" :key="f.id" class="finding-row" :class="`lv-${f.level}`">
              <NIcon
                :component="f.type === 'missing_clause' ? FileTextOutlined : WarningOutlined"
                class="finding-icon"
              />
              <div class="finding-main">
                <div class="finding-title">{{ f.title }}</div>
                <div class="finding-detail">{{ f.detail }}</div>
              </div>
              <div class="finding-suggestion">{{ f.suggestion }}</div>
            </div>
            <div v-if="scan.findings.length > 4" class="finding-more">
              另有 {{ scan.findings.length - 4 }} 项提示，见下方条款清单中的偏离标记
            </div>
          </div>
          <div v-else-if="scan" class="scan-empty">
            <NIcon :component="AlertOutlined" />
            <span>条款与标准库一致，必备条款齐全</span>
          </div>
        </NCard>

        <div class="clause-grid">
          <!-- 条款清单 -->
          <NCard :bordered="false" class="enterprise-card h-full">
            <template #header>
              <div class="card-head">
                <div>
                  <span class="card-title">合同条款</span>
                  <span class="card-sub">
                    共 {{ deviationStat.total }} 条 · 重大偏离 {{ deviationStat.major }} 处 · 轻微偏离
                    {{ deviationStat.minor }} 处
                  </span>
                </div>
                <div class="seg">
                  <button class="seg-btn" :class="{ active: filter === 'all' }" @click="filter = 'all'">全部</button>
                  <button class="seg-btn" :class="{ active: filter === 'deviation' }" @click="filter = 'deviation'">
                    有偏离
                  </button>
                  <button class="seg-btn" :class="{ active: filter === 'major' }" @click="filter = 'major'">
                    重大偏离
                  </button>
                </div>
              </div>
            </template>

            <div v-if="filteredClauses.length" class="clause-list">
              <div
                v-for="c in filteredClauses"
                :key="c.id"
                class="clause-item"
                :class="{ 'is-major': c.deviation === 'major' }"
              >
                <div class="ci-head" @click="toggleExpand(c.id)">
                  <span class="ci-code mono">{{ c.code }}</span>
                  <span class="ci-title">{{ c.title }}</span>
                  <span
                    class="cat-chip"
                    :style="{
                      color: CLAUSE_CATEGORY_MAP[c.category].color,
                      background: `${CLAUSE_CATEGORY_MAP[c.category].color}14`
                    }"
                  >
                    {{ CLAUSE_CATEGORY_MAP[c.category].label }}
                  </span>
                  <NTag
                    size="tiny"
                    :bordered="false"
                    :color="{
                      color: `${DEVIATION_MAP[c.deviation].color}14`,
                      textColor: DEVIATION_MAP[c.deviation].color
                    }"
                  >
                    {{ DEVIATION_MAP[c.deviation].label }}
                  </NTag>
                  <span class="ci-toggle">{{ expanded.has(c.id) ? '收起' : '展开' }}</span>
                </div>
                <div v-if="expanded.has(c.id)" class="ci-body">
                  <p class="ci-text">{{ c.content }}</p>
                  <div v-if="c.note" class="ci-note" :class="`lv-${c.deviation}`">
                    <NIcon :component="WarningOutlined" />
                    <span>{{ c.note }}</span>
                  </div>
                </div>
              </div>
            </div>
            <NEmpty v-else description="该筛选条件下没有条款" class="py-10" />
          </NCard>

          <!-- 版本 -->
          <NCard :bordered="false" class="enterprise-card h-full">
            <template #header>
              <div class="card-head">
                <div>
                  <span class="card-title">文本版本</span>
                  <span class="card-sub">共 {{ versions.length }} 个版本</span>
                </div>
                <NButton size="tiny" secondary :disabled="versions.length < 2" @click="openCompare">
                  <template #icon><NIcon :component="DiffOutlined" /></template>
                  版本比对
                </NButton>
              </div>
            </template>

            <div v-if="versions.length" class="version-list">
              <div v-for="v in [...versions].reverse()" :key="v.id" class="version-item">
                <div class="ver-badge" :class="{ current: v.status === 'current' }">{{ v.version }}</div>
                <div class="ver-main">
                  <div class="ver-line">
                    <span class="ver-summary">{{ v.summary }}</span>
                    <NTag v-if="v.status === 'current'" size="tiny" type="primary" :bordered="false">当前版本</NTag>
                  </div>
                  <div class="ver-meta">
                    {{ v.author }} · {{ formatDate(v.createdAt) }} · {{ v.sections.length }} 章
                  </div>
                </div>
                <NButton size="tiny" quaternary @click="viewVersion(v)">查看</NButton>
              </div>
            </div>
            <NEmpty v-else description="暂无版本记录" class="py-10" />

            <div class="ver-tip">
              <NIcon :component="InfoCircleOutlined" />
              <span>每次修订自动留存版本，可与历史版本逐行比对；定稿版本用于签署与归档。</span>
            </div>
          </NCard>
        </div>
      </div>
    </NSpin>

    <!-- 版本内容 -->
    <NModal
      v-model:show="contentOpen"
      preset="card"
      style="width: 820px"
      :title="contentVersion ? `${contentVersion.version} 文本内容` : '文本内容'"
    >
      <div v-if="contentVersion" class="version-content">
        <div class="vc-meta">
          <span>{{ contentVersion.author }}</span>
          <span>{{ formatDate(contentVersion.createdAt) }}</span>
          <NTag size="tiny" :bordered="false" type="info">{{ contentVersion.summary }}</NTag>
        </div>
        <section v-for="s in contentVersion.sections" :key="s.title" class="vc-section">
          <h4 class="vc-title">{{ s.title }}</h4>
          <p class="vc-text">{{ s.text }}</p>
        </section>
      </div>
    </NModal>

    <!-- 版本比对 -->
    <NModal v-model:show="diffOpen" preset="card" style="width: 1080px" title="版本比对">
      <div class="diff-toolbar">
        <div class="diff-pickers">
          <span class="diff-label">基准</span>
          <NSelect
            v-model:value="fromVersionId"
            :options="compareOptions"
            size="small"
            style="width: 170px"
            @update:value="runCompare"
          />
          <span class="diff-arrow">→</span>
          <span class="diff-label">对比</span>
          <NSelect
            v-model:value="toVersionId"
            :options="compareOptions"
            size="small"
            style="width: 170px"
            @update:value="runCompare"
          />
        </div>
        <div class="diff-stats">
          <span class="st-add">+{{ diffMeta.added }} 处新增</span>
          <span class="st-del">-{{ diffMeta.removed }} 处删除</span>
        </div>
      </div>

      <div class="diff-head">
        <div>{{ diffMeta.from }}</div>
        <div>{{ diffMeta.to }}</div>
      </div>

      <NSpin :show="diffLoading">
        <div class="diff-body">
          <div v-for="(r, i) in diffRows" :key="i" class="diff-row">
            <div class="diff-cell" :class="[`lt-${r.leftType}`, { 'is-title': isSectionTitle(r.left) }]">
              {{ lineText(r.left) }}
            </div>
            <div class="diff-cell" :class="[`rt-${r.rightType}`, { 'is-title': isSectionTitle(r.right) }]">
              {{ lineText(r.right) }}
            </div>
          </div>
        </div>
      </NSpin>
    </NModal>
  </div>
</template>

<style scoped>
/* 20261204-chenweihua：演示页沿用 contract-demo 的 CSS 变量名，映射到系统主题令牌 */
.ct-text-page {
  --brand: rgb(var(--primary-color));
  --brand-deep: rgb(var(--primary-color));
  --brand-soft: rgb(var(--primary-color) / 0.1);
  --ink: rgb(var(--base-text-color));
  --ink-secondary: rgb(var(--base-text-color) / 0.72);
  --ink-muted: rgb(var(--base-text-color) / 0.5);
  --line: rgb(var(--base-text-color) / 0.1);
  --surface: rgb(var(--container-bg-color));
  --surface-subtle: rgb(var(--base-text-color) / 0.04);
}
.enterprise-card {
  border-radius: 10px;
}
.clause-tab {
  padding-top: 2px;
}

/* 体检卡 */
.scan-card :deep(.n-card__content) {
  padding: 14px 18px;
}
.scan-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.scan-score {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
}
.score-ring {
  width: 62px;
  height: 62px;
  border-radius: 50%;
  border: 4px solid #cbd5e1;
  display: flex;
  align-items: baseline;
  justify-content: center;
  padding-top: 12px;
  flex-shrink: 0;
}
.score-num {
  font-size: 24px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}
.score-unit {
  font-size: 11px;
  color: var(--ink-muted);
  margin-left: 2px;
}
.score-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 650;
  color: var(--ink);
}
.score-sub {
  font-size: 12px;
  color: var(--ink-muted);
  margin-top: 5px;
  line-height: 1.5;
}
.scan-time {
  margin-left: 4px;
}

.finding-list {
  margin-top: 12px;
  border-top: 1px dashed var(--line);
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.finding-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 7px;
  background: var(--surface-subtle);
  border-left: 3px solid #cbd5e1;
}
.finding-row.lv-high {
  border-left-color: #dc2626;
}
.finding-row.lv-medium {
  border-left-color: #d97706;
}
.finding-icon {
  margin-top: 2px;
  color: var(--ink-muted);
}
.finding-main {
  flex: 1;
  min-width: 0;
}
.finding-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--ink);
}
.finding-detail {
  font-size: 11.5px;
  color: var(--ink-muted);
  margin-top: 2px;
  line-height: 1.5;
}
.finding-suggestion {
  font-size: 11.5px;
  color: var(--brand);
  max-width: 300px;
  line-height: 1.5;
  flex-shrink: 0;
}
.finding-more {
  font-size: 11.5px;
  color: var(--ink-muted);
  padding: 2px 4px;
}
.scan-empty {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
  font-size: 12.5px;
  color: #16a34a;
}

/* 两列 */
.clause-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
  gap: 12px;
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.card-title {
  font-size: 14px;
  font-weight: 650;
  color: var(--ink);
}
.card-sub {
  font-size: 11.5px;
  color: var(--ink-muted);
  margin-left: 8px;
}
.seg {
  display: inline-flex;
  background: var(--surface-subtle);
  border-radius: 7px;
  padding: 2px;
}
.seg-btn {
  border: 0;
  background: transparent;
  cursor: pointer;
  font-size: 11.5px;
  color: var(--ink-muted);
  padding: 3px 9px;
  border-radius: 5px;
  transition: all 0.15s;
}
.seg-btn.active {
  background: var(--surface);
  color: var(--brand);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.clause-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 520px;
  overflow-y: auto;
  padding-right: 4px;
}
.clause-item {
  border: 1px solid var(--line);
  border-radius: 8px;
  overflow: hidden;
  /* 20261204-chenweihua：列表是 max-height + overflow 的纵向 flex，
     条目默认 flex-shrink:1 会被压扁到 32px，标题行（39px）被裁掉一截 */
  flex: none;
}
.clause-item.is-major {
  border-color: rgba(220, 38, 38, 0.35);
  background: rgba(220, 38, 38, 0.02);
}
.ci-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 11px;
  cursor: pointer;
  flex-wrap: wrap;
}
.ci-head:hover {
  background: var(--surface-subtle);
}
.ci-code {
  font-size: 11px;
  color: var(--ink-muted);
}
.ci-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
  flex: 1;
  min-width: 120px;
}
.ci-toggle {
  font-size: 11px;
  color: var(--brand);
}
.cat-chip {
  display: inline-block;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
}
.ci-body {
  padding: 0 12px 11px;
}
.ci-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.8;
  color: var(--ink-secondary);
  text-align: justify;
}
.ci-note {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 8px;
  font-size: 11.5px;
  line-height: 1.6;
  padding: 7px 9px;
  border-radius: 6px;
  background: var(--surface-subtle);
  color: var(--ink-muted);
}
.ci-note.lv-major {
  background: rgba(220, 38, 38, 0.07);
  color: #b91c1c;
}
.ci-note.lv-minor {
  background: rgba(217, 119, 6, 0.08);
  color: #b45309;
}

/* 版本 */
.version-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.version-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.ver-badge {
  flex-shrink: 0;
  min-width: 46px;
  text-align: center;
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 6px;
  border-radius: 6px;
  background: var(--surface-subtle);
  color: var(--ink-muted);
}
.ver-badge.current {
  background: var(--brand-soft, #edf2ff);
  color: var(--brand);
}
.ver-main {
  flex: 1;
  min-width: 0;
}
.ver-line {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ver-summary {
  font-size: 12.5px;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ver-meta {
  font-size: 11px;
  color: var(--ink-muted);
  margin-top: 3px;
}
.ver-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-muted);
}

/* 版本内容 */
.version-content {
  max-height: 62vh;
  overflow-y: auto;
}
.vc-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--ink-muted);
  margin-bottom: 12px;
}
.vc-section {
  margin-bottom: 14px;
}
.vc-title {
  margin: 0 0 5px;
  font-size: 13px;
  font-weight: 650;
  color: var(--ink);
}
.vc-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.85;
  color: var(--ink-secondary);
  text-align: justify;
}

/* 比对 */
.diff-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}
.diff-pickers {
  display: flex;
  align-items: center;
  gap: 8px;
}
.diff-label {
  font-size: 12px;
  color: var(--ink-muted);
}
.diff-arrow {
  color: var(--ink-muted);
}
.diff-stats {
  display: flex;
  gap: 12px;
  font-size: 12px;
}
.st-add {
  color: #16a34a;
}
.st-del {
  color: #dc2626;
}
.diff-head {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1px;
  background: var(--line);
  font-size: 11.5px;
  font-weight: 650;
  color: var(--ink-muted);
}
.diff-head > div {
  background: var(--surface-subtle);
  padding: 6px 10px;
}
.diff-body {
  max-height: 58vh;
  overflow: auto;
  border: 1px solid var(--line);
  border-top: 0;
}
.diff-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1px;
  background: var(--line);
}
.diff-cell {
  background: var(--surface);
  padding: 5px 10px;
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-secondary);
  word-break: break-word;
  min-height: 28px;
}
.diff-cell.lt-del {
  background: rgba(220, 38, 38, 0.08);
  color: #b91c1c;
}
.diff-cell.rt-add {
  background: rgba(22, 163, 74, 0.08);
  color: #15803d;
}
.diff-cell.lt-empty,
.diff-cell.rt-empty {
  background: var(--surface-subtle);
}
.diff-cell.is-title {
  font-weight: 700;
  color: var(--ink);
  background: var(--surface-subtle);
}
.diff-cell.lt-del.is-title {
  background: rgba(220, 38, 38, 0.1);
}

@media (max-width: 1100px) {
  .clause-grid {
    grid-template-columns: 1fr;
  }
}
</style>
