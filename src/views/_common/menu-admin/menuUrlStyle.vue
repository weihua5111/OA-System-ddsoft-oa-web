/**
 * URL样式配置页面
 * 用于配置菜单的URL样式预览和参数设置
 * 参考前端菜单Admin/menuUrlStyle.vue 实现
 */
<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { useRoute } from 'vue-router';
import { NSpin } from 'naive-ui';

import MenuStyle from './components/menuStyle.vue';
import { fetchGetMenuTypeList, fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';

defineOptions({
  name: 'MenuUrlStylePage'
});

const route = useRoute();

// 加载状态
const spinning = ref(true);

// 菜单配置
const menuConfig = ref<any>({});

// 菜单列表
const menuList = ref<any[]>([]);

// 样式CSS
const styleCss = computed(() => route.query.style as string || '');

// 内部组件销毁优化标记
const _isDestroyed = ref(false);

/**
 * 获取图标URL
 * 处理路径格式兼容问题
 */
function getIconUrl(iconPath: string): string {
  if (!iconPath) return '';
  
  // 如果已经是完整URL，直接返回
  if (iconPath.startsWith('http')) return iconPath;
  
  // 确保路径以/开头
  let normalizedPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;
  
  // 特殊处理：去除/api 前缀
  if (normalizedPath.startsWith('/api/upload/')) {
    return normalizedPath.replace('/api', '');
  }
  if (normalizedPath.startsWith('/api/userfiles/')) {
    return normalizedPath.replace('/api', '');
  }
  
  return normalizedPath;
}

/**
 * 优化的菜单列表重构函数
 * 只处理可见菜单，减少不必要的递归和内存占用
 */
function optimizedRefactorMenuList(data: any[]): any[] {
  if (!Array.isArray(data) || data.length === 0) return [];
  
  const result: any[] = [];
  const len = data.length;
  
  for (let i = 0; i < len; i++) {
    const item = data[i];
    
    // 只处理可见菜单项
    if (!['1', null, undefined].includes(item.isShow)) continue;
    
    // 只提取必要字段，避免复制整个对象
    const menuItem: any = {
      key: item.id,
      value: item.id,
      id: item.id,
      name: item.name,
      href: item.href,
      urlType: item.urlType,
      urlCorresponding: item.urlCorresponding,
      urlOpen: item.urlOpen,
      target: item.target,
      structureValue: item.structureValue,
      subNameOne: item.subNameOne,
      children: []
    };
    
    // 递归处理子菜单
    if (item.children && item.children.length > 0) {
      menuItem.children = optimizedRefactorMenuList(item.children);
    }
    
    result.push(menuItem);
  }
  
  return result;
}

/**
 * 并行加载菜单配置和菜单数据
 */
async function loadMenuData() {
  const menuId = route.query.menuId;
  if (!menuId) {
    spinning.value = false;
    return;
  }

  try {
    const [configRes, menuRes] = await Promise.all([
      fetchGetMenuTypeList(),
      fetchGetMenuByMenuType(menuId as string)
    ]);

    // 处理配置数据
    if (configRes.data && configRes.data.length > 0) {
      const config = configRes.data.find((item: any) => item.id == menuId);
      if (config) {
        menuConfig.value = config;
      }
    }

    // 处理菜单数据
    if (menuRes.data) {
      menuList.value = optimizedRefactorMenuList(menuRes.data);
    }
  } catch (error) {
    console.error('菜单加载失败:', error);
  } finally {
    if (!_isDestroyed.value) {
      spinning.value = false;
    }
  }
}

/**
 * 处理菜单点击
 */
function handleMenuClick(data: any) {
  console.log('菜单点击:', data);
  // 实际应该打开链接
  if (data.href) {
    window.open(data.href, data.urlOpen === 'newPage' ? '_blank' : '_self');
  }
}

/**
 * 清理组件数据
 */
function cleanupData() {
  menuList.value = [];
  menuConfig.value = {};
}

// 加载数据
onMounted(() => {
  _isDestroyed.value = false;
  loadMenuData();
});

// 组件销毁时清理数据
onBeforeUnmount(() => {
  _isDestroyed.value = true;
  cleanupData();
});
</script>

<template>
  <div class="menu-url-style">
    <NSpin :spinning="spinning">
      <MenuStyle
        :more-css="styleCss"
        :menu-config="menuConfig"
        :menu-data="menuList"
        @check-menu-click="handleMenuClick"
      />
    </NSpin>
  </div>
</template>

<style scoped>
.menu-url-style {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 12px;
  overflow: auto;
  position: relative;
  min-height: calc(100vh - 120px);
}
</style>
