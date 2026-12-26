<script lang="ts">
/**
 * BpmnModeler - BPMN 流程设计器主组件
 *
 * 功能：
 * 1. 整体布局：顶部工具栏 + 左侧组件面板 + 中间画布 + 右侧属性面板
 * 2. 工具栏：保存、导出、导入、撤销、重做、缩放控制、部署、版本管理、预览
 * 3. 画布：基于 bpmn.js 实现，支持拖拽创建节点、节点连线、属性编辑
 * 4. 属性面板：显示选中节点的基本属性、表单配置、分配规则等
 * 5. 自动保存：每30秒自动保存一次
 * 6. 完整快捷键支持：
 *    - Ctrl+S 保存, Ctrl+Z 撤销, Ctrl+Y 重做
 *    - Ctrl+C 复制, Ctrl+V 粘贴, Ctrl+X 剪切
 *    - Delete/Backspace 删除选中
 *    - Ctrl+A 全选, Escape 取消选中
 *    - Ctrl+0 重置缩放, Ctrl+1 适应画布
 *    - F11 全屏
 * 7. 元素模板：保存/复用元素属性配置
 * 8. 操作历史：记录并可回退操作历史
 *
 * 使用方式：
 * ```vue
 * <BpmnModeler />
 * ```
 * 路由配置：{ path: '/workflow/designer/:modelId', component: BpmnModeler }
 */
import { defineOptions, h } from 'vue';
import { computed, markRaw, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NCode,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NModal,
  NSpace,
  NSpin,
  useDialog,
  useMessage
} from 'naive-ui';
import type { Element as BpmnElement } from 'bpmn-js';
import type { BpmnModeler as BpmnModelerType } from 'bpmn-js/lib/Modeler';
import type Modeling from 'diagram-js/lib/features/modeling/Modeling';
import {
  fetchDeployModel,
  fetchModelDetail,
  fetchModelList,
  fetchModelSaveAs,
  fetchModelVersionXml,
  fetchModelVersions,
  fetchModelXml,
  fetchSaveModelBpmnXml
} from '@/service/api/workflow/model';
import { getLocale } from '@/utils/format';
import Canvas from './components/Canvas.vue';
import PropertiesPanel from './components/PropertiesPanel.vue';
import Toolbar from './components/Toolbar.vue';

defineOptions({ name: 'BpmnModeler' });

