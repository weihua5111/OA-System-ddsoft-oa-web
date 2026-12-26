<script setup lang="tsx">
/**
 * 策略内核 / 权限治理。20261225：对接后端 PolicyKernelController（/policy/kernel/*）。
 * 覆盖策略草稿创建、提交、双人审批、回滚激活、冲突检测、条件试算、运行时决策模拟、
 * 决策日志、能力令牌验证、RBAC 兼容检查与字段脱敏预览。
 * 后端当前未提供策略列表查询端点，页面只保留本次会话创建/操作返回的策略快照，不伪造列表接口。
 */
import { computed, h, onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  approvePolicy,
  checkPolicyRbac,
  createPolicyDraft,
  decidePolicy,
  fetchPolicyConflicts,
  fetchPolicyDecisions,
  maskPolicyFields,
  rollbackPolicy,
  submitPolicy,
  testPolicy,
  verifyPolicyToken
} from '@/service/api/ai-native';
import { useAuth } from '@/hooks/business/auth';
import type {
  PolicyConflict,
  PolicyDecideRequest,
  PolicyDecideResult,
  PolicyDecisionLog,
  PolicyDefinition,
  PolicyDsl,
  PolicyFieldMaskResult,
  PolicyRbacCheckResult,
  PolicyTestResult,
  PolicyTokenVerifyResult
} from '@/types/api/ai-native';
import { copyText, errText, fmtTime, parseJsonObject, prettyJson } from '../shared';
import { POLICY_ADMIN_PERMS } from './perms';

defineOptions({ name: 'AiPolicyAdminPage' });

type TagType = 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary';
type PolicyOp = 'submit' | 'approve' | 'rollback';

interface PolicyRef {
  code: string;
  version: string;
}

const message = useMessage();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(POLICY_ADMIN_PERMS.read.code));
const canEdit = computed(() => hasAuth(POLICY_ADMIN_PERMS.edit.code));

function splitIds(text: string): string[] {
  return text
    .split(/[,，\s]+/)
    .map(s => s.trim())
    .filter(Boolean);
}

function policyStatusLabel(status?: string | null): string {
  const map: Record<string, string> = {
    DRAFT: '草稿',
    PENDING_APPROVAL: '待审批',
    ACTIVE: '生效中',
    DEPRECATED: '已弃用'
  };
  return map[status || ''] || status || '-';
}

function policyStatusType(status?: string | null): TagType {
  const map: Record<string, TagType> = {
    DRAFT: 'default',
    PENDING_APPROVAL: 'warning',
    ACTIVE: 'success',
    DEPRECATED: 'default'
  };
  return map[status || ''] || 'default';
}

function effectType(effect?: string | null): TagType {
  if (effect === 'ALLOW') return 'success';
  if (effect === 'DENY') return 'error';
  return 'default';
}

function decisionType(decision?: string | null): TagType {
  if (decision === 'ALLOW') return 'success';
  if (decision === 'DENY') return 'error';
  return 'default';
}

async function copyAndTip(text: string, label: string): Promise<void> {
  const ok = await copyText(text);
  if (ok) message.success(`${label}已复制`);
  else message.warning('复制失败，请手动选择复制');
}

const activeTab = ref('policies');

// ==================== 策略管理 ====================
const sessionPolicies = ref<PolicyDefinition[]>([]);
const operating = ref('');

function policyKey(p: { code: string; version: string }): string {
  return `${p.code}@${p.version}`;
}

function upsertPolicy(p: PolicyDefinition): void {
  const key = policyKey(p);
  const idx = sessionPolicies.value.findIndex(x => policyKey(x) === key);
  if (idx >= 0) {
    sessionPolicies.value.splice(idx, 1, { ...sessionPolicies.value[idx], ...p });
  } else {
    sessionPolicies.value.unshift(p);
  }
}

const DEFAULT_DSL_TEXT = JSON.stringify(
  {
    actions: ['knowledge.search'],
    conditions: [{ fact: 'tenantId', op: 'EXISTS' }],
    obligations: { maskFields: ['phone'] }
  },
  null,
  2
);

interface PolicyForm {
  code: string;
  version: string;
  priority: number | null;
  effect: string;
  dslText: string;
}

const createForm = ref<PolicyForm>({
  code: '',
  version: '1.0.0',
  priority: 100,
  effect: 'ALLOW',
  dslText: DEFAULT_DSL_TEXT
});
const creating = ref(false);
const manualCode = ref('');
const manualVersion = ref('');
const effectOptions = [
  { label: '允许 ALLOW', value: 'ALLOW' },
  { label: '拒绝 DENY', value: 'DENY' }
];

