<script lang="ts" setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useMainStore } from '@/views/design/store';
import EditorPool from './components/EditorPool.vue';
import TemplatePool from './components/TemplatePool.vue';
import MaterialPool from './components/MaterialPool.vue';
import TextboxPool from './components/TextboxPool.vue';
import ToolkitPool from './components/ToolkitPool.vue';
import LayerPool from './components/LayerPool.vue';
import CodePool from './components/CodePool.vue';
import PagePool from './components/PagePool.vue';

const mainStore = useMainStore();
const { lastHelp, lastEdit, poolType, poolShow } = storeToRefs(mainStore);

const leftMap = {
  editor: EditorPool,
  template: TemplatePool,
  material: MaterialPool,
  text: TextboxPool,
  illustration: MaterialPool,
  code: CodePool,
  toolkit: ToolkitPool,
  layer: LayerPool,
  page: PagePool,
  help: null
};
const currentComponent = computed(() => {
  if (poolType.value === 'help') return leftMap[lastHelp.value];
  // if (poolType.value === 'editor') return leftMap[lastEdit.value]
  return leftMap[poolType.value] || null;
});

const leftToggle = () => {
  // if (poolType.value === 'editor' && !poolShow.value) return
  poolShow.value = !poolShow.value;
};
</script>

<template>
  <div>
    <div class="menu-content" :class="{ 'menu-close': poolShow !== true }">
      <component :is="currentComponent" class="menu-pool"></component>
    </div>
    <!-- 收起/展开按钮 -->
    <div
      v-show="currentComponent"
      class="collapse-btn"
      :class="{ collapsed: poolShow !== true }"
      role="button"
      tabindex="0"
      @click="leftToggle"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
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
  background: #fff;
  border-left: 1px solid $borderColor;
  border-bottom: 1px solid $borderColor;
  transition: left 0.3s ease;
  /* 左侧面板与工作区边缘投下阴影，与右工具栏一致；加在真正靠边线的 panel 上才可见 */
  box-shadow: 4px 0 10px rgba(0, 0, 0, 0.06);
}
.menu-pool {
  width: 300px;
  height: calc(100vh - 40px);
  transition: left 0.3s linear;
  border-bottom: 1px solid $borderColor;
  overflow: hidden;

  /* 统一去掉 el-tabs 自带的 header 分隔线，与「页面」栏常用面板样式一致 */
  :deep(.el-tabs__header) {
    margin-bottom: 0;
    .el-tabs__nav-wrap::after {
      display: none;
    }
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
  border-top: 1px solid #d9d9d9;
  border-bottom: 1px solid #d9d9d9;
  border-right: 1px solid #d9d9d9;
  border-top-right-radius: 20px;
  border-bottom-right-radius: 20px;
  cursor: pointer;
  z-index: 10;
  color: #808080;
  transition:
    left 0.3s ease,
    background-color 0.15s ease,
    color 0.15s ease;

  &:hover {
    background: #f5f5f5;
    color: #333;
  }

  &.collapsed {
    left: 50px;
  }
}
</style>
