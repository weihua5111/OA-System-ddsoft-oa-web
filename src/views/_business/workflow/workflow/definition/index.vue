<script setup lang="ts">
/**
 * 流程定义 - 流程定义列表页面
 * 对应j前端 ProcessDefine.vue
 *
 * 功能:
 * 1. 左侧分类树（带实例数量）
 * 2. 流程列表（名称、版本、状态、分类、创建人）
 * 3. 新建/编辑/删除
 * 4. 步骤设置、权限设置、BPMN编辑器入口
 * 5. 外部使用开关
 * 6. 恢复已删除流程
 * 7. 属性、引导、编辑器、业务图、权限、名称、删除/恢复操作按钮
 */
import { computed, defineAsyncComponent, defineOptions, nextTick, onMounted, ref, watch } from 'vue';
import { NButton, NCard, NDataTable, NEmpty, NInput, NModal, NSpace, NSpin, NTree } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import Icon from '@/components/common/Icon.vue';
import TableSiderLayout from '@/components/advanced/table-sider-layout.vue';
import { $t } from '@/locales';
// 20261102-性能：原来从 '@/views/design/components/selectors' 桶文件取值，
// dev（原生 ESM）下只要引入这个桶，6 个组件都会被真实请求并转译，与本页只用 4 个无关。
// 类型仍走桶的 import type（esbuild 会整条擦除，不产生运行时请求）。
import DepartmentSelector from '@/views/design/components/DepartmentSelector/index.vue';
import PositionSelector from '@/views/design/components/PositionSelector/index.vue';
import RoleSelector from '@/views/design/components/RoleSelector/index.vue';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { DeptItem, PositionItem, RoleItem, UserItem } from '@/views/design/components/selectors';
import AuthoritySettingsDrawer from '../settings/permission/index.vue';
// FlowEngine 流程模块样式 - 与旧前端 100% 对齐
import '../styles/flow-module.scss';
import { createDefinitionColumns } from './columns';
import { useDefinitionActions } from './composables/useDefinitionActions';
import { useDefinitionList } from './composables/useDefinitionList';

defineOptions({ name: 'WorkflowDefinitionIndex' });

/**
 * 20261107-chenweihua-首访性能：以下 4 个组件都只由「点击某个按钮」触发显示，
 * 首屏渲染不需要它们中的任何一个，但此前是静态 import，导致它们连同传递依赖
 * 全部压在本页首访 chunk 上。实测（主入口闭包 vs 本页闭包的反事实比对）
 * 这 4 个组件带进首访增量约 189 KB 源码，其中 ProcessDefAddModal → RichTextEditor
 * 还静态引入整套 tiptap（@tiptap/vue-3 + starter-kit + table/image/highlight/
 * text-align），是体积最大的一棵树，却只在「新建/编辑流程定义」时用得上。
 *
 * 改成异步加载后，首访只拉列表骨架；弹窗各自拆成按需 chunk，首次打开时加载一次后进缓存。
 * 它们都是「组件自守卫」：根节点是 NModal + v-model:show/visible，Naive UI 的
 * display-directive 默认 if，关闭状态不输出任何 DOM，因此异步化不改变可见行为。
 *
 * 刻意保持静态的三类，都是「异步化会引入可见回归」：
 *   1. 4 个选择器（UserSelector 等）对外只暴露命令式 show()，父级是 ref.value?.show()
 *      调用；chunk 未就绪时 ref 为 null，可选链会把调用静默吞掉 ——「点选择用户没反应」。
 *   2. AuthoritySettingsDrawer 被父级用 ref 调 handleUserSelectorResult/getPostList，
 *      同理不赌 ref 在异步包装下的转发时机。
 */
const ProcessDefAddModal = defineAsyncComponent(() => import('../settings/ProcessDefAddModal.vue'));
// 2026-11-09 chenweihua：原步骤设置页的「应用看板」改为流程定义级「应用配置」，入口在操作列「更多」
const AppConfigModal = defineAsyncComponent(() => import('./components/AppConfigModal.vue'));
const WorkNameExpressionModal = defineAsyncComponent(() => import('./components/WorkNameExpressionModal.vue'));
const ModelOpLogPanel = defineAsyncComponent(() => import('./components/ModelOpLogPanel.vue'));

const { hasRole } = useAuth();

