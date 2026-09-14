<template>
  <div class="canvas-right-wrapper" :class="{ 'collapsed': isCollapsed }">
    <!-- 折叠/展开右侧面板 -->
    <div class="collapse-btn" @click="toggleCollapse" :title="isCollapsed ? '展开右侧面板' : '折叠右侧面板'" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
      <svg v-if="!isCollapsed" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M10 3l-5 5 5 5V3z"/>
      </svg>
      <svg v-else width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M6 3l5 5-5 5V3z"/>
      </svg>
    </div>
    
    <div class="right-panel" v-show="!isCollapsed">
    <div class="right-top">
      <div class="header-buttons">
        <!-- 20260321-陈伟华-另存为模板按钮已移至顶栏，避免溢出 -->
        <el-button type="danger" size="small" @click="openSaveAsTemplate">另存为模板</el-button>
        <el-button type="success" size="small" @click="saveToLocal">保存</el-button>
        <el-button type="warning" size="small" @click="openPreview">预览</el-button>
        <el-button type="primary" size="small" @click="exportFile">下载</el-button>
      </div>
    </div>
    <div class="right-bottom">
      <div class="right-tabs">
        <div
          class="tab"
          :class="[ tab.value === rightState && currentTabs.length > 1 ? 'active' : 'no-active' ]"
          v-for="tab in currentTabs"
          :key="tab.value"
          @click="setRightState(tab.value)"
        >
          {{ tab.label }}
        </div>
      </div>
      <div class="right-content">
        <component :is="currentPanelComponent"></component>
      </div>
    </div>
    <FileExport v-model:visible="exportFileDialog" @close="exportFileHide" @save="exportFileHandle" />
    <el-dialog v-model="saveAsTemplateDialog" title="另存为模板" width="680px">
      <el-form :model="templateForm" label-width="88px" class="template-form">
        <div class="form-row">
          <el-form-item label="模板分类">
            <el-select v-model="templateForm.category" placeholder="请选择模板分类" style="width: 100%">
              <el-option v-for="c in TEMPLATE_BUSINESS_CATEGORIES" :key="c" :label="c" :value="c" />
            </el-select>
          </el-form-item>
          <el-form-item label="可见范围">
            <el-select v-model="templateForm.isPublic" placeholder="请选择可见范围" style="width: 100%">
              <el-option label="个人模板" value="0" />
              <el-option label="公开模板" value="1" />
            </el-select>
          </el-form-item>
        </div>
        <div class="form-row">
          <el-form-item label="模板名称">
            <el-input v-model="templateForm.name" placeholder="请输入模板名称" />
          </el-form-item>
          <el-form-item label="模板简介">
            <el-input v-model="templateForm.brief" placeholder="简述（可选）" />
          </el-form-item>
        </div>
        <el-form-item label="模板封面">
          <div class="cover-upload">
            <div v-if="templateForm.cover" class="cover-preview">
              <img :src="templateForm.cover" alt="封面预览" />
              <div class="cover-actions">
                <el-button type="danger" size="small" circle @click="templateForm.cover = ''">
                  <el-icon><Delete /></el-icon>
                </el-button>
              </div>
            </div>
            <el-upload
              v-else
              class="cover-uploader"
              action="#"
              :show-file-list="false"
              :auto-upload="false"
              accept="image/*"
              :on-change="handleCoverChange"
            >
              <div class="upload-trigger">
                <el-icon :size="24"><Plus /></el-icon>
                <span>上传封面图片</span>
              </div>
            </el-upload>
            <div class="cover-tip">建议尺寸 400x300，支持 JPG、PNG 格式</div>
          </div>
        </el-form-item>
        <el-form-item label="模板介绍图">
          <div class="intro-upload-row">
            <div v-for="(img, idx) in templateForm.introImages" :key="'intro-' + idx" class="intro-slot">
              <div class="intro-preview">
                <img :src="img" alt="" />
                <el-button type="danger" size="small" circle class="intro-remove" @click="removeIntroImage(idx)">
                  <el-icon><Delete /></el-icon>
                </el-button>
              </div>
            </div>
            <el-upload
              v-if="templateForm.introImages.length < 3"
              class="intro-uploader"
              action="#"
              :show-file-list="false"
              :auto-upload="false"
              accept="image/*"
              :on-change="handleIntroImageChange"
            >
              <div class="upload-trigger intro-trigger">
                <el-icon :size="20"><Plus /></el-icon>
                <span>上传模板介绍图（最多3张）</span>
              </div>
            </el-upload>
          </div>
          <div class="cover-tip">图片建议尺寸 400x300，支持 JPG、PNG 格式</div>
        </el-form-item>
        <el-form-item label="模板附件上传">
          <div class="attach-list">
            <div v-for="(f, idx) in templateForm.attachments" :key="'att-' + idx" class="attach-row">
              <span class="attach-name">{{ f.name }}</span>
              <el-button type="danger" link @click="removeAttachment(idx)">删除附件</el-button>
            </div>
            <el-upload
              class="attach-uploader"
              action="#"
              :show-file-list="false"
              :auto-upload="false"
              :on-change="handleAttachmentChange"
            >
              <el-button size="small">选择文件</el-button>
            </el-upload>
          </div>
        </el-form-item>
        <el-form-item label="模板描述">
          <el-input v-model="templateForm.description" type="textarea" :rows="3" placeholder="请输入模板描述（可选）" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="saveAsTemplateDialog = false">取消</el-button>
        <el-button type="primary" @click="saveAsTemplate">确认保存</el-button>
      </template>
    </el-dialog>
    </div>
  </div>
