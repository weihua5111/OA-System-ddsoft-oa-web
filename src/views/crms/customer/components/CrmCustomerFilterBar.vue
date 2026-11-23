<script setup lang="ts">
/**
 * 客户筛选条
 *
 * 20261026-chenweihua：客户列表 / 公海 / 垃圾 / 筛选 四页共用同一套筛选维度，
 * 抽成组件是为了让「改了筛选没点查询就不生效」这件事在四页表现一致，
 * 也避免四个页面各写一遍下拉导致漏掉某个筛选项。
 *
 * <p><b>主筛选行严格按原型</b>：搜索关键词 / 客户状态 / 客户类型 / 客户星级 / 最后跟进(日期) / 查询 / 重置 / 高级筛选。
 * 早先的版本把「客户来源 / 所属行业 / 所在城市」也摆在主行里，
 * 与原型的行不一致且把行挤得换行 —— 这三项挪进「高级筛选」面板。
 *
 * 20261123-chenweihua：新增 collapsible 模式（可折叠筛选条，规范见
 * docs/20261108-可折叠搜索筛选条实现指南.md）：默认只留「客户名称搜索 + 展开按钮」，
 * 其余条件收进折叠区，点按钮才展开；整条恒为一行（nowrap），放不下横向滚动。
 * 收起只是移出渲染树、不清已选值，条件仍在生效 —— 收起态给按钮画强调点提示。
 * 客户列表页启用；公海 / 垃圾 / 筛选三页不传该 prop，行为与改造前完全一致。
 */
import { computed, onMounted, ref } from 'vue';
import type { CrmCustomerStatus, CrmCustomerType } from '@/types/api/crms';
import SvgIcon from '@/components/custom/svg-icon.vue';
import { CRM_CUSTOMER_LEVEL_OPTIONS, CRM_CUSTOMER_STATUS_OPTIONS, CRM_CUSTOMER_TYPE_OPTIONS } from './customerFilters';
import type { CrmCustomerFilters } from './customerFilters';
import CrmCustomerAdvancedPanel from './CrmCustomerAdvancedPanel.vue';
import { useCrmUserOptions } from './useCrmUserOptions';

interface Props {
  filters: CrmCustomerFilters;
  loading?: boolean;
  /** 客户筛选页把关键词放到页头的「快速搜索」里，这里关掉避免两个输入框 */
  showKeyword?: boolean;
  /**
   * 高级筛选面板默认展开。
   *
   * 20261029-chenweihua：原型《高级筛选》整页就是「筛选面板展开」的状态 ——
   * 这一页进页面就该看到九行条件，不是点一下才出来。
   */
  advancedDefaultOpen?: boolean;
  /**
   * 高级筛选面板上要显示哪些行（原型《设置字段》管的就是这件事）。
   *
   * 20261029-chenweihua：不传就全显示 —— 客户列表 / 公海 / 垃圾三页没有「设置字段」入口，
   * 只有高级筛选页有，所以只有那一页会传进来。
   */
  visibleFields?: string[];
  /**
   * 可折叠模式（20261123-chenweihua）。
   *
   * 默认 false：不传时结构与换行行为和改造前一致，存量调用方零影响。
   * true 时：最左常驻「客户名称」搜索框 + 展开按钮，其余条件收进折叠区，整条恒单行。
   */
  collapsible?: boolean;
}

const props = withDefaults(defineProps<Props>(), { collapsible: false, advancedDefaultOpen: false });

const emit = defineEmits<{
  'update:filters': [CrmCustomerFilters];
  search: [];
  reset: [];
}>();

/** 高级面板的「归属人员」选项：在这里装载，四个调用方就都能用上 */
const userOptions = useCrmUserOptions();

/** 高级筛选面板是否展开 */
const advancedShow = ref(props.advancedDefaultOpen);

/**
 * 20261123-chenweihua：折叠区（关键词/状态/类型/星级/最后跟进/查询重置）是否展开，默认收起。
 * 只在 collapsible 模式下有意义；开合只切换渲染，不清值、不触发查询。
 */
const filtersOpen = ref(false);

/**
 * 20261123-chenweihua：收起态下折叠区是否有条件正在生效（给展开按钮画强调点用）。
 * 只看折叠区里的条件 —— 客户名称框常驻可见，不需要提示。
 */
const filtersActive = computed(() =>
  Boolean(
    props.filters.keyword.trim() ||
    props.filters.status ||
    props.filters.customerType ||
    props.filters.level ||
    props.filters.lastFollowupStart ||
    props.filters.lastFollowupEnd
  )
);

/**
 * 打开高级筛选面板。
 *
 * 20261027-chenweihua：公海 / 垃圾客户页的「高级筛选」按钮在**工具栏**上，
 * 而高级面板长在筛选栏里 —— 这里把开关暴露出去，工具栏按钮才能打开它。
 */
