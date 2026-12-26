<script setup lang="ts">
/**
 * 工作流 Studio 编排器入口：组合文档状态、画布操作、顶栏、属性面板、调试台与各类弹窗。
 * 对齐原版 WorkflowStudio 的布局与交互。20261223-chenweihua
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NIcon, NSpin, useMessage } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import { useWorkflowDocument } from './composables/useWorkflowDocument';
import { type WorkflowCanvasHandle, useWorkflowCanvasActions } from './composables/useWorkflowCanvasActions';
import { useWorkflowKeyboard } from './composables/useWorkflowKeyboard';
import WorkflowCanvas from './WorkflowCanvas.vue';
import StudioHeader from './studio/StudioHeader.vue';
import NodePicker from './studio/NodePicker.vue';
import CanvasToolbar from './studio/CanvasToolbar.vue';
import StatusDock from './studio/StatusDock.vue';
import StudioInfoPanel from './studio/StudioInfoPanel.vue';
import PropertyPanel from './studio/PropertyPanel.vue';
import PublishDialog from './studio/PublishDialog.vue';
import VersionsDialog from './studio/VersionsDialog.vue';
import JsonDialog from './studio/JsonDialog.vue';
import ShortcutsDialog from './studio/ShortcutsDialog.vue';
import DebugDrawer from './studio/DebugDrawer.vue';
import EnvDialog from './studio/EnvDialog.vue';
import CanvasSearch from './studio/CanvasSearch.vue';

const props = defineProps<{ workflowId: string | null }>();
const emit = defineEmits<{ back: []; saved: [id: string] }>();
defineOptions({ name: 'AiWorkflowEditor' });
const message = useMessage();
const canvasRef = ref<WorkflowCanvasHandle | null>(null);
const showPublish = ref(false);
const showVersions = ref(false);
const showShortcuts = ref(false);
const showDebug = ref(false);
const showEnv = ref(false);

const doc = useWorkflowDocument({
  workflowId: () => props.workflowId,
  emitSaved: id => emit('saved', id),
  canvasRef,
  message
});
const {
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
  loadOptions,
  initWorkflow,
  save,
  confirmPublish,
  restoreLatest,
  undo: undoHistory,
  redo: redoHistory
} = doc;

const actions = useWorkflowCanvasActions({
  nodes: doc.nodes,
  notes: doc.notes,
  editingId: doc.editingId,
  modelId: doc.modelId,
  dirty: doc.dirty,
  canEdit: doc.canEdit,
  save: () => doc.save(),
  canvasRef,
  commitHistory: () => doc.history.commit(),
  message
});
const {
  selectedId,
  selectedEdge,
  selectedNoteId,
  inspectorTab,
  inspectorCollapsed,
  paletteOpen,
  infoPanel,
  highlightOn,
  zoom,
  testing,
  debugSteps,
  nodeTestResults,
  clipboardNode,
  showJson,
  jsonMode,
  jsonText,
  selectedNode,
  selectedEdgeValue,
  highlightedIds,
  runStatusMap,
  pendingSourceName,
  selectNode,
  closeInspector,
  onPaneClick,
  onSelectEdge,
  onNodeUpdate,
  openPalette,
  onPaletteSelect,
  onCanvasAddNode,
  removeNode,
  duplicateNode,
  copyNode,
  pasteNode,
  removeEdge,
  deleteSelection,
  addNote,
  updateNote,
  deleteNote,
  autoLayoutCanvas,
  toggleHighlight,
  onViewportChange,
  openExport,
  openImport,
  applyImport,
  testSingleNode
} = actions;

watch(
  [loading, () => nodes.value.length],
  () => {
    if (loading.value || !nodes.value.length) return;
    if (!nodes.value.some(n => n.id === selectedId.value)) {
      selectNode(nodes.value.find(n => n.type === 'START')?.id || nodes.value[0].id);
    }
  }
);

function onWorkflowUpdate(patch: { name?: string; description?: string; modelId?: string | null }): void {
  if (!canEdit.value) return;
  if (patch.name !== undefined) name.value = patch.name;
  if (patch.description !== undefined) description.value = patch.description;
  if (patch.modelId !== undefined) modelId.value = patch.modelId;
}

function onSelectNote(id: string): void {
  selectedNoteId.value = id;
  selectedId.value = '';
  selectedEdge.value = null;
}

function onQuickTest(id: string): void {
  selectedId.value = id;
  inspectorTab.value = 'test';
  inspectorCollapsed.value = false;
}

function undo(): void {
  if (undoHistory()) {
    selectedEdge.value = null;
    message.info('已撤销');
  }
}

function redo(): void {
  if (redoHistory()) {
    selectedEdge.value = null;
    message.info('已重做');
  }
}

function runValidate(): void {
  infoPanel.value = infoPanel.value === 'validation' ? null : 'validation';
  if (infoPanel.value === 'validation') {
    if (errorCount.value) message.warning(`发现 ${errorCount.value} 个错误，已打开问题面板`);
    else if (warningCount.value) message.info(`校验通过，有 ${warningCount.value} 个提醒`);
    else message.success('校验通过，可以发布');
  }
}

const nodeOptions = computed(() =>
  nodes.value
    .filter(node => node.type !== 'START' && node.type !== 'END')
    .map(node => ({ label: `${node.name || node.type}（${node.id}）`, value: node.id }))
);

function focusIssue(nodeId: string): void {
  selectNode(nodeId);
  canvasRef.value?.focusNode(nodeId);
  infoPanel.value = null;
}

function locateNode(nodeId: string): void {
  selectNode(nodeId);
  canvasRef.value?.focusNode(nodeId);
}

function openPublish(): void {
  if (!canPublish.value) return;
  if (errorCount.value > 0) {
    infoPanel.value = 'validation';
    message.warning(`还有 ${errorCount.value} 个配置错误，请先修复再发布`);
    return;
  }
  showPublish.value = true;
}

async function handleConfirmPublish(note: string): Promise<void> {
  const ok = await confirmPublish(note);
  if (ok) showPublish.value = false;
}

async function openDebug(): Promise<void> {
  if (!canDebug.value) return;
  if (!editingId.value || dirty.value) {
    const id = await save();
    if (!id) return;
  }
  showDebug.value = true;
}

function openVersions(): void {
  if (!editingId.value) {
    message.warning('请先保存并发布一次');
    return;
  }
  showVersions.value = true;
}

async function onVersionRestored(): Promise<void> {
  await restoreLatest();
  closeInspector();
}

function onCommand(key: string): void {
  if (key === 'versions') openVersions();
  else if (key === 'env') showEnv.value = true;
  else if (key === 'export') openExport();
  else if (key === 'import') openImport();
  else if (key === 'add-note') addNote();
  else if (key === 'layout') autoLayoutCanvas();
  else if (key === 'shortcuts') showShortcuts.value = true;
}

const { onKeydown } = useWorkflowKeyboard({
  save,
  openDebug,
  undo,
  redo,
  copy: copyNode,
  paste: pasteNode,
  fit: () => canvasRef.value?.fit(),
  deleteSelection,
  openPalette: () => openPalette(),
  closeInspector,
  closePalette: () => {
    paletteOpen.value = false;
  },
  closeInfo: () => {
    infoPanel.value = null;
  },
  isBlocked: () =>
    showDebug.value || showPublish.value || showVersions.value || showJson.value || showShortcuts.value || showEnv.value,
  hasSelection: () => Boolean(selectedEdge.value || selectedId.value || selectedNoteId.value),
  hasPalette: () => paletteOpen.value,
  hasInfo: () => Boolean(infoPanel.value)
});

onMounted(async () => {
  window.addEventListener('keydown', onKeydown);
  await loadOptions();
  await initWorkflow();
});
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="wf-studio">
    <StudioHeader
      :name="name"
      :status="status"
      :version="version"
      :dirty="dirty"
      :saving="saving"
      :publishing="publishing"
      :can-edit="canEdit"
      :can-publish="canPublish"
      :can-debug="canDebug"
      @update:name="name = $event"
      @back="emit('back')"
      @save="save"
      @publish="openPublish"
      @debug="openDebug"
      @validate="runValidate"
      @command="onCommand"
    />

    <div class="wf-studio-body">
      <div class="wf-stage">
        <WorkflowCanvas
          ref="canvasRef"
          :nodes="nodes"
          :notes="notes"
          :selected-id="selectedId"
          :selected-note-id="selectedNoteId"
          :selected-edge-id="selectedEdge?.id || ''"
          :can-edit="canEdit"
          :highlighted-ids="highlightedIds"
          :issue-map="issueMap"
          :run-status-map="runStatusMap"
          @update:nodes="nodes = $event"
          @update:notes="notes = $event"
          @select-node="selectNode"
          @select-edge="onSelectEdge"
          @select-note="onSelectNote"
          @add-node="onCanvasAddNode"
          @quick-add="openPalette"
          @quick-test="onQuickTest"
          @delete-node="removeNode"
          @duplicate-node="duplicateNode"
          @update-note="updateNote"
          @delete-note="deleteNote"
          @commit="doc.history.commit()"
          @viewport-change="onViewportChange"
          @pane-click="onPaneClick"
        />

        <CanvasSearch v-if="!loading" :nodes="nodes" @select="locateNode" />

        <button v-if="canEdit" type="button" class="wf-stage-add" @click="openPalette()">
          <NIcon :size="16"><AddOutline /></NIcon>
          <span>添加节点</span>
        </button>

        <StudioInfoPanel
          v-if="infoPanel"
          class="wf-stage-info"
          :panel="infoPanel"
          :issues="allIssues"
          :variables="variables"
          @close="infoPanel = null"
          @focus="focusIssue"
          @select="selectNode"
        />

        <div class="wf-stage-toolbar">
          <CanvasToolbar
            :zoom="zoom"
            :can-undo="canUndo"
            :can-redo="canRedo"
            :has-selection="Boolean(selectedId || selectedEdge || selectedNoteId)"
            :has-clipboard="Boolean(clipboardNode)"
            :highlight-on="highlightOn"
            @zoom-in="canvasRef?.zoomIn()"
            @zoom-out="canvasRef?.zoomOut()"
            @fit="canvasRef?.fit()"
            @layout="autoLayoutCanvas"
            @undo="undo"
            @redo="redo"
            @copy="copyNode"
            @paste="pasteNode"
            @remove="deleteSelection"
            @toggle-highlight="toggleHighlight"
            @shortcuts="showShortcuts = true"
          />
        </div>
        <div class="wf-stage-status">
          <StatusDock
            :errors="errorCount"
            :warnings="warningCount"
            :variable-count="variables.length"
            :active-panel="infoPanel"
            @toggle="infoPanel = infoPanel === $event ? null : $event"
          />
        </div>

        <NodePicker
          :show="paletteOpen"
          :pending-source="pendingSourceName"
          @update:show="paletteOpen = $event"
          @select="onPaletteSelect"
        />

        <div v-if="loading" class="wf-stage-loading">
          <NSpin size="large" />
        </div>
      </div>

      <PropertyPanel
        :collapsed="inspectorCollapsed"
        :node="selectedNode"
        :nodes="nodes"
        :edge="selectedEdgeValue"
        :tab="inspectorTab"
        :can-edit="canEdit"
        :issues="allIssues"
        :model-options="modelOptions"
        :tool-options="toolOptions"
        :kb-options="kbOptions"
        :workflow-name="name"
        :workflow-description="description"
        :workflow-model-id="modelId"
        :last-test="selectedId ? nodeTestResults[selectedId] : undefined"
        :testing="testing"
        :debug-steps="debugSteps"
        @update:node="onNodeUpdate"
        @update:workflow="onWorkflowUpdate"
        @update:tab="inspectorTab = $event"
        @toggle-collapse="inspectorCollapsed = !inspectorCollapsed"
        @close="closeInspector"
        @delete-edge="removeEdge"
        @test-node="testSingleNode"
      />
    </div>

    <PublishDialog
      v-model:show="showPublish"
      :workflow-name="name"
      :issues="allIssues"
      :next-version="version + 1"
      :publishing="publishing"
      @confirm="handleConfirmPublish"
    />
    <VersionsDialog
      v-model:show="showVersions"
      :workflow-id="editingId || null"
      :current-version-id="publishedVersionId"
      :current-version-no="version"
      :can-rollback="canEdit"
      @restored="onVersionRestored"
    />
    <JsonDialog
      v-model:show="showJson"
      :mode="jsonMode"
      :text="jsonText"
      :workflow-name="name"
      :can-edit="canEdit"
      @apply="applyImport"
    />
    <ShortcutsDialog v-model:show="showShortcuts" />
    <EnvDialog
      v-model:show="showEnv"
      v-model:env="env"
      v-model:conversation-variables="conversationVariables"
      :can-edit="canEdit"
    />
    <DebugDrawer
      v-model:show="showDebug"
      :workflow-id="editingId || null"
      :draft-graph="draftGraph"
      :model-id="modelId"
      :workflow-name="name"
      :node-options="nodeOptions"
      @steps-change="debugSteps = $event"
    />
  </div>
</template>

<style scoped>
.wf-studio {
  height: calc(100vh - 140px);
  min-height: 560px;
  display: flex;
  flex-direction: column;
  background: rgb(var(--body-color));
  color: rgb(var(--base-text-color));
  overflow: hidden;
}
.wf-studio-body { flex: 1; min-height: 0; display: flex; }
.wf-stage { position: relative; flex: 1; min-width: 0; min-height: 0; overflow: hidden; }
.wf-stage-add {
  position: absolute;
  left: 14px;
  top: 14px;
  z-index: 16;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 9px;
  border: 1px solid rgb(var(--base-text-color) / 12%);
  background: rgb(var(--container-bg-color) / 94%);
  backdrop-filter: blur(8px);
  color: rgb(var(--base-text-color) / 78%);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 3px 10px rgb(var(--base-text-color) / 8%);
  transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
}
.wf-stage-add:hover { border-color: rgb(var(--primary-color)); color: rgb(var(--primary-color)); background: rgb(var(--container-bg-color)); }
.wf-stage-info { position: absolute; left: 14px; top: 54px; z-index: 18; }
.wf-stage-toolbar { position: absolute; left: 14px; bottom: 14px; z-index: 12; }
.wf-stage-status { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 12; }
.wf-stage-loading {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--container-bg-color) / 55%);
  backdrop-filter: blur(2px);
}
@media (max-width: 1180px) {
  .wf-stage-toolbar :deep(.wf-toolbar) { max-width: calc(100vw - 420px); overflow-x: auto; }
}
@media (max-width: 900px) {
  .wf-stage-status { display: none; }
  .wf-studio { height: calc(100vh - 104px); }
}
</style>