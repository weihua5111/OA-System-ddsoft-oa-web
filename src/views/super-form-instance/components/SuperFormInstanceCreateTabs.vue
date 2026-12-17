<script setup lang="ts">
/**
 * 20261109-chenweihua：新建实例弹框的内容区
 *
 * <p>
 * 浏览器批注：「新建实例的表的时候这里所有的表格也要显示，现在只显示主表单，这样不对」。
 * 原来新建弹框只有 form-create 的主表表单，配置里挂的超级表格与业务页签一个都看不到。
 *
 * <p>
 * 这里把内容区改成页签：主表单 + 每个超级表格 + 每个业务域页签，
 * 组件全部复用详情页那套（超级表格复用 avue 运行时组件，业务页签复用各业务域原组件），
 * 只是数据源换成「草稿」：实例还不存在，行与记录先缓存在前端，
 * 点「确定」时由外层统一回写（先建实例，再写表格行，再补挂业务记录关联）。
 *
 * <p>
 * 为什么不直接复用详情页的组件：
 * 详情页的表格/记录都要按 instance_id 过滤，实例还没有时查不到也写不了，
 * 所以给它们加了「草稿模式」分支 —— 默认行为不变（不传 draft 时与原来完全一致）。
 */
import { computed, nextTick, ref, watch } from 'vue';
import { NTabPane, NTabs } from 'naive-ui';
import { getFormDetails } from '@/service/api/formDesign/formDesign';
import AvueTableCrud from '@/views/avuetable/crud/index.vue';
import SuperFormMainForm from './SuperFormMainForm.vue';
import SuperFormTaskTab from './SuperFormTaskTab.vue';
import SuperFormScheduleTab from './SuperFormScheduleTab.vue';
import SuperFormGoalTab from './SuperFormGoalTab.vue';
import SuperFormInfoTab from './SuperFormInfoTab.vue';
import { type SuperFormDraftTable, createSuperFormDraftTableDataSource } from './superFormDraftTableDataSource';
import type { SuperFormPendingRecord } from './superFormPendingRecords';

const props = defineProps<{
  /** 主表表单 ID */
  mainFormId: number | null;
  /** 折叠字段（字段名） */
  collapseFields?: string[];
  /** 主表表单初始值 */
  modelValue?: Record<string, unknown>;
  /** 绑定的超级表格（avue 配置 ID 列表） */
  tableIds?: string[];
  /** 超级表格的展示名（avue 配置名 → 表格名） */
  tableNames?: Record<string, string>;
  /** 绑定的业务域（task / schedule / goal / info） */
  bindBusiness?: string[];
}>();

const emit = defineEmits<{
  (e: 'pending-change', records: SuperFormPendingRecord[]): void;
}>();

defineOptions({ name: 'SuperFormInstanceCreateTabs' });

/** 业务域 → 页签标题（与详情页口径一致） */
const BIZ_TAB_LABEL: Record<string, string> = {
  task: '任务',
  schedule: '日程',
  goal: '目标',
  info: '信息'
};

/** 当前激活页签 */
const activeTab = ref('main');

/** NTabs 根节点；页签名字变了要拿它找指示条重新量宽（见 syncActiveTabBar） */
const tabsRef = ref<InstanceType<typeof NTabs> | null>(null);

/* 超级表格（草稿） */

/** 一个表格页签：avue 配置 ID + 草稿 + 数据源 */
interface TableTab {
  configId: string;
  draft: SuperFormDraftTable;
  source: ReturnType<typeof createSuperFormDraftTableDataSource>;
}

const tableTabs = ref<TableTab[]>([]);

/**
 * 表格清单随配置变化重建。
 * <p>
 * 草稿与数据源一起重建：换配置时旧的草稿行已经没有意义了。
 * <p>
 * 20261109-chenweihua：只监听 tableIds，不把 tableNames 放进监听源 ——
 * 表格名是异步查回来的（avue 配置列表），放进监听源会把草稿连同数据源一起重建，
 * 用户已经填的草稿行会被清空。表格名改为渲染时现取。
 */
