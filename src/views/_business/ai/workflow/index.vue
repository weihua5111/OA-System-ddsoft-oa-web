<script setup lang="tsx">
/**
 * 工作流列表与 Studio 编排入口：支持关键词检索、状态筛选、模板卡片新建与跳转编排。20261223-chenweihua
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSelect,
  NSpace,
  NTag,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline, SearchOutline } from '@vicons/ionicons5';
import { createWorkflow, deleteWorkflow, fetchWorkflows, publishWorkflow } from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiWorkflow } from '@/types/api/ai';
import { AI_PERMS } from '../perms';
import { errText, fmtTime, statusLabel, statusTagType } from '../shared';
import { useAiPageBridge } from '../embed/pageBridge';
import AiUsageLogDrawer from '../components/AiUsageLogDrawer.vue';
import WorkflowEditor from './WorkflowEditor.vue';
import { WORKFLOW_TEMPLATES, type WorkflowTemplateMeta, buildWorkflowByTemplate, nodeMeta } from './registry';

defineOptions({ name: 'AiWorkflowPage' });

const route = useRoute();
const router = useRouter();
const message = useMessage();
const { hasAuth } = useAuth();

const loading = ref(false);
const creating = ref(false);
const rows = ref<AiWorkflow[]>([]);
const keyword = ref('');
const statusFilter = ref<string>('ALL');
const showTemplates = ref(false);
const mode = ref<'list' | 'editor'>('list');
const editingId = ref<string | null>(null);
// 20261230-chenweihua：工作流使用明细日志抽屉目标（按工作流 ID 查询运行记录）
const showLog = ref(false);
const logTarget = ref<{ id: string; name: string } | null>(null);

const statusOptions = [
  { label: '全部状态', value: 'ALL' },
  { label: '已发布', value: 'PUBLISHED' },
  { label: '草稿', value: 'DRAFT' }
];

const filteredRows = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return rows.value.filter(row => {
    const statusMatched = statusFilter.value === 'ALL' || row.status === statusFilter.value;
    const text = `${row.name} ${row.description || ''}`.toLowerCase();
    return statusMatched && (!kw || text.includes(kw));
  });
});

const columns: DataTableColumns<AiWorkflow> = [
  {
    title: '工作流',
    key: 'name',
    minWidth: 180,
    render: row =>
      h('div', {}, [
        h('div', { class: 'wf-cell-title' }, row.name),
        h('div', { class: 'wf-cell-sub' }, row.description || '无描述')
      ])
  },
  { title: '节点', key: 'nodeCount', width: 62, align: 'right' },
  {
    title: '状态',
    key: 'status',
    width: 84,
    render: row =>
      h(NTag, { size: 'small', type: statusTagType(row.status), round: true }, () => statusLabel(row.status))
  },
  {
    title: '版本',
    key: 'version',
    width: 72,
    render: row => (row.publishedVersionId ? `v${row.version}` : '-')
  },
  { title: '更新时间', key: 'updateTime', width: 172, render: row => fmtTime(row.updateTime) },
  {
    title: '操作',
    key: 'actions',
    width: 200,
    fixed: 'right',
    render: row =>
      h(NSpace, { size: 4 }, () => [
        h(
          NButton,
          { text: true, size: 'small', type: 'primary', onClick: () => openEditor(row.id) },
          () => (hasAuth(AI_PERMS.workflowEdit.code) ? '编排' : '查看')
        ),
        h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openLog(row) }, () => '日志'),
        hasAuth(AI_PERMS.workflowPublish.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onPublish(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'success' }, () => '发布'),
                default: () => `确认发布工作流「${row.name}」当前版本？`
              }
            )
          : null,
        hasAuth(AI_PERMS.workflowRemove.code)
          ? h(
              NPopconfirm,
              { onPositiveClick: () => onDelete(row) },
              {
                trigger: () => h(NButton, { text: true, size: 'small', type: 'error' }, () => '删除'),
                default: () => `确认删除工作流「${row.name}」？绑定它的智能体将无法运行工作流`
              }
            )
          : null
      ])
  }
];

async function load(): Promise<void> {
  loading.value = true;
  try {
    rows.value = await fetchWorkflows();
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

function openEditor(id: string | null): void {
  editingId.value = id;
  mode.value = 'editor';
  if (id) router.replace({ path: '/ai/workflow', query: { id } });
}

/** 20261230-chenweihua：打开该工作流的使用明细日志，审计谁在什么时间通过工作流执行了什么 */
function openLog(row: AiWorkflow): void {
  logTarget.value = { id: row.id, name: row.name };
  showLog.value = true;
}

