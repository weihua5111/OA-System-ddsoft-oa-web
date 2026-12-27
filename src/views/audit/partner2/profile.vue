<script setup lang="ts">
// 20261226：FE-AUDIT-104 供应商十问画像（FE-W32-03 供应商画像与准入评价）。
// 十问评分卡覆盖资质合规、财务稳健、履约能力、质量体系、安全环保、供应保障、价格竞争、
// 技术创新、合规廉洁、ESG 责任；画像概览含工商/合作/履约/涉诉处罚/资质标签与风险标记。
// 演示数据来自 demo/ext/fe-audit-101-114.ts，支持筛选、统计、详情抽屉（本地演示态）。
import { computed, defineOptions, h, reactive, ref } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NEmpty, NInput, NSelect, NTag } from 'naive-ui';
import AuditPage from '../components/AuditPage.vue';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  SUPPLIER_GRADE_MAP,
  type SupplierProfile,
  type SupplierQuestion,
  supplierProfiles,
  supplierQuestions
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditPartner2Profile' });

const rows = ref<SupplierProfile[]>(
  supplierProfiles.map(s => ({
    ...s,
    certs: [...s.certs],
    tags: [...s.tags],
    flags: [...s.flags],
    answers: { ...s.answers }
  }))
);

const query = reactive({
  keyword: '',
  category: null as string | null,
  grade: null as SupplierProfile['grade'] | null
});

const categoryOptions = computed(() =>
  [...new Set(rows.value.map(r => r.category))].map(c => ({ label: c, value: c }))
);
const gradeOptions = (Object.entries(SUPPLIER_GRADE_MAP) as [SupplierProfile['grade'], string][]).map(
  ([value, label]) => ({ label, value })
);

const filtered = computed(() =>
  rows.value.filter(r => {
    if (query.category && r.category !== query.category) return false;
    if (query.grade && r.grade !== query.grade) return false;
    const kw = query.keyword.trim().toLowerCase();
    if (kw && ![r.code, r.name, r.region, r.category, ...r.tags].some(v => v.toLowerCase().includes(kw))) return false;
    return true;
  })
);

const stats = computed(() => ({
  total: rows.value.length,
  gradeA: rows.value.filter(r => r.grade === 'A').length,
  risk: rows.value.filter(r => r.grade === 'C' || r.grade === 'D').length,
  avgScore: Math.round(rows.value.reduce((s, r) => s + r.totalScore, 0) / Math.max(1, rows.value.length)),
  flags: rows.value.reduce((s, r) => s + r.flags.length, 0),
  amountYi: (rows.value.reduce((s, r) => s + r.contractAmountWan, 0) / 10000).toFixed(1)
}));

function gradeTagType(g: SupplierProfile['grade']): 'success' | 'info' | 'warning' | 'error' {
  if (g === 'A') return 'success';
  if (g === 'B') return 'info';
  if (g === 'C') return 'warning';
  return 'error';
}
function scoreColor(score: number): string {
  if (score >= 85) return 'var(--pv-success)';
  if (score >= 70) return 'var(--pv-primary)';
  if (score >= 60) return 'var(--pv-warning)';
  return 'var(--pv-error)';
}

function reset(): void {
  query.keyword = '';
  query.category = null;
  query.grade = null;
}

// ---------------- 画像抽屉 ----------------

const detail = reactive({ show: false, supplier: null as SupplierProfile | null });
function openDetail(s: SupplierProfile): void {
  detail.supplier = s;
  detail.show = true;
}

