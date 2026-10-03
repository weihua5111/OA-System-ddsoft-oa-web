<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import DecoupledEditor from '@ckeditor/ckeditor5-build-decoupled-document';
import '@ckeditor/ckeditor5-build-decoupled-document/build/translations/zh-cn.js';
import VersionManager from './VersionManager.vue';

const props = defineProps<{
  value?: string;
  readonly?: boolean;
  disabled?: boolean;
  placeholder?: string;
  enableVersion?: boolean;
  formId?: string;
  fieldProp?: string;
  heightMode?: string;
  height?: number;
  column?: Record<string, any>;
}>();

const emit = defineEmits<{
  (e: 'input', val: string): void;
  (e: 'change', val: string): void;
  (e: 'version-saved', version: any): void;
}>();

const toolbarRef = ref<HTMLElement>();
const editorRef = ref<HTMLElement>();
const versionManagerRef = ref<InstanceType<typeof VersionManager>>();
const text = ref(props.value || '');
const editorInstance = ref<any>(null);
const editorHeight = ref('500px');

const computedReadonly = computed(() => {
  return false;
});

const computedEnableVersion = computed(() => {
  if (props.column && props.column.showVersion !== undefined) return props.column.showVersion;
  return props.enableVersion;
});

const computedFormId = computed(() => {
  if (props.formId) return props.formId;
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('formId') || '';
});

const computedFieldProp = computed(() => {
  if (props.column && props.column.prop) return props.column.prop;
  return props.fieldProp;
});

const computedHeightMode = computed(() => {
  if (props.column && props.column.heightMode) return props.column.heightMode;
  return props.heightMode;
});

const computedHeight = computed(() => {
  if (props.column && props.column.height) return props.column.height;
  return props.height;
});

