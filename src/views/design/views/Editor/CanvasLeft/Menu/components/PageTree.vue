<script lang="ts" setup>
import { computed, nextTick, ref } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Search, WarningFilled } from '@element-plus/icons-vue';
import { useMainStore, useTemplatesStore } from '@/views/design/store';
import useHandleTemplate from '@/views/design/hooks/useHandleTemplate';
import useI18n from '@/views/design/hooks/useI18n';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import type { Template } from '@/views/design/types/canvas';
// 20260109-新增：导入用户模板API
import { saveUserTemplate } from '@/views/design/api/userTemplate';
import { materializeUnsafeMedia, uploadDesignAsset } from '@/views/design/api/file';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import { escapeHtml } from '@/utils/sanitizeHtml';
import { DEFAULT_TEMPLATE_CATEGORY } from '@/views/design/configs/templateCategories';
import { buildDesignPreviewHref, buildDesignPreviewPath } from '@/views/design/utils/designPreviewUrl';
import TreeNode from './TreeNode.vue';
const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { t } = useI18n();
const router = useRouter();
const { templates, templateIndex, templateId, serverDataLoaded } = storeToRefs(templatesStore);

/**
 * 2026-09-15 chenweihua：页面树改结构前深拷贝。
 * templates 为 Vue 响应式，且 objects 可能含不可 clone 字段，structuredClone 会抛 DataCloneError。
 */
const clonePlain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

// 20260109-新增：重新加载后端数据
const retryLoad = async () => {
  await templatesStore.loadFromServer(true); // 强制重新加载
  if (templatesStore.serverDataLoaded) {
    await templatesStore.renderTemplate();
  }
};

// 20260109-新增：保存页面到后端进行检查
const handleCreateTemplate = () => {
  if (!serverDataLoaded.value) {
    ElMessage.warning('后端服务连接失败，无法创建页面');
    return;
  }
  createTemplate();
};

// 根据路由获取模板
const getTemplateByPath = (path: number[]): Template | null => {
  if (path.length === 0) return null;

  let node: Template | undefined = templates.value[path[0]];
  for (let i = 1; i < path.length; i++) {
    if (!node || !node.children) return null;
    node = node.children[path[i]];
  }
  return node || null;
};

// 新窗口打开预览 - 保存使用模板ID从后端获取数据
const openPreviewByPath = (path: number[]) => {
  // 判断是否为正在编辑的页面
  const isCurrentPage = path.length === 1 && path[0] === templateIndex.value && !templateId.value;
  const isCurrentSubPage = path.length > 1 && templateId.value === getTemplateByPath(path)?.id;

  // 如果是正在编辑的页面先保存画布
  if (isCurrentPage || isCurrentSubPage) {
    templatesStore.saveCurrentCanvas();
  }

  // 获取模板版本
  const template = getTemplateByPath(path);
  if (!template) {
    console.error('[预览] 查找模板失败');
    return;
  }

  // 2026-09-15 chenweihua：稳定预览链 /design/preview/{页面id}
  const { href } = router.resolve({
    path: buildDesignPreviewPath(template.id)
  });
  window.open(href, '_blank');
};

/** 2026-09-15 chenweihua：复制已保存页的预览链接 */
const copyPreviewLinkByPath = async (path: number[]) => {
  const template = getTemplateByPath(path);
  if (!template?.id) {
    ElMessage.warning('页面尚未保存，无法复制预览链接');
    return;
  }
  const text = buildDesignPreviewHref(template.id);
  try {
    await navigator.clipboard.writeText(text);
    ElMessage.success('预览链接已复制');
  } catch {
    ElMessage.error('复制失败，请手动复制');
  }
};

