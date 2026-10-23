<script setup lang="ts">
/**
 * 20261022-chenweihua-腾讯日历「日程管理」复刻页：工具栏右侧检索区
 *
 * 依赖：naive-ui（NInput / NSelect / NTag —— 本项目没配组件自动导入，必须显式 import）、
 *       @/components/custom/svg-icon.vue、
 *       @/views/design/components/UserSelector/index.vue + @/components/DeptSelectorModal.vue
 *       （选人、选部门一律走选择器，用法见 docs/20260528-选择器组件使用指南.md）
 * 被依赖：CalendarToolbar.vue
 *
 * 约束：
 *  1. 本页是 1:1 复刻的静态页（无日程数据源、日程列表恒为空），所以这里只维护「检索条件」本身，
 *     不发请求、也不伪造过滤结果。接后端时在 onUserConfirm / onDeptConfirm / onBizChange /
 *     keyword 处把条件抛给父级（或直接调接口）即可；
 *  2. 人员维度（指定人）与部门维度（指定部门）互斥：先用下拉选维度，选了才出现「选择框」，
 *     点选择框打开对应选择器；切换维度必须清空两个维度的已选值，否则另一维度的旧值会静默混入条件；
 *  3. 业务类型「全部」与具体项互斥（见 onBizChange）；清空后回到「全部」；
 *  4. 选择框的 hover / focus 只改边框与文字色，一律不给底色 —— 原因见 CalendarToolbar.vue 里
 *     .calendar-sidebar-toggle 的注释：元素因状态切换而移位时，指针静止不重算 :hover，底色会残留；
 *  5. 已选人员/部门、业务数据一律单行：超出 MAX_VISIBLE_TAGS 的折叠成「+N」。
 *     单行是硬要求 —— 工具栏是定高行，任何一项换行都会把整行顶高、日期区跟着抖；
 *     宽度则允许随已选内容在 min/max 之间伸缩（见样式区注释）。
 *  6. 「人员数据」「业务数据」默认收起，点搜索框右侧的展开按钮才出现：这两项是低频操作，
 *     常驻会把工具栏左侧的标题区挤窄。收起只是移出渲染树、不清已选值（重新展开要能接着用），
 *     但已选条件此时仍在生效，所以收起态给按钮加一个强调点，避免「条件在跑、界面上看不见」。
 */
import { computed, ref } from 'vue';
import { NInput, NSelect, NTag } from 'naive-ui';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { $t } from '@/locales';

defineOptions({ name: 'RiliCalendarSearchBar' });

/** 人员检索维度：指定人 / 指定部门（null = 还没选维度，此时不出现选择框） */
type PersonScope = 'user' | 'dept';

/**
 * 已选人员的最小结构。
 *
 * 不 import UserSelector 里的 UserItem：该接口写在 <script setup> 内部并未导出，
 * 从 barrel 拖类型会连带整个 selector/index.ts。这里按结构化类型声明兼容形状即可 ——
 * UserItem 只强制 id / name，与本类型双向可赋值。
 */
interface PickedUser {
  id: string | number;
  name: string;
}

/** 已选部门的最小结构（同上，兼容 DeptSelectorModal 内部未导出的 DeptItem） */
interface PickedDept {
  id: number;
  name: string;
  deptName?: string;
}

/** 维度下拉：先决定「按人搜」还是「按部门搜」 */
const SCOPE_OPTIONS: { label: string; value: PersonScope }[] = [
  { label: $t('calendar.scopeUser'), value: 'user' },
  { label: $t('calendar.scopeDept'), value: 'dept' }
];

/** 业务类型 key 与 constants.ts 的 CREATE_MENU_ITEMS 对齐（okr / task / project / flow），其余为本检索项 */
const BIZ_ALL = 'all';
const BIZ_OPTIONS = [
  { label: $t('calendar.filterAll'), value: BIZ_ALL },
  { label: $t('calendar.flow'), value: 'flow' },
  { label: $t('calendar.task'), value: 'task' },
  { label: $t('calendar.project'), value: 'project' },
  { label: $t('calendar.okr'), value: 'okr' },
  { label: $t('calendar.meeting'), value: 'meeting' },
  { label: $t('calendar.info'), value: 'info' },
  { label: $t('calendar.other'), value: 'other' }
];

