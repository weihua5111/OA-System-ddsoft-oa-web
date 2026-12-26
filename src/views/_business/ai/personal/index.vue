<script setup lang="tsx">
/**
 * 个人空间。20261221-chenweihua：员工处理分配给自己的写操作审批、维护个人长期记忆并查看用量。
 */
import { h, onMounted, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NGi,
  NGrid,
  NInput,
  NModal,
  NPopconfirm,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NStatistic,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  createMemory,
  deleteMemory,
  fetchMemories,
  fetchMyApprovals,
  fetchMyUsage,
  myApprove,
  myCancel,
  myReject,
  toggleMemory
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiApproval, AiMemory, AiMyUsage, AiRun } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import {
  approvalStatusLabel,
  approvalStatusType,
  errText,
  fmtTime,
  formatNumber,
  statusLabel,
  statusTagType,
  triggerLabel
} from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import PersonalConversations from './PersonalConversations.vue';

defineOptions({ name: 'AiPersonalPage' });

const message = useMessage();
const { hasAuth } = useAuth();

// ---- 我的审批 ----
const approvalLoading = ref(false);
const approvals = ref<AiApproval[]>([]);
const pendingCount = ref(0);
const approvalStatus = ref<string>('PENDING');
const actingId = ref('');
const showReject = ref(false);
const rejectTarget = ref<AiApproval | null>(null);
const rejectReason = ref('');
const rejecting = ref(false);

const approvalColumns: DataTableColumns<AiApproval> = [
  {
    title: '工具',
    key: 'toolName',
    minWidth: 160,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.toolName || row.toolCode),
        h('div', { class: 'cell-sub' }, row.toolCode)
      ])
  },
  { title: '参数摘要', key: 'summary', minWidth: 200, ellipsis: { tooltip: true } },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: approvalStatusType(row.status), round: true }, () =>
        approvalStatusLabel(row.status)
      )
  },
  { title: '创建时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  { title: '过期时间', key: 'expireTime', width: 160, render: row => fmtTime(row.expireTime) },
  {
    title: '操作',
    key: 'actions',
    width: 190,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        row.status === 'PENDING' && (row.toolCode === 'workflow.confirm' || hasAuth(AI_PERMS.approvalApprove.code))
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onApprove(row) },
              {
                trigger: () =>
                  h(
                    NButton,
                    { text: true, size: 'small', type: 'success', loading: actingId.value === row.id },
                    () => '通过'
                  ),
                default: () => '通过后将立即执行该操作，确认？'
              }
            )
          : null,
        row.status === 'PENDING' && (row.toolCode === 'workflow.confirm' || hasAuth(AI_PERMS.approvalReject.code))
          ? h(NButton, { text: true, size: 'small', type: 'error', onClick: () => openReject(row) }, () => '驳回')
          : null,
        row.status === 'PENDING'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onCancel(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small' }, () => '取消'),
                default: () => '确认取消该审批？'
              }
            )
          : null
      ])
  }
];

async function loadApprovals(): Promise<void> {
  approvalLoading.value = true;
  try {
    const res = await fetchMyApprovals(approvalStatus.value || undefined);
    approvals.value = res.rows || [];
    pendingCount.value = Number(res.pendingCount || 0);
  } catch (e) {
    message.error(errText(e));
  } finally {
    approvalLoading.value = false;
  }
}

async function onApprove(row: AiApproval): Promise<void> {
  actingId.value = row.id;
  try {
    await myApprove(row.id);
    message.success('已通过并执行');
    await loadApprovals();
  } catch (e) {
    message.error(errText(e));
  } finally {
    actingId.value = '';
  }
}

function openReject(row: AiApproval): void {
  rejectTarget.value = row;
  rejectReason.value = '';
  showReject.value = true;
}

async function confirmReject(): Promise<void> {
  if (!rejectTarget.value) return;
  if (!rejectReason.value.trim()) {
    message.warning('请填写驳回原因');
    return;
  }
  rejecting.value = true;
  try {
    await myReject(rejectTarget.value.id, rejectReason.value.trim());
    message.success('已驳回');
    showReject.value = false;
    await loadApprovals();
  } catch (e) {
    message.error(errText(e));
  } finally {
    rejecting.value = false;
  }
}

async function onCancel(row: AiApproval): Promise<void> {
  actingId.value = row.id;
  try {
    await myCancel(row.id);
    message.success('已取消');
    await loadApprovals();
  } catch (e) {
    message.error(errText(e));
  } finally {
    actingId.value = '';
  }
}

// ---- 我的记忆 ----
const memoryLoading = ref(false);
const memories = ref<AiMemory[]>([]);
const showMemory = ref(false);
const savingMemory = ref(false);
const memoryCategory = ref('PREFERENCE');
const memoryContent = ref('');
const togglingId = ref('');
const categoryOptions = [
  { label: '偏好', value: 'PREFERENCE' },
  { label: '事实', value: 'FACT' },
  { label: '习惯', value: 'HABIT' },
  { label: '其他', value: 'OTHER' }
];

