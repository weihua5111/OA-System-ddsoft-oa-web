<script setup lang="ts">
import { computed, ref } from 'vue';
import { ElMessage, type UploadFile } from 'element-plus';
import { UploadFilled } from '@element-plus/icons-vue';
import { openFilePreview } from '@/components/file-viewer';
import { type FormCreateFileInfo, createElUploadRequest } from '../form-create-upload';
import ScanUploadEntry from '../scan-upload/ScanUploadEntry.vue';
import type { ScanUploadedFile } from '../scan-upload/api';

interface Column {
  type?: string;
  label?: string;
  /** 该渲染器只承载带字段名的列；容器型列由外层处理 */
  prop: string;
  placeholder?: string;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  rules?: any[];
  dicData?: any[];
  dicUrl?: string;
  dicMethod?: string;
  valueDefault?: any;
  multiple?: boolean;
  clearable?: boolean;
  filterable?: boolean;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  controls?: boolean;
  showWordLimit?: boolean;
  minRows?: number;
  maxlength?: number;
  prefix?: string;
  suffix?: string;
  password?: boolean;
  dateType?: string;
  format?: string;
  valueFormat?: string;
  activeText?: string;
  inactiveText?: string;
  showInput?: boolean;
  drag?: boolean;
  showFileList?: boolean;
  accept?: string;
  limit?: number;
  action?: string;
  tip?: string;
  checkStrictly?: boolean;
  collapseTags?: boolean;
  props?: Record<string, any>;
  children?: any;
  [key: string]: any;
}

interface Props {
  column: Column;
  formData: Record<string, any>;
  readonly?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  readonly: false
});

const emit = defineEmits<{
  (e: 'change', value: any, column: Column): void;
  (e: 'blur', event: Event, column: Column): void;
  (e: 'focus', event: Event, column: Column): void;
  (e: 'user-selector', column: Column): void;
  (e: 'dept-selector', column: Column): void;
}>();

// 计算属性：是否隐藏
const isHidden = computed(() => {
  return props.column.display === false || props.column.hide === true;
});

// 计算属性：是否禁用
const isDisabled = computed(() => {
  return props.readonly || props.column.disabled === true;
});

// 获取占位符
function getPlaceholder() {
  if (props.column.placeholder) {
    return props.column.placeholder;
  }
  const label = props.column.label || '';
  const inputTypes = ['input', 'textarea', 'ueditor', 'ckeditor', 'richTextEditor'];
  if (inputTypes.includes(props.column.type || '')) {
    return `请输入${label}`;
  }
  return `请选择${label}`;
}

// 获取表单验证规则
function getRules() {
  const rules = [];

  // 必填验证
  if (props.column.required) {
    rules.push({
      required: true,
      message: `请${props.column.type === 'select' || props.column.type === 'radio' || props.column.type === 'checkbox' ? '选择' : '输入'}${props.column.label}`,
      trigger: ['blur', 'change']
    });
  }

  // 自定义规则
  if (props.column.rules && Array.isArray(props.column.rules)) {
    rules.push(...props.column.rules);
  }

  return rules.length > 0 ? rules : null;
}

// 获取表单项类名
function getFormItemClass() {
  const classes = [];
  if (isHidden.value) {
    classes.push('is-hidden');
  }
  if (props.column.showBorder === false) {
    classes.push('no-border');
  }
  // 20261215-chenweihua：扫码上传开启时，内容区改成弹性行，让「扫码上传」与上传按钮同一行
  if (props.column.type === 'upload' && props.column.scanUpload === true && !isDisabled.value) {
    classes.push('fc-scan-row');
  }
  return classes.join(' ');
}

// 获取表单项样式
function getFormItemStyle() {
  const style: Record<string, string> = {};
  // 栅格宽度
  if (props.column.span) {
    style.flex = `0 0 ${(props.column.span / 24) * 100}%`;
    style.maxWidth = `${(props.column.span / 24) * 100}%`;
  }
  return style;
}

// 获取字典选项
function getDicOptions() {
  // 如果有字典数据
  if (props.column.dicData && Array.isArray(props.column.dicData)) {
    return props.column.dicData.map(item => {
      if (typeof item === 'object') {
        return {
          label: item[props.column.props?.label || 'label'] || item.label,
          value: item[props.column.props?.value || 'value'] || item.value
        };
      }
      return { label: item, value: item };
    });
  }
  return [];
}

// 20261109-chenweihua-原 savePreview 的 uploadBefore 挂在已失效的 fapi formRef 上，实际从未生效；
// 统一上传入口收敛到这里后，可执行文件拦截才真正起作用。
const FORBIDDEN_FILE_TYPES = ['exe', 'js', 'bat', 'cmd', 'sh'];

