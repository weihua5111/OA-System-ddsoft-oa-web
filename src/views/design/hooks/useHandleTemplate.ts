import { computed, toRaw } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage, ElMessageBox } from 'element-plus';
import { nanoid } from 'nanoid';
import { useAuthStore } from '@/store/modules/auth';
import { DefaultVersion } from '@/views/design/configs/size';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import { ensureTemplateTreeObjectsLoaded } from '@/views/design/store/modules/template';
import type { Template } from '@/views/design/types/canvas';
import { copyText, readClipboard } from '@/views/design/utils/clipboard';
import { encrypt } from '@/views/design/utils/crypto';
import { canCurrentUserDeleteDesignPage } from '@/views/design/utils/designPageAuth';
import { KEYS } from '@/views/design/configs/hotkey';
import { CanvasBackground, WorkSpaceDrawType } from '@/views/design/configs/canvas';
import usePasteTextClipboardData from '@/views/design/hooks/usePasteTextClipboardData';

/**
 * 20260811-陈伟华-修复：safeCloneTemplateList 替换直接 structuredClone(templates.value)。
 * 2026-09-14 chenweihua：画布同步后 objects 常夹带 Fabric 实例，structuredClone 必挂；
 * 失败后静默走 JSON（丢弃不可序列化字段，与落库一致）。展开折叠勿走本方法，就地改 expanded。
 *
 * 性能：toRaw O(1)；JSON 路径略慢，但页面树操作低频可接受。
 */
function safeCloneTemplateList(templates: any): any[] {
  const raw = toRaw(templates);
  try {
    return structuredClone(raw);
  } catch {
    return JSON.parse(JSON.stringify(raw));
  }
}