async function onCreatePolicy(): Promise<void> {
  const code = createForm.value.code.trim();
  const version = createForm.value.version.trim();
  if (!code) {
    message.warning('请填写策略 code');
    return;
  }
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    message.warning('version 必须为 x.y.z 语义化版本，如 1.0.0');
    return;
  }
  if (createForm.value.priority === null || createForm.value.priority === undefined) {
    message.warning('请填写优先级 priority');
    return;
  }
  const dsl = parseJsonObject(createForm.value.dslText);
  if (!dsl) {
    message.warning('DSL 需为合法 JSON 对象');
    return;
  }
  if (!Array.isArray(dsl.actions) || dsl.actions.length === 0) {
    message.warning('dsl.actions 必填且为非空数组');
    return;
  }
  if (dsl.conditions != null && !Array.isArray(dsl.conditions)) {
    message.warning('dsl.conditions 必须为数组');
    return;
  }
  creating.value = true;
  try {
    const res = await createPolicyDraft({
      code,
      version,
      priority: createForm.value.priority,
      effect: createForm.value.effect,
      dsl: dsl as PolicyDsl
    });
    upsertPolicy(res);
    manualCode.value = res.code;
    manualVersion.value = res.version;
    message.success(`已创建草稿 ${res.code}@${res.version}（优先级 ${res.priority}，${res.effect}）`);
    createForm.value.code = '';
    createForm.value.version = '1.0.0';
  } catch (e) {
    message.error(errText(e));
  } finally {
    creating.value = false;
  }
}

async function runPolicyOp(op: PolicyOp, rawCode: string, rawVersion: string): Promise<void> {
  const code = rawCode.trim();
  const version = rawVersion.trim();
  if (!code || !version) {
    message.warning('请填写策略 code 与版本 version');
    return;
  }
  const key = `${op}:${code}@${version}`;
  operating.value = key;
  try {
    let res: PolicyDefinition;
    if (op === 'submit') res = await submitPolicy(code, version);
    else if (op === 'approve') res = await approvePolicy(code, version);
    else res = await rollbackPolicy(code, version);
    upsertPolicy(res);
    if (op === 'submit') {
      message.success(`已提交审批：${res.code}@${res.version}（${policyStatusLabel(res.status)}）`);
    } else if (op === 'approve') {
      if (res.pendingApprovals === 1) {
        message.success('第一位审批人已通过，仍需另一名不同审批人审批（不能自审）');
      } else {
        message.success(`审批完成：${res.code}@${res.version} 已激活（${policyStatusLabel(res.status)}）`);
      }
    } else {
      message.success(`已回滚激活：${res.code}@${res.version}（${policyStatusLabel(res.status)}）`);
    }
    if (op !== 'submit') loadConflicts().catch(() => undefined);
  } catch (e) {
    message.error(errText(e));
  } finally {
    operating.value = '';
  }
}

function runManualOp(op: PolicyOp): void {
  runPolicyOp(op, manualCode.value, manualVersion.value);
}

function isOperating(op: PolicyOp, code: string, version: string): boolean {
  return operating.value === `${op}:${code.trim()}@${version.trim()}`;
}

