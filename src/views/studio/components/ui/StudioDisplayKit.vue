<script setup lang="ts">
/**
 * 20261227-chenweihua（STUDIO-AI-02-B1-WP2）
 * B1 展示 / 反馈类组件渲染器：pagination / breadcrumb / descriptions / empty / result /
 * skeleton / alert / statistic / list / pageHeader / popconfirm / spin / tooltip。
 *
 * 直接封装 Naive UI 官方组件（唯一 UI 库，不另造控件）：
 *   - 编辑态（interactive=false）根节点由 StudioBasicUi 设 pointer-events:none，不抢拖拽/选中；
 *   - 预览态（interactive=true）保留 Naive UI 自身交互（分页翻页、关闭提示等）；
 *   - popconfirm / tooltip 用 show=true + to=false 内联常显，避免 teleport 出画布节点盒。
 */
import { computed, ref, watch } from 'vue';
import {
  NAlert,
  NBreadcrumb,
  NBreadcrumbItem,
  NButton,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NList,
  NListItem,
  NPageHeader,
  NPagination,
  NPopconfirm,
  NResult,
  NSkeleton,
  NSpin,
  NStatistic,
  NThing,
  NTooltip
} from 'naive-ui';
import type { ComponentSchema } from '../../types/schema';
import {
  alertView,
  breadcrumbView,
  descriptionsView,
  emptyView,
  listView,
  pageHeaderView,
  paginationView,
  popconfirmView,
  resultView,
  skeletonView,
  spinView,
  statisticView,
  tooltipView
} from '../../core/ui/read';

const props = defineProps<{
  node: ComponentSchema;
  revision: number;
}>();

defineOptions({ name: 'StudioDisplayKit' });

function viewOf<T>(read: (source: Record<string, unknown> | undefined) => T) {
  return computed<T>(() => {
    void props.revision;
    return read(props.node?.props);
  });
}

const pagination = viewOf(paginationView);
const breadcrumb = viewOf(breadcrumbView);
const descriptions = viewOf(descriptionsView);
const empty = viewOf(emptyView);
const result = viewOf(resultView);
const skeleton = viewOf(skeletonView);
const alert = viewOf(alertView);
const statistic = viewOf(statisticView);
const list = viewOf(listView);
const pageHeader = viewOf(pageHeaderView);
const popconfirm = viewOf(popconfirmView);
const spin = viewOf(spinView);
const tooltip = viewOf(tooltipView);

const currentPage = ref(pagination.value.page);
watch(pagination, value => {
  currentPage.value = value.page;
});

const alertClosed = ref(false);
watch(alert, () => {
  alertClosed.value = false;
});

function onPageChange(page: number) {
  currentPage.value = page;
}
</script>