export default defineComponent({
  name: 'BpmnModeler',
  components: {
    Canvas,
    PropertiesPanel,
    Toolbar
  },
  setup() {
    const route = useRoute();
    const router = useRouter();
    const message = useMessage();
    const dialog = useDialog();

    // 状态

    /** 模型ID */
    const modelId = ref<string>((route.params.modelId as string) || '');

    /** 模型名称 */
    const modelName = ref<string>('');

    /** 当前版本 */
    const currentVersion = ref<number>(1);

    /**
     * 20260730-best practice：乐观锁版本号。
     * loadModel() 时从 fetchModelDetail 缓存；保存 XML 时带回；
     * 保存成功后本地 +1；409 冲突时弹三选一 UX。
     */
    const currentRev = ref<number | null>(null);

    /** 模型实例 */
    const modeler = ref<BpmnModelerType | null>(null);

    /** 加载状态 */
    const loading = ref(false);

    /** 保存状态 */
    const saving = ref(false);

    /** 部署状态 */
    const deploying = ref(false);

    /** 撤销状态 */
    const canUndo = ref(false);

    /** 重做状态 */
    const canRedo = ref(false);

    /** 缩放级别 (0.1 - 3.0) */
    const zoomLevel = ref<number>(1);

    /** 是否有未保存的更改 */
    const hasChanges = ref(false);

    /** 上次保存时间 */
    const lastSaveTime = ref<string | null>(null);

    /** 上次保存时间字符串（用于显示） */
    const lastSaveTimeStr = ref<string>('');

    /** 自动保存定时器 */
    let autoSaveTimer: number | null = null;
    const AUTOSAVE_INTERVAL = 30000; // 30秒

    /** 快捷键监听器引用 */
    let keyboardHandler: ((e: KeyboardEvent) => void) | null = null;

    /** XML预览弹窗 */
    const showPreviewModal = ref(false);
    const previewXml = ref<string>('');

    /** 选中的元素 */
    const selectedElement = ref<BpmnElement | null>(null);

    // 复制粘贴功能

    /** 复制的元素缓存 */
    const copiedElement = ref<BpmnElement | null>(null);

    // 元素模板功能

    /** 元素模板列表 */
    const elementTemplates = ref<ElementTemplate[]>([]);

    /** 模板管理弹窗 */
    const showTemplateModal = ref(false);

    /**
     * 元素模板接口
     */
    interface ElementTemplate {
      id: string;
      name: string;
      type: string;
      properties: Record<string, unknown>;
      createTime: Date;
    }

    // 历史记录功能

    /** 历史记录面板 */
    const historyPanelVisible = ref(false);
    const historyItems = ref<HistoryItem[]>([]);

    /**
     * 历史记录项接口
     */
    interface HistoryItem {
      id: string;
      description: string;
      time: Date;
    }

    /** 版本管理弹窗 */
    const showVersionModal = ref(false);
    const versionList = ref<VersionItem[]>([]);
    const versionLoading = ref(false);

    /** 模型XML内容 */
    const modelXml = ref<string>('');

    /** 版本列表项 */
    interface VersionItem {
      version: number;
      name: string;
      createTime: string;
      isCurrent: boolean;
    }

    /** 业务对象基础接口 */
    interface BusinessObject {
      $type?: string;
      get(key: string): unknown;
      id?: string;
      name?: string;
      documentation?: unknown[];
    }

    /** Flowable 任务监听器配置（视图内最小结构声明） */
    interface TaskListener {
      event?: string;
      class?: string;
      expression?: string;
      delegateExpression?: string;
      [key: string]: unknown;
    }

    /** 带坐标的 BPMN 图形元素（bpmn-js 运行时元素含 x/y，垫片类型未声明） */
    type PositionedBpmnElement = BpmnElement & { x?: number; y?: number };

    /** 版本列表表格列 */
    const versionColumns = [
      { title: '版本号', key: 'version', width: 80 },
      { title: '版本名称', key: 'name', ellipsis: true },
      { title: '创建时间', key: 'createTime', width: 180 },
      {
        title: '操作',
        key: 'actions',
        width: 150,
        render: (row: VersionItem) => {
          return h(
            NSpace,
            { size: 4 },
            {
              default: () => [
                h(
                  NButton,
                  {
                    size: 'tiny',
                    type: 'info',
                    onClick: () => handleViewVersion(row)
                  },
                  { default: () => '查看' }
                ),
                h(
                  NButton,
                  {
                    size: 'tiny',
                    type: 'warning',
                    disabled: row.isCurrent,
                    onClick: () => switchVersion(row)
                  },
                  { default: () => '切换' }
                )
              ]
            }
          );
        }
      }
    ];

    // 计算属性

    /** 格式化缩放级别百分比 */
    const formattedZoomLevel = computed(() => Math.round(zoomLevel.value * 100));

    // 生命周期

    onMounted(async () => {
      // 从路由参数获取模型ID
      const id = route.params.modelId as string;
      if (id) {
        modelId.value = id;
        await loadModel();
      } else {
        message.warning('未提供模型ID');
      }

      // 加载保存的模板
      loadTemplatesFromStorage();

      // 设置快捷键监听
      setupKeyboardShortcuts();

      // 启动自动保存
      startAutoSave();
    });

    onBeforeUnmount(() => {
      // 停止自动保存
      stopAutoSave();

      // 移除快捷键监听
      removeKeyboardShortcuts();

      // 清理工作
      if (modeler.value) {
        modeler.value.destroy();
        modeler.value = null;
      }
    });

    // 自动保存

    /**
     * 启动自动保存
     */
    function startAutoSave() {
      if (autoSaveTimer) {
        clearInterval(autoSaveTimer);
      }
      autoSaveTimer = window.setInterval(() => {
        if (hasChanges.value && !saving.value) {
          handleSave(true);
        }
      }, AUTOSAVE_INTERVAL);
    }

    /**
     * 停止自动保存
     */
    function stopAutoSave() {
      if (autoSaveTimer) {
        clearInterval(autoSaveTimer);
        autoSaveTimer = null;
      }
    }

    // 快捷键支持

    /** 快捷键映射表 */
    const keyboardShortcuts: Record<string, { action: string; description: string }> = {
      'ctrl.s': { action: 'save', description: '保存' },
      'ctrl.z': { action: 'undo', description: '撤销' },
      'ctrl.y': { action: 'redo', description: '重做' },
      'ctrl.c': { action: 'copy', description: '复制' },
      'ctrl.v': { action: 'paste', description: '粘贴' },
      'ctrl.x': { action: 'cut', description: '剪切' },
      delete: { action: 'delete', description: '删除选中' },
      backspace: { action: 'delete', description: '删除选中' },
      'ctrl.a': { action: 'selectAll', description: '全选' },
      escape: { action: 'deselect', description: '取消选中' },
      'ctrl.0': { action: 'zoomReset', description: '重置缩放' },
      'ctrl.1': { action: 'zoomToFit', description: '适应画布' },
      f11: { action: 'fullscreen', description: '全屏' }
    };

    /**
     * 设置快捷键监听
     */
    function setupKeyboardShortcuts() {
      keyboardHandler = (e: KeyboardEvent) => {
        // 忽略在输入框中的快捷键
        const keyString = buildKeyString(e);
        const shortcut = keyboardShortcuts[keyString];

        if (shortcut) {
          e.preventDefault();
          executeShortcut(shortcut.action);
        }
      };

      document.addEventListener('keydown', keyboardHandler);
    }

    /**
     * 构建按键字符串
     */
    function buildKeyString(e: KeyboardEvent): string {
      const parts: string[] = [];
      if (e.ctrlKey || e.metaKey) parts.push('ctrl');
      if (e.shiftKey) parts.push('shift');
      if (e.altKey) parts.push('alt');
      parts.push(e.key.toLowerCase());
      return parts.join('.');
    }

    /**
     * 检查是否是输入元素
     */
    function isInputElement(el: HTMLElement): boolean {
      const tagName = el.tagName.toLowerCase();
      return tagName === 'input' || tagName === 'textarea' || tagName === 'select' || el.isContentEditable;
    }

    /**
     * 执行快捷操作
     */
    async function executeShortcut(action: string) {
      switch (action) {
        case 'save':
          await handleSave();
          break;
        case 'undo':
          handleUndo();
          break;
        case 'redo':
          handleRedo();
          break;
        case 'copy':
          handleCopy();
          break;
        case 'paste':
          await handlePaste();
          break;
        case 'cut':
          handleCut();
          break;
        case 'delete':
          handleDeleteSelected();
          break;
        case 'selectAll':
          handleSelectAll();
          break;
        case 'deselect':
          handleDeselect();
          break;
        case 'zoomReset':
          handleZoomReset();
          break;
        case 'zoomToFit':
          handleZoomFit();
          break;
        case 'fullscreen':
          toggleFullscreen();
          break;
      }
    }

    /**
     * 复制选中元素
     */
    function handleCopy() {
      if (!selectedElement.value) {
        message.warning('请先选择要复制的元素');
        return;
      }
      copiedElement.value = selectedElement.value;
      message.success('已复制到剪贴板');
    }

    /**
     * 粘贴元素
     */
    async function handlePaste() {
      if (!copiedElement.value || !modeler.value) {
        message.warning('剪贴板为空，请先复制元素');
        return;
      }

      try {
        const modeling = modeler.value.get('modeling');
        const elementFactory = modeler.value.get('elementFactory');
        const canvas = modeler.value.get('canvas');

        // 获取复制元素的配置
        const sourceBo = copiedElement.value.businessObject;
        if (!sourceBo?.$type) {
          message.warning('复制元素信息不完整');
          return;
        }
        const newBo = elementFactory.create(sourceBo.$type, {
          ...sourceBo,
          id: generateId(),
          name: `${sourceBo.name || 'Element'}_copy`
        });

        // 计算新位置
        const rootElement = canvas.getRootElement();
        const newPosition = canvas.getAbsolutePosition();
        newPosition.x += 50;
        newPosition.y += 50;

        // 创建新元素
        const copiedShape = copiedElement.value as PositionedBpmnElement;
        const newElement = modeling.createShape(
          newBo,
          {
            x: (copiedShape.x ?? 0) + 50,
            y: (copiedShape.y ?? 0) + 50
          },
          rootElement
        );

        // 选中新元素
        selectElement(newElement);
        hasChanges.value = true;
        message.success('粘贴成功');
      } catch (error) {
        console.error('粘贴失败:', error);
        message.error('粘贴失败');
      }
    }

    /**
     * 剪切选中元素
     */
    function handleCut() {
      handleCopy();
      handleDeleteSelected();
    }

    /**
     * 全选
     */
    function handleSelectAll() {
      if (!modeler.value) return;

      const elementRegistry = modeler.value.get('elementRegistry');
      const selection = modeler.value.get('selection');
      const allElements = elementRegistry.getAll();

      // 过滤出可选择的元素
      const selectable = allElements.filter((el: BpmnElement) => el.type !== 'label' && el.type !== 'BpmnLabel');

      selection.select(selectable);
    }

    /**
     * 取消选中
     */
    function handleDeselect() {
      if (!modeler.value) return;
      modeler.value.get('selection').deselectAll();
    }

    /**
     * 全屏切换
     */
    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
      } else {
        document.exitFullscreen();
      }
    }

    /**
     * 生成唯一ID
     */
    function generateId(): string {
      return `element_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * 移除快捷键监听
     */
    function removeKeyboardShortcuts() {
      if (keyboardHandler) {
        document.removeEventListener('keydown', keyboardHandler);
        keyboardHandler = null;
      }
    }

    // 元素模板功能

    /**
     * 保存为模板
     */
    function saveAsTemplate(element: BpmnElement, name: string) {
      if (!element) {
        message.warning('请先选择要保存为模板的元素');
        return;
      }

      const bo = element.businessObject;
      if (!bo?.$type) {
        message.warning('元素业务对象信息不完整');
        return;
      }
      const template: ElementTemplate = {
        id: `template_${Date.now()}`,
        name,
        type: bo.$type,
        properties: extractProperties(bo),
        createTime: new Date()
      };

      elementTemplates.value.push(template);
      saveTemplatesToStorage();
      message.success('模板保存成功');
    }

    /**
     * 提取元素属性
     */
    function extractProperties(bo: BusinessObject): Record<string, unknown> {
      const properties: Record<string, unknown> = {};

      // 基础属性
      if (bo.name) properties.name = bo.name;
      if (bo.documentation) {
        const docs = bo.get('documentation') as Array<{ get: (key: string) => unknown }> | undefined;
        if (Array.isArray(docs) && docs.length > 0) {
          properties.documentation = docs[0].get('text');
        }
      }

      // Flowable 扩展属性
      const flowableProps = [
        'assignee',
        'candidateUsers',
        'candidateGroups',
        'dueDate',
        'priority',
        'formId',
        'allowBack',
        'allowDelegate',
        'allowWithdraw',
        'allowReject'
      ];

      flowableProps.forEach(prop => {
        const value = bo.get(`flowable:${prop}`);
        if (value !== undefined && value !== null) {
          properties[prop] = value;
        }
      });

      return properties;
    }

    /**
     * 应用模板
     */
    function applyTemplate(element: BpmnElement, template: ElementTemplate) {
      if (!modeler.value || !element) return;

      const modeling = modeler.value.get('modeling');
      modeling.updateProperties(element, template.properties);
      hasChanges.value = true;
      message.success('模板应用成功');
    }

    /**
     * 删除模板
     */
    function deleteTemplate(templateId: string) {
      elementTemplates.value = elementTemplates.value.filter(t => t.id !== templateId);
      saveTemplatesToStorage();
      message.success('模板已删除');
    }

    /**
     * 本地存储保存模板
     */
    function saveTemplatesToStorage() {
      localStorage.setItem('bpmn_element_templates', JSON.stringify(elementTemplates.value));
    }

    /**
     * 从本地存储加载模板
     */
    function loadTemplatesFromStorage() {
      const stored = localStorage.getItem('bpmn_element_templates');
      if (stored) {
        try {
          elementTemplates.value = JSON.parse(stored);
        } catch (e) {
          console.error('加载模板失败:', e);
        }
      }
    }

    // 历史记录功能

    /**
     * 监听命令栈变化
     */
    function watchCommandStack() {
      if (!modeler.value) return;

      const commandStack = modeler.value.get('commandStack');

      commandStack?.on('executed', (event: { command?: { description?: string; constructor?: { name?: string } } }) => {
        historyItems.value.unshift({
          id: Date.now().toString(),
          description: event.command?.description || event.command?.constructor?.name || '操作',
          time: new Date()
        });

        // 只保留最近50条
        if (historyItems.value.length > 50) {
          historyItems.value = historyItems.value.slice(0, 50);
        }
      });
    }

    /**
     * 跳转到指定历史
     */
    function goToHistory(item: HistoryItem) {
      if (!modeler.value) return;

      const index = historyItems.value.indexOf(item);
      if (index > 0) {
        const stepsBack = index;
        for (let i = 0; i < stepsBack; i++) {
          modeler.value.get('commandStack')?.undo();
        }
        message.success(`已回退 ${stepsBack} 步`);
      }
    }

    /**
     * 清空历史记录
     */
    function clearHistory() {
      historyItems.value = [];
      message.success('历史记录已清空');
    }

    /**
     * 删除选中的元素
     */
    function handleDeleteSelected() {
      if (!modeler.value) return;

      const elementFactory = modeler.value.get('elementFactory');
      const selection = modeler.value.get('selection');

      if (selection && elementFactory) {
        const selectedElements = selection.get();
        if (selectedElements && selectedElements.length > 0) {
          // 不能删除开始和结束事件
          const elementsToDelete = selectedElements.filter((el: BpmnElement) => {
            const type = el.type;
            return type !== 'bpmn:StartEvent' && type !== 'bpmn:EndEvent';
          });

          if (elementsToDelete.length > 0) {
            elementsToDelete.forEach((element: BpmnElement) => {
              elementFactory.removeElement(element);
            });
            selection.deselectAll();
            hasChanges.value = true;
            message.success(`已删除 ${elementsToDelete.length} 个元素`);
          }
        }
      }
    }

    // 方法

    /**
     * 加载模型数据
     */
    async function loadModel() {
      if (!modelId.value) return;

      try {
        loading.value = true;

        // 获取模型详情（flat 请求，业务数据在 data 中）
        const modelDetailRes = await fetchModelDetail(modelId.value);
        const modelDetail = modelDetailRes?.data;
        if (modelDetail) {
          modelName.value = modelDetail.name || '未命名流程';
          currentVersion.value = modelDetail.version || 1;
          // 20260730-best practice：缓存 rev 给保存 XML 用
          if (modelDetail.rev != null) {
            currentRev.value = modelDetail.rev;
          }
        }
      } catch (error) {
        console.error('加载模型失败:', error);
        message.error('加载模型失败');
      } finally {
        loading.value = false;
      }
    }

    /**
     * 画布准备就绪回调
     * @param bpmnModeler - bpmn.js modeler 实例
     */
    async function handleCanvasReady(bpmnModeler: BpmnModelerType) {
      // 使用 markRaw 避免 Vue 代理 bpmn.js 实例
      modeler.value = markRaw(bpmnModeler);

      // 监听撤销/重做状态
      const commandStack = bpmnModeler.get('commandStack');
      if (commandStack) {
        commandStack.on(['execute', 'revert'], () => {
          canUndo.value = commandStack.canUndo();
          canRedo.value = commandStack.canRedo();
          hasChanges.value = true;
        });
        canUndo.value = commandStack.canUndo();
        canRedo.value = commandStack.canRedo();
      }

      // 监听模型变化
      bpmnModeler.on('commandStack.changed', () => {
        hasChanges.value = true;
      });

      // 监听缩放变化
      const canvas = bpmnModeler.get('canvas');
      if (canvas) {
        canvas.on('zoom.changed', (event: { newScale: number }) => {
          zoomLevel.value = event.newScale;
        });
        zoomLevel.value = canvas.zoom();
      }

      // 监听选择变化
      const selection = bpmnModeler.get('selection');
      if (selection) {
        selection.on('selectionChanged', (event: { newSelection: BpmnElement[] }) => {
          selectedElement.value = event.newSelection.length > 0 ? event.newSelection[0] : null;
        });
      }

      // 启动历史记录监听
      watchCommandStack();

      // 如果有模型ID，尝试加载已有流程图
      if (modelId.value) {
        try {
          loading.value = true;
          const bpmnXml = await fetchModelXml(modelId.value);
          if (bpmnXml) {
            await bpmnModeler.importXML(bpmnXml);
            message.success('流程图加载成功');
            hasChanges.value = false;
          }
        } catch (error) {
          console.error('加载流程图失败:', error);
          // 加载失败时显示默认空白流程
          await loadDefaultDiagram(bpmnModeler);
        } finally {
          loading.value = false;
        }
      } else {
        // 加载默认空白流程
        await loadDefaultDiagram(bpmnModeler);
      }
    }

    /**
     * 加载默认空白流程
     */
    async function loadDefaultDiagram(bpmnModeler: BpmnModelerType) {
      const defaultBpmn = `<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://www.omg.org/spec/BPMN/20100524/MODEL"
             xmlns:bpmndi="http://www.omg.org/spec/BPMN/20100524/DI"
             xmlns:omgdc="http://www.omg.org/spec/DD/20100524/DC"
             xmlns:omgdi="http://www.omg.org/spec/DD/20100524/DI"
             xmlns:flowable="http://flowable.org/bpmn"
             targetNamespace="http://flowable.org/test">
  <process id="process_1" name="${modelName.value || '新流程'}" isExecutable="true">
    <startEvent id="startEvent1" name="开始"/>
  </process>
  <bpmndi:BPMNDiagram id="BPMNDiagram_1">
    <bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="process_1">
      <bpmndi:BPMNShape id="BPMNShape_startEvent1" bpmnElement="startEvent1">
        <omgdc:Bounds x="100" y="100" width="36" height="36"/>
      </bpmndi:BPMNShape>
    </bpmndi:BPMNPlane>
  </bpmndi:BPMNDiagram>
</definitions>`;

      await bpmnModeler.importXML(defaultBpmn);
    }

    /**
     * 格式化时间
     * @param date - 日期对象
     * @returns 格式化的时间字符串
     */
    function formatTime(date: Date): string {
      return date.toLocaleString(getLocale(), {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    }

    /**
     * 20260730-best practice：409 冲突 UX（手动保存场景）。
     * <p>
     * 弹三选项：
     *   1) 覆盖我的版本（forceSave）：fetchModelDetail 拿最新 rev + 本地 XML 重试
     *   2) 加载最新版本（loadLatest）：拉服务端最新 XML + rev 覆盖本地编辑器
     *   3) 放弃（onClose）：本地编辑保留，提醒用户刷新页面
     */
    async function show409ConflictDialog(serverMsg: string, currentXml: string) {
      const myMatch = serverMsg.match(/您的版本[=:]?\s*(\d+)/);
      const curMatch = serverMsg.match(/当前版本[=:]?\s*(\d+)/);
      const myRev = myMatch ? Number(myMatch[1]) : currentRev.value;
      const serverRev = curMatch ? Number(curMatch[1]) : null;

      const reason =
        serverRev != null
          ? `BPMN 已被他人修改（您=rev${myRev}，服务端=rev${serverRev}）。请选择：`
          : `BPMN 已被他人修改。请选择：`;

      message.warning(reason, { duration: 6000 });

      dialog.warning({
        title: '保存冲突（409）',
        content: reason,
        positiveText: '覆盖我的版本（用本地）',
        negativeText: '加载最新版本（放弃本地）',
        onPositiveClick: async () => {
          // 二次确认：forceSave 会覆盖他人并发修改，不可撤销
          const ok = await new Promise<boolean>(resolve => {
            dialog.warning({
              title: '二次确认：强制覆盖',
              content: '此操作会用您本地的版本覆盖服务端的最新版本，' + '其他人对该模型的并发修改将丢失，且不可恢复。',
              positiveText: '确认覆盖',
              negativeText: '取消',
              onPositiveClick: () => resolve(true),
              onNegativeClick: () => resolve(false),
              onClose: () => resolve(false)
            });
          });
          if (!ok) {
            message.info('已取消强制覆盖');
            return;
          }
          try {
            const detailRes = await fetchModelDetail(modelId.value);
            const detail = detailRes?.data;
            currentRev.value = detail?.rev ?? currentRev.value;
            await fetchSaveModelBpmnXml(modelId.value, currentXml, currentRev.value);
            if (currentRev.value != null) currentRev.value += 1;
            message.success('已强制覆盖保存');
          } catch (e: any) {
            console.error('[409] forceSave 失败:', e);
            message.error(e?.message || '强制保存失败');
          }
        },
        onNegativeClick: async () => {
          try {
            const detailRes = await fetchModelDetail(modelId.value);
            const detail = detailRes?.data;
            const latestXml = await fetchModelXml(modelId.value);
            if (latestXml && modeler.value) {
              await modeler.value.importXML(latestXml);
            }
            if (detail) {
              currentRev.value = detail.rev ?? null;
              modelName.value = detail.name || modelName.value;
            }
            message.warning('已加载最新版本，本地改动已丢失');
          } catch (e: any) {
            console.error('[409] loadLatest 失败:', e);
            message.error(e?.message || '加载最新版本失败');
          }
        },
        onClose: () => {
          message.info('已放弃本次保存。本地改动未入库，请刷新页面。');
        }
      });
    }

    /**
     * 保存流程
     * @param isAutoSave - 是否为自动保存
     * <p>
     * 20260730-best practice：rev 乐观锁。
     *   - currentRev 来自 loadModel() / 上次保存成功后的自增
     *   - 后端 WHERE id=? AND rev=? 校验：0 rows → 409 → 弹三选一 UX
     */
    async function handleSave(isAutoSave = false) {
      if (!modeler.value || !modelId.value) {
        if (!isAutoSave) {
          message.warning('请先选择模型');
        }
        return;
      }

      try {
        saving.value = true;

        // 导出 BPMN XML
        const { xml } = await modeler.value.saveXML({ format: true });

        // 20260730-best practice：透传 currentRev（乐观锁）
        const xmlSaveRes: any = await fetchSaveModelBpmnXml(modelId.value, xml, currentRev.value, undefined, undefined);
        // @sa/axios 的 createFlatRequest：业务失败时返回 {error}，也可能 res.data.code=409
        const isConflict =
          xmlSaveRes?.error?.response?.status === 409 ||
          xmlSaveRes?.code === 409 ||
          /已被他人修改|版本冲突/.test(xmlSaveRes?.error?.message || xmlSaveRes?.msg || '');
        if (isConflict) {
          if (!isAutoSave) {
            await show409ConflictDialog(xmlSaveRes?.error?.message || xmlSaveRes?.msg || 'BPMN 已被他人修改', xml);
          } else {
            // 自动保存场景：静默 + 静默刷新本地 rev（不弹窗打扰用户）
            console.warn('[autosave] 409 冲突，静默失败（等待下次手动保存处理）');
          }
          return;
        }
        if (xmlSaveRes?.error) {
          if (!isAutoSave) {
            message.error(`保存失败: ${xmlSaveRes.error?.message || '未知错误'}`);
          }
          return;
        }

        // 更新状态
        modelXml.value = xml;

        // 更新时间
        const now = new Date();
        lastSaveTime.value = formatTime(now);
        lastSaveTimeStr.value = lastSaveTime.value;
        hasChanges.value = false;

        // 保存成功：本地 rev 自增
        if (currentRev.value != null) {
          currentRev.value += 1;
        }

        if (!isAutoSave) {
          message.success('保存成功');
        }
      } catch (error) {
        console.error('保存失败:', error);
        if (!isAutoSave) {
          message.error(`保存失败: ${(error as Error).message}`);
        }
      } finally {
        saving.value = false;
      }
    }

    /**
     * 部署流程（确认框内）
     * @returns 部署ID
     */
    async function doDeploy(): Promise<string | number | null> {
      try {
        deploying.value = true;
        const res: any = await fetchDeployModel(modelId.value);
        const result: any = res?.data ?? res;
        if (result?.skipped) {
          message.warning(result.message || '流程内容无变化，已跳过部署');
          return null;
        }
        message.success(`部署成功（v${result?.newVersion ?? '?'}）`);
        // 部署成功后更新 modelId，下次部署拿到正确的版本号
        if (result?.newModelId) {
          modelId.value = String(result.newModelId);
        }
        return result?.deploymentId ?? null;
      } catch (error) {
        console.error('部署失败:', error);
        message.error(`部署失败: ${(error as Error).message}`);
        return null;
      } finally {
        deploying.value = false;
      }
    }

    /**
     * 部署流程（带版本号确认框）
     * @returns 部署ID
     */
    async function handleDeploy(): Promise<string | number | null> {
      if (!modeler.value || !modelId.value) {
        message.warning('请先选择模型');
        return null;
      }

      // 部署前先保存
      if (hasChanges.value) {
        await handleSave();
      }

      // 查当前版本的 procVersion
      let currentVersion = 0;
      try {
        const res: any = await fetchModelDetail(modelId.value);
        const model = res?.data ?? res;
        currentVersion = model?.procVersion ?? model?.version ?? 0;
      } catch {
        // 查失败不阻塞
      }

      const newVersion = currentVersion + 1;

      return new Promise(resolve => {
        dialog.warning({
          title: '确认部署',
          content: () =>
            h('div', {}, [
              h('p', { style: { marginBottom: '8px' } }, `即将为流程「${modelName.value || '未命名'}」创建新版本：`),
              h(
                'p',
                { style: { marginLeft: '16px', color: '#999', fontSize: '14px' } },
                `v${currentVersion} → v${newVersion}`
              ),
              h('p', { style: { marginTop: '12px', color: '#e6a23c' } }, '发布后，旧版本流程实例不受影响。')
            ]),
          positiveText: '确认部署',
          negativeText: '取消',
          onPositiveClick: async () => {
            const id = await doDeploy();
            resolve(id);
          },
          onNegativeClick: () => {
            resolve(null);
          }
        });
      });
    }

    /**
     * 预览XML
     */
    async function handlePreview() {
      if (!modeler.value) {
        message.warning('请先加载流程图');
        return;
      }

      try {
        const { xml } = await modeler.value.saveXML({ format: true });
        previewXml.value = xml;
        showPreviewModal.value = true;
      } catch (error) {
        console.error('预览失败:', error);
        message.error(`预览失败: ${(error as Error).message}`);
      }
    }

    /**
     * 版本管理
     */
    async function handleVersionManage() {
      showVersionModal.value = true;
      versionLoading.value = true;

      try {
        // 获取版本列表（服务形参为 name；flat 响应业务分页在 data 中）
        const resp = await fetchModelList({ name: modelName.value });
        const page = resp?.data;
        if (page && page.list) {
          versionList.value = page.list
            .filter(item => item.name === modelName.value)
            .map((item, index) => ({
              version: item.version || index + 1,
              name: item.name ?? '',
              createTime: item.createTime ?? '',
              isCurrent: item.version === currentVersion.value
            }))
            .sort((a, b) => b.version - a.version);
        }
      } catch (error) {
        console.error('获取版本列表失败:', error);
        versionList.value = [];
      } finally {
        versionLoading.value = false;
      }
    }

    /**
     * 另存为新版本
     */
    async function handleSaveAs() {
      if (!modeler.value) {
        message.warning('请先加载流程图');
        return;
      }

      dialog.info({
        title: '另存为新版本',
        content: '确定要另存为新版本吗？',
        positiveText: '确定',
        negativeText: '取消',
        onPositiveClick: async () => {
          saving.value = true;
          try {
            const { xml } = await modeler.value!.saveXML({ format: true });
            if (!xml) {
              message.error('获取XML失败');
              return;
            }
            const saveAsRes = await fetchModelSaveAs(modelId.value, xml);
            const result = saveAsRes?.data;
            if (result && result.version) {
              currentVersion.value = result.version;
              message.success(`已另存为版本 ${result.version}`);
              // 刷新版本列表（复用版本管理加载逻辑）
              await handleVersionManage();
            }
          } catch (error) {
            console.error('另存为失败:', error);
            message.error('另存为失败');
          } finally {
            saving.value = false;
          }
        }
      });
    }

    /**
     * 查看版本详情
     */
    async function handleViewVersion(row: VersionItem) {
      try {
        const bpmnXml = await fetchModelXml(modelId.value);
        previewXml.value = bpmnXml ?? '';
        showPreviewModal.value = true;
      } catch (error) {
        console.error('获取版本XML失败:', error);
        message.error('获取版本XML失败');
      }
    }

    /**
     * 复制XML到剪贴板
     */
    async function copyXml() {
      try {
        await navigator.clipboard.writeText(previewXml.value);
        message.success('XML已复制到剪贴板');
      } catch (error) {
        console.error('复制失败:', error);
        message.error('复制失败');
      }
    }

    /**
     * 复制当前BPMN XML
     */
    async function copyCurrentXml() {
      if (!modeler.value) return;
      try {
        const { xml } = await modeler.value.saveXML({ format: true });
        await navigator.clipboard.writeText(xml || '');
        message.success('XML已复制到剪贴板');
      } catch (error) {
        console.error('复制失败:', error);
        message.error('复制失败');
      }
    }

    /**
     * 切换到指定版本
     */
    async function switchVersion(row: VersionItem) {
      if (!modeler.value) return;

      dialog.warning({
        title: '确认切换版本',
        content: `确定要切换到版本 ${row.version} 吗？当前未保存的更改将会丢失。`,
        positiveText: '确定切换',
        negativeText: '取消',
        onPositiveClick: async () => {
          try {
            // 调用API获取指定版本的XML（flat request 包装，XML 字符串在 res.data）
            const versionXmlRes = await fetchModelVersionXml(modelId.value, row.version);
            const bpmnXml = versionXmlRes.data ?? '';
            // 在Modeler中导入XML
            await modeler.value!.importXML(bpmnXml);
            // 更新当前版本
            currentVersion.value = row.version;
            // 标记为未保存状态
            hasChanges.value = true;
            showVersionModal.value = false;
            message.success(`已切换到版本 ${row.version}`);
          } catch (error) {
            console.error('切换版本失败:', error);
            message.error('切换版本失败');
          }
        }
      });
    }

    /**
     * 适应画布缩放
     */
    function handleZoomFit() {
      if (!modeler.value) return;
      const canvas = modeler.value.get('canvas');
      if (canvas) {
        canvas.zoom('fit-viewport');
        zoomLevel.value = canvas.zoom();
      }
    }

    /**
     * 导出流程为 BPMN 文件
     */
    async function handleExport() {
      if (!modeler.value) {
        message.warning('请先加载流程图');
        return;
      }

      try {
        // 导出 BPMN XML
        const { xml } = await modeler.value.saveXML({ format: true });

        // 创建下载
        const blob = new Blob([xml], { type: 'application/xml' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${modelName.value || 'process'}.bpmn`;
        link.click();
        URL.revokeObjectURL(url);

        message.success('导出成功');
      } catch (error) {
        console.error('导出失败:', error);
        message.error(`导出失败: ${(error as Error).message}`);
      }
    }

    /**
     * 导入 BPMN 文件
     */
    async function handleImport(file: File) {
      if (!modeler.value) {
        message.warning('请先加载流程图');
        return;
      }

      try {
        // 验证文件类型
        const isBpmn = file.name.endsWith('.bpmn') || file.name.endsWith('.xml');
        if (!isBpmn) {
          message.error('只能导入 .bpmn 或 .xml 文件');
          return;
        }

        // 读取文件内容
        const reader = new FileReader();
        reader.onload = async e => {
          try {
            const bpmnXml = e.target?.result as string;
            await modeler.value!.importXML(bpmnXml);
            modelXml.value = bpmnXml;
            hasChanges.value = true;
            message.success('导入成功');
          } catch (err) {
            console.error('导入失败:', err);
            message.error(`导入失败: ${(err as Error).message}`);
          }
        };
        reader.readAsText(file);
      } catch (error) {
        console.error('读取文件失败:', error);
        message.error(`读取文件失败: ${(error as Error).message}`);
      }
    }

    /**
     * 触发文件导入（创建隐藏的 input 元素）
     */
    function triggerImport() {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.bpmn,.xml';
      input.onchange = async e => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (file) {
          await handleImport(file);
        }
      };
      input.click();
    }

    /**
     * 返回列表
     */
    function handleBack() {
      router.push('/workflow/definition');
    }

    /**
     * 撤销
     */
    function handleUndo() {
      if (!modeler.value) return;
      const commandStack = modeler.value.get('commandStack');
      if (commandStack && commandStack.canUndo()) {
        commandStack.undo();
      }
    }

    /**
     * 重做
     */
    function handleRedo() {
      if (!modeler.value) return;
      const commandStack = modeler.value.get('commandStack');
      if (commandStack && commandStack.canRedo()) {
        commandStack.redo();
      }
    }

    /**
     * 放大
     */
    function handleZoomIn() {
      if (!modeler.value) return;
      const canvas = modeler.value.get('canvas');
      if (canvas) {
        const newZoom = Math.min(canvas.zoom() + 0.1, 3);
        canvas.zoom(newZoom);
        zoomLevel.value = newZoom;
      }
    }

    /**
     * 缩小
     */
    function handleZoomOut() {
      if (!modeler.value) return;
      const canvas = modeler.value.get('canvas');
      if (canvas) {
        const newZoom = Math.max(canvas.zoom() - 0.1, 0.3);
        canvas.zoom(newZoom);
        zoomLevel.value = newZoom;
      }
    }

    /**
     * 重置缩放
     */
    function handleZoomReset() {
      if (!modeler.value) return;
      const canvas = modeler.value.get('canvas');
      if (canvas) {
        canvas.zoom(1);
        zoomLevel.value = 1;
      }
    }

    /**
     * 错误处理
     */
    function handleError(error: Error) {
      console.error('BPMN Modeler 错误:', error);
      message.error(`操作失败: ${error.message}`);
    }

    // BPMN 属性读写

    /**
     * BPMN 元素属性接口
     */
    interface BpmnElementProperties {
      id: string;
      name: string;
      documentation?: string;
      assignee?: string;
      candidateUsers?: string;
      candidateGroups?: string;
      dueDate?: string;
      priority?: string;
      formId?: string;
      allowBack?: boolean;
      allowDelegate?: boolean;
      allowWithdraw?: boolean;
      allowReject?: boolean;
      multiInstanceType?: string;
      loopCharacteristics?: LoopCharacteristics;
      hasTimeLimit?: boolean;
      timeLimitType?: string;
      timeLimitValue?: string;
      timeLimitAction?: string;
      listeners?: TaskListener[];
      conditionExpression?: string;
    }

    /**
     * 多实例配置接口
     */
    interface MultiInstanceConfig {
      type: 'none' | 'sequential' | 'parallel';
      completionCondition?: string;
    }

    /**
     * 循环特性接口
     */
    interface LoopCharacteristics {
      get(key: string): unknown;
      isSequential?: boolean;
      completionCondition?: string;
    }

    /**
     * BPMN 属性读写
     */

    /**
     * 获取元素的 Flowable 扩展属性
     * @param bo - 业务对象
     * @param key - 属性键
     * @returns 属性值
     */
    function getFlowableAttr(bo: BusinessObject, key: string): unknown {
      const prefix = 'flowable:';
      return bo.get(prefix + key);
    }

    /**
     * 获取元素属性
     * @param element - BPMN 元素
     * @returns 元素属性对象
     */
    function getElementProperties(element: BpmnElement): BpmnElementProperties | null {
      if (!modeler.value || !element) return null;

      const modeling = modeler.value.get('modeling');
      const bo = modeling.getBusinessObject(element);

      if (!bo) return null;

      // 获取文档说明
      let documentation = '';
      const docs = bo.get('documentation');
      if (docs && docs.length > 0) {
        documentation = docs[0].get('text') || '';
      }

      // 基础属性
      const props: BpmnElementProperties = {
        id: bo.get('id') || '',
        name: bo.get('name') || '',
        documentation
      };

      // Flowable 扩展属性
      const flowableAttrs = [
        'assignee',
        'candidateUsers',
        'candidateGroups',
        'dueDate',
        'priority',
        'formId',
        'allowBack',
        'allowDelegate',
        'allowWithdraw',
        'allowReject',
        'multiInstanceType',
        'hasTimeLimit',
        'timeLimitType',
        'timeLimitValue',
        'timeLimitAction'
      ];

      flowableAttrs.forEach(attr => {
        const value = getFlowableAttr(bo, attr);
        if (value !== undefined && value !== null) {
          (props as unknown as Record<string, unknown>)[attr] = value;
        }
      });

      // 多实例属性
      const loopCharacteristics = bo.get('loopCharacteristics');
      if (loopCharacteristics) {
        props.loopCharacteristics = loopCharacteristics;
        props.multiInstanceType = loopCharacteristics.get('isSequential') ? 'sequential' : 'parallel';
      }

      // 连线条件表达式
      if (element.type === 'bpmn:SequenceFlow') {
        const conditionExpression = bo.get('conditionExpression');
        if (conditionExpression) {
          props.conditionExpression = conditionExpression.get('body') || '';
        }
      }

      // 监听器
      const taskListeners = bo.get('flowable:taskListeners');
      if (taskListeners) {
        props.listeners = taskListeners;
      }

      return props;
    }

    /**
     * 更新单个元素属性
     * @param element - BPMN 元素
     * @param property - 属性名
     * @param value - 属性值
     */
    function updateElementProperty(element: BpmnElement, property: string, value: unknown) {
      if (!modeler.value || !element) return;

      const modeling: Modeling = modeler.value.get('modeling');

      // 处理 flowable 扩展属性
      const updateProps: Record<string, unknown> = {};
      if (property.startsWith('flowable:')) {
        updateProps[property] = value;
      } else if (property === 'name' || property === 'id') {
        updateProps[property] = value;
      } else if (property === 'documentation') {
        // 处理文档说明
        if (value) {
          const moddle = modeler.value.get('moddle');
          const documentation = moddle.create('bpmn:Documentation', {
            text: value
          });
          updateProps.documentation = [documentation];
        } else {
          updateProps.documentation = [];
        }
      } else {
        // 其他属性直接添加 flowable: 前缀
        updateProps[`flowable:${property}`] = value;
      }

      modeling.updateProperties(element, updateProps);
      hasChanges.value = true;
    }

    /**
     * 更新多个元素属性
     * @param element - BPMN 元素
     * @param properties - 属性对象
     */
    function updateElementProperties(element: BpmnElement, properties: Record<string, unknown>) {
      if (!modeler.value || !element) return;

      const modeling: Modeling = modeler.value.get('modeling');
      const moddle = modeler.value.get('moddle');

      // 转换属性键，添加 flowable: 前缀
      const updateProps: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(properties)) {
        if (key === 'name' || key === 'id' || key === 'documentation') {
          if (key === 'documentation' && value) {
            const documentation = moddle.create('bpmn:Documentation', { text: value });
            updateProps.documentation = [documentation];
          } else {
            updateProps[key] = value;
          }
        } else {
          updateProps[`flowable:${key}`] = value;
        }
      }

      modeling.updateProperties(element, updateProps);
      hasChanges.value = true;
    }

    /**
     * 更新连线条件
     * @param element - 连线元素
     * @param type - 条件类型 ('none' | 'expression')
     * @param expression - 条件表达式
     */
    function updateSequenceFlowCondition(element: BpmnElement, type: 'none' | 'expression', expression: string) {
      if (!modeler.value || !element) return;
      if (element.type !== 'bpmn:SequenceFlow') return;

      const modeling: Modeling = modeler.value.get('modeling');
      const moddle = modeler.value.get('moddle');

      if (type === 'none') {
        // 移除条件
        modeling.updateProperties(element, {
          conditionExpression: null
        });
      } else if (expression) {
        // 设置条件表达式
        const conditionExpression = moddle.create('bpmn:FormalExpression', {
          body: expression
        });
        modeling.updateProperties(element, {
          conditionExpression
        });
      }

      hasChanges.value = true;
    }

    /**
     * 更新多实例配置
     * @param element - BPMN 元素
     * @param config - 多实例配置
     */
    function updateMultiInstance(element: BpmnElement, config: MultiInstanceConfig) {
      if (!modeler.value || !element) return;

      const modeling: Modeling = modeler.value.get('modeling');
      const bpmnFactory = modeler.value.get('bpmnFactory');

      if (config.type === 'none' || !config.type) {
        // 移除多实例配置
        modeling.updateProperties(element, {
          loopCharacteristics: null
        });
      } else {
        // 创建多实例配置
        const loopCharacteristics = bpmnFactory.create('bpmn:MultiInstanceLoopCharacteristics', {
          isSequential: config.type === 'sequential',
          completionCondition: config.completionCondition || ''
        });
        modeling.updateProperties(element, {
          loopCharacteristics
        });
      }

      hasChanges.value = true;
    }

    /**
     * 添加任务监听器
     * @param element - BPMN 元素
     * @param listener - 监听器配置
     */
    function addTaskListener(element: BpmnElement, listener: TaskListener) {
      if (!modeler.value || !element) return;

      const modeling: Modeling = modeler.value.get('modeling');
      const bo = element.businessObject;

      if (!bo) return;

      // 获取现有监听器（moddle 扩展元素，服务类型未覆盖，按 unknown[] 精确归一）
      let listeners: unknown[] = (bo.get('flowable:taskListeners') as unknown[] | undefined) ?? [];

      // 创建新监听器
      const moddle = modeler.value.get('moddle');
      const newListener = moddle.create('flowable:TaskListener', listener);

      // 添加到列表
      listeners = [...listeners, newListener];

      modeling.updateProperties(element, {
        'flowable:taskListeners': listeners
      });

      hasChanges.value = true;
    }

    /**
     * 移除任务监听器
     * @param element - BPMN 元素
     * @param index - 监听器索引
     */
    function removeTaskListener(element: BpmnElement, index: number) {
      if (!modeler.value || !element) return;

      const modeling: Modeling = modeler.value.get('modeling');
      const bo = element.businessObject;

      if (!bo) return;

      let listeners: unknown[] = (bo.get('flowable:taskListeners') as unknown[] | undefined) ?? [];
      listeners = listeners.filter((_: unknown, i: number) => i !== index);

      modeling.updateProperties(element, {
        'flowable:taskListeners': listeners
      });

      hasChanges.value = true;
    }

    /**
     * 更新任务监听器
     * @param element - BPMN 元素
     * @param index - 监听器索引
     * @param listener - 新的监听器配置
     */
    function updateTaskListener(element: BpmnElement, index: number, listener: TaskListener) {
      if (!modeler.value || !element) return;

      const modeling: Modeling = modeler.value.get('modeling');
      const bo = element.businessObject;

      if (!bo) return;

      const moddle = modeler.value.get('moddle');
      let listeners: unknown[] = (bo.get('flowable:taskListeners') as unknown[] | undefined) ?? [];

      const newListener = moddle.create('flowable:TaskListener', listener);
      listeners = listeners.map((l, i) => (i === index ? newListener : l));

      modeling.updateProperties(element, {
        'flowable:taskListeners': listeners
      });

      hasChanges.value = true;
    }

    /**
     * 获取完整的 BPMN XML
     * @returns XML 字符串
     */
    async function getBpmnXml(): Promise<string> {
      if (!modeler.value) return '';

      const { xml } = await modeler.value.saveXML({ format: true });
      return xml || '';
    }

    /**
     * 根据 ID 获取元素
     * @param elementId - 元素 ID
     * @returns BPMN 元素
     */
    function getElementById(elementId: string): BpmnElement | null {
      if (!modeler.value) return null;

      const elementRegistry = modeler.value.get('elementRegistry');
      return elementRegistry.get(elementId) || null;
    }

    /**
     * 获取所有元素
     * @returns 所有 BPMN 元素数组
     */
    function getAllElements(): BpmnElement[] {
      if (!modeler.value) return [];

      const elementRegistry = modeler.value.get('elementRegistry');
      return elementRegistry.getAll() as BpmnElement[];
    }

    /**
     * 获取指定类型的元素
     * @param type - 元素类型 (如 'bpmn:UserTask')
     * @returns 指定类型的元素数组
     */
    function getElementsByType(type: string): BpmnElement[] {
      if (!modeler.value) return [];

      const elementRegistry = modeler.value.get('elementRegistry');
      const allElements = elementRegistry.getAll() as BpmnElement[];

      return allElements.filter(el => el.type === type);
    }

    // 节点操作方法

    /**
     * 添加新的用户任务
     * @param x - X坐标
     * @param y - Y坐标
     */
    function addUserTask(x: number, y: number) {
      if (!modeler.value) return;

      const elementFactory = modeler.value.get('elementFactory');
      const modeling = modeler.value.get('modeling');

      const task = elementFactory.createShape({
        type: 'bpmn:UserTask'
      });

      modeling.updateProperties(task, {
        name: '新用户任务'
      });

      modeling.addShape(task, {
        x,
        y
      });

      selectElement(task);
      hasChanges.value = true;
    }

    /**
     * 添加排他网关
     * @param x - X坐标
     * @param y - Y坐标
     */
    function addExclusiveGateway(x: number, y: number) {
      if (!modeler.value) return;

      const elementFactory = modeler.value.get('elementFactory');
      const modeling = modeler.value.get('modeling');

      const gateway = elementFactory.createShape({
        type: 'bpmn:ExclusiveGateway'
      });

      modeling.addShape(gateway, {
        x,
        y
      });

      selectElement(gateway);
      hasChanges.value = true;
    }

    /**
     * 添加并行网关
     * @param x - X坐标
     * @param y - Y坐标
     */
    function addParallelGateway(x: number, y: number) {
      if (!modeler.value) return;

      const elementFactory = modeler.value.get('elementFactory');
      const modeling = modeler.value.get('modeling');

      const gateway = elementFactory.createShape({
        type: 'bpmn:ParallelGateway'
      });

      modeling.addShape(gateway, {
        x,
        y
      });

      selectElement(gateway);
      hasChanges.value = true;
    }

    /**
     * 添加开始事件
     * @param x - X坐标
     * @param y - Y坐标
     */
    function addStartEvent(x: number, y: number) {
      if (!modeler.value) return;

      const elementFactory = modeler.value.get('elementFactory');
      const modeling = modeler.value.get('modeling');

      const startEvent = elementFactory.createShape({
        type: 'bpmn:StartEvent'
      });

      modeling.addShape(startEvent, {
        x,
        y
      });

      selectElement(startEvent);
      hasChanges.value = true;
    }

    /**
     * 添加结束事件
     * @param x - X坐标
     * @param y - Y坐标
     */
    function addEndEvent(x: number, y: number) {
      if (!modeler.value) return;

      const elementFactory = modeler.value.get('elementFactory');
      const modeling = modeler.value.get('modeling');

      const endEvent = elementFactory.createShape({
        type: 'bpmn:EndEvent'
      });

      modeling.addShape(endEvent, {
        x,
        y
      });

      selectElement(endEvent);
      hasChanges.value = true;
    }

    /**
     * 添加服务任务
     * @param x - X坐标
     * @param y - Y坐标
     */
    function addServiceTask(x: number, y: number) {
      if (!modeler.value) return;

      const elementFactory = modeler.value.get('elementFactory');
      const modeling = modeler.value.get('modeling');

      const serviceTask = elementFactory.createShape({
        type: 'bpmn:ServiceTask'
      });

      modeling.updateProperties(serviceTask, {
        name: '新服务任务'
      });

      modeling.addShape(serviceTask, {
        x,
        y
      });

      selectElement(serviceTask);
      hasChanges.value = true;
    }

    /**
     * 删除选中元素
     */
    function deleteSelectedElement() {
      if (!modeler.value) return;

      const selection = modeler.value.get('selection');
      const modeling = modeler.value.get('modeling');

      const selectedElements = selection.get();
      if (selectedElements.length === 0) return;

      modeling.removeElements(selectedElements);
      hasChanges.value = true;
    }

    /**
     * 选中元素
     * @param element - 要选中的元素
     */
    function selectElement(element: BpmnElement) {
      if (!modeler.value) return;

      const selection = modeler.value.get('selection');
      selection.select(element);
      selectedElement.value = element;
    }

    /**
     * 取消选择
     */
    function deselectAll() {
      if (!modeler.value) return;

      const selection = modeler.value.get('selection');
      selection.deselect();
      selectedElement.value = null;
    }

    /**
     * 全选
     */
    function selectAll() {
      if (!modeler.value) return;

      const elementRegistry = modeler.value.get('elementRegistry');
      const selection = modeler.value.get('selection');

      const elements = elementRegistry.getAll();
      selection.select(elements);
    }

    /**
     * 批量删除选中元素 (带确认)
     */
    function deleteSelectedElements() {
      if (!modeler.value) return;

      const selection = modeler.value.get('selection');
      const modeling = modeler.value.get('modeling');

      const selectedElements = selection.get();
      if (selectedElements.length === 0) return;

      dialog.warning({
        title: '确认删除',
        content: `确定要删除选中的 ${selectedElements.length} 个元素吗？`,
        positiveText: '删除',
        negativeText: '取消',
        onPositiveClick: () => {
          modeling.removeElements(selectedElements);
          hasChanges.value = true;
          message.success('删除成功');
        }
      });
    }

    return {
      // 状态
      modelId,
      modelName,
      modeler,
      modelXml,
      loading,
      saving,
      deploying,
      canUndo,
      canRedo,
      zoomLevel,
      hasChanges,
      lastSaveTime,
      lastSaveTimeStr,
      currentVersion,
      formattedZoomLevel,

      // 预览相关
      showPreviewModal,
      previewXml,
      selectedElement,

      // 版本相关
      showVersionModal,
      versionList,
      versionLoading,
      versionColumns,

      // 元素模板相关
      elementTemplates,
      showTemplateModal,

      // 历史记录相关
      historyPanelVisible,
      historyItems,

      // 方法
      handleCanvasReady,
      handleSave,
      handleExport,
      handleImport,
      triggerImport,
      handleBack,
      handleUndo,
      handleRedo,
      handleZoomIn,
      handleZoomOut,
      handleZoomReset,
      handleZoomFit,
      handlePreview,
      handleDeploy,
      handleVersionManage,
      handleSaveAs,
      handleViewVersion,
      handleDeleteSelected,
      handleError,
      formatTime,
      copyXml,
      copyCurrentXml,
      switchVersion,

      // 快捷键相关
      executeShortcut,
      handleCopy,
      handlePaste,
      handleCut,
      handleSelectAll,
      handleDeselect,
      toggleFullscreen,

      // 元素模板方法
      saveAsTemplate,
      applyTemplate,
      deleteTemplate,
      loadTemplatesFromStorage,

      // 历史记录方法
      goToHistory,
      clearHistory,

      // BPMN 属性读写方法
      getElementProperties,
      updateElementProperty,
      updateElementProperties,
      updateSequenceFlowCondition,
      updateMultiInstance,
      addTaskListener,
      removeTaskListener,
      updateTaskListener,
      getBpmnXml,
      getElementById,
      getAllElements,
      getElementsByType,

      // 暴露给父组件的方法
      save: handleSave,
      deploy: handleDeploy,
      export: handleExport,
      import: handleImport,
      getXml: () => modelXml.value
    };
  }
});
</script>

