<script setup lang="ts">
/**
 * 通用「关联数据选择器」弹窗
 *
 * 20261110-chenweihua:
 * 解决的是一类反复出现的交互 ——「从别的业务模块里挑一条数据挂到当前对象上」。
 * OKR 的目标 / KR 要关联任务、项目、合同、客户……每个模块各写一个选择弹窗，
 * 就会各抄一套分页与字段映射，分页字段名（page / pageNo / pageNum）传错也没人兜得住。
 * 所以这里只留一个组件：调用方用 modules 指定这次允许选哪几类，
 * 取数与字段映射全部下沉到 relate-picker/modules.ts 的 adapter 里，
 * 组件主体只看归一后的 { rows, total }，新增业务类型只加 adapter、不动本文件。
 *
 * 交互按线框稿：左侧业务类型列 → 右上搜索 → 右侧单选高亮的表格 → 底部确认 + 表格自带分页。
 * 用户明确「选完数据点确认即可」，因此不做多选勾选框，multiple 只是允许累加选中多行。
 * naive-ui 组件走本仓库的自动导入（unplugin-vue-components + NaiveUiResolver），不显式 import。
 */
import { computed, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import type { RelatePickedItem, RelateType } from './relate-picker/modules';
import { resolveRelateModules } from './relate-picker/modules';

interface Props {
  /** 弹窗显隐，配合 emit('update:show') 支持 v-model:show */
  show: boolean;
  /** 本次允许选择的业务类型，数组第一项为默认选中 */
  modules: RelateType[];
  /** 是否允许多选，默认单选 */
  multiple?: boolean;
  /** 弹窗标题 */
  title?: string;
  /**
   * 当前页要隐藏的记录 id（如目标详情里关联「目标」时排除自己）。
   *
   * 20261110-chenweihua：后端各列表端点没有排除参数，因此这是**纯前端过滤**：
   * 分页器的 total 仍是后端给的总数，被排除的那条只是不在表格里出现。
   * 刻意不去改 total —— 前端猜出来的页数与后端真实页数一旦不一致，翻页会出现空页，
   * 比「少看到一条自己」更难解释。真正的拦截由后端的「不能与自身建立关联」兜底。
   */
  excludeIds?: string[];
}

const props = withDefaults(defineProps<Props>(), {
  multiple: false,
  excludeIds: () => [],
  title: '选择关联数据'
});

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', items: RelatePickedItem[]): void;
}>();

// 组件名用于 keep-alive 与 devtools 识别；本仓 lint 要求 defineProps / defineEmits 排在最前，故放在宏末尾
defineOptions({ name: 'RelatePickerModal' });

/**
 * 弹窗尺寸：与仓库其它选择器弹窗一样用内联宽度（DeptSelectorModal、RoleSelectorModal 同写法）。
 * 写成脚本常量而不是模板字面量，是为了避开 vue/no-static-inline-styles（内联样式会被 naive
 * 原样透传到卡片根节点，比 scoped 样式穿 teleport 更可靠）。
 */
const MODAL_STYLE = { width: '860px', maxWidth: '94vw' } as const;

/** 每页条数默认值，与分页器的 pageSizes 对齐 */
const DEFAULT_PAGE_SIZE = 10;

/** 左侧可选类型（已按 modules 顺序过滤掉非法值） */
const moduleList = computed(() => resolveRelateModules(props.modules ?? []));

const activeType = ref<RelateType>(moduleList.value[0]!.type);
/** 输入框里的关键字：只在回车 / 点搜索时才落到 appliedKeyword，避免边打字边打接口 */
const keywordInput = ref('');
const appliedKeyword = ref('');

