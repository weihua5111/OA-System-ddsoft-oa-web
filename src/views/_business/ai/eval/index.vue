<script setup lang="tsx">
/**
 * 评测与开放能力。20261221-chenweihua：评测用例按包含/不包含关键字自动判定通过，
 * 单次批量最多执行 20 条已启用用例；开放能力页签提供 MCP JSON-RPC 在线调试与嵌入令牌签发。
 */
import { h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createEvalCase,
  deleteEvalCase,
  fetchAgent,
  fetchAgents,
  fetchEvalCases,
  fetchEvalRuns,
  runAllEval,
  runEvalCase,
  updateEvalCase
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiAgent, AiEvalCase, AiEvalRun } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import OpenPlatformPanel from './OpenPlatformPanel.vue';
import EvalCompareModal from './EvalCompareModal.vue';
import EvalFeedbackPanel from './EvalFeedbackPanel.vue';

defineOptions({ name: 'AiEvalPage' });

interface CaseForm {
  id: string;
  name: string;
  agentId: string | null;
  inputText: string;
  expectedText: string;
  matchMode: string;
  enabled: boolean;
}

const message = useMessage();
const { hasAuth } = useAuth();

// ---- 评测用例 ----
const cases = ref<AiEvalCase[]>([]);
const casesLoading = ref(false);
const agents = ref<AiAgent[]>([]);
const agentFilter = ref<string | null>(null);
const showCase = ref(false);
const savingCase = ref(false);
const caseForm = ref<CaseForm>(emptyCase());
const runningId = ref('');
const runningAll = ref(false);
const evalRuns = ref<AiEvalRun[]>([]);
const runsLoading = ref(false);
const runsCaseId = ref<string | null>(null);

const agentOptions = ref<{ label: string; value: string }[]>([]);
const versionId = ref<string | null>(null);
const versionOptions = ref<{ label: string; value: string }[]>([]);
const showCompare = ref(false);

function emptyCase(): CaseForm {
  return {
    id: '',
    name: '',
    agentId: null,
    inputText: '',
    expectedText: '',
    matchMode: 'CONTAINS',
    enabled: true
  };
}

const caseColumns: DataTableColumns<AiEvalCase> = [
  { title: '用例名称', key: 'name', minWidth: 150, ellipsis: { tooltip: true } },
  {
    title: '智能体',
    key: 'agentId',
    width: 130,
    ellipsis: { tooltip: true },
    render: row => agents.value.find(a => a.id === row.agentId)?.name || row.agentId
  },
  { title: '输入', key: 'inputText', minWidth: 180, ellipsis: { tooltip: true } },
  { title: '期望包含/不含', key: 'expectedText', minWidth: 150, ellipsis: { tooltip: true } },
  {
    title: '判定',
    key: 'matchMode',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: row.matchMode === 'CONTAINS' ? 'success' : 'warning', round: true }, () =>
        row.matchMode === 'CONTAINS' ? '包含' : '不包含'
      )
  },
  {
    title: '启用',
    key: 'enabled',
    width: 70,
    render: row => (row.enabled ? h(NTag, { size: 'small', type: 'success', round: true }, () => '是') : '否')
  },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.evalExecute.code)
          ? h(
              NButton,
              {
                text: true,
                size: 'small',
                type: 'primary',
                loading: runningId.value === row.id,
                onClick: () => onRunCase(row)
              },
              () => '执行'
            )
          : null,
        h(NButton, { text: true, size: 'small', onClick: () => showCaseRuns(row.id) }, () => '历史'),
        hasAuth(AI_PERMS.evalEdit.code)
          ? h(NButton, { text: true, size: 'small', onClick: () => openEditCase(row) }, () => '编辑')
          : null,
        hasAuth(AI_PERMS.evalRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDeleteCase(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除用例「${row.name}」？`
              }
            )
          : null
      ])
  }
];

const runColumns: DataTableColumns<AiEvalRun> = [
  { title: '时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  {
    title: '结果',
    key: 'passed',
    width: 80,
    render: row =>
      h(NTag, { size: 'small', type: row.passed ? 'success' : 'error', round: true }, () =>
        row.passed ? '通过' : '失败'
      )
  },
  { title: '得分', key: 'score', width: 70, align: 'right', render: row => Number(row.score ?? 0).toFixed(2) },
  { title: '耗时', key: 'durationMs', width: 90, render: row => `${row.durationMs || 0}ms` },
  { title: 'Token', key: 'totalTokens', width: 80, align: 'right' },
  {
    title: '批次/版本',
    key: 'batchId',
    width: 130,
    ellipsis: { tooltip: true },
    render: row =>
      row.batchId ? `#${row.batchId.slice(-6)}${row.agentVersionId ? ` / v${row.agentVersionId.slice(-4)}` : ''}` : '-'
  },
  {
    title: '回答',
    key: 'answer',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row => row.errorMessage || row.answer || '-'
  }
];