// 另存为页面保存为模板级别- 支持子页面
const saveAsTemplateByPath = async (path: number[]) => {
  // 判断是否为正在编辑的页面
  const isCurrentPage = path.length === 1 && path[0] === templateIndex.value && !templateId.value;
  const isCurrentSubPage = path.length > 1 && templateId.value === getTemplateByPath(path)?.id;

  // 如果是正在编辑的页面先保存画布
  if (isCurrentPage || isCurrentSubPage) {
    templatesStore.saveCurrentCanvas();
  }

  // 获取模板版本
  const template = getTemplateByPath(path);
  if (!template) {
    ElMessage.error('查找模板失败');
    return;
  }

  // 使用未定义的HTML对话框来保存名称和描述输入
  try {
    const defaultName = template.name || '新页面';
    // 20260914-chenweihua-封面选图即上传，避免 preview 存 dataURL
    let uploadedCoverUrl = '';

    setTimeout(() => {
      const coverInput = document.getElementById('template-cover-input') as HTMLInputElement;
      if (coverInput) {
        coverInput.addEventListener('change', async (e: Event) => {
          const file = (e.target as HTMLInputElement).files?.[0];
          if (!file) return;
          try {
            const url = await uploadDesignAsset(file);
            uploadedCoverUrl = url;
            const coverPreview = document.getElementById('template-cover-preview') as HTMLImageElement;
            const coverText = document.getElementById('template-cover-text') as HTMLSpanElement;
            if (coverPreview && coverText) {
              coverPreview.src = url;
              coverPreview.style.display = 'block';
              coverText.style.display = 'none';
            }
          } catch (err) {
            uploadedCoverUrl = '';
            console.error('封面上传失败', err);
            ElMessage.error('封面上传失败');
          }
        });
      }
    }, 100);

    // 20261112-chenweihua：defaultName 来自他人保存的模板名，裸插值进 value="..." 可用引号闭合属性注入 HTML，先转义
    await ElMessageBox({
      title: '另存为',
      message: `
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-size: 14px;">模板封面</label>
          <div id="template-cover-container" style="position: relative; width: 200px; height: 150px; border: 1px dashed #dcdfe6; border-radius: 4px; display: flex; flex-direction: column; align-items: center; justify-content: center; cursor: pointer; color: #999; overflow: hidden;">
            <input type="file" id="template-cover-input" accept="image/*" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer;" />
            <span id="template-cover-text">+ 上传封面</span>
            <img id="template-cover-preview" style="display: none; width: 100%; height: 100%; object-fit: cover;" />
          </div>
          <div style="font-size: 12px; color: #999; margin-top: 4px;">建议尺寸 400x300，支持 JPG、PNG 格式</div>
        </div>
        <div style="margin-bottom: 15px;">
          <label style="display: block; margin-bottom: 5px; font-size: 14px;">模板名称</label>
          <input id="template-name-input" type="text" value="${escapeHtml(defaultName)}" placeholder="请输入模板名称"
            style="width: 100%; padding: 8px 12px; border: 1px solid #dcdfe6; border-radius: 4px; box-sizing: border-box;" />
        </div>
        <div>
          <label style="display: block; margin-bottom: 5px; font-size: 14px;">模板描述</label>
          <textarea id="template-desc-input" placeholder="请输入模板描述（可选）" rows="3"
            style="width: 100%; padding: 8px 12px; border: 1px solid #dcdfe6; border-radius: 4px; box-sizing: border-box; resize: none;"></textarea>
        </div>
      `,
      dangerouslyUseHTMLString: true,
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      showCancelButton: true,
      beforeClose: (action, instance, done) => {
        if (action === 'confirm') {
          const nameInput = document.getElementById('template-name-input') as HTMLInputElement;
          if (!nameInput?.value?.trim()) {
            ElMessage.warning('请输入模板名称');
            return;
          }
        }
        done();
      }
    });

    const nameInput = document.getElementById('template-name-input') as HTMLInputElement;
    const descInput = document.getElementById('template-desc-input') as HTMLTextAreaElement;
    const templateName = nameInput?.value?.trim() || defaultName;
    const templateDesc = descInput?.value?.trim() || '';
    let templateCover = uploadedCoverUrl;

    // 未选手动封面时，截画布再上传为附件 URL
    if (!templateCover) {
      const [canvas] = useCanvas();
      if (canvas) {
        try {
          const dataUrl = canvas.toDataURL({
            format: 'jpeg',
            quality: 0.5,
            multiplier: 0.3
          });
          const blob = await (await fetch(dataUrl)).blob();
          templateCover = await uploadDesignAsset(
            new File([blob], 'template-preview.jpg', { type: blob.type || 'image/jpeg' })
          );
        } catch (e) {
          console.warn('生成预览失败', e);
          ElMessage.warning('预览图上传失败，将不带封面保存');
          templateCover = '';
        }
      }
    }

    // 创建用户模板版本
    const templateData = {
      version: template.version || '6.0.0-beta12',
      id: template.id,
      name: templateName,
      objects: clonePlain(template.objects || []),
      background: template.background || 'rgba(255,255,255,0)',
      width: template.width || 1920,
      height: template.height || 1080,
      pageEvents: template.pageEvents || []
    };
    // 20260914-chenweihua-另存前扫 blob/大 data URL
    await materializeUnsafeMedia(templateData);

    // 20260109-新增：调用后端API保存模板
    const response = await saveUserTemplate({
      name: templateName,
      description: templateDesc,
      preview: templateCover,
      data: JSON.stringify(templateData),
      isPublic: '0',
      category: DEFAULT_TEMPLATE_CATEGORY
    });

    // 20260322-新增：request 返回为业务错误，成功/success码在 message
    if (isBizSuccess(response)) {
      ElMessage.success(response.message || '模板保存成功');
    } else {
      ElMessage.error(`保存失败: ${bizErrorMessage(response)}`);
    }
  } catch (e) {
    if (e === 'cancel' || e === 'close') return;
    console.error('另存为模板失败', e);
    ElMessage.error('另存为模板失败');
  }
};

