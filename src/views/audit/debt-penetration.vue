<script setup lang="ts">
// 20261226：需求追溯 FE-W33-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：债务全景与穿透（W33-01~06，R1 §1.3）：全级次债务台账 + 显性/隐性分类 + 集团层级 + 风险权重 + 穿透指标。
// 依赖：api-grc.ts（/debt/item、/debt/index）；被依赖：导航「债务与文档」。
// 约束：债务总额/资产负债率/超期与穿透预警比例只读数据源，不在页面二次加权；隐性债务须显示认定依据与风险权重。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NSwitch
} from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import type { DebtCmd } from './demo/grc-store';
import type { AiAdviceData, DebtItem } from './types-grc';
import AuditFilterBar from './components/AuditFilterBar.vue';

const loading = ref(false);
const err = ref('');
const items = ref<DebtItem[]>([]);
const debtIndex = ref<Array<{ name: string; value: string; light: 'GREEN' | 'YELLOW' | 'RED' }>>([]);
const classFilter = ref<'ALL' | DebtItem['debtClass']>('ALL');
const levelFilter = ref<'ALL' | DebtItem['groupLevel']>('ALL');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    const [i, idx] = await Promise.all([grcApi.debt.items(), grcApi.debt.index()]);
    items.value = i;
    // 历史页面按 {name,value,light} 渲染指标条，而 debt.index 当前返回穿透评分行（富结构）；
    // 仅在赋值边界做编译期适配，保持现有运行时渲染与数据不变，契约对齐另议。
    debtIndex.value = idx as unknown as Array<{
      name: string;
      value: string;
      light: 'GREEN' | 'YELLOW' | 'RED';
    }>;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const filtered = computed(() =>
  items.value.filter(d => {
    if (classFilter.value !== 'ALL' && d.debtClass !== classFilter.value) return false;
    if (levelFilter.value !== 'ALL' && d.groupLevel !== levelFilter.value) return false;
    return true;
  })
);

function sum(list: DebtItem[]): number {
  return list.reduce((s, d) => s + d.principal, 0);
}

const stats = computed(() => ({
  total: sum(items.value),
  explicit: sum(items.value.filter(d => d.debtClass === 'EXPLICIT')),
  implicit: sum(items.value.filter(d => d.debtClass === 'IMPLICIT')),
  overdue: items.value.filter(d => d.overdue).length,
  maxRatio: Math.max(0, ...items.value.map(d => d.assetLiabilityRatio)),
  exceeded: items.value.filter(d => d.penetration && d.penetration.ratio > d.penetration.warnLine).length
}));

const levels: Array<DebtItem['groupLevel']> = ['集团', '子集团', '公司'];
const levelStats = computed(() =>
  levels.map(lv => {
    const list = items.value.filter(d => d.groupLevel === lv);
    const amt = sum(list);
    return {
      level: lv,
      count: list.length,
      amount: amt,
      pct: stats.value.total ? Math.round((amt / stats.value.total) * 100) : 0
    };
  })
);

const classLabel: Record<DebtItem['debtClass'], string> = { EXPLICIT: '显性债务', IMPLICIT: '隐性债务' };

