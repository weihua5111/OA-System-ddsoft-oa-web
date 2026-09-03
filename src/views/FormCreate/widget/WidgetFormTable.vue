<template>
  <div>
    <h3 style="margin: 10px" v-show="column.label && !hideTitle">{{ column.label }}</h3>
    <draggable class="widget-form-table__content" :list="column.children.column" :group="{ name: 'form' }" ghost-class="ghost" :animation="200" handle=".widget-form-table__item" @add="handleWidgetTableAdd($event, column)">
      <template v-if="column.children.column && column.children.column.length > 0">
        <div
          v-for="(item, tableIndex) in column.children.column"
          :key="tableIndex"
          :class="{ 'widget-form-table__item': true, active: selectWidget.prop == item.prop, required: item.required }"
          :style="{ minWidth: item.width ? `${item.width}px` : '33.3%', width: item.width ? `${item.width}px` : '33.3%' }"
          @click.stop="handleWidgetTableSelect(item)"
         role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
          <el-table :data="[item]" border>
            <el-table-column :prop="item.prop" :label="item.label" :align="column.children.align" :header-align="column.children.headerAlign">
              <widget-form-item :item="item" :form="form"></widget-form-item>
              <el-button
                title="删除"
                @click.stop="handleWidgetTableDelete(column, tableIndex)"
                class="widget-table-action-delete"
                v-if="selectWidget.prop == item.prop"
                circle
                plain
                size="small"
                type="danger"
              >
                <i class="iconfont icon-delete"></i>
              </el-button>
              <el-button
                title="复制"
                @click.stop="handleWidgetTableClone(column, item)"
                class="widget-table-action-clone"
                v-if="selectWidget.prop == item.prop"
                circle
                plain
                size="small"
                type="primary"
              >
                <i class="iconfont icon-copy"></i>
              </el-button>
            </el-table-column>
          </el-table>
        </div>
      </template>
      <template v-else>
        <el-empty size="50" style="width: 100%;" description="拖拽字段至此"></el-empty>
      </template>
    </draggable>
    <!-- 子表单分页 -->
    <el-pagination
      v-if="column.showPage"
      style="text-align: right; margin: 15px 0px 10px;"
      :background="column.page.background"
      :layout="column.page.layout"
      :page-size="column.page.pageSize"
      :page-sizes="column.page.pageSizes"
      :pager-count="column.page.pagerCount"
      :total="1000"
    ></el-pagination>

    <el-button
      title="删除"
      @click.stop="handleWidgetDelete(index)"
      class="widget-action-delete"
      v-if="selectWidget.prop == column.prop"
      circle
      plain
      size="small"
      type="danger"
    >
      <i class="iconfont icon-delete"></i>
    </el-button>
    <el-button
      title="清空"
      @click.stop="handleWidgetClear(index)"
      class="widget-action-clear"
      v-if="selectWidget.prop == column.prop"
      circle
      plain
      size="small"
      type="warning"
    >
      <i class="iconfont icon-clear"></i>
    </el-button>
    <el-button
      title="复制"
      @click.stop="handleWidgetCloneTable(index)"
      class="widget-action-clone"
      v-if="selectWidget.prop == column.prop"
      circle
      plain
      size="small"
      type="primary"
    >
      <i class="iconfont icon-copy"></i>
    </el-button>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import Draggable from 'vuedraggable';
import WidgetFormItem from './WidgetFormItem.vue';

interface Props {
  data: Record<string, any>;
  column: Record<string, any>;
  select: Record<string, any>;
  index: number;
  hideTitle?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  hideTitle: false
});

const emit = defineEmits<{
  (e: 'update:select', val: Record<string, any>): void;
}>();

const selectWidget = ref<Record<string, any>>(props.select || {});
const form = ref<Record<string, any>>({});

watch(
  () => props.select,
  (val) => {
    selectWidget.value = val || {};
  },
  { deep: true }
);

watch(
  () => selectWidget.value,
  (val) => {
    emit('update:select', val);
  },
  { deep: true }
);

function handleWidgetTableSelect(data: Record<string, any>) {
  selectWidget.value = data;
}

function handleWidgetClear(index: number) {
  props.data.column[index].children.column = [];
}

function handleWidgetDelete(index: number) {
  if (props.data.column.length - 1 === index) {
    if (index === 0) selectWidget.value = {};
    else handleWidgetTableSelect(props.data.column[index - 1]);
  } else handleWidgetTableSelect(props.data.column[index + 1]);

  props.data.column.splice(index, 1);
}

function handleWidgetCloneTable(index: number) {
  const cloneData = deepClone(props.data.column[index]);
  cloneData.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  cloneData.children.column.forEach((t: Record<string, any>) => {
    t.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  });
  props.data.column.splice(index, 0, cloneData);
  handleWidgetTableSelect(props.data.column[index + 1]);
}

function handleWidgetTableAdd(evt: any, column: Record<string, any>) {
  const newIndex = evt.newIndex;
  const item = evt.item;

  if (newIndex == 1 && newIndex > column.children.column.length - 1) newIndex = 0;
  if (['子表单', '富文本', '坐标拾取器', '分组', '意见框'].includes(item.textContent)) {
    column.children.column.splice(newIndex, 1);
    return;
  }

  const data = deepClone(column.children.column[newIndex]);
  if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  data.subfield = true;
  delete data.icon;
  column.children.column[newIndex] = { ...data };
  selectWidget.value = column.children.column[newIndex];
}

function handleWidgetTableClone(column: Record<string, any>, item: Record<string, any>) {
  const data = deepClone(item);
  data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  column.children.column.push({ ...data });
  selectWidget.value = column.children.column[column.children.column.length - 1];
}

function handleWidgetTableDelete(column: Record<string, any>, index: number) {
  if (column.children.column.length - 1 == index) {
    if (index == 0) selectWidget.value = column;
    else selectWidget.value = column.children.column[index - 1];
  } else selectWidget.value = column.children.column[index + 1];
  column.children.column.splice(index, 1);
}

function deepClone(obj: any) {
  return JSON.parse(JSON.stringify(obj));
}
</script>

<style lang="scss" scoped>
@import '../index.scss';
</style>