const searchKeyword = ref('');
const showSearch = ref(false);

const toggleSearch = () => {
  showSearch.value = !showSearch.value;
  if (!showSearch.value) {
    searchKeyword.value = '';
  }
};

// 递归搜索页面保存原始索引和深度
const searchInTree = (
  nodes: Template[],
  keyword: string,
  parentIndices: number[] = [],
  depth: number = 0
): Array<{ node: Template; originalIndex: number }> => {
  if (!keyword.trim()) return nodes.map((node, index) => ({ node, originalIndex: index }));

  const result: Array<{ node: Template; originalIndex: number }> = [];
  const lowerKeyword = keyword.toLowerCase();

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    // 保存使用页面'name' 属性，不再根据索引动态生成
    const displayName = node.name || '未命名页面';
    const nodeName = displayName.toLowerCase();
    const hasMatch = nodeName.includes(lowerKeyword);

    let filteredChildren: Template[] | undefined;
    if (node.children && node.children.length > 0) {
      const childResults = searchInTree(node.children, keyword, [...parentIndices, i], depth + 1);
      if (childResults.length > 0) {
        filteredChildren = childResults.map(r => r.node);
      }
    }

    // 如果当前节点或其子节点有匹配，则包含此节点
    if (hasMatch || (filteredChildren && filteredChildren.length > 0)) {
      result.push({
        node: {
          ...node,
          children: filteredChildren,
          expanded: filteredChildren && filteredChildren.length > 0 ? true : node.expanded
        },
        originalIndex: i
      });
    }
  }

  return result;
};

const filteredTemplates = computed(() => {
  return searchInTree(templates.value, searchKeyword.value);
});

const {
  createTemplate,
  renameTemplate,
  duplicateTemplate,
  duplicateTemplateByPath,
  addTemplateAt,
  addChildTemplate,
  toggleTemplateExpand,
  moveTemplate,
  moveChildTemplate,
  deleteTemplate
} = useHandleTemplate();

