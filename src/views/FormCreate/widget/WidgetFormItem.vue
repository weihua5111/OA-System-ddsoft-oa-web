<script setup lang="ts">
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
// 20261126-chenweihua：拦截可执行文件
import { beforeUploadGuard } from '@/utils/upload-guard';
import { openFilePreview } from '@/components/file-viewer';
const props = withDefaults(defineProps<Props>(), {
  detail: false,
  item: () => ({}),
  form: () => ({})
});

const emit = defineEmits<{
  (e: 'tinymce-field-click', fieldData: any): void;
}>();

function getFileType(filename: string): string {
  const match = filename.match(/\.([^.]+)$/);
  return match ? match[1].toLowerCase() : '';
}

interface Props {
  detail?: boolean;
  item: Record<string, any>;
  form: Record<string, any>;
}

function getEditorEnableVersion(item: Record<string, any>) {
  if (item.type === 'tyeditor') {
    return item.showVersion !== false;
  }
  return undefined;
}

function getEditorFormId(item: Record<string, any>) {
  if (item.type === 'tyeditor') {
    const urlParams = new URLSearchParams(window.location.search);
    return urlParams.get('formId') || '';
  }
  return undefined;
}

function getEditorFieldProp(item: Record<string, any>) {
  if (item.type === 'tyeditor') {
    return item.prop || 'content';
  }
  return undefined;
}

function getEditorHeightMode(item: Record<string, any>) {
  if (item.type === 'tyeditor') {
    return item.heightMode || 'auto';
  }
  return undefined;
}

function getEditorHeight(item: Record<string, any>) {
  if (item.type === 'tyeditor') {
    return item.height || 500;
  }
  return undefined;
}

function handleFieldClick(fieldData: any) {
  emit('tinymce-field-click', fieldData);
}

function getComponent(type: string, component?: string) {
  const KEY_COMPONENT_NAME = 'fc-';
  let result = 'input';

  if (component) {
    return component;
  }

  switch (type) {
    case 'select':
      result = 'select';
      break;
    case 'radio':
    case 'showHidden':
      result = 'radio';
      break;
    case 'checkbox':
      result = 'checkbox';
      break;
    case 'time':
    case 'timerange':
      result = 'time';
      break;
    case 'dates':
    case 'date':
    case 'datetime':
    case 'datetimerange':
    case 'daterange':
    case 'week':
    case 'month':
    case 'year':
      result = 'date';
      break;
    case 'cascader':
      result = 'cascader';
      break;
    case 'number':
      result = 'input-number';
      break;
    case 'password':
      result = 'input';
      break;
    case 'switch':
      result = 'switch';
      break;
    case 'rate':
      result = 'rate';
      break;
    case 'upload':
      result = 'upload';
      break;
    case 'slider':
      result = 'slider';
      break;
    case 'dynamic':
      result = 'dynamic';
      break;
    case 'icon-select':
      result = 'icon-select';
      break;
    case 'color':
      result = 'color';
      break;
    case 'article':
      result = 'article';
      break;
    case 'tyeditor':
      return 'FcTyeditor';
    // 20261019-安全整改：richTextEditor 为新字段类型键；ckeditor 保留兼容存量表单 JSON。
    // 原 'FcCkeditor'（CKEditor 5 Decoupled）已删除，原因 SEC-16-04（GPL 双授权）/ SEC-12-06（粘贴型 XSS）。
    case 'richTextEditor':
    case 'ckeditor':
      return 'FcRichTextEditor';
    case 'tiptap':
      return 'FcTiptap';
    case 'umoEditor':
      return 'FcUmoEditor';
    case 'ueditor':
      return 'FcUeditor';
    default:
      result = 'input';
  }

  return KEY_COMPONENT_NAME + result;
}

function getPlaceholder(item: Record<string, any>) {
  if (item.placeholder) return item.placeholder;

  const label = item.label;
  const selectTypes = ['select', 'checkbox', 'radio', 'tree', 'color', 'date', 'time', 'userSelector', 'deptSelector'];

  if (selectTypes.includes(item.type)) {
    return `请选择${label}`;
  }
  return `请输入${label}`;
}

function uploadBefore(file: File, done: () => void, loading: () => void, column: Record<string, any>) {
  if (['exe', 'js'].includes(getFileType(file.name))) {
    loading();
  } else {
    done();
  }
}

