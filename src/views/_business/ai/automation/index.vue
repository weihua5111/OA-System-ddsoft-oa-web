<script setup lang="tsx">
/**
 * 自动化任务。20261221-chenweihua：支持 6 段 Cron、一次性执行与 Webhook 触发，
 * 目标可为已发布智能体或已发布工作流；到期任务由后端每 30 秒扫描执行。
 */
import { h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDatePicker,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  archiveAutomation,
  createAutomation,
  deleteAutomation,
  fetchAgents,
  fetchAutomations,
  fetchWorkflows,
  runAutomationNow,
  updateAutomation
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiAgent, AiAutomation, AiWorkflow } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import {
  copyText,
  dateStrToTimestamp,
  errText,
  fmtTime,
  statusLabel,
  statusTagType,
  timestampToDateStr,
  triggerLabel
} from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import AiUsageLogDrawer from '../components/AiUsageLogDrawer.vue';
import AutomationArchiveModal from './AutomationArchiveModal.vue';

defineOptions({ name: 'AiAutomationPage' });

interface AutomationForm {
  id: string;
  name: string;
  triggerType: string;
  cronExpr: string;
  runAtTs: number | null;
  targetType: string;
  targetId: string | null;
  inputText: string;
  runAsUserId: string;
  enabled: boolean;
  maxRetries: number;
}

const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const rows = ref<AiAutomation[]>([]);
const agents = ref<AiAgent[]>([]);
const workflows = ref<AiWorkflow[]>([]);
const showModal = ref(false);
const saving = ref(false);
const runningId = ref('');
const showArchived = ref(false);
const form = ref<AutomationForm>(emptyForm());
// 20261230-chenweihua：自动化任务使用明细日志抽屉目标（按自动化任务 ID 查询运行记录）
const showLog = ref(false);
const logTarget = ref<{ id: string; name: string } | null>(null);

const triggerOptions = [
  { label: '定时 Cron', value: 'CRON' },
  { label: '一次性', value: 'ONCE' },
  { label: 'Webhook', value: 'WEBHOOK' }
];
const cronPresets = [
  { label: '每天 08:30', value: '0 30 8 * * *' },
  { label: '每个工作日 09:00', value: '0 0 9 * * MON-FRI' },
  { label: '每小时整点', value: '0 0 * * * *' },
  { label: '每周一 09:00', value: '0 0 9 * * MON' },
  { label: '每月 1 号 09:00', value: '0 0 9 1 * *' }
];
const targetOptions = [
  { label: '智能体', value: 'AGENT' },
  { label: '工作流', value: 'WORKFLOW' }
];

function emptyForm(): AutomationForm {
  return {
    id: '',
    name: '',
    triggerType: 'CRON',
    cronExpr: '0 0 9 * * MON-FRI',
    runAtTs: null,
    targetType: 'AGENT',
    targetId: null,
    inputText: '',
    runAsUserId: '',
    enabled: true,
    maxRetries: 3
  };
}

function agentName(id: string | null): string {
  const a = agents.value.find(x => x.id === id);
  return a ? a.name : id || '-';
}

function workflowName(id: string | null): string {
  const w = workflows.value.find(x => x.id === id);
  return w ? w.name : id || '-';
}