// 处理上传前
function handleUploadBefore(file: File) {
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (FORBIDDEN_FILE_TYPES.includes(ext)) {
    ElMessage.error(`禁止上传此类型的文件：${ext}`);
    return false;
  }
  // 文件大小限制
  if (props.column.filesize) {
    const isLtSize = file.size / 1024 / 1024 < props.column.filesize;
    if (!isLtSize) {
      ElMessage.error(`文件大小不能超过 ${props.column.filesize}MB`);
      return false;
    }
  }
  // 文件类型限制
  if (props.column.accept) {
    const acceptTypes = props.column.accept.split(',').map(t => t.trim());
    const fileType = file.name.split('.').pop()?.toLowerCase();
    const isValidType = acceptTypes.some(type => {
      if (type.startsWith('.')) {
        return file.name.toLowerCase().endsWith(type.toLowerCase());
      }
      return file.type.includes(type) || fileType === type.toLowerCase();
    });
    if (!isValidType) {
      ElMessage.error(`不支持的文件类型: ${props.column.accept}`);
      return false;
    }
  }
  return true;
}

const handleUploadRequest = createElUploadRequest();

/**
 * 20261109-chenweihua-ElUpload 的 v-model:file-list 已经维护列表，这里只把统一上传返回的
 * fileHref 写回文件项，让入库、预览、下载共用同一个相对路径口径（旧实现还会重复 push 一条）。
 */
function handleUploadSuccess(info: FormCreateFileInfo, file: UploadFile) {
  file.name = info.fileName;
  file.url = info.fileHref;
  Object.assign(file, { fileHref: info.fileHref, fileSize: info.fileSize });
  ElMessage.success('上传成功');
}

// 处理上传失败
function handleUploadError(error: Error) {
  ElMessage.error(`上传失败: ${error.message}`);
}

/**
 * 20261215-chenweihua：扫码上传收到的文件并入 v-model:file-list 绑定的同一个数组，
 * 口径与本地上传成功完全一致（name + url=fileHref + fileHref/fileSize），入库、预览、下载共用。
 */
function handleScanReceived(files: ScanUploadedFile[]) {
  const current = props.formData[props.column.prop];
  const list: any[] = Array.isArray(current) ? [...current] : current ? [current] : [];
  files.forEach((item, index) => {
    list.push({
      uid: Date.now() + index,
      name: item.fileName,
      url: item.fileHref,
      fileHref: item.fileHref,
      size: item.fileSize,
      fileSize: item.fileSize,
      status: 'success'
    });
  });
  props.formData[props.column.prop] = list;
  ElMessage.success(`已收到 ${files.length} 个文件`);
  handleChange(list, props.column);
}

// 处理上传预览
function handleUploadPreview(file: any) {
  openFilePreview({
    fileName: file.name || file.fileName || '文件',
    fileHref: file.fileHref || file.url || '',
    fileSize: file.size ?? file.fileSize ?? null
  });
}

// 处理上传删除
function handleUploadRemove(file: any, fileList: any[]) {
  props.formData[props.column.prop] = fileList;
}

// 打开用户选择器
function openUserSelector(column: Column) {
  emit('user-selector', column);
}

// 打开部门选择器
function openDeptSelector(column: Column) {
  emit('dept-selector', column);
}

// 值变化处理（第二参在不同控件下为 Event / number 等，模板绑定处按 any 收敛，运行时不使用）
function handleChange(value: any, _column?: any) {
  emit('change', value, props.column);
}

// 失去焦点处理
function handleBlur(event: Event) {
  emit('blur', event, props.column);
}

// 获取焦点处理
function handleFocus(event: Event) {
  emit('focus', event, props.column);
}
</script>

