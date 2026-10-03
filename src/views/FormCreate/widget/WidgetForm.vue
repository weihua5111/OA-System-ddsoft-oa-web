<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import Draggable from 'vuedraggable';
import WidgetFormItem from './WidgetFormItem.vue';
import WidgetFormTable from './WidgetFormTable.vue';
import WidgetFormGroup from './WidgetFormGroup.vue';
import WidgetFormTabs from './WidgetFormTabs.vue';
import { getColumnLabel, getColumnLabelWidth } from './index';

interface Props {
  data: Record<string, any>;
  select: Record<string, any>;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'tinymce-field-click', fieldData: any): void;
  (e: 'update:select', val: Record<string, any>): void;
}>();

const widgetFormRef = ref();
const selectWidget = ref<Record<string, any>>(props.select || {});
const form = ref<Record<string, any>>({});
const isDragOver = ref(false);
let dragEnterCounter = 0;

// 监听外部 select 变化
watch(
  () => props.select,
  val => {
    selectWidget.value = val || {};
  },
  { deep: true }
);

// 监听内部 selectWidget 变化，向上传递
watch(
  () => selectWidget.value,
  val => {
    emit('update:select', val);
    nextTick(() => applyFieldLabelPosition());
  },
  { deep: true }
);

// 监听数据变化
watch(
  () => props.data.column,
  () => {
    nextTick(() => applyFieldLabelPosition());
  },
  { deep: true }
);

watch(
  () => props.data.labelPosition,
  () => {
    nextTick(() => applyFieldLabelPosition());
  },
  { immediate: true }
);

watch(
  () => props.data.labelWidth,
  () => {
    nextTick(() => applyFieldLabelPosition());
  }
);

function getFieldLabelPosition(column: Record<string, any>) {
  return column.labelPosition || props.data.labelPosition || 'left';
}

function getRowStyle() {
  return {};
}

function getColStyle() {
  const rowGutter = props.data.rowGutter || 0;
  if (rowGutter !== 0) {
    return { marginBottom: `${rowGutter}px` };
  }
  return {};
}

function handleSelectWidget(index: number, event: Event) {
  if (event?.target) {
    const target = event.target as HTMLElement;
    const isTinymceRelated =
      target.closest('.tox-tinymce') ||
      target.closest('.mce-content-body') ||
      target.closest('.tinymce-editor') ||
      target.closest('.tinymce-edit-overlay') ||
      target.closest('.tinymce-mode-toggle') ||
      target.closest('.tinymce-overlay-hint');

    const isTiptapRelated =
      target.closest('.tiptap-editor-wrapper') ||
      target.closest('.tiptap-editor') ||
      target.closest('.tiptap-toolbar') ||
      target.closest('.ProseMirror');

    // 20260629-陈伟华-新增：Umo Editor 内部点击穿透判断
    const isUmoRelated =
      target.closest('.umo-editor-container') ||
      target.closest('.umo-toolbar') ||
      target.closest('.umo-main') ||
      target.closest('.umo-footer') ||
      target.closest('.umo-dialog');

    if (isTinymceRelated || isTiptapRelated || isUmoRelated) {
      event.stopPropagation();
      event.preventDefault();
      return;
    }
  }

  selectWidget.value = props.data.column[index];
}

function handleTableSelectUpdate(val: Record<string, any>) {
  selectWidget.value = val;
}

function handleWidgetAdd(evt: any) {
  const newIndex = evt.newIndex;
  const data = deepClone(props.data.column[newIndex]);
  if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
  delete data.icon;
  delete data.subfield;

  if (data.type == 'group') {
    props.data.group?.splice(0, 0, data);
    selectWidget.value = data;
  } else {
    delete data.column;
    props.data.column[newIndex] = { ...data };
    nextTick(() => {
      selectWidget.value = props.data.column[newIndex];
    });
  }
}

function handleWidgetDelete(index: number) {
  if (props.data.column.length - 1 === index) {
    if (index === 0) selectWidget.value = {};
    else handleSelectWidget(index - 1, new MouseEvent('click'));
  } else handleSelectWidget(index + 1, new MouseEvent('click'));

  nextTick(() => {
    props.data.column.splice(index, 1);
  });
}