const questionColumns = [
  {
    title: '序号',
    key: 'idx',
    width: 56,
    render: (_r: SupplierQuestion, i: number) => h('span', { class: 'mono' }, `Q${i + 1}`)
  },
  {
    title: '十问评分项',
    key: 'question',
    minWidth: 280,
    render: (r: SupplierQuestion) =>
      h('div', { class: 'cell-stack' }, [
        h('div', { class: 'q-text' }, r.question),
        h('div', { class: 'sub-text' }, `评价维度：${r.dimension} · 权重 ${r.weight}%`)
      ])
  },
  {
    title: '得分',
    key: 'score',
    width: 200,
    render: (r: SupplierQuestion) => {
      const s = detail.supplier;
      if (!s) return null;
      const score = s.answers[r.key] ?? 0;
      return h('div', { class: 'score-cell' }, [
        h(
          'div',
          { class: 'prog' },
          h(
            'div',
            { class: 'prog-track' },
            h('div', { class: 'prog-bar', style: { width: `${score}%`, background: scoreColor(score) } })
          )
        ),
        h('span', { class: 'score-num', style: { color: scoreColor(score) } }, String(score))
      ]);
    }
  }
];

const tableColumns = [
  {
    title: '供应商编号',
    key: 'code',
    width: 128,
    render: (r: SupplierProfile) => h('span', { class: 'mono' }, r.code)
  },
  {
    title: '供应商名称 / 地区',
    key: 'name',
    minWidth: 240,
    render: (r: SupplierProfile) =>
      h('div', { class: 'cell-stack' }, [
        h('button', { class: 'link', type: 'button', onClick: () => openDetail(r) }, () => r.name),
        h('div', { class: 'sub-text' }, `${r.region} · 合作 ${r.cooperateYears} 年 · ${r.category}`)
      ])
  },
  { title: '类别', key: 'category', width: 96 },
  {
    title: '评级',
    key: 'grade',
    width: 96,
    render: (r: SupplierProfile) =>
      h(
        NTag,
        { size: 'small', bordered: false, type: gradeTagType(r.grade) },
        () => `${r.grade} · ${SUPPLIER_GRADE_MAP[r.grade]}`
      )
  },
  {
    title: '综合评分',
    key: 'totalScore',
    width: 150,
    render: (r: SupplierProfile) =>
      h('div', { class: 'score-cell' }, [
        h(
          'div',
          { class: 'prog' },
          h(
            'div',
            { class: 'prog-track' },
            h('div', { class: 'prog-bar', style: { width: `${r.totalScore}%`, background: scoreColor(r.totalScore) } })
          )
        ),
        h('span', { class: 'score-num', style: { color: scoreColor(r.totalScore) } }, String(r.totalScore))
      ])
  },
  {
    title: '合作规模',
    key: 'contractAmountWan',
    width: 150,
    render: (r: SupplierProfile) =>
      h('div', { class: 'cell-stack' }, [
        h('span', { class: 'num' }, `${r.contractAmountWan.toLocaleString('zh-CN')} 万元`),
        h('span', { class: 'sub-text' }, `${r.orderCount} 笔订单`)
      ])
  },
  {
    title: '准时 / 合格',
    key: 'onTimeRate',
    width: 120,
    render: (r: SupplierProfile) => h('span', { class: 'num' }, `${r.onTimeRate}% / ${r.qualityRate}%`)
  },
  {
    title: '风险标记',
    key: 'flags',
    width: 150,
    render: (r: SupplierProfile) =>
      r.flags.length
        ? h(NTag, { size: 'tiny', bordered: false, type: 'error' }, () => `${r.flags.length} 项待关注`)
        : h(NTag, { size: 'tiny', bordered: false, type: 'success' }, () => '无重大标记')
  },
  {
    title: '操作',
    key: 'ops',
    width: 76,
    fixed: 'right' as const,
    render: (r: SupplierProfile) =>
      h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '画像')
  }
];
</script>

