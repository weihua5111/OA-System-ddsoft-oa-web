import { useActiveElement } from '@vueuse/core';
import { storeToRefs } from 'pinia';
import { ElMessage, ElMessageBox } from 'element-plus';
import type { FabricObject } from 'fabric';
import { Group, Path } from 'fabric';
import { nanoid } from 'nanoid';
import { WorkSpaceCommonType, WorkSpaceDrawType, propertiesToInclude } from '@/views/design/configs/canvas';
import { KEYS } from '@/views/design/configs/hotkey';
import { useFabricStore, useMainStore, useTemplatesStore } from '@/views/design/store';
import type { CanvasElement, GroupElement, TextboxElement } from '@/views/design/types/canvas';
import { ElementNames } from '@/views/design/types/elements';
import { clipperPath } from '@/views/design/utils/clipper';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import type { FabricCanvas } from '@/views/design/app/fabricCanvas';
import useCanvasZindex from './useCanvasZindex';
import { cloneWithTrueFill } from './useSelectionFillHighlight';

export default () => {
  const templatesStore = useTemplatesStore();
  const mainStore = useMainStore();
  const { currentTemplate } = storeToRefs(templatesStore);
  const { isChecked } = storeToRefs(useFabricStore());
  const { canvasObject, clonedObject, currentPoint } = storeToRefs(mainStore);
  const { setZindex } = useCanvasZindex();

  const sortElement = async (eventData: { moved: { newIndex: number; oldIndex: number; element: FabricObject } }) => {
    if (WorkSpaceCommonType.includes(eventData.moved.element.id)) return;
    const newIndex = eventData.moved.newIndex;
    const oldIndex = eventData.moved.oldIndex;
    const option = eventData.moved.element;
    if (oldIndex === newIndex) return;
    const element = queryElement(option.id);
    if (!element) return;
    if (element.group) {
      const elementGroup = queryOption((element.group as GroupElement).id) as GroupElement | undefined;
      if (!elementGroup) return;
      const _element = elementGroup.objects[oldIndex];
      elementGroup.objects.splice(oldIndex, 1);
      elementGroup.objects.splice(newIndex, 0, _element);
    } else {
      // 20260321-chenweihua：性能优化：使用 structuredClone 替代 JSON.parse(JSON.stringify())，减少深拷贝开销
      const _elements = structuredClone(currentTemplate.value.objects.reverse());
      const _element = _elements[oldIndex];
      _elements.splice(oldIndex, 1);
      _elements.splice(newIndex, 0, _element);
      currentTemplate.value.objects = _elements.reverse();
    }
    await templatesStore.renderElement();
    // templatesStore.modifedElement()
  };

  const layerElement = (e: any, originalEvent: any) => {
    // console.log('e:', e)
    // console.log('originalEvent:', originalEvent)
    if (WorkSpaceCommonType.includes(e.draggedContext.element.id)) return false;
  };

  const lockElement = (eid: string, status: boolean) => {
    // 20260327-chenweihua：工作区（WorkSpaceDrawType）仅允许锁定：防止通过图层/右键/快捷键改变锁定状态（解锁则无操作，锁定时无必改状态）
    if (eid === WorkSpaceDrawType) return;
    const [canvas] = useCanvas();
    // 直接从画布获取元素（工作区已在上方return）
    const element = canvas.getObjects().find((obj: any) => obj.id === eid) as FabricObject;
    if (!element) return;
    const options: any = {
      lockMovementX: status,
      lockMovementY: status,
      selectable: !status,
      hasControls: !status,
      evented: !status ? true : element.evented
    };
    if (status) {
      // 锁定
      options.hoverCursor = 'not-allowed';
      if (canvasObject.value && canvasObject.value.id == element.id) {
        canvas.discardActiveObject();
      }
    } else {
      // 解锁
      options.hoverCursor = 'move';
    }
    element.set(options);
    canvas.requestRenderAll();
    templatesStore.modifedElement(element, options);
  };

  const copyElement = async () => {
    if (!canvasObject.value) return;
    // 2026-09-17 chenweihua：选中临时 fill 不进剪贴板，粘贴后取消选中才能恢复原色
    clonedObject.value = (await cloneWithTrueFill(canvasObject.value, propertiesToInclude)) as any;
    if (navigator.clipboard) {
      navigator.clipboard.writeText('');
    }
  };

  const pasteElement = async () => {
    const [canvas] = useCanvas();
    if (!clonedObject.value) return;
    const clonedObj = (await cloneWithTrueFill(clonedObject.value, propertiesToInclude)) as FabricObject;
    let left = clonedObject.value.left + 10;
    let top = clonedObject.value.top + 10;
    if (currentPoint.value) {
      ((left = currentPoint.value.x), (top = currentPoint.value.y));
    }
    canvas.discardActiveObject();
    mainStore.setCanvasObject(undefined);
    clonedObj.set({ left, top, evented: true, id: nanoid(10) });
    if (clonedObj.type === ElementNames.ACTIVE) {
      clonedObj.canvas = canvas;
      const groupObject = clonedObj as GroupElement;
      groupObject.forEachObject(item => {
        item.set({ id: nanoid(10) });
        canvas.add(item as FabricObject);
        setZindex(canvas);
        templatesStore.addElement(item);
      });
      clonedObj.setCoords();
    } else {
      canvas.add(clonedObj as FabricObject);
      setZindex(canvas);
      templatesStore.addElement(clonedObj);
    }
    clonedObject.value.top = top;
    clonedObject.value.left = left;
    canvas.setActiveObject(clonedObj as FabricObject);
    canvas.renderAll();
  };

  const deleteTextbox = (element: TextboxElement): boolean => {
    const [canvas] = useCanvas();
    if (element.isEditing) {
      const textboxElement = element as TextboxElement;
      const selectedText = textboxElement.getSelectedText();
      if (selectedText) {
        textboxElement.removeChars(textboxElement.selectionStart, textboxElement.selectionEnd);
      } else {
        textboxElement.removeChars(textboxElement.selectionStart, textboxElement.selectionStart + 1);
      }
      canvas.renderAll();
      return true;
    }
    return false;
  };

  const deleteElement = (eid: string) => {
    const [canvas] = useCanvas();
    const element = queryElement(eid);
    if (!element) return;
    // 防止删除工作区
    if (element.id === 'WorkSpaceDrawType') {
      ElMessage.warning('工作区不能删除');
      return;
    }
    if (element.group) {
      if ((element.group as GroupElement)._objects.length === 1) {
        const groupElement = element.group as GroupElement;
        deleteElement(groupElement.id);
      } else {
        if (element.type === ElementNames.TEXTBOX && deleteTextbox(element as TextboxElement)) return;
        element.group.remove(element as FabricObject);
      }
    }
    if (element.type === ElementNames.TEXTBOX && deleteTextbox(element as TextboxElement)) return;
    canvas.discardActiveObject();
    mainStore.setCanvasObject(undefined);
    // 20260428-修复：只在一个地方移除元素，避免重复移除导致样式混乱
    // templatesStore.deleteElement 会处理移除和渲染
    templatesStore.deleteElement(element);
  };

  // 2026-09-14 chenweihua：开网格时步进由热键传入（=gridSize）；移动后左/上量化贴格，禁止落格中
  const moveElement = (command: string, step = 1) => {
    const [canvas] = useCanvas() as [FabricCanvas];
    const activeObject = canvas.getActiveObject() as FabricObject;
    if (!activeObject || activeObject.left == null || activeObject.top == null) return;
    const activeElement = useActiveElement();
    if (activeElement.value) {
      const tagName = activeElement.value.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTARE') return;
    }
    const moveStep = step;
    const left = activeObject.left;
    const top = activeObject.top;
    switch (command) {
      case KEYS.LEFT:
        activeObject.set('left', left - moveStep);
        activeObject.setCoords();
        canvas.requestRenderAll();
        break;
      case KEYS.RIGHT:
        activeObject.set('left', left + moveStep);
        activeObject.setCoords();
        canvas.requestRenderAll();
        break;
      case KEYS.UP:
        activeObject.set('top', top - moveStep);
        activeObject.setCoords();
        canvas.requestRenderAll();
        break;
      case KEYS.DOWN:
        activeObject.set('top', top + moveStep);
        activeObject.setCoords();
        canvas.requestRenderAll();
        break;
      default:
        break;
    }
    // 开网格：再钉左/上到格线（步进已是一格，量化兜底防漂移）
    if (canvas.gridEnabled) {
      canvas.snapActiveObjectToGrid();
    }
    templatesStore.updateElement({ id: activeObject.id, props: activeObject.toObject(propertiesToInclude as any[]) });
  };

  const cutElement = () => {
    if (!canvasObject.value) return;
    copyElement();
    deleteElement(canvasObject.value.id);
  };

  const combineElements = async () => {
    const [canvas] = useCanvas();
    // 20260327-chenweihua：组合不得包含工作区，否则 canvas.remove 会把 WorkSpaceDrawType 从画布移除导致白屏后消失
    const activeObjects = canvas.getActiveObjects().filter((o: any) => o.id !== 'WorkSpaceDrawType');
    if (!activeObjects || activeObjects.length < 2) {
      ElMessage.warning('请至少选择两个非工作区的对象再组合');
      return;
    }
    canvas.discardActiveObject();
    const group = new Group(activeObjects, {
      id: nanoid(10),
      name: ElementNames.GROUP,
      interactive: false,
      subTargetCheck: true
    });
    canvas.remove(...activeObjects);
    canvas.add(group);
    // 2026-09-15 chenweihua：同步模板，勿 renderElement 从旧 JSON 回灌（会冲掉刚成组的对象）
    templatesStore.groupElement(group, activeObjects);
    templatesStore.syncTemplateFromCanvas();
    canvas.setActiveObject(group);
    canvas.requestRenderAll();
    // 2026-09-15 chenweihua：纯形状组已可全程 DOM；组内含业务容器等仍可能混合，仅提示不拦截
    const { canUseFullDomPreview } = await import('@/views/design/preview-runtime/buildPrimitivesFromData');
    const serialized = group.toObject(propertiesToInclude as any[]);
    if (!canUseFullDomPreview([serialized])) {
      ElMessage.info({
        message: '提示：组内含未适配类型时，预览可能走混合 Fabric；纯形状组合可全程 DOM。',
        duration: 3000
      });
    }
  };

  const intersectElements = (val: number) => {
    const [canvas] = useCanvas();
    let activeObjects = canvas.getActiveObjects();
    if (!activeObjects) return;
    if (activeObjects.length === 1 && activeObjects[0].type === ElementNames.GROUP) {
      activeObjects = (activeObjects[0] as Group)._objects;
    }
    const res = clipperPath(activeObjects, val);
    const path = new Path(res);
    canvas.add(path);
    canvas.renderAll();
  };

  const uncombineElements = () => {
    const [canvas] = useCanvas();
    const activeObject = canvas.getActiveObject() as GroupElement;
    if (!activeObject) return;
    const objects = activeObject.removeAll() as FabricObject[];
    canvas.discardActiveObject();
    mainStore.setCanvasObject(undefined);
    if (activeObject.group) {
      activeObject.group.add(...objects);
      activeObject.group.remove(activeObject as FabricObject);
    } else {
      canvas.add(...objects);
      canvas.remove(activeObject as FabricObject);
    }
    // templatesStore.modifedElement()
    setZindex(canvas);
    canvas.renderAll();
  };

  const findElement = (eid: string, elements: FabricObject[] | undefined): FabricObject | undefined => {
    if (!elements) return;
    for (let i = 0; i < elements.length; i++) {
      const item = elements[i] as FabricObject;
      if (item.id === eid) {
        return item;
      }
      if (item.type === ElementNames.GROUP) {
        const element = findElement(eid, (item as GroupElement)._objects);
        if (element) return element;
      }
    }
  };

  const queryElement = (eid: string): FabricObject | undefined => {
    const [canvas] = useCanvas();
    const elements = canvas.getObjects().filter(item => !WorkSpaceCommonType.includes((item as FabricObject).id));
    const element = elements.filter(obj => (obj as FabricObject).id === eid)[0] as FabricObject;
    if (!element) {
      return findElement(eid, elements as FabricObject[]);
    }
    return element;
  };

  const findOption = (eid: string, options: FabricObject[]): FabricObject | undefined => {
    for (let i = 0; i < options.length; i++) {
      const item = options[i] as FabricObject | Group;
      if (item.id === eid) return item;
      if (item.isType('Group')) {
        const option = findOption(eid, (item as Group)._objects);
        if (option) return option;
      }
    }
  };

  const queryOption = (eid: string): FabricObject | undefined => {
    const options = currentTemplate.value.objects as FabricObject[];
    const option = options.filter(obj => obj.id === eid)[0] as FabricObject;
    if (option) return option;
    return findOption(eid, options);
  };

  const selectElement = (eid: string) => {
    const [canvas] = useCanvas();
    const element = queryElement(eid);
    if (!element) return;
    canvas.setActiveObject(element as FabricObject);
    canvas.renderAll();
  };

  const visibleElement = (eid: string) => {
    const [canvas] = useCanvas();
    const element = queryElement(eid);
    if (!element) return;
    canvas.discardActiveObject();
    canvas.requestRenderAll();
    templatesStore.modifedElement(element, { visible: !element.visible });
  };

  const showElement = (eid: string) => {
    const element = queryElement(eid) as GroupElement;
    if (!element) return;
    templatesStore.modifedElement(element, { isShow: !element.isShow });
  };

  const mouseoverElement = (eid: string) => {
    const activeObject = canvasObject.value as CanvasElement;
    if (activeObject && activeObject.id === eid) return;
    const element = queryElement(eid);
    if (!element) return;
    mainStore.setHoveredObject(element as FabricObject);
  };

  const mouseleaveElement = (eid: string) => {
    mainStore.setHoveredObject(undefined);
    const activeObject = canvasObject.value as CanvasElement;
    if (activeObject && activeObject.id === eid) return;
    const element = queryElement(eid);
    if (!element) return;
    mainStore.setLeaveddObject(element as FabricObject);
  };

  const cancelElement = () => {
    const [canvas] = useCanvas();
    mainStore.setCanvasObject(undefined);
    canvas.discardActiveObject();
    canvas.renderAll();
  };

  const forwardElement = () => {
    const [canvas] = useCanvas();
    if (!canvasObject.value) return;
    setZindex(canvas);
    canvas.renderAll();
    // templatesStore.modifedElement()
  };

  const backwardElement = () => {
    const [canvas] = useCanvas();
    if (!canvasObject.value) return;
    setZindex(canvas);
    canvas.renderAll();
    // templatesStore.modifedElement()
  };

  const queryTextboxChecked = (elements: FabricObject[]): boolean => {
    for (let i = 0; i < elements.length; i++) {
      const element = elements[i];
      if (element.type === ElementNames.TEXTBOX && (element as TextboxElement).editable) {
        return true;
      }
      if (element.type === ElementNames.GROUP) {
        const group = element as GroupElement;
        const isChecked = queryTextboxChecked(group.objects);
        if (isChecked) return true;
      }
    }
    return false;
  };

  const checkElement = (eid: string) => {
    const [canvas] = useCanvas();
    const element = queryElement(eid) as FabricObject;
    // element.isSelected = true
    canvas.renderAll();
    // templatesStore.modifedElement()
    // const elements = canvas.getObjects().filter(item => !WorkSpaceCommonType.includes((item as CanvasElement).id)) as FabricObject[]
    // isChecked.value = queryTextboxChecked(elements)
  };

  const maskElement = (eid: string) => {};

  const resetElements = () => {
    const [canvas] = useCanvas();
    ElMessageBox.confirm('确认是否清空画布？', 'Warning', {
      confirmButtonText: 'OK',
      type: 'warning'
    }).then(() => {
      templatesStore.clearTemplate();
    });
  };

  return {
    // createElement,
    layerElement,
    sortElement,
    lockElement,
    copyElement,
    cutElement,
    pasteElement,
    deleteElement,
    moveElement,
    combineElements,
    uncombineElements,
    queryElement,
    selectElement,
    visibleElement,
    showElement,
    mouseoverElement,
    mouseleaveElement,
    cancelElement,
    forwardElement,
    backwardElement,
    checkElement,
    intersectElements,
    maskElement,
    resetElements
  };
};