// 列表 / 分类树（取数与分页）
const {
  loading,
  treeLoading,
  tableData,
  pagination,
  expandedKeys,
  selectedCategoryId,
  searchKeyword,
  treeData,
  hasCategoryData,
  loadCategoryTree,
  loadData,
  handleTreeSelect,
  handleSearch,
  handleReset
} = useDefinitionList();

// 按钮动作 / 弹窗状态
const actions = useDefinitionActions({ loadData, loadCategoryTree });
const {
  // 弹窗状态
  defAddModalVisible,
  defAddModalMode,
  defAddModalData,
  workNameExpressionModalVisible,
  workNameExpressionDefinitionId,
  workNameExpressionProcVersion,
  workNameExpressionDefinitionName,
  workNameExpressionDefinitionCategoryName,
  authorityDrawerVisible,
  authorityDefinitionId,
  appConfigModalVisible,
  appConfigDefinitionId,
  appConfigProcVersion,
  externalUseModalVisible,
  externalUseAddress,
  externalUseQueryApi,
  currentExternalUseRecord,
  opLogModalVisible,
  // 动作
  openOpLogModal,
  handleCreate,
  handleDefAddSuccess,
  handleRefresh,
  copyToClipboard
} = actions;

// 权限抽屉 / 选择器（命令式 show，需本地 ref）
const authorityDrawerRef = ref<InstanceType<typeof AuthoritySettingsDrawer> | null>(null);
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const deptSelectorRef = ref<InstanceType<typeof DepartmentSelector> | null>(null);
const postSelectorRef = ref<InstanceType<typeof PositionSelector> | null>(null);
const roleSelectorRef = ref<InstanceType<typeof RoleSelector> | null>(null);

function handleUserSelectorConfirm(users: UserItem[]) {
  authorityDrawerRef.value?.handleUserSelectorResult(users);
}

function handleDeptSelectorConfirm(depts: DeptItem[]) {
  authorityDrawerRef.value?.handleDeptSelectorResult(depts);
}

function handlePostSelectorConfirm(positions: PositionItem[]) {
  authorityDrawerRef.value?.handlePostSelectorResult(positions);
}

function handleRoleSelectorConfirm(roles: RoleItem[]) {
  authorityDrawerRef.value?.handleRoleSelectorResult(roles);
}

function openUserSelector(users: UserItem[]) {
  userSelectorRef.value?.show(users);
}

function openDeptSelector(dept: DeptItem | null) {
  deptSelectorRef.value?.show(dept);
}

function openPostSelector() {
  postSelectorRef.value?.show(null);
}

function openRoleSelector() {
  roleSelectorRef.value?.show(null);
}

// 表格列
// 列定义是纯渲染逻辑（约 280 行 h() 调用），放 columns.ts 里；
// 这里只负责把「状态 + 动作」按显式接口传进去，避免列定义反过来操作页面状态。
/**
 * 20261127-chenweihua：操作列宽自适应（与审批列表同一套做法）。
 * 行内按钮数随流程状态变化（正常行 6 个、草稿行少一个、已删除行只有 2 个），
 * 写死 440 不是把「更多」挤到第二行，就是右侧留一大片空白。
 */
const actionColWidth = ref(440);
/** 表格容器 ref：测量只在本页表格内做 */
const tableWrapRef = ref<HTMLElement | null>(null);

const columns = computed(() =>
  createDefinitionColumns({
    pagination,
    submitting: {
      restore: actions.restoreSubmitting,
      purge: actions.purgeSubmitting,
      undeploy: actions.undeploySubmitting,
      externalUse: actions.externalUseSubmitting
    },
    moreDropdown: { loading: actions.moreDropdownLoading, record: actions.moreDropdownRecord },
    hasRole,
    buildExternalStartUrl: actions.buildExternalStartUrl,
    getMenuOptions: actions.getMenuOptions,
    actionColWidth: actionColWidth.value,
    actions: {
      edit: actions.handleEdit,
      publish: actions.handlePublish,
      unpublish: actions.handleUnpublish,
      stepSetting: actions.handleStepSetting,
      hallConfig: actions.handleHallConfig,
      simpleFlowEditor: actions.handleSimpleFlowEditor,
      restore: actions.handleRestore,
      purge: actions.handlePurge,
      toggleExternalUse: actions.handleToggleExternalUse,
      getExternalUseAddress: actions.handleGetExternalUseAddress,
      moreSelect: actions.handleMoreSelect
    }
  })
);

// 生命周期
onMounted(() => {
  loadCategoryTree();
  loadData();
});

