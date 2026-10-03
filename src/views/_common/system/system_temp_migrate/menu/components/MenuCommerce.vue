<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NEmpty, NGrid, NGridItem, NSpin, NTag } from 'naive-ui';
import { useLoading } from '@sa/hooks';

const props = withDefaults(defineProps<Props>(), {
  menuList: () => [],
  loading: false,
  menuConfig: () => ({})
});

const emit = defineEmits<Emits>();

defineOptions({
  name: 'MenuCommerce'
});

interface MenuItem {
  id: string | number;
  name: string;
  menuName?: string;
  children?: MenuItem[];
  structureValue?: string;
  href?: string;
  urlType?: string;
  urlCorresponding?: string;
  urlOpen?: string;
  subNameOne?: string;
  title?: string;
  target?: string;
  isShow?: string;
}

interface Props {
  menuList: MenuItem[];
  loading?: boolean;
  menuConfig?: {
    name?: string;
    fontSize?: number;
    color?: string;
  };
}

interface Emits {
  (e: 'click', item: MenuItem): void;
  (e: 'menuChange', menu: MenuItem): void;
}

const currentCheck = ref<string | number | null>(null);
const menuDataList = ref<MenuItem[]>([]);

function checkMenuClick(item: MenuItem) {
  currentCheck.value = item.id;
  menuDataList.value = item.children || [];
  emit('menuChange', item);
}

function handleClick(item: MenuItem) {
  emit('click', item);
}

function getIconUrl(iconPath?: string): string {
  if (!iconPath) return '';

  // If it's already a complete URL
  if (iconPath.startsWith('http')) return iconPath;

  // Normalize path
  const normalizedPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;

  // Handle API prefix removal
  if (normalizedPath.startsWith('/api/upload/')) {
    return normalizedPath.replace('/api', '');
  }
  if (normalizedPath.startsWith('/api/userfiles/')) {
    return normalizedPath.replace('/api', '');
  }

  return normalizedPath;
}

watch(
  () => props.menuList,
  newList => {
    if (newList.length > 0 && newList[0]?.children?.length) {
      checkMenuClick(newList[0].children[0]);
    }
  },
  { immediate: true }
);

onMounted(() => {
  if (props.menuList.length > 0 && props.menuList[0]?.children?.length) {
    checkMenuClick(props.menuList[0].children[0]);
  }
});
</script>

<template>
  <div class="menu-commerce">
    <NSpin :show="loading">
      <template v-if="menuList.length > 0">
        <div v-for="item in menuList" :key="item.id" class="menu-category">
          <div v-if="item.children && item.children.length > 0">
            <div class="category-header">
              <span class="category-title">{{ item.name || item.menuName }}</span>
              <span v-if="item.subNameOne" class="category-subtitle">{{ item.subNameOne }}</span>
            </div>

            <div class="category-tabs">
              <NTag
                v-for="tag in item.children"
                :key="tag.id"
                :checked="currentCheck === tag.id"
                checkable
                @click="checkMenuClick(tag)"
              >
                {{ tag.name || tag.menuName || tag.title }}
                <span v-if="tag.children && tag.children.length > 0" class="tag-count">
                  ({{ tag.children.length }})
                </span>
              </NTag>
            </div>

            <NGrid :cols="5" :x-gap="16" :y-gap="16" class="menu-grid">
              <NGridItem
                v-for="menuItem in menuDataList"
                :key="menuItem.id"
                class="menu-card"
                @click="handleClick(menuItem)"
              >
                <div class="card-image">
                  <img
                    v-if="menuItem.structureValue"
                    :src="getIconUrl(menuItem.structureValue)"
                    :alt="menuItem.name"
                    loading="lazy"
                  />
                  <div v-else class="placeholder-image">
                    <NIcon aria-hidden="true"><i class="i-material-symbols:image-outline" /></NIcon>
                  </div>
                </div>
                <div class="card-info">
                  <div class="card-title">{{ menuItem.name || menuItem.menuName || menuItem.title }}</div>
                </div>
              </NGridItem>
            </NGrid>
          </div>
        </div>
      </template>
      <NEmpty v-else description="暂无菜单数据" />
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.menu-commerce {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 12px;
  margin: 0 auto;
  width: 100%;
  max-width: 1440px;
  overflow: auto;
}

.menu-category {
  margin-bottom: 24px;
}

.category-header {
  display: flex;
  align-items: center;
  margin-bottom: 14px;
}

.category-title {
  font-weight: 700;
  font-size: 18px;
  color: #333;
}

.category-subtitle {
  color: #a3a2a0;
  margin-left: 16px;
  font-size: 14px;
}

.category-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;

  :deep(.n-tag) {
    cursor: pointer;
    font-size: 14px;
    margin-bottom: 8px;
  }

  .tag-count {
    color: #f00;
    margin-left: 4px;
  }
}

.menu-grid {
  :deep(.n-grid-item) {
    width: 100%;
  }
}

.menu-card {
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }
}

.card-image {
  width: 100%;
  height: 180px;
  border-radius: 8px 8px 0 0;
  overflow: hidden;
  background: var(--hover-bg-color);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .placeholder-image {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 48px;
    color: #ccc;
  }
}

.card-info {
  padding: 8px;
  border: 1px solid #f3f3f3;
  border-top: none;
  border-radius: 0 0 8px 8px;
}

.card-title {
  font-size: 16px;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 44px;
}
</style>