const memoryColumns: DataTableColumns<AiMemory> = [
  {
    title: '分类',
    key: 'category',
    width: 90,
    render: row => h(NTag, { size: 'small', round: true }, () => categoryLabel(row.category))
  },
  { title: '内容', key: 'content', minWidth: 280, ellipsis: { tooltip: true } },
  { title: '来源', key: 'source', width: 90 },
  { title: '创建时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  {
    title: '启用',
    key: 'enabled',
    width: 80,
    render: row =>
      h(NSwitch, {
        value: row.enabled,
        size: 'small',
        disabled: !hasAuth(AI_PERMS.memoryAdd.code) || togglingId.value === row.id,
        'onUpdate:value': (val: boolean) => onToggleMemory(row, val)
      })
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    render: row =>
      hasAuth(AI_PERMS.memoryRemove.code)
        ? h(
            NPopconfirm,
            { onPositiveClick: () => onDeleteMemory(row) },
            {
              trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
              default: () => '确认删除这条记忆？'
            }
          )
        : null
  }
];

function categoryLabel(category: string): string {
  return categoryOptions.find(o => o.value === category)?.label || category || '其他';
}

async function loadMemories(): Promise<void> {
  memoryLoading.value = true;
  try {
    memories.value = await fetchMemories();
  } catch (e) {
    message.error(errText(e));
  } finally {
    memoryLoading.value = false;
  }
}

function openAddMemory(): void {
  memoryCategory.value = 'PREFERENCE';
  memoryContent.value = '';
  showMemory.value = true;
}

async function saveMemory(): Promise<void> {
  if (!memoryContent.value.trim()) {
    message.warning('请填写记忆内容');
    return;
  }
  savingMemory.value = true;
  try {
    await createMemory({ category: memoryCategory.value, content: memoryContent.value.trim() });
    message.success('已添加，后续对话将参考该记忆');
    showMemory.value = false;
    await loadMemories();
  } catch (e) {
    message.error(errText(e));
  } finally {
    savingMemory.value = false;
  }
}

async function onToggleMemory(row: AiMemory, enabled: boolean): Promise<void> {
  togglingId.value = row.id;
  try {
    await toggleMemory(row.id, enabled);
    message.success(enabled ? '已启用' : '已停用');
    await loadMemories();
  } catch (e) {
    message.error(errText(e));
  } finally {
    togglingId.value = '';
  }
}

async function onDeleteMemory(row: AiMemory): Promise<void> {
  try {
    await deleteMemory(row.id);
    message.success('删除成功');
    await loadMemories();
  } catch (e) {
    message.error(errText(e));
  }
}

// ---- 我的用量 ----
const usageLoading = ref(false);
const usageDays = ref(30);
const usage = ref<AiMyUsage | null>(null);

const recentColumns: DataTableColumns<AiRun> = [
  { title: '时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  { title: '触发', key: 'triggerType', width: 90, render: row => triggerLabel(row.triggerType) },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), round: true }, () => statusLabel(row.status))
  },
  { title: '模型', key: 'modelName', width: 140, ellipsis: { tooltip: true }, render: row => row.modelName || '-' },
  { title: 'Token', key: 'totalTokens', width: 90, align: 'right' },
  { title: '耗时', key: 'durationMs', width: 90, render: row => `${row.durationMs || 0}ms` },
  { title: '输入', key: 'inputText', minWidth: 200, ellipsis: { tooltip: true }, render: row => row.inputText || '-' }
];

async function loadUsage(): Promise<void> {
  usageLoading.value = true;
  try {
    usage.value = await fetchMyUsage(usageDays.value);
  } catch (e) {
    message.error(errText(e));
  } finally {
    usageLoading.value = false;
  }
}

const PERSONAL_APPROVAL_STATUSES = ['PENDING', 'EXECUTING', 'SUCCESS', 'FAILED', 'REJECTED', 'CANCELLED', 'EXPIRED'];

useAiPageBridge({
  context: () => ({
    page: '个人空间',
    approvalStatus: approvalStatus.value || 'ALL',
    approvalCount: approvals.value.length,
    pendingCount: pendingCount.value,
    memoryCount: memories.value.length,
    usageDays: usageDays.value
  }),
  actions: [
    {
      code: 'personal.filter_approvals',
      name: '筛选我的审批',
      description:
        '按状态筛选我的审批列表，参数：{"status":"PENDING|EXECUTING|SUCCESS|FAILED|REJECTED|CANCELLED|EXPIRED"}，留空表示全部',
      confirmText: '确认调整我的审批筛选状态？',
      run: async args => {
        if (typeof args.status === 'string') {
          const next = args.status.trim().toUpperCase();
          if (next && !PERSONAL_APPROVAL_STATUSES.includes(next)) throw new Error(`不支持的状态：${args.status}`);
          approvalStatus.value = next;
        }
        await loadApprovals();
        return `已筛选我的审批：状态=${approvalStatus.value || '全部'}，共 ${approvals.value.length} 条`;
      }
    },
    {
      code: 'personal.add_memory_form',
      name: '打开新增记忆',
      description: '打开新增个人长期记忆弹窗，参数：{}',
      confirmText: '确认打开新增记忆表单？',
      run: () => {
        if (!hasAuth(AI_PERMS.memoryAdd.code)) throw new Error('当前账号无新增记忆权限');
        openAddMemory();
        return '已打开新增记忆表单';
      }
    },
    {
      code: 'personal.refresh',
      name: '刷新个人空间数据',
      description: '重新加载我的审批、记忆与用量，参数：{}',
      confirmText: '确认刷新个人空间数据？',
      run: async () => {
        await Promise.all([loadApprovals(), loadMemories(), loadUsage()]);
        return `已刷新：审批 ${approvals.value.length} 条、记忆 ${memories.value.length} 条`;
      }
    }
  ]
});

