<script lang="ts" setup>
import { computed, onMounted, ref, watch } from 'vue';
import { fetchGetMenuByMenuType } from '@/service/api/system/menu-admin';
import type { MenuBackgroundStyle, MenuConfig, MenuItem, MenuTextStyle } from '@/views/design/types/businessContainer';
import { MenuLevelStyle } from '@/views/design/types/businessContainer';
// 20260109-陈伟华-导入菜单API
import { buildAdminMenuTree, extractAdminMenuList } from '@/views/design/utils/menuAdminTree';

const props = defineProps<{
  config: MenuConfig;
}>();

const emit = defineEmits<{
  (e: 'menuClick', menu: MenuItem): void;
  (e: 'menuLoaded', menus: MenuItem[]): void;
}>();

// 20260109-陈伟华-菜单数据（从后台获取）
const menuData = ref<MenuItem[]>([]);
const menuLoading = ref(false);

// 20260914-chenweihua-与 menu-admin 同源加载菜单树
const loadMenuData = async () => {
  const menuId = props.config.menuId;
  if (!menuId) {
    menuData.value = [];
    return;
  }

  menuLoading.value = true;
  try {
    const res: any = await fetchGetMenuByMenuType(String(menuId));
    const list = extractAdminMenuList(res?.data ?? res);
    const tree = buildAdminMenuTree(list);
    menuData.value = transformMenuData(tree);
    emit('menuLoaded', menuData.value);
  } catch (err) {
    console.error('加载菜单数据异常', err);
    menuData.value = [];
  } finally {
    menuLoading.value = false;
  }
};

// 20260109-陈伟华-判断是否为有效的图片URL
const isImageUrl = (icon: string): boolean => {
  if (!icon) return false;
  const lowerIcon = icon.toLowerCase();
  return (
    lowerIcon.startsWith('http://') ||
    lowerIcon.startsWith('https://') ||
    lowerIcon.startsWith('/') ||
    lowerIcon.startsWith('./') ||
    lowerIcon.endsWith('.png') ||
    lowerIcon.endsWith('.jpg') ||
    lowerIcon.endsWith('.jpeg') ||
    lowerIcon.endsWith('.gif') ||
    lowerIcon.endsWith('.svg') ||
    lowerIcon.endsWith('.webp') ||
    lowerIcon.endsWith('.ico')
  );
};

// 20260109-陈伟华-转换后台菜单数据格式
// 参考旧tr项目的refactorMenuList函数实现
const transformMenuData = (data: any[]): MenuItem[] => {
  if (!Array.isArray(data)) return [];

  const result: MenuItem[] = [];
  data.forEach((item: any) => {
    // 20260914-chenweihua-兼容 isShow 为数字 1 / 字符串 '1'
    const show = item.isShow;
    const visible = show === undefined || show === null || show === '' || String(show) === '1' || Number(show) === 1;
    if (visible) {
      // 20260109-陈伟华-图标处理：根据structure字段决定是否显示图标
      // structure: 0=文字（不显示图标） 1=图片, 2=图片和文字
      // 如果structure为0则不显示图标，其他情况（1/null/undefined）都显示
      let iconValue = '';
      let selectedIconValue = '';
      const structure = item.structure;

      // 20260109-陈伟华-如果structure为'0'则不显示图标
      const hideIcon = structure === 0 || structure === '0';

      if (!hideIcon) {
        // 20260109-陈伟华-处理默认图标structureValue
        if (item.structureValue) {
          const sv = item.structureValue;
          if (typeof sv === 'string' && sv.trim()) {
            let url = sv.trim();
            // 20260109-陈伟华-以开头的相对路径需要添加api前缀
            if (url.startsWith('/') && !url.startsWith('/api')) {
              url = `/api${url}`;
            }
            iconValue = url;
          }
        }

        // 20260109-陈伟华-处理选中图标selectedIcon
        if (item.selectedIcon) {
          const si = item.selectedIcon;
          if (typeof si === 'string' && si.trim()) {
            let url = si.trim();
            // 20260109-陈伟华-以开头的相对路径需要添加api前缀
            if (url.startsWith('/') && !url.startsWith('/api')) {
              url = `/api${url}`;
            }
            selectedIconValue = url;
          }
        }

        // 20260109-陈伟华-如果没有structureValue，使用icon字段（Font Awesome图标）
        if (!iconValue && item.icon) {
          const rawIcon = item.icon;
          if (rawIcon !== null && rawIcon !== undefined && rawIcon !== '') {
            const iconStr = String(rawIcon).replace(/\s+/g, '').toLowerCase();
            const invalidValues = ['null', 'undefined', 'none', 'empty', ''];
            if (iconStr && !invalidValues.includes(iconStr)) {
              iconValue = String(rawIcon).trim();
            }
          }
        }
      }

      result.push({
        id: String(item.idStr || item.id || ''),
        name: item.name || '',
        icon: iconValue,
        selectedIcon: selectedIconValue,
        url: item.href || item.url || item.urlCorresponding || '',
        children: item.children ? transformMenuData(item.children) : undefined
      });
    }
  });
  return result;
};