/**
 * 人员/部门选择框里最多展示的标签数（其余折叠成 +N）。
 *
 * 3 是按 .csb-picker 的 max-width 反推的：单个小标签约 88px（姓名 + 关闭按钮 + 内边距），
 * 3 个加间距、「+N」、下拉箭头、左右内边距 ≈ 340px，正好等于上限，再多就只涨计数不涨宽度。
 */
const MAX_VISIBLE_TAGS = 3;

/** 关键词 */
const keyword = ref('');

/** 当前人员检索维度 */
const personScope = ref<PersonScope | null>(null);

/** 两个维度各自独立的已选值：切换维度时一起清空，不做「隐藏保留」以免条件与界面不一致 */
const pickedUsers = ref<PickedUser[]>([]);
const pickedDepts = ref<PickedDept[]>([]);

/** 业务类型，默认「全部」 */
const bizTypes = ref<string[]>([BIZ_ALL]);

/** 筛选区（人员数据 + 业务数据）是否展开，默认收起 */
const filtersOpen = ref(false);

/** 选择器：UserSelector 用 ref + show() 打开，DeptSelectorModal 用 v-model:visible 打开 */
const userPickerRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptPickerVisible = ref(false);

/** 当前维度下的已选标签文案（部门优先用接口返回的 deptName） */
const pickedLabels = computed<{ key: string; text: string }[]>(() => {
  if (personScope.value === 'user') {
    return pickedUsers.value.map(item => ({ key: `u-${item.id}`, text: item.name }));
  }
  if (personScope.value === 'dept') {
    return pickedDepts.value.map(item => ({ key: `d-${item.id}`, text: item.deptName || item.name }));
  }
  return [];
});

/** 只渲染前 MAX_VISIBLE_TAGS 个，剩下的用计数表示 */
const visibleLabels = computed(() => pickedLabels.value.slice(0, MAX_VISIBLE_TAGS));
const hiddenCount = computed(() => pickedLabels.value.length - visibleLabels.value.length);

/**
 * 收起态下是否有筛选条件正在生效（给展开按钮画强调点用）。
 *
 * 只看「真正进了条件的东西」：选了维度但一个人都没选，不算生效，不该提示。
 * 业务数据的默认态是「全部」（等价于不加过滤），所以只有偏离这一个值才算条件。
 */
const filtersActive = computed(
  () => pickedLabels.value.length > 0 || bizTypes.value.length !== 1 || bizTypes.value[0] !== BIZ_ALL
);

/** 选择框的空态文案与提示（同时用作 aria-label） */
const pickerHint = computed(() => (personScope.value === 'dept' ? $t('calendar.pickDept') : $t('calendar.pickUser')));

/**
 * 切换人员检索维度。
 *
 * 参数取 unknown：naive-ui 的 update:value 声明为 (string | number | null)，
 * 这里显式收窄成 PersonScope | null，比把状态声明成宽类型更安全（认不出的一律当未选）。
 */
function setScope(value: unknown) {
  const scope = value === 'user' || value === 'dept' ? value : null;
  if (scope === personScope.value) return;

  personScope.value = scope;
  pickedUsers.value = [];
  pickedDepts.value = [];
}

/** 点选择框 → 打开对应选择器，并把当前已选带进去（选择器内部会回显勾选状态） */
function openPicker() {
  if (personScope.value === 'user') {
    userPickerRef.value?.show(pickedUsers.value);
  } else if (personScope.value === 'dept') {
    deptPickerVisible.value = true;
  }
}

/** 人员选择确认（选择器内部已自行关闭弹窗，业务侧只管回填） */
function onUserConfirm(users: PickedUser[]) {
  pickedUsers.value = [...users];
}

/** 部门选择确认 */
function onDeptConfirm(depts: PickedDept[]) {
  pickedDepts.value = [...depts];
}

/**
 * 删除某个已选。
 *
 * index 直接落在原数组上：visibleLabels 取的是原数组的头部切片，
 * 折叠项不可点，因此渲染出的序号与真实序号恒等。
 */
