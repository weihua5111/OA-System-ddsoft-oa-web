<script setup lang="tsx">
/**
 * 能力目录与调用权限。20261221-chenweihua：写操作默认需要审批，可单工具调整为始终审批/免审批；
 * ACL 规则用于限定角色/部门/用户能否调用某个工具（DENY 优先由后端判断）。
 */
import { computed, h, onMounted, ref } from 'vue';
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
  checkAclAccess,
  createAclRule,
  deleteAclRule,
  fetchAclRules,
  fetchAclSubjects,
  fetchCapabilities,
  testCapability,
  updateAclRule,
  updateCapability
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiAclCheckResult, AiAclRule, AiTool, AiToolTestResult } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { approvalModeLabel, errText, parseJsonObject, prettyJson, sideEffectLabel, subjectTypeLabel } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';

defineOptions({ name: 'AiCapabilityPage' });

interface AclForm {
  id: string;
  subjectType: string;
  subjectId: string;
  toolCode: string;
  effect: string;
  remark: string;
}

const message = useMessage();
const { hasAuth } = useAuth();

function sideEffectType(effect: string): 'success' | 'warning' | 'error' {
  if (effect === 'READ') return 'success';
  if (effect === 'WRITE') return 'warning';
  return 'error';
}

// ---- 能力目录 ----
const tools = ref<AiTool[]>([]);
const toolsLoading = ref(false);
const updatingCode = ref('');
const showTest = ref(false);
const testingTool = ref<AiTool | null>(null);
const testArgsText = ref('{}');
const testConfirm = ref(false);
const testRunning = ref(false);
const testResult = ref<AiToolTestResult | null>(null);
const activeTab = ref('tools');
const toolKeyword = ref('');
const aclToolFilter = ref<string | null>(null);
const aclRows = ref<AiAclRule[]>([]);
const aclToolOptions = ref<{ label: string; value: string }[]>([]);
const checkForm = ref({ subjectType: 'ALL', subjectId: '', toolCode: null as string | null });

const filteredTools = computed(() => {
  const kw = toolKeyword.value.trim().toLowerCase();
  if (!kw) return tools.value;
  return tools.value.filter(
    t =>
      t.name.toLowerCase().includes(kw) ||
      t.code.toLowerCase().includes(kw) ||
      t.description.toLowerCase().includes(kw) ||
      t.category.toLowerCase().includes(kw)
  );
});

const filteredAclRows = computed(() => {
  if (!aclToolFilter.value) return aclRows.value;
  return aclRows.value.filter(r => r.toolCode === aclToolFilter.value || r.toolCode === '*');
});

const approvalOptions = [
  { label: '默认(写操作审批)', value: 'INHERIT' },
  { label: '始终审批', value: 'ALWAYS' },
  { label: '免审批', value: 'DIRECT' }
];

const toolColumns: DataTableColumns<AiTool> = [
  {
    title: '能力',
    key: 'name',
    minWidth: 200,
    render: row =>
      h('div', {}, [h('div', { class: 'cell-title' }, row.name), h('div', { class: 'cell-sub' }, row.code)])
  },
  { title: '说明', key: 'description', ellipsis: { tooltip: true }, minWidth: 200 },
  { title: '分类', key: 'category', width: 90 },
  {
    title: '副作用',
    key: 'sideEffect',
    width: 90,
    render: row =>
      h(
        NTag,
        {
          size: 'small',
          type: sideEffectType(row.sideEffect),
          round: true
        },
        () => sideEffectLabel(row.sideEffect)
      )
  },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    render: row =>
      h(NSwitch, {
        value: row.enabled,
        size: 'small',
        disabled: !hasAuth(AI_PERMS.capabilityEdit.code) || updatingCode.value === row.code,
        'onUpdate:value': (val: boolean) => onToggleTool(row, val)
      })
  },
  {
    title: '审批策略',
    key: 'approvalMode',
    width: 170,
    render: row =>
      h(NSelect, {
        value: row.approvalMode || 'INHERIT',
        size: 'small',
        options: approvalOptions,
        disabled: !hasAuth(AI_PERMS.capabilityEdit.code) || updatingCode.value === row.code,
        'onUpdate:value': (val: string) => onChangeApproval(row, val)
      })
  },
  {
    title: '需审批',
    key: 'requiresApproval',
    width: 80,
    render: row => (row.requiresApproval ? h(NTag, { size: 'small', type: 'warning', round: true }, () => '是') : '否')
  },
  { title: '绑定智能体', key: 'agentCount', width: 100, align: 'right' },
  {
    title: '权限规则',
    key: 'acl',
    width: 140,
    render: row =>
      h('div', { class: 'acl-brief' }, [
        h('span', { class: 'acl-allow' }, `允许 ${row.aclAllowCount || 0}`),
        h('span', { class: 'acl-deny' }, `禁止 ${row.aclDenyCount || 0}`)
      ])
  },
  {
    title: '操作',
    key: 'actions',
    width: 160,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.aclList.code)
          ? h(
              NButton,
              {
                text: true,
                size: 'small',
                type: 'primary',
                onClick: () => {
                  aclToolFilter.value = row.code;
                  activeTab.value = 'acl';
                }
              },
              () => '配置权限'
            )
          : null,
        hasAuth(AI_PERMS.capabilityExecute.code)
          ? h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openTest(row) }, () => '试调用')
          : null
      ])
  }
];

