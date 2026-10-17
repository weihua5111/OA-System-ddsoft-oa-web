<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import Editor from '@tinymce/tinymce-vue';
import VersionManager from './VersionManager.vue';
import 'tinymce/tinymce';
import 'tinymce/themes/silver';
import 'tinymce/icons/default';
import 'tinymce/models/dom';
import 'tinymce/plugins/advlist';
import { getSessionToken } from '@/utils/auth/tokenStore';
import 'tinymce/plugins/autolink';
import 'tinymce/plugins/lists';
import 'tinymce/plugins/link';
import 'tinymce/plugins/image';
import 'tinymce/plugins/charmap';
import 'tinymce/plugins/preview';
import 'tinymce/plugins/anchor';
import 'tinymce/plugins/searchreplace';
import 'tinymce/plugins/visualblocks';
import 'tinymce/plugins/code';
import 'tinymce/plugins/fullscreen';
import 'tinymce/plugins/insertdatetime';
import 'tinymce/plugins/media';
import 'tinymce/plugins/table';
import 'tinymce/plugins/help';
import 'tinymce/plugins/wordcount';

const props = withDefaults(
  defineProps<{
    value?: string;
    disabled?: boolean;
    placeholder?: string;
    enableVersion?: boolean;
    formId?: string;
    fieldProp?: string;
    heightMode?: string;
    height?: number;
    column?: Record<string, any>;
  }>(),
  {
    value: '',
    disabled: false,
    placeholder: '请输入内容',
    enableVersion: false,
    formId: '',
    fieldProp: 'content',
    heightMode: 'auto',
    height: 500,
    column: () => ({})
  }
);

const emit = defineEmits<{
  (e: 'input', val: string): void;
  (e: 'change', val: string): void;
  (e: 'version-saved', version: any): void;
}>();

const versionManagerRef = ref<InstanceType<typeof VersionManager>>();
const text = ref(props.value);
const editor = ref<any>(null);
const editorHeight = ref('100%');

const computedEnableVersion = computed(() => {
  if (props.column && props.column.showVersion !== undefined) {
    return props.column.showVersion;
  }
  return props.enableVersion;
});

const computedFormId = computed(() => {
  if (props.formId) {
    return props.formId;
  }
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('formId') || '';
});

const computedFieldProp = computed(() => {
  if (props.column && props.column.prop) {
    return props.column.prop;
  }
  return props.fieldProp;
});

const computedHeightMode = computed(() => {
  if (props.column && props.column.heightMode) {
    return props.column.heightMode;
  }
  return props.heightMode;
});

const computedHeight = computed(() => {
  if (props.column && props.column.height) {
    return props.column.height;
  }
  return props.height;
});

