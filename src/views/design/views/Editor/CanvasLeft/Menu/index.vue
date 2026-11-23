<script lang="ts" setup>
/**
 * 2026-09-16 chenweihua：左侧素材池改为异步组件；收起时不挂载，避免首开就拉 EditorPool 等大包。
 */
import { computed, defineAsyncComponent } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';

const EditorPool = defineAsyncComponent(() => import('./components/EditorPool.vue'));
const TemplatePool = defineAsyncComponent(() => import('./components/TemplatePool.vue'));
const MaterialPool = defineAsyncComponent(() => import('./components/MaterialPool.vue'));
const ToolkitPool = defineAsyncComponent(() => import('./components/ToolkitPool.vue'));
const LayerPool = defineAsyncComponent(() => import('./components/LayerPool.vue'));
const CodePool = defineAsyncComponent(() => import('./components/CodePool.vue'));
const PagePool = defineAsyncComponent(() => import('./components/PagePool.vue'));

const mainStore = useMainStore();
const { lastHelp, poolType, poolShow } = storeToRefs(mainStore);

const leftMap: Record<string, any> = {
  editor: EditorPool,
  template: TemplatePool,
  material: MaterialPool,
  illustration: MaterialPool,
  code: CodePool,
  toolkit: ToolkitPool,
  layer: LayerPool,
  page: PagePool,
  help: null
};
const currentComponent = computed(() => {
  if (poolType.value === 'help') return leftMap[lastHelp.value];
  return leftMap[poolType.value] || null;
});

const leftToggle = () => {
  poolShow.value = !poolShow.value;
};
</script>

<template>
  <div>
    <div class="menu-content" :class="{ 'menu-close': poolShow !== true }">
      <!-- 2026-09-16 chenweihua：menu-pool 必须在真实 DOM 上；挂 component 上经异步组件穿透会丢高度，面板下半截透出画布 -->
      <div v-if="poolShow && currentComponent" class="menu-pool">
        <component :is="currentComponent"></component>
      </div>
    </div>
    <!-- 收起/展开按钮 -->
    <div
      v-show="currentComponent"
      class="collapse-btn"
      :class="{ collapsed: poolShow !== true }"
      role="button"
      tabindex="0"
      @click="leftToggle"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <svg v-if="poolShow" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M10 3l-5 5 5 5V3z" />
      </svg>
      <svg v-else width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
        <path d="M6 3l5 5-5 5V3z" />
      </svg>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.menu-content {
  position: absolute;
  width: 300px;
  left: 50px;
  top: 40px;
  z-index: 1;
  height: calc(100vh - 40px);
  background: #fff;
  border-left: 1px solid var(--apple-hairline);
  border-bottom: 1px solid var(--apple-hairline);
  transition: left 0.3s ease;
  /* 20260914-chenweihua-Apple 扁平化：面板投影柔和化——单一浅投影 + 1px 细边，
     替代首轮较实的 4px 0 10px，层次更干净 */
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.06),
    1px 0 0 rgba(0, 0, 0, 0.03);
}
.menu-pool {
  width: 300px;
  height: 100%;
  transition: left 0.3s linear;
  border-bottom: 1px solid var(--apple-hairline);
  overflow: hidden;
  background: #fff;

  /* 统一去掉 el-tabs 自带的 header 分隔线，与「页面」栏常用面板样式一致 */
  :deep(.el-tabs__header) {
    margin-bottom: 0;
    .el-tabs__nav-wrap::after {
      display: none;
    }
  }

  /* 异步池根节点铺满，避免仅内容高度导致半截透明 */
  :deep(> *) {
    height: 100%;
  }
}
.menu-close {
  cursor: default;
  left: -251px;
  top: calc(50% + 40px);
  transform: translateY(-50%);
  position: absolute;
  // z-index: 1;
}
.collapse-btn {
  position: fixed;
  left: 350px;
  top: calc(50% - 20px);
  transform: translateY(-50%);
  width: 16px;
  height: 88px;
  display: flex;
  align-items: center;
  justify-content: center;
  /* 20260914-chenweihua-Figma 风格：折叠钮由主题蓝胶囊改为中性白底灰边，
     弱化大面积蓝色，hover 灰底反馈 */
  background: #fff;
  border-top: 1px solid var(--apple-hairline);
  border-bottom: 1px solid var(--apple-hairline);
  border-right: 1px solid var(--apple-hairline);
  border-top-right-radius: 20px;
  border-bottom-right-radius: 20px;
  cursor: pointer;
  z-index: 10;
  color: #808080;
  /* 20260914-chenweihua-Apple 扁平化：折叠钮加微投影浮起，hover 统一浅灰填充 */
  box-shadow: var(--apple-shadow-card);
  transition:
    left 0.3s ease,
    background-color 0.15s ease,
    color 0.15s ease,
    box-shadow 0.15s ease;

  &:hover {
    background: var(--apple-fill-hover);
    color: #333;
  }

  &.collapsed {
    left: 50px;
  }
}
</style>