// 20260109-陈伟华-监听menuId变化，重新加载菜单数据
watch(
  () => props.config.menuId,
  () => {
    loadMenuData();
  },
  { immediate: false }
);

onMounted(() => {
  loadMenuData();
});

const activeMenuId = ref('');
const activeSubMenuId = ref('');
const hoveredMenuId = ref<string | null>(null);
const hoveredMenu = ref<MenuItem | null>(null);
const menuItemRefs = ref<Record<string, any>>({});
const dropdownPosition = ref({ top: 0, left: 0 });

// 20260109-陈伟华-初始化默认选中状态
const initDefaultSelection = () => {
  if (menuData.value.length > 0) {
    activeMenuId.value = menuData.value[0]?.id || '';
  }
};

// 20260109-陈伟华-监听菜单数据变化，重新初始化选中状态
watch(
  menuData,
  () => {
    initDefaultSelection();
  },
  { immediate: true }
);

// 应用窗口状态
const appModalVisible = ref(false);

// 应用图标样式
const appIconStyle = computed(() => {
  const color = props.config.leftMenuConfig?.appIconColor || '#666666';
  return `color: ${color};`;
});

// 应用 URL
const appUrl = computed(() => {
  return props.config.leftMenuConfig?.appUrl || '';
});

// 应用窗口样式
const appModalStyle = computed(() => {
  const windowSize = props.config.leftMenuConfig?.windowSize;
  if (windowSize?.mode === 'custom') {
    const width = windowSize.width || 800;
    const height = windowSize.height || 600;
    const widthUnit = windowSize.widthUnit || 'px';
    const heightUnit = windowSize.heightUnit || 'px';
    return `width: ${width}${widthUnit}; height: ${height}${heightUnit};`;
  }
  // 默认尺寸
  return 'width: 80vw; height: 80vh;';
});

// 打开应用窗口
const openAppModal = () => {
  appModalVisible.value = true;
};

// 关闭应用窗口
const closeAppModal = () => {
  appModalVisible.value = false;
};

// 下拉菜单样式
const dropdownStyle = computed(() => {
  return `top: ${dropdownPosition.value.top}px; left: ${dropdownPosition.value.left}px;`;
});

// 菜单容器样式（使用默认背景配置）
const menuContainerStyle = computed(() => {
  const bgConfig = props.config.defaultBackground;
  let bgStyle = '';

  if (bgConfig?.mode === 'hidden') {
    bgStyle = 'background: transparent;';
  } else if (bgConfig?.type === 'gradient') {
    const dir =
      bgConfig.gradientDirection === 'leftToRight'
        ? 'to right'
        : bgConfig.gradientDirection === 'rightToLeft'
          ? 'to left'
          : bgConfig.gradientDirection === 'topToBottom'
            ? 'to bottom'
            : 'to top';
    bgStyle = `background: linear-gradient(${dir}, ${bgConfig.gradientStart || '#fff'}, ${bgConfig.gradientEnd || '#fff'});`;
  } else {
    bgStyle = `background: ${bgConfig?.color || '#ffffff'};`;
  }

  return bgStyle;
});

// Logo 图片样式
const logoImgStyle = computed(() => {
  const width = props.config.logoWidth || 28;
  const height = props.config.logoHeight || 28;
  return `width: ${width}px; height: ${height}px;`;
});

// Logo 占位符样式
const logoPlaceholderStyle = computed(() => {
  const width = props.config.logoWidth || 28;
  const height = props.config.logoHeight || 28;
  return `width: ${width}px; height: ${height}px;`;
});