/**
 * 20261127-chenweihua：测量并自适应「操作」列宽度。
 *
 * <p>取本页所有操作单元格里按钮 offsetWidth 之和 + NSpace 间距(8px) 的最大值，
 * 加单元格左右 padding(24px) 与 2px 边框，即「刚好一行放下所有按钮」的列宽；夹在 180~820。
 * 不用单元格 scrollWidth：列撑宽后内容不再溢出，scrollWidth 会跟着列宽涨，测一次宽一点。
 */
function measureActionColumn() {
  nextTick(() => {
    requestAnimationFrame(() => {
      const root = tableWrapRef.value;
      if (!root) return;
      const cells = root.querySelectorAll<HTMLElement>('td[data-col-key="actions"]');
      const ACTION_GAP = 8;
      const CELL_PADDING = 24;
      let maxContent = 0;
      cells.forEach(cell => {
        const buttons = cell.querySelectorAll<HTMLElement>('button');
        if (buttons.length === 0) return;
        let content = 0;
        buttons.forEach(btn => {
          content += btn.offsetWidth;
        });
        content += (buttons.length - 1) * ACTION_GAP;
        if (content > maxContent) maxContent = content;
      });
      if (maxContent <= 0) return;
      const next = Math.min(Math.max(Math.ceil(maxContent) + CELL_PADDING + 2, 180), 820);
      if (next !== actionColWidth.value) {
        actionColWidth.value = next;
      }
    });
  });
}

// 列表数据/翻页变化后重新测量（flush: post 保证在同一次渲染完成、DOM 已更新后执行）
watch(tableData, () => measureActionColumn(), { flush: 'post' });
</script>

<template>
  <!--
 2026-11-03-chenweihua：左侧分类树的分类名都是 4~5 字短词，组件默认的 260px 明显偏宽、
       挤占了右侧流程表格的横向空间，这里收窄到 200px（仅影响本页，其它页面沿用默认值）。
-->
  <TableSiderLayout :sider-title="$t('workflow.processCategory')" :sider-width="200">
    <!-- 左侧分类树 -->
    <template #sider>
      <NSpin :show="treeLoading">
        <NTree
          v-if="hasCategoryData"
          v-model:expanded-keys="expandedKeys"
          :data="treeData"
          :selected-keys="selectedCategoryId ? [selectedCategoryId] : []"
          block-line
          selectable
          @update:selected-keys="handleTreeSelect"
        />
        <NEmpty v-else-if="!treeLoading" :description="$t('workflow.noCategoryData')" class="py-8" />
      </NSpin>
    </template>
    <template #header-extra>
      <NButton size="tiny" quaternary :aria-label="$t('common.ariaLabel.refresh')" @click="loadCategoryTree">
        <template #icon>
          <Icon icon="material-symbols:refresh" aria-hidden="true" />
        </template>
      </NButton>
    </template>

    <!-- 右侧主内容 -->
    <NCard :bordered="false" class="definition-card h-full" content-class="definition-card-content">
      <template #header>
        <div class="min-w-0 flex flex-1 flex-wrap items-center gap-3">
          <span class="shrink-0 text-base font-medium">{{ $t('workflow.definition') }}</span>
          <NInput
            v-model:value="searchKeyword"
            :placeholder="$t('workflow.searchPlaceholder')"
            clearable
            style="width: 240px"
            @keyup.enter="handleSearch"
          >
            <template #prefix><Icon icon="material-symbols:search" aria-hidden="true" /></template>
          </NInput>
          <NButton @click="handleSearch">{{ $t('common.search') }}</NButton>
          <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
        </div>
      </template>
      <template #header-extra>
        <NSpace>
          <!-- 2026-11-03-chenweihua：「新建业务」去掉加号图标，只保留文字（主操作靠文案识别即可）。 -->
          <NButton type="primary" @click="handleCreate">新建业务</NButton>
          <!--
 2026-11-03-chenweihua：「刷新」「日志」改为纯图标按钮。
               circle：Naive UI 会把按钮收成正方形（高度 32px），否则去掉文字后 0 14px 的内边距会留下两侧空白；
               文字提示改由 title（鼠标悬停）+ aria-label（读屏/键盘）承担，功能与可达性与原来等价。
