/**
 * 工作流文档状态与持久化：加载、保存、发布、版本恢复、选项、历史记录与派生校验。20261223-chenweihua
 */
import { type Ref, computed, nextTick, ref, watch } from 'vue';
import type { useMessage } from 'naive-ui';
import {
  createWorkflow,
  fetchCapabilities,
  fetchKbs,
  fetchModels,
  fetchWorkflow,
  publishWorkflow,
  updateWorkflow
} from '@/service/api/ai';
import { useAuth } from '@/hooks/business/auth';
import type { AiWorkflow } from '@/types/api/ai';
import { AI_PERMS } from '../../perms';
import { errText } from '../../shared';
import type { EditorConversationVariable, EditorNode, EditorNote } from '../types';
import {
  blankWorkflowGraph,
  normalizeConversationVariables,
  normalizeEnv,
  normalizeGraph,
  normalizeNotes,
  toGraph
} from '../types';
import { type WorkflowIssue, listVariables, validateWorkflowNodes } from '../validation';
import { type WorkflowHistoryState, useWorkflowHistory } from './useWorkflowHistory';

type MessageApi = ReturnType<typeof useMessage>;

export function useWorkflowDocument(options: {
  workflowId: () => string | null;
  emitSaved: (id: string) => void;
  canvasRef: Ref<{ fit: () => void } | null>;
  message: MessageApi;
}) {
  const { hasAuth } = useAuth();
  const editingId = ref(options.workflowId() || '');
  const loading = ref(false);
  const saving = ref(false);
  const publishing = ref(false);
  const name = ref('');
  const description = ref('');
  const modelId = ref<string | null>(null);
  const status = ref('DRAFT');
  const version = ref(1);
  const publishedVersionId = ref<string | null>(null);
  const nodes = ref<EditorNode[]>([]);
  const notes = ref<EditorNote[]>([]);
  const env = ref<Record<string, string>>({});
  const conversationVariables = ref<EditorConversationVariable[]>([]);
  const savedSnapshot = ref('');
  const suppressHistory = ref(false);
  const modelOptions = ref<{ label: string; value: string }[]>([]);
  const toolOptions = ref<{ label: string; value: string }[]>([]);
  const kbOptions = ref<{ label: string; value: string }[]>([]);

  const canEdit = computed(() => hasAuth(AI_PERMS.workflowEdit.code) || hasAuth(AI_PERMS.workflowAdd.code));
  const canPublish = computed(() => hasAuth(AI_PERMS.workflowPublish.code));
  const canDebug = computed(() => hasAuth(AI_PERMS.workflowExecute.code));

  function snapshotState(): string {
    return JSON.stringify({
      name: name.value,
      description: description.value,
      modelId: modelId.value,
      nodes: nodes.value,
      notes: notes.value,
      env: env.value,
      conversationVariables: conversationVariables.value
    });
  }
  const dirty = computed(() => snapshotState() !== savedSnapshot.value);

  const history = useWorkflowHistory(
    () =>
      ({
        name: name.value,
        description: description.value,
        modelId: modelId.value,
        nodes: nodes.value,
        notes: notes.value,
        env: env.value,
        conversationVariables: conversationVariables.value
      }) as WorkflowHistoryState,
    state => {
      suppressHistory.value = true;
      name.value = state.name;
      description.value = state.description;
      modelId.value = state.modelId;
      nodes.value = state.nodes as EditorNode[];
      notes.value = state.notes as EditorNote[];
      env.value = state.env || {};
      conversationVariables.value = (state.conversationVariables || []) as EditorConversationVariable[];
      nextTick(() => {
        suppressHistory.value = false;
      });
    }
  );
  const canUndo = computed(() => history.past.value.length > 0);
  const canRedo = computed(() => history.future.value.length > 0);

  watch(
    [name, description, modelId, nodes, notes, env, conversationVariables],
    () => {
      if (!suppressHistory.value && !loading.value) history.scheduleCommit();
    },
    { deep: true }
  );

  const allIssues = computed<WorkflowIssue[]>(() => {
    const list = validateWorkflowNodes(nodes.value);
    if (!name.value.trim()) list.unshift({ id: 'name-required', level: 'error', message: '工作流名称不能为空' });
    return list;
  });
  const errorCount = computed(() => allIssues.value.filter(item => item.level === 'error').length);
  const warningCount = computed(() => allIssues.value.filter(item => item.level === 'warning').length);
  const issueMap = computed(() => {
    const map: Record<string, 'error' | 'warning' | undefined> = {};
    for (const issue of allIssues.value) {
      if (issue.nodeId && (issue.level === 'error' || !map[issue.nodeId])) map[issue.nodeId] = issue.level;
    }
    return map;
  });
  const variables = computed(() => listVariables(nodes.value));
  const draftGraph = computed(() =>
    JSON.stringify(
      toGraph(nodes.value, notes.value, {
        env: env.value,
        conversationVariables: conversationVariables.value
      })
    )
  );

  async function loadOptions(): Promise<void> {
    try {
      const [models, tools, kbs] = await Promise.all([fetchModels({ modelType: 'CHAT' }), fetchCapabilities(), fetchKbs()]);
      modelOptions.value = models.filter(m => m.status === '0').map(m => ({ label: m.displayName || m.modelKey, value: m.id }));
      toolOptions.value = tools.filter(t => t.enabled).map(t => ({ label: `${t.name}（${t.code}）`, value: t.code }));
      kbOptions.value = kbs.map(k => ({ label: k.name, value: k.id }));
    } catch (error) {
      options.message.error(errText(error));
    }
  }

  function applyWorkflow(wf: AiWorkflow): void {
    name.value = wf.name || '未命名工作流';
    description.value = wf.description || '';
    modelId.value = wf.modelId || null;
    status.value = wf.status || 'DRAFT';
    const versionNo = Number(wf.version);
    version.value = Number.isFinite(versionNo) ? versionNo : 0;
    publishedVersionId.value = wf.publishedVersionId ? String(wf.publishedVersionId) : null;
    nodes.value = normalizeGraph(wf.graph);
    notes.value = normalizeNotes(wf.graph);
    env.value = normalizeEnv(wf.graph);
    conversationVariables.value = normalizeConversationVariables(wf.graph);
    if (!nodes.value.length) nodes.value = normalizeGraph(blankWorkflowGraph());
  }

  async function afterLoaded(): Promise<void> {
    await nextTick();
    savedSnapshot.value = snapshotState();
    history.reset();
    await new Promise(resolve => {
      setTimeout(resolve, 180);
    });
    options.canvasRef.value?.fit();
  }

  async function initWorkflow(): Promise<void> {
    loading.value = true;
    suppressHistory.value = true;
    try {
      if (!editingId.value) {
        name.value = '未命名工作流';
        description.value = '';
        modelId.value = null;
        status.value = 'DRAFT';
        version.value = 0;
        publishedVersionId.value = null;
        nodes.value = normalizeGraph(blankWorkflowGraph());
        notes.value = [];
        env.value = {};
        conversationVariables.value = [];
        await afterLoaded();
      } else {
        const wf = await fetchWorkflow(editingId.value);
        applyWorkflow(wf);
        await afterLoaded();
      }
    } catch (error) {
      options.message.error(errText(error));
    } finally {
      loading.value = false;
      await nextTick();
      suppressHistory.value = false;
    }
  }

  watch(
    () => options.workflowId(),
    value => {
      const next = value || '';
      if (next && next !== editingId.value) {
        editingId.value = next;
        initWorkflow();
      }
    }
  );

  async function save(): Promise<string | null> {
    if (!canEdit.value) return null;
    if (!name.value.trim()) {
      options.message.warning('请填写工作流名称');
      return null;
    }
    if (errorCount.value > 0) {
      options.message.warning(`还有 ${errorCount.value} 个配置错误，请先修复`);
      return null;
    }
    saving.value = true;
    try {
      const body = {
        name: name.value.trim(),
        description: description.value.trim(),
        modelId: modelId.value || null,
        graph: toGraph(nodes.value, notes.value, {
          env: env.value,
          conversationVariables: conversationVariables.value
        })
      };
      let wf: AiWorkflow | null = null;
      let savedId = editingId.value;
      if (savedId) {
        wf = await updateWorkflow(savedId, body);
      } else {
        wf = await createWorkflow(body);
        savedId = wf.id;
        editingId.value = savedId;
      }
      if (wf) {
        name.value = wf.name || name.value.trim();
        status.value = wf.status || status.value;
        const savedVersion = Number(wf.version);
        if (Number.isFinite(savedVersion)) version.value = savedVersion;
        if (wf.publishedVersionId) publishedVersionId.value = String(wf.publishedVersionId);
      }
      savedSnapshot.value = snapshotState();
      history.commit();
      options.message.success('保存成功');
      options.emitSaved(savedId);
      return savedId;
    } catch (error) {
      options.message.error(errText(error));
      return null;
    } finally {
      saving.value = false;
    }
  }

  async function confirmPublish(note: string): Promise<boolean> {
    const id = await save();
    if (!id) return false;
    publishing.value = true;
    try {
      const created = await publishWorkflow(id, note);
      const createdNo = Number(created.versionNo);
      version.value = Number.isFinite(createdNo) && createdNo > 0 ? createdNo : version.value + 1;
      status.value = 'PUBLISHED';
      publishedVersionId.value = String(created.id);
      options.message.success(`发布成功，当前生效版本 v${version.value}`);
      return true;
    } catch (error) {
      options.message.error(errText(error));
      return false;
    } finally {
      publishing.value = false;
    }
  }

  async function restoreLatest(): Promise<void> {
    if (!editingId.value) return;
    loading.value = true;
    suppressHistory.value = true;
    try {
      const wf = await fetchWorkflow(editingId.value);
      applyWorkflow(wf);
      await afterLoaded();
    } catch (error) {
      options.message.error(errText(error));
    } finally {
      loading.value = false;
      await nextTick();
      suppressHistory.value = false;
    }
  }

  function undo(): boolean {
    return history.undo();
  }

  function redo(): boolean {
    return history.redo();
  }

  return {
    editingId,
    loading,
    saving,
    publishing,
    name,
    description,
    modelId,
    status,
    version,
    publishedVersionId,
    nodes,
    notes,
    env,
    conversationVariables,
    dirty,
    modelOptions,
    toolOptions,
    kbOptions,
    canEdit,
    canPublish,
    canDebug,
    allIssues,
    errorCount,
    warningCount,
    issueMap,
    variables,
    draftGraph,
    canUndo,
    canRedo,
    history,
    loadOptions,
    initWorkflow,
    save,
    confirmPublish,
    restoreLatest,
    undo,
    redo
  };
}