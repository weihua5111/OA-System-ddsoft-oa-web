<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NInput, NLayout, NLayoutContent, NLayoutHeader } from 'naive-ui';
import type { MenuItem } from '../types';

const props = withDefaults(defineProps<Props>(), {
  menus: () => [],
  menuConfig: () => ({})
});

defineOptions({
  name: 'MenuNavigation'
});

interface Props {
  menus: MenuItem[];
  menuConfig?: {
    name?: string;
    fontSize?: number;
    color?: string;
    showCounts?: number;
    roleButton?: string;
  };
}

const router = useRouter();

const searchValue = ref('');

const headerHeight = 60;
const siderWidth = 200;

const isShowLogo = computed(() => props.menuConfig.roleButton?.indexOf('1') !== -1);
const isShowSearch = computed(() => props.menuConfig.roleButton?.indexOf('4') !== -1);
const menusMaxNum = computed(() => props.menuConfig.showCounts || 8);

function handleMenuSelect(menu: MenuItem) {
  // Navigate or handle menu selection
  if (menu.path) {
    router.push(menu.path);
  }
}

function handleSearch(value: string) {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

function handleAppClick() {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
}

onMounted(() => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
});
</script>

<template>
  <NLayout class="menu-navigation-layout">
    <NLayoutHeader class="menu-navigation-header" :style="{ height: `${headerHeight}px` }">
      <div class="header-content">
        <!-- Logo -->
        <div v-if="isShowLogo" class="logo-area" :style="{ minWidth: `${siderWidth}px`, width: `${siderWidth}px` }">
          <div class="logo">
            <img src="/png/menu_icon_app.png" alt="logo" />
          </div>
        </div>

        <!-- Menu -->
        <div class="menu-area">
          <div class="horizontal-menu">
            <div
              v-for="(menu, index) in menus.slice(0, menusMaxNum)"
              :key="menu.id"
              class="menu-item"
              role="button"
              tabindex="0"
              @click="handleMenuSelect(menu)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <span class="menu-text">{{ menu.name || menu.menuName }}</span>
            </div>
          </div>
          <div
            class="apply-button"
            role="button"
            tabindex="0"
            @click="handleAppClick"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <img src="/png/menu_icon_app.png" alt="应用" />
          </div>
        </div>

        <!-- Search -->
        <div v-if="isShowSearch" class="search-area">
          <NInput v-model:value="searchValue" placeholder="搜索" style="width: 250px" @search="handleSearch" />
        </div>
      </div>
    </NLayoutHeader>

    <NLayoutContent class="menu-navigation-content">
      <slot />
    </NLayoutContent>
  </NLayout>
</template>

<style scoped lang="scss">
.menu-navigation-layout {
  height: 100vh;
  background: var(--n-color);
}

.menu-navigation-header {
  background: var(--n-color);
  border-bottom: 1px solid var(--n-border-color);
  display: flex;
  align-items: center;
  padding: 0 16px;
}

.header-content {
  display: flex;
  align-items: center;
  width: 100%;
  height: 100%;
}

.logo-area {
  display: flex;
  align-items: center;
  padding-right: 16px;
}

.logo {
  img {
    height: 32px;
    width: auto;
  }
}

.menu-area {
  display: flex;
  align-items: center;
  flex: 1;
}

.horizontal-menu {
  display: flex;
  align-items: center;
  height: 100%;
}

.menu-item {
  padding: 0 16px;
  height: 100%;
  display: flex;
  align-items: center;
  cursor: pointer;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--n-color-hover);
  }
}

.menu-text {
  white-space: nowrap;
  font-size: 14px;
}

.apply-button {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
  height: 100%;
  cursor: pointer;

  img {
    height: 24px;
    width: auto;
  }

  &:hover {
    opacity: 0.8;
  }
}

.search-area {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding-left: 16px;
}

.menu-navigation-content {
  height: calc(100vh - v-bind('headerHeight + "px"'));
  overflow: auto;
}
</style>
