<script lang="ts" setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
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

// 20260110-陈伟华-用户信息（从旧tr的localStorage获取）
const userInfo = reactive({
  name: '',
  avatar: '',
  deptName: ''
});

// 20260110-陈伟华-从旧tr的localStorage获取用户信息
const loadUserInfo = () => {
  try {
    const userInfoStr = localStorage.getItem('pro__USER_INFO');
    if (userInfoStr) {
      const parsed = JSON.parse(userInfoStr);
      const data = parsed.value || parsed;
      if (data) {
        userInfo.name = data.name || '';
        // 20260110-陈伟华-处理头像URL，如果是相对路径需要添加域名
        let avatar = data.photo || '';
        if (avatar && avatar.startsWith('/')) {
          const protocol = window.location.protocol;
          const host = window.location.host;
          avatar = `${protocol}//${host}/api${avatar}`;
        }
        userInfo.avatar = avatar;
        userInfo.deptName = data.office?.name || data.deptName || '';
      }
    }
  } catch (e) {
    console.error('[LeftMenu] 获取用户信息失败:', e);
  }
};

// 20260110-陈伟华-退出登录
const handleLogout = () => {
  // 跳转到旧tr的登录页面
  const protocol = window.location.protocol;
  const host = window.location.host;
  window.location.href = `${protocol}//${host}/user/login`;
};

// 20260109-陈伟华-菜单数据（从后台获取）
const menuData = ref<MenuItem[]>([]);
const menuLoading = ref(false);

function isMenuExpanded(menuId: string | number) {
  return expandedMenus.value.includes(String(menuId));
}

function isMenuActive(menuId: string | number) {
  return activeMenuId.value === menuId;
}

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
  // 20260110-陈伟华-加载用户信息
  loadUserInfo();
});

const isCollapsed = computed(() => props.config.leftMenuConfig.defaultState === 'collapsed');
const searchKeyword = ref('');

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

// 菜单容器样式 - 使用配置的默认背景色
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

// 默认展开第一个菜单
const expandedMenus = ref<string[]>([]);
// 默认选中第一个菜单
const activeMenuId = ref('');
// 20260109-陈伟华-当前悬停的菜单ID（用于切换图标）
const hoveredMenuId = ref('');
// 默认选中第一个菜单的第三个子菜单项（与编辑器一致）
const activeSubMenuId = ref('');
const showPanel = ref(false);
const hoveredMenu = ref<MenuItem | null>(null);