<template>
  <AuditPage
    title="供应商十问画像"
    desc="FE-W32-03 供应商画像与准入评价：以十问评分卡量化资质、财务、履约、质量、安全环保、供应保障、价格、创新、廉洁与 ESG，形成分级画像与风险标记"
  >
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <NSelect
          v-model:value="query.category"
          size="small"
          placeholder="供应商类别"
          clearable
          :options="categoryOptions"
          class="w-140"
        />
        <NSelect
          v-model:value="query.grade"
          size="small"
          placeholder="评级"
          clearable
          :options="gradeOptions"
          class="w-150"
        />
        <NInput
          v-model:value="query.keyword"
          size="small"
          placeholder="编号 / 名称 / 地区 / 标签（输入即筛）"
          clearable
          class="w-280"
        />
        <NButton size="small" @click="reset">重置</NButton>
      </AuditFilterBar>
      <NButton size="small" @click="reset">重置筛选</NButton>
    </template>

    <div class="stats">
      <div class="stat-card">
        <span class="stat-num">{{ stats.total }}</span>
        <span class="stat-label">画像供应商（家）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-ok">{{ stats.gradeA }}</span>
        <span class="stat-label">A 级战略优秀</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-err">{{ stats.risk }}</span>
        <span class="stat-label">C / D 级关注限制</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.avgScore }}</span>
        <span class="stat-label">平均综合评分</span>
      </div>
      <div class="stat-card">
        <span class="stat-num stat-warn">{{ stats.flags }}</span>
        <span class="stat-label">风险标记（项）</span>
      </div>
      <div class="stat-card">
        <span class="stat-num">{{ stats.amountYi }}</span>
        <span class="stat-label">在库合同额（亿元）</span>
      </div>
    </div>

    <div class="card">
      <div class="panel-head">
        <span class="panel-title">供应商画像台账（{{ filtered.length }} / {{ rows.length }}）</span>
        <span class="panel-extra">
          <span class="hint">评分由十问评分卡加权汇总，评级与准入、份额分配、授信联动（演示数据）</span>
        </span>
      </div>
      <NDataTable
        class="dt"
        :columns="tableColumns"
        :data="filtered"
        :bordered="false"
        size="small"
        :pagination="false"
        :scroll-x="1360"
        :row-key="(r: SupplierProfile) => r.id"
      >
        <template #empty>
          <NEmpty description="暂无符合条件的供应商" size="small" />
        </template>
      </NDataTable>
    </div>

    <NDrawer v-model:show="detail.show" :width="880" placement="right">
      <NDrawerContent v-if="detail.supplier" closable>
        <div class="d-head">
          <div class="d-name">{{ detail.supplier.name }}</div>
          <div class="d-meta">
            <span class="mono">{{ detail.supplier.code }}</span>
            <NTag size="small" :bordered="false" :type="gradeTagType(detail.supplier.grade)">
              {{ detail.supplier.grade }} · {{ SUPPLIER_GRADE_MAP[detail.supplier.grade] }}
            </NTag>
            <NTag size="small" :bordered="false" type="default">{{ detail.supplier.category }}</NTag>
            <span>
              综合评分
              <b :style="{ color: scoreColor(detail.supplier.totalScore) }">{{ detail.supplier.totalScore }}</b>
            </span>
          </div>
        </div>

        <div class="block">
          <label>画像概览</label>
          <p class="overview">{{ detail.supplier.overview }}</p>
        </div>

        <div v-if="detail.supplier.flags.length" class="flag-box">
          <div class="flag-title">风险标记（{{ detail.supplier.flags.length }}）</div>
          <div class="tag-row">
            <NTag v-for="f in detail.supplier.flags" :key="f" size="small" type="error" :bordered="false">{{ f }}</NTag>
          </div>
        </div>

        <div class="d-grid">
          <div>
            <label>所在地区</label>
            {{ detail.supplier.region }}
          </div>
          <div>
            <label>成立日期</label>
            {{ detail.supplier.established }}
          </div>
          <div>
            <label>注册资本（万元）</label>
            <span class="num">{{ detail.supplier.capitalWan.toLocaleString('zh-CN') }}</span>
          </div>
          <div>
            <label>员工人数</label>
            <span class="num">{{ detail.supplier.employees.toLocaleString('zh-CN') }} 人</span>
          </div>
          <div>
            <label>合作年限</label>
            <span class="num">{{ detail.supplier.cooperateYears }} 年</span>
          </div>
          <div>
            <label>累计合同额（万元）</label>
            <span class="num">{{ detail.supplier.contractAmountWan.toLocaleString('zh-CN') }}</span>
          </div>
          <div>
            <label>订单数</label>
            <span class="num">{{ detail.supplier.orderCount }} 笔</span>
          </div>
          <div>
            <label>准时交付率</label>
            <span class="num">{{ detail.supplier.onTimeRate }}%</span>
          </div>
          <div>
            <label>一次合格率</label>
            <span class="num">{{ detail.supplier.qualityRate }}%</span>
          </div>
          <div>
            <label>涉诉记录</label>
            <span class="num">{{ detail.supplier.lawsuitCount }} 件</span>
          </div>
          <div>
            <label>行政处罚</label>
            <span class="num">{{ detail.supplier.penaltyCount }} 次</span>
          </div>
          <div>
            <label>资质证书</label>
            {{ detail.supplier.certs.length }} 项
          </div>
        </div>

        <div class="block">
          <label>资质与标签</label>
          <div class="tag-row">
            <NTag v-for="c in detail.supplier.certs" :key="c" size="small" type="info" :bordered="false">{{ c }}</NTag>
            <NTag v-for="t in detail.supplier.tags" :key="t" size="small" :bordered="false">{{ t }}</NTag>
          </div>
        </div>

        <div class="block">
          <label>十问评分卡（满分 100，按维度权重加权）</label>
          <NDataTable
            class="dt"
            :columns="questionColumns"
            :data="supplierQuestions"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(r: SupplierQuestion) => r.key"
          >
            <template #empty>
              <NEmpty description="暂无评分项" size="small" />
            </template>
          </NDataTable>
        </div>
      </NDrawerContent>
    </NDrawer>
  </AuditPage>