// Logo 文字样式
const logoTextStyle = computed(() => {
  const color = props.config.logoTextColor || '#007AFF';
  const size = props.config.logoTextSize || 16;
  return `color: ${color}; font-size: ${size}px;`;
});

// 20260109-陈伟华-Logo显示文字（优先使用logoText，如果是空则使用menuName）
const logoDisplayText = computed(() => {
  return props.config.logoText || props.config.menuName || '';
});

// 20260110-陈伟华-获取背景样式字符串（支持分级配置优先，mode=default时使用全局配置）
const getBackgroundStyleStr = (
  levelBg: MenuBackgroundStyle | undefined,
  globalBg: MenuBackgroundStyle | undefined
): string => {
  // 20260110-陈伟华-分级配置mode=default时使用全局配置，否则使用分级配置
  const bgConfig = levelBg?.mode === 'default' || !levelBg ? globalBg : levelBg;
  if (!bgConfig) return '';
  if (bgConfig.mode === 'hidden') {
    return 'background: transparent;';
  } else if (bgConfig.mode === 'custom') {
    if (bgConfig.type === 'gradient') {
      const dir =
        bgConfig.gradientDirection === 'leftToRight'
          ? 'to right'
          : bgConfig.gradientDirection === 'rightToLeft'
            ? 'to left'
            : bgConfig.gradientDirection === 'topToBottom'
              ? 'to bottom'
              : 'to top';
      return `background: linear-gradient(${dir}, ${bgConfig.gradientStart}, ${bgConfig.gradientEnd});`;
    }
    return `background: ${bgConfig.color};`;
  }
  return '';
};

// 20260110-陈伟华-获取文字样式字符串（支持分级配置优先，mode=default时使用全局配置）
const getTextStyleStr = (levelText: MenuTextStyle | undefined, globalText: MenuTextStyle | undefined): string => {
  // 20260110-陈伟华-分级配置mode=default时使用全局配置，否则使用分级配置
  const textConfig = levelText?.mode === 'default' || !levelText ? globalText : levelText;
  if (!textConfig) return '';
  if (textConfig.mode === 'hidden') {
    return 'color: transparent;';
  } else if (textConfig.mode === 'custom') {
    return `color: ${textConfig.color}; font-size: ${textConfig.fontSize}px;`;
  }
  return '';
};

// 20260110-陈伟华-获取菜单项样式（分级配置优先，mode=default时使用全局配置）
const getMenuItemStyle = (menuId: string) => {
  const config = props.config;
  const isActive = activeMenuId.value === menuId;

  // 20260110-陈伟华-一级菜单样式配置
  const levelStyle = config.level1Style;

  // 20260110-陈伟华-文字样式
  const textStyle = getTextStyleStr(levelStyle?.defaultTextStyle, config.defaultTextStyle);

  // 20260110-陈伟华-背景样式（顶部菜单一级也需要背景）
  const bgStyle = getBackgroundStyleStr(levelStyle?.defaultBackground, config.defaultBackground);

  return textStyle + bgStyle;
};

// 获取箭头样式（一级菜单使用默认颜色）
const getArrowStyle = (menuId: string) => {
  return `color: #999999;`;
};

// 20260110-陈伟华-获取子菜单项样式（分级配置优先，mode=default时使用全局配置）
const getSubMenuItemStyle = (menuId: string) => {
  const isActive = activeSubMenuId.value === menuId;
  const config = props.config;

  // 20260110-陈伟华-二级菜单样式配置
  const levelStyle = config.level2Style;

  // 20260110-陈伟华-背景样式：选中时用选中背景，否则用默认背景
  let bgStyle = '';
  if (isActive) {
    bgStyle = getBackgroundStyleStr(levelStyle?.selectedBackground, config.selectedBackground);
  } else {
    // 20260110-陈伟华-未选中时应使用默认背景
    bgStyle = getBackgroundStyleStr(levelStyle?.defaultBackground, config.defaultBackground);
  }

  // 20260110-陈伟华-文字样式：选中时用选中文字，否则用默认文字
  const textStyle = isActive
    ? getTextStyleStr(levelStyle?.selectedTextStyle, config.selectedTextStyle)
    : getTextStyleStr(levelStyle?.defaultTextStyle, config.defaultTextStyle);

  // 顶部菜单下拉项使用菜单项高度配置
  const heightStyle = config.menuItemHeight.mode === 'custom' ? `height: ${config.menuItemHeight.value}px;` : '';

  return bgStyle + textStyle + heightStyle;
};