// 20260109-陈伟华-初始化默认选中状态
const initDefaultSelection = () => {
  if (menuData.value.length > 0) {
    expandedMenus.value = [menuData.value[0]?.id || ''];
    activeMenuId.value = menuData.value[0]?.id || '';
    activeSubMenuId.value = menuData.value[0]?.children?.[2]?.id || menuData.value[0]?.children?.[0]?.id || '';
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

// 获取菜单图标
const getMenuIcon = (icon: string) => {
  const iconMap: Record<string, string> = {
    BarChart: '📊',
    Monitor: '📹',
    FileText: '📋',
    Store: '🏪',
    Users: '👥',
    Gift: '🎁',
    DollarSign: '💵',
    Settings: '⚙️'
  };
  return iconMap[icon] || '📁';
};

// 20260109-陈伟华-获取Font Awesome图标类名
const getIconClass = (icon: string): string => {
  if (!icon) return '';
  // 如果已经是完整的类名格式（包含fa-），直接返回
  if (
    icon.startsWith('fa-') ||
    icon.startsWith('fa ') ||
    icon.startsWith('fas ') ||
    icon.startsWith('far ') ||
    icon.startsWith('fab ')
  ) {
    // 确保没有fa前缀
    if (!icon.includes('fa ') && !icon.includes('fas ') && !icon.includes('far ') && !icon.includes('fab ')) {
      return `fa ${icon}`;
    }
    return icon;
  }
  // 否则添加fa fa-前缀
  return `fa fa-${icon}`;
};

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
  const menu = menuData.value.find(m => m.id === menuId);
  const isActive = activeMenuId.value === menuId;
  const hasChildren = menu?.children && menu.children.length > 0;
  const isExpanded = expandedMenus.value.includes(menuId);

  // 20260110-陈伟华-一级菜单样式配置
  const levelStyle = config.level1Style;

  // 20260110-陈伟华-背景样式：选中（无子菜单）或展开（有子菜单）时用选中背景，否则用默认背景
  const useSelectedStyle = (isActive && !hasChildren) || (hasChildren && isExpanded);
  let bgStyle = '';
  if (useSelectedStyle) {
    bgStyle = getBackgroundStyleStr(levelStyle?.selectedBackground, config.selectedBackground);
  } else {
    bgStyle = getBackgroundStyleStr(levelStyle?.defaultBackground, config.defaultBackground);
  }

  // 20260110-陈伟华-文字样式：选中或展开时用选中文字，否则用默认文字
  const textStyle = useSelectedStyle
    ? getTextStyleStr(levelStyle?.selectedTextStyle, config.selectedTextStyle)
    : getTextStyleStr(levelStyle?.defaultTextStyle, config.defaultTextStyle);

  const heightStyle = config.menuItemHeight.mode === 'custom' ? `height: ${config.menuItemHeight.value}px;` : '';

  // 20260110-陈伟华-选中指示条颜色（分级配置优先，只有无子菜单的选中项才显示）
  const indicatorColor = levelStyle?.indicatorColor || config.selectedIndicatorColor || '#007AFF';
  const indicatorStyle = isActive && !hasChildren ? `--indicator-color: ${indicatorColor};` : '';

  return bgStyle + textStyle + heightStyle + indicatorStyle;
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

  // 20260110-陈伟华-选中指示条颜色（分级配置优先）
  const indicatorColor = levelStyle?.indicatorColor || config.selectedIndicatorColor || '#007AFF';
  const indicatorStyle = isActive ? `--indicator-color: ${indicatorColor};` : '';

  return bgStyle + textStyle + indicatorStyle;
};

// 悬浮面板位置
const hoveredMenuTop = ref(0);

// 悬浮面板样式（跟随菜单项位置）
const hoverPanelStyle = computed(() => {
  const bgConfig = props.config.defaultBackground;
  let bgStyle = '';

  if (bgConfig?.mode === 'hidden') {
    bgStyle = 'background: transparent;';
  } else if (bgConfig?.type === 'gradient') {
    bgStyle = `background: ${bgConfig.color || '#ffffff'};`;
  } else {
    bgStyle = `background: ${bgConfig?.color || '#ffffff'};`;
  }

  return `top: ${hoveredMenuTop.value}px; ${bgStyle}`;
});

// 20260110-陈伟华-悬浮面板标题样式（使用一级菜单选中样式，分级配置优先）
const getHoverTitleStyle = () => {
  const levelStyle = props.config.level1Style;
  const levelText = levelStyle?.selectedTextStyle;
  const globalText = props.config.selectedTextStyle;
  // 20260110-陈伟华-分级配置mode=default时使用全局配置
  const textConfig = levelText?.mode === 'default' || !levelText ? globalText : levelText;
  if (textConfig?.mode === 'hidden') {
    return 'color: transparent;';
  }
  return `color: ${textConfig?.color || '#007AFF'}; font-size: ${textConfig?.fontSize || 14}px;`;
};

// 20260110-陈伟华-悬浮面板子菜单项样式（使用二级菜单样式，分级配置优先）
const getHoverSubItemStyle = (childId: string) => {
  const isActive = activeSubMenuId.value === childId;
  const config = props.config;
  const levelStyle = config.level2Style;

  // 20260110-陈伟华-文字样式（分级配置优先）
  const levelText = isActive ? levelStyle?.selectedTextStyle : levelStyle?.defaultTextStyle;
  const globalText = isActive ? config.selectedTextStyle : config.defaultTextStyle;
  const textConfig = levelText?.mode === 'default' || !levelText ? globalText : levelText;

  // 20260110-陈伟华-背景样式（分级配置优先）：选中用选中背景，否则用默认背景
  const levelBg = isActive ? levelStyle?.selectedBackground : levelStyle?.defaultBackground;
  const globalBg = isActive ? config.selectedBackground : config.defaultBackground;
  const bgConfig = levelBg?.mode === 'default' || !levelBg ? globalBg : levelBg;

  let style = '';

  // 20260110-陈伟华-文字样式
  if (textConfig?.mode === 'hidden') {
    style += 'color: transparent;';
  } else if (textConfig?.mode === 'custom') {
    style += `color: ${textConfig?.color || '#666'}; font-size: ${textConfig?.fontSize || 13}px;`;
  }

  // 20260110-陈伟华-背景样式
  if (bgConfig?.mode === 'hidden') {
    style += 'background: transparent;';
  } else if (bgConfig?.mode === 'custom') {
    if (bgConfig?.type === 'gradient') {
      const dir =
        bgConfig.gradientDirection === 'leftToRight'
          ? 'to right'
          : bgConfig.gradientDirection === 'rightToLeft'
            ? 'to left'
            : bgConfig.gradientDirection === 'topToBottom'
              ? 'to bottom'
              : 'to top';
      style += `background: linear-gradient(${dir}, ${bgConfig.gradientStart || '#fff'}, ${bgConfig.gradientEnd || '#fff'});`;
    } else {
      style += `background: ${bgConfig?.color || '#fff'};`;
    }
  }

  // 20260110-陈伟华-选中指示条颜色（分级配置优先）
  if (isActive) {
    const indicatorColor = levelStyle?.indicatorColor || config.selectedIndicatorColor || '#007AFF';
    style += `--indicator-color: ${indicatorColor};`;
  }

  return style;
};

// 点击菜单
const handleMenuClick = (menu: MenuItem, event?: MouseEvent) => {
  if (isCollapsed.value) {
    hoveredMenu.value = menu;
    showPanel.value = true;
    // 获取点击元素的位置
    if (event) {
      const target = event.currentTarget as HTMLElement;
      const rect = target.getBoundingClientRect();
      const parentRect = target.closest('.left-menu')?.getBoundingClientRect();
      if (parentRect) {
        hoveredMenuTop.value = rect.top - parentRect.top;
      }
    }
    return;
  }

  activeMenuId.value = menu.id;

  if (menu.children?.length) {
    const idx = expandedMenus.value.indexOf(menu.id);
    if (idx > -1) {
      // 收起当前菜单
      expandedMenus.value = [];
    } else {
      // 只展开当前菜单（收起其他菜单）
      expandedMenus.value = [menu.id];
    }
  } else {
    emit('menuClick', menu);
  }
};

// 点击子菜单
const handleSubMenuClick = (menu: MenuItem) => {
  activeSubMenuId.value = menu.id;
  showPanel.value = false;
  emit('menuClick', menu);
};
</script>

<template>
  <div class="left-menu" :class="{ collapsed: isCollapsed }" :style="menuContainerStyle">
    <!-- Logo区域 -->
    <div v-if="config.showLogo" class="menu-header">
      <div class="logo">
        <img v-if="config.logoUrl" :src="config.logoUrl" alt="logo" class="logo-img" :style="logoImgStyle" />
        <div v-else class="logo-placeholder" :style="logoPlaceholderStyle">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="white">
            <path
              d="M12 2C13.1 2 14 2.9 14 4C14 4.74 13.6 5.39 13 5.73V7H14C15.1 7 16 7.9 16 9V10H20V14H16V15C16 16.1 15.1 17 14 17H13V18.27C13.6 18.61 14 19.26 14 20C14 21.1 13.1 22 12 22C10.9 22 10 21.1 10 20C10 19.26 10.4 18.61 11 18.27V17H10C8.9 17 8 16.1 8 15V14H4V10H8V9C8 7.9 8.9 7 10 7H11V5.73C10.4 5.39 10 4.74 10 4C10 2.9 10.9 2 12 2Z"
            />
          </svg>
        </div>
        <!-- 20260109-陈伟华-优先使用logoText，如果是空则使用menuName -->
        <span v-if="!isCollapsed && logoDisplayText" class="logo-text" :style="logoTextStyle">
          {{ logoDisplayText }}
        </span>
      </div>
    </div>

    <!-- 用户头像区域 -->
    <div v-if="config.showAvatar && !isCollapsed" class="user-section">
      <div class="user-info">
        <div class="user-avatar">
          <img v-if="userInfo.avatar" :src="userInfo.avatar" alt="avatar" />
          <div v-else class="avatar-placeholder">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="white">
              <path
                d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z"
              />
            </svg>
          </div>
        </div>
        <div class="user-details">
          <div class="user-name">{{ userInfo.name || '用户' }}</div>
          <div class="user-dept">{{ userInfo.deptName || '' }}</div>
        </div>
        <div
          class="user-logout"
          title="退出登录"
          role="button"
          tabindex="0"
          @click="handleLogout"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
            <line x1="12" y1="2" x2="12" y2="12" />
          </svg>
        </div>
      </div>
    </div>

    <!-- 搜索框 -->
    <div v-if="config.showSearch && !isCollapsed" class="search-section">
      <div class="search-input">
        <input v-model="searchKeyword" type="text" placeholder="搜索" />
      </div>
    </div>

    <!-- 菜单列表 -->
    <div class="menu-list">
      <div
        v-for="menu in menuData"
        :key="menu.id"
        class="menu-item"
        :class="{ active: activeMenuId === menu.id, expanded: isMenuExpanded(menu.id) }"
      >
        <div
          class="menu-title"
          :style="getMenuItemStyle(menu.id)"
          role="button"
          tabindex="0"
          @click="handleMenuClick(menu, $event)"
          @mouseenter="hoveredMenuId = menu.id"
          @mouseleave="hoveredMenuId = ''"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <!-- 20260109-陈伟华-支持图片URL和Font Awesome图标，传递时切换选中图标 -->
          <template v-if="menu.icon && menu.icon.trim()">
            <img
              v-if="isImageUrl(menu.icon)"
              :src="hoveredMenuId === menu.id && menu.selectedIcon ? menu.selectedIcon : menu.icon"
              class="menu-icon-img"
              alt=""
            />
            <i v-else :class="getIconClass(menu.icon)" class="menu-icon-fa"></i>
          </template>
          <span v-if="!isCollapsed" class="menu-name">{{ menu.name }}</span>
          <span v-if="!isCollapsed && menu.children?.length" class="menu-arrow">
            <svg v-if="isMenuExpanded(menu.id)" width="12" height="12" viewBox="0 0 12 12">
              <path
                d="M2 8L6 4L10 8"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                fill="none"
              />
            </svg>
            <svg v-else width="12" height="12" viewBox="0 0 12 12">
              <path
                d="M2 4L6 8L10 4"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
                fill="none"
              />
            </svg>
          </span>
        </div>

        <!-- 子菜单 -->
        <div v-if="!isCollapsed && menu.children?.length && isMenuExpanded(menu.id)" class="submenu">
          <div
            v-for="child in menu.children"
            :key="child.id"
            class="submenu-item"
            :class="{ active: activeSubMenuId === child.id }"
            :style="getSubMenuItemStyle(child.id)"
            role="button"
            tabindex="0"
            @click="handleSubMenuClick(child)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <span class="submenu-name">{{ child.name }}</span>
            <span v-if="activeSubMenuId === child.id && child.children?.length" class="submenu-arrow">
              <svg width="8" height="12" viewBox="0 0 8 12">
                <path
                  d="M2 2L6 6L2 10"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  fill="none"
                />
              </svg>
            </span>
          </div>
        </div>
      </div>
    </div>

    <!-- 收起状态下的悬浮子菜单（跟随菜单项位置） -->
    <div
      v-if="isCollapsed && showPanel && hoveredMenu"
      class="hover-submenu"
      :style="hoverPanelStyle"
      @mouseenter="showPanel = true"
      @mouseleave="showPanel = false"
    >
      <div class="hover-menu-title" :style="getHoverTitleStyle()">{{ hoveredMenu.name }}</div>
      <div
        v-for="child in hoveredMenu.children"
        :key="child.id"
        class="hover-submenu-item"
        :class="{ active: activeSubMenuId === child.id }"
        :style="getHoverSubItemStyle(child.id)"
        role="button"
        tabindex="0"
        @click="handleSubMenuClick(child)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        {{ child.name }}
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.left-menu {
  width: 100%;
  height: 100%;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: visible;

  &.collapsed {
    width: 100%;
    overflow: visible;
  }
}

.menu-header {
  height: 56px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  border-bottom: 1px solid #f0f0f0;
}

/* 用户头像区域 */
.user-section {
  padding: 16px 14px;
  border-bottom: 1px solid #f0f0f0;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-avatar {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  background: #e8f4e8;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .avatar-placeholder {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #409eff;
  }
}