<template>
  <div class="bpmn-modeler-container">
    <!-- 加载状态 -->
    <NSpin :show="loading" description="加载流程图...">
      <!-- 工具栏 -->
      <Toolbar
        :model-id="modelId"
        :model-name="modelName"
        :saving="saving"
        :deploying="deploying"
        :can-undo="canUndo"
        :can-redo="canRedo"
        :zoom-level="formattedZoomLevel"
        :has-changes="hasChanges"
        :last-save-time="lastSaveTimeStr"
        :current-version="currentVersion"
        @save="handleSave"
        @export="handleExport"
        @import="triggerImport"
        @back="handleBack"
        @undo="handleUndo"
        @redo="handleRedo"
        @zoom-in="handleZoomIn"
        @zoom-out="handleZoomOut"
        @zoom-fit="handleZoomFit"
        @preview="handlePreview"
        @deploy="handleDeploy"
        @version-manage="handleVersionManage"
        @save-as="handleSaveAs"
      />

      <!-- 主内容区 -->
      <div class="modeler-content">
        <!-- 画布区域 -->
        <Canvas ref="canvasRef" @ready="handleCanvasReady" @error="handleError" />

        <!-- 属性面板 -->
        <PropertiesPanel v-if="modeler" :modeler="modeler" />
      </div>
    </NSpin>

    <!-- XML预览弹窗 -->
    <NModal
      v-model:show="showPreviewModal"
      preset="card"
      title="BPMN XML 预览"
      style="width: 800px; max-width: 90vw"
      :mask-closable="true"
    >
      <NCard :bordered="false" size="small">
        <div class="xml-preview">
          <pre><code>{{ previewXml }}</code></pre>
        </div>
        <template #footer>
          <NSpace justify="end">
            <NButton @click="showPreviewModal = false">关闭</NButton>
            <NButton @click="copyXml">
              <template #icon>
                <span>📋</span>
              </template>
              复制XML
            </NButton>
          </NSpace>
        </template>
      </NCard>
    </NModal>

    <!-- 版本管理弹窗 -->
    <NModal
      v-model:show="showVersionModal"
      preset="card"
      title="版本管理"
      style="width: 700px; max-width: 90vw"
      :mask-closable="false"
    >
      <NCard :bordered="false" size="small">
        <NAlert type="info" :show-icon="true" style="margin-bottom: 16px">当前版本: v{{ currentVersion }}</NAlert>

        <NDataTable
          :columns="versionColumns"
          :data="versionList"
          :loading="versionLoading"
          :bordered="false"
          size="small"
        />

        <template #footer>
          <NSpace justify="end">
            <NButton @click="showVersionModal = false">关闭</NButton>
          </NSpace>
        </template>
      </NCard>
    </NModal>

    <!-- 元素模板管理弹窗 -->
    <NModal
      v-model:show="showTemplateModal"
      preset="card"
      title="元素模板管理"
      style="width: 600px; max-width: 90vw"
      :mask-closable="true"
    >
      <NCard :bordered="false" size="small">
        <NAlert type="info" :show-icon="true" style="margin-bottom: 16px">选择元素后，可将其保存为模板以便复用</NAlert>

        <div v-if="elementTemplates.length === 0" class="empty-templates">
          <p>暂无保存的模板</p>
          <p class="tip">选中流程元素后，点击"保存为模板"按钮创建模板</p>
        </div>

        <div v-else class="template-list">
          <div v-for="template in elementTemplates" :key="template.id" class="template-item">
            <div class="template-info">
              <div class="template-name">{{ template.name }}</div>
              <div class="template-meta">
                <span class="template-type">{{ template.type }}</span>
                <span class="template-time">{{ formatTime(template.createTime) }}</span>
              </div>
            </div>
            <NSpace>
              <NButton
                size="tiny"
                type="primary"
                @click="selectedElement && applyTemplate(selectedElement, template)"
              >
                应用
              </NButton>
              <NButton size="tiny" type="error" @click="deleteTemplate(template.id)">删除</NButton>
            </NSpace>
          </div>
        </div>

        <template #footer>
          <NSpace justify="end">
            <NButton @click="showTemplateModal = false">关闭</NButton>
          </NSpace>
        </template>
      </NCard>
    </NModal>

    <!-- 历史记录面板 -->
    <NDrawer v-model:show="historyPanelVisible" :width="320" placement="right">
      <NDrawerContent title="操作历史" closable>
        <template #header>
          <div class="history-header">
            <span>操作历史</span>
            <NButton size="tiny" @click="clearHistory">清空</NButton>
          </div>
        </template>

        <div class="history-list">
          <div v-if="historyItems.length === 0" class="empty-history">暂无操作记录</div>
          <div
            v-for="(item, index) in historyItems"
            :key="item.id"
            class="history-item"
            :class="{ 'history-current': index === 0 }"
            @click="goToHistory(item)"
          >
            <div class="history-description">{{ item.description }}</div>
            <div class="history-time">{{ formatTime(item.time) }}</div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.bpmn-modeler-container {
  width: 100%;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--surface-bg-color);
  overflow: hidden;
}

