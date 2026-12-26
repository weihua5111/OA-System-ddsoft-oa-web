<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NGi, NGrid, NImage, NSpin, NTag, useMessage } from 'naive-ui';
import type { MenuItem } from '@/service/api/system/menu-admin';
import { fetchGetMenuByMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';

defineOptions({ name: 'MenuCommerce' });

const route = useRoute();
const message = useMessage();

// 状态
const loading = ref(false);
const menuConfig = ref<any>({});
const menuCategories = ref<MenuItem[]>([]);
const currentTagId = ref<string | number | null>(null);
const menuItems = ref<MenuItem[]>([]);

// 加载数据
async function loadData() {
  loading.value = true;
  try {
    const menuTypeId = route.query.menuId as string;

    // 并行加载菜单配置和菜单数据
    const [configRes, menuRes] = await Promise.all([
      fetchGetMenuTypeList({ id: menuTypeId }),
      fetchGetMenuByMenuType(menuTypeId, { parentId: 0, isShow: 1 })
    ]);

    // 处理配置数据（request 为 flat 响应，业务数据在 data 中）
    if (!configRes.error && configRes.data && configRes.data[0]) {
      menuConfig.value = configRes.data[0];
    }

    // 处理菜单数据
    if (!menuRes.error && menuRes.data) {
      menuCategories.value = refactorMenuList(menuRes.data.menuList ?? []);

      // 自动选中第一个标签
      const firstCategory = menuCategories.value[0];
      const firstTag = firstCategory?.children?.[0];
      if ((firstCategory?.children?.length ?? 0) > 0 && firstTag) {
        handleTagClick(firstTag);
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
    .map(item => {
      const menuItem: MenuItem = {
        id: item.id,
        parentId: item.parentId,
        name: item.name || item.title,
        subNameOne: item.subNameOne,
        structureValue: item.structureValue,
        href: item.href,
        urlType: item.urlType,
        urlCorresponding: item.urlCorresponding,
        urlOpen: item.urlOpen,
        popUpWidth: item.popUpWidth,
        popUpHeight: item.popUpHeight,
        title: item.title,
        target: item.target
      };

      if (item.children && item.children.length > 0) {
        menuItem.children = refactorMenuList(item.children);
      }

      return menuItem;
    });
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

// 标签点击
function handleTagClick(tag: MenuItem, checked?: boolean) {
  if (checked === false) return;
  currentTagId.value = tag.id ?? null;
  menuItems.value = tag.children || [];
}

// 菜单点击
function handleMenuClick(item: MenuItem) {
  // 打开菜单
  message.info(`打开菜单: ${item.name}`);
  // 实际项目中应调用 openLinkPage 或类似的函数
  // openLinkPage(item, href, 'link');
}

// 生命周期
onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="menu-commerce-container">
    <NSpin :show="loading">
      <div v-for="category in menuCategories" :key="category.id" class="category-section">
        <div v-if="category.children && category.children.length > 0" class="category-content">
          <div class="category-header">
            <span class="category-name">{{ category.name }}</span>
            <span class="category-subtitle">{{ category.subNameOne }}</span>
          </div>

          <div class="tag-list">
            <NTag
              v-for="tag in category.children"
              :key="tag.id"
              :type="currentTagId === tag.id ? 'primary' : 'default'"
              checkable
              :checked="currentTagId === tag.id"
              @update:checked="checked => handleTagClick(tag, checked)"
            >
              {{ tag.name }}
              <span v-if="tag.children && tag.children.length > 0" class="tag-count">({{ tag.children.length }})</span>
            </NTag>
          </div>

          <NGrid v-if="menuItems.length > 0" :cols="5" :x-gap="16" :y-gap="16" class="menu-grid">
            <NGi v-for="item in menuItems" :key="item.id" class="menu-item" @click="handleMenuClick(item)">
              <div class="menu-card">
                <NImage
                  :src="getIconUrl(item.structureValue)"
                  :alt="item.name"
                  class="menu-image"
                  object-fit="cover"
                  :preview-src-list="[getIconUrl(item.structureValue)]"
                />
                <div class="menu-info">
                  <span class="menu-name">{{ item.name }}</span>
                </div>
              </div>
            </NGi>
          </NGrid>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.menu-commerce-container {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 12px;
  margin: 0 auto;
  max-width: 1440px;
  min-height: calc(100vh - 32px);
  overflow: auto;
}

.category-section {
  margin-bottom: 24px;
}

.category-header {
  margin-bottom: 16px;

  .category-name {
    font-weight: 700;
    font-size: 18px;
    color: var(--text-1);
    margin-right: 16px;
  }

  .category-subtitle {
    color: #a3a2a0;
  }
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;

  .n-tag {
    cursor: pointer;
    font-size: 14px;

    .tag-count {
      margin-left: 4px;
      color: #f00;
    }
  }

  .n-tag--checked {
    background-color: rgb(var(--container-bg-color));
    color: #18a058;
    border-color: #18a058;
  }
}

.menu-grid {
  .menu-item {
    cursor: pointer;
  }
}

.menu-card {
  border-radius: 8px;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
  border: 1px solid #f3f3f3;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    transform: translateY(-2px);
  }

  .menu-image {
    width: 100%;
    height: 245px;
    display: block;
    border-radius: 8px 8px 0 0;
  }

  .menu-info {
    padding: 12px 8px;

    .menu-name {
      display: block;
      font-size: 16px;
      color: var(--text-1);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  }
}
</style>