.user-details {
  flex: 1;
  min-width: 0;
}

.user-name {
  font-size: 14px;
  color: #333;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.user-dept {
  font-size: 12px;
  color: #999;
  margin-top: 4px;
}

.user-logout {
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #666;
  border-radius: 4px;

  &:hover {
    background: #f0f0f0;
    color: #333;
  }
}

/* 搜索框 */
.search-section {
  padding: 12px 14px;
  border-bottom: 1px solid #f0f0f0;
}

.search-input {
  input {
    width: 100%;
    height: 36px;
    padding: 0 12px;
    border: 1px solid #e0e0e0;
    border-radius: 4px;
    font-size: 14px;
    outline: none;
    background: #fff;

    &::placeholder {
      color: #bbb;
    }

    &:focus {
      border-color: #007aff;
    }
  }
}

.logo {
  display: flex;
  align-items: center;
  gap: 8px;
}

.logo-img {
  object-fit: contain;
}

.logo-placeholder {
  background: #007aff;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.logo-icon {
  color: #fff;
  font-size: 18px;
}

.menu-icon-box {
  width: 18px;
  height: 18px;
  background: #666;
  border-radius: 3px;
  margin-right: 10px;
  flex-shrink: 0;
}

/* 20260109-陈伟华-菜单图标图片样式 */
.menu-icon-img {
  width: 18px;
  height: 18px;
  margin-right: 10px;
  flex-shrink: 0;
  object-fit: contain;
  border-radius: 3px;
}

