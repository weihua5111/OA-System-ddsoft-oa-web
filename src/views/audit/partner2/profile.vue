<script setup lang="ts">
// 20261226：FE-AUDIT-104 供应商十问画像（FE-W32-03 供应商画像与准入评价）。
// 十问评分卡覆盖资质合规、财务稳健、履约能力、质量体系、安全环保、供应保障、价格竞争、
// 技术创新、合规廉洁、ESG 责任；画像概览含工商/合作/履约/涉诉处罚/资质标签与风险标记。
// 演示数据来自 demo/ext/fe-audit-101-114.ts，支持筛选、统计、详情抽屉（本地演示态）。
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
import PageAiAdvice from '../components/PageAiAdvice.vue';
import { toastError, toastOk } from '../feedback';
import { downloadCsv, fileStamp } from '../demo/ext/depth-C07';
import AuditFilterBar from '../components/AuditFilterBar.vue';
import {
  SUPPLIER_GRADE_MAP,
  type SupplierProfile,
  type SupplierQuestion,
  supplierProfiles,
  supplierQuestions
} from '../demo/ext/fe-audit-101-114';

defineOptions({ name: 'AuditPartner2Profile' });

function cloneSupplier(s: SupplierProfile): SupplierProfile {
  return { ...s, certs: [...s.certs], tags: [...s.tags], flags: [...s.flags], answers: { ...s.answers } };
}

const rows = ref<SupplierProfile[]>(supplierProfiles.map(cloneSupplier));
const loading = ref(false);

// 演示数据为本地种子克隆；loadAll 保留与后端加载一致的 loading 边界，api 壳切换后可直接替换为请求
async function loadAll(): Promise<void> {
  loading.value = true;
  try {
    await Promise.resolve();
    rows.value = supplierProfiles.map(cloneSupplier);
  } finally {
    loading.value = false;
  }
}
onMounted(loadAll);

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

// ---------------- C07：评分重算 / 标签维护 / CRUD / 导出（页面本地态） ----------------

function gradeOf(score: number): SupplierProfile['grade'] {
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  return 'D';
}

function recalcScore(s: SupplierProfile): void {
  const weighted = supplierQuestions.reduce((sum, q) => sum + (Number(s.answers[q.key]) || 0) * q.weight, 0);
  s.totalScore = Math.round(weighted / 100);
  s.grade = gradeOf(s.totalScore);
}

// ---------------- 画像抽屉（声明前置，供评分/标签维护函数使用） ----------------

const detail = reactive({ show: false, supplier: null as SupplierProfile | null });

function updateAnswer(key: string, value: number | null): void {
  const s = detail.supplier;
  if (!s) return;
  s.answers[key] = Math.max(0, Math.min(100, Number(value) || 0));
  recalcScore(s);
}

const arrayInput = reactive({ flag: '', tag: '', cert: '' });

function addArrayItem(key: 'flags' | 'tags' | 'certs'): void {
  const s = detail.supplier;
  if (!s) return;
  let inputKey: 'flag' | 'tag' | 'cert' = 'flag';
  if (key === 'tags') inputKey = 'tag';
  if (key === 'certs') inputKey = 'cert';
  const value = arrayInput[inputKey].trim();
  if (!value) {
    toastError('请输入内容后再添加');
    return;
  }
  if (s[key].includes(value)) {
    toastError('该条目已存在');
    return;
  }
  s[key].push(value);
  arrayInput[inputKey] = '';
  toastOk('已添加（仅当前演示会话）');
}

function removeArrayItem(key: 'flags' | 'tags' | 'certs', item: string): void {
  const s = detail.supplier;
  if (!s) return;
  s[key] = s[key].filter(x => x !== item);
}

