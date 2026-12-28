<script setup lang="ts">
// 20261225-chenweihua：缺陷详情（FE-W01-09）。基本信息 + 状态流转 + 三维定级计算器 +
// 认定审批 + 整改措施维护 / 验证 + 关闭 + 操作留痕；口径对齐契约 1.3~1.10。
import { computed, h, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NDataTable,
  NDatePicker,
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
import GapBConfirmButton from '../components/gap/gapB-ConfirmButton.vue';
import { gapBToast } from '../components/gap/gapB-kit';
import '../demo/ext/depth-advice-C03';
import GradeCalculator from '../components/GradeCalculator.vue';
import { defEvalExtApi } from '../api/def-eval-ext-api';
import { errText, toastError, toastOk } from '../feedback';
import type {
  Deficiency,
  DeficiencyAction,
  DeficiencyActionCmd,
  DeficiencyCertifyCmd,
  DeficiencyDetail,
  DeficiencyGradeResult
} from '../types/def-eval-ext';
import { c03HtmlReport, c03Table } from '../demo/ext/depth-C03';

const route = useRoute();
const router = useRouter();
const defId = String(route.params.id || '');

const LEVEL_MAP: Record<string, string> = { MAJOR: '重大', IMPORTANT: '重要', GENERAL: '一般' };
const SOURCE_MAP: Record<string, string> = {
  TEST: '控制测试',
  CSA: '内控自评',
  EXTERNAL: '外审发现',
  MANUAL: '手工登记'
};
const STATUS_MAP: Record<string, string> = {
  DRAFT: '草稿',
  CERTIFIED: '已认定',
  RECTIFYING: '整改中',
  CLOSED: '已关闭',
  ESCALATED: '超期升级'
};
const ACTION_STATUS_MAP: Record<string, string> = {
  PENDING: '待启动',
  IN_PROGRESS: '整改中',
  DONE: '已完成',
  VERIFIED: '已验证'
};

function levelTagType(level: string): 'error' | 'warning' | 'info' | 'default' {
  if (level === 'MAJOR') return 'error';
  if (level === 'IMPORTANT') return 'warning';
  return 'info';
}

function actionStatusType(status: string): 'success' | 'info' | 'default' {
  if (status === 'VERIFIED') return 'success';
  if (status === 'DONE') return 'info';
  return 'default';
}

const loading = ref(false);
const err = ref('');
const detail = ref<DeficiencyDetail | null>(null);

const def = computed<Deficiency | null>(() => detail.value?.deficiency ?? null);
const actions = computed<DeficiencyAction[]>(() => detail.value?.actions ?? []);

const STEPS = ['DRAFT', 'CERTIFIED', 'RECTIFYING', 'CLOSED'];
const stepIndex = computed(() => {
  const s = def.value?.status;
  if (s === 'CLOSED') return 3;
  if (s === 'RECTIFYING' || s === 'ESCALATED') return 2;
  if (s === 'CERTIFIED') return 1;
  return 0;
});

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    detail.value = await defEvalExtApi.deficiency.detail(defId);
  } catch (e) {
    err.value = errText(e);
    detail.value = null;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

// ---------------- 定级回填 ----------------

async function onGradeApply(result: DeficiencyGradeResult): Promise<void> {
  if (!def.value) return;
  try {
    await defEvalExtApi.deficiency.update(defId, {
      title: def.value.title,
      impactAmount: result.impactAmount,
      natureScore: result.nature,
      likelihoodScore: result.likelihood
    });
    toastOk(`已按 R-DEF-001 回填等级：${result.levelLabel}（${result.totalScore} 分）`);
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 认定审批 ----------------

const certify = reactive({ show: false, approved: true, opinion: '', saving: false });

function openCertify(approved: boolean): void {
  certify.approved = approved;
  certify.opinion = '';
  certify.show = true;
}

async function submitCertify(): Promise<void> {
  const cmd: DeficiencyCertifyCmd = { approved: certify.approved, opinion: certify.opinion.trim() };
  if (!cmd.opinion) {
    toastError('请填写认定审批意见');
    return;
  }
  certify.saving = true;
  try {
    await defEvalExtApi.deficiency.certify(defId, cmd);
    toastOk(certify.approved ? '认定通过，已生成整改期限' : '认定驳回，退回草稿');
    certify.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    certify.saving = false;
  }
}

// ---------------- 整改措施 ----------------

const actionModal = reactive({
  show: false,
  id: '',
  measure: '',
  ownerName: '',
  ownerDept: '',
  deadline: null as number | null,
  progress: 0,
  evidence: '',
  saving: false
});

function openAction(a?: DeficiencyAction): void {
  actionModal.id = a?.id || '';
  actionModal.measure = a?.measure || '';
  actionModal.ownerName = a?.ownerName || '';
  actionModal.ownerDept = a?.ownerDept || '';
  actionModal.deadline = a?.deadline ? Date.parse(a.deadline) : null;
  actionModal.progress = a?.progress ?? 0;
  actionModal.evidence = a?.evidence || '';
  actionModal.show = true;
}

async function submitAction(): Promise<void> {
  if (!actionModal.measure.trim()) {
    toastError('请填写整改措施');
    return;
  }
  const cmd: DeficiencyActionCmd = {
    id: actionModal.id || undefined,
    deficiencyId: defId,
    measure: actionModal.measure.trim(),
    ownerName: actionModal.ownerName,
    ownerDept: actionModal.ownerDept,
    deadline: actionModal.deadline ? new Date(actionModal.deadline).toISOString().slice(0, 10) : undefined,
    progress: actionModal.progress,
    evidence: actionModal.evidence
  };
  actionModal.saving = true;
  try {
    await defEvalExtApi.deficiency.actionSave(cmd);
    toastOk('整改措施已保存');
    actionModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    actionModal.saving = false;
  }
}

const verifyModal = reactive({ show: false, actionId: '', conclusion: '通过', note: '', saving: false });

function openVerify(a: DeficiencyAction): void {
  verifyModal.actionId = a.id;
  verifyModal.conclusion = '通过';
  verifyModal.note = '';
  verifyModal.show = true;
}

async function submitVerify(): Promise<void> {
  if (!verifyModal.conclusion) {
    toastError('请选择验证结论');
    return;
  }
  if (verifyModal.conclusion === '驳回' && !verifyModal.note.trim()) {
    toastError('驳回整改时必须填写验证说明');
    return;
  }
  verifyModal.saving = true;
  try {
    await defEvalExtApi.deficiency.actionVerify(verifyModal.actionId, {
      conclusion: verifyModal.conclusion,
      note: verifyModal.note
    });
    toastOk('验证结论已提交');
    verifyModal.show = false;
    await load();
  } catch (e) {
    toastError(e);
  } finally {
    verifyModal.saving = false;
  }
}

async function closeDeficiency(): Promise<void> {
  try {
    await defEvalExtApi.deficiency.close(defId);
    toastOk('缺陷已关闭');
    await load();
  } catch (e) {
    toastError(e);
  }
}

// ---------------- 留痕时间线 ----------------

const timeline = computed<Array<{ label: string; time: string; who?: string }>>(() => {
  if (!def.value) return [];
  const d = def.value;
  const list: Array<{ label: string; time: string; who?: string }> = [];
  if (d.createdAt) list.push({ label: '登记创建', time: d.createdAt, who: d.createdBy || undefined });
  if (d.certifiedAt) list.push({ label: '认定通过', time: d.certifiedAt, who: d.certifiedBy || undefined });
  actions.value.forEach(a => {
    if (a.verifiedAt)
      list.push({ label: `措施验证：${a.measure.slice(0, 24)}`, time: a.verifiedAt, who: a.verifiedBy || undefined });
  });
  if (d.closedAt) list.push({ label: '缺陷关闭', time: d.closedAt });
  return list.sort((a, b) => a.time.localeCompare(b.time));
});

function dossierMainRowsA(d: Deficiency): Array<Array<string | number>> {
  const level = LEVEL_MAP[d.level as string] || d.level;
  const source = SOURCE_MAP[d.source as string] || d.source;
  const status = STATUS_MAP[d.status as string] || d.status;
  const overdue = Number(d.isOverdue) === 1 ? '是' : '否';
  const escalated = Number(d.isEscalated) === 1 ? '是' : '否';
  return [
    ['缺陷编号 / 标题', `${d.code} / ${d.title}`],
    ['组织 / 期间', `${d.orgName || ''} / ${d.period || ''}`],
    ['等级 / 来源 / 状态', `${level} / ${source} / ${status}`],
    ['关联控制 / 风险', `${d.controlName || ''} / ${d.riskName || ''}`],
    ['责任人 / 部门 / 期限', `${d.ownerName || ''} / ${d.ownerDept || ''} / ${d.deadline || ''}`],
    ['超期 / 升级', `${overdue} / ${escalated}`]
  ];
}

function dossierMainRowsB(d: Deficiency): Array<Array<string | number>> {
  return [
    [
      '定级：影响金额/性质/可能性/总分',
      `${d.impactAmount ?? ''} / ${d.natureScore ?? ''} / ${d.likelihoodScore ?? ''} / ${d.gradeScore ?? ''}`
    ],
    ['缺陷成因', d.cause || ''],
    ['可能后果', d.consequence || ''],
    ['认定依据', d.basis || ''],
    ['认定人 / 时间', `${d.certifiedBy || ''} / ${d.certifiedAt || ''}`],
    ['关闭时间', d.closedAt || ''],
    ['备注', d.remark || '']
  ];
}

function dossierMainRows(d: Deficiency): Array<Array<string | number>> {
  return [...dossierMainRowsA(d), ...dossierMainRowsB(d)];
}

function dossierActionRows(list: DeficiencyAction[]): Array<Array<string | number>> {
  return list.map(a => [
    a.measure,
    a.ownerName || '',
    a.ownerDept || '',
    a.deadline || '',
    ACTION_STATUS_MAP[a.status as string] || a.status,
    a.progress,
    a.verifiedBy || '',
    a.verifiedAt || '',
    a.verifyConclusion || '',
    a.verifyNote || ''
  ]);
}

/** 导出缺陷评价档案（HTML，可用 Word 打开）：主档 + 整改措施 + 操作留痕 */
function exportDossier(): void {
  const d = def.value;
  if (!d) {
    toastError('缺陷详情尚未加载完成');
    return;
  }
  const body = `<h2>一、缺陷主档</h2>${c03Table(['项目', '内容'], dossierMainRows(d))}<h2>二、整改措施（${
    actions.value.length
  } 项）</h2>${c03Table(
    ['整改措施', '责任人', '部门', '期限', '状态', '进度%', '验证人', '验证时间', '验证结论', '验证说明'],
    dossierActionRows(actions.value)
  )}<h2>三、操作留痕</h2>${c03Table(
    ['时间', '动作', '操作人'],
    timeline.value.map(t => [t.time, t.label, t.who || ''])
  )}`;
  c03HtmlReport(`缺陷评价档案-${d.code}`, `内控缺陷评价档案 ${d.code}（前端演示数据）`, body);
  toastOk('缺陷档案已导出（HTML，可用 Word 打开）');
}

function back(): void {
  router.push('/audit/deficiency/list');
}

// B 批：删除整改措施仅作用于当前详情内存态（直接变更 detail.actions 源数组，刷新复位）
function gapBDeleteAction(a: DeficiencyAction): void {
  const arr = detail.value?.actions;
  if (!arr) return;
  const idx = arr.indexOf(a);
  if (idx >= 0) arr.splice(idx, 1);
  gapBToast(`整改措施「${a.measure.slice(0, 20)}」已删除`);
}

const actionColumns = [
  {
    title: '措施',
    key: 'measure',
    minWidth: 220,
    render: (a: DeficiencyAction) => h('div', { class: 'cell-ellipsis', title: a.measure }, a.measure)
  },
  { title: '责任人', key: 'ownerName', width: 110, render: (a: DeficiencyAction) => a.ownerName || '-' },
  {
    title: '期限',
    key: 'deadline',
    width: 110,
    render: (a: DeficiencyAction) => h('span', { class: 'num' }, a.deadline || '-')
  },
  {
    title: '进度',
    key: 'progress',
    width: 90,
    render: (a: DeficiencyAction) => h('span', { class: 'num' }, `${a.progress}%`)
  },
  {
    title: '状态',
    key: 'status',
    width: 96,
    render: (a: DeficiencyAction) =>
      h(
        NTag,
        { size: 'tiny', bordered: false, type: actionStatusType(a.status) },
        () => ACTION_STATUS_MAP[a.status] || a.status
      )
  },
  {
    title: '操作',
    key: 'ops',
    width: 224,
    render: (a: DeficiencyAction) =>
      h('div', { class: 'ops' }, [
        def.value && def.value.status !== 'CLOSED' && def.value.status !== 'ESCALATED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openAction(a) }, () => '编辑')
          : null,
        a.status !== 'VERIFIED' && def.value && def.value.status !== 'CLOSED' && def.value.status !== 'ESCALATED'
          ? h(NButton, { text: true, type: 'primary', size: 'tiny', onClick: () => openVerify(a) }, () => '验证')
          : null,
        def.value && def.value.status !== 'CLOSED' && def.value.status !== 'ESCALATED'
          ? h(GapBConfirmButton, {
              text: '删除',
              type: 'error',
              size: 'tiny',
              title: '确认删除该整改措施？仅删除当前页面内存态记录，刷新后复位。',
              onConfirm: () => gapBDeleteAction(a)
            })
          : null
      ])
  }
];
</script>

<template>
  <AuditPage :title="def?.title || '缺陷详情'" :desc="`编号 ${def?.code || '-'}`">
    <PageAiAdvice page-key="deficiency/detail/:id" />
    <template #actions>
      <NButton size="small" @click="back">返回列表</NButton>
      <NButton size="small" :disabled="!def" @click="exportDossier">导出档案</NButton>
      <NButton
        v-if="def && def.status !== 'CLOSED' && def.status !== 'ESCALATED'"
        size="small"
        @click="openCertify(true)"
      >
        认定通过
      </NButton>
      <NButton v-if="def && def.status === 'DRAFT'" size="small" @click="openCertify(false)">驳回</NButton>
      <NPopconfirm
        v-if="def && def.status !== 'CLOSED' && def.status !== 'ESCALATED'"
        @positive-click="closeDeficiency"
      >
        <template #trigger><NButton size="small" type="primary">关闭缺陷</NButton></template>
        确认关闭？全部整改措施须已完成并验证通过。
      </NPopconfirm>
    </template>

    <NSpin :show="loading">
      <div v-if="err && !def" class="card empty-card">
        <NEmpty :description="err" size="small">
          <template #extra>
            <NButton size="small" @click="back">返回缺陷台账</NButton>
          </template>
        </NEmpty>
      </div>
      <div v-else-if="def" class="body">
        <!-- 状态流转条 -->
        <div class="card flow">
          <div v-for="(step, idx) in STEPS" :key="step" class="flow-step" :class="{ on: idx <= stepIndex }">
            <span class="dot"></span>
            <span>{{ STATUS_MAP[step] }}</span>
          </div>
          <NTag v-if="Number(def.isEscalated) === 1" size="small" type="error" :bordered="false">超期升级</NTag>
        </div>

        <div class="cols">
          <!-- 基本信息 -->
          <div class="card">
            <div class="card-head">
              <span class="card-title">基本信息</span>
              <NTag size="small" :bordered="false" :type="levelTagType(def.level)">
                {{ LEVEL_MAP[def.level] || def.level }}
              </NTag>
            </div>
            <div class="info-grid">
              <div>
                <label>缺陷编号</label>
                <div class="mono">{{ def.code }}</div>
              </div>
              <div>
                <label>来源</label>
                <div>{{ SOURCE_MAP[def.source] || def.source }}</div>
              </div>
              <div>
                <label>所属单位</label>
                <div>{{ def.orgName || '-' }}</div>
              </div>
              <div>
                <label>责任人</label>
                <div>
                  {{ def.ownerName || '-' }}
                  <span v-if="def.ownerDept">/ {{ def.ownerDept }}</span>
                </div>
              </div>
              <div>
                <label>评价期间</label>
                <div>{{ def.period || '-' }}</div>
              </div>
              <div>
                <label>影响金额（元）</label>
                <div class="num">{{ def.impactAmount ?? '-' }}</div>
              </div>
              <div>
                <label>性质分 / 可能性分</label>
                <div class="num">{{ def.natureScore ?? '-' }} / {{ def.likelihoodScore ?? '-' }}</div>
              </div>
              <div>
                <label>认定时间</label>
                <div class="num">{{ def.certifiedAt || '-' }}</div>
              </div>
              <div>
                <label>整改期限</label>
                <div class="num">{{ def.deadline || '-' }}</div>
              </div>
              <div>
                <label>审批状态</label>
                <div>{{ def.reviewStatus || '-' }}</div>
              </div>
              <div class="span2">
                <label>缺陷原因</label>
                <div>{{ def.cause || '-' }}</div>
              </div>
              <div class="span2">
                <label>影响后果</label>
                <div>{{ def.consequence || '-' }}</div>
              </div>
              <div class="span2">
                <label>认定依据</label>
                <div>{{ def.basis || '-' }}</div>
              </div>
              <div v-if="def.remark" class="span2">
                <label>备注</label>
                <div>{{ def.remark }}</div>
              </div>
            </div>
          </div>

          <!-- 定级计算器 -->
          <div class="card">
            <div class="card-head"><span class="card-title">三维定级计算器（R-DEF-001）</span></div>
            <GradeCalculator
              :initial="{
                impactAmount: def.impactAmount,
                natureScore: def.natureScore,
                likelihoodScore: def.likelihoodScore
              }"
              :readonly="def.status === 'CLOSED' || def.status === 'ESCALATED'"
              @apply="onGradeApply"
            />
          </div>
        </div>

        <!-- 整改措施 -->
        <div class="card">
          <div class="card-head">
            <span class="card-title">整改措施（{{ actions.length }}）</span>
            <NButton
              v-if="def.status !== 'CLOSED' && def.status !== 'ESCALATED'"
              size="small"
              type="primary"
              @click="openAction()"
            >
              新增措施
            </NButton>
          </div>
          <NDataTable
            class="dt"
            :columns="actionColumns"
            :data="actions"
            :bordered="false"
            size="small"
            :pagination="false"
            :row-key="(a: DeficiencyAction) => a.id"
          >
            <template #empty>
              <NEmpty description="暂无整改措施" size="small" />
            </template>
          </NDataTable>
        </div>

        <!-- 留痕 -->
        <div class="card">
          <div class="card-head"><span class="card-title">操作留痕</span></div>
          <ul class="timeline">
            <li v-for="t in timeline" :key="`${t.label}-${t.time}`">
              <span class="t-time num">{{ t.time }}</span>
              <span class="t-label">{{ t.label }}</span>
              <span v-if="t.who" class="t-who">{{ t.who }}</span>
            </li>
            <li v-if="!timeline.length">
              <NEmpty description="暂无留痕记录" size="small" />
            </li>
          </ul>
        </div>
      </div>
    </NSpin>

    <!-- 认定审批 -->
    <NModal
      v-model:show="certify.show"
      preset="card"
      :title="certify.approved ? '认定通过' : '认定驳回'"
      style="width: 520px"
    >
      <div class="form-stack">
        <div v-if="def?.level === 'MAJOR'" class="hint">重大缺陷必须填写认定审批意见，不可省略。</div>
        <div class="f-row">
          <label>
            审批意见
            <i>*</i>
          </label>
          <NInput
            v-model:value="certify.opinion"
            type="textarea"
            :rows="3"
            maxlength="500"
            placeholder="缺陷事实、影响与认定依据"
          />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="certify.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="certify.saving" @click="submitCertify">提交审批</NButton>
        </div>
      </template>
    </NModal>

    <!-- 措施保存 -->
    <NModal
      v-model:show="actionModal.show"
      preset="card"
      :title="actionModal.id ? '编辑整改措施' : '新增整改措施'"
      style="width: 640px"
    >
      <div class="form-stack">
        <div class="f-row">
          <label>
            整改措施
            <i>*</i>
          </label>
          <NInput v-model:value="actionModal.measure" type="textarea" :rows="3" maxlength="500" />
        </div>
        <div class="f-row">
          <label>责任人</label>
          <NInput v-model:value="actionModal.ownerName" size="small" />
        </div>
        <div class="f-row">
          <label>责任部门</label>
          <NInput v-model:value="actionModal.ownerDept" size="small" />
        </div>
        <div class="f-row">
          <label>整改期限</label>
          <NDatePicker v-model:value="actionModal.deadline" type="date" size="small" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>进度（%）</label>
          <NInputNumber v-model:value="actionModal.progress" size="small" :min="0" :max="100" style="width: 100%" />
        </div>
        <div class="f-row">
          <label>证据 / 说明</label>
          <NInput v-model:value="actionModal.evidence" type="textarea" :rows="2" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="actionModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="actionModal.saving" @click="submitAction">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 措施验证 -->
    <NModal v-model:show="verifyModal.show" preset="card" title="措施验证" style="width: 520px">
      <div class="form-stack">
        <div class="f-row">
          <label>
            验证结论
            <i>*</i>
          </label>
          <NSelect
            v-model:value="verifyModal.conclusion"
            size="small"
            :options="[
              { value: '通过', label: '验证通过' },
              { value: '驳回', label: '驳回整改' }
            ]"
          />
        </div>
        <div class="f-row">
          <label>验证说明</label>
          <NInput v-model:value="verifyModal.note" type="textarea" :rows="3" maxlength="500" />
        </div>
      </div>
      <template #footer>
        <div class="m-foot">
          <NButton size="small" @click="verifyModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="verifyModal.saving" @click="submitVerify">提交</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.body {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cols {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 16px;
}
.card {
  background: var(--pv-surface);
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
  padding: 16px 20px;
  min-width: 0;
}
.empty-card {
  padding: 24px 20px;
}
.flow {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
}
.flow-step {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--pv-muted);
}
.flow-step .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--pv-border-soft);
}
.flow-step.on {
  color: var(--pv-text);
  font-weight: 600;
}
.flow-step.on .dot {
  background: var(--pv-primary);
}
.card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
}
.card-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pv-text);
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 16px;
  font-size: 12px;
}
.info-grid .span2 {
  grid-column: 1 / -1;
}
.info-grid label {
  display: block;
  color: var(--pv-muted);
  margin-bottom: 4px;
}
.info-grid div > div {
  color: var(--pv-text-2);
}
.mono,
.dt :deep(.mono) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
}
.num,
.dt :deep(.num) {
  font-variant-numeric: tabular-nums;
}
.dt :deep(.n-data-table-td) {
  padding: 10px 8px;
  font-size: 12px;
  border-bottom: 1px solid var(--pv-border-soft);
  color: var(--pv-text-2);
}
.dt :deep(.n-data-table-tr:last-child .n-data-table-td) {
  border-bottom: 0;
}
.cell-ellipsis,
.dt :deep(.cell-ellipsis) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ops,
.dt :deep(.ops) {
  display: flex;
  flex-wrap: nowrap;
  white-space: nowrap;
  gap: 8px;
}
.timeline {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 12px;
}
.timeline li {
  display: flex;
  gap: 12px;
  align-items: baseline;
}
.t-time {
  color: var(--pv-muted);
  width: 150px;
}
.t-label {
  color: var(--pv-text-2);
}
.t-who {
  color: var(--pv-muted);
}
.form-stack {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.f-row {
  display: grid;
  grid-template-columns: 104px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
  font-size: 12px;
}
.f-row label {
  color: var(--pv-text-2);
  padding-top: 6px;
}
.f-row label i {
  color: var(--pv-error);
  font-style: normal;
}
.hint {
  padding: 10px 12px;
  border: 1px solid var(--pv-warning);
  border-radius: var(--pv-radius);
  color: var(--pv-warning);
  font-size: 12px;
}
.m-foot {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
}
</style>