function hideParentLabel() {
  const el = (toolbarRef.value as any)?.$el || toolbarRef.value;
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

function initEditor() {
  const editorElement = editorRef.value;
  if (!editorElement) {
    console.error('20260112-陈伟华-编辑器容器未找到');
    return;
  }

  DecoupledEditor.create(editorElement, {
    language: 'zh-cn',
    placeholder: props.placeholder,
    menuBar: {
      isVisible: true
    },
    toolbar: {
      items: [
        'undo',
        'redo',
        '|',
        'bold',
        'italic',
        'underline',
        'strikethrough',
        '|',
        'alignment',
        '|',
        'numberedList',
        'bulletedList',
        '|',
        'outdent',
        'indent',
        '|',
        'fontFamily',
        'fontSize',
        '|',
        'fontColor',
        'fontBackgroundColor',
        '|',
        'link',
        'insertImage',
        'insertTable',
        '|',
        'blockQuote'
      ],
      shouldNotGroupWhenFull: true
    },
    table: {
      contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells']
    }
  })
    .then((editor: any) => {
      console.log('20260112-陈伟华-CKEditor创建成功');
      editorInstance.value = editor;

      const toolbarContainer = toolbarRef.value;
      if (toolbarContainer) {
        if (editor.ui.view.menuBarView && editor.ui.view.menuBarView.element) {
          console.log('20260112-陈伟华-挂载菜单栏');
          toolbarContainer.appendChild(editor.ui.view.menuBarView.element);
        }
        if (editor.ui.view.toolbar && editor.ui.view.toolbar.element) {
          console.log('20260112-陈伟华-挂载工具栏');
          toolbarContainer.appendChild(editor.ui.view.toolbar.element);
        }
      }

      if (text.value) {
        editor.setData(text.value);
      }

      editor.model.document.on('change:data', () => {
        const data = editor.getData();
        text.value = data;
        emit('input', data);
        emit('change', data);
      });

      if (computedEnableVersion.value) {
        addVersionButtons(toolbarContainer);
      }
    })
    .catch((error: any) => {
      console.error('20260112-陈伟华-CKEditor创建失败', error);
    });
}

function addVersionButtons(toolbarContainer: HTMLElement) {
  const toolbar = toolbarContainer.querySelector('.ck-toolbar');
  if (!toolbar) return;

  const versionButtons = document.createElement('div');
  versionButtons.className = 'version-buttons';
  versionButtons.style.cssText = 'display:flex;gap:6px;margin-left:auto;padding:0 8px;align-items:center;';

  const saveBtn = document.createElement('button');
  saveBtn.innerHTML = '保存版本';
  saveBtn.style.cssText =
    'padding:2px 8px;font-size:12px;border-radius:3px;cursor:pointer;border:1px solid #1890ff;background:#1890ff;color:#fff;white-space:nowrap;line-height:18px;';
  saveBtn.onclick = () => handleSaveVersion();

  const historyBtn = document.createElement('button');
  historyBtn.innerHTML = '版本历史';
  historyBtn.style.cssText =
    'padding:2px 8px;font-size:12px;border-radius:3px;cursor:pointer;border:1px solid #d9d9d9;background:#fff;color:#333;white-space:nowrap;line-height:18px;';
  historyBtn.onclick = () => handleShowHistory();

  versionButtons.appendChild(saveBtn);
  versionButtons.appendChild(historyBtn);

  toolbar.style.display = 'flex';
  toolbar.style.flexWrap = 'wrap';
  toolbar.appendChild(versionButtons);
}

function updateEditorHeight() {
  if (computedHeightMode.value === 'auto') {
    const el = toolbarRef.value;
    if (el) {
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      editorHeight.value = `${Math.max(300, windowHeight - rect.top - 20)}px`;
    }
  } else {
    editorHeight.value = `${computedHeight.value}px`;
  }
}

function handleResize() {
  if (computedHeightMode.value === 'auto') updateEditorHeight();
}

function getContent() {
  return text.value;
}

function setContent(content: string) {
  text.value = content;
  if (editorInstance.value) editorInstance.value.setData(content);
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
  setContent(version.fieldContent);
  ElMessage.success(`已恢复到版本 ${version.versionNo}`);
}

function handleVersionSaved(version: any) {
  emit('version-saved', version);
}

watch(
  () => props.value,
  val => {
    if (editorInstance.value && val !== text.value) {
      text.value = val || '';
      editorInstance.value.setData(text.value);
    }
  }
);

onMounted(() => {
  nextTick(() => {
    hideParentLabel();
    updateEditorHeight();
    initEditor();
  });
  if (computedHeightMode.value === 'auto') {
    window.addEventListener('resize', handleResize);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  if (editorInstance.value) {
    editorInstance.value.destroy().catch(() => {});
  }
});
</script>

<template>
  <!-- 20260105-陈伟华-ck编辑器组件，使用CKEditor 5 Document构建包，Word风格 -->
  <!-- 20260112-陈伟华-重构：使用直接创建方式，确保工具栏正确显示 -->
  <div class="fc-ckeditor" :style="{ height: editorHeight }">
    <!-- 20260112-陈伟华-工具栏容器 -->
    <div ref="toolbarRef" class="ckeditor-toolbar"></div>

    <!-- 20260112-陈伟华-编辑器容器 -->
    <div class="ckeditor-editor-wrapper">
      <div class="ckeditor-content-container">
        <div ref="editorRef" class="ckeditor-editable"></div>
      </div>
    </div>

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
/* 20260112-陈伟华-ck编辑器样式 */
.fc-ckeditor {
  width: 100%;
  display: flex;
  flex-direction: column;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  overflow: hidden;
}

/* 20260112-陈伟华-菜单栏和工具栏容器 */
.ckeditor-toolbar {
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
  display: flex;
  flex-direction: column;
}

/* 20260112-陈伟华-编辑器容器样式 */
.ckeditor-editor-wrapper {
  flex: 1;
  background: #f5f5f5;
  padding: 20px;
  overflow: auto;
  display: flex;
  justify-content: center;
}

/* 20260112-陈伟华-编辑器内容容器 */
.ckeditor-content-container {
  width: 100%;
  max-width: 1200px;
}

.ckeditor-editable {
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  border: 1px solid #e8e8e8;
  min-height: 400px;
  padding: 40px 60px;
}

/* 20260112-陈伟华-CKEditor内容样式 */
.fc-ckeditor :deep(.ck-content) {
  font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif;
  font-size: 16px;
  line-height: 1.8;
  color: #333;
  min-height: 400px;
}

/* 20260112-陈伟华-菜单栏样式 */
.fc-ckeditor :deep(.ck-menu-bar) {
  border: none !important;
  border-bottom: 1px solid #e8e8e8 !important;
  background: #fafafa !important;
}

/* 20260112-陈伟华-工具栏样式 */
.fc-ckeditor :deep(.ck-toolbar) {
  border: none !important;
  background: #fff !important;
}

/* 20260112-陈伟华-版本管理按钮容器 */
.ckeditor-toolbar .version-buttons {
  display: flex;
  gap: 8px;
  padding: 5px 10px;
  background: #fff;
  border-bottom: 1px solid #e8e8e8;
}
</style>