function removePicked(index: number) {
  if (personScope.value === 'user') {
    pickedUsers.value.splice(index, 1);
  } else if (personScope.value === 'dept') {
    pickedDepts.value.splice(index, 1);
  }
}

/**
 * 业务类型多选：「全部」与具体项互斥。
 *
 * 用「上一次是不是全部」判定本次点击，不依赖 naive 回传的数组顺序（顺序不保证）：
 *  - 上次已是全部 + 本次还选了别的 → 这次点的是具体项 → 去掉全部；
 *  - 上次不是全部 + 本次含全部 → 这次点的是全部 → 只留全部；
 *  - 全被清空（点了标签上的 ×）→ 回到默认的全部。
 */
function onBizChange(value: unknown) {
  const next = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  const wasAll = bizTypes.value.includes(BIZ_ALL);

  if (!next.length) {
    bizTypes.value = [BIZ_ALL];
    return;
  }
  if (!next.includes(BIZ_ALL)) {
    bizTypes.value = next;
    return;
  }
  bizTypes.value = wasAll && next.length > 1 ? next.filter(item => item !== BIZ_ALL) : [BIZ_ALL];
}
</script>

<template>
  <div class="calendar-search-bar">
    <!-- 关键词：本页无数据源，暂不绑定回车检索（接后端时在 NInput 上加 @keyup.enter 即可） -->
    <NInput
      :value="keyword"
      class="csb-keyword"
      :placeholder="$t('calendar.searchPlaceholder')"
      clearable
      @update:value="keyword = $event"
    >
      <template #prefix>
        <SvgIcon icon="mdi:magnify" class="csb-icon" />
      </template>
    </NInput>

    <!--
      展开 / 收起筛选：点了才出现「人员数据」（维度下拉 + 选择框）和「业务数据」。

      这里用原生 button —— 它自身可聚焦，Enter / Space 由浏览器负责，
      不必像下面的 csb-picker 那样手写键盘事件（那里嵌了可点的关闭按钮，不能用 button）。
    -->
    <button
      type="button"
      class="csb-toggle"
      :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
      :aria-expanded="filtersOpen"
      :aria-label="filtersOpen ? $t('calendar.collapseFilter') : $t('calendar.expandFilter')"
      :title="filtersOpen ? $t('calendar.collapseFilter') : $t('calendar.expandFilter')"
      @click="filtersOpen = !filtersOpen"
    >
      <SvgIcon icon="mdi:filter-variant" class="csb-icon" />
      <SvgIcon icon="mdi:chevron-down" class="csb-icon csb-toggle-arrow" />
    </button>

    <template v-if="filtersOpen">
      <!-- 第一步：选「人员搜索」还是「部门搜索」 -->
      <NSelect
        class="csb-scope"
        :value="personScope"
        :options="SCOPE_OPTIONS"
        :placeholder="$t('calendar.personDeptPlaceholder')"
        clearable
        @update:value="setScope"
      />

      <!--
        第二步：选了维度才出现选择框，点开对应选择器。

        用 div[role=button] 而不是 button：框内的 NTag 自带可点的关闭按钮，
        button 里嵌可交互元素是无效 HTML（关闭事件会被外层 button 吞掉）。
      -->
      <div
        v-if="personScope"
        class="csb-picker"
        role="button"
        tabindex="0"
        :aria-label="pickerHint"
        :title="pickerHint"
        @click="openPicker"
        @keydown.enter.prevent="openPicker"
        @keydown.space.prevent="openPicker"
      >
        <span v-if="!pickedLabels.length" class="csb-picker-empty">{{ pickerHint }}</span>
        <template v-else>
          <NTag
            v-for="(item, index) in visibleLabels"
            :key="item.key"
            closable
            size="small"
            :bordered="false"
            @click.stop
            @close="removePicked(index)"
          >
            {{ item.text }}
          </NTag>
          <span v-if="hiddenCount" class="csb-picker-more" @click.stop>+{{ hiddenCount }}</span>
        </template>
        <SvgIcon icon="mdi:chevron-down" class="csb-icon csb-picker-arrow" />
      </div>

      <!-- 业务数据：多选，默认「全部」 -->
      <NSelect
        class="csb-biz"
        :value="bizTypes"
        :options="BIZ_OPTIONS"
        multiple
        :max-tag-count="1"
        :placeholder="$t('calendar.bizDataPlaceholder')"
        @update:value="onBizChange"
      />

      <!--
        两个选择器按维度懒挂载（v-if），理由有两个：
         1. DeptSelectorModal 在 onMounted 里就会拉部门树 —— 常驻挂载等于让这张「无数据源的静态复刻页」
            一进页面就打后端接口，既多余又可能报网络错误；
         2. UserSelector 体积大（组织树/分组/常用等一整套），没人选人时没必要进渲染树。
        维度一旦选定，选择框与选择器同时挂载，用户点选择框时 ref 必然已就绪。
        它们都在筛选区的 v-if 里面，所以收起筛选会连带卸载选择器（展开时再按维度重建）。

        这里用 :value / :visible 加对应的 update 事件，而不是带参数的 v-model 简写 ——
        项目 eslint 开着 vue/no-v-model-argument（带参 v-model 会直接报错），
        写成简写会让本文件带着 lint 债进提交。
      -->
      <UserSelector v-if="personScope === 'user'" ref="userPickerRef" :limit="0" @confirm="onUserConfirm" />
      <DeptSelectorModal
        v-if="personScope === 'dept'"
        :visible="deptPickerVisible"
        :model-value="pickedDepts"
        @update:visible="deptPickerVisible = $event"
        @confirm="onDeptConfirm"
      />
    </template>
  </div>
