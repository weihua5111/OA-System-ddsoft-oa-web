/**
 * 工作流画布交互状态与操作：选中、增删改节点、连线、便签、复制粘贴、自动布局、导入导出与单节点测试。20261223-chenweihua
 */
import { type ComputedRef, type Ref, computed, nextTick, ref, watch } from 'vue';
import type { useMessage } from 'naive-ui';
import { testRunWorkflow } from '@/service/api/ai';
import type { AiWorkflowGraph, AiWorkflowStep, AiWorkflowTestResult } from '@/types/api/ai';
import { errText } from '../../shared';
import type { EditorNode, EditorNodeConfig, EditorNote } from '../types';
import {
  autoLayout,
  createNode,
  isBranchType,
  newId,
  newNoteId,
  nextBranchId,
  nodeTargets,
  normalizeGraph,
  normalizeNotes,
  toGraph
} from '../types';
import type { CanvasEdgeSelection } from '../studio/PropertyPanel.vue';
import type { CanvasRunStatus } from '../WorkflowCanvasNode.vue';

type MessageApi = ReturnType<typeof useMessage>;

export interface WorkflowCanvasHandle {
  fit: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  centerFlowPoint: () => { x: number; y: number };
  focusNode: (id: string) => void;
}

export function useWorkflowCanvasActions(options: {
  nodes: Ref<EditorNode[]>;
  notes: Ref<EditorNote[]>;
  editingId: Ref<string>;
  modelId: Ref<string | null>;
  dirty: ComputedRef<boolean>;
  canEdit: ComputedRef<boolean>;
  save: () => Promise<string | null>;
  canvasRef: Ref<WorkflowCanvasHandle | null>;
  commitHistory: () => void;
  message: MessageApi;
}) {
  const { nodes, notes, message, canvasRef } = options;
  const selectedId = ref('');
  const selectedEdge = ref<CanvasEdgeSelection | null>(null);
  const selectedNoteId = ref('');
  const inspectorTab = ref<'config' | 'test' | 'trace'>('config');
  const inspectorCollapsed = ref(false);
  const paletteOpen = ref(false);
  const paletteContext = ref<{ nodeId: string; handle: string } | null>(null);
  const infoPanel = ref<'validation' | 'variables' | null>(null);
  const highlightOn = ref(false);
  const zoom = ref(1);
  const testing = ref(false);
  const debugSteps = ref<AiWorkflowStep[]>([]);
  const nodeTestResults = ref<Record<string, AiWorkflowTestResult>>({});
  const clipboardNode = ref<EditorNode | null>(null);
  const showJson = ref(false);
  const jsonMode = ref<'export' | 'import'>('export');
  const jsonText = ref('');

  const selectedNode = computed(() => nodes.value.find(n => n.id === selectedId.value) || null);
  const selectedEdgeValue = computed(() => {
    const edge = selectedEdge.value;
    if (!edge) return null;
    const source = nodes.value.find(n => n.id === edge.source);
    if (!source) return null;
    if (isBranchType(source.type)) {
      const branch = source.config.branches.find(b => b.id === edge.handle && b.target === edge.target);
      return branch ? edge : null;
    }
    return source.config.nexts.includes(edge.target) ? edge : null;
  });

  function edgeTargets(node: EditorNode): string[] {
    return nodeTargets(node);
  }

  const highlightedIds = computed<string[] | null>(() => {
    if (!highlightOn.value || !selectedId.value) return null;
    const map = new Map<string, Set<string>>();
    for (const node of nodes.value) {
      for (const target of edgeTargets(node)) {
        if (!map.has(node.id)) map.set(node.id, new Set());
        if (!map.has(target)) map.set(target, new Set());
        map.get(node.id)?.add(target);
        map.get(target)?.add(node.id);
      }
    }
    const visited = new Set<string>([selectedId.value]);
    const queue = [selectedId.value];
    while (queue.length) {
      const current = queue.shift();
      if (!current) break;
      for (const next of map.get(current) || []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    return Array.from(visited);
  });

  const runStatusMap = computed(() => {
    const map: Record<string, CanvasRunStatus | undefined> = {};
    for (const node of nodes.value) {
      const matched = debugSteps.value.filter(step => step.name === node.name);
      const last = matched[matched.length - 1];
      if (last) {
        const toneMap: Record<string, CanvasRunStatus['tone']> = {
          SUCCESS: 'success',
          FAILED: 'error',
          WAITING_APPROVAL: 'warning',
          PAUSED: 'warning'
        };
        const labelMap: Record<string, string> = {
          SUCCESS: '成功',
          FAILED: '失败',
          WAITING_APPROVAL: '待审批',
          PAUSED: '暂停'
        };
        const tone = toneMap[last.status] || 'info';
        const label = labelMap[last.status] || last.status;
        map[node.id] = { tone, label };
      }
    }
    return map;
  });

  const pendingSourceName = computed(() => {
    if (!paletteContext.value) return '';
    return nodes.value.find(n => n.id === paletteContext.value?.nodeId)?.name || '';
  });

  watch(
    () => nodes.value.length,
    () => {
      if (selectedId.value && !nodes.value.some(n => n.id === selectedId.value)) selectedId.value = '';
    }
  );

  function selectNode(id: string): void {
    if (selectedId.value !== id) inspectorTab.value = 'config';
    selectedId.value = id;
    selectedEdge.value = null;
    selectedNoteId.value = '';
    paletteOpen.value = false;
    infoPanel.value = null;
    if (id) inspectorCollapsed.value = false;
  }

  function closeInspector(): void {
    selectedId.value = '';
    selectedEdge.value = null;
    selectedNoteId.value = '';
  }

  function onPaneClick(): void {
    closeInspector();
    paletteOpen.value = false;
    infoPanel.value = null;
  }

  function onSelectEdge(edge: CanvasEdgeSelection | null): void {
    selectedEdge.value = edge;
    if (edge) {
      selectedId.value = '';
      selectedNoteId.value = '';
      inspectorCollapsed.value = false;
      paletteOpen.value = false;
      infoPanel.value = null;
    }
  }

  function onNodeUpdate(value: EditorNode): void {
    const index = nodes.value.findIndex(n => n.id === value.id);
    if (index >= 0) nodes.value.splice(index, 1, value);
  }

  function freePosition(base: { x: number; y: number }): { x: number; y: number } {
    const offsets = [
      [0, 0],
      [260, 0],
      [-260, 0],
      [0, 130],
      [260, 130],
      [-260, 130],
      [0, -130],
      [260, -130]
    ];
    for (const [dx, dy] of offsets) {
      const candidate = { x: base.x + dx, y: base.y + dy };
      const overlap = nodes.value.some(n => Math.abs(n.x - candidate.x) < 230 && Math.abs(n.y - candidate.y) < 110);
      if (!overlap) return candidate;
    }
    return { x: base.x + 260 * Math.max(1, nodes.value.length), y: base.y + 130 };
  }

  function addNode(type: string, pos: { x: number; y: number }, from?: { nodeId: string; handle: string }): string {
    if (!options.canEdit.value) return '';
    const created = createNode(type, nodes.value, pos);
    let list = [...nodes.value, created];
    if (from) {
      list = list.map(item => {
        if (item.id !== from.nodeId) return item;
        const config = { ...item.config };
        if (isBranchType(item.type)) {
          const hasDefault = config.branches.some(b => b.isDefault);
          config.branches = [
            ...config.branches,
            { id: nextBranchId(config.branches), condition: '', target: created.id, isDefault: !hasDefault }
          ];
        } else {
          config.nexts = Array.from(new Set([...config.nexts, created.id]));
        }
        return { ...item, config };
      });
    }
    nodes.value = list;
    selectedId.value = created.id;
    selectedEdge.value = null;
    selectedNoteId.value = '';
    inspectorTab.value = 'config';
    inspectorCollapsed.value = false;
    return created.id;
  }

  function openPalette(context: { nodeId: string; handle: string } | null = null): void {
    if (!options.canEdit.value) return;
    paletteContext.value = context;
    paletteOpen.value = true;
    infoPanel.value = null;
  }

  function onPaletteSelect(type: string): void {
    const ctx = paletteContext.value;
    paletteContext.value = null;
    if (ctx) {
      const source = nodes.value.find(n => n.id === ctx.nodeId);
      if (source) {
        const id = addNode(
          type,
          freePosition({ x: source.x + 290, y: source.y + Math.min(source.config.nexts.length, 3) * 96 }),
          { nodeId: source.id, handle: ctx.handle }
        );
        nextTick(() => canvasRef.value?.focusNode(id));
        return;
      }
    }
    const center = canvasRef.value?.centerFlowPoint() || { x: 260, y: 180 };
    const id = addNode(type, freePosition(center));
    nextTick(() => canvasRef.value?.focusNode(id));
  }

  function onCanvasAddNode(payload: { type: string; x: number; y: number }): void {
    addNode(payload.type, { x: payload.x, y: payload.y });
  }

  function removeNode(id: string): void {
    const target = nodes.value.find(n => n.id === id);
    if (!target || target.type === 'START' || !options.canEdit.value) return;
    nodes.value = nodes.value
      .filter(item => item.id !== id)
      .map(item => ({
        ...item,
        config: {
          ...item.config,
          nexts: item.config.nexts.filter(nextId => nextId !== id),
          branches: item.config.branches.filter(branch => branch.target !== id)
        }
      }));
    if (selectedId.value === id) selectedId.value = '';
    selectedEdge.value = null;
    const nextResults: Record<string, AiWorkflowTestResult> = {};
    for (const [key, value] of Object.entries(nodeTestResults.value)) {
      if (key !== id) nextResults[key] = value;
    }
    nodeTestResults.value = nextResults;
  }

  function duplicateNode(id: string): void {
    if (!options.canEdit.value) return;
    const source = nodes.value.find(n => n.id === id);
    if (!source || source.type === 'START') return;
    const config: EditorNodeConfig = JSON.parse(JSON.stringify(source.config)) as EditorNodeConfig;
    config.nexts = [];
    config.branches = [];
    const copy: EditorNode = {
      ...source,
      id: newId(source.type, nodes.value),
      name: `${source.name} 副本`,
      x: source.x + 42,
      y: source.y + 42,
      config
    };
    nodes.value = [...nodes.value, copy];
    selectNode(copy.id);
  }

  function copyNode(): void {
    if (!selectedNode.value) return;
    clipboardNode.value = JSON.parse(JSON.stringify(selectedNode.value)) as EditorNode;
    message.success('已复制节点，按 Ctrl+V 粘贴');
  }

  function pasteNode(): void {
    const source = clipboardNode.value;
    if (!source || !options.canEdit.value) return;
    const type = source.type === 'START' ? 'ASSIGN' : source.type;
    const config: EditorNodeConfig = JSON.parse(JSON.stringify(source.config)) as EditorNodeConfig;
    config.nexts = [];
    config.branches = [];
    const created: EditorNode = {
      ...source,
      id: newId(type, nodes.value),
      type,
      name: source.type === 'START' ? '变量赋值' : `${source.name} 副本`,
      x: source.x + 48 + (nodes.value.length % 3) * 20,
      y: source.y + 48 + (nodes.value.length % 3) * 20,
      config
    };
    nodes.value = [...nodes.value, created];
    selectNode(created.id);
  }

  function removeEdge(edge: CanvasEdgeSelection): void {
    if (!options.canEdit.value) return;
    nodes.value = nodes.value.map(node => {
      if (node.id !== edge.source) return node;
      const config = { ...node.config };
      if (isBranchType(node.type)) {
        config.branches = config.branches.filter(
          branch => !(branch.id === edge.handle && branch.target === edge.target)
        );
      } else {
        config.nexts = config.nexts.filter(target => target !== edge.target);
      }
      return { ...node, config };
    });
    selectedEdge.value = null;
  }

  function deleteNote(id: string): void {
    if (!options.canEdit.value) return;
    notes.value = notes.value.filter(note => note.id !== id);
    if (selectedNoteId.value === id) selectedNoteId.value = '';
  }

  function deleteSelection(): void {
    if (!options.canEdit.value) return;
    if (selectedEdgeValue.value) {
      removeEdge(selectedEdgeValue.value);
      return;
    }
    if (selectedNoteId.value) {
      deleteNote(selectedNoteId.value);
      return;
    }
    if (selectedId.value) removeNode(selectedId.value);
  }

  function addNote(): void {
    if (!options.canEdit.value) return;
    const center = canvasRef.value?.centerFlowPoint() || { x: 240, y: 160 };
    const note: EditorNote = {
      id: newNoteId(notes.value),
      text: '',
      x: center.x + 140,
      y: center.y - 80,
      width: 220,
      height: 120
    };
    notes.value = [...notes.value, note];
    selectedNoteId.value = note.id;
  }

  function updateNote(id: string, patch: Partial<EditorNote>): void {
    if (!options.canEdit.value) return;
    notes.value = notes.value.map(note => (note.id === id ? { ...note, ...patch } : note));
  }

  async function autoLayoutCanvas(): Promise<void> {
    if (!options.canEdit.value) return;
    nodes.value = autoLayout(nodes.value);
    await nextTick();
    canvasRef.value?.fit();
    options.commitHistory();
  }

  function toggleHighlight(): void {
    if (!selectedId.value) {
      message.warning('请先选择一个节点再高亮链路');
      return;
    }
    highlightOn.value = !highlightOn.value;
  }

  function onViewportChange(value: { x: number; y: number; zoom: number }): void {
    zoom.value = value.zoom;
  }

  function openExport(): void {
    jsonMode.value = 'export';
    jsonText.value = JSON.stringify(toGraph(nodes.value, notes.value), null, 2);
    showJson.value = true;
  }

  function openImport(): void {
    if (!options.canEdit.value) return;
    jsonMode.value = 'import';
    jsonText.value = '';
    showJson.value = true;
  }

  function pickJsonArray(
    record: Record<string, unknown> | null,
    nested: Record<string, unknown> | null,
    key: string
  ): unknown[] {
    if (record && Array.isArray(record[key])) return record[key] as unknown[];
    if (nested && Array.isArray(nested[key])) return nested[key] as unknown[];
    return [];
  }

  function applyImport(text: string): void {
    try {
      const parsed: unknown = JSON.parse(text);
      const record = parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
      const nested =
        record?.graph && typeof record.graph === 'object' ? (record.graph as Record<string, unknown>) : null;
      const rawNodes = pickJsonArray(record, nested, 'nodes');
      if (!rawNodes.length) {
        message.warning('JSON 需包含 nodes 数组');
        return;
      }
      const rawGraph = {
        nodes: rawNodes,
        edges: pickJsonArray(record, nested, 'edges'),
        notes: pickJsonArray(record, nested, 'notes')
      } as unknown as AiWorkflowGraph;
      const normalized = normalizeGraph(rawGraph);
      if (!normalized.length) {
        message.warning('nodes 不能为空');
        return;
      }
      nodes.value = normalized;
      notes.value = normalizeNotes(rawGraph);
      selectedId.value = normalized[0].id;
      selectedEdge.value = null;
      selectedNoteId.value = '';
      showJson.value = false;
      message.success(`已导入 ${normalized.length} 个节点，请检查连线后保存`);
    } catch {
      message.warning('JSON 解析失败，请检查格式');
    }
  }

  async function testSingleNode(nodeId: string, input: string): Promise<void> {
    if (!options.canEdit.value) return;
    if (!options.editingId.value || options.dirty.value) {
      const id = await options.save();
      if (!id) return;
    }
    testing.value = true;
    try {
      const state = JSON.stringify({
        graphJson: JSON.stringify(toGraph(nodes.value, notes.value)),
        modelId: options.modelId.value,
        input,
        nextNodeId: nodeId,
        vars: { input }
      });
      const res = await testRunWorkflow(options.editingId.value, { input, draft: true, singleStep: true, state });
      nodeTestResults.value = { ...nodeTestResults.value, [nodeId]: res };
      if (res.status === 'FAILED') message.error(res.error || '节点测试失败');
      else message.success('节点测试完成');
    } catch (error) {
      message.error(errText(error));
    } finally {
      testing.value = false;
    }
  }

  return {
    selectedId,
    selectedEdge,
    selectedNoteId,
    inspectorTab,
    inspectorCollapsed,
    paletteOpen,
    paletteContext,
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
  };
}
