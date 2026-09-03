<template>
  <draggable
    :style="{ flex: data.group?.length === 0 ? 0 : 1 }"
    class="widget-form-list"
    ghost-class="ghost"
    :list="data.group"
    :group="{ name: 'form' }"
    :animation="300"
    @add="handleWidgetGroupAdd"
    @start="forbid = true"
    @end="forbid = false"
  >
    <template v-for="(group, groupIndex) in data.group" :key="groupIndex">
      <div :class="{ 'widget-form-group': true, active: selectWidget.prop == group.prop, forbid: forbid }" @click.stop="handleSelectWidget(group)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
        <el-card :shadow="data.card ? 'always' : 'never'">
          <h4
            class="widget-form-group__head"
            :style="{ textAlign: group.titlePostion, backgroundColor: group.headerBGColor || '#f6f6f6' }"
            v-show="group.label"
          >
            <i :class="group.icon" v-show="group.icon" style="margin-right: 10px;"></i>
            {{ group.label }}
          </h4>
          <draggable class="widget-form-group__body" :list="group.column" :group="{ name: 'form' }" ghost-class="ghost" :animation="200" @add="handleWidgetAdd($event, groupIndex)">
            <template v-for="(column, index) in group.column" :key="index">
              <div v-if="column.type == 'dynamic'" :class="{ 'widget-form-table': true, active: selectWidget.prop == column.prop }" @click.stop="handleSelectWidget(column)" role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <widget-form-table :data="group" :column="column" :index="index" :select="selectWidget" @update:select="handleTableSelectUpdate"></widget-form-table>
              </div>
              <el-col v-else :key="column.prop || index" :md="column.span || 12" :xs="24" :offset="column.offset || 0">
                <el-form-item
                  :prop="column.prop"
                  :label="getColumnLabel(column)"
                  :label-width="getColumnLabelWidth(column, data.labelWidth)"
                  :class="{ 'widget-form-group__item': true, active: selectWidget.prop == column.prop, required: column.required }"
                  @click.native.stop="handleSelectWidget(column)"
                >
                  <widget-form-item :item="column" :form="form"></widget-form-item>
                  <el-button
                    title="删除"
                    @click.stop="handleWidgetDelete(group.column, index)"
                    class="widget-form-group__item--delete"
                    v-if="selectWidget.prop == column.prop"
                    circle
                    plain
                    size="small"
                    type="danger"
                  >
                    <i class="iconfont icon-delete"></i>
                  </el-button>
                  <el-button
                    title="复制"
                    @click.stop="handleWidgetClone(groupIndex, index)"
                    class="widget-form-group__item--clone"
                    v-if="selectWidget.prop == column.prop"
                    circle
                    plain
                    size="small"
                    type="primary"
                  >
                    <i class="iconfont icon-copy"></i>
                  </el-button>
                </el-form-item>
              </el-col>
            </template>
          </draggable>
          <el-button
            title="删除"
            @click.stop="handleWidgetGroupDelete(groupIndex)"
            class="widget-action-delete"
            v-if="selectWidget.prop == group.prop"
            circle
            plain
            size="small"
            type="danger"
          >
            <i class="iconfont icon-delete"></i>
          </el-button>
          <el-button
            title="清空"
            @click.stop="handleWidgetGroupClear(groupIndex)"
            class="widget-action-clear"
            v-if="selectWidget.prop == group.prop"
            circle
            plain
            size="small"
            type="warning"
          >
            <i class="iconfont icon-clear"></i>
          </el-button>
          <el-button
            title="复制"
            @click.stop="handleWidgetCloneGroup(groupIndex)"
            class="widget-action-clone"
            v-if="selectWidget.prop == group.prop"
            circle
            plain
            size="small"
            type="primary"
          >
            <i class="iconfont icon-copy"></i>
          </el-button>
        </el-card>
      </div>
    </template>
  </draggable>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import Draggable from 'vuedraggable';
import WidgetFormItem from './WidgetFormItem.vue';
import WidgetFormTable from './WidgetFormTable.vue';
import { getColumnLabel, getColumnLabelWidth } from './index';

interface Props {
  data: Record<string, any>;
  select: Record<string, any>;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: 'update:select', val: Record<string, any>): void;
}>();

const selectWidget = ref<Record<string, any>>(props.select || {});
const form = ref<Record<string, any>>({});
const forbid = ref(false);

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

function handleSelectWidget(data: Record<string, any>) {
  selectWidget.value = data;
}

function handleTableSelectUpdate(val: Record<string, any>) {
  selectWidget.value = val;
}

function handleWidgetGroupAdd(evt: any) {
  const newIndex = evt.newIndex;
  const data = deepClone(props.data.group[newIndex]);
  if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  delete data.icon;
  delete data.subfield;

  if (data.type == 'group') {
    props.data.group[newIndex] = { ...data };
  } else {
    delete data.column;
    handleWidgetGroupDelete(newIndex);
    const index = props.data.column.length;
    props.data.column[index] = { ...data };
  }
  handleSelectWidget(data);
}

function handleWidgetGroupDelete(index: number) {
  if (props.data.group.length - 1 === index) {
    if (index === 0) selectWidget.value = {};
    else handleSelectWidget(props.data.group[index - 1]);
  } else handleSelectWidget(props.data.group[index + 1]);

  props.data.group.splice(index, 1);
}

function handleWidgetGroupClear(index: number) {
  props.data.group[index].column = [];
  selectWidget.value = props.data.group[index];
}

function handleWidgetCloneGroup(index: number) {
  const cloneData = deepClone(props.data.group[index]);
  cloneData.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  cloneData.column.forEach((t: Record<string, any>) => {
    t.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  });
  props.data.group.splice(index, 0, cloneData);
  handleSelectWidget(props.data.group[index + 1]);
}

function handleWidgetAdd(evt: any, groupIndex: number) {
  if (groupIndex < 0) return;
  const newIndex = evt.newIndex;
  const data = deepClone(props.data.group[groupIndex].column[newIndex]);
  if (!data.prop) data.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  delete data.icon;
  delete data.subfield;

  if (data.type == 'group') {
    handleWidgetDelete(props.data.group[groupIndex].column, newIndex);
    props.data.group.splice(groupIndex, 0, data);
  } else {
    delete data.column;
    props.data.group[groupIndex].column[newIndex] = { ...data };
  }

  handleSelectWidget(data);
}

function handleWidgetDelete(column: Array<any>, index: number) {
  if (column.length - 1 === index) {
    if (index === 0) selectWidget.value = {};
    else handleSelectWidget(column[index - 1]);
  } else handleSelectWidget(column[index + 1]);

  column.splice(index, 1);
}

function handleWidgetClone(groupIndex: number, index: number) {
  const cloneData = deepClone(props.data.group[groupIndex].column[index]);
  cloneData.prop = Date.now() + '_' + Math.ceil(Math.random() * 99999);
  props.data.group[groupIndex].column.splice(index, 0, cloneData);
  handleSelectWidget(cloneData);
}

function deepClone(obj: any) {
  return JSON.parse(JSON.stringify(obj));
}
</script>

<style lang="scss" scoped>
@import '../index.scss';
</style>