/* 20260109-陈伟华- Font Awesome图标样式 */
.menu-icon-fa {
  width: 18px;
  height: 18px;
  margin-right: 10px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #666;
}

/* 一级菜单不显示选中样式，图标保持默认颜色 */

.logo-text {
  /* 样式通过动态style 控制 */
  font-weight: bold;
}

.menu-list {
  padding: 8px 0;
}

/* 20260110-陈伟华-一级菜单选中样式 */
.menu-item.active > .menu-title {
  position: relative;

  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    width: 3px;
    height: 100%;
    background: var(--indicator-color, #007aff);
  }
}

.menu-title {
  display: flex;
  align-items: center;
  height: 44px;
  padding: 0 16px;
  cursor: pointer;
  transition: background 0.2s;
  position: relative;

  /* 20260110-陈伟华-hover时使用半透明遮罩，不覆盖动态背景 */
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
  flex: 1;
  font-size: 14px;
}

.menu-arrow {
  display: flex;
  align-items: center;
  color: #999;

  svg {
    display: block;
  }
}

.submenu {
  background: #fff;
}

.submenu-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 36px;
  padding: 0 16px 0 52px;
  cursor: pointer;
  font-size: 13px;
  color: #666;
  transition: all 0.2s;
  position: relative;

  /* 20260110-陈伟华-hover时使用半透明遮罩，不覆盖动态背景 */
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
  &.active::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    width: 3px;
    height: 100%;
    background: var(--indicator-color, #007aff);
  }
}