// 点击菜单
const handleMenuClick = (menu: MenuItem) => {
  activeMenuId.value = menu.id;
  if (!menu.children?.length) {
    emit('menuClick', menu);
  }
};

// 鼠标进入菜单
const handleMenuEnter = (menu: MenuItem, event: MouseEvent) => {
  if (menu.children?.length) {
    hoveredMenuId.value = menu.id;
  }
};

// 鼠标离开菜单
const handleMenuLeave = () => {
  hoveredMenuId.value = null;
};

// 点击子菜单
const handleSubMenuClick = (menu: MenuItem) => {
  activeSubMenuId.value = menu.id;
  hoveredMenuId.value = null;
  emit('menuClick', menu);
};
</script>

<template>
  <div class="top-menu" :style="menuContainerStyle">
    <!-- 应用图标（九宫格） 在Logo 左边 -->
    <div
      v-if="config.leftMenuConfig?.showApp"
      class="app-grid-icon"
      :style="appIconStyle"
      title="应用"
      role="button"
      tabindex="0"
      @click="openAppModal"
      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
        <circle cx="4" cy="4" r="1.5" />
        <circle cx="10" cy="4" r="1.5" />
        <circle cx="16" cy="4" r="1.5" />
        <circle cx="4" cy="10" r="1.5" />
        <circle cx="10" cy="10" r="1.5" />
        <circle cx="16" cy="10" r="1.5" />
        <circle cx="4" cy="16" r="1.5" />
        <circle cx="10" cy="16" r="1.5" />
        <circle cx="16" cy="16" r="1.5" />
      </svg>
    </div>

    <!-- Logo区域 -->
    <div v-if="config.showLogo" class="logo-area">
      <img v-if="config.logoUrl" :src="config.logoUrl" alt="logo" class="logo-img" :style="logoImgStyle" />
      <div v-else class="logo-placeholder" :style="logoPlaceholderStyle">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
          <path
            d="M12 2C13.1 2 14 2.9 14 4C14 4.74 13.6 5.39 13 5.73V7H14C15.1 7 16 7.9 16 9V10H20V14H16V15C16 16.1 15.1 17 14 17H13V18.27C13.6 18.61 14 19.26 14 20C14 21.1 13.1 22 12 22C10.9 22 10 21.1 10 20C10 19.26 10.4 18.61 11 18.27V17H10C8.9 17 8 16.1 8 15V14H4V10H8V9C8 7.9 8.9 7 10 7H11V5.73C10.4 5.39 10 4.74 10 4C10 2.9 10.9 2 12 2Z"
          />
        </svg>
      </div>
      <!-- 20260109-陈伟华-优先使用logoText，如果是空则使用menuName -->
      <span v-if="logoDisplayText" class="logo-text" :style="logoTextStyle">{{ logoDisplayText }}</span>
    </div>

    <!-- 菜单栏 -->
    <div class="menu-items" :class="{ 'center-align': config.menuAlign === 'center' }">
      <div
        v-for="menu in menuData"
        :key="menu.id"
        class="menu-item"
        :class="{ active: activeMenuId === menu.id }"
        role="button"
        tabindex="0"
        @click="handleMenuClick(menu)"
        @mouseenter="handleMenuEnter(menu, $event)"
        @mouseleave="handleMenuLeave"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <span class="menu-name" :style="getMenuItemStyle(menu.id)">{{ menu.name }}</span>
        <span v-if="menu.children?.length" class="menu-arrow" :style="getArrowStyle(menu.id)">
          <svg width="10" height="10" viewBox="0 0 10 10">
            <path
              d="M2 3L5 7L8 3"
              stroke="currentColor"
              stroke-width="1.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              fill="none"
            />
          </svg>
        </span>

        <!-- 下拉子菜单 -->
        <div v-if="menu.children?.length && hoveredMenuId === menu.id" class="dropdown-menu">
          <div
            v-for="child in menu.children"
            :key="child.id"
            class="dropdown-item"
            :class="{ active: activeSubMenuId === child.id }"
            :style="getSubMenuItemStyle(child.id)"
            role="button"
            tabindex="0"
            @click.stop="handleSubMenuClick(child)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            {{ child.name }}
          </div>
        </div>
      </div>
    </div>

    <!-- 搜索框 -->
    <div v-if="config.showSearch" class="search-box">
      <input type="text" placeholder="搜索" class="search-input" />
      <span class="search-icon">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <circle cx="6" cy="6" r="4.5" stroke="currentColor" stroke-width="1.5" />
          <path d="M10 10L13 13" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
      </span>
    </div>

    <!-- 用户头像 -->
    <div v-if="config.showAvatar" class="user-avatar">
      <span class="avatar-icon">A</span>
    </div>

    <!-- 应用窗口 -->
    <Teleport to="body">
      <div
        v-if="appModalVisible"
        class="app-modal-overlay"
        role="button"
        tabindex="0"
        @click="closeAppModal"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="app-modal-content" :style="appModalStyle" @click.stop>
          <div class="app-modal-header">
            <span class="app-modal-title">应用</span>
            <span
              class="app-modal-close"
              role="button"
              tabindex="0"
              @click="closeAppModal"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              ×
            </span>
          </div>
          <iframe v-if="appUrl" :src="appUrl" class="app-modal-iframe"></iframe>
          <div v-else class="app-modal-empty">请配置应用URL</div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style lang="scss" scoped>
