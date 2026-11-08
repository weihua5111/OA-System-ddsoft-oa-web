<script setup lang="ts">
/**
 * 任务查询条（§6.5.4 高级筛选）：关键词/状态/优先级/负责人/仅逾期/仅阻塞
 *
 * 20261108-chenweihua：新增 collapsible 模式（可折叠筛选条）。
 * <p>
 * 做法与日历域的 {@code CalendarSearchBar} 一致：默认只留「关键词 + 展开筛选按钮」，
 * 其余条件收在折叠区里，点按钮才展开 —— 窄栏里条件不再占三四行。
 * 收起只是移出渲染树、不清已选值（重新展开接着用），
 * 但条件此时仍在生效，所以收起态给按钮加一个强调点，避免「条件在跑、界面上看不见」。
 * <p>
 * 完整规范见 {@code docs/20261108-可折叠筛选条实现指南.md}。
 */
import { computed, ref } from 'vue';
import { NButton, NCheckbox, NInput, NSelect, NSpace } from 'naive-ui';
import {
  PRIORITY_LABEL,
  type Priority,
  TASK_STATUS_LABEL,
  type TaskQuery,
  type TaskStatus
} from '@/types/api/collab-task';
import SvgIcon from '@/components/custom/svg-icon.vue';
import UserSelect from './UserSelect.vue';

/**
 * 20261108-chenweihua：查询条件是否换行。
 * <p>
 * 任务列表页宽度富余，默认换行（wrap=true，与改造前一致）；
 * 超级表单实例详情页的 tab 区被左侧竖排导航挤窄，条件换行会占掉三四行，
 * 那里改成一行显示完（wrap=false），由调用方自己给横向滚动。
 */
const props = withDefaults(defineProps<{ wrap?: boolean; collapsible?: boolean }>(), {
  wrap: true,
  collapsible: false
});

const emit = defineEmits<{ (e: 'search', query: TaskQuery): void }>();

const keyword = ref('');
const status = ref<TaskStatus | ''>('');
const priority = ref<Priority | ''>('');
const assigneeId = ref<string>('');
const overdueOnly = ref(false);
const blockedOnly = ref(false);

/**
 * 20261108-chenweihua：折叠区（状态/优先级/负责人/仅逾期/仅阻塞）是否展开，默认收起。
 * <p>
 * 只在 collapsible 模式下有意义；非折叠模式由 v-else 分支整块渲染，行为与改造前一致。
 */
const filtersOpen = ref(false);

/**
 * 收起态下是否有筛选条件正在生效（给展开按钮画强调点用）。
 * <p>
 * 只看「真正进了条件的东西」：这些条件为空即等价于不加过滤。
 */
const filtersActive = computed(
  () =>
    Boolean(status.value) ||
    Boolean(priority.value) ||
    Boolean(assigneeId.value) ||
    overdueOnly.value ||
    blockedOnly.value
);

/**
 * 20261108-chenweihua：折叠分支的受控回写。
 * <p>
 * 折叠分支不写带参 v-model（vue/no-v-model-argument 判 error），
 * 改成 :value + @update:value，回写时把 naive 的宽类型收敛回本组件的窄类型。
 */
function onKeywordChange(value: string) {
  keyword.value = value;
}

function onStatusChange(value: string | number | null) {
  status.value = (value ?? '') as TaskStatus | '';
}

function onPriorityChange(value: string | number | null) {
  priority.value = value === null || value === '' ? '' : (Number(value) as Priority);
}

