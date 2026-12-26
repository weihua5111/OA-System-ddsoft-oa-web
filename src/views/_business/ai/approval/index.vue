<script setup lang="tsx">
/**
 * 写操作审批。20261221-chenweihua：通过后后端原子抢占并执行工具，执行结果回写会话消息；
 * 驳回/取消均需记录原因，便于审计追溯。
 */
import { h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NCard,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { approveApproval, cancelApproval, fetchApprovals, fetchCapabilities, rejectApproval } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiApproval, AiTool } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { approvalStatusLabel, approvalStatusType, errText, fmtTime, prettyJson } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';

defineOptions({ name: 'AiApprovalPage' });

const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const rows = ref<AiApproval[]>([]);
const filterStatus = ref<string | null>('PENDING');
const filterTool = ref<string | null>(null);
const toolOptions = ref<{ label: string; value: string }[]>([]);
const actingId = ref('');
const detail = ref<AiApproval | null>(null);
const showDetail = ref(false);
const showReject = ref(false);
const rejectReason = ref('');
const rejecting = ref(false);
const rejectTarget = ref<AiApproval | null>(null);

const pagination = reactive({
  page: 1,
  pageSize: 20,
  itemCount: 0,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: ({ itemCount }: { itemCount?: number }) => `共 ${itemCount ?? 0} 条`,
  onChange: (page: number) => {
    pagination.page = page;
    load();
  },
  onUpdatePageSize: (size: number) => {
    pagination.pageSize = size;
    pagination.page = 1;
    load();
  }
});

const statusOptions = [
  { label: '待审批', value: 'PENDING' },
  { label: '执行中', value: 'EXECUTING' },
  { label: '已通过', value: 'SUCCESS' },
  { label: '执行失败', value: 'FAILED' },
  { label: '已驳回', value: 'REJECTED' },
  { label: '已取消', value: 'CANCELLED' },
  { label: '已过期', value: 'EXPIRED' }
];

const columns: DataTableColumns<AiApproval> = [
  {
    title: '工具',
    key: 'toolName',
    minWidth: 150,
    render: row =>
      h('div', {}, [
        h('div', { class: 'cell-title' }, row.toolName || row.toolCode),
        h('div', { class: 'cell-sub' }, row.toolCode)
      ])
  },
  { title: '参数摘要', key: 'summary', ellipsis: { tooltip: true }, minWidth: 220 },
  {
    title: '状态',
    key: 'status',
    width: 100,
    render: row =>
      h(NTag, { size: 'small', type: approvalStatusType(row.status), round: true }, () =>
        approvalStatusLabel(row.status)
      )
  },
  { title: '发起人', key: 'userId', width: 100 },
  { title: '创建时间', key: 'createTime', width: 160, render: row => fmtTime(row.createTime) },
  { title: '过期时间', key: 'expireTime', width: 160, render: row => fmtTime(row.expireTime) },
  {
    title: '操作',
    key: 'actions',
    width: 230,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        h(NButton, { text: true, size: 'small', onClick: () => openDetail(row) }, () => '详情'),
        row.status === 'PENDING' && hasAuth(AI_PERMS.approvalApprove.code)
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
                default: () => '通过后将立即执行该写操作，确认？'
              }
            )
          : null,
        row.status === 'PENDING' && hasAuth(AI_PERMS.approvalReject.code)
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