function openAdvanced(): void {
  advancedShow.value = true;
}

defineExpose({ openAdvanced });

function update(next: Partial<CrmCustomerFilters>): void {
  emit('update:filters', { ...props.filters, ...next });
}

/** 可清空的输入框回传 null，这里统一收敛成空串 —— 筛选模型里这些字段是 string */
function onKeywordChange(value: string | null): void {
  update({ keyword: value ?? '' });
}

/**
 * 20261123-chenweihua：常驻「客户名称」搜索框的回写。
 * 与 keyword（名称 OR 编号）不同，这个条件后端只落在 customer_name 上。
 */
function onCustomerNameChange(value: string | null): void {
  update({ customerName: value ?? '' });
}

/** 下拉回传的是 string，枚举字段在这里收窄，避免把任意字符串塞进 Query */
function onStatusChange(value: string | null): void {
  update({ status: value as CrmCustomerStatus | null });
}

function onTypeChange(value: string | null): void {
  update({ customerType: value as CrmCustomerType | null });
}

function onLevelChange(value: string | null): void {
  update({ level: value });
}

/** 最后跟进时间区间：Naive UI 的 daterange 回传毫秒时间戳 */
function onFollowupRangeChange(value: [number, number] | null): void {
  if (!value) {
    update({ lastFollowupStart: null, lastFollowupEnd: null });
    return;
  }
  update({
    lastFollowupStart: formatDateTime(value[0]),
    lastFollowupEnd: formatDateTime(value[1])
  });
}

