<script setup lang="ts">
import { breakpointsTailwind, useBreakpoints } from '@vueuse/core';

defineOptions({
  name: 'TableSiderLayout'
});

interface Props {
  defaultExpanded?: boolean;
  siderTitle?: string;
}

withDefaults(defineProps<Props>(), {
  defaultExpanded: false,
  siderTitle: undefined
});

const time = new Date().getTime();
const breakpoints = useBreakpoints(breakpointsTailwind);
const isCollapse = breakpoints.smaller('lg');
</script>

<template>
  <NGrid
    v-if="isCollapse"
    class="min-h-500px flex-col-stretch gap-16px overflow-auto"
    :x-gap="12"
    :y-gap="12"
    item-responsive
    responsive="screen"
  >
    <NGridItem span="24 s:24 1034:10 m:8 l:7 xl:6 xxl:5">
      <NCard
        :bordered="false"
        size="small"
        class="sider-layout-card h-full card-wrapper"
        content-class="sider-layout-card-content"
      >
        <NCollapse v-if="isCollapse" :default-expanded-names="defaultExpanded ? [`table-sider-layout${time}`] : []">
          <NCollapseItem :title="siderTitle" :name="`table-sider-layout${time}`" display-directive="show">
            <div class="sider-title">{{ siderTitle }}</div>
            <slot name="sider" />
          </NCollapseItem>
        </NCollapse>
      </NCard>
    </NGridItem>
    <NGridItem class="content" span="24 s:24 m:16 l:17 xl:18 xxl:19">
      <slot />
    </NGridItem>
  </NGrid>
  <NLayout v-else has-sider class="h-full">
    <NLayoutSider collapse-mode="transform" :collapsed-width="0" :width="260" :native-scrollbar="false" show-trigger="bar">
      <NCard
        :bordered="false"
        size="small"
        class="sider-layout-card h-full card-wrapper"
        content-class="sider-layout-card-content"
      >
        <div class="sider-title">{{ siderTitle }}</div>
        <slot name="sider" />
      </NCard>
    </NLayoutSider>
    <NLayoutContent content-class="bg-transparent h-full" class="table-sider-content">
      <div class="h-full">
        <slot />
      </div>
    </NLayoutContent>
  </NLayout>
</template>

<style scoped>
/* 20260829-macOS：字号对齐 Apple 类型阶梯（Title 3 = 15px / 正文 = 13px），
   分割线 1px → 0.5px 发丝线 */
.title {
  font-weight: 500;
  font-size: 15px;
  transition: color 0.3s var(--n-bezier);
  flex: 1;
  min-width: 0;
  color: var(--n-title-text-color);
}

.sider-title {
  font-weight: 500;
  font-size: 13px;
  color: var(--n-title-text-color);
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 0.5px solid var(--n-border-color);
}

.content {
  min-height: calc(100vh - 196px - var(--calc-footer-height, 0px));
}

:deep(.n-collapse-item__header) {
  padding-top: 0 !important;
}

:deep(.n-layout-content) {
  background-color: transparent;
  /* 20260829-macOS：25px → 24px，对齐 8px 网格 */
  padding-left: 24px;
}

:deep(.n-layout-sider) {
  background-color: transparent;
}

/* 隐藏侧边栏滚动条 */
:deep(.n-layout-sider-scroll-container),
:deep(.n-layout-sider > .n-card > .n-card__content) {
  overflow-y: auto;
}
:deep(.n-layout-sider-scroll-container::-webkit-scrollbar),
:deep(.n-layout-sider > .n-card > .n-card__content::-webkit-scrollbar) {
  width: 0 !important;
  height: 0 !important;
  display: none !important;
}
:deep(.n-layout-sider-scroll-container) {
  scrollbar-width: none !important;
  -ms-overflow-style: none !important;
}
</style>