function handleWidgetClone(index: number) {
  const cloneData = deepClone(props.data.column[index]);
  cloneData.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
  props.data.column.splice(index, 0, cloneData);
  nextTick(() => {
    handleSelectWidget(index + 1, new MouseEvent('click'));
  });
}

function handleTinymceFieldClick(fieldData: any) {
  emit('tinymce-field-click', fieldData);
}

// 处理原生 HTML5 拖拽
function handleDragOver(event: DragEvent) {
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'copy';
  }
}

function handleDragEnter(event: DragEvent) {
  event.preventDefault();
  dragEnterCounter++;
  isDragOver.value = true;
}

function handleDragLeave(event: DragEvent) {
  dragEnterCounter--;
  if (dragEnterCounter === 0) {
    isDragOver.value = false;
  }
}

function handleDrop(event: DragEvent) {
  event.preventDefault();
  isDragOver.value = false;
  dragEnterCounter = 0;
  console.log('[WidgetForm] handleDrop event:', event);
  console.log('[WidgetForm] dataTransfer types:', event.dataTransfer?.types);

  const data = event.dataTransfer?.getData('application/json');
  console.log('[WidgetForm] drop data:', data);

  if (data) {
    try {
      const fieldData = JSON.parse(data);
      console.log('[WidgetForm] parsed field:', fieldData);
      addFieldToColumn(fieldData);
    } catch (e) {
      console.error('[WidgetForm] Failed to parse drop data:', e);
    }
  }
}

// 添加字段到 column
function addFieldToColumn(fieldData: any) {
  const data = deepClone(fieldData);
  if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
  delete data.icon;
  delete data.subfield;

  if (data.type == 'group') {
    props.data.group?.splice(0, 0, data);
    selectWidget.value = data;
  } else {
    delete data.column;
    props.data.column.push({ ...data });
    nextTick(() => {
      selectWidget.value = props.data.column[props.data.column.length - 1];
    });
  }
}

function deepClone(obj: any) {
  return JSON.parse(JSON.stringify(obj));
}

// 应用字段级标签对齐
function applyFieldLabelPosition() {
  nextTick(() => {
    try {
      const container = widgetFormRef.value?.$el;
      if (!container) return;

      const formItems = container.querySelectorAll('.widget-form-item');
      props.data.column?.forEach((column: Record<string, any>, index: number) => {
        if (formItems[index]) {
          const formItem = formItems[index] as HTMLElement;
          const label = formItem.querySelector('.el-form-item__label') as HTMLElement;
          const content = formItem.querySelector('.el-form-item__content') as HTMLElement;

          if (label) label.style.cssText = '';
          if (content) content.style.cssText = '';

          const isUploadField = column.type === 'upload';

          if (isUploadField) {
            formItem.classList.add('upload-field');
          } else {
            formItem.classList.remove('upload-field');
          }

          const finalPosition = column.labelPosition || props.data.labelPosition || 'left';
          const labelWidth = column.labelWidth || props.data.labelWidth || 120;

          if (finalPosition === 'top') {
            formItem.style.cssText =
              'display: flex !important; flex-direction: column !important; align-items: flex-start !important;';
            if (label) {
              label.style.cssText =
                'float: none !important; display: block !important; text-align: left !important; padding-bottom: 10px !important; width: 100% !important;';
            }
            if (content) {
              content.style.cssText = 'margin-left: 0 !important; display: block !important; width: 100% !important;';
            }
            formItem.classList.remove('field-label-left', 'field-label-right');
            formItem.classList.add('field-label-top');
          } else if (finalPosition === 'left') {
            formItem.style.cssText = `display: flex !important; flex-direction: row !important; align-items: ${isUploadField ? 'flex-start' : 'center'} !important;`;
            if (label) {
              label.style.cssText = `float: none !important; text-align: left !important; width: ${labelWidth}px !important; flex-shrink: 0 !important; margin-right: 0 !important; ${isUploadField ? 'padding-top: 10px !important; line-height: 20px !important; height: auto !important;' : ''}`;
            }
            if (content) {
              content.style.cssText = 'margin-left: 0 !important; flex: 1 !important;';
            }
            formItem.classList.remove('field-label-right', 'field-label-top');
            formItem.classList.add('field-label-left');
          } else if (finalPosition === 'right') {
            formItem.style.cssText = `display: flex !important; flex-direction: row !important; align-items: ${isUploadField ? 'flex-start' : 'center'} !important;`;
            if (label) {
              label.style.cssText = `float: none !important; text-align: right !important; width: ${labelWidth}px !important; flex-shrink: 0 !important; margin-right: 0 !important; ${isUploadField ? 'padding-top: 10px !important; line-height: 1 !important;' : ''}`;
            }
            if (content) {
              content.style.cssText = 'margin-left: 0 !important; flex: 1 !important;';
            }
            formItem.classList.remove('field-label-left', 'field-label-top');
            formItem.classList.add('field-label-right');
          }
        }
      });
    } catch (e) {
      console.error('[WidgetForm] applyFieldLabelPosition error:', e);
    }
  });
}
</script>