// 重命名状态
const editingId = ref<string | null>(null);
const editingName = ref('');

// 设置缩略图工具栏聚焦状态
const setThumbnailsFocus = (focus: boolean) => {
  mainStore.setThumbnailsFocus(focus);
};

// 点击节点
const handleNodeClick = async (path: number[]) => {
  if (editingId.value) return;

  try {
    if (path.length === 1) {
      // 顶层页面
      const targetIndex = path[0];
      const currentIndex = templateIndex.value;
      const currentTemplateId = templateId.value;

      // 如果当前页面或目标索引缓存不匹配，需要切换
      if (currentTemplateId || targetIndex !== currentIndex) {
        // setTemplateIndex 会触发会议调用saveCurrentCanvas
        templatesStore.setTemplateIndex(targetIndex);
        await templatesStore.renderTemplate();
      }
    } else {
      // 子页面：加载到对应子页面缓存
      const node = getTemplateByPath(path);

      if (node) {
        // 如果当前已经是这个子页面不需重版加载
        if (templateId.value === node.id) return;

        // 保存当前画布
        templatesStore.saveCurrentCanvas();

        // 重新设置顶层索引如需切换，但不触发渲染：
        if (path[0] !== templateIndex.value) {
          templatesStore.$patch({ templateIndex: path[0] });
        }
        // 渲染子页面内容
        await templatesStore.renderTemplateById(node.id);
      }
    }
  } catch (err) {
    console.error('切换页面失败', err);
  }
};

// 双击节点开始重命名
const handleNodeDblClick = (data: { node: Template; index: number; path: number[] }) => {
  editingId.value = data.node.id;
  editingName.value = data.node.name || '未命名页面';
};

// 完成重命名
const finishRename = (template: Template) => {
  if (editingId.value && editingName.value.trim()) {
    renameTemplate(template.id, editingName.value.trim());
  }
  editingId.value = null;
  editingName.value = '';
};

// 取消重命名
const cancelRename = () => {
  editingId.value = null;
  editingName.value = '';
};

// 处理右键菜单操作
const handleContextMenu = (data: { action: string; path: number[]; node: Template }) => {
  const { action, path } = data;
  const topIndex = path[0];

  switch (action) {
    case 'addBefore':
      addTemplateAt('before', topIndex);
      break;
    case 'addAfter':
      addTemplateAt('after', topIndex);
      break;
    case 'duplicate':
      duplicateTemplateByPath(path);
      break;
    case 'copyUrl':
      void copyPreviewLinkByPath(path);
      break;
    case 'preview':
      openPreviewByPath(path);
      break;
    case 'saveAsTemplate':
      saveAsTemplateByPath(path);
      break;
    case 'delete':
      // 按右键目标页删除（带确认）
      void deleteTemplate([data.node.id]);
      break;
  }
};

// 添加子页面
const handleAddChild = (path: number[]) => {
  // 根据路径找到对应节点并添加子页面
  addChildTemplateByPath(path);
};

// 根据路径添加子页面
const addChildTemplateByPath = (path: number[]) => {
  if (path.length === 1) {
    addChildTemplate(path[0]);
  } else {
    // 深层子页面添加子模板
    addChildToNestedTemplate(path);
  }
};