watch(
  () => props.tableIds,
  ids => {
    tableTabs.value = (ids ?? []).map(configId => {
      const draft: SuperFormDraftTable = { configId, rows: [] };
      return {
        configId,
        draft,
        source: createSuperFormDraftTableDataSource(draft)
      };
    });
  },
  { immediate: true }
);

/** 表格页签标题：avue 配置名，取不到就用 ID 兜底 */
function tableTabName(configId: string): string {
  return props.tableNames?.[configId] || `表格 ${configId}`;
}

/* 业务页签（草稿） */

/** 配置里绑定的业务域（过滤掉不认识的） */
const bizTypes = computed(() => (props.bindBusiness ?? []).filter(item => BIZ_TAB_LABEL[item]));

/**
 * 待关联的业务记录。
 * <p>
 * 各业务页签自己维护缓存与待关联清单，改动时把整份清单抛上来，
 * 这里按业务类型合并（同一类型的记录都在同一个子组件里）。
 */
const pendingRecords = ref<SuperFormPendingRecord[]>([]);

/**
 * 收集某个业务页签抛上来的待关联清单。
 * <p>
 * 20261109-chenweihua：空数组不能直接忽略 ——
 * 用户在页签里把刚建的记录删掉时，页签抛上来的是空数组，
 * 忽略掉的话外层还留着已删除的记录，点确定时会把一条已经不存在的记录挂到实例上。
 * 所以按业务类型整体替换：空数组 = 该类型没有待关联记录了。
 */
function handlePendingChange(bizType: string, records: SuperFormPendingRecord[]) {
  pendingRecords.value = [...pendingRecords.value.filter(item => item.bizType !== bizType), ...records];
  emit('pending-change', pendingRecords.value);
}

/* 主表表单 */

const mainFormRef = ref<InstanceType<typeof SuperFormMainForm> | null>(null);

/**
 * 主表单页签的标题：绑定的表单名。
 * <p>
 * 浏览器批注： tab 不要名叫主表单了，改为绑定的表单名（20261217-chenweihua）。
 * <p>
 * 配置详情只带回 mainFormId、没有表单名，所以按 ID 单查一次 getFormInfo：
 * FormDesignVO 只有表单属性、不含表单内容，比拉全量 formDesign 列表轻得多。
 * 换一次配置查一次、一次一条记录，不额外做缓存。
 */
const mainFormName = ref('');

/** 没绑表单、名字没查到时仍显示「主表单」，避免出现空白页签 */
const mainTabLabel = computed(() => mainFormName.value || '主表单');

/**
 * 按主表表单 ID 取表单名。
 * <p>
 * 取不到就退回「主表单」，不报错打断弹框——这里只是页签标题，表单本身照常加载。
 * 响应回来要核对 mainFormId 还是不是发起请求那一张：用户在选择器里连着换配置时，
 * 慢的那个响应不能把名字盖到新的表单上。
 */
async function loadMainFormName(formId: number) {
  try {
    const { data, error } = await getFormDetails({ formId });
    const name = error ? '' : String((data as { formName?: string } | null)?.formName ?? '').trim();
    if (name && props.mainFormId === formId) mainFormName.value = name;
  } catch {
    // 标题取不到不影响功能，保持「主表单」
  }
}

/**
 * 页签文字变了以后重新对齐选中指示条。
 * <p>
 * naive 只在「页签值变化」和「nav 尺寸变化」时算指示条宽度
 * （naive-ui/es/tabs/src/Tabs.mjs 里的 watch(mergedValueRef) 和 handleNavResize）。
 * 表单名是异步取到的：首次渲染时文字还是「主表单」，指示条就按那点宽度定死了，
 * 之后文字变宽不会触发重算，看着像选中条只盖了一半（浏览器批注 20261217）。
 * <p>
 * 这里照 naive 的算法补一次同步（left = tabEl.offsetLeft、maxWidth = tabEl.offsetWidth），
 * 不去重建 NTabs —— 重建会连主表单组件一起卸载，用户填的内容就没了。
 */