function uploadPreview(file: Record<string, any>, column: Record<string, any>, done: () => void) {
  if (['jpg', 'jpeg', 'png', 'gif'].includes(getFileType(file.name))) {
    done();
  } else {
    openFilePreview({
      fileName: file.name || file.fileName || '文件',
      fileHref: file.url || file.fileHref || '',
      fileSize: file.size ?? file.fileSize ?? null
    });
  }
}
</script>

<template>
  <component
    :is="getComponent(item.type, item.component)"
    :action="item.action"
    :before-upload="item.type === 'upload' ? beforeUploadGuard : undefined"
    :append="item.append"
    :accordion="item.accordion"
    :typeslot="item.typeslot"
    :append-click="item.appendClick"
    :border="item.border"
    :change="item.change"
    :checked="item.checked"
    :clearable="item.clearable"
    :change-on-select="item.changeOnSelect"
    :click="item.click"
    :on-remove="item.onRemove"
    :show-word-limit="item.showWordLimit"
    :item="item"
    :column="item"
    :colors="item.colors"
    :canvas-option="item.canvasOption"
    :controls-position="item.controlsPosition"
    :data-type="item.dataType"
    :default-expand-all="item.defaultExpandAll"
    :default-time="item.defaultTime"
    :dic="item.dicData"
    :dic-url="item.dicUrl"
    :dic-method="item.dicMethod"
    :dic-query="item.dicQuery"
    :disabled="item.disabled"
    :drag="item.drag"
    :end-placeholder="item.endPlaceholder"
    :expand-trigger="item.expandTrigger"
    :filter="item.filter"
    :blur="item.blur"
    :focus="item.focus"
    :tpyeformat="item.tpyeformat"
    :filesize="item.filesize"
    :filterable="item.filterable"
    v-model="form[item.prop]"
    :format="item.format"
    :format-tooltip="item.formatTooltip"
    :icon-classes="item.iconClasses"
    :label="item.label"
    :limit="item.limit"
    :list-type="item.listType"
    :load-text="item.loadText"
    :min="item.min"
    :max="item.max"
    :minlength="item.minlength"
    :maxlength="item.maxlength"
    :min-rows="item.minRows"
    :max-rows="item.maxRows"
    :multiple="item.multiple"
    :node-click="item.nodeClick"
    :options="item.options"
    :oss="item.oss"
    :parent="item.parent"
    :picker-options="item.pickerOptions"
    :placeholder="getPlaceholder(item)"
    :precision="item.precision"
    :prefix-icon="item.prefixIcon"
    :prepend="item.prepend"
    :prepend-click="item.prependClick"
    :prop="item.prop"
    :props="item.props"
    :props-http="item.propsHttp"
    :range="item.range"
    :icon-list="item.iconList"
    :check-strictly="item.checkStrictly"
    :separator="item.separator"
    :show-file-list="item.showFileList"
    :show-input="item.showInput"
    :show-stops="item.showStops"
    :show-all-levels="item.showAllLevels"
    :show-text="item.showText"
    :size="item.size || 'small'"
    :start-placeholder="item.startPlaceholder"
    :step="item.step"
    :suffix-icon="item.suffixIcon"
    :texts="item.texts"
    :tip="item.tip"
    :type="item.type"
    :accept="item.accept"
    :tags="item.tags"
    :value-format="item.valueFormat"
    :void-icon-class="item.voidIconClass"
    :remote="item.remote"
    :autocomplete="item.autocomplete"
    :value="form[item.prop]"
    :allow-create="item.allowCreate"
    :default-first-option="item.defaultFirstOption"
    :content-position="item.params ? item.params.contentPosition : ''"
    :upload-before="uploadBefore"
    :upload-preview="uploadPreview"
    :class="!detail ? '' : 'fc--detail'"
    :popper-append-to-body="false"
    :enable-version="getEditorEnableVersion(item)"
    :form-id="getEditorFormId(item)"
    :field-prop="getEditorFieldProp(item)"
    :height-mode="getEditorHeightMode(item)"
    :height="getEditorHeight(item)"
    @field-click="handleFieldClick"
  >
    <span v-html="sanitizeRichTextHtml(item.params ? item.params.html : '')"></span>
  </component>
</template>

<style lang="scss" scoped>
// 20261030-迁移：@import 已被 Dart Sass 弃用（3.0 起移除），改用 @use ... as *，输出 CSS 不变。
@use '../index.scss' as *;
</style>
