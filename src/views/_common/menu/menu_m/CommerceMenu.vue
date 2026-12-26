<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NDivider, NGi, NGrid, NImage, NLayout, NLayoutContent, NLayoutSider, NSpin, useMessage } from 'naive-ui';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { fetchGetMenuByMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';

defineOptions({ name: 'CommerceMenu' });

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);
const collapsed = ref(false);
const menuConfig = ref<any>({});
const bannerImages = ref<string[]>([]);
const menuData = ref<MenuItem[]>([]);
const currentMenuId = ref<string | number | null>(null);
const childrenData = ref<MenuItem[]>([]);

// 标题样式
const bannerTitleStyle = computed(() => ({
  fontSize: `${menuConfig.value.fontSize || 24}px`,
  color: menuConfig.value.color || '#333'
}));

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const menuTypeId = route.query.menuId as string;

    // 并行加载配置和菜单数据
    const [configRes, menuRes] = await Promise.all([
      fetchGetMenuTypeList({ id: menuTypeId }),
      fetchGetMenuByMenuType(menuTypeId, { parentId: 0, isShow: 1 })
    ]);

    // 处理配置（request 为 flat 响应，业务数据在 data 中）
    if (!configRes.error && configRes.data && configRes.data[0]) {
      menuConfig.value = configRes.data[0];
      if (menuConfig.value.imgList) {
        bannerImages.value = menuConfig.value.imgList.split(',').filter(Boolean);
      }
    }

    // 处理菜单
    if (!menuRes.error && menuRes.data) {
      menuData.value = refactorMenuList(menuRes.data.menuList ?? []);

      // 自动选中第一个
      if (menuData.value.length > 0) {
        handleMenuClick(menuData.value[0]);
      }
    }
  } catch (error) {
    message.error('加载菜单数据失败');
  } finally {
    loading.value = false;
  }
}

// 重构菜单列表
function refactorMenuList(data: any[]): MenuItem[] {
  if (!Array.isArray(data)) return [];

  return data
    .filter(item => ['1', null, undefined].includes(item.isShow))
    .map(item => ({
      id: item.id,
      parentId: item.parentId,
      name: item.name || item.title,
      title: item.title || item.name,
      subNameOne: item.subNameOne,
      structureValue: item.structureValue,
      icon: item.icon,
      children: item.children ? refactorMenuList(item.children) : []
    }));
}

// 获取图标URL
function getIconUrl(iconPath?: string): string {
  if (!iconPath) return '/image/default.png';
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

// 菜单点击
function handleMenuClick(item: MenuItem) {
  currentMenuId.value = item.id ?? null;
  childrenData.value = item.children || [];
}

// 子菜单点击
function handleChildClick(item: MenuItem) {
  message.info(`打开菜单: ${item.title || item.name}`);
}

// 三级菜单点击
function handleThirdClick(item: MenuItem) {
  message.info(`打开菜单: ${item.title || item.name}`);
}

// 生命周期
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="commerce-menu-container">
    <NSpin :show="loading">
      <!-- 顶部轮播图 -->
      <NCarousel v-if="bannerImages.length > 0" :interval="3000" class="banner-carousel">
        <div v-for="(img, index) in bannerImages" :key="index" class="banner-item">
          <img :src="img" alt="banner" />
        </div>
      </NCarousel>

      <!-- 标题区域 -->
      <div v-if="bannerImages.length > 0" class="banner-title" :style="bannerTitleStyle">
        <span class="title-text" :style="{ fontSize: menuConfig.fontSize + 'px', color: menuConfig.color }">
          {{ menuConfig.name }}
        </span>
        <span class="subtitle" :style="{ color: menuConfig.subNameOneColor }">
          {{ menuConfig.subNameOne }}
        </span>
      </div>

      <!-- 主内容区域 -->
      <NLayout class="main-layout" has-sider>
        <!-- 左侧菜单 -->
        <NLayoutSider
          :width="227"
          :collapsed-width="64"
          :collapsed="collapsed"
          collapse-mode="width"
          bordered
          class="menu-sider"
          content-style="padding: 33px 16px 0;"
        >
          <div class="menu-list">
            <div
              v-for="item in menuData"
              :key="item.id"
              class="menu-item"
              :class="[{ active: currentMenuId === item.id }]"
              role="button"
              tabindex="0"
              @click="handleMenuClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              >
              <img v-if="item.structureValue" :src="getIconUrl(item.structureValue)" alt="" class="menu-icon" />
              <div class="menu-content">
                <span class="menu-title">{{ item.title || item.name }}</span>
                <span v-if="item.subNameOne" class="menu-subtitle">{{ item.subNameOne }}</span>
              </div>
            </div>
          </div>
        </NLayoutSider>

        <!-- 右侧内部内容 -->
        <NLayoutContent class="content-area">
          <NGrid :cols="2" :x-gap="12" :y-gap="12">
            <!-- 子菜单卡片 -->
            <NGi v-for="item in childrenData" :key="item.id">
              <div
                class="child-menu-card"
                role="button"
                tabindex="0"
                @click="handleChildClick(item)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <img v-if="item.structureValue" :src="getIconUrl(item.structureValue)" alt="" class="card-icon" />
                <span class="card-title">{{ item.title || item.name }}</span>
              </div>
            </NGi>
          </NGrid>

          <!-- 三级菜单列表 -->
          <div v-if="childrenData.length > 0" class="third-menu-list">
            <template v-for="item in childrenData" :key="item.id">
              <div v-if="item.children && item.children.length > 0" class="third-menu-section">
                <div class="section-header">
                  <img v-if="item.structureValue" :src="getIconUrl(item.structureValue)" alt="" class="section-icon" />
                  <span class="section-title">{{ item.title || item.name }}</span>
                </div>
                <div class="section-items">
                  <span
                    v-for="(child, idx) in item.children"
                    :key="child.id"
                    class="third-menu-item"
                    role="button"
                    tabindex="0"
                    @click="handleThirdClick(child)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    {{ child.title || child.name }}
                    <NDivider v-if="idx < item.children.length - 1" vertical />
                  </span>
                </div>
              </div>
            </template>
          </div>
        </NLayoutContent>
      </NLayout>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.commerce-menu-container {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  min-height: calc(100vh - 32px);
  overflow: hidden;
  position: relative;
}

.banner-carousel {
  height: 160px;
  margin-bottom: 14px;
  border-radius: 12px;
  overflow: hidden;

  .banner-item {
    height: 160px;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 12px;
    }
  }
}

