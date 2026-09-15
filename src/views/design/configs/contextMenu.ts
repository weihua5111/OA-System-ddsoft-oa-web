import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import type { ContextMenu } from '@/views/design/components/Contextmenu/types';
import { AlignCommand, ElementNames, LayerCommand } from '@/views/design/types/elements';
import { WorkSpaceDrawType } from '@/views/design/configs/canvas';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import useHandleElement from '@/views/design/hooks/useHandleElement';
import useHandleTool from '@/views/design/hooks/useHandleTool';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import { buildDesignPreviewHref } from '@/views/design/utils/designPreviewUrl';

export const contextMenuThumbnails = (): ContextMenu[] => {
  const { pasteElement } = useHandleElement();
  return [
    {
      text: '粘贴',
      subText: 'Ctrl + V',
      handler: pasteElement
    },
    {
      text: '全选',
      subText: 'Ctrl + A'
      // handler: selectAllSlide,
    },
    {
      text: '创建页面',
      subText: 'Enter'
      // handler: createSlide,
    },
    {
      text: '页面预览',
      subText: 'F5'
      // handler: enterScreeningFromStart,
    }
  ];
};

export const contextMenus = (): ContextMenu[] => {
  const {
    lockElement,
    deleteElement,
    cutElement,
    copyElement,
    pasteElement,
    uncombineElements,
    combineElements,
    resetElements
  } = useHandleElement();
  const { alignElement, layerElement } = useHandleTool();
  const { canvasObject } = storeToRefs(useMainStore());
  const element = canvasObject.value;
  if (!element) {
    return [
      {
        text: '粘贴',
        subText: 'Ctrl + V',
        // handler: pasteSlide,
        handler: pasteElement
      },
      {
        text: '全选',
        subText: 'Ctrl + A'
        // handler: selectAllSlide,
      },
      {
        text: '画板'
        // handler: createSlide,
      },
      {
        text: '网格'
        // handler: enterScreeningFromStart,
      },
      {
        text: '重置',
        handler: resetElements
      }
    ];
  }
  const isWorkspace = (element as any).id === WorkSpaceDrawType;
  // 20260327-开发-工作区锁定锁死：不提供"解锁"入口（普通元素锁定后仍只显示"解锁"可用）
  if (element.lockMovementX && element.lockMovementY && !isWorkspace) {
    return [
      {
        text: '解锁',
        handler: () => lockElement(element.id, false)
      }
    ];
  }

  const menus: ContextMenu[] = [
    {
      text: '剪切',
      subText: 'Ctrl + X',
      handler: cutElement
    },
    {
      text: '复制',
      subText: 'Ctrl + C',
      handler: copyElement
    },
    {
      text: '粘贴',
      subText: 'Ctrl + V',
      handler: pasteElement
    },
    { divider: true },
    {
      text: '水平居中',
      handler: () => alignElement(AlignCommand.HORIZONTAL),
      children: [
        { text: '垂直居中', handler: () => alignElement(AlignCommand.CENTER) },
        { text: '水平居中', handler: () => alignElement(AlignCommand.HORIZONTAL) },
        { text: '左对齐', handler: () => alignElement(AlignCommand.LEFT) },
        { text: '右对齐', handler: () => alignElement(AlignCommand.RIGHT) }
      ]
    },
    {
      text: '垂直居中',
      handler: () => alignElement(AlignCommand.VERTICAL),
      children: [
        { text: '水平居中', handler: () => alignElement(AlignCommand.CENTER) },
        { text: '垂直居中', handler: () => alignElement(AlignCommand.VERTICAL) },
        { text: '顶部对齐', handler: () => alignElement(AlignCommand.TOP) },
        { text: '底部对齐', handler: () => alignElement(AlignCommand.BOTTOM) }
      ]
    },
    { divider: true },
    {
      text: '置于顶层',
      // disable: props.isMultiSelect && !props.elementInfo.groupId,
      handler: () => layerElement(LayerCommand.TOP),
      children: [
        { text: '置于顶层', handler: () => layerElement(LayerCommand.TOP) },
        { text: '上移一层', handler: () => layerElement(LayerCommand.UP) }
      ]
    },
    {
      text: '置于底层',
      // disable: props.isMultiSelect && !props.elementInfo.groupId,
      handler: () => layerElement(LayerCommand.BOTTOM),
      children: [
        { text: '置于底层', handler: () => layerElement(LayerCommand.BOTTOM) },
        { text: '下移一层', handler: () => layerElement(LayerCommand.DOWN) }
      ]
    },
    { divider: true },
    {
      text: element.type === ElementNames.GROUP ? '取消组合' : '组合',
      subText: 'Ctrl + G',
      handler: element.type === ElementNames.GROUP ? uncombineElements : combineElements
      // hide: !props.isMultiSelect,
    },
    {
      text: '全选',
      subText: 'Ctrl + A'
      // handler: selectAllElement,
    },
    ...(isWorkspace
      ? []
      : ([
          {
            text: '锁定',
            subText: 'Ctrl + L',
            handler: () => lockElement(element.id, true)
          }
        ] as ContextMenu[])),
    {
      text: '删除',
      subText: 'Delete',
      handler: () => {
        // 防止删除工作区
        if (element.id === 'WorkSpaceDrawType') {
          ElMessage.warning('工作区不能删除');
          return;
        }
        deleteElement(element.id);
      }
    }
  ];
  return menus;
};

export const contextMenusThumbnails = (): ContextMenu[] => {
  const { duplicateTemplate, addTemplateAt, addChildTemplate, moveTemplate, deleteTemplate } = useHandleTemplate();
  const { templates, templateIndex, templateId } = storeToRefs(useTemplatesStore());

  // 2026-09-15 chenweihua：复制当前页稳定预览链
  const copyPreviewLink = async () => {
    const findById = (list: any[], id: string): any => {
      for (const item of list) {
        if (item.id === id) return item;
        if (item.children?.length) {
          const found = findById(item.children, id);
          if (found) return found;
        }
      }
      return null;
    };
    const page =
      (templateId.value && findById(templates.value, templateId.value)) || templates.value[templateIndex.value];
    if (!page?.id) {
      ElMessage.warning('页面尚未保存，无法复制预览链接');
      return;
    }
    try {
      await navigator.clipboard.writeText(buildDesignPreviewHref(page.id));
      ElMessage.success('预览链接已复制');
    } catch {
      ElMessage.error('复制失败，请手动复制');
    }
  };

  return [
    {
      text: '添加',
      children: [
        { text: '子页面', handler: () => addChildTemplate() },
        { text: '上方添加页面', handler: () => addTemplateAt('before') },
        { text: '下方添加页面', handler: () => addTemplateAt('after') }
      ]
    },
    {
      text: '移动',
      children: [
        { text: '移到顶部', handler: () => moveTemplate('top') },
        { text: '上移', handler: () => moveTemplate('up') },
        { text: '下移', handler: () => moveTemplate('down') },
        { text: '移到底部', handler: () => moveTemplate('bottom') }
      ]
    },
    {
      text: '创建副本',
      handler: () => duplicateTemplate()
    },
    {
      text: '重命名',
      handler: () => {
        // 重命名需要在组件中处理，通过双击触发
      }
    },
    {
      text: '复制预览链接',
      handler: () => {
        void copyPreviewLink();
      }
    },
    {
      text: '预览',
      handler: () => {
        // 预览功能在组件中处理
      }
    },
    { divider: true },
    {
      text: '删除页面',
      subText: 'Delete',
      handler: () => deleteTemplate()
    }
  ];
};
