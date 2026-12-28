<script setup lang="ts">
// 20261226：需求追溯 FE-W34-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261226：需求追溯 FE-W29-05（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：合作伙伴信用风险（W34-01~05，R3 slide 20–24）：六维评分、信用等级、额度管控、同业对标、风险传染与报告流程。
// 依赖：api-grc.ts（/partner2/rating）；被依赖：导航「生态与量化」。
// 约束：等级/超限/名单动作状态由规则结果给出，页面只展示；风险传染概率为模型建议值并单独标注置信/口径。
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
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadCsv, fileStamp } from './demo/ext/depth-C06';
import type { PartnerCmd } from './demo/grc-store';
import type { AiAdviceData, PartnerCredit } from './types-grc';
import AuditFilterBar from './components/AuditFilterBar.vue';

const loading = ref(false);
const err = ref('');
const list = ref<PartnerCredit[]>([]);
const activeId = ref('');
const gradeFilter = ref('ALL');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    list.value = await grcApi.partner.list();
    if (!activeId.value && list.value.length) activeId.value = list.value[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const grades = computed(() => Array.from(new Set(list.value.map(p => p.grade))));
const filtered = computed(() =>
  gradeFilter.value === 'ALL' ? list.value : list.value.filter(p => p.grade === gradeFilter.value)
);
const cur = computed(() => list.value.find(p => p.id === activeId.value) || list.value[0]);

function gradeTone(g: string): 'green' | 'yellow' | 'red' | 'info' {
  if (g.startsWith('A')) return 'green';
  if (g.startsWith('B')) return 'info';
  if (g.startsWith('C')) return 'yellow';
  return 'red';
}
function gradeText(g: string): string {
  return `${g} 级`;
}

const quotaPct = computed(() => {
  const p = cur.value;
  if (!p || !p.limit) return { used: 0, transit: 0, free: 100 };
  const u = Math.round((p.used / p.limit) * 100);
  const t = Math.round((p.inTransit / p.limit) * 100);
  return { used: u, transit: t, free: Math.max(0, 100 - u - t) };
});

const columns = computed(() => [
  { type: 'selection' as const },
  {
    title: '合作伙伴',
    key: 'name',
    minWidth: 200,
    render: (r: PartnerCredit) =>
      h('div', { class: 'cell-main' }, [
        h('span', { class: 'c-org' }, r.name),
        h('span', { class: 'c-sub' }, `${r.industry} · ${r.orgScale}`)
      ])
  },
  {
    title: '信用等级',
    key: 'grade',
    width: 100,
    render: (r: PartnerCredit) => h(LightTag, { tone: gradeTone(r.grade), text: r.grade })
  },
  {
    title: '总分',
    key: 'totalScore',
    width: 120,
    render: (r: PartnerCredit) => h(RiskBar, { value: r.totalScore, tip: `总分 ${r.totalScore}` })
  },
  { title: '评分有效期', key: 'validTo', width: 110 },
  {
    title: '授信额度(万元)',
    key: 'limit',
    width: 120,
    render: (r: PartnerCredit) => h('span', { class: 'num' }, r.limit.toLocaleString())
  },
  {
    title: '已用 / 在途',
    key: 'used',
    width: 130,
    render: (r: PartnerCredit) =>
      h('span', { class: 'num' }, `${r.used.toLocaleString()} / ${r.inTransit.toLocaleString()}`)
  },
  {
    title: '是否超限',
    key: 'exceeded',
    width: 96,
    render: (r: PartnerCredit) =>
      h(LightTag, { tone: r.exceeded ? 'red' : 'green', text: r.exceeded ? '超限' : '正常' })
  },
  { title: '名单动作状态', key: 'actionStatus', minWidth: 150, ellipsis: { tooltip: true } },
  { title: '报告类型', key: 'reportType', width: 84 },
  {
    title: '操作',
    key: 'ops',
    width: 110,
    fixed: 'right' as const,
    render: (r: PartnerCredit) =>
      h('div', { class: 'row-ops', onClick: (e: Event) => e.stopPropagation() }, [
        h(
          NButton,
          { size: 'tiny', text: true, type: 'primary', onClick: () => openEdit(r) },
          { default: () => '编辑' }
        ),
        h(
          NPopconfirm,
          { onPositiveClick: () => remove(r.id) },
          {
            default: () => '确认删除该合作方评级？（演示内存态）',
            trigger: () => h(NButton, { size: 'tiny', text: true, type: 'error' }, { default: () => '删除' })
          }
        )
      ])
  }
]);

// ---------------- C06：合作方评级新增 / 编辑 / 删除 / 步骤推进 / 导出 ----------------

const GRADE_OPTIONS = ['AAA', 'AA', 'A', 'BBB', 'BB', 'B', 'CCC', 'CC', 'C'].map(v => ({ label: v, value: v }));
const REPORT_TYPE_OPTIONS = ['定期', '触发式'].map(v => ({ label: v, value: v }));

interface PartnerForm {
  name: string;
  industry: string;
  orgScale: string;
  totalScore: number | null;
  grade: string;
  validTo: string;
  limit: number | null;
  used: number | null;
  inTransit: number | null;
  exceeded: boolean;
  actionStatus: string;
  reportType: string;
  reportPeriod: string;
}

function emptyForm(): PartnerForm {
  return {
    name: '',
    industry: '',
    orgScale: '中型',
    totalScore: 72,
    grade: 'BBB',
    validTo: '2027-12-31',
    limit: 0,
    used: 0,
    inTransit: 0,
    exceeded: false,
    actionStatus: '正常合作',
    reportType: '定期',
    reportPeriod: '2026 年度'
  };
}

const modal = reactive({ show: false, saving: false, editId: null as string | null, form: emptyForm() });

function openCreate(): void {
  modal.editId = null;
  modal.form = emptyForm();
  modal.show = true;
}

function openEdit(r: PartnerCredit): void {
  modal.editId = r.id;
  modal.form = {
    name: r.name,
    industry: r.industry,
    orgScale: r.orgScale,
    totalScore: r.totalScore,
    grade: r.grade,
    validTo: r.validTo,
    limit: r.limit,
    used: r.used,
    inTransit: r.inTransit,
    exceeded: r.exceeded,
    actionStatus: r.actionStatus,
    reportType: r.reportType,
    reportPeriod: r.reportPeriod
  };
  modal.show = true;
}

async function submit(): Promise<void> {
  const f = modal.form;
  if (!f.name.trim()) {
    toastError('合作方名称必填');
    return;
  }
  if (f.totalScore === null || f.totalScore < 0 || f.totalScore > 100) {
    toastError('总分须在 0–100 之间');
    return;
  }
  if (f.limit === null || f.limit < 0 || f.used === null || f.used < 0 || f.inTransit === null || f.inTransit < 0) {
    toastError('额度与占用须为不小于 0 的数字（万元）');
    return;
  }
  const exceeded = f.limit > 0 && f.used + f.inTransit > f.limit;
  // NSelect 选项固定为「定期 / 触发式」，提交前再收敛一次联合类型，避免表单 string 宽化
  const reportType: PartnerCmd['reportType'] = f.reportType === '触发式' ? '触发式' : '定期';
  const cmd: PartnerCmd = {
    name: f.name.trim(),
    industry: f.industry.trim() || '—',
    orgScale: f.orgScale,
    totalScore: f.totalScore,
    grade: f.grade,
    validTo: f.validTo,
    limit: f.limit,
    used: f.used,
    inTransit: f.inTransit,
    exceeded,
    actionStatus: f.actionStatus.trim() || (exceeded ? '超限管控' : '正常合作'),
    reportType,
    reportPeriod: f.reportPeriod
  };
  modal.saving = true;
  try {
    if (modal.editId) {
      await grcApi.partner.update(modal.editId, cmd);
      toastOk('评级与额度信息已更新（演示内存态）');
    } else {
      await grcApi.partner.create(cmd);
      toastOk('合作方评级已新增，评分卡/报告流程使用演示默认值（演示内存态）');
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
    await grcApi.partner.remove(id);
    toastOk('合作方评级已删除（演示内存态）');
    if (activeId.value === id) activeId.value = '';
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
  const results = await Promise.allSettled(ids.map(id => grcApi.partner.remove(id)));
  const failedCount = results.filter(r => r.status === 'rejected').length;
  checkedRowKeys.value = [];
  if (activeId.value && ids.includes(activeId.value)) activeId.value = '';
  await load();
  if (failedCount) toastError(`批量删除完成：成功 ${ids.length - failedCount}/${ids.length} 家，${failedCount} 家失败`);
  else toastOk(`已批量删除 ${ids.length} 家合作方评级（演示内存态）`);
}

async function advanceStep(p: PartnerCredit): Promise<void> {
  try {
    await grcApi.partner.advanceStep(p.id);
    toastOk(`「${p.name}」报告流程已推进到下一环节（演示内存态）`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

function exportCsv(): void {
  if (!filtered.value.length) {
    toastError('当前筛选下无合作方可导出');
    return;
  }
  downloadCsv(
    `合作伙伴信用评级-${fileStamp()}.csv`,
    [
      '合作方',
      '行业',
      '规模',
      '等级',
      '总分',
      '有效期至',
      '授信额度(万元)',
      '已用',
      '在途',
      '是否超限',
      '名单动作',
      '报告类型',
      '报告周期',
      '传染概率'
    ],
    filtered.value.map(p => [
      p.name,
      p.industry,
      p.orgScale,
      p.grade,
      p.totalScore,
      p.validTo,
      p.limit,
      p.used,
      p.inTransit,
      p.exceeded ? '超限' : '正常',
      p.actionStatus,
      p.reportType,
      p.reportPeriod,
      `${Math.round(p.contagion.prob * 100)}%`
    ])
  );
  toastOk(`已按当前等级筛选导出 ${filtered.value.length} 家合作方（CSV）`);
}

function selectRow(row: PartnerCredit): void {
  activeId.value = row.id;
}

function rowProps(row: PartnerCredit) {
  return {
    class: ['click-row', { 'row-on': cur.value && row.id === cur.value.id }],
    onClick: (e: MouseEvent) => {
      // 点击勾选框/选择列时不触发详情选中
      const target = e.target as HTMLElement | null;
      if (target?.closest('.n-checkbox, .n-data-table-td--selection')) return;
      selectRow(row);
    }
  };
}

const advice = computed<AiAdviceData | null>(() => {
  const p = cur.value;
  if (!p) return null;
  const usedPct = Math.round(((p.used + p.inTransit) / p.limit) * 100);
  return {
    title: `${p.name} 信用解读`,
    text:
      `信用等级 ${p.grade}（总分 ${p.totalScore}），额度已用+在途占比 ${usedPct}%，${p.exceeded ? '已触发超限管控' : '未超限'}；` +
      `风险传染模型给出 ${Math.round(p.contagion.prob * 100)}% 概率（${p.contagion.horizon}），主要因子：${p.contagion.factors.join('、')}。` +
      `建议按「${p.reportType}」报告节奏复核评级，若为触发式报告请确认触发条件是否持续（建议，需人工确认）。`,
    basis: [
      '六维加权得分：W34-01 评分卡（权重在模型配置中维护）',
      '额度占用采用额度池扣减+在途占用（并发申请须过同池校验）',
      '传染概率为模型输出（建议态），不直接驱动名单动作'
    ],
    confidence: 0.84,
    mode: '规则评分 + 模型建议 · 演示口径'
  };
});
</script>

<template>
  <AuditPage
    title="合作伙伴信用风险"
    desc="六维评分 · 信用等级 · 授信额度（已用/在途/超限）· 同业对标 · 风险传染 · 定期与触发式报告"
  >
    <!-- 20261227-chenweihua：AI 解读统一放在页面内容最上方，与其它审计页位置一致 -->
    <AiAdvice v-if="advice" :advice="advice" />
    <template #actions>
      <!-- 20261226-chenweihua：筛选区并入页头操作区，与标题、操作按钮同一行 -->
      <AuditFilterBar>
        <button type="button" class="chip" :class="{ on: gradeFilter === 'ALL' }" @click="gradeFilter = 'ALL'">
          全部
        </button>
        <button
          v-for="g in grades"
          :key="g"
          type="button"
          class="chip"
          :class="{ on: gradeFilter === g }"
          @click="gradeFilter = g"
        >
          {{ g }} 级
        </button>
      </AuditFilterBar>
      <NButton size="small" @click="exportCsv">导出当前筛选（CSV）</NButton>
      <NButton size="small" type="primary" @click="openCreate">新增合作方</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !list.length">
      <PanelCard title="合作伙伴信用评级">
        <template #extra>
          <span class="pc-extra-text">共 {{ filtered.length }} 家 · 有效期内评级可复用，触发条件命中时立即重评</span>
          <NPopconfirm @positive-click="batchRemove">
            <template #trigger>
              <NButton size="tiny" type="error" ghost :disabled="!checkedRowKeys.length">
                批量删除
                <template v-if="checkedRowKeys.length">（{{ checkedRowKeys.length }}）</template>
              </NButton>
            </template>
            确认删除选中的 {{ checkedRowKeys.length }} 家合作方评级？仅删除勾选行，删除后不可恢复（演示内存态）。
          </NPopconfirm>
        </template>
        <NDataTable
          :columns="columns"
          :data="filtered"
          :bordered="false"
          size="small"
          :max-height="560"
          :row-key="(r: PartnerCredit) => r.id"
          :row-props="rowProps"
          :checked-row-keys="checkedRowKeys"
          :scroll-x="1320"
          @update:checked-row-keys="onCheckedRowKeys"
        >
          <template #empty>
            <NEmpty description="当前筛选下暂无合作方" size="small">
              <template #extra>
                <NButton size="small" type="primary" @click="openCreate">新增合作方评级</NButton>
              </template>
            </NEmpty>
          </template>
        </NDataTable>
      </PanelCard>

      <div v-if="cur" class="layout">
        <div class="col">
          <PanelCard
            title="六维评分"
            :extra="`评分有效期至 ${cur.validTo} · 报告类型 ${cur.reportType}（${cur.reportPeriod}）`"
          >
            <div class="dims">
              <div v-for="d in cur.dims" :key="d.name" class="dim">
                <span class="dim-k">{{ d.name }}</span>
                <span class="dim-bar"><RiskBar :value="d.score" /></span>
                <span class="dim-w">权重 {{ d.weight }}%</span>
              </div>
            </div>
            <div class="total-row">
              <span class="total-k">加权总分</span>
              <b class="total-v">{{ cur.totalScore }}</b>
              <LightTag :tone="gradeTone(cur.grade)" :text="gradeText(cur.grade)" />
              <span class="total-note">
                等级划分（9 级评分卡）：AAA ≥90 / AA 80–89 / A 70–79 / BBB 60–69 / B 50–59 / CCC
                ＜50（阈值在模型配置中维护）
              </span>
            </div>
          </PanelCard>

          <PanelCard title="授信额度与名单动作">
            <template #extra>
              <span class="pc-extra-text">额度 {{ cur.limit.toLocaleString() }} 万元</span>
              <NButton size="tiny" type="primary" secondary @click="openEdit(cur)">维护评级/额度</NButton>
            </template>
            <div class="quota">
              <div class="q-bar">
                <span class="q-used" :style="{ width: `${quotaPct.used}%` }" :title="`已用 ${quotaPct.used}%`" />
                <span
                  class="q-transit"
                  :style="{ width: `${quotaPct.transit}%` }"
                  :title="`在途 ${quotaPct.transit}%`"
                />
              </div>
              <div class="q-legend">
                <span>
                  <i class="dot dot-used" />
                  已用 {{ cur.used.toLocaleString() }} 万（{{ quotaPct.used }}%）
                </span>
                <span>
                  <i class="dot dot-transit" />
                  在途 {{ cur.inTransit.toLocaleString() }} 万（{{ quotaPct.transit }}%）
                </span>
                <span>
                  <i class="dot dot-free" />
                  可用 {{ quotaPct.free }}%
                </span>
              </div>
            </div>
            <div class="act-row">
              <LightTag :tone="cur.exceeded ? 'red' : 'green'" :text="cur.exceeded ? '已超限' : '额度正常'" />
              <span class="act-status">名单动作状态：{{ cur.actionStatus }}</span>
              <span class="act-note">超限自动触发“限制新增合作 + 通知责任人”（规则驱动，非人工判断）</span>
            </div>
          </PanelCard>

          <PanelCard title="报告流程">
            <template #extra>
              <span class="pc-extra-text">{{ cur.reportType }}报告 · {{ cur.reportPeriod }}</span>
              <NButton size="tiny" type="primary" secondary @click="advanceStep(cur)">推进下一环节</NButton>
            </template>
            <div class="steps">
              <div v-for="(s, i) in cur.reportSteps" :key="s.step" class="step">
                <span class="step-no" :class="s.status.toLowerCase()">{{ i + 1 }}</span>
                <span class="step-name">{{ s.step }}</span>
                <LightTag
                  :tone="s.status === 'DONE' ? 'green' : s.status === 'DOING' ? 'info' : 'neutral'"
                  :text="s.status === 'DONE' ? '已完成' : s.status === 'DOING' ? '进行中' : '待办'"
                />
              </div>
            </div>
          </PanelCard>
        </div>

        <div class="col">
          <PanelCard title="同业对标" extra="相似度 ≥ 阈值方纳入对标组">
            <div class="peers">
              <div v-for="p in cur.peers" :key="p.name" class="peer">
                <span class="peer-name">{{ p.name }}</span>
                <span class="peer-score num">{{ p.score }}</span>
                <LightTag :tone="gradeTone(p.grade)" :text="p.grade" />
                <span class="peer-sim">相似 {{ Math.round(p.similarity * 100) }}%</span>
              </div>
            </div>
          </PanelCard>

          <PanelCard title="风险传染" extra="模型建议值 · 不直接驱动名单动作">
            <div class="contagion">
              <div class="cg-score">
                <b class="cg-v">{{ Math.round(cur.contagion.prob * 100) }}%</b>
                <span class="cg-k">传染概率（{{ cur.contagion.horizon }}）</span>
              </div>
              <div class="cg-row">
                <span class="cg-label">迁移方向</span>
                <span class="cg-val">{{ cur.contagion.migration }}</span>
              </div>
              <div class="cg-row">
                <span class="cg-label">主要因子</span>
                <span class="cg-val">{{ cur.contagion.factors.join('、') }}</span>
              </div>
              <div class="cg-note">
                口径：基于同业相似度、关联担保与共同债权人构建的传染网络（图模型）输出，需人工复核后进入评级建议。
              </div>
            </div>
          </PanelCard>
        </div>
      </div>

      <div class="hint">点击表格任一行查看该合作伙伴的评分、额度、对标与风险传染详情。</div>
    </NSpin>

    <NModal
      v-model:show="modal.show"
      preset="card"
      :title="modal.editId ? '维护合作方评级与额度' : '新增合作方评级'"
      style="width: 720px"
    >
      <div class="c06-grid">
        <div class="f-row">
          <label>
            合作方名称
            <i>*</i>
          </label>
          <NInput v-model:value="modal.form.name" size="small" />
        </div>
        <div class="f-row">
          <label>所属行业</label>
          <NInput v-model:value="modal.form.industry" size="small" placeholder="如：建筑施工" />
        </div>
        <div class="f-row">
          <label>规模</label>
          <NSelect
            v-model:value="modal.form.orgScale"
            size="small"
            :options="['大型', '中型', '小型'].map(x => ({ label: x, value: x }))"
          />
        </div>
        <div class="f-row">
          <label>信用等级</label>
          <NSelect v-model:value="modal.form.grade" size="small" :options="GRADE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>加权总分（0–100）</label>
          <NInputNumber v-model:value="modal.form.totalScore" size="small" :min="0" :max="100" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>评级有效期至</label>
          <NInput v-model:value="modal.form.validTo" size="small" placeholder="YYYY-MM-DD" />
        </div>
        <div class="f-row">
          <label>授信额度（万元）</label>
          <NInputNumber v-model:value="modal.form.limit" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>已用额度（万元）</label>
          <NInputNumber v-model:value="modal.form.used" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>在途额度（万元）</label>
          <NInputNumber v-model:value="modal.form.inTransit" size="small" :min="0" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>名单动作状态</label>
          <NInput v-model:value="modal.form.actionStatus" size="small" placeholder="如：正常合作 / 限制新增" />
        </div>
        <div class="f-row">
          <label>报告类型</label>
          <NSelect v-model:value="modal.form.reportType" size="small" :options="REPORT_TYPE_OPTIONS" />
        </div>
        <div class="f-row">
          <label>报告周期</label>
          <NInput v-model:value="modal.form.reportPeriod" size="small" />
        </div>
        <div class="f-row row-inline span2">
          <label>手工标记超限（保存时按 已用+在途＞额度 自动复核）</label>
          <NSwitch v-model:value="modal.form.exceeded" size="small" />
        </div>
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
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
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
.layout {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 16px;
  /* 20261227-chenweihua：卡片同高，stretch 撑满行高 */
  align-items: stretch;
}
.col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
/* 20261227-chenweihua：列内卡片平分列高，撑满整列避免底部留空 */
.col > .pc {
  flex: 1 1 0;
}
.dims {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dim {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12px;
}
.dim-k {
  flex: 0 0 82px;
  color: var(--pv-text-2);
}
.dim-bar {
  flex: 1 1 auto;
  min-width: 0;
}
.dim-w {
  flex: 0 0 70px;
  text-align: right;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.total-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.total-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.total-v {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.total-note {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.quota {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.q-bar {
  display: flex;
  gap: 2px;
  height: 12px;
  border-radius: var(--pv-radius);
  overflow: hidden;
  background: rgb(var(--base-text-color) / 0.1);
}
.q-used {
  background: rgb(var(--primary-color) / 0.75);
}
.q-transit {
  background: rgb(var(--warning-color) / 0.75);
}
.q-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: var(--pv-muted);
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: var(--pv-radius-sm);
  vertical-align: baseline;
}
.dot-used {
  background: rgb(var(--primary-color) / 0.75);
}
.dot-transit {
  background: rgb(var(--warning-color) / 0.75);
}
.dot-free {
  background: rgb(var(--base-text-color) / 0.2);
}
.act-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.act-status {
  font-size: 13px;
  color: var(--pv-text);
}
.act-note {
  margin-left: auto;
  font-size: 12px;
  color: var(--pv-muted);
}
.steps {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.step {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
.step-no {
  flex: 0 0 20px;
  height: 20px;
  line-height: 20px;
  border-radius: 50%;
  background: var(--pv-fill);
  color: var(--pv-muted);
  font-size: 12px;
  font-weight: 600;
  text-align: center;
}
.step-no.done {
  background: rgb(var(--success-color) / 0.12);
  color: rgb(var(--success-color));
}
.step-no.doing {
  background: rgb(var(--info-color) / 0.12);
  color: rgb(var(--info-color));
}
.step-name {
  flex: 1 1 auto;
  color: var(--pv-text);
}
.peers {
  display: flex;
  flex-direction: column;
}
.peer {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.peer:last-child {
  border-bottom: 0;
}
.peer-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.peer-score {
  flex: 0 0 30px;
  text-align: right;
  font-weight: 600;
  color: var(--pv-text);
}
.peer-sim {
  flex: 0 0 76px;
  text-align: right;
  color: var(--pv-muted);
  font-variant-numeric: tabular-nums;
}
.contagion {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.cg-score {
  display: flex;
  align-items: baseline;
  gap: 10px;
}
.cg-v {
  font-size: 24px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.cg-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.cg-row {
  display: flex;
  gap: 10px;
  font-size: 12px;
}
.cg-label {
  flex: 0 0 60px;
  color: var(--pv-muted);
}
.cg-val {
  flex: 1 1 auto;
  min-width: 0;
  color: var(--pv-text-2);
}
.cg-note {
  padding-top: 4px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.hint {
  font-size: 12px;
  color: var(--pv-muted);
}
:deep(.n-data-table) {
  background: var(--pv-surface);
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
:deep(.n-data-table td) {
  white-space: nowrap;
}
:deep(.cell-main) {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
:deep(.c-org) {
  overflow: hidden;
  font-size: 13px;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.c-sub) {
  overflow: hidden;
  font-size: 12px;
  color: var(--pv-muted);
  white-space: nowrap;
  text-overflow: ellipsis;
}
:deep(.score-cell) {
  display: flex;
  align-items: center;
  gap: 6px;
}
:deep(.num) {
  font-variant-numeric: tabular-nums;
}
:deep(.click-row) {
  cursor: pointer;
}
:deep(.click-row:hover td) {
  background: var(--pv-fill);
}
:deep(.row-on td) {
  background: var(--pv-primary-softer);
}
@media (max-width: 1280px) {
  .layout {
    grid-template-columns: minmax(0, 1fr);
  }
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