const policyColumns: DataTableColumns<PolicyDefinition> = [
  {
    title: '策略',
    key: 'code',
    minWidth: 190,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.code),
        h('div', { class: 'cell-sub' }, `v${row.version} · policyId ${row.policyId}`)
      ])
  },
  { title: '优先级', key: 'priority', width: 85, align: 'right' },
  {
    title: '效果',
    key: 'effect',
    width: 90,
    render: row => h(NTag, { size: 'small', type: effectType(row.effect), round: true }, () => row.effect)
  },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: policyStatusType(row.status), round: true }, () => policyStatusLabel(row.status))
  },
  {
    title: '审批人 1 / 2',
    key: 'approvedBy',
    width: 130,
    render: row => `${row.approvedBy1 ?? '-'} / ${row.approvedBy2 ?? '-'}`
  },
  { title: '激活时间', key: 'activatedAt', width: 155, render: row => fmtTime(row.activatedAt) },
  {
    title: '校验和',
    key: 'checksum',
    minWidth: 130,
    ellipsis: { tooltip: true },
    render: row => row.checksum || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 250,
    fixed: 'right',
    render: row => {
      const buttons: ReturnType<typeof h>[] = [];
      if (canEdit.value && row.status === 'DRAFT') {
        buttons.push(
          h(
            NButton,
            {
              text: true,
              size: 'small',
              type: 'primary',
              loading: isOperating('submit', row.code, row.version),
              onClick: () => runPolicyOp('submit', row.code, row.version)
            },
            () => '提交审批'
          )
        );
      }
      if (canEdit.value && row.status === 'PENDING_APPROVAL') {
        buttons.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => runPolicyOp('approve', row.code, row.version) },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    text: true,
                    size: 'small',
                    type: 'primary',
                    loading: isOperating('approve', row.code, row.version)
                  },
                  () => '审批'
                ),
              default: () => `以当前账号审批 ${policyKey(row)}？需两名不同审批人且不能自审。`
            }
          )
        );
      }
      if (canEdit.value && (row.status === 'ACTIVE' || row.status === 'DEPRECATED')) {
        buttons.push(
          h(
            NPopconfirm,
            { onPositiveClick: () => runPolicyOp('rollback', row.code, row.version) },
            {
              trigger: () =>
                h(
                  NButton,
                  {
                    text: true,
                    size: 'small',
                    type: 'warning',
                    loading: isOperating('rollback', row.code, row.version)
                  },
                  () => '回滚激活'
                ),
              default: () => `激活 ${policyKey(row)} 并将同 code 当前 ACTIVE 版本标记为 DEPRECATED？`
            }
          )
        );
      }
      buttons.push(
        h(
          NButton,
          { text: true, size: 'small', type: 'primary', onClick: () => openTest(row.code, row.version) },
          () => '测试'
        )
      );
      return h(NSpace, { size: 6 }, () => buttons);
    }
  }
];

// ---- 条件试算 ----
const showTest = ref(false);
const testRef = ref<PolicyRef | null>(null);
const testFactsText = ref('{\n  "tenantId": 1\n}');
const testing = ref(false);
const testResult = ref<PolicyTestResult | null>(null);

function openTest(code: string, version: string): void {
  testRef.value = { code, version };
  testResult.value = null;
  showTest.value = true;
}

function openTestManual(): void {
  const code = manualCode.value.trim();
  const version = manualVersion.value.trim();
  if (!code || !version) {
    message.warning('请填写策略 code 与版本 version');
    return;
  }
  openTest(code, version);
}

async function runTest(): Promise<void> {
  if (!testRef.value) return;
  const facts = parseJsonObject(testFactsText.value);
  if (!facts) {
    message.warning('facts 需为合法 JSON 对象');
    return;
  }
  testing.value = true;
  try {
    testResult.value = await testPolicy(testRef.value.code, testRef.value.version, facts);
  } catch (e) {
    testResult.value = null;
    message.error(errText(e));
  } finally {
    testing.value = false;
  }
}

// ==================== 冲突检测 ====================
const conflicts = ref<PolicyConflict[]>([]);
const conflictsLoading = ref(false);

async function loadConflicts(): Promise<void> {
  if (!canRead.value) return;
  conflictsLoading.value = true;
  try {
    conflicts.value = await fetchPolicyConflicts();
  } catch (e) {
    message.error(errText(e));
  } finally {
    conflictsLoading.value = false;
  }
}

const conflictColumns: DataTableColumns<PolicyConflict> = [
  {
    title: '冲突动作集合',
    key: 'action',
    minWidth: 220,
    render: row => (row.action || []).join(', ')
  },
  { title: '左侧策略', key: 'left', minWidth: 210 },
  { title: '右侧策略', key: 'right', minWidth: 210 },
  { title: '优先级', key: 'priority', width: 90, align: 'right' },
  {
    title: '冲突类型',
    key: 'type',
    width: 160,
    render: row => h(NTag, { size: 'small', type: 'warning', round: true }, () => row.type || 'EFFECT_CONFLICT')
  }
];

// ==================== 决策日志 ====================
const decisionActionFilter = ref('');
const decisionSubjectFilter = ref<number | null>(null);
const decisions = ref<PolicyDecisionLog[]>([]);
const decisionsLoading = ref(false);

async function loadDecisions(): Promise<void> {
  if (!canRead.value) return;
  decisionsLoading.value = true;
  try {
    const params: { action?: string; subjectId?: number } = {};
    const action = decisionActionFilter.value.trim();
    if (action) params.action = action;
    if (decisionSubjectFilter.value !== null && decisionSubjectFilter.value !== undefined) {
      params.subjectId = decisionSubjectFilter.value;
    }
    decisions.value = await fetchPolicyDecisions(params);
  } catch (e) {
    message.error(errText(e));
  } finally {
    decisionsLoading.value = false;
  }
}

