<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NCarousel, NEmpty, NLayout, NLayoutContent, NLayoutSider } from 'naive-ui';
import { useLoading } from '@sa/hooks';

const props = withDefaults(defineProps<Props>(), {
  menuData: () => [],
  menuConfig: () => ({}),
  loading: false
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'CommerceMenu'
});

interface MenuItem {
  id: string | number;
  name: string;
  menuName?: string;
  title?: string;
  children?: MenuItem[];
  structureValue?: string;
  href?: string;
  urlType?: string;
  urlCorresponding?: string;
  urlOpen?: string;
  subNameOne?: string;
  target?: string;
  isShow?: string;
}

interface Props {
  menuData: MenuItem[];
  menuConfig?: {
    name?: string;
    fontSize?: number;
    color?: string;
    subNameOne?: string;
    subNameOneColor?: string;
    imgList?: string;
  };
  loading?: boolean;
}

interface Emits {
  (e: 'menuClick', item: MenuItem): void;
  (e: 'categoryClick', item: MenuItem): void;
}

const collapsed = ref(false);
const menuKey = ref<string | number>(0);
const childrenData = ref<MenuItem[]>([]);

const imageList = computed(() => {
  if (props.menuConfig.imgList) {
    return props.menuConfig.imgList.split(',').filter(Boolean);
  }
  return [];
});

const navTheme = 'light';
const siderWidth = 227;

function handleClick(item: MenuItem) {
  menuKey.value = item.id;
  childrenData.value = item.children || [];
  emit('categoryClick', item);
}

function handleMenu(item: MenuItem) {
  emit('menuClick', item);
}

function getIconUrl(iconPath?: string): string {
  if (!iconPath) return '';

  if (iconPath.startsWith('http')) return iconPath;

  const normalizedPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;

  if (normalizedPath.startsWith('/api/upload/')) {
    return normalizedPath.replace('/api', '');
  }
  if (normalizedPath.startsWith('/api/userfiles/')) {
    return normalizedPath.replace('/api', '');
  }

  return normalizedPath;
}

watch(
  () => props.menuData,
  newData => {
    if (newData.length > 0) {
      handleClick(newData[0]);
    }
  },
  { immediate: true }
);

onMounted(() => {
  if (props.menuData.length > 0) {
    handleClick(props.menuData[0]);
  }
});
</script>

<template>
  <div class="commerce-menu">
    <!-- Banner -->
    <NCarousel v-if="imageList.length > 0" autoplay class="banner-carousel">
      <div v-for="(img, index) in imageList" :key="index" class="banner-img">
        <img :src="img" alt="banner" />
      </div>
    </NCarousel>

    <div
      v-if="imageList.length > 0 && menuConfig.name"
      class="banner-text"
      :style="{ top: imageList.length > 0 ? '65px' : '20px', left: '80px' }"
    >
      <div
        class="banner-title"
        :style="{ fontSize: `${menuConfig.fontSize || 24}px`, color: menuConfig.color || '#333' }"
      >
        {{ menuConfig.name }}
      </div>
      <div
        v-if="menuConfig.subNameOne"
        class="banner-subtitle"
        :style="{ color: menuConfig.subNameOneColor || '#666' }"
      >
        {{ menuConfig.subNameOne }}
      </div>
    </div>

    <!-- Main Layout -->
    <NLayout class="commerce-layout">
      <NLayoutSider
        v-model:collapsed="collapsed"
        :width="siderWidth"
        :class="[navTheme]"
        :collapsible="collapsible"
        :trigger="null"
        class="sider-content layout-theme sider"
      >
        <div class="menu-list">
          <div
            v-for="item in menuData"
            :key="item.id"
            class="menu-item"
            :class="[{ activeMenu: menuKey === item.id }]"
            role="button"
            tabindex="0"
            @click="handleClick(item)"
            @keydown.enter.prevent="$event.currentTarget?.click()"
            @keydown.space.prevent="$event.currentTarget?.click()"
          >
            <img v-if="item.structureValue" :src="getIconUrl(item.structureValue)" :alt="item.name" class="menu-icon" />
            <div class="menu-content">
              <span class="menu-title">{{ item.name || item.menuName || item.title }}</span>
              <div v-if="item.subNameOne" class="menu-subtitle">{{ item.subNameOne }}</div>
            </div>
          </div>
        </div>
      </NLayoutSider>

      <NLayoutContent class="middle-content">
        <template v-if="childrenData.length > 0">
          <div class="children-grid">
            <div v-for="item in childrenData" :key="item.id" class="child-item">
              <div
                class="child-header"
                role="button"
                tabindex="0"
                @click="handleMenu(item)"
                @keydown.enter.prevent="$event.currentTarget?.click()"
                @keydown.space.prevent="$event.currentTarget?.click()"
              >
                <img
                  v-if="item.structureValue"
                  :src="getIconUrl(item.structureValue)"
                  :alt="item.name"
                  class="child-icon"
                />
                <span class="child-title">{{ item.name || item.menuName || item.title }}</span>
              </div>

              <div v-if="item.children && item.children.length > 0" class="child-children">
                <span
                  v-for="(child, idx) in item.children"
                  :key="child.id"
                  class="child-link"
                  role="button"
                  tabindex="0"
                  @click="handleMenu(child)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <img
                    v-if="child.structureValue"
                    :src="getIconUrl(child.structureValue)"
                    :alt="child.name"
                    class="link-icon"
                  />
                  {{ child.name || child.menuName || child.title }}
                  <span v-if="idx < item.children.length - 1" class="link-divider">|</span>
                </span>
              </div>
            </div>
          </div>
        </template>
        <NEmpty v-else description="请选择菜单分类" />
      </NLayoutContent>
    </NLayout>
  </div>