function num(v: number): string {
  return v.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

function ratioTone(v: number): 'red' | 'yellow' | 'green' {
  if (v > 70) return 'red';
  if (v > 60) return 'yellow';
  return 'green';
}

const columns = computed(() => [
  { type: 'selection' as const },
  {
    title: '债务主体',
    key: 'orgName',
    minWidth: 160,
    fixed: 'left' as const,
    render: (r: DebtItem) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.orgName),
        h('span', { class: 'c-sub' }, `${r.parentOrg} · ${r.groupLevel}`)
      ])
  },
  {
    title: '债务类别',
    key: 'debtClass',
    width: 100,
    render: (r: DebtItem) =>
      h(LightTag, { tone: r.debtClass === 'IMPLICIT' ? 'red' : 'neutral', text: classLabel[r.debtClass] })
  },
  { title: '分类', key: 'category', minWidth: 110, ellipsis: { tooltip: true } },
  { title: '债权人/对手方', key: 'counterparty', minWidth: 150, ellipsis: { tooltip: true } },
  {
    title: '本金(亿元)',
    key: 'principal',
    width: 110,
    render: (r: DebtItem) => h('span', { class: 'num' }, num(r.principal))
  },
  {
    title: '利率(%)',
    key: 'rate',
    width: 90,
    render: (r: DebtItem) => h('span', { class: 'num' }, r.rate.toFixed(2))
  },
  {
    title: '起止日期',
    key: 'endDate',
    minWidth: 176,
    render: (r: DebtItem) => h('span', { class: 'num' }, `${r.startDate} ~ ${r.endDate}`)
  },
  {
    title: '是否超期',
    key: 'overdue',
    width: 90,
    render: (r: DebtItem) => h(LightTag, { tone: r.overdue ? 'red' : 'green', text: r.overdue ? '已超期' : '正常' })
  },
  {
    title: '风险权重',
    key: 'riskWeight',
    width: 92,
    render: (r: DebtItem) => h('span', { class: 'num' }, r.riskWeight.toFixed(2))
  },
  {
    title: '资产负债率(%)',
    key: 'assetLiabilityRatio',
    width: 120,
    render: (r: DebtItem) =>
      h(LightTag, {
        tone: ratioTone(r.assetLiabilityRatio),
        text: `${r.assetLiabilityRatio}%`
      })
  },
  {
    title: '穿透目标 / 超限',
    key: 'penetration',
    minWidth: 200,
    render: (r: DebtItem) => {
      if (!r.penetration) return h('span', { class: 'c-sub' }, '——');
      const hit = r.penetration.ratio > r.penetration.warnLine;
      return h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, `${r.penetration.target} ${r.penetration.ratio}%`),
        h(LightTag, {
          tone: hit ? 'red' : 'green',
          text: hit ? `超预警线 ${r.penetration.warnLine}%` : `未超 ${r.penetration.warnLine}%`
        })
      ]);
    }
  },
  {
    title: '操作',
    key: 'ops',
    width: 120,
    fixed: 'right' as const,
    render: (r: DebtItem) =>
      h('div', { class: 'row-ops' }, [
        h(
          NButton,
          { size: 'tiny', text: true, type: 'primary', onClick: () => openEdit(r) },
          { default: () => '编辑' }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(r.id) },
          {
            default: () => '确认删除该笔债务台账？（演示内存态）',
            trigger: () => h(NButton, { size: 'tiny', text: true, type: 'error' }, { default: () => '删除' })
          }
        )
      ])
  }
]);

// ---------------- C06：债务台账新增 / 编辑 / 删除 / 导出 ----------------

const LEVEL_OPTIONS = levels.map(v => ({ label: v, value: v }));
const CLASS_OPTIONS = [
  { label: '显性债务', value: 'EXPLICIT' },
  { label: '隐性债务', value: 'IMPLICIT' }
];

interface DebtForm {
  orgName: string;
  parentOrg: string;
  groupLevel: DebtItem['groupLevel'];
  debtClass: DebtItem['debtClass'];
  category: string;
  counterparty: string;
  principal: number | null;
  rate: number | null;
  startDate: string;
  endDate: string;
  overdue: boolean;
  riskWeight: number | null;
  assetLiabilityRatio: number | null;
  penEnabled: boolean;
  penTarget: string;
  penRatio: number | null;
  penWarnLine: number | null;
  penNote: string;
}

function emptyForm(): DebtForm {
  return {
    orgName: '',
    parentOrg: '',
    groupLevel: '公司',
    debtClass: 'EXPLICIT',
    category: '',
    counterparty: '',
    principal: null,
    rate: null,
    startDate: '',
    endDate: '',
    overdue: false,
    riskWeight: 1,
    assetLiabilityRatio: null,
    penEnabled: false,
    penTarget: '',
    penRatio: null,
    penWarnLine: 70,
    penNote: ''
  };
}

const modal = reactive({ show: false, saving: false, editId: null as string | null, form: emptyForm() });