const decisionColumns: DataTableColumns<PolicyDecisionLog> = [
  { title: '决策 ID', key: 'decisionId', width: 100 },
  { title: 'action', key: 'action', minWidth: 170, ellipsis: { tooltip: true } },
  { title: 'subjectId', key: 'subjectId', width: 100, render: row => row.subjectId ?? '-' },
  {
    title: '决策',
    key: 'decision',
    width: 90,
    render: row => h(NTag, { size: 'small', type: decisionType(row.decision), round: true }, () => row.decision)
  },
  { title: '原因', key: 'reason', minWidth: 190, ellipsis: { tooltip: true } },
  { title: '命中策略', key: 'policy', width: 170, ellipsis: { tooltip: true }, render: row => row.policy || '-' },
  {
    title: 'obligations',
    key: 'obligations',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row => {
      try {
        return JSON.stringify(row.obligations ?? {});
      } catch {
        return '-';
      }
    }
  },
  { title: '耗时(μs)', key: 'latencyUs', width: 100, align: 'right', render: row => row.latencyUs ?? '-' },
  { title: 'correlationId', key: 'correlationId', width: 200, ellipsis: { tooltip: true } },
  { title: '决策时间', key: 'decidedAt', width: 160, render: row => fmtTime(row.decidedAt) }
];

// ==================== 决策模拟 ====================
interface DecideForm {
  action: string;
  resourceType: string;
  resourceId: string;
  permission: string;
  correlationId: string;
  factsText: string;
}

const decideForm = ref<DecideForm>({
  action: 'knowledge.search',
  resourceType: 'UI_SCHEMA_ACTION',
  resourceId: '',
  permission: '',
  correlationId: '',
  factsText: '{}'
});
const deciding = ref(false);
const decideResult = ref<PolicyDecideResult | null>(null);

async function runDecide(): Promise<void> {
  const action = decideForm.value.action.trim();
  if (!action) {
    message.warning('请填写 action');
    return;
  }
  const facts = parseJsonObject(decideForm.value.factsText);
  if (!facts) {
    message.warning('facts 需为合法 JSON 对象');
    return;
  }
  const payload: PolicyDecideRequest = { action, facts };
  if (decideForm.value.resourceType.trim()) payload.resourceType = decideForm.value.resourceType.trim();
  if (decideForm.value.resourceId.trim()) payload.resourceId = decideForm.value.resourceId.trim();
  if (decideForm.value.permission.trim()) payload.permission = decideForm.value.permission.trim();
  if (decideForm.value.correlationId.trim()) payload.correlationId = decideForm.value.correlationId.trim();
  deciding.value = true;
  try {
    decideResult.value = await decidePolicy(payload);
    message.success(`决策结果：${decideResult.value.decision}`);
  } catch (e) {
    decideResult.value = null;
    message.error(errText(e));
  } finally {
    deciding.value = false;
  }
}

// ==================== 能力令牌验证 ====================
const tokenForm = ref({ token: '', action: '', resourceId: '' });
const verifying = ref(false);
const tokenResult = ref<PolicyTokenVerifyResult | null>(null);

function fillTokenVerify(): void {
  if (!decideResult.value?.capabilityToken) return;
  tokenForm.value = {
    token: decideResult.value.capabilityToken,
    action: decideForm.value.action.trim(),
    resourceId: decideForm.value.resourceId.trim()
  };
  tokenResult.value = null;
  activeTab.value = 'token';
}

async function runVerifyToken(): Promise<void> {
  const token = tokenForm.value.token.trim();
  const action = tokenForm.value.action.trim();
  if (!token) {
    message.warning('请填写能力令牌 capabilityToken');
    return;
  }
  if (!action) {
    message.warning('请填写令牌绑定的 action（后端按 action 精确比对）');
    return;
  }
  verifying.value = true;
  try {
    const resourceId = tokenForm.value.resourceId.trim();
    tokenResult.value = await verifyPolicyToken({
      token,
      action,
      ...(resourceId ? { resourceId } : {})
    });
  } catch (e) {
    tokenResult.value = null;
    message.error(errText(e));
  } finally {
    verifying.value = false;
  }
}