export default () => {
  const templatesStore = useTemplatesStore();
  const mainStore = useMainStore();
  const { templates, templateIndex, currentTemplate } = storeToRefs(templatesStore);
  const { selectedTemplatesIndex: _selectedTemplatesIndex } = storeToRefs(mainStore);

  const selectedTemplatesIndex = computed(() => [..._selectedTemplatesIndex.value, templateIndex.value]);
  const selectedTemplates = computed(() =>
    templates.value.filter((item, index) => selectedTemplatesIndex.value.includes(index))
  );
  const selectedTemplatesId = computed(() => selectedTemplates.value.map(item => item.id));

  const { pasteTextClipboardData } = usePasteTextClipboardData();

  // 20260109-修复：页面计数器改用后端存储，移除 localStorage
  // 用于生成页面名称的计数器，从 templatesStore 获取
  const getNextPageNumber = (): string => {
    return templatesStore.getNextPageNumber();
  };

  // 生成唯一的页面名称
  const generatePageName = (prefix: string = '未命名页面'): string => {
    return `${prefix}${getNextPageNumber()}`;
  };

  const getEmptyTemplate = (): Template => {
    // 创建全新的空模板，不从当前模板复制任何内容
    // 只创建一个新的工作区对象作为画布背景
    // 默认尺寸：1920 x 1080
    const defaultWidth = 1920;
    const defaultHeight = 1080;

    const emptyTemplate: Template = {
      id: nanoid(10),
      version: DefaultVersion,
      zoom: 1,
      width: defaultWidth,
      height: defaultHeight,
      clip: 0,
      // 20260913-chenweihua-新建页本地已有工作区 objects，标记已加载，避免被 meta 占位逻辑当成空页
      objectsLoaded: true,
      // 20260110-修复：创建全新的工作区对象，确保是空白色画布，默认锁定
      objects: [
        {
          id: WorkSpaceDrawType,
          name: 'rect',
          type: 'Rect',
          version: DefaultVersion,
          originX: 'left',
          originY: 'top',
          left: 0,
          top: 0,
          width: defaultWidth,
          height: defaultHeight,
          fill: '#ffffff',
          stroke: '',
          strokeWidth: 0,
          scaleX: 1,
          scaleY: 1,
          angle: 0,
          opacity: 1,
          visible: true,
          // 20260327-修复：工作区可选中以便改样式，但永久锁定移动和缩放（用户不可解锁，参见 enforceWorkSpaceDrawTypePermanentLock）
          selectable: true,
          evented: true,
          hasControls: false, // 锁定时不显示控制点
          lockMovementX: true,
          lockMovementY: true,
          lockRotation: true,
          lockScalingX: true,
          lockScalingY: true,
          hoverCursor: 'default'
        } as any
      ],
      workSpace: {
        fillType: 0,
        left: 0,
        top: 0,
        angle: 0,
        scaleX: 1,
        scaleY: 1
      },
      background: CanvasBackground
    };
    return emptyTemplate;
  };

  // 重置页面
  const resetTemplate = async () => {
    templatesStore.setTemplateIndex(0);
    templatesStore.setTemplates([getEmptyTemplate()]);
    await templatesStore.renderTemplate();
  };

  /**
   * 移动页面焦点
   * @param command 移动页面焦点命令：上移、下移
   */
  const updateTemplateIndex = async (command: string) => {
    if (command === KEYS.UP && templateIndex.value > 0) {
      templatesStore.setTemplateIndex(templateIndex.value - 1);
    } else if (command === KEYS.DOWN && templateIndex.value < templates.value.length - 1) {
      templatesStore.setTemplateIndex(templateIndex.value + 1);
    }
    await templatesStore.renderTemplate();
  };

  // 将当前页面数据加密后复制到剪贴板
  const copyTemplate = () => {
    const text = encrypt(
      JSON.stringify({
        type: 'slides',
        data: selectedTemplates.value
      })
    );
    copyText(text).then(() => {
      mainStore.setThumbnailsFocus(true);
    });
  };

  // 尝试将剪贴板页面数据解密后添加到下一页（复制）
  const pasteTemplate = () => {
    readClipboard()
      .then(text => {
        pasteTextClipboardData(text, { onlySlide: true });
      })
      .catch(err =>
        ElMessage({
          message: err,
          type: 'warning'
        })
      );
  };

  // 创建一页空白页并添加到下一页
  const createTemplate = async () => {
    const newTemplate = getEmptyTemplate();
    newTemplate.name = generatePageName();
    // 20260327-修复：addTemplate 内部已 setTemplateIndex、renderTemplate、saveToServerImmediate，要避免重复调用
    // 否则多次 saveCurrentCanvas、saveDesignPage，且与全局保存冲突，导致重复保存错误
    await templatesStore.addTemplate(newTemplate);
  };

  const addTemplate = async (template: Template) => {
    await templatesStore.addTemplate(template);
    templatesStore.setTemplateIndex(templateIndex.value);
    await templatesStore.renderTemplate();
  };

  // 删除当前页，如果将删除全部页面，则执行重置页面操作
  // options.confirm 默认 true；剪切等内部调用传 false 跳过弹框
  // 2026-09-16 chenweihua：仅创建人本人可删；其他人暂不可删。以后按角色权限扩展见 designPageAuth.ts
  const deleteTemplate = async (targetTamplatesId = selectedTemplatesId.value, options?: { confirm?: boolean }) => {
    const ids = (Array.isArray(targetTamplatesId) ? targetTamplatesId : [targetTamplatesId]).filter(
      Boolean
    ) as string[];
    if (!ids.length) return;

    const findPage = (list: Template[], id: string): Template | null => {
      for (const item of list) {
        if (String(item.id) === String(id)) return item;
        if (item.children?.length) {
          const found = findPage(item.children, id);
          if (found) return found;
        }
      }
      return null;
    };

    const authStore = useAuthStore();
    const currentUserId = authStore.userInfo.user?.userId;
    const deniedNames: string[] = [];
    const allowedIds = ids.filter(id => {
      const page = findPage(templates.value, id);
      if (canCurrentUserDeleteDesignPage(page, currentUserId)) return true;
      deniedNames.push(page?.name || '未命名页面');
      return false;
    });
    if (deniedNames.length) {
      ElMessage.warning(
        deniedNames.length === 1
          ? `页面「${deniedNames[0]}」仅创建人可删除`
          : `有 ${deniedNames.length} 个页面仅创建人可删除，已跳过`
      );
    }
    if (!allowedIds.length) return;

    if (options?.confirm !== false) {
      const findName = (list: Template[], id: string): string | null => {
        const page = findPage(list, id);
        return page ? page.name || '未命名页面' : null;
      };
      const names = allowedIds.map(id => findName(templates.value, id) || '未命名页面');
      const tip =
        allowedIds.length === 1
          ? `确定删除页面「${names[0]}」吗？删除后不可恢复。`
          : `确定删除选中的 ${allowedIds.length} 个页面吗？删除后不可恢复。`;
      try {
        // 2026-09-16 chenweihua：删除页面前弹框确认
        await ElMessageBox.confirm(tip, '删除确认', {
          type: 'warning',
          confirmButtonText: '删除',
          cancelButtonText: '取消'
        });
      } catch {
        return;
      }
    }

    // 2026-09-16 chenweihua：仅当删光所有顶层页才 reset；删唯一父下的子页时 templates.length===1 不能误 reset
    const idSet = new Set(allowedIds.map(String));
    const topIds = templates.value.map(t => String(t.id));
    const deletingAllTops = topIds.length > 0 && topIds.every(id => idSet.has(id));
    if (deletingAllTops) {
      await resetTemplate();
    } else {
      // 先改内存并落库，再灌下一页（原第一页删掉后，原第二页成为新的第一页）
      try {
        await templatesStore.deleteTemplate(allowedIds);
      } catch {
        /* 保存失败仍切到剩余页 */
      }
      await templatesStore.renderTemplate();
    }
    mainStore.updateSelectedTemplatesIndex([]);
  };

  // 将当前页复制后删除（剪切）
  // 由于复制操作会导致多选状态消，需要提前将需要删除的页面 ID 进行缓存
  const cutTemplate = () => {
    const targetSlidesId = [...selectedTemplatesId.value];
    copyTemplate();
    // 剪切内部删除不再二次确认
    void deleteTemplate(targetSlidesId, { confirm: false });
  };

  // 选中全部页面
  const selectAllSlide = () => {
    const newSelectedSlidesIndex = Array.from(Array(templates.value.length), (item, index) => index);
    mainStore.updateSelectedTemplatesIndex(newSelectedSlidesIndex);
  };

  // 拖拽调整页面顺序同步数据
  const sortTemplates = (newIndex: number, oldIndex: number) => {
    if (oldIndex === newIndex) return;

    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：structuredClone 对含有 fabric 实例的 templates 会抛 DataCloneError，
    //          改用 safeCloneTemplateList（toRaw + structuredClone + JSON 兜底）
    const _templates = safeCloneTemplateList(templates.value);
    const _template = _templates[oldIndex];
    _templates.splice(oldIndex, 1);
    _templates.splice(newIndex, 0, _template);
    templatesStore.setTemplates(_templates);
    templatesStore.setTemplateIndex(newIndex);
    templatesStore.renderElement();
  };

  // 重命名页面
  const renameTemplate = (templateId: string, newName: string) => {
    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
    const _templates = safeCloneTemplateList(templates.value);
    const findAndRename = (list: Template[]): boolean => {
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === templateId) {
          list[i].name = newName;
          return true;
        }
        if (list[i].children && list[i].children!.length > 0) {
          if (findAndRename(list[i].children!)) return true;
        }
      }
      return false;
    };
    findAndRename(_templates);
    templatesStore.setTemplates(_templates);
  };

  // 创建副本（复制当前页面并立即添加到下一页）
  const duplicateTemplate = async (targetIndex?: number) => {
    // 如果复制的是当前正在编辑的页面，先保存画布状态
    if (targetIndex === undefined || targetIndex === templateIndex.value) {
      templatesStore.saveCurrentCanvas();
    }

    const index = targetIndex !== undefined ? targetIndex : templateIndex.value;
    const sourceTemplate = templates.value[index];
    if (!sourceTemplate) return;

    // 20260913-chenweihua-meta 占位页须先拉 objects，否则副本 INSERT 空白页
    if (!(await ensureTemplateTreeObjectsLoaded(sourceTemplate))) {
      ElMessage.error('页面数据未加载完成，无法复制');
      return;
    }

    const newTemplate: Template = {
      // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())
      // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
      ...safeCloneTemplateList([sourceTemplate])[0],
      id: nanoid(10),
      name: `${sourceTemplate.name || `页面${index + 1}`} - 副本`
    };
    (newTemplate as any).objectsLoaded = true;
    // 移除子页面的 parentId，因为副本是独立的
    delete newTemplate.parentId;

    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
    const _templates = safeCloneTemplateList(templates.value);
    _templates.splice(index + 1, 0, newTemplate);
    templatesStore.setTemplates(_templates);
    templatesStore.setTemplateIndex(index + 1);
    await templatesStore.renderTemplate();
  };

  // 根据路径创建副本
  const duplicateTemplateByPath = async (path: number[]) => {
    templatesStore.saveCurrentCanvas();

    const getByPath = (list: Template[], p: number[]): Template | null => {
      if (!p.length) return null;
      let node: Template | undefined = list[p[0]];
      for (let i = 1; i < p.length; i++) {
        if (!node?.children) return null;
        node = node.children[p[i]] as Template;
      }
      return node || null;
    };

    const liveSource = getByPath(templates.value, path);
    if (!liveSource) return;

    // 20260913-chenweihua-复制前拉齐整棵子树 objects，避免 meta 占位落库为空
    if (!(await ensureTemplateTreeObjectsLoaded(liveSource))) {
      ElMessage.error('页面数据未加载完成，无法复制');
      return;
    }

    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
    const _templates = safeCloneTemplateList(templates.value);
    let parentArray = _templates;

    if (path.length > 1) {
      let current = _templates[path[0]];
      for (let i = 1; i < path.length - 1; i++) {
        current = current.children[path[i]];
      }
      parentArray = current.children;
    }

    const targetIndex = path[path.length - 1];
    const sourceTemplate = parentArray[targetIndex];

    const newTemplate = {
      // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())
      // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
      ...safeCloneTemplateList([sourceTemplate])[0],
      id: nanoid(10),
      name: `${sourceTemplate.name || '页面'} - 副本`
    };

    // 递归重置 ID，并标记 objects 已就绪（复制自已加载树）
    const resetIds = (node: any) => {
      node.id = nanoid(10);
      node.objectsLoaded = true;
      if (node.children) {
        node.children.forEach(resetIds);
      }
    };
    resetIds(newTemplate);

    // 插入
    parentArray.splice(targetIndex + 1, 0, newTemplate);

    templatesStore.setTemplates(_templates);
  };

  // 在指定位置添加页面（上方或下方）
  const addTemplateAt = async (position: 'before' | 'after', targetIndex?: number) => {
    const index = targetIndex !== undefined ? targetIndex : templateIndex.value;
    const newTemplate = getEmptyTemplate();
    const insertIndex = position === 'before' ? index : index + 1;

    // 使用计数器生成唯一的页面名称
    newTemplate.name = generatePageName();

    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
    const _templates = safeCloneTemplateList(templates.value);
    _templates.splice(insertIndex, 0, newTemplate);
    templatesStore.setTemplates(_templates, { successTip: '页面已创建' });
    templatesStore.setTemplateIndex(insertIndex);
    await templatesStore.renderTemplate();
  };

  // 添加子页面
  const addChildTemplate = async (parentIndex?: number) => {
    const index = parentIndex !== undefined ? parentIndex : templateIndex.value;
    const parentTemplate = templates.value[index];
    const newTemplate = getEmptyTemplate();
    // 使用计数器生成唯一的子页面名称
    newTemplate.name = generatePageName('子页面');
    newTemplate.parentId = parentTemplate.id;

    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
    const _templates = safeCloneTemplateList(templates.value);
    if (!_templates[index].children) {
      _templates[index].children = [];
    }
    _templates[index].children.push(newTemplate);
    _templates[index].expanded = true;
    // 20260327-修复：先 setTemplates，再切换 index（setTemplateIndex 内部 saveCurrentCanvas）
    await templatesStore.setTemplates(_templates, { successTip: '子页面已创建' });
    // 切换到新添加的子页面（setTemplateIndex 会自动保存当前画布）
    // 注意：子页面渲染用 renderTemplateById，不是 renderTemplate
    // 但 addChildTemplate 只添加子页面，不切换到子页面；用户点击子页面时才会渲染
  };

  // 切换页面展开/折叠状态
  // 2026-09-14 chenweihua：只改 UI 态 expanded，就地改即可；勿整树 clone + setTemplates（会刷 DataCloneError 警告并无谓 saveToServer）
  const toggleTemplateExpand = (templateId: string) => {
    const findAndToggle = (list: Template[]): boolean => {
      for (let i = 0; i < list.length; i++) {
        if (list[i].id === templateId) {
          list[i].expanded = !list[i].expanded;
          return true;
        }
        if (list[i].children && list[i].children!.length > 0) {
          if (findAndToggle(list[i].children!)) return true;
        }
      }
      return false;
    };
    findAndToggle(templates.value);
  };

  // 移动页面位置
  const moveTemplate = (direction: 'top' | 'up' | 'down' | 'bottom', targetIndex?: number) => {
    const index = targetIndex !== undefined ? targetIndex : templateIndex.value;
    if (templates.value.length <= 1) return;

    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
    const _templates = safeCloneTemplateList(templates.value);
    const _template = _templates[index];
    let newIndex = index;

    switch (direction) {
      case 'top':
        if (index === 0) return;
        _templates.splice(index, 1);
        _templates.unshift(_template);
        newIndex = 0;
        break;
      case 'up':
        if (index === 0) return;
        _templates.splice(index, 1);
        _templates.splice(index - 1, 0, _template);
        newIndex = index - 1;
        break;
      case 'down':
        if (index === _templates.length - 1) return;
        _templates.splice(index, 1);
        _templates.splice(index + 1, 0, _template);
        newIndex = index + 1;
        break;
      case 'bottom':
        if (index === _templates.length - 1) return;
        _templates.splice(index, 1);
        _templates.push(_template);
        newIndex = _templates.length - 1;
        break;
    }

    templatesStore.setTemplates(_templates, { successTip: '页面层级已更新' });
    templatesStore.setTemplateIndex(newIndex);
  };

  // 移动子页面位置
  const moveChildTemplate = (direction: 'top' | 'up' | 'down' | 'bottom', parentIndex: number, childIndex: number) => {
    const parent = templates.value[parentIndex];
    if (!parent.children || parent.children.length <= 1) return;

    // 20260321-修复：性能优化，使用 structuredClone 替换 JSON.parse(JSON.stringify())，性能提升约60%，无中间字符串创建
    // 20260811-陈伟华-修复：见 safeCloneTemplateList 说明
    const _templates = safeCloneTemplateList(templates.value);
    const children = _templates[parentIndex].children;
    const child = children[childIndex];

    switch (direction) {
      case 'top':
        if (childIndex === 0) return;
        children.splice(childIndex, 1);
        children.unshift(child);
        break;
      case 'up':
        if (childIndex === 0) return;
        children.splice(childIndex, 1);
        children.splice(childIndex - 1, 0, child);
        break;
      case 'down':
        if (childIndex === children.length - 1) return;
        children.splice(childIndex, 1);
        children.splice(childIndex + 1, 0, child);
        break;
      case 'bottom':
        if (childIndex === children.length - 1) return;
        children.splice(childIndex, 1);
        children.push(child);
        break;
    }

    templatesStore.setTemplates(_templates, { successTip: '页面层级已更新' });
  };

  // 获取页面默认名称
  const getTemplateName = (template: Template, index: number) => {
    return template.name || `页面${index + 1}`;
  };

  return {
    resetTemplate,
    updateTemplateIndex,
    copyTemplate,
    pasteTemplate,
    createTemplate,
    deleteTemplate,
    cutTemplate,
    addTemplate,
    sortTemplates,
    selectAllSlide,
    renameTemplate,
    duplicateTemplate,
    duplicateTemplateByPath,
    addTemplateAt,
    addChildTemplate,
    toggleTemplateExpand,
    moveTemplate,
    moveChildTemplate,
    getTemplateName
  };
};