async function loadVersionOptions(agentId: string | null): Promise<void> {
  versionId.value = null;
  versionOptions.value = [];
  if (!agentId) return;
  try {
    const agent = await fetchAgent(agentId);
    versionOptions.value = (agent.versions || []).map(v => ({
      label: `v${v.versionNo}${v.publishNote ? ` · ${v.publishNote}` : ''}`,
      value: v.id
    }));
  } catch (e) {
    message.error(errText(e));
  }
}

async function onAgentFilterChange(value: string | null): Promise<void> {
  agentFilter.value = value;
  await loadVersionOptions(value);
  await loadCases();
}

async function loadCases(): Promise<void> {
  casesLoading.value = true;
  try {
    cases.value = await fetchEvalCases(agentFilter.value || undefined);
  } catch (e) {
    message.error(errText(e));
  } finally {
    casesLoading.value = false;
  }
}

async function loadRuns(caseId?: string | null): Promise<void> {
  runsCaseId.value = caseId || null;
  runsLoading.value = true;
  try {
    evalRuns.value = await fetchEvalRuns(caseId || undefined);
  } catch (e) {
    message.error(errText(e));
  } finally {
    runsLoading.value = false;
  }
}

function showCaseRuns(caseId: string): void {
  loadRuns(caseId);
}

function openCreateCase(): void {
  caseForm.value = emptyCase();
  caseForm.value.agentId = agentFilter.value;
  showCase.value = true;
}

function openEditCase(row: AiEvalCase): void {
  caseForm.value = {
    id: row.id,
    name: row.name,
    agentId: row.agentId,
    inputText: row.inputText,
    expectedText: row.expectedText,
    matchMode: row.matchMode,
    enabled: row.enabled
  };
  showCase.value = true;
}

async function saveCase(): Promise<void> {
  if (
    !caseForm.value.name.trim() ||
    !caseForm.value.agentId ||
    !caseForm.value.inputText.trim() ||
    !caseForm.value.expectedText.trim()
  ) {
    message.warning('请填写用例名称、智能体、输入与期望文本');
    return;
  }
  savingCase.value = true;
  try {
    const body = {
      name: caseForm.value.name.trim(),
      agentId: caseForm.value.agentId,
      inputText: caseForm.value.inputText.trim(),
      expectedText: caseForm.value.expectedText.trim(),
      matchMode: caseForm.value.matchMode,
      enabled: caseForm.value.enabled
    };
    if (caseForm.value.id) await updateEvalCase(caseForm.value.id, body);
    else await createEvalCase(body);
    message.success('保存成功');
    showCase.value = false;
    await loadCases();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingCase.value = false;
  }
}