<template>
  <div
    class="widget-form-container"
    :class="{ 'drag-over': isDragOver }"
    @dragover="handleDragOver"
    @dragenter="handleDragEnter"
    @dragleave="handleDragLeave"
    @drop="handleDrop"
  >
    <ElForm
      ref="widgetFormRef"
      :label-position="data.labelPosition || 'left'"
      :label-width="data.labelWidth ? `${data.labelWidth}px` : '100px'"
      :label-suffix="data.labelSuffix"
      :model="form"
    >
      <ElRow class="widget-form-row" :class="{ card: data.card }" :gutter="data.gutter" :style="getRowStyle()">
        <!-- 普通字段 -->
        <ElCard
          :style="{ flex: data.group?.length === 0 ? 1 : 0, display: 'flex' }"
          :body-style="{ width: '100%' }"
          :shadow="data.card ? 'always' : 'never'"
        >
          <Draggable
            class="widget-form-list"
            ghost-class="ghost"
            :list="data.column"
            :group="{ name: 'form' }"
            :animation="300"
            item-key="prop"
            @add="handleWidgetAdd"
          >
            <template #item="{ element, index }">
              <div
                v-if="element.type == 'dynamic'"
                class="widget-form-table"
                :class="{ active: selectWidget.prop == element.prop }"
                role="button"
                tabindex="0"
                @click="handleSelectWidget(index, $event)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <WidgetFormTable
                  :data="data"
                  :column="element"
                  :index="index"
                  :select="selectWidget"
                  @update:select="handleTableSelectUpdate"
                ></WidgetFormTable>
              </div>
              <ElCol
                v-else
                v-show="element.display !== false"
                :key="element.prop || index"
                :md="element.span || 12"
                :xs="24"
                :offset="element.offset || 0"
                :style="getColStyle()"
              >
                <ElFormItem
                  class="widget-form-item"
                  :prop="element.prop"
                  :label="getColumnLabel(element)"
                  :label-width="getColumnLabelWidth(element, data.labelWidth)"
                  :class="{
                    active: selectWidget.prop == element.prop,
                    required: element.required,
                    'tinymce-field': element.type === 'ueditor',
                    'tiptap-field': element.type === 'tiptap',
                    // 20260629-陈伟华-新增：Umo Editor 组件加类名，让 .umo-xxx 的点击事件不被 WidgetForm 拦截
                    'umo-field': element.type === 'umoEditor',
                    'field-label-left': getFieldLabelPosition(element) === 'left',
                    'field-label-right': getFieldLabelPosition(element) === 'right',
                    'field-label-top': getFieldLabelPosition(element) === 'top'
                  }"
                  @click.native="handleSelectWidget(index, $event)"
                >
                  <WidgetFormItem
                    :item="element"
                    :form="form"
                    @tinymce-field-click="handleTinymceFieldClick"
                  ></WidgetFormItem>
                  <ElButton
                    title="删除"
                    class="widget-action-delete"
                    v-if="selectWidget.prop == element.prop"
                    @click.stop="handleWidgetDelete(index)"
                    circle
                    plain
                    size="small"
                    type="danger"
                  >
                    <i class="iconfont icon-delete"></i>
                  </ElButton>
                  <ElButton
                    title="复制"
                    class="widget-action-clone"
                    v-if="selectWidget.prop == element.prop"
                    @click.stop="handleWidgetClone(index)"
                    circle
                    plain
                    size="small"
                    type="primary"
                  >
                    <i class="iconfont icon-copy"></i>
                  </ElButton>
                </ElFormItem>
              </ElCol>
            </template>
            <!-- 空状态提示 -->
            <div v-if="data.column.length === 0" class="widget-form-empty">
              <p>从左侧拖拽字段到此处</p>
            </div>
          </Draggable>
        </ElCard>
        <!-- 选项卡字段 -->
        <WidgetFormTabs
          v-if="data.tabs"
          :data="data"
          :select="selectWidget"
          @update:select="handleTableSelectUpdate"
        ></WidgetFormTabs>
        <!-- 分组字段 -->
        <WidgetFormGroup
          v-else
          :data="data"
          :select="selectWidget"
          @update:select="handleTableSelectUpdate"
        ></WidgetFormGroup>
      </ElRow>
    </ElForm>
  </div>