-->
          <NButton
            type="info"
            circle
            :title="$t('common.refresh')"
            :aria-label="$t('common.ariaLabel.refresh')"
            @click="handleRefresh"
          >
            <template #icon><Icon icon="material-symbols:refresh" aria-hidden="true" /></template>
          </NButton>
          <NButton type="info" circle title="日志" aria-label="日志" @click="openOpLogModal">
            <template #icon><Icon icon="material-symbols:history" aria-hidden="true" /></template>
          </NButton>
        </NSpace>
      </template>

      <!--
        remote：tableData 已经是「按当前页切好的一页」，必须告诉 NDataTable 不要再做本地分页，
        否则它会拿 page=2 在 20 行里再切一次，第 2 页起就是空白。
        总条数由 pagination.itemCount 提供（见 useDefinitionList），与合并去重后的真实行数一致。
      -->
      <!-- 数据表格：flex-height 让表体在卡片剩余高度内滚动，数据多时不再撑出页面 -->
      <div ref="tableWrapRef" class="table-wrap">
        <NDataTable
          v-model:loading="loading"
          remote
          flex-height
          :columns="columns"
          :data="tableData"
          :pagination="pagination"
          :row-key="row => row.id"
          :scroll-x="1600"
          striped
        />
      </div>
    </NCard>

    <!-- 新建/编辑流程弹窗（完整版：封面图/预览图/图标 + 富文本 + 上架配置 + 定价/试用） -->
    <ProcessDefAddModal
      v-model:visible="defAddModalVisible"
      :mode="defAddModalMode"
      :data="defAddModalData"
      @success="handleDefAddSuccess"
    />

    <!--
      外部使用地址弹窗
      20261102-修复（审计项③）：externalUseAddress / externalUseQueryApi 已经是
      「origin + 路径」的完整地址，模板不再拼接 `/flow/external/task?procId=`、
      `/flow/external/inquire` 这类后端/路由都不存在的路径（展示什么就复制什么）。
    -->
    <NModal
      v-model:show="externalUseModalVisible"
      preset="dialog"
      title="外部使用地址"
      style="width: 500px"
      positive-text="复制申请地址"
      @positive-click="copyToClipboard('申请地址：' + externalUseAddress)"
    >
      <div class="external-use-info">
        <p class="mb-3">
          <strong>流程名称：</strong>
          {{ currentExternalUseRecord?.name }}
        </p>
        <p class="mb-3">
          <strong>申请地址：</strong>
          <span class="text-primary">{{ externalUseAddress }}</span>
        </p>
        <p class="mb-3">
          <strong>查询接口：</strong>
          <span class="text-primary">{{ externalUseQueryApi }}</span>
        </p>
      </div>
    </NModal>

    <!-- 2026-11-09：应用配置弹窗（原步骤设置页的「应用看板」，改为整条流程一份配置） -->
    <AppConfigModal
      v-model:visible="appConfigModalVisible"
      :definition-id="appConfigDefinitionId"
      :proc-version="appConfigProcVersion"
    />

    <!-- 2026-11-03：引导配置弹窗暂时注释，与「使用帮助」（独立配置页 /workflow/workflow/hall-config）功能重复。 -->
    <!--
    <GuideConfigView
      v-model:visible="guideConfigModalVisible"
      :definition-id="guideConfigDefinitionId"
      @saved="loadData"
    />
    -->

    <!-- 工作名称表达式弹窗 - 对应j前端 workNameExpression.vue -->
    <WorkNameExpressionModal
      v-model:visible="workNameExpressionModalVisible"
      :definition-id="workNameExpressionDefinitionId"
      :proc-version="workNameExpressionProcVersion"
      :definition-name="workNameExpressionDefinitionName"
      :definition-category-name="workNameExpressionDefinitionCategoryName"
      @success="loadData"
    />

    <!-- 权限设置弹框 - 对应j前端 ProcessAuthoritySet.vue -->
    <NModal
      v-model:show="authorityDrawerVisible"
      :mask-closable="false"
      :z-index="1000"
      :style="{ width: '100%', height: '100%' }"
      :bordered="false"
      class="authority-fullscreen-modal"
    >
      <AuthoritySettingsDrawer
        ref="authorityDrawerRef"
        :definition-id="authorityDefinitionId"
        @close="authorityDrawerVisible = false"
        @open-user-selector="users => openUserSelector(users)"
        @open-dept-selector="dept => openDeptSelector(dept)"
        @open-post-selector="openPostSelector"
        @open-role-selector="openRoleSelector"
      />
    </NModal>

    <!-- 选择器组件（放在权限设置弹框外部，确保层级最高） -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserSelectorConfirm" />
    <DepartmentSelector ref="deptSelectorRef" @confirm="handleDeptSelectorConfirm" />
    <PositionSelector ref="postSelectorRef" @confirm="handlePostSelectorConfirm" />
    <RoleSelector ref="roleSelectorRef" @confirm="handleRoleSelectorConfirm" />

    <!--
 操作日志弹窗：display-directive="if" 保证每次打开都重新挂载，
         从而触发面板 onMounted 里的 loadData()，不会残留上次打开时的空表
