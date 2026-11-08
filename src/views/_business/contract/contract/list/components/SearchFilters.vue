<script setup lang="ts">
/**
 * 合同搜索筛选组件
 *
 * 提供合同列表的搜索和筛选功能
 *
 * 20261108-chenweihua：改为可折叠筛选条。合同名称输入框常驻，其余条件（类型 / 付款类型 /
 * 状态 / 签订时间 / 负责人三项）连同「重置」一起收进折叠区，点「展开筛选」才出现。
 * 原来那套「展开高级搜索」的文字按钮并进这一个折叠层：两级折叠对用户是多余的一次点击，
 * 而且折叠态本来就把条件藏起来了，再套一层只会让「展开」出现什么变得不可预期。
 * <p>
 * 收起只是把条件移出渲染树，不清已选值，重新展开接着用；条件此时仍在生效，
 * 所以收起态给按钮加一个主色提示点。规范见 docs/20261108-可折叠筛选条实现指南.md。
 */
import { computed, ref } from 'vue';
// 2026-11-04 chenweihua：去掉 NForm/NGrid 栅格布局，改为内联定宽控件，放进列表工具栏后不再撑满整行
import { NButton, NDatePicker, NInput, NSelect } from 'naive-ui';
import SvgIcon from '@/components/custom/svg-icon.vue';
import type { ContractQuery, ContractStatus, ContractType, PaymentType } from '../../types';

interface Props {
  /** 查询参数 */
  queryParams: ContractQuery;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: 'search', params: ContractQuery): void;
  (e: 'reset'): void;
}>();

/** 合同类型选项 */
const contractTypeOptions = [
  { label: '全部类型', value: '' },
  { label: '正式合同', value: '1' },
  { label: '临时合同', value: '2' },
  { label: '编外合同', value: '3' }
];

/** 付款类型选项 */
const paymentTypeOptions = [
  { label: '全部', value: '' },
  { label: '收款', value: '1' },
  { label: '付款', value: '2' }
];

/** 状态选项 */
const statusOptions = [
  { label: '全部状态', value: '' },
  { label: '草稿', value: '0' },
  { label: '履行中', value: '1' },
  { label: '已违约', value: '2' },
  { label: '已到期', value: '3' },
  { label: '已完成', value: '4' },
  { label: '已归档', value: '5' }
];

/** 搜索关键字 */
const searchKeyword = ref(props.queryParams.name || '');

/** 合同类型 */
const contractType = ref<ContractType | ''>(props.queryParams.type || '');

/** 付款类型 */
const paymentType = ref<PaymentType | ''>(props.queryParams.paymentType || '');

/** 状态筛选 */
const statusFilter = ref<ContractStatus | ''>(props.queryParams.status || '');

/** 签订时间范围 */
const signDateRange = ref<[number, number] | null>(null);

/** 负责人三项（原「高级搜索」区，现在跟着同一次展开一起出现） */
const advancedParams = ref({
  principalName: '',
  principalOffice: '',
  principalPost: ''
});

/**
 * 20261108-chenweihua：折叠区是否展开，默认收起。
 * <p>
 * 只留「合同名称 + 搜索 + 展开按钮」一行；展开/收起只影响渲染，不触发查询，
 * 查询仍由「搜索」按钮或输入框回车发起。
 */
const filtersOpen = ref(false);

/**
 * 收起态下是否仍有筛选条件在生效（给展开按钮画提示点用）。
 * <p>
 * 只看折叠区里的条件：它们为空即等价于不加过滤；合同名称常驻在折叠区外，
 * 界面上一直看得见，所以不计入这里，免得收起态凭空多出一个提示点。
 */
const filtersActive = computed(
  () =>
    Boolean(contractType.value) ||
    Boolean(paymentType.value) ||
    Boolean(statusFilter.value) ||
    signDateRange.value !== null ||
    Boolean(advancedParams.value.principalName) ||
    Boolean(advancedParams.value.principalOffice) ||
    Boolean(advancedParams.value.principalPost)
);

