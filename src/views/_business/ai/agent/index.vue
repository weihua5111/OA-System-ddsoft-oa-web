<script setup lang="tsx">
/**
 * 智能体管理。20261221-chenweihua：草稿与线上发布版本分离，支持版本回滚与流式调试。
 */
import { h, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NInput, NModal, NPopconfirm, NSpace, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { deleteAgent, fetchAgent, fetchAgents, offlineAgent, publishAgent, rollbackAgent } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiAgent, AiAgentVersion } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime, statusLabel, statusTagType } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import AgentFormDrawer from './AgentFormDrawer.vue';
import AgentDebugDrawer from './AgentDebugDrawer.vue';

defineOptions({ name: 'AiAgentPage' });

const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const keyword = ref('');
const rows = ref<AiAgent[]>([]);

const showForm = ref(false);
const editingId = ref<string | null>(null);
const showDebug = ref(false);
const debuggingAgent = ref<AiAgent | null>(null);
const showVersions = ref(false);
const versionAgent = ref<AiAgent | null>(null);
const versions = ref<AiAgentVersion[]>([]);
const versionsLoading = ref(false);

const columns: DataTableColumns<AiAgent> = [
  {
    title: '智能体',
    key: 'name',
    minWidth: 190,
    render: row =>
      h('div', {}, [h('div', { class: 'cell-title' }, row.name), h('div', { class: 'cell-sub' }, row.code)])
  },
  { title: '分类', key: 'category', width: 90 },
  {
    title: '运行模式',
    key: 'workflowId',
    width: 90,
    render: row => (row.workflowId ? h(NTag, { size: 'small', type: 'info', round: true }, () => '工作流') : '对话')
  },
  {
    title: '状态',
    key: 'status',
    width: 90,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), round: true }, () => statusLabel(row.status))
  },
  {
    title: '发布版本',
    key: 'publishedVersion',
    width: 100,
    render: row => (row.publishedVersion ? `v${row.publishedVersion}` : '-')
  },
  {
    title: '可见范围',
    key: 'scopeType',
    width: 90,
    render: row => ({ ALL: '全员', ROLE: '指定角色', DEPT: '指定部门' })[row.scopeType] || row.scopeType || '-'
  },
  {
    title: '操作',
    key: 'actions',
    width: 330,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        hasAuth(AI_PERMS.agentEdit.code)
          ? h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openEdit(row) }, () => '编辑')
          : null,
        hasAuth(AI_PERMS.agentExecute.code)
          ? h(NButton, { text: true, size: 'small', onClick: () => openDebug(row) }, () => '调试')
          : null,
        hasAuth(AI_PERMS.agentPublish.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onPublish(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'success' }, () => '发布'),
                default: () => `确认发布「${row.name}」当前草稿配置？`
              }
            )
          : null,
        hasAuth(AI_PERMS.agentPublish.code) && row.status === 'PUBLISHED'
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onOffline(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'warning' }, () => '下线'),
                default: () => `下线后员工对话列表不再展示「${row.name}」，确认？`
              }
            )
          : null,
        h(NButton, { text: true, size: 'small', onClick: () => openVersions(row) }, () => '版本'),
        hasAuth(AI_PERMS.agentRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDelete(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除智能体「${row.name}」？`
              }
            )
          : null
      ])
  }
];

const versionColumns: DataTableColumns<AiAgentVersion> = [
  { title: '版本', key: 'versionNo', width: 90, render: v => `v${v.versionNo}` },
  { title: '发布时间', key: 'createTime', width: 170, render: v => fmtTime(v.createTime) },
  { title: '备注', key: 'publishNote', ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 130,
    render: v =>
      v.id === versionAgent.value?.publishedVersionId
        ? h(NTag, { size: 'small', type: 'success', round: true }, () => '当前线上')
        : h(
            NPopconfirm,
            { onPositiveClick: () => onRollback(v.id) },
            {
              trigger: () =>
                h(
                  NButton,
                  { text: true, size: 'small', type: 'warning', disabled: !hasAuth(AI_PERMS.agentPublish.code) },
                  () => '回滚至此版本'
                ),
              default: () => '回滚后线上将立即切到该版本，确认？'
            }
          )
  }
];

async function load(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchAgents(keyword.value.trim() || undefined);
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  editingId.value = null;
  showForm.value = true;
}

function openEdit(row: AiAgent): void {
  editingId.value = row.id;
  showForm.value = true;
}

function openDebug(row: AiAgent): void {
  debuggingAgent.value = row;
  showDebug.value = true;
}

async function onPublish(row: AiAgent): Promise<void> {
  try {
    await publishAgent(row.id);
    message.success('发布成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onOffline(row: AiAgent): Promise<void> {
  try {
    await offlineAgent(row.id);
    message.success('已下线');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onDelete(row: AiAgent): Promise<void> {
  try {
    await deleteAgent(row.id);
    message.success('删除成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function openVersions(row: AiAgent): Promise<void> {
  versionAgent.value = row;
  versions.value = [];
  showVersions.value = true;
  versionsLoading.value = true;
  try {
    const detail = await fetchAgent(row.id);
    versions.value = detail.versions || [];
  } catch (e) {
    message.error(errText(e));
  } finally {
    versionsLoading.value = false;
  }
}

async function onRollback(versionId: string): Promise<void> {
  if (!versionAgent.value) return;
  try {
    await rollbackAgent(versionAgent.value.id, versionId);
    message.success('已回滚到所选版本');
    showVersions.value = false;
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

useAiPageBridge({
  context: () => ({
    page: '智能体管理',
    keyword: keyword.value,
    total: rows.value.length,
    agents: rows.value.slice(0, 20).map(r => ({ name: r.name, code: r.code, status: r.status }))
  }),
  actions: [
    {
      code: 'agent.search',
      name: '筛选智能体',
      description: '按名称或编码搜索智能体列表，参数：{"keyword":"搜索词"}',
      confirmText: '确认按该关键词筛选智能体列表？',
      run: async args => {
        keyword.value = typeof args.keyword === 'string' ? args.keyword.trim() : '';
        await load();
        return `已按“${keyword.value || '全部'}”筛选，共 ${rows.value.length} 条`;
      }
    },
    {
      code: 'agent.open_debug',
      name: '打开智能体调试',
      description: '按名称或 ID 打开某个智能体的流式调试抽屉，参数：{"name":"智能体名称"} 或 {"id":"ID"}',
      confirmText: '确认打开该智能体的调试抽屉？',
      run: args => {
        const id = typeof args.id === 'string' ? args.id : '';
        const target = rows.value.find(r => r.id === id || (typeof args.name === 'string' && r.name === args.name));
        if (!target) throw new Error('当前列表未找到该智能体，请先筛选或刷新');
        openDebug(target);
        return `已打开「${target.name}」调试抽屉`;
      }
    },
    {
      code: 'agent.open_create',
      name: '打开新增智能体',
      description: '打开新增智能体抽屉并填写基础信息，参数：{}',
      confirmText: '确认打开新增智能体表单？',
      run: () => {
        if (!hasAuth(AI_PERMS.agentAdd.code)) throw new Error('当前账号无新增智能体权限');
        openCreate();
        return '已打开新增智能体表单';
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
        <h2 class="ai-page-title">智能体管理</h2>
        <p class="ai-page-desc">配置提示词、模型、工具、知识库与可见范围，发布后员工即可在智能助手中使用</p>
      </div>
      <NSpace>
        <NInput
          v-model:value="keyword"
          placeholder="按名称/编码搜索"
          clearable
          style="width: 200px"
          @keyup.enter="load"
          @clear="load"
        />
        <NButton :loading="loading" @click="load">查询</NButton>
        <NButton v-if="hasAuth(AI_PERMS.agentAdd.code)" type="primary" @click="openCreate">新增智能体</NButton>
      </NSpace>
    </div>

    <NCard size="small">
      <NDataTable
        :columns="columns"
        :data="rows"
        :loading="loading"
        :row-key="row => row.id"
        :scroll-x="1150"
        size="small"
      />
    </NCard>

    <AgentFormDrawer v-model:show="showForm" :agent-id="editingId" @saved="load" />
    <AgentDebugDrawer v-model:show="showDebug" :agent="debuggingAgent" />

    <NModal
      v-model:show="showVersions"
      preset="card"
      :title="`版本记录：${versionAgent?.name || ''}`"
      style="width: 620px"
    >
      <NDataTable
        :loading="versionsLoading"
        :data="versions"
        :columns="versionColumns"
        :row-key="row => row.id"
        :bordered="false"
        size="small"
      />
    </NModal>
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
  gap: 12px;
  margin-bottom: 12px;
  flex-wrap: wrap;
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
:deep(.cell-title) {
  font-weight: 500;
}
:deep(.cell-sub) {
  font-size: 12px;
  opacity: 0.55;
}
</style>