/** 毫秒时间戳 → yyyy-MM-dd HH:mm:ss（后端接收的日期时间格式） */
function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number): string => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}:${pad(date.getSeconds())}`;
}

/** 解析回显用的时间戳 */
function followupRange(): [number, number] | null {
  const start = props.filters.lastFollowupStart;
  const end = props.filters.lastFollowupEnd;
  if (!start || !end) return null;
  const startAt = new Date(start.replace(' ', 'T')).getTime();
  const endAt = new Date(end.replace(' ', 'T')).getTime();
  if (Number.isNaN(startAt) || Number.isNaN(endAt)) return null;
  return [startAt, endAt];
}

onMounted(() => {
  userOptions.load().catch(() => undefined);
});
</script>

<template>
  <div class="crm-filter-bar crm-filter-row" :class="{ 'crm-filter-bar--collapsible': collapsible }">
    <!--
 20261123-chenweihua：控件行独立成一层 —— 折叠模式下这一行恒单行（nowrap + 横向滚动），
         高级面板放在行外作兄弟节点，展开时仍独占整行、不参与横向滚动。
-->
    <div class="crm-filter-bar__line">
      <!--
        20261123-chenweihua：前置插槽 —— 客户列表页把「数据范围」下拉放进来，
        与筛选条同处一行（位于搜索框左侧）。不传插槽的调用方（公海/垃圾/筛选）零影响。
      -->
      <slot name="prefix" />
      <!-- 折叠模式：客户名称搜索常驻最左 + 展开/收起按钮 -->
      <template v-if="collapsible">
        <NInput
          class="crm-filter-bar__name"
          :value="filters.customerName"
          placeholder="搜索客户名称"
          clearable
          @update:value="onCustomerNameChange"
          @keyup.enter="emit('search')"
        >
          <template #prefix>
            <SvgIcon icon="mdi:magnify" class="crm-filter-bar__icon" />
          </template>
        </NInput>

        <!--
          展开/收起筛选：原生 button，Enter / Space 由浏览器负责，不用手写键盘事件。
          高度、圆角、描边对齐输入框，让两者看着是「一组」。
        -->
        <button
          type="button"
          class="crm-filter-bar__toggle"
          :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
          :aria-expanded="filtersOpen"
          :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
          :title="filtersOpen ? '收起筛选' : '展开筛选'"
          @click="filtersOpen = !filtersOpen"
        >
          <SvgIcon icon="mdi:filter-variant" class="crm-filter-bar__icon" />
          <SvgIcon icon="mdi:chevron-down" class="crm-filter-bar__icon crm-filter-bar__toggle-arrow" />
        </button>
      </template>

      <!-- 非折叠模式整块渲染（与改造前一致）；折叠模式下点展开才渲染，收起不清值 -->
      <template v-if="!collapsible || filtersOpen">
        <NInput
          v-if="showKeyword !== false"
          class="crm-filter-bar__keyword"
          :value="filters.keyword"
          placeholder="搜索关键词"
          clearable
          @update:value="onKeywordChange"
        />
        <NSelect
          class="crm-filter-bar__item"
          :value="filters.status"
          :options="CRM_CUSTOMER_STATUS_OPTIONS"
          placeholder="客户状态"
          clearable
          @update:value="onStatusChange"
        />
        <NSelect
          class="crm-filter-bar__item"
          :value="filters.customerType"
          :options="CRM_CUSTOMER_TYPE_OPTIONS"
          placeholder="客户类型"
          clearable
          @update:value="onTypeChange"
        />
        <NSelect
          class="crm-filter-bar__item"
          :value="filters.level"
          :options="CRM_CUSTOMER_LEVEL_OPTIONS"
          placeholder="客户星级"
          clearable
          @update:value="onLevelChange"
        />
        <NDatePicker
          class="crm-filter-bar__range"
          type="daterange"
          :value="followupRange()"
          clearable
          placeholder="最后跟进"
          @update:value="onFollowupRangeChange"
        />
        <!--
 20261123-chenweihua：NSpace 不传 align 时子项容器默认拉伸到行高，
         「高级筛选」文字按钮比查询/重置矮一截、贴在容器顶部，文字看着偏上，
         这里让三个按钮统一垂直居中 
-->
        <NSpace :size="8" :wrap="false" align="center">
          <NButton type="primary" :loading="loading" @click="emit('search')">查询</NButton>
          <NButton @click="emit('reset')">重置</NButton>
          <NButton text type="primary" @click="advancedShow = !advancedShow">高级筛选</NButton>
        </NSpace>
      </template>
    </div>

    <!-- 原型的「高级筛选」是一个展开面板，不是另一个页面；面板行为不受折叠模式影响 -->
    <CrmCustomerAdvancedPanel
      v-if="advancedShow"
      :filters="props.filters"
      :user-options="userOptions.options.value"
      :visible-fields="props.visibleFields"
      @update:filters="v => emit('update:filters', v)"
      @search="emit('search')"
      @reset="emit('reset')"
    />
  </div>
</template>

<style scoped>
/*
20261123-chenweihua：根改成纵向两截（控件行 + 高级面板）。
非折叠模式下控件行照旧 wrap，视觉与改造前一致；crm-filter-row 全局类只管底色/内边距，不冲突。
*/
.crm-filter-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.crm-filter-bar__line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.crm-filter-bar__keyword {
  width: 200px;
}

.crm-filter-bar__item {
  width: 150px;
}

.crm-filter-bar__range {
  width: 240px;
}

/* 折叠模式：整条恒一行，放不下横向滚动（下拉菜单 teleport 到 body，不会被裁） */
.crm-filter-bar--collapsible .crm-filter-bar__line {
  flex-wrap: nowrap;
  overflow-x: auto;
}

/* 各控件不被压缩，宁可整行滚动也不挤成半截 */
.crm-filter-bar--collapsible .crm-filter-bar__line > * {
  flex-shrink: 0;
}

/*
名称框是唯一可压缩项（有 120px 下限），窄屏先压它。
须与上面的 > * 同特异性且后置，flex 简写里的 shrink:1 才能覆盖它。
*/
.crm-filter-bar--collapsible .crm-filter-bar__name {
  flex: 0 1 200px;
  min-width: 120px;
}

/*
展开/收起按钮：与输入框同规格（34px 高 / 6px 圆角）。
hover 只变图标色与描边、不给底色 —— 收起时右侧控件整体消失会让本按钮移位，
指针静止不重算 :hover，底色会残留成「常驻按下」。
*/
.crm-filter-bar__toggle {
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

.crm-filter-bar__toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

/* 键盘导航才画焦点环，鼠标点击后不留常驻描边 */
.crm-filter-bar__toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

/* 展开态：图标用主色 */
.crm-filter-bar__toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

/* 箭头：展开后翻 180°（收起朝下＝可展开，展开朝上＝可收起） */
.crm-filter-bar__toggle :deep(.crm-filter-bar__toggle-arrow) {
  transition: transform 0.15s ease;
}

.crm-filter-bar__toggle.is-open :deep(.crm-filter-bar__toggle-arrow) {
  transform: rotate(180deg);
}

/* 收起后折叠区仍有条件生效的提示点（按钮是 flex 容器，::after 即一枚圆点） */
.crm-filter-bar__toggle.is-active::after {
  width: 5px;
  height: 5px;
  content: '';
  background-color: rgb(var(--primary-color, 0 122 255));
  border-radius: 50%;
}

/*
图标统一 16px。必须走 :deep()：SvgIcon 渲染出的根 svg 只挂它自己组件的 scope 属性，
写成 .crm-filter-bar__icon 会被编译成带本组件 data-v 的选择器，一条也匹配不上。
*/
:deep(.crm-filter-bar__icon) {
  font-size: 16px;
}
</style>