async function loadTools(): Promise<void> {
  toolsLoading.value = true;
  try {
    tools.value = await fetchCapabilities();
  } catch (e) {
    message.error(errText(e));
  } finally {
    toolsLoading.value = false;
  }
}

async function onToggleTool(row: AiTool, enabled: boolean): Promise<void> {
  updatingCode.value = row.code;
  try {
    await updateCapability({ code: row.code, enabled, approvalMode: row.approvalMode || 'INHERIT', remark: '' });
    message.success(enabled ? '已启用该工具' : '已停用该工具');
    await loadTools();
  } catch (e) {
    message.error(errText(e));
  } finally {
    updatingCode.value = '';
  }
}

async function onChangeApproval(row: AiTool, approvalMode: string): Promise<void> {
  updatingCode.value = row.code;
  try {
    await updateCapability({ code: row.code, enabled: row.enabled, approvalMode, remark: '' });
    message.success(`审批策略已调整为：${approvalModeLabel(approvalMode)}`);
    await loadTools();
  } catch (e) {
    message.error(errText(e));
  } finally {
    updatingCode.value = '';
  }
}

function openTest(row: AiTool): void {
  testingTool.value = row;
  testResult.value = null;
  testConfirm.value = false;
  testArgsText.value = '{}';
  showTest.value = true;
}

async function runTest(): Promise<void> {
  if (!testingTool.value) return;
  const args = parseJsonObject(testArgsText.value);
  if (args === null) {
    message.warning('参数需为 JSON 对象，如 {"keyword":"张三"}');
    return;
  }
  testRunning.value = true;
  testResult.value = null;
  try {
    testResult.value = await testCapability({
      code: testingTool.value.code,
      args,
      confirm: testConfirm.value
    });
  } catch (e) {
    message.error(errText(e));
  } finally {
    testRunning.value = false;
  }
}

// ---- 调用权限 ----
const aclLoading = ref(false);
const showAcl = ref(false);
const savingAcl = ref(false);
const aclForm = ref<AclForm>(emptyAcl());

const subjectOptions = [
  { label: '全员', value: 'ALL' },
  { label: '角色', value: 'ROLE' },
  { label: '部门', value: 'DEPT' },
  { label: '岗位', value: 'POSITION' },
  { label: '用户', value: 'USER' }
];
const subjectOptionMap = ref<Record<string, { label: string; value: string }[]>>({});

async function ensureSubjectOptions(type: string): Promise<void> {
  if (!type || type === 'ALL' || subjectOptionMap.value[type]) return;
  try {
    const rows = await fetchAclSubjects(type);
    subjectOptionMap.value = {
      ...subjectOptionMap.value,
      [type]: rows.map(r => ({ label: r.label, value: String(r.id) }))
    };
  } catch {
    subjectOptionMap.value = { ...subjectOptionMap.value, [type]: [] };
  }
}

function subjectPlaceholder(type: string): string {
  if (type === 'ROLE') return '选择或输入角色 ID';
  if (type === 'DEPT') return '选择或输入部门 ID';
  if (type === 'POSITION') return '选择或输入岗位 ID';
  return '选择或输入用户 ID';
}

function onCheckSubjectTypeChange(val: string): void {
  checkForm.value.subjectId = '';
  ensureSubjectOptions(val).catch(() => undefined);
}

function onAclSubjectTypeChange(val: string): void {
  aclForm.value.subjectId = '';
  ensureSubjectOptions(val).catch(() => undefined);
}
const effectOptions = [
  { label: '允许 ALLOW', value: 'ALLOW' },
  { label: '禁止 DENY', value: 'DENY' }
];