<template>
  <div class="studio-basic-ui__pane studio-display-kit">
    <NPagination
      v-if="node.type === 'pagination'"
      class="studio-display-kit__pagination"
      :page="currentPage"
      :page-count="pagination.pageCount"
      :size="pagination.size"
      :disabled="pagination.disabled"
      :show-quick-jumper="pagination.showQuickJumper"
      :simple="pagination.simple"
      @update:page="onPageChange"
    />
    <NBreadcrumb v-else-if="node.type === 'breadcrumb'" :separator="breadcrumb.separator">
      <NBreadcrumbItem v-for="(item, index) in breadcrumb.items" :key="index">
        {{ item }}
      </NBreadcrumbItem>
    </NBreadcrumb>
    <NDescriptions
      v-else-if="node.type === 'descriptions'"
      :title="descriptions.title"
      :columns="descriptions.columns"
      :bordered="descriptions.bordered"
      :label-placement="descriptions.labelPlacement"
      :size="descriptions.size"
    >
      <NDescriptionsItem v-for="(item, index) in descriptions.items" :key="index" :label="item.label">
        {{ item.value }}
      </NDescriptionsItem>
    </NDescriptions>
    <NEmpty
      v-else-if="node.type === 'empty'"
      class="studio-display-kit__empty"
      :description="empty.description"
      :size="empty.size"
      :show-icon="empty.showIcon"
    />
    <NResult
      v-else-if="node.type === 'result'"
      class="studio-display-kit__result"
      :status="result.status"
      :title="result.title"
      :description="result.description"
      :size="result.size"
    />
    <div v-else-if="node.type === 'skeleton'" class="studio-display-kit__skeleton">
      <NSkeleton
        v-for="index in skeleton.count"
        :key="index"
        :text="skeleton.text"
        :round="skeleton.round"
        :circle="skeleton.circle"
        :height="skeleton.height"
        :width="skeleton.width > 0 ? skeleton.width : undefined"
      />
    </div>
    <NAlert
      v-else-if="node.type === 'alert' && !alertClosed"
      :type="alert.type"
      :title="alert.title"
      :show-icon="alert.showIcon"
      :closable="alert.closable"
      :bordered="alert.bordered"
      @close="alertClosed = true"
    >
      {{ alert.content }}
    </NAlert>
    <NStatistic
      v-else-if="node.type === 'statistic'"
      class="studio-display-kit__statistic"
      :label="statistic.label"
      :value="statistic.value"
    >
      <template v-if="statistic.prefix" #prefix>
        {{ statistic.prefix }}
      </template>
      <template v-if="statistic.suffix" #suffix>
        {{ statistic.suffix }}
      </template>
    </NStatistic>
    <NList
      v-else-if="node.type === 'list'"
      class="studio-display-kit__list"
      :bordered="list.bordered"
      :show-divider="list.showDivider"
      :size="list.size"
    >
      <NListItem v-for="(item, index) in list.items" :key="index">
        <NThing :title="item.title" :description="item.description" />
      </NListItem>
    </NList>
    <NPageHeader
      v-else-if="node.type === 'pageHeader'"
      class="studio-display-kit__page-header"
      :title="pageHeader.title"
      :subtitle="pageHeader.subtitle"
    >
      <template v-if="pageHeader.showBack" #back>
        <NButton quaternary size="small" aria-label="返回">
          <span class="i-lucide-arrow-left" />
        </NButton>
      </template>
      <template v-if="pageHeader.extra" #extra>
        <NButton size="small" secondary>{{ pageHeader.extra }}</NButton>
      </template>
    </NPageHeader>
    <NPopconfirm
      v-else-if="node.type === 'popconfirm'"
      class="studio-display-kit__popconfirm"
      :show="true"
      :to="false"
      :placement="popconfirm.placement"
      :positive-text="popconfirm.positiveText"
      :negative-text="popconfirm.negativeText"
    >
      <template #trigger>
        <NButton size="small" type="error" secondary>{{ popconfirm.triggerText }}</NButton>
      </template>
      <div>
        <strong>{{ popconfirm.title }}</strong>
        <div>{{ popconfirm.content }}</div>
      </div>
    </NPopconfirm>
    <NSpin v-else-if="node.type === 'spin'" class="studio-display-kit__spin" :size="spin.size">
      {{ spin.text }}
    </NSpin>
    <NTooltip
      v-else-if="node.type === 'tooltip'"
      class="studio-display-kit__tooltip"
      :show="true"
      :to="false"
      :placement="tooltip.placement"
    >
      <template #trigger>
        <NButton size="small" secondary>{{ tooltip.triggerText }}</NButton>
      </template>
      {{ tooltip.content }}
    </NTooltip>
  </div>
</template>

<style scoped>
.studio-basic-ui__pane {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 4px;
  overflow: hidden;
  color: var(--n-text-color, inherit);
}

.studio-display-kit {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
}

.studio-display-kit__pagination {
  align-self: center;
}

.studio-display-kit__empty,
.studio-display-kit__result,
.studio-display-kit__statistic {
  align-self: center;
}

.studio-display-kit__skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.studio-display-kit__list {
  width: 100%;
}

.studio-display-kit__page-header {
  width: 100%;
}

.studio-display-kit__spin {
  align-self: center;
}

.studio-display-kit__popconfirm,
.studio-display-kit__tooltip {
  align-self: flex-start;
}
</style>