.submenu-arrow {
  display: flex;
  align-items: center;
  /* 使用父元素的颜色（根据选中文字颜色）*/
  color: inherit;

  svg {
    display: block;
  }
}

.hover-submenu {
  position: absolute;
  left: 100%;
  width: 180px;
  background: #fff;
  box-shadow: 2px 2px 12px rgba(0, 0, 0, 0.15);
  border-radius: 4px;
  padding: 8px 0;
  z-index: 1000;
}

.hover-menu-title {
  padding: 10px 16px;
  font-weight: bold;
  color: #007aff;
  border-bottom: 1px solid #e5e5e5;
  white-space: nowrap;
}

.hover-submenu-item {
  padding: 8px 16px;
  cursor: pointer;
  font-size: 13px;
  color: #666;
  white-space: nowrap;
  position: relative;

  /* 20260110-陈伟华-hover时使用半透明遮罩，不覆盖动态背景 */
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

  &.active {
    /* 20260110-陈伟华-选中样式通过动态style控制 */

    &::before {
      content: '';
      position: absolute;
      left: 0;
      top: 0;
      width: 3px;
      height: 100%;
      background: var(--indicator-color, #007aff);
    }
  }
}

.collapsed {
  .menu-title {
    justify-content: center;
    padding: 12px;
  }

  .menu-icon {
    margin-right: 0;
  }
}
</style>