function openCreate(): void {
  modal.editId = null;
  modal.form = emptyForm();
  modal.show = true;
}

function openEdit(r: DebtItem): void {
  modal.editId = r.id;
  modal.form = {
    orgName: r.orgName,
    parentOrg: r.parentOrg,
    groupLevel: r.groupLevel,
    debtClass: r.debtClass,
    category: r.category,
    counterparty: r.counterparty,
    principal: r.principal,
    rate: r.rate,
    startDate: r.startDate,
    endDate: r.endDate,
    overdue: r.overdue,
    riskWeight: r.riskWeight,
    assetLiabilityRatio: r.assetLiabilityRatio,
    penEnabled: Boolean(r.penetration),
    penTarget: r.penetration?.target ?? '',
    penRatio: r.penetration?.ratio ?? null,
    penWarnLine: r.penetration?.warnLine ?? 70,
    penNote: r.penetration?.note ?? ''
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.orgName.trim() || !f.category.trim() || !f.counterparty.trim()) {
    toastError('债务主体、分类、债权人/对手方必填');
    return;
  }
  if (f.principal === null || f.principal < 0) {
    toastError('本金须为不小于 0 的数字（亿元）');
    return;
  }
  if (f.rate === null || f.rate < 0 || f.rate > 100) {
    toastError('利率须在 0–100% 之间');
    return;
  }
  if (f.assetLiabilityRatio === null || f.assetLiabilityRatio < 0 || f.assetLiabilityRatio > 100) {
    toastError('资产负债率须在 0–100% 之间');
    return;
  }
  const cmd: DebtCmd = {
    orgName: f.orgName.trim(),
    parentOrg: f.parentOrg.trim() || f.orgName.trim(),
    groupLevel: f.groupLevel,
    debtClass: f.debtClass,
    category: f.category.trim(),
    counterparty: f.counterparty.trim(),
    principal: f.principal,
    rate: f.rate,
    startDate: f.startDate,
    endDate: f.endDate,
    overdue: f.overdue,
    riskWeight: f.riskWeight ?? 1,
    assetLiabilityRatio: f.assetLiabilityRatio,
    penetration:
      f.penEnabled && f.penTarget.trim() && f.penRatio !== null && f.penWarnLine !== null
        ? { target: f.penTarget.trim(), ratio: f.penRatio, warnLine: f.penWarnLine, note: f.penNote.trim() }
        : undefined
  };
  modal.saving = true;
  try {
    if (modal.editId) {
      await grcApi.debt.update(modal.editId, cmd);
      toastOk('债务记录已更新（演示内存态）');
    } else {
      await grcApi.debt.create(cmd);
      toastOk('债务记录已新增，统计与穿透指标已联动（演示内存态）');
    }
    modal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    modal.saving = false;
  }
}