</template>

<style scoped lang="scss">
/*
 * 布局：横向一行，靠工具栏右端，恒为单行（各控件都有 min-width 兜底，
 * 窄屏时压缩可伸缩的搜索框 / 选择框 / 业务数据下拉，绝不整行换行或溢出）。
 * 维度下拉（csb-scope）选项文案定长，保持固定宽；业务数据与选择框按内容取宽。
 */
.calendar-search-bar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  min-width: 0;
  gap: 8px;
}

/* 与 naive 主题里的 Input 规格一致：medium 高 34px、圆角 6px、边框 rgba(128,128,128,0.2) */
.csb-keyword {
  flex: 0 1 160px;
  min-width: 96px;
}

/*
 * 展开/收起筛选的按钮，紧挨搜索框右侧。
 *
 * 高度、圆角、描边都照上面的输入框规格，让它和搜索框看着是「一组」；
 * hover 只变图标色与描边、不给底色 —— 收起时右侧控件整体消失会让本按钮随 space-between 移位，
 * 指针静止不重算 :hover，底色会残留成「常驻按下」（同 CalendarToolbar.vue 的 .calendar-sidebar-toggle）。
 */
.csb-toggle {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 34px;
  padding: 0 8px;
  color: var(--rili-text-2);
  cursor: pointer;
  background-color: var(--rili-bg-elevated);
  border: 1px solid var(--rili-input-border);
  border-radius: 6px;
  box-sizing: border-box;
}

.csb-toggle:hover {
  color: var(--rili-primary);
  border-color: var(--rili-input-border-hover);
}

/* 键盘导航才画焦点环，鼠标点击后不留常驻描边 */
.csb-toggle:focus-visible {
  outline: 1px solid var(--rili-primary);
  outline-offset: -1px;
}

/* 展开态：图标用主色，箭头翻 180°（收起时朝下＝可展开，展开后朝上＝可收起） */
.csb-toggle.is-open {
  color: var(--rili-primary);
}

/* 图标元素是 SvgIcon 的根 <svg>，取不到本组件的 scope 属性，必须走 :deep()（见下面 .csb-icon 的注释） */
.csb-toggle.is-open :deep(.csb-toggle-arrow) {
  transform: rotate(180deg);
}

.csb-toggle :deep(.csb-toggle-arrow) {
  transition: transform 0.15s ease;
}

/*
 * 收起后仍有筛选条件生效的提示点。
 * 画在按钮上而不是搜索框上：收起态整条筛选区只剩这个按钮，提示放这儿才看得见。
 */