</template>
<script lang="ts" setup>
import { computed, watch, ref } from "vue";
import { useRouter } from "vue-router";
import { RightStates, ElementNames } from "@/views/design/types/elements";
import { storeToRefs } from "pinia";
import { useMainStore } from "@/views/design/store/modules/main";
import { useTemplatesStore } from "@/views/design/store/modules/template";
import CanvasStylePanel from "./CanvasStylePanel/index.vue";
import ElemnetStylePanel from "./ElementStylePanel/index.vue";
import EffectStylePanel from "./EffectStylePanel/index.vue";
import LayerStylePanel from "./LayerStylePanel/index.vue";
import EventPanel from "./EventPanel/index.vue";
import PageEventPanel from "./EventPanel/PageEventPanel.vue";
import useI18n from "@/views/design/hooks/useI18n";
import useCanvas from "@/views/design/views/Canvas/useCanvas";
import { ElMessage } from "element-plus";
import { Delete, Plus } from "@element-plus/icons-vue";
import { propertiesToInclude } from "@/views/design/configs/canvas";
// 20260109-另存为模板功能：打开对话框并填充当前编辑模板数据
import { saveUserTemplate } from "@/views/design/api/userTemplate";
import { isBizSuccess, bizErrorMessage } from "@/views/design/utils/apiResponse";
import {
  TEMPLATE_BUSINESS_CATEGORIES,
  DEFAULT_TEMPLATE_CATEGORY,
  normalizeTemplateCategory,
} from "@/views/design/configs/templateCategories";
import type { UserTemplateAttachment } from "@/views/design/utils/userTemplateExtra";
import {
  parseUserTemplateExtra,
  serializeUserTemplateExtra,
} from "@/views/design/utils/userTemplateExtra";
const { t } = useI18n();
const router = useRouter();

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject, rightState } = storeToRefs(mainStore);
const exportFileDialog = ref(false)
const isCollapsed = ref(false)
const saveAsTemplateDialog = ref(false)
const templateForm = ref({
  name: '',
  description: '',
  cover: '',
  category: DEFAULT_TEMPLATE_CATEGORY,
  isPublic: '0',
  introImages: [] as string[],
  brief: '',
  attachments: [] as UserTemplateAttachment[],
})

const USER_TEMPLATES_KEY = 'yft_user_templates'

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
}

// 打开另存为模板对话框，填充当前编辑模板数据
const openSaveAsTemplate = () => {
  const currentTemplate = templatesStore.currentTemplate
  const snap = templatesStore.editingUserTemplateSnapshot
  const extra = parseUserTemplateExtra(snap?.extraJson)
  templateForm.value = {
    name: currentTemplate?.name || '另存为模板',
    description: snap?.description ?? '',
    cover: snap?.preview ?? '',
    category: normalizeTemplateCategory(snap?.category),
    isPublic: snap?.isPublic === '1' ? '1' : '0',
    introImages: [...extra.introImages],
    brief: extra.brief || '',
    attachments: [...extra.attachments],
  }
  saveAsTemplateDialog.value = true
}