const rows = ref<RelatePickedItem[]>([]);
const picked = ref<RelatePickedItem[]>([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(DEFAULT_PAGE_SIZE);
const loading = ref(false);
/** 取数失败标记：列表区显示「加载失败」空态，而不是弹二次错误提示 */
const failed = ref(false);

/**
 * 请求序号，用来丢弃过期响应。
 * 20261110-chenweihua:快速连点左侧类型会并发多个请求，晚到的旧响应若不过滤，
 * 会把上一个类型的行盖在当前类型下面（看着就是「数据串了」）。
 */
let requestSeq = 0;

const currentAdapter = computed(() => {
  const adapters = moduleList.value;
  return adapters.find(item => item.type === activeType.value) ?? adapters[0]!;
});

/** 当前类型的接口是否支持关键字（日程不支持，见 modules.ts 的 searchPlaceholder 说明） */
const supportsKeyword = computed(() => currentAdapter.value.searchPlaceholder !== null);

const pickedKeys = computed(() => new Set(picked.value.map(item => `${item.type}:${item.id}`)));

const emptyText = computed(() => (failed.value ? '加载失败' : '暂无数据'));

const confirmDisabled = computed(() => loading.value || picked.value.length === 0);

const tableColumns = computed<DataTableColumns<RelatePickedItem>>(() =>
  currentAdapter.value.columns.map(column => ({
    title: column.title,
    key: column.key,
    width: column.width,
    ellipsis: { tooltip: true }
  }))
);

/** remote 分页：数据由 adapter 按页取回，表格不再本地裁剪 */
const pagination = computed(() => ({
  page: page.value,
  pageSize: pageSize.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [10, 20, 50],
  prefix: () => `共 ${total.value} 条`
}));

async function load() {
  const adapter = currentAdapter.value;
  requestSeq += 1;
  const seq = requestSeq;
  loading.value = true;
  failed.value = false;
  try {
    const result = await adapter.fetch({
      keyword: supportsKeyword.value ? appliedKeyword.value : '',
      page: page.value,
      pageSize: pageSize.value
    });
    if (seq !== requestSeq) return;
    // excludeIds 只隐藏当前页的行，见 Props 上的注释（前端过滤、不动 total）
    rows.value = props.excludeIds.length ? result.rows.filter(row => !props.excludeIds.includes(row.id)) : result.rows;
    total.value = result.total;
  } catch {
    // 服务层已统一弹过错误提示，这里只置空列表 + 显示空态文案，不再重复提示
    if (seq !== requestSeq) return;
    rows.value = [];
    total.value = 0;
    failed.value = true;
  } finally {
    if (seq === requestSeq) loading.value = false;
  }
}

function resetState() {
  activeType.value = moduleList.value[0]!.type;
  keywordInput.value = '';
  appliedKeyword.value = '';
  rows.value = [];
  picked.value = [];
  total.value = 0;
  page.value = 1;
  pageSize.value = DEFAULT_PAGE_SIZE;
  failed.value = false;
}

function handleSwitchType(type: RelateType) {
  if (type === activeType.value) return;
  activeType.value = type;
  // 换类型后关键字未必还成立（如切到不支持搜索的日程），一并清掉重来
  keywordInput.value = '';
  appliedKeyword.value = '';
  page.value = 1;
  load();
}

function handleSearch() {
  appliedKeyword.value = supportsKeyword.value ? keywordInput.value.trim() : '';
  page.value = 1;
  load();
}

/**
 * NInput 用 :value + @update:value 手动绑定，而不是 v-model:value：
 * 本仓 eslint 开着 vue/no-v-model-argument（带参 v-model 一律报 error），写在这里只为让输入框可控。
 */
function handleKeywordInput(value: string) {
  keywordInput.value = value;
}

/**
 * 点清空图标 = 立刻按空关键字重新取数。
 * 20261110-chenweihua:这里不复用 handleSearch，是因为 naive 的 clear 与 update:value 两个事件
 * 的先后顺序不由我们保证，若先收到 clear，读到的还是清空前的关键字，会出现「点了清空但列表还是旧结果」。
 */
function handleClear() {
  keywordInput.value = '';
  appliedKeyword.value = '';
  page.value = 1;
  load();
}

function handlePageChange(value: number) {
  page.value = value;
  load();
}

function handlePageSizeChange(value: number) {
  pageSize.value = value;
  page.value = 1;
  load();
}

function rowKey(row: RelatePickedItem) {
  return row.id;
}

function rowClassName(row: RelatePickedItem) {
  return pickedKeys.value.has(`${row.type}:${row.id}`) ? 'is-picked' : '';
}

function rowProps(row: RelatePickedItem) {
  return {
    style: 'cursor: pointer;',
    onClick: () => handlePick(row)
  };
}

/** 单选直接替换；多选在同一张表里累加，再点一次取消，跨类型的选择也会保留 */
function handlePick(row: RelatePickedItem) {
  const key = `${row.type}:${row.id}`;
  if (!props.multiple) {
    picked.value = [row];
    return;
  }
  const next = picked.value.filter(item => `${item.type}:${item.id}` !== key);
  if (next.length === picked.value.length) next.push(row);
  picked.value = next;
}

function handleConfirm() {
  if (!picked.value.length) return;
  emit('confirm', [...picked.value]);
  emit('update:show', false);
}

function handleVisibleChange(value: boolean) {
  emit('update:show', value);
}

// 每次打开都回到 modules 第一项，避免上次停在别的类型上让调用方看到意料外的列表
watch(
  () => props.show,
  value => {
    if (value) {
      resetState();
      load();
    }
  },
  { immediate: true }
);
</script>

<script lang="ts">
/**
 * 20261110-chenweihua:类型定义住在 relate-picker/modules.ts（adapter 也要用），
 * 这里转出给调用方，接线时直接 RelatePickerModal.vue 一处 import 就够，
 * 不用再去组件目录下翻内部文件夹。
 */
export type { RelatePickedItem, RelateType } from './relate-picker/modules';
</script>

<template>
  <NModal
    :show="props.show"
    preset="card"
    :title="props.title"
    class="relate-picker-modal"
    :style="MODAL_STYLE"
    :bordered="false"
    :segmented="{ content: true, footer: true }"
    @update:show="handleVisibleChange"
  >
    <div class="relate-picker">
      <div class="relate-picker__types">
        <div
          v-for="item in moduleList"
          :key="item.type"
          class="relate-picker__type"
          :class="{ 'is-active': item.type === activeType }"
          @click="handleSwitchType(item.type)"
        >
          {{ item.label }}
        </div>
      </div>

      <div class="relate-picker__main">
        <div class="relate-picker__toolbar">
          <NInput
            :value="keywordInput"
            class="relate-picker__search"
            :placeholder="currentAdapter.searchPlaceholder ?? '该类型不支持搜索'"
            :disabled="!supportsKeyword"
            clearable
            @update:value="handleKeywordInput"
            @keyup.enter="handleSearch"
            @clear="handleClear"
          />
          <NButton type="primary" :disabled="!supportsKeyword" @click="handleSearch">搜索</NButton>
          <!-- 日程接口没有 keyword 字段，直接说明不支持，而不是把关键字传下去假装能搜 -->
          <span v-if="!supportsKeyword" class="relate-picker__hint">该类型暂不支持关键字搜索</span>
        </div>

        <div class="relate-picker__table">
          <NDataTable
            :remote="true"
            :columns="tableColumns"
            :data="rows"
            :loading="loading"
            :row-key="rowKey"
            :row-props="rowProps"
            :row-class-name="rowClassName"
            :pagination="pagination"
            :max-height="360"
            :single-line="false"
            size="small"
            @update:page="handlePageChange"
            @update:page-size="handlePageSizeChange"
          >
            <template #empty>
              <NEmpty :description="emptyText" size="small" />
            </template>
          </NDataTable>
        </div>
      </div>
    </div>

    <template #footer>
      <div class="relate-picker__footer">
        <div class="relate-picker__footer-left">
          <NButton type="primary" :disabled="confirmDisabled" @click="handleConfirm">确认</NButton>
          <span class="relate-picker__count">已选 {{ picked.length }} 项</span>
        </div>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
/**
 * 20261110-chenweihua:颜色 / 圆角 / 间距全部取 okr-theme.css 的 --okr-* 变量
 * （该文件由 src/plugins/assets.ts 全局注入，非 OKR 页面也能取到），
 * 不写死色值，暗色主题与自定义背景才不会在这里破功。
 */
.relate-picker {
  display: flex;
  gap: var(--okr-space-gap);
  font-family: var(--okr-font-family);
}

.relate-picker__types {
  display: flex;
  flex: none;
  flex-direction: column;
  gap: var(--okr-space-field);
  width: 104px;
  padding-right: var(--okr-space-gap);
  border-right: 1px solid var(--okr-border);
}

.relate-picker__type {
  padding: var(--okr-space-field) var(--okr-space-inline);
  color: var(--okr-text-secondary);
  font-size: 13px;
  text-align: center;
  border: 1px solid transparent;
  border-radius: var(--okr-radius-card);
  cursor: pointer;
  transition:
    color 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease;
}

.relate-picker__type:hover {
  color: var(--okr-text);
  background: var(--okr-surface-muted);
}

.relate-picker__type.is-active {
  color: var(--okr-primary);
  background: var(--okr-primary-subtle);
  border-color: var(--okr-primary);
}

.relate-picker__main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--okr-space-field);
  min-width: 0;
}

.relate-picker__toolbar {
  display: flex;
  gap: var(--okr-space-field);
  align-items: center;
}

.relate-picker__search {
  width: 260px;
}

.relate-picker__hint {
  color: var(--okr-text-tertiary);
  font-size: 12px;
}

.relate-picker__footer {
  display: flex;
  align-items: center;
}

.relate-picker__footer-left {
  display: flex;
  gap: var(--okr-space-inline);
  align-items: center;
}

.relate-picker__count {
  color: var(--okr-text-tertiary);
  font-size: 12px;
}

/* naive 的行是组件内部 DOM，scoped 样式穿不进去，选中行的高亮只能走 :deep */
.relate-picker__table :deep(.n-data-table-tr.is-picked > .n-data-table-td) {
  color: var(--okr-text);
  background: var(--okr-primary-subtle);
}

.relate-picker-modal :deep(.n-card__content) {
  padding-top: var(--okr-space-gap);
}
</style>