const aclColumns: DataTableColumns<AiAclRule> = [
  { title: '主体类型', key: 'subjectType', width: 100, render: row => subjectTypeLabel(row.subjectType) },
  { title: '主体 ID', key: 'subjectId', width: 110, render: row => row.subjectId || '-' },
  {
    title: '工具编码',
    key: 'toolCode',
    width: 180,
    render: row => (row.toolCode === '*' ? '全部工具 (*)' : row.toolCode)
  },
  {
    title: '效果',
    key: 'effect',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: row.effect === 'ALLOW' ? 'success' : 'error', round: true }, () => row.effect)
  },
  { title: '备注', key: 'remark', ellipsis: { tooltip: true }, minWidth: 160 },
  {
    title: '操作',
    key: 'actions',
    width: 140,
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.aclEdit.code)
          ? h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openEditAcl(row) }, () => '编辑')
          : null,
        hasAuth(AI_PERMS.aclRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDeleteAcl(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => '确认删除该规则？'
              }
            )
          : null
      ])
  }
];

// ---- 权限检查（按授权对象模拟普通员工判定） ----
const showCheck = ref(false);
const checking = ref(false);
const checkResult = ref<AiAclCheckResult | null>(null);
const checkToolOptions = computed(() =>
  aclToolOptions.value.filter(o => o.value !== '*').sort((a, b) => a.label.localeCompare(b.label))
);

function openCheck(): void {
  checkForm.value = { subjectType: 'ALL', subjectId: '', toolCode: checkToolOptions.value[0]?.value || null };
  checkResult.value = null;
  showCheck.value = true;
}

async function runCheck(): Promise<void> {
  if (!checkForm.value.toolCode) {
    message.warning('请选择要检查的工具');
    return;
  }
  if (checkForm.value.subjectType !== 'ALL' && !checkForm.value.subjectId.trim()) {
    message.warning('请选择或填写角色/部门/岗位/用户 ID');
    return;
  }
  checking.value = true;
  checkResult.value = null;
  try {
    checkResult.value = await checkAclAccess({
      subjectType: checkForm.value.subjectType,
      subjectId: checkForm.value.subjectType === 'ALL' ? '' : checkForm.value.subjectId.trim(),
      toolCode: checkForm.value.toolCode
    });
  } catch (e) {
    message.error(errText(e));
  } finally {
    checking.value = false;
  }
}

function emptyAcl(): AclForm {
  return { id: '', subjectType: 'ALL', subjectId: '', toolCode: '*', effect: 'ALLOW', remark: '' };
}

async function loadAcl(): Promise<void> {
  aclLoading.value = true;
  try {
    aclRows.value = await fetchAclRules();
    aclToolOptions.value = [
      { label: '全部工具 (*)', value: '*' },
      ...tools.value.map(t => ({ label: `${t.name}（${t.code}）`, value: t.code }))
    ];
  } catch (e) {
    message.error(errText(e));
  } finally {
    aclLoading.value = false;
  }
}

function openCreateAcl(): void {
  const preset = aclToolFilter.value || '*';
  aclForm.value = { ...emptyAcl(), toolCode: preset };
  showAcl.value = true;
}

function openEditAcl(row: AiAclRule): void {
  aclForm.value = {
    id: row.id,
    subjectType: row.subjectType,
    subjectId: row.subjectId || '',
    toolCode: row.toolCode || '*',
    effect: row.effect,
    remark: row.remark || ''
  };
  ensureSubjectOptions(row.subjectType).catch(() => undefined);
  showAcl.value = true;
}

async function saveAcl(): Promise<void> {
  if (aclForm.value.subjectType !== 'ALL' && !aclForm.value.subjectId.trim()) {
    message.warning('请选择或填写主体 ID（角色/部门/岗位/用户 ID）');
    return;
  }
  savingAcl.value = true;
  try {
    const body = {
      subjectType: aclForm.value.subjectType,
      subjectId: aclForm.value.subjectType === 'ALL' ? '' : aclForm.value.subjectId.trim(),
      toolCode: aclForm.value.toolCode,
      effect: aclForm.value.effect,
      remark: aclForm.value.remark.trim()
    };
    if (aclForm.value.id) await updateAclRule(aclForm.value.id, body);
    else await createAclRule(body);
    message.success('保存成功');
    showAcl.value = false;
    await loadAcl();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingAcl.value = false;
  }
}

async function onDeleteAcl(row: AiAclRule): Promise<void> {
  try {
    await deleteAclRule(row.id);
    message.success('删除成功');
    await loadAcl();
  } catch (e) {
    message.error(errText(e));
  }
}