</template>

<style lang="scss" scoped>
@import '../index.scss';

.widget-form-item.active {
  outline: 2px solid #409eff;
  outline-offset: 2px;
}

.widget-form-item.tinymce-field {
  pointer-events: none !important;
}

.widget-form-item.tinymce-field :deep(.el-form-item__label) {
  pointer-events: auto !important;
  cursor: pointer;
}

.widget-form-item.tinymce-field :deep(.el-form-item__content),
.widget-form-item.tinymce-field :deep(.el-form-item__content *) {
  pointer-events: auto !important;
}

/* 20260629-陈伟华-新增：专业编辑器（Umo Editor）点击穿透白名单
   思路与 tinymce-field 一致：外层容器点击不触发 form-item 选中（因为编辑器内部按钮点击不该被设计器拦截），
   但允许 .el-form-item__label 仍可点（用户能切换选中）。 */
.widget-form-item.umo-field {
  pointer-events: none !important;
}

.widget-form-item.umo-field :deep(.el-form-item__label) {
  pointer-events: auto !important;
  cursor: pointer;
}

.widget-form-item.umo-field :deep(.el-form-item__content),
.widget-form-item.umo-field :deep(.el-form-item__content *) {
  pointer-events: auto !important;
}

.widget-form-item.umo-field :deep(.umo-editor-container),
.widget-form-item.umo-field :deep(.umo-toolbar),
.widget-form-item.umo-field :deep(.umo-main),
.widget-form-item.umo-field :deep(.umo-footer) {
  pointer-events: auto !important;
}

.widget-form-item :deep(.tox-tinymce),
.widget-form-item :deep(.tox-toolbar),
.widget-form-item :deep(.tox-edit-area),
.widget-form-item :deep(.tox-edit-area__iframe),
.widget-form-item :deep(.mce-content-body) {
  pointer-events: auto !important;
}

.widget-form-item :deep(.el-upload) {
  display: inline-block !important;
}

.widget-form-item :deep(.el-form-item__content .el-upload) {
  display: inline-block !important;
  vertical-align: top !important;
}

.widget-form-item.upload-field {
  display: flex !important;
  flex-direction: row !important;
  align-items: flex-start !important;
}

.widget-form-item.upload-field :deep(.el-form-item__label) {
  float: none !important;
  padding-top: 10px !important;
  line-height: 20px !important;
  height: auto !important;
}

.widget-form-item.upload-field :deep(.el-form-item__content) {
  margin-left: 0 !important;
  flex: 1 !important;
}

.widget-form-item.field-label-top {
  display: block !important;
}

.widget-form-item.field-label-top :deep(.el-form-item__label) {
  display: block !important;
  text-align: left !important;
  float: none !important;
  padding-bottom: 10px;
  line-height: 1.5;
}

.widget-form-item.field-label-top :deep(.el-form-item__content) {
  margin-left: 0 !important;
}

// 暴露方法给父组件
defineExpose({
  addField,
});
</style>
