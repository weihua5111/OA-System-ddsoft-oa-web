import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import type { Textbox } from 'fabric';
import { loadSVGFromString } from 'fabric';
import { useFabricStore, useKeyboardStore, useMainStore, useTemplatesStore } from '@/views/design/store';
import { KEYS } from '@/views/design/configs/hotkey';
import useHandleCreate from '@/views/design/hooks/useHandleCreate';
import useCanvasScale from '@/views/design/hooks/useCanvasScale';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import { getImageText } from '@/views/design/utils/image';
import { uploadDesignAsset, uploadFile } from '@/views/design/api/file';
import {
  POSTER_ASSETS_DISABLED_TIP,
  getDesignFileImportAccept,
  isPosterImportSuffix
} from '@/views/design/configs/designFeatureFlags';
import type { CanvasElement, GroupElement } from '@/views/design/types/canvas';
import { ElementNames } from '@/views/design/types/elements';
import useHandleTemplate from './useHandleTemplate';
import useHandleElement from './useHandleElement';
import useHistorySnapshot from './useHistorySnapshot';

export default () => {
  const mainStore = useMainStore();
  const keyboardStore = useKeyboardStore();
  const templatesStore = useTemplatesStore();
  const fabricStore = useFabricStore();
  const { disableHotkeys, handleElement, canvasObject, handleElementId, thumbnailsFocus, drawAreaFocus } =
    storeToRefs(mainStore);
  const { gridEnabled, gridSize } = storeToRefs(fabricStore);
  const { currentTemplate, templateIndex } = storeToRefs(templatesStore);
  const { ctrlKeyState, shiftKeyState, spaceKeyState } = storeToRefs(keyboardStore);

  const { copyTemplate, cutTemplate, deleteTemplate, updateTemplateIndex } = useHandleTemplate();

  const {
    copyElement,
    cutElement,
    pasteElement,
    deleteElement,
    moveElement,
    lockElement,
    combineElements,
    uncombineElements
  } = useHandleElement();
  const { createImageElement, createTextElement } = useHandleCreate();

  const { redo, undo } = useHistorySnapshot();

  const copy = () => {
    if (canvasObject.value) copyElement();
    else if (thumbnailsFocus.value) copyTemplate();
  };

  const cut = () => {
    if (canvasObject.value) cutElement();
    else if (thumbnailsFocus.value) cutTemplate();
  };

  const patse = () => {
    if (canvasObject.value) pasteElement();
    else if (thumbnailsFocus.value) copyTemplate();
  };

  const lock = () => {
    if (!canvasObject.value) return;
    lockElement((canvasObject.value as CanvasElement).id, true);
  };
  const combine = () => {
    if (!canvasObject.value) return;
    combineElements();
  };

  const uncombine = () => {
    if (!canvasObject.value) return;
    uncombineElements();
  };

  const remove = () => {
    if (canvasObject.value) {
      if (canvasObject.value.id === 'WorkSpaceDrawType') {
        ElMessage.warning('工作区不能删除');
        return;
      }

      if (canvasObject.value.type === ElementNames.ACTIVE) {
        const activeElement = canvasObject.value as GroupElement;
        activeElement.forEachObject(item => {
          if ((item as CanvasElement).id === 'WorkSpaceDrawType') return;
          deleteElement((item as CanvasElement).id);
        });
      } else {
        deleteElement(canvasObject.value.id);
      }
    } else if (thumbnailsFocus.value) deleteTemplate();
  };

  const move = (key: string) => {
    if (canvasObject.value) {
      // 2026-09-14 chenweihua：开网格时步进=当前格子大小（改格子即时生效）；关网格仍 1px
      const step = gridEnabled.value ? Math.max(gridSize.value || 10, 1) : 1;
      moveElement(key, step);
    } else if (key === KEYS.UP || key === KEYS.DOWN) updateTemplateIndex(key);
  };

  const golbelPreventDefault = (e: KeyboardEvent) => {
    if (document.activeElement === document.body) {
      e.preventDefault();
    }
  };

  const keydownListener = (e: KeyboardEvent) => {
    const [canvas] = useCanvas();
    const { ctrlKey, shiftKey, altKey, metaKey } = e;
    const ctrlOrMetaKeyActive = ctrlKey || metaKey;

    const key = e.key.toUpperCase();

    if (ctrlOrMetaKeyActive && !ctrlKeyState.value) keyboardStore.setCtrlKeyState(true);
    if (shiftKey && !shiftKeyState.value) keyboardStore.setShiftKeyState(true);
    if (!disableHotkeys.value && key === KEYS.SPACE) keyboardStore.setSpaceKeyState(true);

    if (shiftKey && key === KEYS.F5) {
      golbelPreventDefault(e);
      keyboardStore.setShiftKeyState(false);
      return;
    }

    if (ctrlOrMetaKeyActive && key === KEYS.C) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      copy();
    }
    if (ctrlOrMetaKeyActive && key === KEYS.X) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      cut();
    }
    if (ctrlOrMetaKeyActive && key === KEYS.D) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (ctrlOrMetaKeyActive && key === KEYS.Z) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      undo();
    }
    if (ctrlOrMetaKeyActive && key === KEYS.Y) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      redo();
    }
    if (ctrlOrMetaKeyActive && key === KEYS.A) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (ctrlOrMetaKeyActive && key === KEYS.L) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      lock();
    }
    if (!shiftKey && ctrlOrMetaKeyActive && key === KEYS.G) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      combine();
    }
    if (shiftKey && ctrlOrMetaKeyActive && key === KEYS.G) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      uncombine();
    }
    if (altKey && key === KEYS.F) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (altKey && key === KEYS.B) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (key === KEYS.DELETE || key === KEYS.BACKSPACE) {
      if (disableHotkeys.value) return;
      // 如果点击在输入框、文本域或可编辑元素中，不触发删除
      const activeEl = document.activeElement;
      const tagName = activeEl?.tagName?.toLowerCase();
      if (tagName === 'input' || tagName === 'textarea' || (activeEl as HTMLElement)?.isContentEditable) {
        return;
      }
      golbelPreventDefault(e);
      remove();
    }
    if (key === KEYS.UP) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      move(KEYS.UP);
    }
    if (key === KEYS.DOWN) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      move(KEYS.DOWN);
    }
    if (key === KEYS.LEFT) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      move(KEYS.LEFT);
    }
    if (key === KEYS.RIGHT) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      move(KEYS.RIGHT);
    }
    if (key === KEYS.PAGEUP) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (key === KEYS.PAGEDOWN) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (key === KEYS.MINUS) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (key === KEYS.EQUAL) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (key === KEYS.TAB) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
    }
    if (shiftKey && key === KEYS.R) {
      if (disableHotkeys.value) return;
      golbelPreventDefault(e);
      if (canvas.ruler) {
        canvas.ruler.enabled = !canvas.ruler.enabled;
      }
    }
  };

  const keyupListener = () => {
    if (ctrlKeyState.value) keyboardStore.setCtrlKeyState(false);
    if (shiftKeyState.value) keyboardStore.setShiftKeyState(false);
    if (spaceKeyState.value) keyboardStore.setSpaceKeyState(false);
  };

  const pasteListener = async (event: {
    preventDefault: () => void;
    clipboardData: any;
    originalEvent: { clipboardData: any };
  }) => {
    const { pasteElement } = useHandleElement();
    const [canvas] = useCanvas();
    if (document.activeElement === document.body) {
      event.preventDefault();
    } else {
      return;
    }

    const items = (event.clipboardData || event.originalEvent.clipboardData).items;
    const fileAccept = getDesignFileImportAccept();
    const { addTemplate } = useHandleTemplate();
    const { setCanvasTransform } = useCanvasScale();
    for (const item of items) {
      if (item.kind === 'file') {
        const file = item.getAsFile();
        const curFileSuffix: string | undefined = file.name.split('.').pop();
        if (!fileAccept.split(',').includes(`.${curFileSuffix}`)) {
          if (isPosterImportSuffix(curFileSuffix || '') || item.type.indexOf('image/') === 0) {
            ElMessage.warning(POSTER_ASSETS_DISABLED_TIP);
          }
          return;
        }
        if (curFileSuffix === 'svg') {
          const dataText = await getImageText(file);
          const content = await loadSVGFromString(dataText);
          canvas.add(...content.objects);
          canvas.renderAll();
        }
        if (curFileSuffix === 'json') {
          const dataText = await getImageText(file);
          const template = JSON.parse(dataText);
          addTemplate(template);
        }
        if (item.type.indexOf('image/') === 0) {
          try {
            const url = await uploadDesignAsset(file);
            createImageElement(url);
          } catch (e: any) {
            ElMessage.error(e?.message || '图片上传失败');
          }
          continue;
        }
        const res1 = await uploadFile(file, curFileSuffix as string);
        if (res1 && res1.data.code === 200) {
          const template = res1.data.data;
          if (!template) return;
          await templatesStore.addTemplate(template);
          setCanvasTransform();
        }
      } else if (item.kind === 'string' && item.type.indexOf('text/plain') === 0) {
        item.getAsString((text: any) => {
          const activeObject = canvas.getActiveObject() as Textbox;
          if (activeObject && (activeObject.type === 'textbox' || activeObject.type === 'i-text')) {
            const cursorPosition = activeObject.selectionStart;
            const textBeforeCursorPosition = activeObject.text.substring(0, cursorPosition);
            const textAfterCursorPosition = activeObject.text.substring(cursorPosition);

            activeObject.set('text', textBeforeCursorPosition + text + textAfterCursorPosition);

            activeObject.selectionStart = cursorPosition + text.length;
            activeObject.selectionEnd = cursorPosition + text.length;

            activeObject.dirty = true;
            canvas.renderAll();
          } else {
            createTextElement(50, undefined, false, text);
          }
        });
      }
    }
    if (!items.length) {
      pasteElement();
    }
  };

  return {
    keydownListener,
    keyupListener,
    pasteListener
  };
};