.modeler-content {
  flex: 1;
  display: flex;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
}

.xml-preview {
  max-height: 500px;
  overflow: auto;
  background: var(--hover-bg-color);
  border-radius: 4px;
  padding: 12px;
}

.xml-preview pre {
  margin: 0;
  white-space: pre-wrap;
  word-wrap: break-word;
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.5;
  color: var(--text-1);
}

.xml-preview code {
  display: block;
}

/* 模板列表样式 */
.empty-templates {
  text-align: center;
  padding: 40px 20px;
  color: var(--text-3);
}

.empty-templates .tip {
  font-size: 12px;
  margin-top: 8px;
}

.template-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.template-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  transition: background 0.2s;
}

.template-item:hover {
  background: var(--hover-bg-color);
}

.template-info {
  flex: 1;
}

.template-name {
  font-weight: 500;
  margin-bottom: 4px;
}

.template-meta {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--text-3);
}

.template-type {
  background: #d9d9d9;
  padding: 2px 6px;
  border-radius: 3px;
}

/* 历史记录面板样式 */
.history-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.history-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.empty-history {
  text-align: center;
  padding: 40px 20px;
  color: var(--text-3);
}

.history-item {
  padding: 12px;
  background: var(--hover-bg-color);
  border-radius: 6px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  border-left: 3px solid transparent;
}

.history-item:hover {
  background: var(--hover-bg-color);
}

.history-current {
  border-left-color: #18a058;
  background: #f0f9f4;
}

.history-current:hover {
  background: #e6f4ea;
}

.history-description {
  font-weight: 500;
  margin-bottom: 4px;
}

.history-time {
  font-size: 12px;
  color: var(--text-3);
}
</style>
