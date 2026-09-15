<script lang="ts" setup>
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import { Delete, Plus } from '@element-plus/icons-vue';
import useI18n from '@/views/design/hooks/useI18n';
import useCanvas from '@/views/design/views/Canvas/useCanvas';
import { useTemplatesStore } from '@/views/design/store/modules/template';
import { useMainStore } from '@/views/design/store/modules/main';
import { ElementNames, RightStates } from '@/views/design/types/elements';
import { propertiesToInclude } from '@/views/design/configs/canvas';
// 20260109-另存为模板功能：打开对话框并填充当前编辑模板数据
import { saveUserTemplate } from '@/views/design/api/userTemplate';
import { materializeUnsafeMedia, uploadDesignAsset } from '@/views/design/api/file';
import { bizErrorMessage, isBizSuccess } from '@/views/design/utils/apiResponse';
import {
  DEFAULT_TEMPLATE_CATEGORY,
  TEMPLATE_BUSINESS_CATEGORIES,
  normalizeTemplateCategory
} from '@/views/design/configs/templateCategories';
import type { UserTemplateAttachment } from '@/views/design/utils/userTemplateExtra';
import { parseUserTemplateExtra, serializeUserTemplateExtra } from '@/views/design/utils/userTemplateExtra';
import { buildDesignPreviewHref } from '@/views/design/utils/designPreviewUrl';
import PageEventPanel from './EventPanel/PageEventPanel.vue';
import EventPanel from './EventPanel/index.vue';
import LayerStylePanel from './LayerStylePanel/index.vue';
import EffectStylePanel from './EffectStylePanel/index.vue';
import ElemnetStylePanel from './ElementStylePanel/index.vue';
import CanvasStylePanel from './CanvasStylePanel/index.vue';
const { t } = useI18n();
const router = useRouter();

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject, rightState } = storeToRefs(mainStore);
const exportFileDialog = ref(false);
const isCollapsed = ref(false);
const saveAsTemplateDialog = ref(false);
const templateForm = ref({
  name: '',
  description: '',
  cover: '',
  category: DEFAULT_TEMPLATE_CATEGORY,
  isPublic: '0',
  introImages: [] as string[],
  brief: '',
  attachments: [] as UserTemplateAttachment[]
});

const USER_TEMPLATES_KEY = 'yft_user_templates';

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value;
};

// 打开另存为模板对话框，填充当前编辑模板数据
const openSaveAsTemplate = () => {
  const currentTemplate = templatesStore.currentTemplate;
  const snap = templatesStore.editingUserTemplateSnapshot;
  const extra = parseUserTemplateExtra(snap?.extraJson);
  templateForm.value = {
    name: currentTemplate?.name || '另存为模板',
    description: snap?.description ?? '',
    cover: snap?.preview ?? '',
    category: normalizeTemplateCategory(snap?.category),
    isPublic: snap?.isPublic === '1' ? '1' : '0',
    introImages: [...extra.introImages],
    brief: extra.brief || '',
    attachments: [...extra.attachments]
  };
  saveAsTemplateDialog.value = true;
};

/** 20260914-chenweihua-压缩后的 dataURL 转 File，再走统一附件 */
async function dataUrlToJpegFile(dataUrl: string, name: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], name, { type: blob.type || 'image/jpeg' });
}

// 处理封面上传，等比压缩后上传统一附件
const handleCoverChange = (file: any) => {
  const raw = file.raw as File;
  if (!raw) return;
  const reader = new FileReader();
  reader.onload = e => {
    const img = new Image();
    img.onload = async () => {
      const canvas = document.createElement('canvas');
      const maxWidth = 400;
      const maxHeight = 300;
      let width = img.width;
      let height = img.height;
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width *= ratio;
        height *= ratio;
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      try {
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const jpg = await dataUrlToJpegFile(dataUrl, 'cover.jpg');
        templateForm.value.cover = await uploadDesignAsset(jpg);
      } catch {
        ElMessage.error('封面上传失败');
      }
    };
    img.src = e.target?.result as string;
  };
  reader.readAsDataURL(raw);
};