const editorConfig = reactive({
  height: '100%',
  menubar: 'file edit view insert format tools table help',
  language: 'zh_CN',
  language_url: '/tinymce/zh_CN.js',
  skin_url: '/tinymce/skins/ui/oxide',
  plugins: [
    'advlist',
    'autolink',
    'lists',
    'link',
    'image',
    'charmap',
    'preview',
    'anchor',
    'searchreplace',
    'visualblocks',
    'code',
    'fullscreen',
    'insertdatetime',
    'media',
    'table',
    'help',
    'wordcount'
  ],
  toolbar:
    'undo redo | cut copy paste | bold italic underline strikethrough | fontselect fontsizeselect formatselect | alignleft aligncenter alignright alignjustify | outdent indent | numlist bullist | forecolor backcolor removeformat | charmap | link image media table | code | preview fullscreen help',
  toolbar_mode: 'sliding',
  font_formats:
    '微软雅黑=Microsoft YaHei,Helvetica Neue,PingFang SC,sans-serif;苹果苹方=PingFang SC,Microsoft YaHei,sans-serif;宋体=simsun,serif;仿宋体=FangSong,serif;黑体=SimHei,sans-serif;Arial=arial,helvetica,sans-serif;Arial Black=arial black,avant garde;Book Antiqua=book antiqua,palatino;',
  fontsize_formats: '12px 14px 16px 18px 20px 24px 28px 32px 36px 48px 56px 72px',
  content_style: `
    body {
      font-family: 'Microsoft YaHei', 'PingFang SC', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      font-size: 16px;
      line-height: 1.8;
      padding: 40px 60px;
      color: #333;
      background: #fff;
      max-width: 1200px;
      margin: 0 auto;
      min-height: 100%;
    }
    h1 { font-size: 32px; font-weight: 700; color: #1a1a1a; margin: 24px 0 16px; }
    h2 { font-size: 28px; font-weight: 600; color: #1a1a1a; margin: 20px 0 12px; }
    h3 { font-size: 24px; font-weight: 600; color: #1a1a1a; margin: 16px 0 10px; }
    p { margin: 12px 0; }
    table { border-collapse: collapse; width: 100%; margin: 16px 0; }
    table td, table th { border: 1px solid #ddd; padding: 12px; }
    table th { background-color: #f5f5f5; font-weight: 600; }
    img { max-width: 100%; height: auto; }
  `,
  images_upload_handler: (blobInfo: any, progress: any) =>
    new Promise((resolve, reject) => {
      // 20261017-chenweihua：令牌改从内存 tokenStore 取。主链路早已不写 localStorage，
      // 旧写法（JSON.parse(localStorage.getItem('pro__Access-Token')))）一律读到 null，
      // 实际把字符串 'null' 发出去，图片上传静默失效；且绕过 axios 拦截器，缺 401 换发重试。
      const xhr = new XMLHttpRequest();
      xhr.withCredentials = false;
      xhr.open('POST', '/api/admin/FileUploadServer/uploadFile');
      xhr.setRequestHeader('userAccessToken', getSessionToken());

      xhr.upload.onprogress = (e: any) => {
        progress((e.loaded / e.total) * 100);
      };

      xhr.onload = () => {
        if (xhr.status === 403) {
          reject({ message: `HTTP Error: ${xhr.status}`, remove: true });
          return;
        }
        if (xhr.status < 200 || xhr.status >= 300) {
          reject(`HTTP Error: ${xhr.status}`);
          return;
        }
        const json = JSON.parse(xhr.responseText);
        if (!json || typeof json.data.url !== 'string') {
          reject(`Invalid JSON: ${xhr.responseText}`);
          return;
        }
        resolve(json.data.url);
      };

      xhr.onerror = () => {
        reject(`Image upload failed due to a XHR Transport error. Code: ${xhr.status}`);
      };

      const formData = new FormData();
      formData.append('file', blobInfo.blob(), blobInfo.filename());
      formData.append('direName', 'form');
      xhr.send(formData);
    }),
  branding: false,
  statusbar: true,
  elementpath: false,
  setup: (ed: any) => {
    ed.on('init', () => {
      if (computedEnableVersion.value) {
        const toolbar = ed.getContainer().querySelector('.tox-editor-header');
        if (toolbar) {
          const versionButtons = document.createElement('div');
          versionButtons.className = 'version-buttons';
          versionButtons.style.cssText =
            'display: flex; gap: 8px; margin-left: auto; padding: 0 10px; align-items: center;';

          const saveBtn = document.createElement('button');
          saveBtn.className = 'version-btn primary';
          saveBtn.innerHTML = '<i class="el-icon-folder-add"></i> 保存版本';
          saveBtn.style.cssText =
            'padding: 4px 12px; font-size: 12px; border-radius: 3px; cursor: pointer; border: 1px solid #1890ff; background: #1890ff; color: #fff; transition: all 0.3s;';
          saveBtn.onclick = () => handleSaveVersion();

          const historyBtn = document.createElement('button');
          historyBtn.className = 'version-btn';
          historyBtn.innerHTML = '<i class="el-icon-time"></i> 版本历史';
          historyBtn.style.cssText =
            'padding: 4px 12px; font-size: 12px; border-radius: 3px; cursor: pointer; border: 1px solid #d9d9d9; background: #fff; color: #333; transition: all 0.3s;';
          historyBtn.onclick = () => handleShowHistory();

          versionButtons.appendChild(saveBtn);
          versionButtons.appendChild(historyBtn);

          const menubar = toolbar.querySelector('.tox-menubar');
          if (menubar) {
            menubar.style.display = 'flex';
            menubar.style.alignItems = 'center';
            menubar.appendChild(versionButtons);
          }
        }
      }
    });
  }
});

function hideParentLabel() {
  const el = (versionManagerRef.value as any)?.$el;
  if (el) {
    const formItem = el.closest('.el-form-item');
    if (formItem) {
      const label = formItem.querySelector('.el-form-item__label');
      if (label) {
        label.style.display = 'none';
        label.style.width = '0';
        label.style.padding = '0';
      }
      const content = formItem.querySelector('.el-form-item__content');
      if (content) {
        content.style.marginLeft = '0';
      }
    }
  }
}