useAiPageBridge({
  context: () => ({
    page: '能力与权限',
    activeTab: activeTab.value,
    toolKeyword: toolKeyword.value,
    toolCount: tools.value.length,
    filteredToolCount: filteredTools.value.length,
    aclCount: aclRows.value.length
  }),
  actions: [
    {
      code: 'capability.filter_tools',
      name: '搜索能力目录',
      description: '按名称/编码/分类关键词筛选能力列表，参数：{"keyword":"搜索词"}',
      confirmText: '确认按该关键词筛选能力目录？',
      run: args => {
        activeTab.value = 'tools';
        toolKeyword.value = typeof args.keyword === 'string' ? args.keyword.trim() : '';
        return `已按“${toolKeyword.value || '全部'}”筛选，命中 ${filteredTools.value.length} 条`;
      }
    },
    {
      code: 'capability.switch_tab',
      name: '切换能力与权限标签页',
      description: '在能力目录与调用权限之间切换，参数：{"tab":"tools|acl"}',
      confirmText: '确认切换标签页？',
      run: args => {
        const tab = typeof args.tab === 'string' ? args.tab.trim() : '';
        if (tab !== 'tools' && tab !== 'acl') throw new Error('tab 仅支持 tools / acl');
        activeTab.value = tab;
        return `已切换到「${tab === 'tools' ? '能力目录' : '调用权限'}」`;
      }
    },
    {
      code: 'capability.open_test',
      name: '打开能力试调用',
      description: '按名称或编码打开某个能力的试调用弹窗，参数：{"code":"能力编码"} 或 {"name":"能力名称"}',
      confirmText: '确认打开该能力的试调用弹窗？',
      run: args => {
        if (!hasAuth(AI_PERMS.capabilityExecute.code)) throw new Error('当前账号无能力试调用权限');
        const code = typeof args.code === 'string' ? args.code.trim() : '';
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        const target = tools.value.find(t => (code && t.code === code) || (name && t.name === name));
        if (!target) throw new Error('当前能力目录未找到该工具，请先刷新');
        openTest(target);
        return `已打开「${target.name}」试调用弹窗`;
      }
    }
  ]
});