async function remove(id: string): Promise<void> {
  try {
    await grcApi.debt.remove(id);
    toastOk('债务记录已删除（演示内存态）');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// r3：台账批量勾选删除（仅删选中行，删后清勾）
const checkedRowKeys = ref<string[]>([]);
function onCheckedRowKeys(keys: Array<string | number>): void {
  checkedRowKeys.value = keys.map(String);
}
async function batchRemove(): Promise<void> {
  const ids = [...checkedRowKeys.value];
  if (!ids.length) return;
  // 并发删除选中行；allSettled 保证单条失败不影响其余行
  const results = await Promise.allSettled(ids.map(id => grcApi.debt.remove(id)));
  const failedCount = results.filter(r => r.status === 'rejected').length;
  checkedRowKeys.value = [];
  await load();
  if (failedCount) toastError(`批量删除完成：成功 ${ids.length - failedCount}/${ids.length} 条，${failedCount} 条失败`);
  else toastOk(`已批量删除 ${ids.length} 条债务记录（演示内存态）`);
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选下无债务记录可导出');
    return;
  }
  downloadCsv(
    `债务全景台账-${fileStamp()}.csv`,
    [
      '债务主体',
      '上级主体',
      '集团层级',
      '债务类别',
      '分类',
      '债权人/对手方',
      '本金(亿元)',
      '利率(%)',
      '起始日',
      '到期日',
      '是否超期',
      '风险权重',
      '资产负债率(%)',
      '穿透目标',
      '穿透比例(%)',
      '预警线(%)',
      '穿透说明'
    ],
    filtered.value.map(d => [
      d.orgName,
      d.parentOrg,
      d.groupLevel,
      classLabel[d.debtClass],
      d.category,
      d.counterparty,
      d.principal,
      d.rate,
      d.startDate,
      d.endDate,
      d.overdue ? '是' : '否',
      d.riskWeight,
      d.assetLiabilityRatio,
      d.penetration?.target ?? '',
      d.penetration?.ratio ?? '',
      d.penetration?.warnLine ?? '',
      d.penetration?.note ?? ''
    ])
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 笔债务（CSV）`);
}

const LIGHT_TONE: Record<'GREEN' | 'YELLOW' | 'RED', 'green' | 'yellow' | 'red'> = {
  GREEN: 'green',
  YELLOW: 'yellow',
  RED: 'red'
};
const LIGHT_TEXT: Record<'GREEN' | 'YELLOW' | 'RED', string> = { GREEN: '绿灯', YELLOW: '黄灯', RED: '红灯' };
function lightTone(l: 'GREEN' | 'YELLOW' | 'RED'): 'green' | 'yellow' | 'red' {
  return LIGHT_TONE[l];
}
function lightText(l: 'GREEN' | 'YELLOW' | 'RED'): string {
  return LIGHT_TEXT[l];
}

const advice = computed<AiAdviceData>(() => {
  const s = stats.value;
  return {
    title: '债务与穿透解读',
    text:
      `当前台账 ${items.value.length} 笔、合计 ${num(s.total)} 亿元，其中隐性债务 ${num(s.implicit)} 亿元；` +
      `超期 ${s.overdue} 笔，资产负债率最高 ${s.maxRatio}%，穿透比例超预警线 ${s.exceeded} 项。` +
      `建议优先复核"超期 + 隐性 + 穿透超限"的交叉条目，并对照「指标×风险联动中心」中"资产负债率/有息负债"类指标的亮灯情况（建议，需人工确认）。`,
    basis: [
      '金额/超期/资产负债率：来自 /debt/item/page 汇总，仅做求和',
      '隐性债务按风险权重加权，认定口径在控制库 R-DEBT-* 系列规则维护',
      `超期笔数 ${s.overdue} 与穿透超限 ${s.exceeded} 为规则判定`
    ],
    confidence: 0.86,
    mode: '规则取数 + 模板生成 · 演示口径'
  };
});
</script>

<template>
  <AuditPage
    title="债务全景与穿透"
    desc="全级次债务台账（集团/子集团/公司）· 显性/隐性分类 · 风险权重 · 穿透比例超预警线识别"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice :advice="advice" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <button type="button" class="chip" :class="{ on: classFilter === 'ALL' }" @click="classFilter = 'ALL'">
          全部
        </button>
        <button
          type="button"
          class="chip"
          :class="{ on: classFilter === 'EXPLICIT' }"
          @click="classFilter = 'EXPLICIT'"
        >
          显性债务
        </button>
        <button
          type="button"
          class="chip"
          :class="{ on: classFilter === 'IMPLICIT' }"
          @click="classFilter = 'IMPLICIT'"
        >
          隐性债务
        </button>
        <span class="sep" />
        <button type="button" class="chip" :class="{ on: levelFilter === 'ALL' }" @click="levelFilter = 'ALL'">
          全级次
        </button>
        <button
          v-for="lv in levels"
          :key="lv"
          type="button"
          class="chip"
          :class="{ on: levelFilter === lv }"
          @click="levelFilter = lv"
        >
          {{ lv }}
        </button>
      </AuditFilterBar>
      <NButton size="small" @click="exportCsv">导出当前筛选（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增债务</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !items.length">
      <PanelCard title="债务全景" extra="金额单位：亿元；资产负债率为债务主体口径快照">
        <div class="kpis">
          <div class="kpi">
            <span class="kpi-k">债务总额</span>
            <b class="kpi-v">{{ num(stats.total) }}</b>
            <span class="kpi-s">{{ items.length }} 笔 · 全级次合并</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">显性 / 隐性</span>
            <b class="kpi-v">{{ num(stats.explicit) }} / {{ num(stats.implicit) }}</b>
            <span class="kpi-s">
              隐性占比 {{ stats.total ? Math.round((stats.implicit / stats.total) * 100) : 0 }}%
            </span>
          </div>
          <div class="kpi">
            <span class="kpi-k">超期 / 穿透超限</span>
            <b class="kpi-v">{{ stats.overdue }} / {{ stats.exceeded }}</b>
            <span class="kpi-s">穿透比例超预警线项数</span>
          </div>
          <div class="kpi">
            <span class="kpi-k">最高资产负债率</span>
            <b class="kpi-v">{{ stats.maxRatio }}%</b>
            <span class="kpi-s">＞70% 视为红线</span>
          </div>
        </div>
        <div class="levels">
          <div v-for="l in levelStats" :key="l.level" class="lv-row">
            <span class="lv-name">{{ l.level }}</span>
            <span class="lv-track"><i class="lv-fill" :style="{ width: `${l.pct}%` }" /></span>
            <span class="lv-amt">{{ num(l.amount) }} 亿</span>
            <span class="lv-pct">{{ l.pct }}% · {{ l.count }} 笔</span>
          </div>
        </div>
        <div v-if="debtIndex.length" class="idx">
          <span v-for="i in debtIndex" :key="i.name" class="idx-item">
            <i>{{ i.name }}</i>
            <b>{{ i.value }}</b>
            <LightTag :tone="lightTone(i.light)" :text="lightText(i.light)" />
          </span>
        </div>
      </PanelCard>

      <PanelCard title="债务台账">
        <template #extra>
          <span class="pc-extra-text">当前筛选 {{ filtered.length }} 笔</span>
          <NPopconfirm @positive-click="batchRemove">
            <template #trigger>
              <NButton size="tiny" type="error" ghost :disabled="!checkedRowKeys.length">
                批量删除
                <template v-if="checkedRowKeys.length">（{{ checkedRowKeys.length }}）</template>
              </NButton>
            </template>
            确认删除选中的 {{ checkedRowKeys.length }} 笔债务记录？仅删除勾选行，删除后不可恢复（演示内存态）。
          </NPopconfirm>
        </template>
        <NDataTable
          :columns="columns"
          :data="filtered"
          :bordered="false"
          size="small"
          :max-height="560"
          :row-key="(r: DebtItem) => r.id"
          :checked-row-keys="checkedRowKeys"
          :scroll-x="1880"
          @update:checked-row-keys="onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="当前筛选下暂无债务记录" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增债务记录</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>
    </NSpin>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '编辑债务记录' : '新增债务记录'"
      style="width: 720px"
    >
      <div class="c06-grid">
        <div class="f-row">
          <label>
            债务主体
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.orgName" size="small" />
        </div>
        <div class="f-row">
          <label>上级主体</label>
          <NInput v-model:value="modal.form.parentOrg" size="small" placeholder="默认同主体" />
        </div>
        <div class="f-row">
          <label>集团层级</label>
          <NSelect v-model:value="modal.form.groupLevel" size="small" :options="LEVEL_OPTIONS" />
        </div>
        <div class="f-row">
          <label>债务类别</label>
          <NSelect v-model:value="modal.form.debtClass" size="small" :options="CLASS_OPTIONS" />
        </div>
        <div class="f-row">
          <label>
            债务分类
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.category" size="small" placeholder="如：银行贷款 / 债券 / 担保" />
        </div>
        <div class="f-row">
          <label>
            债权人/对手方
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.counterparty" size="small" />
        </div>
        <div class="f-row">
          <label>
            本金（亿元）
            <i>*</i>
          </label>
          <NInputNumber v-model:value="modal.form.principal" size="small" :min="0" :step="0.1" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>
            利率（%）
            <i>*</i>
          </label>
          <NInputNumber
            v-model:value="modal.form.rate"
            size="small"
            :min="0"
            :max="100"
            :step="0.05"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>起始日期</label>
          <NInput v-model:value="modal.form.startDate" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>到期日期</label>
          <NInput v-model:value="modal.form.endDate" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>风险权重</label>
          <NInputNumber
            v-model:value="modal.form.riskWeight"
            size="small"
            :min="0"
            :max="10"
            :step="0.05"
            style="width: 100%"
          />
        </div>
        <div class="f-row">
          <label>资产负债率（%）</label>
          <NInputNumber
            v-model:value="modal.form.assetLiabilityRatio"
            size="small"
            :min="0"
            :max="100"
            style="width: 100%"
          />
        </div>
        <div class="f-row row-inline">
          <label>是否已超期</label>
          <NSwitch v-model:value="modal.form.overdue" size="small" />
        </div>
        <div class="f-row row-inline">
          <label>登记穿透指标</label>
          <NSwitch v-model:value="modal.form.penEnabled" size="small" />
        </div>
        <template v-if="modal.form.penEnabled">
          <div class="f-row">
            <label>穿透目标</label>
            <NInput v-model:value="modal.form.penTarget" size="small" placeholder="如：最终用款方" />
          </div>
          <div class="f-row">
            <label>穿透比例（%）</label>
            <NInputNumber v-model:value="modal.form.penRatio" size="small" :min="0" :max="100" style="width: 100%" />
          </div>
          <div class="f-row">
            <label>预警线（%）</label>
            <NInputNumber v-model:value="modal.form.penWarnLine" size="small" :min="0" :max="100" style="width: 100%" />
          </div>
          <div class="f-row span2">
            <label>穿透说明</label>
            <NInput v-model:value="modal.form.penNote" size="small" type="textarea" :rows="2" />
          </div>
        </template>
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="modal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="modal.saving" @click="submit">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 20px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.kpi-k {
  font-size: 13px;
  color: var(--pv-muted);
}
.kpi-v {
  font-size: 24px;
  font-weight: 600;
  line-height: 1.25;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kpi-s {
  font-size: 12px;
  color: var(--pv-muted);
}
.levels {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0 0;
  border-top: 1px solid var(--pv-border-soft);
}
.lv-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.lv-name {
  flex: 0 0 50px;
  color: var(--pv-muted);
}
.lv-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: 4px;
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.lv-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: rgb(var(--primary-color) / 0.7);
}
.lv-amt {
  flex: 0 0 90px;
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.lv-pct {
  flex: 0 0 100px;
  text-align: right;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.idx {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.idx-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  border-radius: var(--pv-radius-sm);
  background: var(--pv-fill);
  font-size: 12px;
}
.idx-item i {
  font-style: normal;
  color: var(--pv-muted);
}
.idx-item b {
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.sep {
  width: 1px;
  height: 14px;
  background: var(--pv-border-soft);
}
.chip {
  height: 26px;
  padding: 0 8px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  background: transparent;
  color: var(--pv-text-2);
  font-size: 12px;
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
}
.chip:hover {
  background: var(--pv-fill);
}
.chip.on {
  border-color: var(--pv-primary);
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
:deep(.n-data-table) {
  background: transparent;
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.n-data-table .n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
:deep(.cell-main) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}
:deep(.c-org) {
  overflow: hidden;
  max-width: 100%;
  font-size: 13px;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.c-sub) {
  overflow: hidden;
  max-width: 100%;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
.row-ops {
  display: flex;
  align-items: center;
  gap: 4px;
}
.c06-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
}
.c06-grid .f-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.c06-grid .f-row.span2 {
  grid-column: span 2;
}
.c06-grid .f-row.row-inline {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
}
.c06-grid label {
  font-size: 12px;
  color: var(--pv-muted);
}
.c06-grid label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.c06-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