.csb-toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: var(--rili-primary);
  border-radius: 50%;
}

.csb-scope {
  flex-shrink: 0;
  width: 104px;
}

/*
 * 业务数据：宽度随已选内容在 148 ~ 268px 之间伸缩。
 *
 * naive 的 .n-select / .n-base-selection 都是 width: 100%，靠外层给定的固定宽度活着；
 * 这里改成 fit-content 让它们按内容取宽（scoped 属性选择器的优先级高于 .n-select，能覆盖）。
 * 上限 268px 是刻意的：再宽就要挤压左边标题区了。
 */
.csb-biz {
  flex: 0 1 auto;
  min-width: 148px;
  max-width: 268px;
  width: fit-content;
}

/*
 * 关键：naive 多选那行标签（.n-base-selection-tags）默认 flex-wrap: wrap，
 * 宽度不够时会换行、把选择框从 34px 顶成两行高，整条工具栏跟着变高。
 * 这里锁成单行 —— 配合 max-tag-count（只渲染 1 个标签 + 「+N」）本来就装得下，
 * 兜底是为了极端窄屏下也绝不换行。
 */
.csb-biz :deep(.n-base-selection-tags) {
  flex-wrap: nowrap;
}

/*
 * 图标统一 16px。
 *
 * 必须写成 :deep()：SvgIcon（src/components/custom/svg-icon.vue）自己带了一个空的
 * <style scoped>，所以它渲染出的根 <svg> 只挂 svg-icon 那个组件的 scope 属性，
 * 不挂本组件的 —— 写成 .csb-icon 会被编译成 .csb-icon[data-v-xxx]，一条也匹配不上
 * （图标尺寸退回继承的 14px，箭头上的 margin-left: auto 也会失效而停在中间）。
 * :deep() 把 scope 属性挪到祖先元素上，类名部分不带属性，才命中这个 <svg>。
 */
:deep(.csb-icon) {
  font-size: 16px;
}

/* 自定义「选择框」：外观对齐 naive 输入框，交互只改边框/文字色，不给底色 */
.csb-picker {
  display: flex;
  flex-shrink: 1;
  align-items: center;
  gap: 4px;
  min-width: 180px;
  max-width: 340px;
  height: 34px;
  padding: 0 8px;
  overflow: hidden;
  font-size: 14px;
  color: var(--rili-text-1);
  white-space: nowrap;
  cursor: pointer;
  background-color: var(--rili-bg-elevated);
  border: 1px solid var(--rili-input-border);
  border-radius: 6px;
  box-sizing: border-box;
}

.csb-picker:hover {
  border-color: var(--rili-input-border-hover);
}

/* 键盘导航才画焦点环，鼠标点击后不留「常驻按下」观感 */
.csb-picker:focus-visible {
  outline: 1px solid var(--rili-primary);
  outline-offset: -1px;
}

.csb-picker-empty {
  color: var(--rili-text-4);
}

/*
 * 已选标签的文字宽度：56px ≈ 3～4 个汉字（中文姓名绝大多数装得下），再长省略。
 * 和 MAX_VISIBLE_TAGS 成对算过：单个小标签约 88px（姓名 + 关闭按钮 + 内边距），
 * 3 个 + 2 个间距 + 「+N」+ 下拉箭头 + 左右内边距 ≈ 334px，不超过 .csb-picker 的 340px 上限，
 * 所以「3 个标签」和「框宽上限」不会互相打架（多出来的只进计数，不再撑宽，也不会挤掉箭头）。
 */
.csb-picker :deep(.n-tag__content) {
  max-width: 56px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.csb-picker-more {
  flex-shrink: 0;
  color: var(--rili-text-2);
}

/*
 * 下拉箭头钉在框内右侧：margin-left: auto 把剩余空间全吃给它左边，
 * 已选 1 个标签还是 3 个标签，箭头都贴右边，和 naive 选择框的观感一致。
 * 同样必须走 :deep()（原因见上面 .csb-icon 的注释）。
 */
.csb-picker :deep(.csb-picker-arrow) {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--rili-text-2);
}
</style>