const columns: DataTableColumns<AiAutomation> = [
  { title: '任务名称', key: 'name', minWidth: 160, ellipsis: { tooltip: true } },
  { title: '触发方式', key: 'triggerType', width: 100, render: row => triggerLabel(row.triggerType) },
  {
    title: '触发规则',
    key: 'cronExpr',
    minWidth: 170,
    ellipsis: { tooltip: true },
    render: row => row.cronExpr || fmtTime(row.runAt) || (row.webhookKey ? `hooks/${row.webhookKey}` : '-')
  },
  {
    title: '执行目标',
    key: 'targetId',
    minWidth: 160,
    ellipsis: { tooltip: true },
    render: row =>
      row.targetType === 'WORKFLOW' ? `工作流：${workflowName(row.targetId)}` : `智能体：${agentName(row.targetId)}`
  },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    render: row =>
      h(NTag, { size: 'small', type: row.enabled ? 'success' : 'default', round: true }, () =>
        row.enabled ? '启用' : '停用'
      )
  },
  {
    title: '最近执行',
    key: 'lastRunTime',
    width: 150,
    render: row =>
      row.lastRunTime
        ? h('div', {}, [
            h('div', { class: 'cell-sub' }, fmtTime(row.lastRunTime)),
            h(NSpace, { size: 4, align: 'center' }, () => [
              h(NTag, { size: 'tiny', type: statusTagType(row.lastStatus), round: true }, () =>
                statusLabel(row.lastStatus)
              ),
              row.retryCount
                ? h(
                    NTag,
                    { size: 'tiny', type: 'warning', round: true },
                    () => `重试 ${row.retryCount}/${row.maxRetries ?? 0}`
                  )
                : null
            ])
          ])
        : '-'
  },
  {
    title: '下次执行',
    key: 'nextRunTime',
    width: 150,
    render: row =>
      row.nextRetryTime
        ? h('div', {}, [
            h('div', { class: 'cell-sub' }, `重试 ${fmtTime(row.nextRetryTime)}`),
            h(NTag, { size: 'tiny', type: 'warning', round: true }, () => '等待重试')
          ])
        : fmtTime(row.nextRunTime)
  },
  {
    title: '操作',
    key: 'actions',
    width: 340,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.automationExecute.code)
          ? h(
              NButton,
              {
                text: true,
                size: 'small',
                type: 'primary',
                loading: runningId.value === row.id,
                onClick: () => onRunNow(row)
              },
              () => '立即执行'
            )
          : null,
        row.triggerType === 'WEBHOOK' && row.webhookKey
          ? h(NButton, { text: true, size: 'small', onClick: () => copyWebhook(row) }, () => '复制 Webhook')
          : null,
        hasAuth(AI_PERMS.automationEdit.code)
          ? h(NButton, { text: true, size: 'small', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openLog(row) }, () => '日志'),
        hasAuth(AI_PERMS.automationEdit.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onArchive(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'warning' }, () => '归档'),
                default: () => `确认归档自动化「${row.name}」？归档后将停止调度，可在「已归档」中恢复。`
              }
            )
          : null,
        hasAuth(AI_PERMS.automationRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDelete(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除自动化「${row.name}」？`
              }
            )
          : null
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  try {
    const [autoList, agentList, wfList] = await Promise.all([fetchAutomations(), fetchAgents(), fetchWorkflows()]);
    rows.value = autoList;
    agents.value = agentList.filter(a => a.status === 'PUBLISHED');
    workflows.value = wfList.filter(w => w.publishedVersionId);
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function targetSelectOptions(): { label: string; value: string }[] {
  if (form.value.targetType === 'WORKFLOW') {
    return workflows.value.map(w => ({ label: w.name, value: w.id }));
  }
  return agents.value.map(a => ({ label: a.name, value: a.id }));
}

function openCreate(): void {
  form.value = emptyForm();
  showModal.value = true;
}

/** 20261230-chenweihua：打开该自动化任务的使用明细日志，审计每次触发的执行人与结果 */
function openLog(row: AiAutomation): void {
  logTarget.value = { id: row.id, name: row.name };
  showLog.value = true;
}

function openEdit(row: AiAutomation): void {
  form.value = {
    id: row.id,
    name: row.name,
    triggerType: row.triggerType,
    cronExpr: row.cronExpr || '',
    runAtTs: dateStrToTimestamp(row.runAt),
    targetType: row.targetType,
    targetId: row.targetId,
    inputText: row.inputText || '',
    runAsUserId: row.runAsUserId || '',
    enabled: row.enabled,
    maxRetries: row.maxRetries ?? 3
  };
  showModal.value = true;
}

async function save(): Promise<void> {
  if (!form.value.name.trim()) {
    message.warning('请填写任务名称');
    return;
  }
  if (!form.value.targetId) {
    message.warning('请选择执行目标（需已发布）');
    return;
  }
  if (form.value.triggerType === 'CRON' && !form.value.cronExpr.trim()) {
    message.warning('请填写 Cron 表达式（6 段：秒 分 时 日 月 周）');
    return;
  }
  if (form.value.triggerType === 'ONCE' && !form.value.runAtTs) {
    message.warning('请选择执行时间');
    return;
  }
  saving.value = true;
  try {
    const body = {
      name: form.value.name.trim(),
      triggerType: form.value.triggerType,
      cronExpr: form.value.triggerType === 'CRON' ? form.value.cronExpr.trim() : null,
      runAt: form.value.triggerType === 'ONCE' ? timestampToDateStr(form.value.runAtTs) : null,
      targetType: form.value.targetType,
      targetId: form.value.targetId,
      inputText: form.value.inputText.trim(),
      runAsUserId: form.value.runAsUserId.trim() || null,
      enabled: form.value.enabled,
      maxRetries: form.value.maxRetries
    };
    if (form.value.id) await updateAutomation(form.value.id, body);
    else await createAutomation(body);
    message.success('保存成功');
    showModal.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    saving.value = false;
  }
}

async function onRunNow(row: AiAutomation): Promise<void> {
  runningId.value = row.id;
  try {
    const res = await runAutomationNow(row.id);
    if (res.status === 'SUCCESS') message.success(`执行成功：${(res.output || '').slice(0, 60) || '已完成'}`);
    else if (res.nextRetryTime)
      message.warning(`执行失败，已安排第 ${res.retryCount} 次重试：${fmtTime(res.nextRetryTime)}`);
    else message.warning(`执行结束（${statusLabel(res.status)}）：${res.error || res.output || ''}`);
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    runningId.value = '';
  }
}

async function onArchive(row: AiAutomation): Promise<void> {
  try {
    await archiveAutomation(row.id, true);
    message.success('已归档，任务已停止调度');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onDelete(row: AiAutomation): Promise<void> {
  try {
    await deleteAutomation(row.id);
    message.success('删除成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function copyWebhook(row: AiAutomation): Promise<void> {
  const path = `/workai/hooks/${row.webhookKey}`;
  const ok = await copyText(`${window.location.origin}${path}`);
  if (ok) message.success(`已复制：POST ${path}，请求体 {"input":"可选输入"}`);
  else message.warning(`请手动配置 POST ${path}`);
}

useAiPageBridge({
  context: () => ({
    page: '自动化任务',
    total: rows.value.length,
    runningId: runningId.value,
    tasks: rows.value
      .slice(0, 20)
      .map(r => ({ id: r.id, name: r.name, triggerType: r.triggerType, enabled: r.enabled }))
  }),
  actions: [
    {
      code: 'automation.create',
      name: '打开新增自动化',
      description: '打开新增自动化任务弹窗，参数：{}',
      confirmText: '确认打开新增自动化任务表单？',
      run: () => {
        if (!hasAuth(AI_PERMS.automationAdd.code)) throw new Error('当前账号无新增自动化权限');
        openCreate();
        return '已打开新增自动化任务表单';
      }
    },
    {
      code: 'automation.run_now',
      name: '立即执行自动化任务',
      description: '按名称或 ID 立即执行某个自动化任务，参数：{"id":"任务ID"} 或 {"name":"任务名称"}',
      confirmText: '将立即执行该自动化任务（可能产生写操作），确认？',
      run: async args => {
        if (!hasAuth(AI_PERMS.automationExecute.code)) throw new Error('当前账号无自动化执行权限');
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        const target = rows.value.find(r => (id && r.id === id) || (name && r.name === name));
        if (!target) throw new Error('当前列表未找到该自动化任务，请先刷新');
        await onRunNow(target);
        return `已触发「${target.name}」立即执行`;
      }
    },
    {
      code: 'automation.refresh',
      name: '刷新自动化列表',
      description: '重新加载自动化任务列表，参数：{}',
      confirmText: '确认刷新自动化任务列表？',
      run: async () => {
        await load();
        return `已刷新，共 ${rows.value.length} 条`;
      }
    }
  ]
});

onMounted(load);
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">自动化任务</h2>
        <p class="ai-page-desc">按 Cron、指定时间或 Webhook 自动运行已发布的智能体 / 工作流</p>
      </div>
      <NSpace>
        <NButton @click="showArchived = true">已归档</NButton>
        <NButton v-if="hasAuth(AI_PERMS.automationAdd.code)" type="primary" @click="openCreate">新建自动化</NButton>
      </NSpace>
    </div>

    <NCard size="small">
      <NDataTable
        :columns="columns"
        :data="rows"
        :loading="loading"
        :row-key="row => row.id"
        :scroll-x="1260"
        size="small"
      />
    </NCard>

    <NModal v-model:show="showModal" preset="card" :title="form.id ? '编辑自动化' : '新建自动化'" style="width: 600px">
      <NForm :model="form" label-placement="left" label-width="100">
        <NFormItem label="任务名称">
          <NInput v-model:value="form.name" placeholder="如：每日晨报汇总" maxlength="80" />
        </NFormItem>
        <NFormItem label="触发方式">
          <NRadioGroup v-model:value="form.triggerType">
            <NRadio v-for="opt in triggerOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <template v-if="form.triggerType === 'CRON'">
          <NFormItem label="常用规则">
            <NSpace>
              <NButton
                v-for="preset in cronPresets"
                :key="preset.value"
                size="tiny"
                secondary
                @click="form.cronExpr = preset.value"
              >
                {{ preset.label }}
              </NButton>
            </NSpace>
          </NFormItem>
          <NFormItem label="Cron 表达式">
            <NInput v-model:value="form.cronExpr" placeholder="秒 分 时 日 月 周，如 0 0 9 * * MON-FRI" />
          </NFormItem>
        </template>
        <NFormItem v-else-if="form.triggerType === 'ONCE'" label="执行时间">
          <NDatePicker v-model:value="form.runAtTs" type="datetime" clearable style="width: 220px" />
        </NFormItem>
        <NFormItem v-else label="Webhook">
          <span class="tip-text">保存后自动生成不可猜测的 webhookKey，外部系统 POST /workai/hooks/{key} 即可触发</span>
        </NFormItem>
        <NFormItem label="目标类型">
          <NRadioGroup v-model:value="form.targetType" @update:value="form.targetId = null">
            <NRadio v-for="opt in targetOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="执行目标">
          <NSelect
            v-model:value="form.targetId"
            :options="targetSelectOptions()"
            filterable
            placeholder="仅展示已发布的智能体/工作流"
          />
        </NFormItem>
        <NFormItem label="输入内容">
          <NInput
            v-model:value="form.inputText"
            type="textarea"
            :rows="3"
            placeholder="传给智能体/工作流的固定输入；Webhook 调用时可被请求体 input 覆盖"
          />
        </NFormItem>
        <NFormItem label="执行身份用户ID">
          <NInput v-model:value="form.runAsUserId" placeholder="可选：以指定用户身份执行（默认任务创建人）" />
        </NFormItem>
        <NFormItem label="启用">
          <NSwitch v-model:value="form.enabled" />
        </NFormItem>
        <NFormItem label="失败重试次数">
          <NInputNumber v-model:value="form.maxRetries" :min="0" :max="10" style="width: 140px" />
          <span class="tip-text" style="margin-left: 8px">失败后按 30s 起指数退避重试，0 表示不重试</span>
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showModal = false">取消</NButton>
          <NButton type="primary" :loading="saving" @click="save">保存</NButton>
        </NSpace>
      </template>
    </NModal>

    <AutomationArchiveModal v-model:show="showArchived" @changed="load" />
    <AiUsageLogDrawer
      v-model:show="showLog"
      target-type="AUTOMATION"
      :target-id="logTarget?.id || null"
      :target-name="logTarget?.name || ''"
    />
  </div>
</template>

<style scoped>
.ai-page {
  padding: 16px;
}
.ai-page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}
.ai-page-title {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}
.ai-page-desc {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.6;
}
.tip-text {
  font-size: 12px;
  opacity: 0.65;
}
:deep(.cell-sub) {
  font-size: 12px;
  opacity: 0.55;
}
</style>