<template>
  <ElFormItem
    v-if="!isHidden"
    :label="column.label"
    :prop="column.prop"
    :rules="getRules() as any"
    :class="getFormItemClass()"
    :style="getFormItemStyle()"
  >
    <!-- 输入框 -->
    <ElInput
      v-if="column.type === 'input' || !column.type"
      v-model="formData[column.prop]"
      :type="column.password ? 'password' : 'text'"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :clearable="column.clearable !== false"
      :readonly="column.readonly"
      @change="handleChange"
      @blur="handleBlur"
      @focus="handleFocus"
    >
      <template v-if="column.prefix" #prefix>{{ column.prefix }}</template>
      <template v-if="column.suffix" #suffix>{{ column.suffix }}</template>
    </ElInput>

    <!-- 文本域 -->
    <ElInput
      v-else-if="column.type === 'textarea'"
      v-model="formData[column.prop]"
      type="textarea"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :rows="column.minRows || 3"
      :maxlength="column.maxlength"
      :show-word-limit="column.showWordLimit"
      :readonly="column.readonly"
      @change="handleChange"
    />

    <!-- 数字输入 -->
    <ElInputNumber
      v-else-if="column.type === 'number'"
      v-model="formData[column.prop]"
      :min="column.min"
      :max="column.max"
      :step="column.step || 1"
      :precision="column.precision"
      :disabled="isDisabled"
      :controls="column.controls !== false"
      @change="handleChange"
    />

    <!-- 下拉选择 -->
    <ElSelect
      v-else-if="column.type === 'select'"
      v-model="formData[column.prop]"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :clearable="column.clearable !== false"
      :filterable="column.filterable"
      :multiple="column.multiple"
      :collapse-tags="column.collapseTags"
      @change="handleChange"
    >
      <ElOption v-for="opt in getDicOptions()" :key="opt.value" :label="opt.label" :value="opt.value" />
    </ElSelect>

    <!-- 单选框 -->
    <ElRadioGroup
      v-else-if="column.type === 'radio'"
      v-model="formData[column.prop]"
      :disabled="isDisabled"
      @change="handleChange"
    >
      <ElRadio v-for="opt in getDicOptions()" :key="opt.value" :label="opt.value">{{ opt.label }}</ElRadio>
    </ElRadioGroup>

    <!-- 多选框 -->
    <ElCheckboxGroup
      v-else-if="column.type === 'checkbox'"
      v-model="formData[column.prop]"
      :disabled="isDisabled"
      @change="handleChange"
    >
      <ElCheckbox v-for="opt in getDicOptions()" :key="opt.value" :label="opt.value">{{ opt.label }}</ElCheckbox>
    </ElCheckboxGroup>

    <!-- 日期选择 -->
    <ElDatePicker
      v-else-if="column.type === 'date'"
      v-model="formData[column.prop]"
      :type="(column.dateType || 'date') as any"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :format="column.format || 'YYYY-MM-DD'"
      :value-format="column.valueFormat || 'YYYY-MM-DD'"
      :readonly="column.readonly"
      @change="handleChange"
    />

    <!-- 日期时间选择 -->
    <ElDatePicker
      v-else-if="column.type === 'datetime'"
      v-model="formData[column.prop]"
      type="datetime"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :format="column.format || 'YYYY-MM-DD HH:mm:ss'"
      :value-format="column.valueFormat || 'YYYY-MM-DD HH:mm:ss'"
      @change="handleChange"
    />

    <!-- 日期范围 -->
    <ElDatePicker
      v-else-if="column.type === 'daterange'"
      v-model="formData[column.prop]"
      type="daterange"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      range-separator="至"
      start-placeholder="开始日期"
      end-placeholder="结束日期"
      @change="handleChange"
    />

    <!-- 时间选择 -->
    <ElTimePicker
      v-else-if="column.type === 'time'"
      v-model="formData[column.prop]"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :format="column.format || 'HH:mm:ss'"
      :value-format="column.valueFormat || 'HH:mm:ss'"
      @change="handleChange"
    />

    <!-- 开关 -->
    <ElSwitch
      v-else-if="column.type === 'switch'"
      v-model="formData[column.prop]"
      :disabled="isDisabled"
      :active-text="column.activeText"
      :inactive-text="column.inactiveText"
      @change="handleChange"
    />

    <!-- 评分 -->
    <ElRate
      v-else-if="column.type === 'rate'"
      v-model="formData[column.prop]"
      :disabled="isDisabled"
      :max="column.max || 5"
      @change="handleChange"
    />

    <!-- 滑块 -->
    <ElSlider
      v-else-if="column.type === 'slider'"
      v-model="formData[column.prop]"
      :disabled="isDisabled"
      :min="column.min"
      :max="column.max"
      :step="column.step"
      :show-input="column.showInput"
      @change="handleChange"
    />

    <!-- 20261109-chenweihua-上传统一由 http-request 接管，规则 JSON 里的 action 不再生效 -->
    <ElUpload
      v-else-if="column.type === 'upload'"
      v-model:file-list="formData[column.prop]"
      action="#"
      :http-request="handleUploadRequest"
      :disabled="isDisabled"
      :multiple="column.multiple !== false"
      :accept="column.accept"
      :limit="column.limit"
      :drag="column.drag"
      :show-file-list="column.showFileList !== false"
      :before-upload="handleUploadBefore"
      :on-success="handleUploadSuccess"
      :on-error="handleUploadError"
      :on-preview="handleUploadPreview"
      :on-remove="handleUploadRemove"
    >
      <template v-if="column.drag">
        <ElIcon><UploadFilled /></ElIcon>
        <span>
          将文件拖到此处，或
          <em>点击上传</em>
        </span>
      </template>
      <template v-else>
        <ElButton type="primary" :disabled="isDisabled">点击上传</ElButton>
      </template>
      <template v-if="column.tip" #tip>
        <div class="el-upload__tip">{{ column.tip }}</div>
      </template>
    </ElUpload>

    <!-- 富文本编辑器（20261019-安全整改：ckeditor 已换成 richTextEditor/tiptap，CKEditor 5 因 GPL 双授权与粘贴型 XSS 删除） -->
    <div
      v-else-if="column.type === 'ueditor' || column.type === 'ckeditor' || column.type === 'richTextEditor'"
      class="rich-editor-wrapper"
    >
      <!-- 预留富文本编辑器位置 -->
      <div class="editor-placeholder">{{ formData[column.prop] || '富文本内容...' }}</div>
    </div>

    <!-- 颜色选择 -->
    <ElColorPicker
      v-else-if="column.type === 'color'"
      v-model="formData[column.prop]"
      :disabled="isDisabled"
      @change="handleChange"
    />

    <!-- 树形选择 -->
    <ElTreeSelect
      v-else-if="column.type === 'tree'"
      v-model="formData[column.prop]"
      :data="getDicOptions()"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :clearable="column.clearable !== false"
      :check-strictly="column.checkStrictly"
      :show-checkbox="column.multiple"
      @change="handleChange"
    />

    <!-- 级联选择 -->
    <ElCascader
      v-else-if="column.type === 'cascader'"
      v-model="formData[column.prop]"
      :options="getDicOptions()"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      :clearable="column.clearable !== false"
      :filterable="column.filterable"
      :props="column.props || { label: 'label', value: 'value', children: 'children' }"
      @change="handleChange"
    />

    <!-- 用户选择器 -->
    <div v-else-if="column.type === 'userSelector'" class="user-selector-wrapper">
      <ElInput
        v-model="formData[column.prop + '_name']"
        :placeholder="getPlaceholder()"
        :readonly="true"
        :disabled="isDisabled"
      >
        <template #append>
          <ElButton :disabled="isDisabled" @click="openUserSelector(column)">
            <i class="el-icon-user"></i>
          </ElButton>
        </template>
      </ElInput>
    </div>

    <!-- 部门选择器 -->
    <div v-else-if="column.type === 'deptSelector'" class="dept-selector-wrapper">
      <ElInput
        v-model="formData[column.prop + '_name']"
        :placeholder="getPlaceholder()"
        :readonly="true"
        :disabled="isDisabled"
      >
        <template #append>
          <ElButton :disabled="isDisabled" @click="openDeptSelector(column)">
            <i class="el-icon-office-building"></i>
          </ElButton>
        </template>
      </ElInput>
    </div>

    <!-- 动态子表 -->
    <div v-else-if="column.type === 'dynamic'" class="dynamic-table-wrapper">
      <slot :name="'dynamic-' + column.prop" :form-data="formData"></slot>
    </div>

    <!-- 默认输入框 -->
    <ElInput
      v-else
      v-model="formData[column.prop]"
      :placeholder="getPlaceholder()"
      :disabled="isDisabled"
      @change="handleChange"
    />

    <!--
      20261215-chenweihua：扫码上传入口（规则属性 scanUpload 为 true 才出现，默认关闭）。
      必须放在 v-if / v-else-if 链的末尾之后 —— 插在链中间会把后面的 v-else-if 全部打断。
      阅读模式 / 禁用（isDisabled）下不渲染，与本地上传入口一致。
    -->
    <ScanUploadEntry
      v-if="column.type === 'upload' && column.scanUpload === true && !isDisabled"
      :accept="column.accept"
      @received="handleScanReceived"
    />

    <!-- 提示信息 -->
    <template v-if="column.tip && column.type !== 'upload'" #label>
      <span>{{ column.label }}</span>
      <ElTooltip :content="column.tip" placement="top">
        <i class="el-icon-question" style="margin-left: 4px; cursor: pointer"></i>
      </ElTooltip>
    </template>
  </ElFormItem>
</template>

<style scoped>
.rich-editor-wrapper {
  width: 100%;
  min-height: 300px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 10px;
}

.editor-placeholder {
  color: #909399;
  font-size: 14px;
}

.dynamic-table-wrapper {
  width: 100%;
}

.user-selector-wrapper,
.dept-selector-wrapper {
  width: 100%;
}

/*
 * 20261215-chenweihua：扫码上传与本地上传同一行。
 * 左侧上传控件（含文件列表）自适应剩余宽度，右侧扫码按钮贴顶对齐，
 * 文件列表照旧排在按钮下方；窄容器放不下时允许换行，不裁掉按钮。
 */
.fc-scan-row :deep(.el-form-item__content) {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 8px;
}

.fc-scan-row :deep(.el-form-item__content) > :first-child {
  flex: 1 1 0;
  min-width: 0;
}
</style>