// 为嵌套模板添加子页面
const addChildToNestedTemplate = (path: number[]) => {
  // 2026-09-15 chenweihua：勿用 structuredClone（响应式/不可克隆字段会 DataCloneError）
  const _templates = clonePlain(templates.value);
  let current: any = _templates;

  for (let i = 0; i < path.length; i++) {
    if (i === path.length - 1) {
      // 找到目标节点
      if (!current[path[i]].children) {
        current[path[i]].children = [];
      }

      // 获取父页面的尺寸
      const parentWidth = current[path[i]].width || 800;
      const parentHeight = current[path[i]].height || 600;

      current[path[i]].children.push({
        id: Date.now().toString(),
        name: `子页面${current[path[i]].children.length + 1}`,
        parentId: current[path[i]].id,
        version: '1.0',
        zoom: 1,
        width: parentWidth,
        height: parentHeight,
        clip: 0,
        // 添加工作区对象，确保画布有背景
        objects: [
          {
            id: 'WorkSpaceDrawType',
            name: 'rect',
            type: 'Rect',
            left: 0,
            top: 0,
            width: parentWidth,
            height: parentHeight,
            fill: '#ffffff',
            stroke: '',
            strokeWidth: 0,
            scaleX: 1,
            scaleY: 1,
            angle: 0,
            opacity: 1,
            visible: true
          }
        ],
        workSpace: { fillType: 0, left: 0, top: 0, angle: 0, scaleX: 1, scaleY: 1 },
        background: 'rgba(255,255,255,0)',
        expanded: true
      });
      current[path[i]].expanded = true;
    } else {
      current = current[path[i]].children;
    }
  }

  templatesStore.setTemplates(_templates, { successTip: '子页面已创建' });
};

// 移动节点
const handleMove = (data: {
  direction: string;
  path: number[];
  sourcePath?: number[];
  position?: 'before' | 'after' | 'inside';
}) => {
  // 后端数据未加载或模板为空则不进行操作
  if (!serverDataLoaded.value || templates.value.length === 0) {
    return;
  }

  const { direction, path, sourcePath, position } = data;

  if (direction === 'drop' && sourcePath && position) {
    handleDropMove(sourcePath, path, position);
    return;
  }

  if (path.length === 1) {
    // 顶层页面移动
    moveTemplate(direction as any, path[0]);
  } else {
    // 子页面移动
    moveNestedTemplate(direction, path);
  }
};

/**
 * 2026-09-16 chenweihua：从树中移除源节点后，校正目标 path。
 * 原先只在「同级且同父」时减下标；跨层级（如顶层 [0] 拖进后面页的子级 [2,0]）不校正，
 * 会挂错父节点——页面上看像成功，刷新后层级错乱（偶现，取决于拖的目标下标）。
 */
function adjustTargetPathAfterRemove(sourcePath: number[], targetPath: number[]): number[] {
  const adjusted = [...targetPath];
  if (sourcePath.length === 0 || adjusted.length === 0) return adjusted;
  if (sourcePath.length > adjusted.length) return adjusted;

  for (let i = 0; i < sourcePath.length - 1; i++) {
    if (sourcePath[i] !== adjusted[i]) return adjusted;
  }
  const srcIdx = sourcePath[sourcePath.length - 1];
  const level = sourcePath.length - 1;
  if (srcIdx < adjusted[level]) {
    adjusted[level]--;
  }
  return adjusted;
}

