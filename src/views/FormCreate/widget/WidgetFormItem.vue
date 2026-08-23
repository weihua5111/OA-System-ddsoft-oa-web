<template>
  <component
    :is="getComponent(item.type, item.component)"
    :action="item.action"
    :append="item.append"
    :accordion="item.accordion"
    :typeslot="item.typeslot"
    :appendClick="item.appendClick"
    :border="item.border"
    :change="item.change"
    :checked="item.checked"
    :clearable="item.clearable"
    :changeOnSelect="item.changeOnSelect"
    :click="item.click"
    :onRemove="item.onRemove"
    :showWordLimit="item.showWordLimit"
    :item="item"
    :column="item"
    :colors="item.colors"
    :canvasOption="item.canvasOption"
    :controls-position="item.controlsPosition"
    :dataType="item.dataType"
    :defaultExpandAll="item.defaultExpandAll"
    :defaultTime="item.defaultTime"
    :dic="item.dicData"
    :dicUrl="item.dicUrl"
    :dicMethod="item.dicMethod"
    :dicQuery="item.dicQuery"
    :disabled="item.disabled"
    :drag="item.drag"
    :endPlaceholder="item.endPlaceholder"
    :expand-trigger="item.expandTrigger"
    :filter="item.filter"
    :blur="item.blur"
    :focus="item.focus"
    :tpyeformat="item.tpyeformat"
    :filesize="item.filesize"
    :filterable="item.filterable"
    :format="item.format"
    :formatTooltip="item.formatTooltip"
    :iconClasses="item.iconClasses"
    :label="item.label"
    :limit="item.limit"
    :listType="item.listType"
    :loadText="item.loadText"
    :min="item.min"
    :max="item.max"
    :minlength="item.minlength"
    :maxlength="item.maxlength"
    :minRows="item.minRows"
    :maxRows="item.maxRows"
    :multiple="item.multiple"
    :nodeClick="item.nodeClick"
    :options="item.options"
    :oss="item.oss"
    :parent="item.parent"
    :pickerOptions="item.pickerOptions"
    :placeholder="getPlaceholder(item)"
    :precision="item.precision"
    :prefixIcon="item.prefixIcon"
    :prepend="item.prepend"
    :prependClick="item.prependClick"
    :prop="item.prop"
    :props="item.props"
    :propsHttp="item.propsHttp"
    :range="item.range"
    :iconList="item.iconList"
    :checkStrictly="item.checkStrictly"
    :separator="item.separator"
    :showFileList="item.showFileList"
    :showInput="item.showInput"
    :showStops="item.showStops"
    :showAllLevels="item.showAllLevels"
    :showText="item.showText"
    :size="item.size || 'small'"
    :startPlaceholder="item.startPlaceholder"
    :step="item.step"
    :suffixIcon="item.suffixIcon"
    :texts="item.texts"
    :tip="item.tip"
    :type="item.type"
    :accept="item.accept"
    :tags="item.tags"
    :value-format="item.valueFormat"
    :voidIconClass="item.voidIconClass"
    :remote="item.remote"
    :autocomplete="item.autocomplete"
    v-model="form[item.prop]"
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
    <span v-html="item.params ? item.params.html : ''"></span>
  </component>
</template>

<script setup lang="ts">
function getFileType(filename: string): string {
  const match = filename.match(/\.([^.]+)$/);
  return match ? match[1].toLowerCase() : '';
}

interface Props {
  detail?: boolean;
  item: Record<string, any>;
  form: Record<string, any>;
}

const props = withDefaults(defineProps<Props>(), {
  detail: false,
  item: () => ({}),
  form: () => ({})
});

const emit = defineEmits<{
  (e: 'tinymce-field-click', fieldData: any): void;
}>();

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
    case 'ckeditor':
      return 'FcCkeditor';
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
    window.open(file.url, '_blank');
  }
}
</script>

<style lang="scss" scoped>
@import '../index.scss';
</style>
