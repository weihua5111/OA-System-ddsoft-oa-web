/** * 电商菜单样式页面 * 路由: /menuAdmin/commerceMenu * 参考前端路由 menuAdmin/menuCommerce.vue 实现 */
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { NCarousel, NImage, NSpin, NTag } from 'naive-ui';
import { type MenuItem, fetchGetMenuByMenuType, fetchGetMenuTypeList } from '@/service/api/system/menu-admin';
import { resolveSafeUrl, safeOpenUrl } from '@/utils/safeUrl';
// 20260830-陈伟华-智能图标组件，支持三种图标类型统一渲染
import SmartIcon from '@/components/business/smart-icon/SmartIcon.vue';

defineOptions({
  name: 'CommerceMenu'
});

const route = useRoute();

// 加载状态
const spinning = ref(true);

// 菜单配置
const menuConfig = ref<any>({});

// 菜单列表
const menuList = ref<MenuItem[]>([]);

// 当前选中的菜单类型ID
const currentCheck = ref<string | number | null>(null);

// 当前选中菜单的子菜单数据
const menuDataList = ref<MenuItem[]>([]);

// 内部销毁标记
const _isDestroyed = ref(false);

/**
 * 获取图标URL
 */
function getIconUrl(iconPath: string): string {
  if (!iconPath) return '';

  // 如果已经是完整URL，直接返回
  if (iconPath.startsWith('http')) return iconPath;

  // 确保路径以 / 开头
  const normalizedPath = iconPath.startsWith('/') ? iconPath : `/${iconPath}`;

  // 特殊处理：去除 /api 前缀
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
 */
function optimizedRefactorMenuList(data: MenuItem[]): MenuItem[] {
  if (!Array.isArray(data) || data.length === 0) return [];

  const result: MenuItem[] = [];

  for (const item of data) {
    // 只处理可见菜单项（保持原 includes 语义：仅字符串 '1'、null、undefined 放行，数字 1 不放行）
    const isShow = item.isShow;
    const visible = isShow === '1' || isShow === null || isShow === undefined;
    if (!visible) continue;

    const menuItem: MenuItem = {
      key: item.id,
      value: item.id,
      id: item.id,
      name: item.name,
      subNameOne: item.subNameOne,
      structureValue: item.structureValue,
      href: item.href,
      urlType: item.urlType,
      urlCorresponding: item.urlCorresponding,
      urlOpen: item.urlOpen,
      popUpWidth: item.popUpWidth,
      popUpHeight: item.popUpHeight,
      title: item.title,
      target: item.target,
      children: []
    };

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
      fetchGetMenuTypeList({ id: menuId as string }),
      fetchGetMenuByMenuType(menuId as string, { parentId: 0, isShow: 1 })
    ]);

    // 处理配置数据
    if (configRes.data && configRes.data[0]) {
      menuConfig.value = configRes.data[0];
    }

    // 处理菜单数据
    if (menuRes.data) {
      const data = optimizedRefactorMenuList(menuRes.data.menuList ?? []);
      menuList.value = data;

      // 默认选中第一个
      const firstMenu = menuList.value[0];
      const firstChild = firstMenu?.children?.[0];
      if ((firstMenu?.children?.length ?? 0) > 0 && firstChild) {
        checkMenuClick(firstChild);
      }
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
 * 处理菜单类型切换
 */
function checkMenuClick(e: MenuItem) {
  currentCheck.value = e.id ?? null;
  menuDataList.value = e.children || [];
}

/**
 * 处理菜单点击
 */
async function handleClick(item: MenuItem) {
  // 根据urlType处理不同的打开方式

  if (item.href) {
    // 20261112-chenweihua：href 来自后台菜单配置，javascript:/data: 载荷点击即执行，三种打开方式统一过协议白名单
    if (item.urlOpen === 'newPage' || item.urlOpen === 'newPage') {
      if (!safeOpenUrl(item.href)) console.warn('链接不安全，已拦截', item.href);
    } else if (item.urlOpen === 'modalWindow') {
      // 弹窗模式，需要根据popUpWidth和popUpHeight计算
      const width = Number.parseInt(item.popUpWidth || '800');
      const height = Number.parseInt(item.popUpHeight || '600');
      const left = (window.screen.width - width) / 2;
      const top = (window.screen.height - height) / 2;
      const opened = safeOpenUrl(
        item.href,
        'popup',
        `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,scrollbars=yes,location=no,status=no`
      );
      if (!opened) console.warn('链接不安全，已拦截', item.href);
    } else {
      const safe = resolveSafeUrl(item.href);
      if (safe) window.location.href = safe;
      else console.warn('链接不安全，已拦截', item.href);
    }
  }
}

/**
 * 清理组件数据
 */
function cleanupData() {
  menuList.value = [];
  menuDataList.value = [];
  menuConfig.value = {};
  currentCheck.value = null;
}

// 轮播图片列表
const imageList = computed(() => {
  if (!menuConfig.value.imgList) return [];
  return menuConfig.value.imgList.split(',').filter((url: string) => url);
});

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
  <div class="commerce-menu">
    <NSpin :spinning="spinning">
      <!-- 菜单类型标签 -->
      <div class="menu-type-section">
        <template v-for="item in menuList" :key="item.id">
          <div v-if="item.children && item.children.length > 0" class="menu-type-group">
            <div class="menu-type-header">
              <span class="menu-type-name">{{ item.name }}</span>
              <span class="menu-type-sub">{{ item.subNameOne }}</span>
            </div>
            <div class="menu-type-tags">
              <NTag
                v-for="tag in item.children"
                :key="tag.id"
                :type="currentCheck === tag.id ? 'primary' : 'default'"
                :bordered="currentCheck !== tag.id"
                checkable
                @click="checkMenuClick(tag)"
              >
                {{ tag.name }}
                <span v-if="tag.children && tag.children.length > 0" style="color: #ff4d4f; margin-left: 4px">
                  ({{ tag.children.length }})
                </span>
              </NTag>
            </div>
          </div>
        </template>
      </div>

      <!-- 菜单卡片列表 -->
      <div v-if="menuDataList.length > 0" class="menu-grid">
        <div
          v-for="item in menuDataList"
          :key="item.id"
          class="menu-card"
          role="button"
          tabindex="0"
          @click="handleClick(item)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="menu-card-img">
            <SmartIcon :icon="item.structureValue" :fallback="item.name?.charAt(0) || '?'" />
          </div>
          <div class="menu-card-info">
            <div class="menu-card-title">{{ item.name }}</div>
            <div class="menu-card-desc">{{ item.subNameOne }}</div>
          </div>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-else class="empty-tip">暂无菜单数据</div>
    </NSpin>
  </div>
</template>

<style scoped>
.commerce-menu {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 12px;
  margin: 0 auto;
  min-height: calc(100vh - 120px);
  overflow: auto;
  position: relative;
}

.menu-type-section {
  margin-bottom: 16px;
}

.menu-type-group {
  margin-bottom: 16px;
}

.menu-type-header {
  margin-bottom: 12px;
}

.menu-type-name {
  font-weight: 700;
  font-size: 18px;
  margin-right: 16px;
}

.menu-type-sub {
  color: #a3a2a0;
}

.menu-type-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.menu-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 16px;
}

.menu-card {
  cursor: pointer;
  border-radius: 8px;
  overflow: hidden;
  background: rgb(var(--container-bg-color));
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.menu-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  transform: translateY(-2px);
}

.menu-card-img {
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
  background: var(--hover-bg-color);
}

.menu-card-img img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.menu-card-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: #fff;
  font-size: 48px;
  font-weight: bold;
}

.menu-card-info {
  padding: 12px;
}

.menu-card-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.menu-card-desc {
  font-size: 12px;
  color: var(--text-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.empty-tip {
  text-align: center;
  color: var(--text-3);
  padding: 40px;
}

@media (max-width: 1200px) {
  .menu-grid {
    grid-template-columns: repeat(4, 1fr);
  }
}

@media (max-width: 768px) {
  .menu-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
</style>