// ==================== RBAC 与脱敏 ====================
const rbacForm = ref({ permission: 'system:config:list', resourceText: '{}' });
const rbacChecking = ref(false);
const rbacResult = ref<PolicyRbacCheckResult | null>(null);

async function runRbacCheck(): Promise<void> {
  const permission = rbacForm.value.permission.trim();
  if (!permission) {
    message.warning('请填写 permission');
    return;
  }
  const resource = parseJsonObject(rbacForm.value.resourceText);
  if (!resource) {
    message.warning('resource 需为合法 JSON 对象');
    return;
  }
  rbacChecking.value = true;
  try {
    rbacResult.value = await checkPolicyRbac({ permission, resource });
  } catch (e) {
    rbacResult.value = null;
    message.error(errText(e));
  } finally {
    rbacChecking.value = false;
  }
}

const maskFieldsInput = ref('phone,email,salary');
const masking = ref(false);
const maskResult = ref<PolicyFieldMaskResult | null>(null);

async function runMaskPreview(): Promise<void> {
  const fields = splitIds(maskFieldsInput.value);
  if (!fields.length) {
    message.warning('请填写字段名（逗号分隔），可脱敏字段：phone/idCard/bankCard/salary/email/address');
    return;
  }
  masking.value = true;
  try {
    maskResult.value = await maskPolicyFields(fields);
  } catch (e) {
    maskResult.value = null;
    message.error(errText(e));
  } finally {
    masking.value = false;
  }
}