async function onDeleteCase(row: AiEvalCase): Promise<void> {
  try {
    await deleteEvalCase(row.id);
    message.success('删除成功');
    await loadCases();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onRunCase(row: AiEvalCase): Promise<void> {
  runningId.value = row.id;
  try {
    const run = await runEvalCase(
      row.id,
      row.agentId === agentFilter.value && versionId.value ? versionId.value : undefined
    );
    if (run.passed) message.success(`用例通过（得分 ${Number(run.score ?? 0).toFixed(2)}）`);
    else message.warning(`用例未通过：${run.errorMessage || '回答未满足期望'}`);
    await loadRuns(runsCaseId.value || undefined);
  } catch (e) {
    message.error(errText(e));
  } finally {
    runningId.value = '';
  }
}

async function onRunAll(): Promise<void> {
  runningAll.value = true;
  try {
    const res = await runAllEval(agentFilter.value || undefined, versionId.value || undefined);
    const base = `批量执行完成：${res.passed}/${res.total} 通过${res.batchId ? `（批次 #${res.batchId.slice(-6)}）` : ''}`;
    const delta = res.comparison?.passRateDelta;
    message.success(
      typeof delta === 'number' ? `${base}，较上次通过率 ${delta >= 0 ? '+' : ''}${delta}%` : base
    );
    evalRuns.value = res.results || [];
    runsCaseId.value = null;
  } catch (e) {
    message.error(errText(e));
  } finally {
    runningAll.value = false;
  }
}

useAiPageBridge({
  context: () => ({
    page: '评测与开放',
    agentFilter: agentFilter.value || 'ALL',
    caseCount: cases.value.length,
    runCount: evalRuns.value.length
  }),
  actions: [
    {
      code: 'eval.filter_agent',
      name: '筛选评测用例所属智能体',
      description:
        '按智能体名称或 ID 筛选评测用例，参数：{"agentId":"智能体ID"} 或 {"name":"智能体名称"}，{"agentId":"ALL"} 表示全部',
      confirmText: '确认按该智能体筛选评测用例？',
      run: async args => {
        let next: string | null = agentFilter.value;
        if (typeof args.agentId === 'string') {
          const raw = args.agentId.trim();
          if (!raw || raw.toUpperCase() === 'ALL') {
            next = null;
          } else {
            const found = agents.value.find(a => a.id === raw);
            if (!found) throw new Error('未找到该智能体，请刷新后重试');
            next = found.id;
          }
        }
        if (typeof args.name === 'string') {
          const name = args.name.trim();
          const found = agents.value.find(a => a.name === name);
          if (!found) throw new Error(`未找到名称为「${name}」的智能体`);
          next = found.id;
        }
        await onAgentFilterChange(next);
        const label = next ? agents.value.find(a => a.id === next)?.name || next : '全部';
        return `已按智能体「${label}」筛选，共 ${cases.value.length} 条用例`;
      }
    },
    {
      code: 'eval.create_case',
      name: '打开新增评测用例',
      description: '打开新增评测用例弹窗，参数：{}',
      confirmText: '确认打开新增评测用例表单？',
      run: () => {
        if (!hasAuth(AI_PERMS.evalAdd.code)) throw new Error('当前账号无新增评测用例权限');
        openCreateCase();
        return '已打开新增评测用例表单';
      }
    },
    {
      code: 'eval.refresh',
      name: '刷新评测数据',
      description: '重新加载评测用例与运行记录，参数：{}',
      confirmText: '确认刷新评测数据？',
      run: async () => {
        await loadCases();
        await loadRuns(runsCaseId.value || undefined);
        return `已刷新：用例 ${cases.value.length} 条，运行记录 ${evalRuns.value.length} 条`;
      }
    }
  ]
});

onMounted(async () => {
  try {
    const agentList = await fetchAgents();
    agents.value = agentList;
    agentOptions.value = agentList.map(a => ({
      label: `${a.name}${a.status === 'PUBLISHED' ? '' : '（未发布）'}`,
      value: a.id
    }));
  } catch (e) {
    message.error(errText(e));
  }
  await loadCases();
  await loadRuns();
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">评测与开放能力</h2>
        <p class="ai-page-desc">用回归用例验证智能体回答质量；通过 MCP 与嵌入令牌向外部系统开放能力</p>
      </div>
    </div>

    <NCard size="small">
      <NTabs type="line" animated>
        <NTabPane name="eval" tab="评测用例">
          <div class="filter-bar">
            <NSpace align="center">
              <NSelect
                :value="agentFilter"
                :options="agentOptions"
                placeholder="全部智能体"
                clearable
                filterable
                style="width: 220px"
                @update:value="onAgentFilterChange"
              />
              <NSelect
                v-model:value="versionId"
                :options="versionOptions"
                :disabled="!agentFilter"
                placeholder="最新发布版本（默认）"
                clearable
                style="width: 200px"
              />
            </NSpace>
            <NSpace>
              <NButton v-if="hasAuth(AI_PERMS.evalList.code)" size="small" @click="showCompare = true">
                版本对比
              </NButton>
              <NButton
                v-if="hasAuth(AI_PERMS.evalExecute.code)"
                size="small"
                type="success"
                secondary
                :loading="runningAll"
                @click="onRunAll"
              >
                批量执行已启用的前 20 条
              </NButton>
              <NButton v-if="hasAuth(AI_PERMS.evalAdd.code)" size="small" type="primary" @click="openCreateCase">
                新增用例
              </NButton>
            </NSpace>
          </div>
          <NDataTable
            :columns="caseColumns"
            :data="cases"
            :loading="casesLoading"
            :row-key="row => row.id"
            :scroll-x="1120"
            size="small"
          />

          <div class="sub-title">
            <span>执行结果{{ runsCaseId ? '（当前用例）' : '（最近 100 条）' }}</span>
            <NButton v-if="runsCaseId" text size="small" type="primary" @click="loadRuns()">查看全部</NButton>
          </div>
          <NDataTable
            :columns="runColumns"
            :data="evalRuns"
            :loading="runsLoading"
            :row-key="row => row.id"
            size="small"
            :max-height="300"
          />
        </NTabPane>

        <NTabPane name="feedback" tab="差评沉淀">
          <EvalFeedbackPanel :agent-id="agentFilter" @converted="loadCases" />
        </NTabPane>

        <NTabPane name="open" tab="开放能力">
          <OpenPlatformPanel />
        </NTabPane>
      </NTabs>
    </NCard>

    <NModal
      v-model:show="showCase"
      preset="card"
      :title="caseForm.id ? '编辑评测用例' : '新增评测用例'"
      style="width: 600px"
    >
      <NForm :model="caseForm" label-placement="left" label-width="100">
        <NFormItem label="用例名称">
          <NInput v-model:value="caseForm.name" placeholder="如：请假制度咨询" maxlength="80" />
        </NFormItem>
        <NFormItem label="目标智能体">
          <NSelect
            v-model:value="caseForm.agentId"
            :options="agentOptions"
            filterable
            placeholder="选择要评测的智能体"
          />
        </NFormItem>
        <NFormItem label="测试输入">
          <NInput v-model:value="caseForm.inputText" type="textarea" :rows="3" placeholder="发送给智能体的问题" />
        </NFormItem>
        <NFormItem label="判定方式">
          <NSelect
            v-model:value="caseForm.matchMode"
            :options="[
              { label: '回答包含期望文本', value: 'CONTAINS' },
              { label: '回答不包含期望文本', value: 'NOT_CONTAINS' }
            ]"
          />
        </NFormItem>
        <NFormItem label="期望文本">
          <NInput
            v-model:value="caseForm.expectedText"
            type="textarea"
            :rows="2"
            placeholder="用于包含/不包含判定的关键字或句子"
          />
        </NFormItem>
        <NFormItem label="启用">
          <NSwitch v-model:value="caseForm.enabled" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCase = false">取消</NButton>
          <NButton type="primary" :loading="savingCase" @click="saveCase">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <EvalCompareModal v-model:show="showCompare" :agent-id="agentFilter" />
  </div>
</template>

<style scoped src="./index.css"></style>

