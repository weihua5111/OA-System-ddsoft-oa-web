<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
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
const groupProp = ref('');
const isGroup = ref(false);

onMounted(() => {
  if (props.data.group && props.data.group.length > 0) {
    groupProp.value = props.data.group[0].prop;
  }
});

watch(
  () => props.select,
  val => {
    selectWidget.value = val || {};
  },
  { deep: true }
);

watch(
  () => selectWidget.value,
  val => {
    emit('update:select', val);
    isGroup.value = false;
    if (val.type == 'group') {
      isGroup.value = true;
      groupProp.value = val.prop;
    }
  },
  { deep: true }
);

function handleTabsClick() {
  props.data.group?.forEach((g: Record<string, any>) => {
    if (g.prop == groupProp.value) {
      selectWidget.value = g;
    }
  });
}

function handleSelectWidget(data: Record<string, any>) {
  selectWidget.value = data;
}

function handleTableSelectUpdate(val: Record<string, any>) {
  selectWidget.value = val;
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
  cloneData.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
  cloneData.column.forEach((t: Record<string, any>) => {
    t.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
  });
  props.data.group.splice(index, 0, cloneData);
  handleSelectWidget(props.data.group[index + 1]);
}

function handleWidgetAdd(evt: any, groupIndex: number) {
  if (groupIndex < 0) return;
  const newIndex = evt.newIndex;
  const data = deepClone(props.data.group[groupIndex].column[newIndex]);
  if (!data.prop) data.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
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
  cloneData.prop = `${Date.now()}_${Math.ceil(Math.random() * 99999)}`;
  props.data.group[groupIndex].column.splice(index, 0, cloneData);
  handleSelectWidget(cloneData);
}

function deepClone(obj: any) {
  return JSON.parse(JSON.stringify(obj));
}
</script>

<template>
  <ElTabs
    v-model="groupProp"
    :style="{ flex: data.group?.length === 0 ? 0 : 1 }"
    class="widget-form-tabs"
    :class="{ active: isGroup, exist: data.group?.length }"
    @tab-click="handleTabsClick"
  >
    <template v-for="(group, groupIndex) in data.group" :key="groupIndex">
      <ElTabPane :label="group.label" :name="group.prop">
        <div
          class="widget-form-tabs__pane"
          role="button"
          tabindex="0"
          @click.stop="handleSelectWidget(group)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <ElCard class="widget-form-tabs__pane--card" :shadow="data.card ? 'always' : 'never'">
            <Draggable
              class="widget-form-tabs__body"
              :list="group.column"
              :group="{ name: 'form' }"
              ghost-class="ghost"
              :animation="200"
              @add="handleWidgetAdd($event, Number(groupIndex))"
            >
              <template v-for="(column, index) in group.column" :key="column.prop || index">
                <div
                  v-if="column.type == 'dynamic'"
                  class="widget-form-table"
                  :class="{ active: selectWidget.prop == column.prop }"
                  role="button"
                  tabindex="0"
                  @click.stop="handleSelectWidget(column)"
                  @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                  @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                >
                  <WidgetFormTable
                    :data="group"
                    :column="column"
                    :index="Number(index)"
                    :select="selectWidget"
                    @update:select="handleTableSelectUpdate"
                  ></WidgetFormTable>
                </div>
                <ElCol v-else :key="column.prop || index" :md="column.span || 12" :xs="24" :offset="column.offset || 0">
                  <!-- 20261120-Vue3 修正：.native 修饰符在 Vue3 已移除（编译器忽略它，与普通 @click 产物相同） -->
                  <ElFormItem
                    :prop="column.prop"
                    :label="getColumnLabel(column)"
                    :label-width="getColumnLabelWidth(column, data.labelWidth)"
                    class="widget-form-tabs__item"
                    :class="{ active: selectWidget.prop == column.prop, required: column.required }"
                    @click.stop="handleSelectWidget(column)"
                  >
                    <WidgetFormItem :item="column" :form="form"></WidgetFormItem>
                    <ElButton
                      title="删除"
                      class="widget-form-tabs__item--delete"
                      v-if="selectWidget.prop == column.prop"
                      @click.stop="handleWidgetDelete(group.column, Number(index))"
                      circle
                      plain
                      size="small"
                      type="danger"
                    >
                      <i class="iconfont icon-delete"></i>
                    </ElButton>
                    <ElButton
                      title="复制"
                      class="widget-form-tabs__item--clone"
                      v-if="selectWidget.prop == column.prop"
                      @click.stop="handleWidgetClone(Number(groupIndex), Number(index))"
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
            </Draggable>
            <ElButton
              v-if="selectWidget.prop == group.prop"
              title="删除"
              class="widget-action-delete"
              circle
              plain
              size="small"
              @click.stop="handleWidgetGroupDelete(Number(groupIndex))"
              type="danger"
            >
              <i class="iconfont icon-delete"></i>
            </ElButton>
            <ElButton
              v-if="selectWidget.prop == group.prop"
              title="清空"
              class="widget-action-clear"
              circle
              plain
              size="small"
              @click.stop="handleWidgetGroupClear(Number(groupIndex))"
              type="warning"
            >
              <i class="iconfont icon-clear"></i>
            </ElButton>
            <ElButton
              v-if="selectWidget.prop == group.prop"
              title="复制"
              class="widget-action-clone"
              circle
              plain
              size="small"
              @click.stop="handleWidgetCloneGroup(Number(groupIndex))"
              type="primary"
            >
              <i class="iconfont icon-copy"></i>
            </ElButton>
          </ElCard>
        </div>
      </ElTabPane>
    </template>
  </ElTabs>
</template>

<style lang="scss" scoped>
// 20261030-迁移：@import 已被 Dart Sass 弃用（3.0 起移除），改用 @use ... as *，输出 CSS 不变。
@use '../index.scss' as *;
</style>