function onAssigneeChange(value: string | string[] | null) {
  // 20261108-chenweihua：UserSelect 支持多选，本组件只取第一个，避免多选值污染查询条件。
  assigneeId.value = Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function onOverdueChange(value: boolean) {
  overdueOnly.value = value;
}

function onBlockedChange(value: boolean) {
  blockedOnly.value = value;
}

const statusOptions = Object.entries(TASK_STATUS_LABEL).map(([value, label]) => ({ label, value }));
const priorityOptions = (Object.entries(PRIORITY_LABEL) as [string, string][]).map(([value, label]) => ({
  label,
  value: Number(value) as Priority
}));

/** 触发查询 */
function doSearch() {
  emit('search', {
    keyword: keyword.value || undefined,
    status: status.value || undefined,
    priority: priority.value || undefined,
    assigneeId: assigneeId.value || undefined,
    overdueOnly: overdueOnly.value || undefined,
    blockedOnly: blockedOnly.value || undefined,
    page: 1
  });
}

defineExpose({ doSearch });
</script>

<template>
  <!-- 非折叠模式：保持改造前的结构与换行行为，任务列表页 / 监控查询页不受影响。 -->
  <NSpace v-if="!props.collapsible" :wrap="props.wrap" align="center">
    <NInput
      v-model:value="keyword"
      placeholder="搜索标题/编号"
      clearable
      style="width: 200px"
      @keyup.enter="doSearch"
    />
    <NSelect v-model:value="status" :options="statusOptions" placeholder="状态" clearable style="width: 130px" />
    <NSelect v-model:value="priority" :options="priorityOptions" placeholder="优先级" clearable style="width: 110px" />
    <UserSelect v-model:value="assigneeId" placeholder="负责人" style="width: 140px" />
    <NCheckbox v-model:checked="overdueOnly">仅逾期</NCheckbox>
    <NCheckbox v-model:checked="blockedOnly">仅阻塞</NCheckbox>
    <NButton type="primary" @click="doSearch">查询</NButton>
  </NSpace>

  <!--
  折叠模式：关键词常驻 + 展开筛选按钮，其余条件收在折叠区里。
  整条恒为一行（flex-wrap: nowrap），放不下时由调用方给横向滚动。
  -->
  <div v-else class="tqb-collapsible">
    <NInput
      :value="keyword"
      class="tqb-keyword"
      placeholder="搜索标题/编号"
      clearable
      @update:value="onKeywordChange"
      @keyup.enter="doSearch"
    >
      <template #prefix>
        <SvgIcon icon="mdi:magnify" class="tqb-icon" />
      </template>
    </NInput>

    <!--
      展开 / 收起筛选：原生 button，Enter / Space 由浏览器负责，不用手写键盘事件。
      高度、圆角、描边对齐上面的输入框，让两者看着是「一组」。
    -->
    <button
      type="button"
      class="tqb-toggle"
      :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
      :aria-expanded="filtersOpen"
      :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
      :title="filtersOpen ? '收起筛选' : '展开筛选'"
      @click="filtersOpen = !filtersOpen"
    >
      <SvgIcon icon="mdi:filter-variant" class="tqb-icon" />
      <SvgIcon icon="mdi:chevron-down" class="tqb-icon tqb-toggle-arrow" />
    </button>

    <NSpace v-if="filtersOpen" class="tqb-filters" :wrap="false" align="center">
      <NSelect
        :value="status"
        :options="statusOptions"
        placeholder="状态"
        clearable
        style="width: 130px"
        @update:value="onStatusChange"
      />
      <NSelect
        :value="priority"
        :options="priorityOptions"
        placeholder="优先级"
        clearable
        style="width: 110px"
        @update:value="onPriorityChange"
      />
      <UserSelect :value="assigneeId" placeholder="负责人" style="width: 140px" @update:value="onAssigneeChange" />
      <NCheckbox :checked="overdueOnly" @update:checked="onOverdueChange">仅逾期</NCheckbox>
      <NCheckbox :checked="blockedOnly" @update:checked="onBlockedChange">仅阻塞</NCheckbox>
      <NButton type="primary" @click="doSearch">查询</NButton>
    </NSpace>
  </div>
</template>

<style scoped>
/*
20261108-chenweihua：折叠模式容器 —— 横向一行、恒不换行，各控件都有 min-width 兜底。
*/
.tqb-collapsible {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

/* 关键词：可压缩但有下限，窄栏时先压它而不是压掉后面的控件 */
.tqb-keyword {
  flex: 0 1 200px;
  min-width: 120px;
}

/*
展开/收起按钮：与输入框同规格（34px 高 / 6px 圆角），看着是一组。
hover 只变图标色与描边、不给底色 —— 收起时右侧控件整体消失会让本按钮移位，
指针静止不重算 :hover，底色会残留成「常驻按下」（日历域 CalendarSearchBar 同款坑）。
*/
.tqb-toggle {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  box-sizing: border-box;
}

.tqb-toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

/* 键盘导航才画焦点环，鼠标点击后不留常驻描边 */
.tqb-toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

/* 展开态：图标用主色 */
.tqb-toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

/* 箭头：展开后翻 180°（收起朝下＝可展开，展开朝上＝可收起） */
.tqb-toggle :deep(.tqb-toggle-arrow) {
  transition: transform 0.15s ease;
}

.tqb-toggle.is-open :deep(.tqb-toggle-arrow) {
  transform: rotate(180deg);
}

/*
收起后仍有筛选条件生效的提示点。
画在按钮上：收起态整条筛选区只剩这个按钮，提示放这儿才看得见。
*/
.tqb-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: rgb(var(--primary-color, 0 122 255));
  border-radius: 50%;
}

/*
图标统一 16px。
必须走 :deep()：SvgIcon 自己带了一个空的 <style scoped>，
它渲染出的根 <svg> 只挂 svg-icon 那个组件的 scope 属性，不挂本组件的 ——
写成 .tqb-icon 会被编译成 .tqb-icon[data-v-xxx]，一条也匹配不上。
*/
:deep(.tqb-icon) {
  font-size: 16px;
}

/* 折叠区：不换行，放不下时整条横向滚动 */
.tqb-filters {
  flex-wrap: nowrap;
}
</style>