onMounted(async () => {
  await Promise.all([loadApprovals(), loadMemories(), loadUsage()]);
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">我的空间</h2>
        <p class="ai-page-desc">处理智能体触发的写操作审批，管理个人长期记忆与用量</p>
      </div>
    </div>

    <NCard size="small">
      <NTabs type="line" animated>
        <NTabPane v-if="hasAuth(AI_PERMS.assistantList.code)" name="chat" tab="我的助手/会话">
          <PersonalConversations />
        </NTabPane>
        <NTabPane name="approvals" :tab="`我的审批${pendingCount ? `(${pendingCount})` : ''}`">
          <div class="filter-bar">
            <NRadioGroup v-model:value="approvalStatus" @update:value="loadApprovals">
              <NRadio value="PENDING">待审批</NRadio>
              <NRadio value="">全部</NRadio>
            </NRadioGroup>
            <NButton size="small" :loading="approvalLoading" @click="loadApprovals">刷新</NButton>
          </div>
          <NDataTable
            :columns="approvalColumns"
            :data="approvals"
            :loading="approvalLoading"
            :row-key="row => row.id"
            :scroll-x="1000"
            size="small"
          />
        </NTabPane>

        <NTabPane name="memories" tab="我的记忆">
          <div class="filter-bar">
            <span class="tab-hint">启用的记忆会在你与任意智能体对话时自动注入（最多 20 条）</span>
            <NSpace>
              <NButton size="small" :loading="memoryLoading" @click="loadMemories">刷新</NButton>
              <NButton v-if="hasAuth(AI_PERMS.memoryAdd.code)" size="small" type="primary" @click="openAddMemory">
                添加记忆
              </NButton>
            </NSpace>
          </div>
          <NDataTable
            :columns="memoryColumns"
            :data="memories"
            :loading="memoryLoading"
            :row-key="row => row.id"
            size="small"
          />
        </NTabPane>

        <NTabPane name="usage" tab="我的用量">
          <div class="filter-bar">
            <NSelect
              v-model:value="usageDays"
              :options="[
                { label: '近 7 天', value: 7 },
                { label: '近 30 天', value: 30 },
                { label: '近 90 天', value: 90 }
              ]"
              style="width: 130px"
              @update:value="loadUsage"
            />
            <NButton size="small" :loading="usageLoading" @click="loadUsage">刷新</NButton>
          </div>
          <NGrid :cols="4" :x-gap="12" :y-gap="12" class="usage-cards">
            <NGi>
              <NCard size="small"><NStatistic label="运行次数" :value="formatNumber(usage?.totalRuns)" /></NCard>
            </NGi>
            <NGi>
              <NCard size="small"><NStatistic label="Token 消耗" :value="formatNumber(usage?.totalTokens)" /></NCard>
            </NGi>
            <NGi>
              <NCard size="small"><NStatistic label="失败次数" :value="formatNumber(usage?.failedRuns)" /></NCard>
            </NGi>
            <NGi>
              <NCard size="small"><NStatistic label="待我审批" :value="formatNumber(usage?.pendingApprovals)" /></NCard>
            </NGi>
          </NGrid>
          <NDataTable
            :columns="recentColumns"
            :data="usage?.recent || []"
            :loading="usageLoading"
            :row-key="row => row.id"
            :scroll-x="900"
            size="small"
            class="usage-table"
          />
        </NTabPane>
      </NTabs>
    </NCard>

    <NModal v-model:show="showReject" preset="card" title="驳回审批" style="width: 460px">
      <div class="reject-tip">驳回「{{ rejectTarget?.toolName }}」：{{ rejectTarget?.summary }}</div>
      <NInput
        v-model:value="rejectReason"
        type="textarea"
        :rows="3"
        placeholder="请填写驳回原因（必填）"
        maxlength="300"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showReject = false">取消</NButton>
          <NButton type="error" :loading="rejecting" @click="confirmReject">确认驳回</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal v-model:show="showMemory" preset="card" title="添加记忆" style="width: 480px">
      <NSelect v-model:value="memoryCategory" :options="categoryOptions" class="memory-cat" />
      <NInput
        v-model:value="memoryContent"
        type="textarea"
        :rows="4"
        placeholder="例如：我的汇报材料习惯用「背景-进展-风险-计划」四段式"
        maxlength="500"
      />
      <template #footer>
        <NSpace justify="end">
          <NButton @click="showMemory = false">取消</NButton>
          <NButton type="primary" :loading="savingMemory" @click="saveMemory">保存</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped src="./index.css"></style>