// 处理拖拽移动
const handleDropMove = (sourcePath: number[], targetPath: number[], position: 'before' | 'after' | 'inside') => {
  // 不能移动到自己
  if (JSON.stringify(sourcePath) === JSON.stringify(targetPath)) return;

  // 不能移动到自己子节点中
  if (sourcePath.length < targetPath.length) {
    const isChild = sourcePath.every((val, index) => val === targetPath[index]);
    if (isChild) return;
  }

  // 2026-09-15 chenweihua：勿用 structuredClone（响应式/不可克隆字段会 DataCloneError）
  const _templates = clonePlain(templates.value);

  const removeNodeByPath = (path: number[]) => {
    if (path.length === 1) {
      return _templates.splice(path[0], 1)[0];
    }
    let current: any = _templates[path[0]];
    for (let i = 1; i < path.length - 1; i++) {
      current = current.children[path[i]];
    }
    return current.children.splice(path[path.length - 1], 1)[0];
  };

  const sourceNode = removeNodeByPath(sourcePath);
  if (!sourceNode) return;

  const adjustedTargetPath = adjustTargetPathAfterRemove(sourcePath, targetPath);

  // 插入到目标位置
  if (position === 'inside') {
    let targetNode: any = _templates[adjustedTargetPath[0]];
    for (let i = 1; i < adjustedTargetPath.length; i++) {
      targetNode = targetNode?.children?.[adjustedTargetPath[i]];
    }
    if (!targetNode) return;
    // 最多三级：depth0/1/2；再往里塞改为挂到目标同级 after，避免深层丢层级
    if (adjustedTargetPath.length >= 3) {
      ElMessage.warning('页面最多支持三级（一级 / 二级 / 三级），已放到同级，未再向下嵌套');
      const parentPath = adjustedTargetPath.slice(0, -1);
      let parentNode: any = _templates[parentPath[0]];
      for (let i = 1; i < parentPath.length; i++) {
        parentNode = parentNode.children[parentPath[i]];
      }
      sourceNode.parentId = parentNode.id;
      parentNode.children.splice(adjustedTargetPath[adjustedTargetPath.length - 1] + 1, 0, sourceNode);
    } else {
      if (!targetNode.children) {
        targetNode.children = [];
      }
      sourceNode.parentId = targetNode.id;
      targetNode.children.push(sourceNode);
      targetNode.expanded = true;
    }
  } else if (adjustedTargetPath.length === 1) {
    delete sourceNode.parentId;
    const insertIndex = position === 'before' ? adjustedTargetPath[0] : adjustedTargetPath[0] + 1;
    _templates.splice(insertIndex, 0, sourceNode);
  } else {
    let parentNode: any = _templates[adjustedTargetPath[0]];
    for (let i = 1; i < adjustedTargetPath.length - 1; i++) {
      parentNode = parentNode?.children?.[adjustedTargetPath[i]];
    }
    if (!parentNode?.children) return;
    sourceNode.parentId = parentNode.id;
    const insertIndex =
      position === 'before'
        ? adjustedTargetPath[adjustedTargetPath.length - 1]
        : adjustedTargetPath[adjustedTargetPath.length - 1] + 1;
    parentNode.children.splice(insertIndex, 0, sourceNode);
  }

  // 整树重写 parentId，再落库；成功后提示
  const stamp = (list: any[], parentId: string | null) => {
    for (const n of list) {
      if (parentId) n.parentId = parentId;
      else delete n.parentId;
      if (n.children?.length && n.id) stamp(n.children, String(n.id));
    }
  };
  stamp(_templates, null);

  void templatesStore.setTemplates(_templates, { successTip: '页面层级已更新' });
};

// 移动嵌套模板
const moveNestedTemplate = (direction: string, path: number[]) => {
  // 2026-09-15 chenweihua：勿用 structuredClone（响应式/不可克隆字段会 DataCloneError）
  const _templates = clonePlain(templates.value);
  let parent: any = _templates;

  // 找到父节点
  for (let i = 0; i < path.length - 1; i++) {
    if (i === 0) {
      parent = _templates[path[i]].children;
    } else {
      parent = parent[path[i]].children;
    }
  }

  const index = path[path.length - 1];
  const item = parent[index];

  switch (direction) {
    case 'top':
      if (index === 0) return;
      parent.splice(index, 1);
      parent.unshift(item);
      break;
    case 'up':
      if (index === 0) return;
      parent.splice(index, 1);
      parent.splice(index - 1, 0, item);
      break;
    case 'down':
      if (index === parent.length - 1) return;
      parent.splice(index, 1);
      parent.splice(index + 1, 0, item);
      break;
    case 'bottom':
      if (index === parent.length - 1) return;
      parent.splice(index, 1);
      parent.push(item);
      break;
  }

  templatesStore.setTemplates(_templates, { successTip: '页面层级已更新' });
};

// 计算页面数
const getTotalPageCount = (): number => {
  const countPages = (items: Template[]): number => {
    let count = 0;
    for (const item of items) {
      count++;
      if (item.children && item.children.length > 0) {
        count += countPages(item.children);
      }
    }
    return count;
  };
  return countPages(templates.value);
};
</script>