// 处理封面上传，等比压缩为 400x300 后转为 base64
const handleCoverChange = (file: any) => {
  const reader = new FileReader()
  reader.onload = (e) => {
    // 将图片等比压缩绘制到 canvas 后转为 base64
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      const maxWidth = 400
      const maxHeight = 300
      let width = img.width
      let height = img.height
      
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height)
        width *= ratio
        height *= ratio
      }
      
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(img, 0, 0, width, height)
      templateForm.value.cover = canvas.toDataURL('image/jpeg', 0.8)
    }
    img.src = e.target?.result as string
  }
  reader.readAsDataURL(file.raw)
}

const compressImageFile = (dataUrl: string, maxW: number, maxH: number, quality: number) =>
  new Promise<string>((resolve) => {
    const img = new Image()
    img.onload = () => {
      let width = img.width
      let height = img.height
      if (width > maxW || height > maxH) {
        const ratio = Math.min(maxW / width, maxH / height)
        width *= ratio
        height *= ratio
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d')
      ctx?.drawImage(img, 0, 0, width, height)
      resolve(canvas.toDataURL('image/jpeg', quality))
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })

const handleIntroImageChange = async (file: any) => {
  if (templateForm.value.introImages.length >= 3) {
    ElMessage.warning('最多上传3张介绍图')
    return
  }
  const reader = new FileReader()
  reader.onload = async (e) => {
    const raw = e.target?.result as string
    const compressed = await compressImageFile(raw, 720, 480, 0.82)
    templateForm.value.introImages.push(compressed)
  }
  reader.readAsDataURL(file.raw)
}

const removeIntroImage = (idx: number) => {
  templateForm.value.introImages.splice(idx, 1)
}

const handleAttachmentChange = (file: any) => {
  const raw = file.raw as File
  if (!raw) return
  if (raw.size > 12 * 1024 * 1024) {
    ElMessage.warning('单个附件建议不超过 12MB')
    return
  }
  const reader = new FileReader()
  reader.onload = () => {
    templateForm.value.attachments.push({
      name: raw.name,
      data: reader.result as string,
    })
  }
  reader.readAsDataURL(raw)
}

const removeAttachment = (idx: number) => {
  templateForm.value.attachments.splice(idx, 1)
}

// 另存为模板 - 20260109-保存模板数据到后端 API
const saveAsTemplate = async () => {
  if (!templateForm.value.name.trim()) {
    ElMessage.warning('请输入模板名称')
    return
  }

  try {
    // 保存当前画布数据到 store
    templatesStore.saveCurrentCanvas()

    // 获取当前模板数据（优先从模板树中查找已存在的模板）
    let template = templatesStore.currentTemplate
    if (templatesStore.templateId) {
      const findTemplate = (list: any[]): any => {
        for (const item of list) {
          if (item.id === templatesStore.templateId) return item
          if (item.children?.length > 0) {
            const found = findTemplate(item.children)
            if (found) return found
          }
        }
        return null
      }
      const foundTemplate = findTemplate(templatesStore.templates)
      if (foundTemplate) template = foundTemplate
    }
    
    if (!template) {
      ElMessage.error('未找到模板数据')
      return
    }
    
    // 获取封面图：优先使用用户上传的封面图，否则从画布生成缩略图
    let previewImage = templateForm.value.cover
    if (!previewImage) {
      const [canvas] = useCanvas()
      if (canvas) {
        try {
          previewImage = canvas.toDataURL({
            format: 'jpeg',
            quality: 0.5,
            multiplier: 0.3
          })
        } catch (e) {
          console.warn('图片预览失败，请检查网络连接', e)
        }
      }
    }
    
    // 构建模板数据对象，包含版本、ID、名称、画布对象、尺寸等信息
    const templateData = {
      version: template.version || '6.0.0-beta12',
      id: template.id,
      name: templateForm.value.name.trim(),
      objects: template.objects || [],
      background: template.background || 'rgba(255,255,255,0)',
      width: template.width || 1920,
      height: template.height || 1080,
      pageEvents: template.pageEvents || []
    }
    
    const extraJson = serializeUserTemplateExtra({
      introImages: templateForm.value.introImages,
      brief: templateForm.value.brief.trim(),
      attachments: templateForm.value.attachments,
    })

    // 20260109-保存模板：调用 saveUserTemplate API 保存到后端
    const response = await saveUserTemplate({
      id: templatesStore.editingUserTemplateId || undefined,
      name: templateForm.value.name.trim(),
      description: templateForm.value.description.trim(),
      preview: previewImage || '',
      data: JSON.stringify(templateData),
      isPublic: templateForm.value.isPublic,
      category: templateForm.value.category,
      extraJson,
    })
    
    if (isBizSuccess(response)) {
      if (templatesStore.editingUserTemplateId) {
        templatesStore.editingUserTemplateSnapshot = {
          category: templateForm.value.category,
          isPublic: templateForm.value.isPublic,
          preview: previewImage || '',
          description: templateForm.value.description.trim(),
          extraJson,
        }
      }
      saveAsTemplateDialog.value = false
      ElMessage.success(response.message || '模板保存成功')
    } else {
      ElMessage.error('保存模板失败: ' + bizErrorMessage(response))
    }
  } catch (error: any) {
    console.error('保存模板失败，保存画布数据出错:', error)
    ElMessage.error('保存模板失败: ' + (error.message || '未知错误'))
  }
}

const exportFileHide = () => {
  exportFileDialog.value = false
}

const exportFileHandle = () => {
  exportFileDialog.value = false
}

const exportFile = () => {
  exportFileDialog.value = true
}

// 20260109-保存到本地：持久化当前编辑的画布数据到后端（用于自动保存）
// 20260811-陈伟华-修复：成功消息必须来自后端返回，不允许前端自己单方显示成功。
const saveToLocal = async () => {
  try {
    console.log('[Editor] 保存画布数据到服务器, editingUserTemplateId:', templatesStore.editingUserTemplateId)
    const ok = await templatesStore.persistEditorToServer()
    if (ok) {
      ElMessage.success('画布保存成功')
    }
    // 失败时 persistEditorToServer / saveCurrentPageToServer 内部已弹 ElMessage.error
  } catch (error: any) {
    console.error('画布保存失败，请稍后重试:', error)
    ElMessage.error('画布保存失败: ' + (error.message || '请稍后重试'))
  }
}

// 预览：将当前画布数据保存到 sessionStorage，然后打开预览页面
const openPreview = async () => {
  try {
    // 1. 先将画布数据保存到服务器，获取最新数据后再生成预览图
    // 20260811-陈伟华-修复：用 boolean 决定是否走兜底，保存失败时不再"假装成功"。
    try {
      const ok = await templatesStore.persistEditorToServer()
      if (!ok) {
        // persistEditorToServer 内部已 ElMessage.error；预览仍允许继续（用内存数据），
        // 但用户看到错误后可以选择取消。
        console.warn('[Editor] 预览前保存画布到后端失败，使用内存数据继续预览')
        templatesStore.saveCurrentCanvas()
      }
    } catch (persistErr) {
      console.warn('[Editor] 预览失败，保存画布数据出错:', persistErr)
      templatesStore.saveCurrentCanvas()
    }

    // 2. 获取当前模板数据
    let template = templatesStore.currentTemplate

    if (templatesStore.templateId) {
      const findTemplate = (list: any[]): any => {
        for (const item of list) {
          if (item.id === templatesStore.templateId) {
            return item
          }
          if (item.children && item.children.length > 0) {
            const found = findTemplate(item.children)
            if (found) return found
          }
        }
        return null
      }
      const foundTemplate = findTemplate(templatesStore.templates)
      if (foundTemplate) {
        template = foundTemplate
      }
    }

    if (!template) {
      ElMessage.error('未找到模板数据')
      return
    }

    const display = template.previewDisplayMode === 'autoScale' ? 'autoScale' : 'original'
    const previewTemplateId = template.id || templatesStore.editingUserTemplateId || 'local'

    // 20260329-将当前画布数据保存到 sessionStorage，用于预览
    const snapshotKey = `design_preview_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`
    const templateData = {
      version: template.version || '6.0.0-beta12',
      objects: JSON.parse(JSON.stringify(template.objects ?? [])),
      background: template.background ?? 'rgba(255,255,255,0)',
      width: template.width,
      height: template.height,
      pageEvents: template.pageEvents ?? [],
      previewDisplayMode: display === 'autoScale' ? 'autoScale' : 'original'
    }
    try {
      sessionStorage.setItem(
        snapshotKey,
        JSON.stringify({
          templateData,
          display: display === 'autoScale' ? 'autoScale' : 'original'
        })
      )
    } catch (storageErr) {
      console.error('[Editor] 预览失败，保存画布数据出错:', storageErr)
      ElMessage.error('预览失败，请稍后重试')
      return
    }

    const { href } = router.resolve({
      path: '/design/preview',
      query: { snapshotKey, id: previewTemplateId, display }
    })
    window.open(href, '_blank')
  } catch (error) {
    console.error('预览失败，保存画布数据出错:', error)
    ElMessage.error('预览失败，请稍后重试')
  }
}

const canvasTabs = [
  { label: t("style.canvas"), value: RightStates.ELEMENT_CANVAS },
  { label: t("style.layer"), value: RightStates.ELEMENT_LAYER },
  { label: "页面事件", value: RightStates.PAGE_EVENT },
];
const styleTabs = [
  { label: t("style.style"), value: RightStates.ELEMENT_STYLE },
  { label: t("style.layer"), value: RightStates.ELEMENT_LAYER },
  { label: "元素事件", value: RightStates.ELEMENT_EVENT },
];

const setRightState = (value: RightStates) => {
  mainStore.setRightState(value);
};

const currentTabs = computed(() => {
  if (!canvasObject.value) return canvasTabs;
  if (canvasObject.value.type.toLowerCase() === ElementNames.REFERENCELINE) return canvasTabs;
  return styleTabs;
});

watch(currentTabs, () => {
  const currentTabsValue: RightStates[] = currentTabs.value.map(
    (tab) => tab.value
  );
  // 20260129-如果 currentTabsValue 不为空且不包含当前状态，则设置为第一个选项
  if (currentTabsValue.length > 0 && !currentTabsValue.includes(rightState.value)) {
    mainStore.setRightState(currentTabsValue[0]);
  }
});

const currentPanelComponent = computed(() => {
  const panelMap = {
    [RightStates.ELEMENT_CANVAS]: CanvasStylePanel,
    [RightStates.ELEMENT_STYLE]: ElemnetStylePanel,
    [RightStates.ELEMENT_EFFECT]: EffectStylePanel,
    [RightStates.ELEMENT_LAYER]: LayerStylePanel,
    [RightStates.ELEMENT_EVENT]: EventPanel,
    [RightStates.PAGE_EVENT]: PageEventPanel,
  };
  return panelMap[rightState.value as RightStates.ELEMENT_STYLE];
});
</script>


<style lang="scss" scoped>
.canvas-right-wrapper {
  position: relative;
  transition: width 0.3s ease;
  width: 260px;
  min-height: 0;
  /* 右侧栏与工作区边界投影，工作区为白色时也能区分边界 */
  box-shadow: -4px 0 10px rgba(0, 0, 0, 0.06);

  &.collapsed {
    width: 32px;
  }
}

.collapse-btn {
  position: absolute;
  left: -17px;
  top: 50%;
  transform: translateY(-50%);
  width: 16px;
  height: 88px;
  display: flex;
  align-items: center;
  justify-content: center;
  /* 20260914-chenweihua-Figma 风格：折叠钮由主题蓝胶囊改为中性白底灰边，
     弱化大面积蓝色，hover 灰底反馈 */
  background: #fff;
  border-top: 1px solid #d9d9d9;
  border-bottom: 1px solid #d9d9d9;
  border-left: 1px solid #d9d9d9;
  border-top-left-radius: 20px;
  border-bottom-left-radius: 20px;
  cursor: pointer;
  z-index: 10;
  color: #808080;
  transition:
    left 0.1s linear,
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: #f5f5f5;
    color: #333;
  }
}

.right-panel {
  width: 100%;
  height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.right-top {
  height: 40px;
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  border-bottom: 1px solid $borderColor;
}

.header-buttons {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-right: 8px;
  padding-left: 8px;
  flex-shrink: 0;
  flex-wrap: nowrap;
  width: 100%;
  box-sizing: border-box;
  
  :deep(.el-button) {
    flex: 1 1 0;
    min-width: 0;
    padding: 5px 8px;
    margin: 0;
    border-radius: 6px;
  }

  /* 20260914-chenweihua-Figma 风格：顶部按钮降噪——
     保存/下载走主蓝（primary/success 统一为主蓝），预览/另存为模板改灰边白底，
     消除红绿橙蓝四色杂乱；功能与文案不变 */
  :deep(.el-button--success),
  :deep(.el-button--primary) {
    background-color: var(--el-color-primary);
    border-color: var(--el-color-primary);
    color: #fff;

    &:hover,
    &:focus {
      background-color: var(--el-color-primary-light-3);
      border-color: var(--el-color-primary-light-3);
      color: #fff;
    }
  }

  :deep(.el-button--danger),
  :deep(.el-button--warning) {
    background-color: #fff;
    border-color: #d9d9d9;
    color: #606266;

    &:hover,
    &:focus {
      background-color: #f5f5f5;
      border-color: #c2c2c2;
      color: #333;
    }
    justify-content: center;
  }
}
.right-bottom {
  height: calc(100% - 40px);
  /* 右侧面板高度自适应，tabs + content 布局撑满剩余高度 */
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.right-tabs {
  height: 32px;
  font-size: 12px;
  flex-shrink: 0;
  display: flex;
  user-select: none;
}
.tab {
  flex: 1;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: $lightGray;
  border-bottom: 1px solid $borderColor;
  cursor: pointer;
  /* 20260914-chenweihua-Figma 风格：激活 tab 淡蓝底 + 主题蓝字，不再整条纯白，
     选中态更清晰精致 */

  &.active {
    background-color: rgba(13, 153, 255, 0.1);
    color: var(--el-color-primary);
    font-weight: 600;
    border-bottom-color: transparent;
  }

  & + .tab {
    border-left: 1px solid $borderColor;
  }
}
.right-content {
  padding: 10px 5px 10px 10px;
  font-size: 13px;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  // @include overflow-overlay();
}

// 封面上传区：点击上传按钮触发文件选择，支持预览
.cover-upload {
  .cover-preview {
    position: relative;
    width: 200px;
    height: 150px;
    border: 1px solid #dcdfe6;
    border-radius: 4px;
    overflow: hidden;
    
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    
    .cover-actions {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      opacity: 0;
      transition: opacity 0.3s;
    }
    
    &:hover .cover-actions {
      opacity: 1;
    }
  }
  
  .cover-uploader {
    width: 200px;
    height: 150px;
    
    :deep(.el-upload) {
      width: 100%;
      height: 100%;
    }
    
    .upload-trigger {
      width: 100%;
      height: 100%;
      border: 1px dashed #dcdfe6;
      border-radius: 4px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: #999;
      transition: border-color 0.3s;
      
      &:hover {
        border-color: $themeColor;
        color: $themeColor;
      }
      
      span {
        margin-top: 8px;
        font-size: 12px;
      }
    }
  }
  
  .cover-tip {
    font-size: 12px;
    color: #999;
    margin-top: 8px;
  }
}

.intro-upload-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: flex-start;
}

.intro-slot .intro-preview {
  position: relative;
  width: 120px;
  height: 90px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  overflow: hidden;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .intro-remove {
    position: absolute;
    top: 4px;
    right: 4px;
  }
}

.intro-uploader {
  .intro-trigger {
    width: 120px;
    height: 90px;
    border: 1px dashed #dcdfe6;
    border-radius: 4px;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    color: #999;
    font-size: 11px;
    text-align: center;
    padding: 4px;
    span {
      margin-top: 4px;
      line-height: 1.2;
    }
    &:hover {
      border-color: $themeColor;
      color: $themeColor;
    }
  }
  :deep(.el-upload) {
    display: block;
  }
}

.attach-list {
  width: 100%;
  .attach-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 13px;
    margin-bottom: 6px;
  }
  .attach-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 280px;
  }
}

.template-form {
  .form-row {
    display: flex;
    gap: 16px;
    .el-form-item {
      flex: 1;
      margin-bottom: 14px;
    }
  }
}
</style>