onMounted(async () => {
  await loadTools();
  await loadAcl();
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">能力与权限</h2>
        <p class="ai-page-desc">管理智能体可调用的平台工具、审批策略与调用 ACL</p>
      </div>
    </div>
    <NCard size="small">
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane name="tools" tab="能力目录">
          <div class="tab-toolbar">
            <span class="tab-hint">
              共 {{ tools.length }} 个工具（当前显示 {{ filteredTools.length }} 个），写/高危操作默认进入审批队列
            </span>
            <NSpace>
              <NInput
                v-model:value="toolKeyword"
                size="small"
                clearable
                placeholder="搜索能力名称/编码/分类"
                style="width: 220px"
              />
              <NButton size="small" :loading="toolsLoading" @click="loadTools">刷新</NButton>
            </NSpace>
          </div>
          <NDataTable
            :columns="toolColumns"
            :data="filteredTools"
            :loading="toolsLoading"
            :row-key="row => row.code"
            :scroll-x="1320"
            size="small"
          />
        </NTabPane>
        <NTabPane name="acl" tab="调用权限">
          <div class="tab-toolbar">
            <span class="tab-hint">DENY 优先于 ALLOW；未命中任何规则默认拒绝；管理员不受 ACL 限制</span>
            <NSpace>
              <NSelect
                v-model:value="aclToolFilter"
                :options="aclToolOptions"
                size="small"
                clearable
                filterable
                placeholder="按工具筛选规则"
                style="width: 240px"
              />
              <NButton size="small" :loading="aclLoading" @click="loadAcl">刷新</NButton>
              <NButton v-if="hasAuth(AI_PERMS.aclList.code)" size="small" @click="openCheck">权限检查</NButton>
              <NButton v-if="hasAuth(AI_PERMS.aclAdd.code)" size="small" type="primary" @click="openCreateAcl">
                新增规则
              </NButton>
            </NSpace>
          </div>
          <NDataTable
            :columns="aclColumns"
            :data="filteredAclRows"
            :loading="aclLoading"
            :row-key="row => row.id"
            size="small"
          />
        </NTabPane>
      </NTabs>
    </NCard>

    <NModal v-model:show="showTest" preset="card" :title="`试调用：${testingTool?.name || ''}`" style="width: 640px">
      <div class="test-hint">
        <NTag size="small" :type="testingTool?.sideEffect === 'READ' ? 'success' : 'warning'" round>
          {{ sideEffectLabel(testingTool?.sideEffect) }}
        </NTag>
        <span>{{ testingTool?.description }}</span>
      </div>
      <div class="test-label">参数 JSON</div>
      <NInput v-model:value="testArgsText" type="textarea" :rows="5" placeholder='{"keyword":"张三"}' />
      <div v-if="testingTool && testingTool.sideEffect !== 'READ'" class="test-confirm">
        <NSwitch v-model:value="testConfirm" size="small" />
        <span>我确认以测试身份真实执行该{{ testingTool.sideEffect === 'DANGEROUS' ? '高危' : '写' }}操作</span>
      </div>
      <div v-if="testResult" class="test-result">
        <div class="test-result-head">
          <NTag size="small" :type="testResult.success ? 'success' : 'error'" round>
            {{ testResult.success ? '成功' : '未执行/失败' }} · {{ testResult.status }} · {{ testResult.durationMs }}ms
          </NTag>
        </div>
        <pre class="test-pre">{{ testResult.text }}</pre>
        <pre v-if="testResult.result" class="test-pre">{{ prettyJson(testResult.result) }}</pre>
      </div>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showTest = false">关闭</NButton>
          <NButton type="primary" :loading="testRunning" @click="runTest">执行</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal v-model:show="showCheck" preset="card" title="权限检查" style="width: 520px">
      <p class="check-desc">按所选授权对象模拟普通员工，检查其能否调用指定工具（管理员身份不参与检查）。</p>
      <NForm :model="checkForm" label-placement="left" label-width="90">
        <NFormItem label="授权对象">
          <NSelect
            v-model:value="checkForm.subjectType"
            :options="subjectOptions"
            @update:value="onCheckSubjectTypeChange"
          />
        </NFormItem>
        <NFormItem v-if="checkForm.subjectType !== 'ALL'" label="对象 ID">
          <NSelect
            v-if="(subjectOptionMap[checkForm.subjectType] || []).length"
            v-model:value="checkForm.subjectId"
            :options="subjectOptionMap[checkForm.subjectType]"
            filterable
            :placeholder="subjectPlaceholder(checkForm.subjectType)"
          />
          <NInput v-else v-model:value="checkForm.subjectId" :placeholder="subjectPlaceholder(checkForm.subjectType)" />
        </NFormItem>
        <NFormItem label="工具">
          <NSelect
            v-model:value="checkForm.toolCode"
            :options="checkToolOptions"
            filterable
            placeholder="选择要检查的工具"
          />
        </NFormItem>
      </NForm>
      <NCard v-if="checkResult" size="small" embedded>
        <NSpace align="center">
          <NTag :type="checkResult.allowed ? 'success' : 'error'" round>
            {{ checkResult.allowed ? '允许调用' : '拒绝调用' }}
          </NTag>
          <span class="check-reason">{{ checkResult.reason }}</span>
        </NSpace>
      </NCard>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showCheck = false">关闭</NButton>
          <NButton type="primary" :loading="checking" @click="runCheck">检查</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      v-model:show="showAcl"
      preset="card"
      :title="aclForm.id ? '编辑调用权限' : '新增调用权限'"
      style="width: 520px"
    >
      <NForm :model="aclForm" label-placement="left" label-width="90">
        <NFormItem label="主体类型">
          <NSelect
            v-model:value="aclForm.subjectType"
            :options="subjectOptions"
            @update:value="onAclSubjectTypeChange"
          />
        </NFormItem>
        <NFormItem v-if="aclForm.subjectType !== 'ALL'" label="主体 ID">
          <NSelect
            v-if="(subjectOptionMap[aclForm.subjectType] || []).length"
            v-model:value="aclForm.subjectId"
            :options="subjectOptionMap[aclForm.subjectType]"
            filterable
            :placeholder="subjectPlaceholder(aclForm.subjectType)"
          />
          <NInput v-else v-model:value="aclForm.subjectId" :placeholder="subjectPlaceholder(aclForm.subjectType)" />
        </NFormItem>
        <NFormItem label="工具">
          <NSelect v-model:value="aclForm.toolCode" :options="aclToolOptions" />
        </NFormItem>
        <NFormItem label="规则效果">
          <NSelect v-model:value="aclForm.effect" :options="effectOptions" />
        </NFormItem>
        <NFormItem label="备注">
          <NInput v-model:value="aclForm.remark" maxlength="300" />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showAcl = false">取消</NButton>
          <NButton type="primary" :loading="savingAcl" @click="saveAcl">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped src="./index.css"></style>