const savedNotice = {
  onSaved(id: string): void {
    editingId.value = id;
    router.replace({ path: '/ai/workflow', query: { id } });
  }
};

function backToList(): void {
  mode.value = 'list';
  editingId.value = null;
  router.replace({ path: '/ai/workflow' });
  load();
}

function openTemplateDialog(): void {
  if (!hasAuth(AI_PERMS.workflowAdd.code)) return;
  showTemplates.value = true;
}

async function onCreateFromTemplate(tpl: WorkflowTemplateMeta): Promise<void> {
  if (creating.value) return;
  creating.value = true;
  try {
    const body = buildWorkflowByTemplate(tpl.key);
    const created = await createWorkflow({ ...body, modelId: null });
    showTemplates.value = false;
    message.success('已创建工作流草稿，请配置节点后发布');
    openEditor(created.id);
  } catch (e) {
    message.error(errText(e));
  } finally {
    creating.value = false;
  }
}

function templateIcon(key: WorkflowTemplateMeta['key']) {
  if (key === 'blank') return nodeMeta('START').icon;
  if (key === 'kb') return nodeMeta('KNOWLEDGE').icon;
  if (key === 'branch') return nodeMeta('CONDITION').icon;
  return nodeMeta('APPROVAL').icon;
}

async function onPublish(row: AiWorkflow): Promise<void> {
  try {
    await publishWorkflow(row.id);
    message.success('发布成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

async function onDelete(row: AiWorkflow): Promise<void> {
  try {
    await deleteWorkflow(row.id);
    message.success('删除成功');
    await load();
  } catch (e) {
    message.error(errText(e));
  }
}

useAiPageBridge({
  context: () => ({
    page: '工作流',
    mode: mode.value,
    editingId: editingId.value,
    keyword: keyword.value,
    statusFilter: statusFilter.value,
    total: rows.value.length,
    filtered: filteredRows.value.length
  }),
  actions: [
    {
      code: 'workflow.filter',
      name: '筛选工作流',
      description: '按关键词与状态筛选工作流列表，参数：{"keyword":"搜索词"}，{"status":"ALL|PUBLISHED|DRAFT"}',
      confirmText: '确认调整工作流筛选条件？',
      run: args => {
        if (typeof args.keyword === 'string') keyword.value = args.keyword.trim();
        if (typeof args.status === 'string') {
          const next = args.status.trim().toUpperCase();
          if (!statusOptions.some(opt => opt.value === next)) throw new Error(`不支持的状态：${args.status}`);
          statusFilter.value = next;
        }
        return `已筛选工作流：关键词=${keyword.value || '全部'}，状态=${statusFilter.value}，命中 ${filteredRows.value.length} 条`;
      }
    },
    {
      code: 'workflow.open_editor',
      name: '打开工作流编排',
      description: '按名称或 ID 打开某个工作流的编排器，参数：{"id":"工作流ID"} 或 {"name":"工作流名称"}',
      confirmText: '确认打开该工作流的编排器？',
      run: args => {
        if (!hasAuth(AI_PERMS.workflowEdit.code)) throw new Error('当前账号无编辑工作流权限');
        const id = typeof args.id === 'string' ? args.id.trim() : '';
        const name = typeof args.name === 'string' ? args.name.trim() : '';
        const target = rows.value.find(r => (id && r.id === id) || (name && r.name === name));
        if (!target) throw new Error('当前列表未找到该工作流，请先刷新');
        openEditor(target.id);
        return `已打开「${target.name}」编排器`;
      }
    },
    {
      code: 'workflow.back_to_list',
      name: '返回工作流列表',
      description: '从编排器返回工作流列表，参数：{}',
      confirmText: '确认返回工作流列表？',
      run: () => {
        if (mode.value === 'list') return '当前已在工作流列表';
        backToList();
        return '已返回工作流列表';
      }
    },
    {
      code: 'workflow.refresh',
      name: '刷新工作流列表',
      description: '重新加载工作流列表，参数：{}',
      confirmText: '确认刷新工作流列表？',
      run: async () => {
        await load();
        return `已刷新，共 ${rows.value.length} 条`;
      }
    }
  ]
});

onMounted(async () => {
  const queryId = typeof route.query.id === 'string' ? route.query.id : '';
  if (queryId) {
    editingId.value = queryId;
    mode.value = 'editor';
    return;
  }
  await load();
});
</script>

<template>
  <div class="wf-page">
    <WorkflowEditor
      v-if="mode === 'editor'"
      :workflow-id="editingId"
      @back="backToList"
      @saved="savedNotice.onSaved"
    />
    <template v-else>
      <div class="wf-page-head">
        <div>
          <h2 class="wf-page-title">工作流编排</h2>
          <p class="wf-page-desc">
            可视化编排：开始、大模型、工具、知识检索、条件分支、变量赋值、人工确认、回复
          </p>
        </div>
        <NSpace class="wf-page-actions">
          <NInput v-model:value="keyword" placeholder="搜索工作流" clearable class="wf-search">
            <template #prefix>
              <NIcon :size="15"><SearchOutline /></NIcon>
            </template>
          </NInput>
          <NSelect v-model:value="statusFilter" :options="statusOptions" class="wf-status-filter" />
          <NButton v-if="hasAuth(AI_PERMS.workflowAdd.code)" type="primary" @click="openTemplateDialog">
            <template #icon>
              <NIcon><AddOutline /></NIcon>
            </template>
            新建工作流
          </NButton>
        </NSpace>
      </div>

      <NCard size="small" class="wf-list-card">
        <NDataTable
          :columns="columns"
          :data="filteredRows"
          :loading="loading"
          :row-key="row => row.id"
          :scroll-x="800"
          size="small"
        />
      </NCard>

      <NModal
        v-model:show="showTemplates"
        preset="card"
        title="新建工作流"
        :bordered="false"
        :style="{ width: '780px', maxWidth: '92vw' }"
      >
        <p class="wf-tpl-tip">选择一个模板开始，创建后可在 Studio 中自由调整节点与连线。</p>
        <div class="wf-tpl-grid">
          <button
            v-for="tpl in WORKFLOW_TEMPLATES"
            :key="tpl.key"
            type="button"
            class="wf-tpl-card"
            :class="`tone-${tpl.tone}`"
            :disabled="creating"
            @click="onCreateFromTemplate(tpl)"
          >
            <span class="wf-tpl-icon">
              <NIcon :size="22"><component :is="templateIcon(tpl.key)" /></NIcon>
            </span>
            <span class="wf-tpl-title">{{ tpl.title }}</span>
            <span class="wf-tpl-desc">{{ tpl.description }}</span>
            <span class="wf-tpl-tags">
              <span v-for="tag in tpl.tags" :key="tag" class="wf-tpl-tag">{{ tag }}</span>
            </span>
          </button>
        </div>
      </NModal>
    </template>
    <AiUsageLogDrawer
      v-model:show="showLog"
      target-type="WORKFLOW"
      :target-id="logTarget?.id || null"
      :target-name="logTarget?.name || ''"
    />
  </div>
</template>

<style scoped>
.wf-page { padding: 16px; }
.wf-page-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px 16px; margin-bottom: 12px; flex-wrap: wrap; }
.wf-page-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.wf-page-title { margin: 0; font-size: 18px; font-weight: 600; }
.wf-page-desc { margin: 4px 0 0; font-size: 12px; color: rgb(var(--base-text-color) / 55%); }
.wf-search { width: 220px; }
.wf-status-filter { width: 132px; }
.wf-list-card { border-radius: 12px; }
:deep(.wf-cell-title) { font-weight: 500; }
:deep(.wf-cell-sub) { font-size: 12px; color: rgb(var(--base-text-color) / 55%); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.wf-tpl-tip { margin: 0 0 14px; font-size: 12px; color: rgb(var(--base-text-color) / 55%); }
.wf-tpl-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.wf-tpl-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px;
  border-radius: 12px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color));
  color: rgb(var(--base-text-color));
  text-align: left;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}