onMounted(async () => {
  if (!canRead.value) return;
  await loadConflicts();
  await loadDecisions();
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">策略内核与权限治理</h2>
        <p class="ai-page-desc">
          确定性策略 DSL 版本、双人审批、冲突检测、决策日志、能力令牌与 RBAC 兼容诊断（契约：/policy/kernel/*）
        </p>
      </div>
    </div>

    <NAlert v-if="!canRead" type="warning" :bordered="false">
      当前账号缺少 system:config:list 权限，无法查看或操作策略内核数据。
    </NAlert>

    <NCard v-else size="small">
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane name="policies">
          <template #tab>
            <span>策略管理</span>
          </template>
          <NAlert type="info" :bordered="false" style="margin-bottom: 10px">
            后端 PolicyKernelController 当前未提供策略列表查询端点（仅 create / submit / approve / rollback / conflicts
            / test），下方列表只登记本次会话创建或操作返回的策略快照，刷新页面后不保留； 已有策略请在「按 code / version
            操作」中手动输入。
          </NAlert>

          <h3 class="section-title">创建策略草稿（POST /policy/kernel/policies）</h3>
          <NForm :model="createForm" label-placement="left" label-width="96" size="small">
            <NFormItem label="策略 code" required>
              <NInput v-model:value="createForm.code" placeholder="如 kb.ops.read" style="width: 260px" />
            </NFormItem>
            <NFormItem label="版本 version" required>
              <NInput v-model:value="createForm.version" placeholder="x.y.z，如 1.0.0" style="width: 180px" />
            </NFormItem>
            <NFormItem label="优先级">
              <NInputNumber v-model:value="createForm.priority" :precision="0" style="width: 180px" />
            </NFormItem>
            <NFormItem label="效果 effect">
              <NSelect v-model:value="createForm.effect" :options="effectOptions" style="width: 180px" />
            </NFormItem>
            <NFormItem label="DSL JSON" required>
              <NInput
                v-model:value="createForm.dslText"
                type="textarea"
                :rows="8"
                placeholder="dsl.actions 必填；conditions 支持 EQ/NE/EXISTS/IN/NOT_IN/CONTAINS/GTE/LTE"
              />
            </NFormItem>
          </NForm>
          <p class="section-tip">
            DSL 结构：actions（必填数组）、conditions（可选数组，元素含 fact / op / value）、obligations（可选对象）；
            流程：DRAFT → 提交 PENDING_APPROVAL → 两名不同审批人通过（不能自审）→ ACTIVE；回滚会激活历史已审批版本。
          </p>
          <NSpace>
            <NButton v-if="canEdit" size="small" type="primary" :loading="creating" @click="onCreatePolicy">
              创建草稿
            </NButton>
            <NButton v-if="!canEdit" size="small" disabled>无 system:config:edit 权限，无法创建</NButton>
          </NSpace>

          <h3 class="section-title">按 code / version 操作已有策略</h3>
          <NSpace align="center" wrap>
            <NInput
              v-model:value="manualCode"
              size="small"
              placeholder="策略 code，如 kb.ops.read"
              style="width: 220px"
            />
            <NInput
              v-model:value="manualVersion"
              size="small"
              placeholder="版本 x.y.z，如 1.0.0"
              style="width: 170px"
            />
            <NButton
              v-if="canEdit"
              size="small"
              :loading="isOperating('submit', manualCode, manualVersion)"
              @click="runManualOp('submit')"
            >
              提交审批
            </NButton>
            <NPopconfirm
              v-if="canEdit"
              :disabled="!manualCode.trim() || !manualVersion.trim()"
              @positive-click="runManualOp('approve')"
            >
              <template #trigger>
                <NButton size="small" :disabled="!manualCode.trim() || !manualVersion.trim()">审批</NButton>
              </template>
              以当前账号审批该策略版本？需两名不同审批人且不能自审。
            </NPopconfirm>
            <NPopconfirm
              v-if="canEdit"
              :disabled="!manualCode.trim() || !manualVersion.trim()"
              @positive-click="runManualOp('rollback')"
            >
              <template #trigger>
                <NButton size="small" type="warning" :disabled="!manualCode.trim() || !manualVersion.trim()">
                  回滚激活
                </NButton>
              </template>
              激活该已审批版本并弃用同 code 当前 ACTIVE 版本？
            </NPopconfirm>
            <NButton size="small" @click="openTestManual">测试</NButton>
          </NSpace>

          <h3 class="section-title">本次会话策略快照（{{ sessionPolicies.length }}）</h3>
          <NDataTable
            :columns="policyColumns"
            :data="sessionPolicies"
            :row-key="row => policyKey(row)"
            :scroll-x="1280"
            size="small"
          />
        </NTabPane>

        <NTabPane name="conflicts">
          <template #tab>
            <span>冲突检测</span>
          </template>
          <div class="tab-toolbar">
            <span class="tab-hint">
              仅检测 ACTIVE 策略之间：优先级相同、效果相反（ALLOW/DENY）、action 集合有交集 → EFFECT_CONFLICT
            </span>
            <NButton size="small" :loading="conflictsLoading" @click="loadConflicts">刷新</NButton>
          </div>
          <NDataTable
            :columns="conflictColumns"
            :data="conflicts"
            :loading="conflictsLoading"
            :row-key="row => `${row.left}-${row.right}-${row.priority}`"
            :scroll-x="1000"
            size="small"
          />
        </NTabPane>

        <NTabPane name="decisions">
          <template #tab>
            <span>决策日志</span>
          </template>
          <div class="tab-toolbar">
            <span class="tab-hint">最近 100 条运行时决策记录，可按 action 与 subjectId 过滤</span>
            <NSpace align="center">
              <NInput
                v-model:value="decisionActionFilter"
                size="small"
                clearable
                placeholder="action，如 knowledge.search"
                style="width: 200px"
                @keyup.enter="loadDecisions"
              />
              <NInputNumber
                v-model:value="decisionSubjectFilter"
                size="small"
                :precision="0"
                clearable
                placeholder="subjectId"
                style="width: 130px"
              />
              <NButton size="small" :loading="decisionsLoading" @click="loadDecisions">查询</NButton>
              <NButton size="small" @click="loadDecisions">刷新</NButton>
            </NSpace>
          </div>
          <NDataTable
            :columns="decisionColumns"
            :data="decisions"
            :loading="decisionsLoading"
            :row-key="row => row.decisionId"
            :scroll-x="1480"
            size="small"
          />
        </NTabPane>

        <NTabPane name="decide">
          <template #tab>
            <span>决策模拟</span>
          </template>
          <p class="section-tip">
            POST /policy/kernel/decide：求值 ACTIVE 策略（DENY 优先且按优先级倒序）；无匹配策略时走 legacy RBAC
            兼容回退； ALLOW 时签发 5 分钟能力令牌并写入决策日志。
          </p>
          <NForm :model="decideForm" label-placement="left" label-width="110" size="small">
            <NFormItem label="action" required>
              <NInput
                v-model:value="decideForm.action"
                placeholder="如 knowledge.search / agent.task.create"
                style="width: 320px"
              />
            </NFormItem>
            <NFormItem label="resourceType">
              <NInput
                v-model:value="decideForm.resourceType"
                placeholder="可选，如 UI_SCHEMA_ACTION"
                style="width: 320px"
              />
            </NFormItem>
            <NFormItem label="resourceId">
              <NInput v-model:value="decideForm.resourceId" placeholder="可选，如 doc#12" style="width: 320px" />
            </NFormItem>
            <NFormItem label="permission">
              <NInput
                v-model:value="decideForm.permission"
                placeholder="可选，回退 RBAC 时使用，缺省用 action"
                style="width: 320px"
              />
            </NFormItem>
            <NFormItem label="correlationId">
              <NInput
                v-model:value="decideForm.correlationId"
                placeholder="可选，留空由后端生成"
                style="width: 320px"
              />
            </NFormItem>
            <NFormItem label="facts JSON">
              <NInput
                v-model:value="decideForm.factsText"
                type="textarea"
                :rows="5"
                placeholder='{"deptId":100}'
              />
            </NFormItem>
          </NForm>
          <NSpace>
            <NButton size="small" type="primary" :loading="deciding" @click="runDecide">执行决策</NButton>
          </NSpace>

          <div v-if="decideResult" class="result-box">
            <div class="tag-row">
              <NTag size="small" round :type="decisionType(decideResult.decision)">
                {{ decideResult.decision }}
              </NTag>
              <NTag size="small" round>原因：{{ decideResult.reason }}</NTag>
              <NTag size="small" round>命中策略：{{ decideResult.policy || '-' }}</NTag>
              <NTag size="small" round>决策 ID：{{ decideResult.decisionId }}</NTag>
              <NTag size="small" round>耗时：{{ decideResult.latencyUs ?? '-' }}μs</NTag>
              <NTag size="small" round>correlationId：{{ decideResult.correlationId || '-' }}</NTag>
            </div>
            <div class="panel-label">obligations</div>
            <pre class="result-pre">{{ prettyJson(decideResult.obligations) }}</pre>
            <div v-if="decideResult.capabilityToken" class="token-line">
              <span class="panel-label">capabilityToken：</span>
              <span>{{ decideResult.capabilityToken }}</span>
              <NButton size="tiny" secondary @click="copyAndTip(decideResult.capabilityToken || '', '令牌')">
                复制
              </NButton>
              <NTag size="small" round>过期：{{ fmtTime(decideResult.tokenExpiresAt) }}</NTag>
              <NButton size="tiny" type="primary" secondary @click="fillTokenVerify">填入令牌验证</NButton>
            </div>
            <p v-else class="section-tip" style="margin-top: 8px">本次决策为 DENY，未签发能力令牌。</p>
          </div>
        </NTabPane>

        <NTabPane name="token">
          <template #tab>
            <span>能力令牌验证</span>
          </template>
          <p class="section-tip">
            POST /policy/kernel/tokens/verify：校验令牌是否存在、决策为 ALLOW、未过期、action 一致； 填写 resourceId
            时还要求与决策时一致。
          </p>
          <NForm :model="tokenForm" label-placement="left" label-width="96" size="small">
            <NFormItem label="capabilityToken" required>
              <NInput v-model:value="tokenForm.token" placeholder="cap_..." style="width: 520px" />
            </NFormItem>
            <NFormItem label="action" required>
              <NInput v-model:value="tokenForm.action" placeholder="决策时的 action" style="width: 320px" />
            </NFormItem>
            <NFormItem label="resourceId">
              <NInput
                v-model:value="tokenForm.resourceId"
                placeholder="可选；填了才会校验作用域"
                style="width: 320px"
              />
            </NFormItem>
          </NForm>
          <NSpace>
            <NButton size="small" type="primary" :loading="verifying" @click="runVerifyToken">验证令牌</NButton>
          </NSpace>
          <div v-if="tokenResult" class="result-box">
            <div class="tag-row">
              <NTag size="small" round :type="tokenResult.valid ? 'success' : 'error'">
                {{ tokenResult.valid ? '令牌有效' : '令牌无效' }}
              </NTag>
              <NTag size="small" round>reason：{{ tokenResult.reason }}</NTag>
              <NTag v-if="tokenResult.action" size="small" round>action：{{ tokenResult.action }}</NTag>
              <NTag v-if="tokenResult.resourceId" size="small" round>resourceId：{{ tokenResult.resourceId }}</NTag>
              <NTag v-if="tokenResult.expiresAt" size="small" round>
                过期时间：{{ fmtTime(tokenResult.expiresAt) }}
              </NTag>
            </div>
            <template v-if="tokenResult.obligations">
              <div class="panel-label">obligations</div>
              <pre class="result-pre">{{ prettyJson(tokenResult.obligations) }}</pre>
            </template>
          </div>
        </NTabPane>

        <NTabPane name="rbac">
          <template #tab>
            <span>RBAC 与脱敏</span>
          </template>
          <h3 class="section-title">RBAC 兼容检查（POST /policy/kernel/rbac/check）</h3>
          <NForm :model="rbacForm" label-placement="left" label-width="96" size="small">
            <NFormItem label="permission" required>
              <NInput v-model:value="rbacForm.permission" placeholder="如 system:config:list" style="width: 320px" />
            </NFormItem>
            <NFormItem label="resource JSON">
              <NInput v-model:value="rbacForm.resourceText" type="textarea" :rows="3" />
            </NFormItem>
          </NForm>
          <NSpace>
            <NButton size="small" type="primary" :loading="rbacChecking" @click="runRbacCheck">检查权限</NButton>
          </NSpace>
          <div v-if="rbacResult" class="result-box">
            <div class="tag-row">
              <NTag size="small" round :type="rbacResult.allowed ? 'success' : 'error'">
                {{ rbacResult.allowed ? '允许' : '拒绝' }}
              </NTag>
              <NTag size="small" round>permission：{{ rbacResult.permission }}</NTag>
              <NTag size="small" round>dataScope：{{ rbacResult.dataScope }}</NTag>
              <NTag size="small" round>deptId：{{ rbacResult.deptId ?? '-' }}</NTag>
              <NTag size="small" round>角色：{{ (rbacResult.roles || []).join(', ') || '-' }}</NTag>
              <NTag size="small" round :type="rbacResult.frontendHiddenNotBoundary ? 'warning' : 'default'">
                前端隐藏不作为安全边界：{{ rbacResult.frontendHiddenNotBoundary ? '是' : '否' }}
              </NTag>
            </div>
          </div>

          <h3 class="section-title">字段脱敏预览（POST /policy/kernel/rbac/mask）</h3>
          <p class="section-tip">
            可脱敏字段：phone / idCard / bankCard / salary / email / address；超级管理员不脱敏。
          </p>
          <NSpace align="center" style="margin-bottom: 8px">
            <NInput
              v-model:value="maskFieldsInput"
              size="small"
              placeholder="字段名逗号分隔，如 phone,email,salary"
              style="width: 360px"
            />
            <NButton size="small" type="primary" :loading="masking" @click="runMaskPreview">预览脱敏</NButton>
          </NSpace>
          <div v-if="maskResult" class="result-box">
            <div class="tag-row">
              <NTag size="small" round :type="maskResult.masked ? 'warning' : 'success'">
                {{ maskResult.masked ? '已触发脱敏' : '未触发脱敏' }}
              </NTag>
              <NTag v-for="field in maskResult.maskedFields" :key="field" size="small" round type="warning">
                {{ field }}
              </NTag>
            </div>
            <div v-if="Object.keys(maskResult.fields).length" class="panel-grid">
              <div v-for="(val, key) in maskResult.fields" :key="key" class="panel-item">
                <div class="panel-label">{{ key }}</div>
                <div class="panel-value">{{ val }}</div>
              </div>
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </NCard>

    <NModal
      v-model:show="showTest"
      preset="card"
      :title="`条件试算：${testRef?.code ?? ''}@${testRef?.version ?? ''}`"
      style="width: 560px"
    >
      <p class="form-hint">
        仅按所填 facts 求值该版本 DSL 的 conditions（EQ/NE/EXISTS/IN/NOT_IN/CONTAINS/GTE/LTE），
        不校验策略状态、不写决策日志；不匹配时 decision 为 NO_MATCH。
      </p>
      <div class="panel-label">facts JSON</div>
      <NInput
        v-model:value="testFactsText"
        type="textarea"
        :rows="6"
        placeholder='{"tenantId":1}'
        style="margin-top: 6px"
      />
      <div v-if="testResult" class="result-box">
        <div class="tag-row">
          <NTag size="small" round :type="testResult.matched ? 'success' : 'default'">
            matched：{{ testResult.matched ? '是' : '否' }}
          </NTag>
          <NTag size="small" round>effect：{{ testResult.effect }}</NTag>
          <NTag size="small" round :type="decisionType(testResult.decision)">decision：{{ testResult.decision }}</NTag>
        </div>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showTest = false">关闭</NButton>
          <NButton type="primary" :loading="testing" @click="runTest">执行试算</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped src="./index.css"></style>