</template>

<style scoped lang="scss">
.commerce-menu {
  position: relative;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  height: 100%;
}

.banner-carousel {
  margin-bottom: 14px;

  :deep(.n-carousel) {
    height: 160px;
  }
}

.banner-img {
  height: 160px;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 12px;
  }
}

.banner-text {
  position: absolute;
  z-index: 1;
}

.banner-title {
  font-weight: bold;
}

.banner-subtitle {
  margin-top: 10px;
  width: 600px;
}

.commerce-layout {
  height: calc(100% - 160px);
  display: flex;
}

.sider-content {
  background: #f9f9f9 !important;
  border-radius: 12px 0 0 12px;
  overflow: auto;

  :deep(.n-layout-sider-scroll-container) {
    background: transparent !important;
  }
}

.menu-list {
  padding: 16px;
  margin-top: 16px;
}

.menu-item {
  display: flex;
  align-items: flex-start;
  cursor: pointer;
  margin-bottom: 20px;
  padding: 8px;
  border-radius: 8px;
  transition: background-color 0.2s;

  &:hover {
    background-color: rgba(0, 0, 0, 0.05);
  }

  &.activeMenu {
    background-color: rgba(49, 134, 251, 0.1);
    color: #3186fb;
  }
}

.menu-icon {
  width: 18px;
  height: 18px;
  margin-right: 8px;
  flex-shrink: 0;
}

.menu-content {
  flex: 1;
  min-width: 0;
}

.menu-title {
  font-size: 16px;
  font-weight: 600;
  display: block;
}

.menu-subtitle {
  margin-top: 8px;
  font-size: 14px;
  color: #333;
}

.middle-content {
  flex: 1;
  background: rgb(var(--container-bg-color));
  border-radius: 0 12px 12px 0;
  padding: 40px 50px;
  overflow: auto;
}

.children-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
}

.child-item {
  width: calc(50% - 12px);
}

.child-header {
  display: flex;
  align-items: center;
  cursor: pointer;
  padding: 8px 16px;
  border-radius: 8px;
  transition: background-color 0.2s;

  &:hover {
    background-color: var(--hover-bg-color);
  }
}

.child-icon {
  width: 18px;
  height: 18px;
  margin-right: 8px;
  flex-shrink: 0;
}

.child-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.child-children {
  margin-left: 32px;
  margin-top: 8px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.child-link {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  font-size: 14px;
  color: #999;
  padding: 4px 8px;
  border-radius: 4px;
  transition: color 0.2s;

  &:hover {
    color: #3186fb;
  }
}

.link-icon {
  width: 14px;
  height: 14px;
  margin-right: 4px;
  flex-shrink: 0;
}

.link-divider {
  margin: 0 16px;
  color: #ddd;
}
</style>