/*
 * 20261108-chenweihua：折叠分支的受控回写。
 * 不写带参 v-model（vue/no-v-model-argument 判 error），改 :value + @update:value，
 * 回写时把 naive 的宽类型收敛回本组件的窄类型。
 */
function onKeywordChange(value: string) {
  searchKeyword.value = value;
}

function onContractTypeChange(value: string | number | null) {
  contractType.value = (value ?? '') as ContractType | '';
}

function onPaymentTypeChange(value: string | number | null) {
  paymentType.value = (value ?? '') as PaymentType | '';
}

function onStatusChange(value: string | number | null) {
  statusFilter.value = (value ?? '') as ContractStatus | '';
}

function onSignDateChange(value: [number, number] | null) {
  signDateRange.value = value;
}

function onPrincipalNameChange(value: string) {
  advancedParams.value.principalName = value;
}

function onPrincipalOfficeChange(value: string) {
  advancedParams.value.principalOffice = value;
}

function onPrincipalPostChange(value: string) {
  advancedParams.value.principalPost = value;
}

/** 执行搜索 */
function handleSearch() {
  const params: ContractQuery = {
    ...props.queryParams,
    pageNo: 1,
    name: searchKeyword.value || undefined,
    type: contractType.value || undefined,
    paymentType: paymentType.value || undefined,
    status: statusFilter.value || undefined,
    // 折叠只影响显示，已填的高级条件照样参与查询：不然「收起」会静默放宽结果集
    principalName: advancedParams.value.principalName || undefined,
    principalOffice: advancedParams.value.principalOffice || undefined,
    principalPost: advancedParams.value.principalPost || undefined
  };

  // 收起时不再清掉已选时间：清空日期要靠 clearable，不能因为收起就丢条件
  if (signDateRange.value) {
    const [start, end] = signDateRange.value;
    params.startSignTime = new Date(start).toISOString().split('T')[0];
    params.endSignTime = new Date(end).toISOString().split('T')[0];
  }

  emit('search', params);
}

/** 重置搜索 */
function handleReset() {
  searchKeyword.value = '';
  contractType.value = '';
  paymentType.value = '';
  statusFilter.value = '';
  signDateRange.value = null;
  advancedParams.value = {
    principalName: '',
    principalOffice: '',
    principalPost: ''
  };
  emit('reset');
}
</script>

<template>
  <div class="search-filters">
    <div class="sf-bar">
      <!-- 关键词：常驻，带放大镜前缀 -->
      <NInput
        :value="searchKeyword"
        class="filter-input"
        placeholder="请输入合同名称"
        clearable
        @update:value="onKeywordChange"
        @keyup.enter="handleSearch"
      >
        <template #prefix>
          <SvgIcon icon="mdi:magnify" class="sf-icon" />
        </template>
      </NInput>

      <!--
        展开 / 收起筛选：原生 button，Enter / Space 交给浏览器，不手写键盘事件；
        高度、圆角与同排的输入框 / 下拉框（medium，34px）对齐，让整条看着是一组。
      -->
      <button
        type="button"
        class="sf-toggle"
        :class="{ 'is-open': filtersOpen, 'is-active': !filtersOpen && filtersActive }"
        :aria-expanded="filtersOpen"
        :aria-label="filtersOpen ? '收起筛选' : '展开筛选'"
        :title="filtersOpen ? '收起筛选' : '展开筛选'"
        @click="filtersOpen = !filtersOpen"
      >
        <SvgIcon icon="mdi:filter-variant" class="sf-icon" />
        <SvgIcon icon="mdi:chevron-down" class="sf-icon sf-toggle-arrow" />
      </button>

      <!--
        折叠区：默认不渲染。
        用 <template v-if> 而不是包一层 div —— 包成 div 时它在 .sf-bar 里是一个整体，
        宽到一整行时会独占一行，把「搜索」挤到下一行的行首；用 template 让条件直接成为
        .sf-bar 的子项，跟关键词、按钮同一条流，按可用宽度自然折行。
      -->
      <template v-if="filtersOpen">
        <NSelect
          :value="contractType"
          class="filter-select"
          :options="contractTypeOptions"
          placeholder="合同类型"
          clearable
          @update:value="onContractTypeChange"
        />

        <NSelect
          :value="paymentType"
          class="filter-select"
          :options="paymentTypeOptions"
          placeholder="付款类型"
          clearable
          @update:value="onPaymentTypeChange"
        />

        <NSelect
          :value="statusFilter"
          class="filter-select"
          :options="statusOptions"
          placeholder="合同状态"
          clearable
          @update:value="onStatusChange"
        />

        <NDatePicker
          :value="signDateRange"
          class="filter-date"
          type="daterange"
          clearable
          @update:value="onSignDateChange"
        />

        <NInput
          :value="advancedParams.principalName"
          class="filter-input"
          placeholder="负责人姓名"
          clearable
          @update:value="onPrincipalNameChange"
        />

        <NInput
          :value="advancedParams.principalOffice"
          class="filter-input"
          placeholder="负责人部门"
          clearable
          @update:value="onPrincipalOfficeChange"
        />

        <NInput
          :value="advancedParams.principalPost"
          class="filter-input"
          placeholder="负责人岗位"
          clearable
          @update:value="onPrincipalPostChange"
        />

        <!-- 重置跟着条件走：收起态没有条件要清，就不占一个按钮位 -->
        <NButton @click="handleReset">重置</NButton>
      </template>

      <NButton type="primary" @click="handleSearch">搜索</NButton>
    </div>
  </div>