-->
    <NModal
      v-model:show="opLogModalVisible"
      preset="dialog"
      title="流程模型操作日志"
      style="width: 90%; max-width: 1200px"
      display-directive="if"
      :mask-closable="false"
    >
      <ModelOpLogPanel />
    </NModal>
  </TableSiderLayout>
</template>

<style scoped>
/*
 * 20261022-chenweihua-暗色主题：色值全部改读 --wfd-* 令牌（见 styles/theme.css）。
 * 令牌定义在全局入口引入的 theme.css 里：写在本文件的 <style scoped> 里，
 * `html.dark` 会被编译成 `html.dark[data-v-xxx]` 而永不生效。
 * 亮色取值与改造前的硬编码字面量逐字一致，浅色主题零回归。
 */

/* 流程定义页 - 右侧主内容卡片：仅显示右侧边框作为分隔线 */
:deep(.h-full.n-card) {
  border-width: 3px;
  border-color: var(--wfd-card-border);
  border-top-width: 0px;
  border-top-color: rgba(0, 0, 0, 0);
  border-top-style: none;
  border-right-width: 2px;
  border-right-color: var(--wfd-card-border-mask);
  border-bottom-width: 0px;
  border-bottom-color: rgba(0, 0, 0, 0);
  border-bottom-style: none;
  border-left-width: 0px;
  border-left-color: rgba(0, 0, 0, 0);
  border-left-style: none;
}

.external-use-info {
  padding: 8px 0;
}
.mb-3 {
  margin-bottom: 12px;
}
.text-primary {
  color: var(--wfd-primary);
}
.cursor-pointer {
  cursor: pointer;
}
.cursor-pointer:hover {
  color: var(--n-primary-color);
}

/* 用户信息卡片样式 */
.user-info-card {
  padding: 8px 0;
  min-width: 180px;
}
.user-info-title {
  font-weight: bold;
  font-size: 14px;
  margin-bottom: 8px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--wfd-line);
}
.user-info-item {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: 13px;
}
.user-info-item .label {
  color: var(--wfd-text-label);
}
.user-info-item .value {
  color: var(--wfd-text-value);
  font-weight: 500;
}

/* 更多下拉菜单按钮 */
.ml-1 {
  margin-left: 4px;
}

/* 权限设置全屏弹框 */
:deep(.authority-fullscreen-modal) {
  max-width: 100% !important;
  width: 100vw !important;
  height: 100vh !important;
}
:deep(.authority-fullscreen-modal .n-modal) {
  width: 100% !important;
  height: 100% !important;
  max-width: 100% !important;
  border-radius: 0 !important;
}
:deep(.authority-fullscreen-modal .n-modal-body-wrapper) {
  height: 100% !important;
  max-height: 100vh !important;
}
:deep(.authority-fullscreen-modal .n-modal-body) {
  height: 100% !important;
  max-height: 100vh !important;
}
:deep(.authority-fullscreen-modal .n-base-wave-surfing) {
  max-height: 100vh !important;
}

/*
 * 20261111-chenweihua：列表页高度约束
 * 卡片纵向 flex + 内容区/表格区逐级 flex:1，配合 NDataTable 的 flex-height，
 * 表格撑满卡片剩余高度并在内部滚动，避免数据多时表格把卡片撑高、溢出到页面外。
 */
.definition-card {
  display: flex;
  flex-direction: column;
}

/* 2026-11-27 chenweihua：卡片头（业务定义 + 搜索/重置 + 新建业务/刷新/日志）内边距 16px -> 12px。
   16px 来自全局主题的 Card.paddingMedium，这里只覆盖本页卡片，不动全局令牌 */
.definition-card :deep(.n-card-header) {
  padding: 12px;
}

:deep(.definition-card-content) {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.table-wrap {
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.table-wrap :deep(.n-data-table) {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