const supplierModal = reactive({
  show: false,
  saving: false,
  editingId: null as string | null,
  form: {
    code: '',
    name: '',
    category: '',
    region: '',
    established: '',
    capitalWan: 0,
    employees: 0,
    cooperateYears: 0,
    contractAmountWan: 0,
    orderCount: 0,
    onTimeRate: 0,
    qualityRate: 0,
    lawsuitCount: 0,
    penaltyCount: 0,
    overview: ''
  }
});

function openCreate(): void {
  supplierModal.editingId = null;
  supplierModal.form = {
    code: `SUP-2026-${String(rows.value.length + 1).padStart(3, '0')}`,
    name: '',
    category: '',
    region: '',
    established: '',
    capitalWan: 0,
    employees: 0,
    cooperateYears: 0,
    contractAmountWan: 0,
    orderCount: 0,
    onTimeRate: 90,
    qualityRate: 95,
    lawsuitCount: 0,
    penaltyCount: 0,
    overview: ''
  };
  supplierModal.show = true;
}

function openEdit(s: SupplierProfile): void {
  supplierModal.editingId = s.id;
  supplierModal.form = {
    code: s.code,
    name: s.name,
    category: s.category,
    region: s.region,
    established: s.established,
    capitalWan: s.capitalWan,
    employees: s.employees,
    cooperateYears: s.cooperateYears,
    contractAmountWan: s.contractAmountWan,
    orderCount: s.orderCount,
    onTimeRate: s.onTimeRate,
    qualityRate: s.qualityRate,
    lawsuitCount: s.lawsuitCount,
    penaltyCount: s.penaltyCount,
    overview: s.overview
  };
  supplierModal.show = true;
}

function submitSupplier(): void {
  const f = supplierModal.form;
  if (!f.code.trim() || !f.name.trim() || !f.category.trim()) {
    toastError('编号、名称、类别为必填项');
    return;
  }
  if (supplierModal.editingId) {
    const s = rows.value.find(x => x.id === supplierModal.editingId);
    if (!s) {
      toastError('供应商不存在');
      return;
    }
    Object.assign(s, { ...f, code: f.code.trim(), name: f.name.trim(), category: f.category.trim() });
    toastOk('供应商画像已更新（演示内存态）');
  } else {
    const answers: Record<string, number> = {};
    supplierQuestions.forEach(q => {
      answers[q.key] = 80;
    });
    const item: SupplierProfile = {
      id: `local-sup-${Date.now().toString(36)}`,
      ...f,
      code: f.code.trim(),
      name: f.name.trim(),
      category: f.category.trim(),
      grade: 'B',
      totalScore: 80,
      certs: [],
      tags: [],
      flags: [],
      answers
    };
    recalcScore(item);
    rows.value.unshift(item);
    toastOk('供应商已新增，可在画像抽屉中维护十问评分与标签');
  }
  supplierModal.show = false;
}