</template>

<style scoped>
/* 2026-11-04 chenweihua：作为工具栏的一部分，不再单独占一块卡片区域 */
.search-filters {
  flex: 1 1 auto;
  min-width: 0;
}

/*
整条筛选条：收起态只有「名称 + 展开按钮 + 搜索」一行；
展开后条件变多，交给外层换行（工具栏左侧本身可换行），不会把页面撑出横向滚动。
*/
.sf-bar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}

.filter-input {
  width: 160px;
}

.filter-select {
  width: 112px;
}

.filter-date {
  width: 230px;
}

/* 折叠区条件与常驻控件共用 .sf-bar 的 gap，不再单独一层容器 */

/*
展开 / 收起按钮：与同排控件同规格（本仓库 common 高度是 32px、圆角 6px，
指南里的 34px 是 naive 默认 medium 的值，照抄会比同排输入框高出 2px、看着不成组）。
hover 只变图标色与描边、不给底色 —— 收起时右侧条件整体消失会让本按钮移位，
指针静止不重算 :hover，底色会残留成「常驻按下」（日历域 CalendarSearchBar 同款坑）。
*/
.sf-toggle {
  display: flex;
  flex-shrink: 0;
  gap: 2px;
  align-items: center;
  height: 32px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background-color: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 6px;
  box-sizing: border-box;
}

.sf-toggle:hover {
  color: rgb(var(--primary-color, 0 122 255));
  border-color: rgb(var(--primary-color, 0 122 255) / 0.35);
}

/* 键盘导航才画焦点环，鼠标点击后不留常驻描边 */
.sf-toggle:focus-visible {
  outline: 1px solid rgb(var(--primary-color, 0 122 255));
  outline-offset: -1px;
}

/* 展开态：图标用主色 */
.sf-toggle.is-open {
  color: rgb(var(--primary-color, 0 122 255));
}

/* 箭头：展开后翻 180°（收起朝下＝可展开，展开朝上＝可收起） */
.sf-toggle :deep(.sf-toggle-arrow) {
  transition: transform 0.15s ease;
}

.sf-toggle.is-open :deep(.sf-toggle-arrow) {
  transform: rotate(180deg);
}

/*
收起后仍有筛选条件生效的提示点。
画在按钮上：收起态整条筛选条只剩「名称 + 搜索 + 这个按钮」，提示放这儿才看得见。
*/
.sf-toggle.is-active::after {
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
写成 .sf-icon 会被编译成 .sf-icon[data-v-xxx]，一条也匹配不上。
*/
:deep(.sf-icon) {
  font-size: 16px;
}
</style>