.banner-title {
  position: absolute;
  top: 65px;
  left: 80px;
  z-index: 10;

  .title-text {
    display: block;
    font-weight: 600;
  }

  .subtitle {
    display: block;
    margin-top: 10px;
    width: 600px;
  }
}

.main-layout {
  height: 97vh;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
}

.menu-sider {
  background: #f9f9f9 !important;
  border-radius: 12px 0 0 12px;
}

.menu-list {
  .menu-item {
    display: flex;
    align-items: center;
    padding: 12px;
    margin-bottom: 20px;
    cursor: pointer;
    border-radius: 12px;
    transition:
      transform 0.3s,
      opacity 0.3s,
      background-color 0.3s,
      border-color 0.3s,
      color 0.3s,
      box-shadow 0.3s;

    &:hover {
      background: rgba(0, 0, 0, 0.05);
    }

    &.active {
      background: rgba(49, 134, 251, 0.1);
      color: rgb(var(--primary-color));
    }

    .menu-icon {
      width: 18px;
      height: 18px;
      margin-right: 8px;
    }

    .menu-content {
      display: flex;
      flex-direction: column;
      overflow: hidden;

      .menu-title {
        font-size: 16px;
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .menu-subtitle {
        font-size: 12px;
        color: var(--text-3);
        margin-top: 4px;
      }
    }
  }
}

.content-area {
  background: rgb(var(--container-bg-color));
  height: 100%;
  border-radius: 0 12px 12px 0;
  padding: 60px 50px;
  overflow-y: auto;
}

.child-menu-card {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  cursor: pointer;
  border-radius: 8px;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    background: var(--hover-bg-color);
  }

  .card-icon {
    width: 18px;
    height: 18px;
    margin-right: 8px;
  }

  .card-title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-1);
  }
}

.third-menu-list {
  margin-top: 24px;
}

.third-menu-section {
  margin-bottom: 16px;

  .section-header {
    display: flex;
    align-items: center;
    margin-bottom: 8px;

    .section-icon {
      width: 16px;
      height: 16px;
      margin-right: 8px;
    }

    .section-title {
      font-size: 14px;
      font-weight: 600;
      color: var(--text-1);
    }
  }

  .section-items {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-left: 24px;

    .third-menu-item {
      cursor: pointer;
      font-size: 14px;
      color: var(--text-3);
      white-space: nowrap;

      &:hover {
        color: rgb(var(--primary-color));
      }
    }
  }
}
</style>