const compressImageFile = (dataUrl: string, maxW: number, maxH: number, quality: number) =>
  new Promise<string>(resolve => {
    const img = new Image();
    img.onload = () => {
      let width = img.width;
      let height = img.height;
      if (width > maxW || height > maxH) {
        const ratio = Math.min(maxW / width, maxH / height);
        width *= ratio;
        height *= ratio;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

const handleIntroImageChange = async (file: any) => {
  if (templateForm.value.introImages.length >= 3) {
    ElMessage.warning('最多上传3张介绍图');
    return;
  }
  const reader = new FileReader();
  reader.onload = async e => {
    const rawData = e.target?.result as string;
    const compressed = await compressImageFile(rawData, 720, 480, 0.82);
    try {
      const jpg = await dataUrlToJpegFile(compressed, 'intro.jpg');
      const url = await uploadDesignAsset(jpg);
      templateForm.value.introImages.push(url);
    } catch {
      ElMessage.error('介绍图上传失败');
    }
  };
  reader.readAsDataURL(file.raw);
};

const removeIntroImage = (idx: number) => {
  templateForm.value.introImages.splice(idx, 1);
};

const handleAttachmentChange = (file: any) => {
  const raw = file.raw as File;
  if (!raw) return;
  if (raw.size > 12 * 1024 * 1024) {
    ElMessage.warning('单个附件建议不超过 12MB');
    return;
  }
  // 20260914-chenweihua-模板附件走统一上传，不把 base64 写进 extraJson
  void uploadDesignAsset(raw)
    .then(url => {
      templateForm.value.attachments.push({
        name: raw.name,
        data: url
      });
    })
    .catch(() => {
      ElMessage.error('附件上传失败');
    });
};

const removeAttachment = (idx: number) => {
  templateForm.value.attachments.splice(idx, 1);
};

// 另存为模板 - 20260109-保存模板数据到后端 API
const saveAsTemplate = async () => {
  if (!templateForm.value.name.trim()) {
    ElMessage.warning('请输入模板名称');
    return;
  }

  try {
    // 保存当前画布数据到 store
    templatesStore.saveCurrentCanvas();

    // 获取当前模板数据（优先从模板树中查找已存在的模板）
    let template = templatesStore.currentTemplate;
    if (templatesStore.templateId) {
      const findTemplate = (list: any[]): any => {
        for (const item of list) {
          if (item.id === templatesStore.templateId) return item;
          if (item.children?.length > 0) {
            const found = findTemplate(item.children);
            if (found) return found;
          }
        }
        return null;
      };
      const foundTemplate = findTemplate(templatesStore.templates);
      if (foundTemplate) template = foundTemplate;
    }

    if (!template) {
      ElMessage.error('未找到模板数据');
      return;
    }

    // 20260914-chenweihua-封面：已上传用 URL；否则截画布后上传统一附件，禁止 preview 存 dataURL
    let previewImage = templateForm.value.cover;
    if (!previewImage) {
      const [canvas] = useCanvas();
      if (canvas) {
        try {
          const dataUrl = canvas.toDataURL({
            format: 'jpeg',
            quality: 0.5,
            multiplier: 0.3
          });
          const jpg = await dataUrlToJpegFile(dataUrl, 'template-preview.jpg');
          previewImage = await uploadDesignAsset(jpg);
        } catch (e) {
          console.warn('预览图上传失败', e);
          ElMessage.warning('预览图上传失败，将不带封面保存');
          previewImage = '';
        }
      }
    } else if (previewImage.startsWith('data:') || previewImage.startsWith('blob:')) {
      try {
        const jpg = await dataUrlToJpegFile(previewImage, 'cover.jpg');
        previewImage = await uploadDesignAsset(jpg);
        templateForm.value.cover = previewImage;
      } catch (e) {
        console.warn('封面转附件失败', e);
        ElMessage.error('封面上传失败');
        return;
      }
    }

    // 构建模板数据对象，包含版本、ID、名称、画布对象、尺寸等信息
    const templateData = {
      version: template.version || '6.0.0-beta12',
      id: template.id,
      name: templateForm.value.name.trim(),
      objects: structuredClone(template.objects || []),
      background: template.background || 'rgba(255,255,255,0)',
      width: template.width || 1920,
      height: template.height || 1080,
      pageEvents: template.pageEvents || []
    };
    // 20260914-chenweihua-另存模板前扫一遍 blob/大 data URL
    await materializeUnsafeMedia(templateData);

    const extraJson = serializeUserTemplateExtra({
      introImages: templateForm.value.introImages,
      brief: templateForm.value.brief.trim(),
      attachments: templateForm.value.attachments
    });

    // 20260109-保存模板：调用 saveUserTemplate API 保存到后端
    const response = await saveUserTemplate({
      id: templatesStore.editingUserTemplateId || undefined,
      name: templateForm.value.name.trim(),
      description: templateForm.value.description.trim(),
      preview: previewImage || '',
      data: JSON.stringify(templateData),
      isPublic: templateForm.value.isPublic,
      category: templateForm.value.category,
      extraJson
    });

    if (isBizSuccess(response)) {
      if (templatesStore.editingUserTemplateId) {
        templatesStore.editingUserTemplateSnapshot = {
          category: templateForm.value.category,
          isPublic: templateForm.value.isPublic,
          preview: previewImage || '',
          description: templateForm.value.description.trim(),
          extraJson
        };
      }
      saveAsTemplateDialog.value = false;
      ElMessage.success(response.message || '模板保存成功');
    } else {
      ElMessage.error(`保存模板失败: ${bizErrorMessage(response)}`);
    }
  } catch (error: any) {
    console.error('保存模板失败，保存画布数据出错:', error);
    ElMessage.error(`保存模板失败: ${error.message || '未知错误'}`);
  }
};

const exportFileHide = () => {
  exportFileDialog.value = false;
};

const exportFileHandle = () => {
  exportFileDialog.value = false;
};

const exportFile = () => {
  exportFileDialog.value = true;
};

// 20260109-保存到本地：持久化当前编辑的画布数据到后端（用于自动保存）
// 20260811-陈伟华-修复：成功消息必须来自后端返回，不允许前端自己单方显示成功。
const saveToLocal = async () => {
  try {
    console.log('[Editor] 保存画布数据到服务器, editingUserTemplateId:', templatesStore.editingUserTemplateId);
    const ok = await templatesStore.persistEditorToServer();
    if (ok) {
      ElMessage.success('画布保存成功');
    }
    // 失败时 persistEditorToServer / saveCurrentPageToServer 内部已弹 ElMessage.error
  } catch (error: any) {
    console.error('画布保存失败，请稍后重试:', error);
    ElMessage.error(`画布保存失败: ${error.message || '请稍后重试'}`);
  }
};

// 预览：将当前画布数据保存到 sessionStorage，然后打开预览页面
const openPreview = async () => {
  try {
    // 1. 先将画布数据保存到服务器，获取最新数据后再生成预览图
    // 20260811-陈伟华-修复：用 boolean 决定是否走兜底，保存失败时不再"假装成功"。
    try {
      const ok = await templatesStore.persistEditorToServer();
      if (!ok) {
        // persistEditorToServer 内部已 ElMessage.error；预览仍允许继续（用内存数据），
        // 但用户看到错误后可以选择取消。
        console.warn('[Editor] 预览前保存画布到后端失败，使用内存数据继续预览');
        templatesStore.saveCurrentCanvas();
      }
    } catch (persistErr) {
      console.warn('[Editor] 预览失败，保存画布数据出错:', persistErr);
      templatesStore.saveCurrentCanvas();
    }

    // 2. 获取当前模板数据
    let template = templatesStore.currentTemplate;

    if (templatesStore.templateId) {
      const findTemplate = (list: any[]): any => {
        for (const item of list) {
          if (item.id === templatesStore.templateId) {
            return item;
          }
          if (item.children && item.children.length > 0) {
            const found = findTemplate(item.children);
            if (found) return found;
          }
        }
        return null;
      };
      const foundTemplate = findTemplate(templatesStore.templates);
      if (foundTemplate) {
        template = foundTemplate;
      }
    }

    if (!template) {
      ElMessage.error('未找到模板数据');
      return;
    }

    const display = template.previewDisplayMode === 'autoScale' ? 'autoScale' : 'original';
    const previewTemplateId = template.id || templatesStore.editingUserTemplateId || 'local';

    // 20260329-将当前画布数据保存到 sessionStorage，用于预览
    const snapshotKey = `design_preview_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
    const templateData = {
      version: template.version || '6.0.0-beta12',
      objects: JSON.parse(JSON.stringify(template.objects ?? [])),
      background: template.background ?? 'rgba(255,255,255,0)',
      width: template.width,
      height: template.height,
      pageEvents: template.pageEvents ?? [],
      previewDisplayMode: display === 'autoScale' ? 'autoScale' : 'original'
    };
    try {
      sessionStorage.setItem(
        snapshotKey,
        JSON.stringify({
          templateData,
          display: display === 'autoScale' ? 'autoScale' : 'original'
        })
      );
    } catch (storageErr) {
      console.error('[Editor] 预览失败，保存画布数据出错:', storageErr);
      ElMessage.error('预览失败，请稍后重试');
      return;
    }

    const { href } = router.resolve({
      path: '/design/preview',
      query: { snapshotKey, id: previewTemplateId, display }
    });
    window.open(href, '_blank');
  } catch (error) {
    console.error('预览失败，保存画布数据出错:', error);
    ElMessage.error('预览失败，请稍后重试');
  }
};

/** 2026-09-15 chenweihua：复制当前页稳定预览链 /design/preview/{id} */
const copyPreviewLink = async () => {
  let template = templatesStore.currentTemplate;
  if (templatesStore.templateId) {
    const findTemplate = (list: any[]): any => {
      for (const item of list) {
        if (item.id === templatesStore.templateId) return item;
        if (item.children?.length) {
          const found = findTemplate(item.children);
          if (found) return found;
        }
      }
      return null;
    };
    template = findTemplate(templatesStore.templates) || template;
  }
  const id = template?.id || templatesStore.editingUserTemplateId;
  if (!id) {
    ElMessage.warning('页面尚未保存，无法复制预览链接');
    return;
  }
  try {
    await navigator.clipboard.writeText(buildDesignPreviewHref(id));
    ElMessage.success('预览链接已复制');
  } catch {
    ElMessage.error('复制失败，请手动复制');
  }
};

const canvasTabs = [
  { label: t('style.canvas'), value: RightStates.ELEMENT_CANVAS },
  { label: t('style.layer'), value: RightStates.ELEMENT_LAYER },
  { label: '页面事件', value: RightStates.PAGE_EVENT }
];
const styleTabs = [
  { label: t('style.style'), value: RightStates.ELEMENT_STYLE },
  { label: t('style.layer'), value: RightStates.ELEMENT_LAYER },
  { label: '元素事件', value: RightStates.ELEMENT_EVENT }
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
  const currentTabsValue: RightStates[] = currentTabs.value.map(tab => tab.value);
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
    [RightStates.PAGE_EVENT]: PageEventPanel
  };
  return panelMap[rightState.value as RightStates.ELEMENT_STYLE];
});
</script>

<template>
  <div class="canvas-right-wrapper" :class="{ collapsed: isCollapsed }">
    <!-- 折叠/展开右侧面板 -->
    <div
      class="collapse-btn"
      :title="isCollapsed ? '展开右侧面板' : '折叠右侧面板'"
      role="button"
      tabindex="0"
      @click="toggleCollapse"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <svg v-if="!isCollapsed" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M10 3l-5 5 5 5V3z" />
      </svg>
      <svg v-else width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M6 3l5 5-5 5V3z" />
      </svg>
    </div>

    <div v-show="!isCollapsed" class="right-panel">
      <div class="right-top">
        <div class="header-buttons">
          <!-- 20260321-陈伟华-另存为模板按钮已移至顶栏，避免溢出；20260914-chenweihua-文案精简为"存模板"（仅显示文本，功能不变） -->
          <ElButton type="danger" size="small" @click="openSaveAsTemplate">存模板</ElButton>
          <ElButton type="success" size="small" @click="saveToLocal">保存</ElButton>
          <ElButton type="warning" size="small" @click="openPreview">预览</ElButton>
          <ElButton size="small" @click="copyPreviewLink">复制预览链接</ElButton>
          <ElButton type="primary" size="small" @click="exportFile">下载</ElButton>
        </div>
      </div>
      <div class="right-bottom">
        <div class="right-tabs">
          <div
            v-for="tab in currentTabs"
            :key="tab.value"
            class="tab"
            :class="[tab.value === rightState && currentTabs.length > 1 ? 'active' : 'no-active']"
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
      <ElDialog v-model="saveAsTemplateDialog" title="另存为模板" width="680px">
        <ElForm :model="templateForm" label-width="88px" class="template-form">
          <div class="form-row">
            <ElFormItem label="模板分类">
              <ElSelect v-model="templateForm.category" placeholder="请选择模板分类" style="width: 100%">
                <ElOption v-for="c in TEMPLATE_BUSINESS_CATEGORIES" :key="c" :label="c" :value="c" />
              </ElSelect>
            </ElFormItem>
            <ElFormItem label="可见范围">
              <ElSelect v-model="templateForm.isPublic" placeholder="请选择可见范围" style="width: 100%">
                <ElOption label="个人模板" value="0" />
                <ElOption label="公开模板" value="1" />
              </ElSelect>
            </ElFormItem>
          </div>
          <div class="form-row">
            <ElFormItem label="模板名称">
              <ElInput v-model="templateForm.name" placeholder="请输入模板名称" />
            </ElFormItem>
            <ElFormItem label="模板简介">
              <ElInput v-model="templateForm.brief" placeholder="简述（可选）" />
            </ElFormItem>
          </div>
          <ElFormItem label="模板封面">
            <div class="cover-upload">
              <div v-if="templateForm.cover" class="cover-preview">
                <img :src="templateForm.cover" alt="封面预览" />
                <div class="cover-actions">
                  <ElButton type="danger" size="small" circle @click="templateForm.cover = ''">
                    <ElIcon><Delete /></ElIcon>
                  </ElButton>
                </div>
              </div>
              <ElUpload
                v-else
                class="cover-uploader"
                action="#"
                :show-file-list="false"
                :auto-upload="false"
                accept="image/*"
                :on-change="handleCoverChange"
              >
                <div class="upload-trigger">
                  <ElIcon :size="24"><Plus /></ElIcon>
                  <span>上传封面图片</span>
                </div>
              </ElUpload>
              <div class="cover-tip">建议尺寸 400x300，支持 JPG、PNG 格式</div>
            </div>
          </ElFormItem>
          <ElFormItem label="模板介绍图">
            <div class="intro-upload-row">
              <div v-for="(img, idx) in templateForm.introImages" :key="'intro-' + idx" class="intro-slot">
                <div class="intro-preview">
                  <img :src="img" alt="" />
                  <ElButton type="danger" size="small" circle class="intro-remove" @click="removeIntroImage(idx)">
                    <ElIcon><Delete /></ElIcon>
                  </ElButton>
                </div>
              </div>
              <ElUpload
                v-if="templateForm.introImages.length < 3"
                class="intro-uploader"
                action="#"
                :show-file-list="false"
                :auto-upload="false"
                accept="image/*"
                :on-change="handleIntroImageChange"
              >
                <div class="upload-trigger intro-trigger">
                  <ElIcon :size="20"><Plus /></ElIcon>
                  <span>上传模板介绍图（最多3张）</span>
                </div>
              </ElUpload>
            </div>
            <div class="cover-tip">图片建议尺寸 400x300，支持 JPG、PNG 格式</div>
          </ElFormItem>
          <ElFormItem label="模板附件上传">
            <div class="attach-list">
              <div v-for="(f, idx) in templateForm.attachments" :key="'att-' + idx" class="attach-row">
                <span class="attach-name">{{ f.name }}</span>
                <ElButton type="danger" link @click="removeAttachment(idx)">删除附件</ElButton>
              </div>
              <ElUpload
                class="attach-uploader"
                action="#"
                :show-file-list="false"
                :auto-upload="false"
                :on-change="handleAttachmentChange"
              >
                <ElButton size="small">选择文件</ElButton>
              </ElUpload>
            </div>
          </ElFormItem>
          <ElFormItem label="模板描述">
            <ElInput
              v-model="templateForm.description"
              type="textarea"
              :rows="3"
              placeholder="请输入模板描述（可选）"
            />
          </ElFormItem>
        </ElForm>
        <template #footer>
          <ElButton @click="saveAsTemplateDialog = false">取消</ElButton>
          <ElButton type="primary" @click="saveAsTemplate">确认保存</ElButton>
        </template>
      </ElDialog>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.canvas-right-wrapper {
  position: relative;
  transition: width 0.3s ease;
  width: 260px;
  min-height: 0;
  /* 20260914-chenweihua-Apple 扁平化：右侧栏边界投影柔和化——细边 + 浅投影，
     替代首轮较实的 -4px 0 10px，与左菜单层次一致 */
  box-shadow:
    -6px 0 12px rgba(0, 0, 0, 0.05),
    -1px 0 0 var(--apple-hairline);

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
  border-top: 1px solid var(--apple-hairline);
  border-bottom: 1px solid var(--apple-hairline);
  border-left: 1px solid var(--apple-hairline);
  border-top-left-radius: 20px;
  border-bottom-left-radius: 20px;
  cursor: pointer;
  z-index: 10;
  color: #808080;
  /* 20260914-chenweihua-Apple 扁平化：折叠钮加微投影浮起，hover 统一浅灰填充 */
  box-shadow: var(--apple-shadow-card);
  transition:
    left 0.1s linear,
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    background: var(--apple-fill-hover);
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
    /* 20260914-chenweihua-Apple 扁平化：按钮圆角 6px -> 8px，更圆润 */
    border-radius: 8px;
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
      /* 20260914-chenweihua-Apple 扁平化：主按钮 hover 轻浮起投影，层次更精致 */
      box-shadow: 0 2px 8px rgba(13, 153, 255, 0.28);
    }
  }

  :deep(.el-button--danger),
  :deep(.el-button--warning) {
    background-color: #fafafa;
    border-color: var(--apple-hairline);
    color: #606266;

    &:hover,
    &:focus {
      /* 20260914-chenweihua-Apple 扁平化：灰边按钮 hover 提亮，保持扁平实心 */
      background-color: #f0f0f0;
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
  transition: background-color 0.15s ease;

  &:hover {
    background-color: var(--apple-fill-hover);
  }

  &.active {
    /* 20260914-chenweihua-Apple 扁平化：激活 tab 胶囊化——8px 圆角 + 细蓝描边
       圆角，选中态更精致清晰 */
    background-color: rgba(13, 153, 255, 0.12);
    color: var(--el-color-primary);
    font-weight: 600;
    border-bottom-color: transparent;
    border-radius: 8px;
    box-shadow: inset 0 0 0 1px rgba(13, 153, 255, 0.15);
    margin: 0 4px;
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