function syncActiveTabBar() {
  const root = tabsRef.value?.$el as HTMLElement | undefined;
  if (!root) return;
  const bar = root.querySelector<HTMLElement>('.n-tabs-bar');
  const tab = root.querySelector<HTMLElement>(`[data-name="${activeTab.value}"]`);
  if (!bar || !tab) return;
  bar.style.left = `${tab.offsetLeft}px`;
  bar.style.maxWidth = `${tab.offsetWidth}px`;
}

watch(
  () => props.mainFormId,
  formId => {
    mainFormName.value = '';
    if (formId) loadMainFormName(formId);
  },
  { immediate: true }
);

watch(mainTabLabel, async () => {
  await nextTick();
  syncActiveTabBar();
});

/** 提交时取主表表单的当前值（form-create 没有 change 事件，只能主动取） */
function getMainFormValue(): Record<string, unknown> {
  return mainFormRef.value?.getValue?.() ?? { ...(props.modelValue ?? {}) };
}

/** 提交时取各表格的草稿行 */
function getTableDrafts(): SuperFormDraftTable[] {
  return tableTabs.value.map(tab => tab.draft);
}

defineExpose({ getMainFormValue, getTableDrafts });
</script>

<template>
  <!--
    20261109-chenweihua：display-directive="show:lazy" —— naive-ui 页签默认是 "if"，
    切走的页签会被销毁：主表单里填的内容、业务页签里缓存的待关联记录、切表格行草稿时
    展开的弹框，全都跟着组件一起被卸载，用户切个页签回来内容就没了。
    "show:lazy" = 首次激活才渲染，之后保持挂载（只隐藏），内容与草稿都留着。
  -->
  <NTabs ref="tabsRef" :value="activeTab" type="line" class="create-tabs" @update:value="activeTab = $event">
    <!-- 主表表单：页签名用绑定的表单名，查不到时退回「主表单」（20261217-chenweihua） -->
    <NTabPane name="main" :tab="mainTabLabel" display-directive="show:lazy">
      <div class="create-tabs__pane create-tabs__pane--form">
        <SuperFormMainForm
          v-if="mainFormId"
          ref="mainFormRef"
          :model-value="modelValue ?? {}"
          :form-id="mainFormId"
          :collapse-fields="collapseFields ?? []"
          :read-only="false"
        />
        <span v-else class="create-tabs__empty">该配置未绑定主表表单</span>
      </div>
    </NTabPane>

    <!-- 超级表格：复用 avue 运行时组件，数据源换成草稿 -->
    <NTabPane
      v-for="tab in tableTabs"
      :key="tab.configId"
      :name="`table-${tab.configId}`"
      :tab="tableTabName(tab.configId)"
      display-directive="show:lazy"
    >
      <div class="create-tabs__pane create-tabs__pane--fixed create-tabs__pane--table">
        <AvueTableCrud :data-source="tab.source" :avue-config-id="tab.configId" :show-title="false" embedded />
      </div>
    </NTabPane>

    <!-- 业务页签：复用各业务域原组件（草稿模式） -->
    <NTabPane v-for="biz in bizTypes" :key="biz" :name="biz" :tab="BIZ_TAB_LABEL[biz]" display-directive="show:lazy">
      <div class="create-tabs__pane create-tabs__pane--fixed">
        <SuperFormTaskTab
          v-if="biz === 'task'"
          instance-id=""
          draft
          @pending-change="handlePendingChange('task', $event)"
        />
        <SuperFormScheduleTab
          v-else-if="biz === 'schedule'"
          instance-id=""
          draft
          @pending-change="handlePendingChange('schedule', $event)"
        />
        <SuperFormGoalTab
          v-else-if="biz === 'goal'"
          instance-id=""
          draft
          @pending-change="handlePendingChange('goal', $event)"
        />
        <SuperFormInfoTab
          v-else-if="biz === 'info'"
          instance-id=""
          draft
          @pending-change="handlePendingChange('info', $event)"
        />
      </div>
    </NTabPane>
  </NTabs>