.wf-tpl-card:hover:not(:disabled) {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 6px 18px rgb(var(--base-text-color) / 8%);
  transform: translateY(-1px);
}
.wf-tpl-card:disabled { opacity: 0.6; cursor: wait; }
.wf-tpl-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color) / 10%);
  color: rgb(var(--primary-color));
}
.tone-success .wf-tpl-icon { background: rgb(var(--success-color) / 10%); color: rgb(var(--success-color)); }
.tone-warning .wf-tpl-icon { background: rgb(var(--warning-color) / 12%); color: rgb(var(--warning-color)); }
.tone-info .wf-tpl-icon { background: rgb(var(--info-color) / 10%); color: rgb(var(--info-color)); }
.wf-tpl-title { font-size: 14px; font-weight: 600; }
.wf-tpl-desc { font-size: 12px; line-height: 1.6; color: rgb(var(--base-text-color) / 60%); }
.wf-tpl-tags { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 2px; }
.wf-tpl-tag {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  color: rgb(var(--base-text-color) / 62%);
  background: rgb(var(--base-text-color) / 6%);
}
@media (max-width: 1280px) {
  .wf-page-head { flex-direction: column; align-items: stretch; }
}
@media (max-width: 900px) {
  .wf-tpl-grid { grid-template-columns: 1fr; }
}
</style>