async function load(): Promise<void> {
  loading.value = true;
  try {
    const res = await fetchApprovals({
      status: filterStatus.value || undefined,
      toolCode: filterTool.value || undefined,
      pageNum: pagination.page,
      pageSize: pagination.pageSize
    });
    rows.value = res.rows || [];
    pagination.itemCount = Number(res.total || 0);
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function search(): void {
  pagination.page = 1;
  load();
}

function openDetail(row: AiApproval): void {
  detail.value = row;
  showDetail.value = true;
}

async function onApprove(row: AiApproval): Promise<void> {
  actingId.value = row.id;
  try {
    await approveApproval(row.id);
    message.success('已通过并执行');
    await load();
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
    await rejectApproval(rejectTarget.value.id, rejectReason.value.trim());
    message.success('已驳回');
    showReject.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    rejecting.value = false;
  }
}

async function onCancel(row: AiApproval): Promise<void> {
  actingId.value = row.id;
  try {
    await cancelApproval(row.id);
    message.success('已取消');
    await load();
  } catch (e) {
    message.error(errText(e));
  } finally {
    actingId.value = '';
  }
}

useAiPageBridge({
  context: () => ({
    page: '写操作审批',
    filterStatus: filterStatus.value || 'ALL',
    filterTool: filterTool.value || 'ALL',
    total: pagination.itemCount,
    statuses: [...new Set(rows.value.map(r => r.status))]
  }),
  actions: [
    {
      code: 'approval.filter',
      name: '筛选审批列表',
      description:
        '按状态与工具编码筛选审批列表，参数：{"status":"PENDING|SUCCESS|REJECTED|FAILED|CANCELLED|EXPIRED|EXECUTING"}，{toolCode} 可选',
      confirmText: '确认调整审批列表筛选条件？',
      run: async args => {
        if (typeof args.status === 'string') {
          const next = args.status.trim().toUpperCase();
          if (next && !statusOptions.some(opt => opt.value === next)) throw new Error(`不支持的状态：${args.status}`);
          filterStatus.value = next || null;
        }
        if (typeof args.toolCode === 'string') {
          filterTool.value = args.toolCode.trim() || null;
        }
        pagination.page = 1;
        await load();
        return `已筛选：状态=${filterStatus.value || '全部'}，工具=${filterTool.value || '全部'}，共 ${pagination.itemCount} 条`;
      }
    },
    {
      code: 'approval.refresh',
      name: '刷新审批列表',
      description: '按当前筛选条件重新加载审批列表，参数：{}',
      confirmText: '确认刷新审批列表？',
      run: async () => {
        await load();
        return `已刷新，共 ${pagination.itemCount} 条`;
      }
    },
    {
      code: 'approval.open_detail',
      name: '查看审批详情',
      description: '按审批单 ID 打开详情弹窗，参数：{"id":"审批单ID"}',
      confirmText: '确认打开该审批单详情？',
      run: args => {
        const id = typeof args.id === 'string' ? args.id : '';
        const target = rows.value.find(r => r.id === id);
        if (!target) throw new Error('当前列表未找到该审批单，请先刷新或筛选');
        openDetail(target);
        return `已打开「${target.toolName || target.toolCode}」审批详情`;
      }
    }
  ]
});

onMounted(async () => {
  try {
    const tools: AiTool[] = await fetchCapabilities();
    toolOptions.value = tools.map(t => ({ label: `${t.name}（${t.code}）`, value: t.code }));
  } catch {
    toolOptions.value = [];
  }
  await load();
});
</script>

<template>
  <div class="ai-page">
    <div class="ai-page-head">
      <div>
        <h2 class="ai-page-title">写操作审批</h2>
        <p class="ai-page-desc">智能体触发的写/高危工具调用需先审批，通过后自动执行并回写结果</p>
      </div>
    </div>

    <NCard size="small">
      <div class="filter-bar">
        <NSpace align="center">
          <NSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            placeholder="全部状态"
            clearable
            style="width: 150px"
            @update:value="search"
          />
          <NSelect
            v-model:value="filterTool"
            :options="toolOptions"
            placeholder="全部工具"
            clearable
            filterable
            style="width: 220px"
            @update:value="search"
          />
        </NSpace>
        <NButton size="small" :loading="loading" @click="load">刷新</NButton>
      </div>
      <NDataTable
        remote
        :columns="columns"
        :data="rows"
        :loading="loading"
        :pagination="pagination"
        :row-key="row => row.id"
        :scroll-x="1120"
        size="small"
      />
    </NCard>

    <NModal v-model:show="showDetail" preset="card" title="审批详情" style="width: 680px">
      <NDescriptions v-if="detail" :column="2" label-placement="left" bordered size="small">
        <NDescriptionsItem label="工具">{{ detail.toolName }}（{{ detail.toolCode }}）</NDescriptionsItem>
        <NDescriptionsItem label="状态">
          <NTag size="small" :type="approvalStatusType(detail.status)" round>
            {{ approvalStatusLabel(detail.status) }}
          </NTag>
        </NDescriptionsItem>
        <NDescriptionsItem label="发起人">{{ detail.userId || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="智能体">{{ detail.agentId || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="创建时间">{{ fmtTime(detail.createTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="过期时间">{{ fmtTime(detail.expireTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="审批人">{{ detail.approverId || '-' }}</NDescriptionsItem>
        <NDescriptionsItem label="审批时间">{{ fmtTime(detail.approveTime) }}</NDescriptionsItem>
        <NDescriptionsItem label="参数摘要" :span="2">{{ detail.summary || '-' }}</NDescriptionsItem>
        <NDescriptionsItem v-if="detail.rejectReason" label="驳回原因" :span="2">
          {{ detail.rejectReason }}
        </NDescriptionsItem>
        <NDescriptionsItem v-if="detail.errorMessage" label="执行错误" :span="2">
          {{ detail.errorMessage }}
        </NDescriptionsItem>
        <NDescriptionsItem v-if="detail.resultText" label="执行结果" :span="2">
          <span class="pre-wrap">{{ detail.resultText }}</span>
        </NDescriptionsItem>
      </NDescriptions>
      <div v-if="detail" class="params-block">
        <div class="params-title">调用参数</div>
        <pre class="params-pre">{{ prettyJson(detail.params || detail.paramsJson) }}</pre>
      </div>
    </NModal>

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
  </div>
</template>

<style scoped>
.ai-page {
  padding: 16px;
}
.ai-page-head {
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
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.params-block {
  margin-top: 12px;
}
.params-title {
  font-size: 12px;
  opacity: 0.65;
  margin-bottom: 4px;
}
.params-pre {
  margin: 0;
  padding: 10px;
  border-radius: 6px;
  background: rgba(128, 128, 128, 0.1);
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 240px;
  overflow-y: auto;
  font-size: 12px;
}
.pre-wrap {
  white-space: pre-wrap;
  word-break: break-all;
}
.reject-tip {
  font-size: 12px;
  opacity: 0.75;
  margin-bottom: 8px;
  word-break: break-all;
}
:deep(.cell-title) {
  font-weight: 500;
}
:deep(.cell-sub) {
  font-size: 12px;
  opacity: 0.55;
}
</style>
