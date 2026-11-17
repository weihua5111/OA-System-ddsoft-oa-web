<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NEmpty, NSpin } from 'naive-ui';
import { SimpleScrollbar } from '@sa/materials';
import { GLOBAL_SIDER_MENU_ID } from '@/constants/app';
import { useAppStore } from '@/store/modules/app';
import { useThemeStore } from '@/store/modules/theme';
import { useRouteStore } from '@/store/modules/route';
import { useMenu } from '../context';
// 20261016-chenweihua：默认菜单的拉取、退避重试、登录态/菜单变更监听、打开方式分发、
// 空态与加载态判据全部下沉到 useDefaultMenu（模块级单例）。改造前这些逻辑长在本组件里，
// 且只有 vertical 布局消费默认菜单，其余五种布局各渲染 routeStore.menus，
// 于是「主题面板切换布局 → 侧栏换了一套菜单」。现在六种布局共用同一份生效菜单树。
import { useDefaultMenu } from '../composables/use-default-menu';

defineOptions({
  name: 'VerticalMenu'
});

const route = useRoute();
const appStore = useAppStore();
const themeStore = useThemeStore();
const routeStore = useRouteStore();
const { selectedKey } = useMenu();
const {
  menuOptions,
  loadError,
  loadingMaskVisible,
  isShowEmptyState,
  isShowZeroDataState,
  retryLoadDefaultMenu,
  handleMenuSelect,
  getSelectedMenuKeyPath
} = useDefaultMenu();

const inverted = computed(() => !themeStore.darkMode && themeStore.sider.inverted);

// 20260903-陈伟华-通用菜单设置（文字色 / 选中色 / 高度 / 字号 / 图标大小 / 背景）
// 统一由 #__GLOBAL_SIDER_MENU__ 容器下发（见 global-sider 与 global.css 的同名段落），
// 本组件只负责渲染菜单本身，不再各自挂变量与守卫类，避免不同布局之间出现漏挂。

const expandedKeys = ref<string[]>([]);

/** 展开当前选中项的父级：路径在生效菜单树上求（默认菜单的 key 不一定是 vue 路由名） */
function updateExpandedKeys() {
  if (appStore.siderCollapse || !selectedKey.value) {
    expandedKeys.value = [];
    return;
  }
  expandedKeys.value = getSelectedMenuKeyPath(selectedKey.value);
}

watch(
  () => route.name,
  () => {
    updateExpandedKeys();
  },
  { immediate: true }
);
</script>

<template>
  <Teleport :to="`#${GLOBAL_SIDER_MENU_ID}`">
    <div class="relative h-full">
      <!-- 加载中遮罩：仅在「没有更值得展示的内容」时出现（见 loadingMaskVisible） -->
      <div v-if="loadingMaskVisible" class="vertical-menu-loading">
        <NSpin size="small" />
      </div>

      <!-- 用户要求：加载失败时显示空状态；默认菜单不存在也显示空状态而非回退 -->
      <div v-else-if="isShowEmptyState || isShowZeroDataState" class="vertical-menu-empty">
        <NEmpty
          size="small"
          :description="
            loadError ? '默认菜单加载失败' : routeStore.menus.length > 0 ? '正在加载动态菜单...' : '暂未配置默认菜单'
          "
        />
        <!-- 自动退避重试用尽后的手动兜底入口 -->
        <NButton v-if="loadError" size="tiny" class="vertical-menu-retry" @click="retryLoadDefaultMenu">重试</NButton>
      </div>

      <!-- 正常态：动态默认菜单 -->
      <SimpleScrollbar v-else>
        <NMenu
          v-model:expanded-keys="expandedKeys"
          mode="vertical"
          :value="selectedKey"
          :collapsed="appStore.siderCollapse"
          :collapsed-width="themeStore.sider.collapsedWidth"
          :collapsed-icon-size="22"
          :options="menuOptions"
          :inverted="inverted"
          :indent="18"
          @update:value="handleMenuSelect"
        />
      </SimpleScrollbar>

      <!--
        20261117-chenweihua：菜单区右缘的收起/展开入口。
        行为与顶栏的菜单折叠按钮完全一致（同一个 appStore.siderCollapse + toggleSiderCollapse），
        只是常态半透明、悬停变清晰，既能看见又不抢菜单视觉。
      -->
      <MenuToggler
        class="vertical-menu-toggle"
        :class="{ 'text-white:88 !hover:text-white': inverted }"
        arrow-icon
        :collapsed="appStore.siderCollapse"
        :z-index="99"
        @click="appStore.toggleSiderCollapse"
      />
    </div>
  </Teleport>
</template>

<style>
/* === 动态菜单加载 / 空状态样式 === */
#__GLOBAL_SIDER_MENU__ .vertical-menu-loading,
#__GLOBAL_SIDER_MENU__ .vertical-menu-empty {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}

/*
  20261117-chenweihua：菜单区右侧的收起/展开按钮
  贴右缘、垂直居中；常态 35% 透明度（能看见但不抢眼），悬停/键盘聚焦时恢复到完全清晰。
  按钮本身仍可点击（不设 pointer-events: none），与菜单滚动条不冲突（z-index 高于内容）。
*/
#__GLOBAL_SIDER_MENU__ .vertical-menu-toggle {
  position: absolute;
  top: 50%;
  right: 2px;
  z-index: 99;
  transform: translateY(-50%);
  opacity: 0.35;
  transition: opacity 0.2s ease;
}

#__GLOBAL_SIDER_MENU__ .vertical-menu-toggle:hover,
#__GLOBAL_SIDER_MENU__ .vertical-menu-toggle:focus-within {
  opacity: 1;
}

#__GLOBAL_SIDER_MENU__ .vertical-menu-loading {
  color: var(--text-3);
}

/* 空状态纵向排布：说明文案 + 「重试」按钮（20261015-chenweihua） */
#__GLOBAL_SIDER_MENU__ .vertical-menu-empty {
  flex-direction: column;
  gap: 8px;
}

/* 容器为不遮挡菜单交互设了 pointer-events: none，按钮必须单独重新开启命中，否则点不动 */
#__GLOBAL_SIDER_MENU__ .vertical-menu-retry {
  pointer-events: auto;
}

/* 20260903-陈伟华-通用菜单设置的样式覆盖已统一收敛到
   src/styles/css/global.css 的"系统菜单通用设置统一下发"段落（选择器覆盖六种布局），
   此处只保留本组件自有的加载态 / 空状态样式，避免同名规则分散在多处难以维护。 */
</style>