.top-menu {
  display: flex;
  align-items: center;
  height: 100%;
  background: #fff;
  padding: 0 16px;
}

.logo-area {
  display: flex;
  align-items: center;
  margin-right: 24px;
}

.logo-img {
  object-fit: contain;
  margin-right: 8px;
}

.logo-placeholder {
  background: #007aff;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 8px;
}

.logo-text {
  font-weight: bold;
  white-space: nowrap;
}

.menu-items {
  display: flex;
  align-items: stretch;
  flex: 1;
  height: 100%;

  // 居中对齐时的样式
  &.center-align {
    justify-content: center;
  }
}

.menu-item {
  position: relative;
  display: flex;
  align-items: center;
  padding: 0 12px;
  cursor: pointer;

  /* 20260110-陈伟华- hover时使用半透明遮罩，不覆盖动态背景 */
  &:hover::after {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.03);
    pointer-events: none;
  }
}

.menu-name {
  font-size: 14px;
}

.menu-arrow {
  display: flex;
  align-items: center;
  margin-left: 4px;

  svg {
    display: block;
  }
}

.dropdown-menu {
  position: absolute;
  top: 100%;
  left: 0;
  min-width: 140px;
  background: #fff;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
  border-radius: 4px;
  padding: 8px 0;
  z-index: 99999;
}

.dropdown-item {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 16px;
  height: 36px;
  font-size: 13px;
  cursor: pointer;
  text-align: center;
  color: #666;
  white-space: nowrap;
  position: relative;

  /* 20260110-陈伟华- hover时使用半透明遮罩，不覆盖动态背景 */
  &:hover::after {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.03);
    pointer-events: none;
  }

  /* 选中样式通过动态style 控制 */
}

.search-box {
  display: flex;
  align-items: center;
  margin-left: 20px;
  border: 1px solid #ddd;
  border-radius: 16px;
  padding: 0 12px;
  height: 28px;
}

.search-input {
  border: none;
  outline: none;
  width: 180px;
  font-size: 13px;

  &::placeholder {
    color: #999;
  }
}

.search-icon {
  display: flex;
  align-items: center;
  color: #999;
  cursor: pointer;

  svg {
    display: block;
  }
}

.user-avatar {
  margin-left: 16px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #f0f0f0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.avatar-icon {
  font-size: 18px;
}

// 应用图标样式
.app-grid-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  margin-right: 12px;
  cursor: pointer;
  color: #666;
  border-radius: 4px;
  transition: all 0.2s;

  &:hover {
    background: #f0f0f0;
    color: #333;
  }

  svg {
    display: block;
  }
}
</style>

<!-- 应用窗口样式（非 scoped，因为 Teleport 到body）-->
<style lang="scss">
.app-modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 99999;
}

.app-modal-content {
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-width: 95vw;
  max-height: 95vh;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}

.app-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  background: #f5f5f5;
  border-bottom: 1px solid #e0e0e0;
}

.app-modal-title {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.app-modal-close {
  width: 24px;
  height: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 18px;
  color: #666;
  border-radius: 4px;

  &:hover {
    background: #e0e0e0;
    color: #333;
  }
}

.app-modal-iframe {
  flex: 1;
  width: 100%;
  border: none;
}

.app-modal-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
  font-size: 14px;
}
</style>