function updateEditorHeight() {
  try {
    nextTick(() => {
      try {
        if (computedHeightMode.value === 'auto') {
          const editorEl = (versionManagerRef.value as any)?.$el;
          if (editorEl) {
            const rect = editorEl.getBoundingClientRect();
            const windowHeight = window.innerHeight;
            const bottomPadding = 20;
            const calculatedHeight = windowHeight - rect.top - bottomPadding;
            editorHeight.value = `${Math.max(300, calculatedHeight)}px`;
          }
        } else {
          editorHeight.value = `${computedHeight.value}px`;
        }
        if (editor.value && editor.value.editorManager) {
          const editorInstance = editor.value.editorManager.get(editor.value.id);
          if (editorInstance && editorInstance.theme && typeof editorInstance.theme.resizeTo === 'function') {
            editorInstance.theme.resizeTo('100%', editorHeight.value);
          }
        }
      } catch (error) {
        // 静默处理
      }
    });
  } catch (error) {
    // 静默处理
  }
}

function handleResize() {
  try {
    if (computedHeightMode.value === 'auto') {
      updateEditorHeight();
    }
  } catch (error) {
    // 静默处理
  }
}

function handleEditorInit(event: any, ed: any) {
  editor.value = ed;
}

function getContent() {
  return text.value;
}

function setContent(content: string) {
  text.value = content;
}

function handleSaveVersion() {
  if (!text.value || text.value.trim() === '') {
    ElMessage.warning('内容为空，无法保存版本');
    return;
  }
  if (!computedFormId.value) {
    ElMessage.warning('表单ID为空，无法保存版本');
    return;
  }
  versionManagerRef.value?.showSaveDialog();
}

function handleShowHistory() {
  if (!computedFormId.value) {
    ElMessage.warning('表单ID为空，无法查看版本历史');
    return;
  }
  versionManagerRef.value?.showVersionHistory();
}

function handleRestoreVersion(version: any) {
  text.value = version.fieldContent;
  ElMessage.success(`已恢复到版本 ${version.versionNo}`);
}

function handleVersionSaved(version: any) {
  emit('version-saved', version);
}

watch(
  () => props.value,
  val => {
    text.value = val;
  }
);

watch(text, val => {
  emit('input', val);
  emit('change', val);
});

watch(
  () => computedHeightMode.value,
  val => {
    updateEditorHeight();
  },
  { immediate: true }
);

watch(
  () => computedHeight.value,
  val => {
    if (computedHeightMode.value === 'fixed') {
      updateEditorHeight();
    }
  }
);

onMounted(() => {
  nextTick(() => {
    hideParentLabel();
  });
  updateEditorHeight();
  if (computedHeightMode.value === 'auto') {
    window.addEventListener('resize', handleResize);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
});
</script>

<template>
  <!-- 20260104-陈伟华-ty编辑器组件，使用TinyMCE编辑器，Word风格 -->
  <!-- 20260105-陈伟华-添加版本管理功能 -->
  <div class="fc-tyeditor" :style="{ height: editorHeight }">
    <!-- 20260104-陈伟华-TinyMCE编辑器 -->
    <Editor v-model="text" :init="editorConfig" :disabled="disabled" api-key="no-api-key" @onInit="handleEditorInit" />

    <!-- 20260105-陈伟华-版本管理组件 -->
    <VersionManager
      v-if="computedEnableVersion"
      ref="versionManagerRef"
      :form-id="computedFormId"
      :field-prop="computedFieldProp"
      :content="text"
      @restore-version="handleRestoreVersion"
      @version-saved="handleVersionSaved"
    />
  </div>
</template>

<style scoped>
/* 20260104-陈伟华-ty编辑器样式 */
.fc-tyeditor {
  width: 100%;
}

/* 20260105-陈伟华-Word风格样式：灰色背景和内容区域白色，类似笔记模块 */
.fc-tyeditor :deep(.tox-tinymce) {
  border: none !important;
}

.fc-tyeditor :deep(.tox-editor-container) {
  display: flex !important;
  flex-direction: column !important;
}

.fc-tyeditor :deep(.tox-editor-header) {
  background: #fff !important;
  border-bottom: 1px solid #e8e8e8 !important;
}

.fc-tyeditor :deep(.tox-menubar) {
  display: flex !important;
  align-items: center !important;
}

.fc-tyeditor :deep(.tox-edit-area) {
  background: #f5f5f5 !important;
  padding: 20px !important;
  overflow: auto !important;
  display: flex !important;
  justify-content: center !important;
}

.fc-tyeditor :deep(.tox-edit-area iframe) {
  background: #fff !important;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1) !important;
  border: 1px solid #e8e8e8 !important;
  width: 100% !important;
  max-width: 1200px !important;
  display: block !important;
}

/* 20260105-陈伟华-版本管理按钮悬停效果 */
.fc-tyeditor :deep(.version-btn:hover) {
  opacity: 0.8;
}

.fc-tyeditor :deep(.version-btn.primary:hover) {
  background: #40a9ff !important;
  border-color: #40a9ff !important;
}
</style>
