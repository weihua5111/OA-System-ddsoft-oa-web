<script setup lang="ts">
/**
 * 20261109-chenweihua：新建实例弹框的内容区
 *
 * <p>
 * 浏览器批注：「新建实例的表的时候这里所有的表格也要显示，现在只显示主表单，这样不对」。
 * 原来新建弹框只有 form-create 的主表表单，配置里挂的超级表格与业务页签一个都看不到。
 *
 * <p>
 * 这里把内容区改成**页签**：主表单 + 每个超级表格 + 每个业务域页签，
 * 组件全部复用详情页那套（超级表格复用 avue 运行时组件，业务页签复用各业务域原组件），
 * 只是数据源换成「草稿」：实例还不存在，行与记录先缓存在前端，
 * 点「确定」时由外层统一回写（先建实例，再写表格行，再补挂业务记录关联）。
 *
 * <p>
 * 为什么不直接复用详情页的组件：
 * 详情页的表格/记录都要按 instance_id 过滤，实例还没有时查不到也写不了，
 * 所以给它们加了「草稿模式」分支 —— 默认行为不变（不传 draft 时与原来完全一致）。
 */
import { computed, ref, watch } from 'vue';
import { NTabPane, NTabs } from 'naive-ui';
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

/* ==================== 超级表格（草稿） ==================== */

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
 * 20261109-chenweihua：只监听 tableIds，**不**把 tableNames 放进监听源 ——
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

/* ==================== 业务页签（草稿） ==================== */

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
 * 20261109-chenweihua：空数组**不能**直接忽略 ——
 * 用户在页签里把刚建的记录删掉时，页签抛上来的是空数组，
 * 忽略掉的话外层还留着已删除的记录，点确定时会把一条已经不存在的记录挂到实例上。
 * 所以按业务类型整体替换：空数组 = 该类型没有待关联记录了。
 */
function handlePendingChange(bizType: string, records: SuperFormPendingRecord[]) {
  pendingRecords.value = [...pendingRecords.value.filter(item => item.bizType !== bizType), ...records];
  emit('pending-change', pendingRecords.value);
}

/* ==================== 主表表单 ==================== */

const mainFormRef = ref<InstanceType<typeof SuperFormMainForm> | null>(null);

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
    切走的页签会被**销毁**：主表单里填的内容、业务页签里缓存的待关联记录、切表格行草稿时
    展开的弹框，全都跟着组件一起被卸载，用户切个页签回来内容就没了。
    "show:lazy" = 首次激活才渲染，之后保持挂载（只隐藏），内容与草稿都留着。
  -->
  <NTabs :value="activeTab" type="line" class="create-tabs" @update:value="activeTab = $event">
    <!-- 主表表单 -->
    <NTabPane name="main" tab="主表单" display-directive="show:lazy">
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
      <div class="create-tabs__pane create-tabs__pane--fixed">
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
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}

.create-tabs__empty {
  color: #999;
}

/*
20261109-chenweihua：主表单页签内部滚动。
表单字段可能很长，表单自己滚，不要把弹框内容区顶高（底部按钮会被顶出视口）。
*/
.create-tabs__pane--form {
  overflow-y: auto;
  padding-right: 4px;
}

/*
20261109-chenweihua：表格 / 业务页签固定高度，表格自己内部滚动。
子组件（avue 运行时组件、各业务页签）内部都是 height:100% 的布局，
父容器不给确定高度的话，它们会按内容撑开，表格头尾对不齐。
*/
.create-tabs__pane--fixed {
  min-width: 0;
  overflow: hidden;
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
</style>