function removeSupplier(s: SupplierProfile): void {
  rows.value = rows.value.filter(x => x.id !== s.id);
  if (detail.supplier?.id === s.id) detail.show = false;
  toastOk('供应商已删除（演示内存态，刷新后复位）');
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选结果为空，无可导出供应商');
    return;
  }
  downloadCsv(
    `供应商十问画像_${fileStamp()}.csv`,
    [
      '编号',
      '名称',
      '类别',
      '地区',
      '评级',
      '综合评分',
      '合作年限',
      '合同额(万元)',
      '订单数',
      '准时率%',
      '合格率%',
      '涉诉',
      '处罚',
      '风险标记',
      '标签'
    ],
    filtered.value.map(s => [
      s.code,
      s.name,
      s.category,
      s.region,
      s.grade,
      s.totalScore,
      s.cooperateYears,
      s.contractAmountWan,
      s.orderCount,
      s.onTimeRate,
      s.qualityRate,
      s.lawsuitCount,
      s.penaltyCount,
      s.flags.join('；'),
      s.tags.join('；')
    ])
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 家供应商（CSV）`);
}

// ---------------- 画像抽屉 ----------------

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
    width: 180,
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
  },
  {
    title: '评分维护',
    key: 'edit',
    width: 130,
    render: (r: SupplierQuestion) => {
      const s = detail.supplier;
      if (!s) return null;
      return h(NInputNumber, {
        value: s.answers[r.key] ?? 0,
        size: 'tiny',
        min: 0,
        max: 100,
        style: 'width: 110px',
        'onUpdate:value': (v: number | null) => updateAnswer(r.key, v)
      });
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
    width: 170,
    fixed: 'right' as const,
    render: (r: SupplierProfile) =>
      h('div', { class: 'ops' }, [
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openDetail(r) }, () => '画像'),
        h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openEdit(r) }, () => '编辑'),
        h(
          NPopconfirm,
          { onPositiveClick: () => removeSupplier(r) },
          {
            trigger: () => h(NButton, { text: true, type: 'error', size: 'tiny' }, () => '删除'),
            default: () => `确认删除供应商「${r.name}」？仅影响当前演示会话。`
          }
        )
      ])
  }
];
</script>

<template>
  <AuditPage
    title="供应商十问画像"
    desc="FE-W32-03 供应商画像与准入评价：以十问评分卡量化资质、财务、履约、质量、安全环保、供应保障、价格、创新、廉洁与 ESG，形成分级画像与风险标记"
  >
    <PageAiAdvice page-key="partner2/profile" />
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
      <NButton size="small" @click="exportCsv">导出 CSV</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增供应商</NButton>
    </template>

    <NSpin :show="loading">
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
            <span class="hint">评分由十问评分卡加权汇总，评级与准入、份额分配、授信联动（演示数据，可维护）</span>
            <NButton size="tiny" type="primary" ghost @click="openCreate">新增</NButton>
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
            <NEmpty description="暂无符合条件的供应商" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增供应商</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </div>
    </NSpin>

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

        <div class="flag-box">
          <div class="flag-title">风险标记（{{ detail.supplier.flags.length }}）</div>
          <div class="tag-row">
            <NTag
              v-for="f in detail.supplier.flags"
              :key="f"
              size="small"
              type="error"
              :bordered="false"
              closable
              @close="removeArrayItem('flags', f)"
            >
              {{ f }}
            </NTag>
            <span v-if="!detail.supplier.flags.length" class="sub-text">暂无风险标记，可在下方添加</span>
          </div>
          <div class="add-line">
            <NInput
              v-model:value="arrayInput.flag"
              size="tiny"
              placeholder="新增风险标记，如：交付延迟"
              @keyup.enter="addArrayItem('flags')"
            />
            <NButton size="tiny" type="error" ghost @click="addArrayItem('flags')">添加标记</NButton>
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
          <label>资质证书（{{ detail.supplier.certs.length }}）</label>
          <div class="tag-row">
            <NTag
              v-for="c in detail.supplier.certs"
              :key="c"
              size="small"
              type="info"
              :bordered="false"
              closable
              @close="removeArrayItem('certs', c)"
            >
              {{ c }}
            </NTag>
            <span v-if="!detail.supplier.certs.length" class="sub-text">暂无资质证书</span>
          </div>
          <div class="add-line">
            <NInput
              v-model:value="arrayInput.cert"
              size="tiny"
              placeholder="新增资质证书名称"
              @keyup.enter="addArrayItem('certs')"
            />
            <NButton size="tiny" type="primary" ghost @click="addArrayItem('certs')">添加资质</NButton>
          </div>
        </div>

        <div class="block">
          <label>供应商标签（{{ detail.supplier.tags.length }}）</label>
          <div class="tag-row">
            <NTag
              v-for="t in detail.supplier.tags"
              :key="t"
              size="small"
              :bordered="false"
              closable
              @close="removeArrayItem('tags', t)"
            >
              {{ t }}
            </NTag>
            <span v-if="!detail.supplier.tags.length" class="sub-text">暂无标签</span>
          </div>
          <div class="add-line">
            <NInput
              v-model:value="arrayInput.tag"
              size="tiny"
              placeholder="新增标签，如：战略供应商"
              @keyup.enter="addArrayItem('tags')"
            />
            <NButton size="tiny" type="primary" ghost @click="addArrayItem('tags')">添加标签</NButton>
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
          <div class="score-tip">
            调整右侧评分后综合分与评级按十问权重（合计 100）实时重算：A≥85、B≥70、C≥60、D&lt;60。
          </div>
        </div>

        <template #footer>
          <div class="d-foot">
            <NButton size="small" @click="detail.show = false">关闭</NButton>
            <NButton size="small" type="primary" ghost @click="openEdit(detail.supplier)">编辑基础信息</NButton>
            <NPopconfirm @positive-click="removeSupplier(detail.supplier)">
              <template #trigger>
                <NButton size="small" type="error" ghost>删除供应商</NButton>
              </template>
              删除后仅影响当前演示会话，确认继续？
            </NPopconfirm>
          </div>
        </template>
      </NDrawerContent>
    </NDrawer>

    <!-- 新增 / 编辑供应商 -->
    <NModal
      v-model:show="supplierModal.show"
      preset="card"
      :title="supplierModal.editingId ? '编辑供应商画像' : '新增供应商画像'"
      style="width: 720px"
    >
      <div class="form-grid">
        <div class="f-row">
          <label>
            <i>*</i>
            编号
          </label>
          <NInput v-model:value="supplierModal.form.code" size="small" />
        </div>
        <div class="f-row">
          <label>
            <i>*</i>
            类别
          </label>
          <NInput v-model:value="supplierModal.form.category" size="small" placeholder="如：工程施工 / 能源物资" />
        </div>
        <div class="f-row span2">
          <label>
            <i>*</i>
            名称
          </label>
          <NInput v-model:value="supplierModal.form.name" size="small" maxlength="80" />
        </div>
        <div class="f-row">
          <label>地区</label>
          <NInput v-model:value="supplierModal.form.region" size="small" />
        </div>
        <div class="f-row">
          <label>成立日期</label>
          <NInput v-model:value="supplierModal.form.established" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>注册资本(万元)</label>
          <NInputNumber v-model:value="supplierModal.form.capitalWan" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>员工人数</label>
          <NInputNumber v-model:value="supplierModal.form.employees" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>合作年限</label>
          <NInputNumber v-model:value="supplierModal.form.cooperateYears" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>合同额(万元)</label>
          <NInputNumber
            v-model:value="supplierModal.form.contractAmountWan"
            size="small"
            :min="0"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>订单数</label>
          <NInputNumber v-model:value="supplierModal.form.orderCount" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>准时率%</label>
          <NInputNumber
            v-model:value="supplierModal.form.onTimeRate"
            size="small"
            :min="0"
            :max="100"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>合格率%</label>
          <NInputNumber
            v-model:value="supplierModal.form.qualityRate"
            size="small"
            :min="0"
            :max="100"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>涉诉(件)</label>
          <NInputNumber v-model:value="supplierModal.form.lawsuitCount" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>处罚(次)</label>
          <NInputNumber v-model:value="supplierModal.form.penaltyCount" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row span2">
          <label>画像概述</label>
          <NInput v-model:value="supplierModal.form.overview" type="textarea" size="small" :rows="3" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="supplierModal.show = false">取消</NButton>
          <NButton size="small" type="primary" @click="submitSupplier">保存</NButton>
        </div>
      </template>
    </NModal>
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
.add-line {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.score-tip {
  margin-top: 8px;
  font-size: 11px;
  color: var(--pv-muted);
  line-height: 1.6;
}
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  gap: 6px;
  white-space: nowrap;
}
.d-foot {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 16px;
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
@media (max-width: 1280px) {
  .d-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