</template>

<style scoped>
.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 16px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  min-width: 0;
}
.stat-num {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.stat-ok {
  color: var(--pv-success);
}
.stat-err {
  color: var(--pv-error);
}
.stat-warn {
  color: var(--pv-warning);
}
.stat-label {
  font-size: 12px;
  color: var(--pv-muted);
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.w-140 {
  width: 140px;
}
.w-150 {
  width: 150px;
}
.w-280 {
  width: 280px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 12px 16px 16px;
  min-width: 0;
}
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.panel-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-text);
}
.panel-extra {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hint {
  font-size: 11px;
  color: var(--pv-muted);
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
.dt :deep(.mono),
.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  color: var(--pv-muted);
  white-space: nowrap;
}
.dt :deep(.num),
.num {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dt :deep(.cell-stack) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dt :deep(.sub-text),
.sub-text {
  font-size: 11px;
  color: var(--pv-muted);
}
.dt :deep(.q-text) {
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.55;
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
.score-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 130px;
}
.score-num {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.prog {
  flex: 1 1 auto;
  display: flex;
  align-items: center;
  min-width: 60px;
}
.prog-track {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: var(--pv-fill);
  overflow: hidden;
}
.prog-bar {
  height: 100%;
  border-radius: 3px;
  background: var(--pv-primary);
}
.d-head {
  margin-bottom: 12px;
}
.d-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--pv-text);
  line-height: 1.5;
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
.block {
  margin-bottom: 16px;
}
.block > label {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.overview {
  margin: 0;
  font-size: 12px;
  color: var(--pv-text);
  line-height: 1.7;
  padding: 12px 16px;
  background: var(--pv-fill);
  border-radius: var(--pv-radius-sm);
}
.flag-box {
  margin-bottom: 16px;
  padding: 12px 16px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
}
.flag-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--pv-error);
  margin-bottom: 8px;
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