</template>

<style scoped lang="scss">
.create-tabs {
  width: 100%;
}

/*
页签内容区给一个确定的高度：里面的表格/列表都按「撑满内容区、内部滚动」设计，
  没有确定高度就会无限撑高，弹框底部被顶出去。
*/
.create-tabs__pane {
  height: calc(100vh - 320px);
  min-height: 320px;
  /*
    20261217-chenweihua：面板要当工具行的定位包含块，且不能裁剪它（见下面「抬到页签栏那一行」），
    表格与列表各自的下层滚动区仍然自己裁剪，放开的只是这一层。
  */
  position: relative;
  overflow: visible;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.create-tabs__empty {
  color: #999;
}

/*
  20261217-chenweihua：naive 在页签内容外面还套了一层 .n-tabs-pane-wrapper，并给它写了 overflow:hidden。
  工具行抬到面板上沿之外，正好被这一层的上沿裁掉——这就是搜索 / 新建「抬不上去」的直接原因。
  只放开弹框里这一层的裁剪：切走的页签本身是 display:none，不会漏出别的页签内容；
  表格、列表各自的滚动区在更里层，照常自己裁剪。
*/
.create-tabs :deep(.n-tabs-pane-wrapper) {
  overflow: visible;
}

/*
  20261217-chenweihua：页签栏盖到抬上来的工具行之上，并且整条不接收鼠标事件、只让页签标题自己接收。
  工具行是绝对定位抬起的，纵向正好压在页签栏那一条上（靠左的是标题、靠右的是按钮，横向不重叠）；
  nav 整条不吃鼠标事件是为了极端窄栏下标题挤到按钮区时，工具行的按钮还能点到，标题自己仍能点。
*/
.create-tabs :deep(.n-tabs-nav) {
  z-index: 4;
  pointer-events: none;
}

.create-tabs :deep(.n-tabs-tab-wrapper) {
  pointer-events: auto;
}

/*
20261217-chenweihua：各业务页签自带的「搜索条 + 新建按钮」那一行，抬到页签栏同一行的最右侧，
不再单独占一行（浏览器批注：任务 / 日程 / 目标 / 信息 都要和页签标题同行）。
做法：面板当包含块（见上面 .create-tabs__pane）、naive 那层的裁剪放开（见上面 .n-tabs-pane-wrapper），
工具行绝对定位到面板上沿之外、贴右边。
页签是 display-directive="show:lazy"，切走的面板整块 display:none，抬出去的行跟着隐藏，
所以不用判断当前激活哪个页签，五个页签一套规则。
*/
.create-tabs__pane--fixed :deep(.tab-header) {
  position: absolute;
  right: 0;
  /*
    16 = naive 面板自身的上内边距（panePaddingMedium = 12）+ 行底与页签栏下沿留的 4px；
    行高约 34，抬上去正好落在 41px 高的页签行中间，看着偏上偏下改这个数就行。
  */
  bottom: calc(100% + 16px);
  z-index: 3;
  width: auto;
  max-width: min(50vw, 720px);
  margin-bottom: 0;
  gap: 8px;
}

/*
搜索条按内容收缩、放不下就横向滚，不把页签栏撑出视口。
NSpace 的 flex-wrap 是组件写的行内样式，只能 !important 压住，免得折成两行把页签栏顶高。
*/
.create-tabs__pane--fixed :deep(.tab-header .tab-header__search) {
  flex: 0 1 auto;
  min-width: 0;
  overflow-x: auto;
  flex-wrap: nowrap !important;
}

/*
20261109-chenweihua：主表单页签内部滚动。
表单字段可能很长，表单自己滚，不要把弹框内容区顶高（底部按钮会被顶出视口）。
20261217-chenweihua：基础规则改成不裁剪了，这一层自己写回「横向不滚、纵向滚」。
*/
.create-tabs__pane--form {
  overflow: hidden auto;
  padding-right: 4px;
}

/*
20261109-chenweihua：表格 / 业务页签固定高度，表格自己内部滚动。
子组件（avue 运行时组件、各业务页签）内部都是 height:100% 的布局，
父容器不给确定高度的话，它们会按内容撑开，表格头尾对不齐。
*/
.create-tabs__pane--fixed {
  min-width: 0;
}

/* 直接子组件占满内容区：min-width:0 防止表格的最小内容宽度把整块撑出视口 */
.create-tabs__pane--fixed > :deep(div) {
  flex: 1 1 auto;
  min-height: 0;
  min-width: 0;
}

/* avue 运行时组件默认有 min-height: 400px，这里放开下限并让整块在内容区里滚动 */
.create-tabs__pane :deep(.avue-runtime-page),
.create-tabs__pane :deep(.n-card),
.create-tabs__pane :deep(.n-card-content),
.create-tabs__pane :deep(.n-spin-container),
.create-tabs__pane :deep(.n-spin-content) {
  height: 100%;
}

.create-tabs__pane :deep(.avue-crud-container) {
  min-height: 0;
  height: 100%;
  overflow: auto;
}

/*
20261217-chenweihua：超级表格页签的 avue 工具行（新增 / 刷新 / 导出 / 列设置 / 搜索 / 密度）也抬到页签栏那一行。
这一行不能用 sticky：它外面包着 el-card，element-plus 给卡片内容区写了 overflow:auto，
内容区自己就是滚动容器，sticky 只能在这个框里挪，抬不出卡片，也就到不了页签栏那一行。
所以和其余四个页签一样走绝对定位，把包含块落到 .create-tabs__pane 上，五个页签的位置才对得齐。
*/
.create-tabs__pane--table :deep(.avue-crud__header) {
  position: absolute;
  right: 0;
  /* 同上面 .tab-header：16 = naive 面板的上内边距 12 + 行底离页签栏下沿留的 4 */
  bottom: calc(100% + 16px);
  z-index: 3;
  /* avue 默认是整行宽 + 白底，抬上去会盖住页签标题，改成按内容自适应、贴右、透明 */
  width: auto;
  max-width: min(50vw, 720px);
  min-height: 34px;
  margin-bottom: 0;
  align-items: center;
  background-color: transparent;
  overflow: visible;
}

/*
naive 给 .n-card 和 .n-spin-container 都写了 position:relative，工具行往上找包含块会先停在这两层里，
抬不出面板；改成 static 后包含块才落到 .create-tabs__pane。
加载中那个转圈是绝对定位在 .n-spin-container 中间的，改成 static 就变成在面板里居中，
这一页里两者本来就是同一个框，看不出差别。
（工具行的包含块在卡片外层，卡片和内容区的 overflow 只裁自己层内的内容，裁不到它，不用动。）
*/
.create-tabs__pane--table :deep(.n-card),
.create-tabs__pane--table :deep(.n-spin-container) {
  position: static;
}

/* 工具行抬出文档流后，卡片内容区那 20px 上内边距就成了空档，去掉，表格还是从面板上沿开始 */
.create-tabs__pane--table :deep(.avue-crud__body .el-card__body) {
  padding-top: 0;
}

/*
avue 给左右两组都写了 width:100%，抬成一行后改成按内容自适应
（左组是表格标题，这个弹框里 showTitle=false 所以是空的，按钮靠右由 avue 自己的 space-between 决定）。
*/
.create-tabs__pane--table :deep(.avue-crud__header .avue-crud__left),
.create-tabs__pane--table :deep(.avue-crud__header .avue-crud__right) {
  width: auto;
  flex: 0 0 auto;
  margin: 0;
}
</style>