<template>
  <div v-click-outside="() => setThumbnailsFocus(false)" class="page-tree" @mousedown="() => setThumbnailsFocus(true)">
    <div class="page-tree-header">
      <span class="title">{{ t('message.pages') }}</span>
      <div class="header-actions">
        <ElTooltip placement="top" :hide-after="0" content="创建页面">
          <IconPlus class="add-btn" :class="{ disabled: !serverDataLoaded }" @click="handleCreateTemplate" />
        </ElTooltip>
        <ElTooltip placement="top" :hide-after="0" content="搜索页面">
          <ElIcon class="search-btn" @click="toggleSearch">
            <Search />
          </ElIcon>
        </ElTooltip>
      </div>
    </div>

    <!-- 搜索框 -->
    <div v-show="showSearch" class="search-box">
      <ElInput v-model="searchKeyword" placeholder="搜索页面名称..." clearable size="small" @clear="searchKeyword = ''">
        <template #prefix>
          <ElIcon style="width: 14px; height: 14px">
            <Search />
          </ElIcon>
        </template>
      </ElInput>
    </div>

    <!-- 后端数据加载失败，显示空白数据 -->
    <div v-if="!serverDataLoaded" class="empty-state">
      <ElIcon :size="32" color="#909399"><WarningFilled /></ElIcon>
      <p class="empty-title">后端服务连接失败</p>
      <p class="empty-desc">无法加载模板版本</p>
      <ElButton type="primary" size="small" @click="retryLoad">重新连接</ElButton>
    </div>

    <div v-else class="page-tree-content">
      <TreeNode
        v-for="item in filteredTemplates"
        :key="item.node.id"
        :node="item.node"
        :index="item.originalIndex"
        :depth="0"
        :path="[item.originalIndex]"
        :template-index="templateIndex"
        :active-template-id="templateId"
        :editing-id="editingId"
        :editing-name="editingName"
        @click="handleNodeClick"
        @dblclick="handleNodeDblClick"
        @toggleExpand="toggleTemplateExpand"
        @updateName="val => (editingName = val)"
        @finishRename="finishRename"
        @cancelRename="cancelRename"
        @contextMenu="handleContextMenu"
        @addChild="handleAddChild"
        @move="handleMove"
      />
    </div>

    <div v-if="serverDataLoaded" class="page-tree-footer">{{ getTotalPageCount() }} 页</div>
  </div>
</template>

<style lang="scss" scoped>
.page-tree {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: #fff;
}

.page-tree-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #eee;

  .title {
    font-size: 16px;
    font-weight: 500;
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 8px;

    :deep(.el-tooltip__trigger) {
      display: flex;
      align-items: center;
    }
  }

  .add-btn {
    width: 24px;
    height: 24px;
    cursor: pointer;
    color: #666;
    display: block;

    &:hover {
      color: $themeColor;
    }
  }

  .search-btn {
    width: 24px;
    height: 24px;
    cursor: pointer;
    color: #666;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;

    &:hover {
      color: $themeColor;
    }
  }
}

.search-box {
  padding: 8px 16px;
  border-bottom: 1px solid #eee;
  animation: slideDown 0.2s ease;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.page-tree-content {
  flex: 1;
  overflow-y: auto;
  padding: 8px 0;
}

.page-tree-footer {
  padding: 12px 16px;
  border-top: 1px solid #eee;
  font-size: 12px;
  color: #999;
  text-align: center;
}

// 20260109-新增：空状态样式
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  text-align: center;
  color: #909399;

  .empty-title {
    margin: 12px 0 6px;
    font-size: 14px;
    font-weight: 500;
    color: #606266;
  }

  .empty-desc {
    margin: 0;
    font-size: 12px;
    color: #909399;
  }
}

// 20260109-新增：禁用状态样式
.add-btn.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
