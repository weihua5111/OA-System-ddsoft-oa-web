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
 *  5. 已选人员/部门最多渲染 1 个标签 + 「+N」计数，保证工具栏高度与宽度恒定不跳动。
 */
import { computed, ref } from 'vue';
import { NInput, NSelect, NTag } from 'naive-ui';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import DeptSelectorModal from '@/components/DeptSelectorModal.vue';
import SvgIcon from '@/components/custom/svg-icon.vue';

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
  { label: '人员搜索', value: 'user' },
  { label: '部门搜索', value: 'dept' }
];

/** 业务类型 key 与 constants.ts 的 CREATE_MENU_ITEMS 对齐（okr / task / project / flow），其余为本检索项 */
const BIZ_ALL = 'all';
const BIZ_OPTIONS = [
  { label: '全部', value: BIZ_ALL },
  { label: '流程', value: 'flow' },
  { label: '任务', value: 'task' },
  { label: '项目', value: 'project' },
  { label: 'OKR目标', value: 'okr' },
  { label: '会议', value: 'meeting' },
  { label: '信息', value: 'info' },
  { label: '其他', value: 'other' }
];

/** 选择框里最多展示的标签数（其余折叠成 +N） */
const MAX_VISIBLE_TAGS = 1;

/** 关键词 */
const keyword = ref('');

/** 当前人员检索维度 */
const personScope = ref<PersonScope | null>(null);

/** 两个维度各自独立的已选值：切换维度时一起清空，不做「隐藏保留」以免条件与界面不一致 */
const pickedUsers = ref<PickedUser[]>([]);
const pickedDepts = ref<PickedDept[]>([]);

/** 业务类型，默认「全部」 */
const bizTypes = ref<string[]>([BIZ_ALL]);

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

/** 选择框的空态文案与提示（同时用作 aria-label） */
const pickerHint = computed(() => (personScope.value === 'dept' ? '选择部门' : '选择人员'));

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
    <NInput :value="keyword" class="csb-keyword" placeholder="搜索" clearable @update:value="keyword = $event">
      <template #prefix>
        <SvgIcon icon="mdi:magnify" class="csb-icon" />
      </template>
    </NInput>

    <!-- 第一步：选「人员搜索」还是「部门搜索」 -->
    <NSelect
      class="csb-scope"
      :value="personScope"
      :options="SCOPE_OPTIONS"
      placeholder="人员/部门"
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
      placeholder="业务数据"
      @update:value="onBizChange"
    />

    <!--
      两个选择器按维度懒挂载（v-if），理由有两个：
       1. DeptSelectorModal 在 onMounted 里就会拉部门树 —— 常驻挂载等于让这张「无数据源的静态复刻页」
          一进页面就打后端接口，既多余又可能报网络错误；
       2. UserSelector 体积大（组织树/分组/常用等一整套），没人选人时没必要进渲染树。
      维度一旦选定，选择框与选择器同时挂载，用户点选择框时 ref 必然已就绪。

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
  </div>
</template>

<style scoped lang="scss">
/*
 * 布局：横向一行，靠工具栏右端。
 * 窄屏时优先压缩搜索框（csb-keyword）和选择框（csb-picker），
 * 下拉框宽度固定，避免出现整行换行 / 溢出。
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

.csb-scope {
  flex-shrink: 0;
  width: 104px;
}

.csb-biz {
  flex-shrink: 0;
  width: 132px;
}

.csb-icon {
  font-size: 16px;
}

/* 自定义「选择框」：外观对齐 naive 输入框，交互只改边框/文字色，不给底色 */
.csb-picker {
  display: flex;
  flex-shrink: 1;
  align-items: center;
  min-width: 96px;
  max-width: 200px;
  height: 34px;
  padding: 0 8px;
  overflow: hidden;
  font-size: 14px;
  color: #1f2233;
  white-space: nowrap;
  cursor: pointer;
  background-color: #fff;
  border: 1px solid rgba(128, 128, 128, 0.2);
  border-radius: 6px;
  box-sizing: border-box;
}

.csb-picker:hover {
  border-color: rgba(128, 128, 128, 0.32);
}

/* 键盘导航才画焦点环，鼠标点击后不留「常驻按下」观感 */
.csb-picker:focus-visible {
  outline: 1px solid #0e62ff;
  outline-offset: -1px;
}

.csb-picker-empty {
  color: #cbccd2;
}

/* 标签文字超长省略，配合 max-width 保证框宽不撑爆工具栏 */
.csb-picker :deep(.n-tag__content) {
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.csb-picker-more {
  flex-shrink: 0;
  color: #525564;
}

.csb-picker-arrow {
  flex-shrink: 0;
  margin-left: auto;
  color: #525564;
}
</style>
