<script setup lang="ts">
// 20261115-mavis：对外采购网站顶栏（文字 Logo、主导航、全局搜索、身份切换器、登录/注册与退出）。
// 依赖：vue-router（导航与登录/退出跳转）、demo/identity.ts（当前身份与访客判定）、PqRoleSwitcher。
// 被依赖：PqSiteShell。
// 约束：站内跳转一律用 RouterLink / useRouter，不写 <a href>；
// 配色走 --pv-* 变量别名，随 OA 明暗与主色联动。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ROLE_LABEL, ROLE_LANDING, currentIdentity, switchIdentity } from '../../demo/identity';
// 20261117-chenweihua：绑定菜单生效于顶部导航，配置来自「招采首页栏目配置」（与首页共用同一份单例数据）
import { loadProcurementHomeData, procurementConfig } from '../site/home/procurementHomeStore';
import PqRoleSwitcher from './PqRoleSwitcher.vue';

const props = withDefaults(
  defineProps<{
    brandName?: string;
    brandSubtitle?: string;
    showSearch?: boolean;
    showRoleSwitcher?: boolean;
  }>(),
  {
    brandName: '采购门户',
    brandSubtitle: 'Procurement Portal',
    // 20261115-mavis：导航对齐参考门户的 10 个分类后顶栏空间紧张，全局搜索改由首页 Hero 与公告页自带搜索承担
    showSearch: false,
    showRoleSwitcher: true
  }
);

const emit = defineEmits<{
  search: [keyword: string];
  logout: [];
}>();

interface NavItem {
  label: string;
  path: string;
  /** 带 query 的分类入口（公告按类型直达），高亮需同时匹配 path 与 type */
  query?: Record<string, string>;
  /** 外链标记（20261117-chenweihua）：绑定菜单里的 http 地址用 <a> 新窗口打开 */
  external?: boolean;
}

// 20261115-mavis：对齐参考门户导航分类。商城复用既有伙伴门户（目录/订单/培训能力不重复建设）；
// 数据看板为本站既有能力，保留入口。
const navItems: NavItem[] = [
  { label: '首页', path: '/procurement' },
  { label: '招标采购公告', path: '/procurement/notices', query: { type: 'tender' } },
  { label: '比价公告', path: '/procurement/notices', query: { type: 'comparison' } },
  { label: '竞价出售公告', path: '/procurement/notices', query: { type: 'sale' } },
  { label: '中标公告', path: '/procurement/results' },
  { label: '商城', path: '/partner/partner-portal' },
  { label: '办事指南', path: '/procurement/rules' },
  { label: '投诉建议', path: '/procurement/feedback' },
  { label: '联系我们', path: '/procurement/contact' },
  { label: '数据看板', path: '/procurement/dashboard' }
];

// 20261117-chenweihua：顶部导航 = 配置页「绑定菜单」驱动。
// 未绑定任何菜单时保持上面 10 项默认导航；绑定后「首页」保留最左，绑定菜单按选择顺序排在其右（替换其余静态项）。
// 菜单地址带 ?query 时拆成 path+query 交给 RouterLink，保证站内跳转与高亮口径与静态项一致。
const navLinks = computed<NavItem[]>(() => {
  const bound = procurementConfig.value.boundMenus;
  if (!bound.length) return navItems;
  return [
    navItems[0],
    ...bound.map(m => {
      // http(s) 外链：原样交给 <a> 新窗口打开，不做站内路由解析
      if (/^https?:\/\//i.test(m.path)) return { label: m.menuName, path: m.path, external: true };
      const [path, search = ''] = m.path.split('?');
      const query: Record<string, string> = {};
      new URLSearchParams(search).forEach((v, k) => {
        query[k] = v;
      });
      return { label: m.menuName, path, query: Object.keys(query).length ? query : undefined };
    })
  ];
});

const route = useRoute();
const router = useRouter();
const keyword = ref('');
const drawerVisible = ref(false);
const scrolled = ref(false);

const isGuest = computed(() => currentIdentity.value === 'guest');
const roleLabel = computed(() => ROLE_LABEL[currentIdentity.value]);

/** 工具条「我的消息」：访客去登录，已登录去当前身份的工作台落点 */
const messageLink = computed(() => (isGuest.value ? '/procurement/login' : ROLE_LANDING[currentIdentity.value]));

/** 首页是顶级路径前缀，逐段比较会把所有子页都点亮，故单独按全等判定；带 query 的分类入口需同时匹配 type */
function isActive(item: NavItem): boolean {
  if (item.path === '/procurement') return route.path === '/procurement';
  if (item.query) return route.path === item.path && route.query.type === item.query.type;
  return route.path === item.path || route.path.startsWith(`${item.path}/`);
}

function navTo(item: NavItem): { path: string; query?: Record<string, string> } | string {
  return item.query ? { path: item.path, query: item.query } : item.path;
}

function onSearch(): void {
  emit('search', keyword.value.trim());
}

function onKeywordUpdate(value: string): void {
  keyword.value = value;
}

function onDrawerUpdate(value: boolean): void {
  drawerVisible.value = value;
}

function closeDrawer(): void {
  drawerVisible.value = false;
}

function openDrawer(): void {
  drawerVisible.value = true;
}

function goLogin(): void {
  router.push('/procurement/login');
}

function goRegister(): void {
  router.push('/procurement/register');
}

/** 演示态「退出」= 退回访客身份，落点由 switchIdentity 统一处理 */
function logout(): void {
  switchIdentity('guest');
  emit('logout');
}

/** 20261115-mavis：对外站滚动容器是 .pq-site（外壳自管滚动，window 不滚），阴影判定改读容器 scrollTop */
function scrollContainer(): HTMLElement | null {
  return document.querySelector('.pq-site');
}

function onScroll(): void {
  const el = scrollContainer();
  scrolled.value = (el ? el.scrollTop : window.scrollY) > 8;
}

onMounted(() => {
  // 20261117-chenweihua：拉取招采首页配置（内部单例 Promise，与首页各组件共用一次请求）
  loadProcurementHomeData();
  const el = scrollContainer();
  (el ?? window).addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});
onBeforeUnmount(() => {
  const el = scrollContainer();
  (el ?? window).removeEventListener('scroll', onScroll);
});
</script>

<template>
  <header class="pq-header" :class="{ scrolled }">
    <div class="pq-topbar">
      <div class="pq-topbar-inner">
        <span class="pq-topbar-welcome">欢迎访问采购门户 · 阳光采购服务平台</span>
        <div class="pq-topbar-links">
          <RouterLink :to="messageLink" class="pq-topbar-link">我的消息</RouterLink>
          <RouterLink to="/procurement/rules" class="pq-topbar-link">帮助中心</RouterLink>
          <RouterLink to="/procurement/contact" class="pq-topbar-link">联系我们</RouterLink>
        </div>
      </div>
    </div>
    <div class="pq-header-inner">
      <RouterLink to="/procurement" class="brand">
        <span class="brand-mark">采</span>
        <span class="brand-text">
          <strong>{{ props.brandName }}</strong>
          <small>{{ props.brandSubtitle }}</small>
        </span>
      </RouterLink>

      <!-- 20261117-chenweihua：导航改由绑定菜单驱动（navLinks）；外链菜单用 <a> 新窗口打开，站内仍走 RouterLink -->
      <nav class="nav-full">
        <template v-for="item in navLinks">
          <a
            v-if="item.external"
            :key="item.path + item.label"
            :href="item.path"
            target="_blank"
            rel="noopener noreferrer"
            class="nav-link"
          >
            {{ item.label }}
          </a>
          <RouterLink
            v-else
            :key="item.path + item.label"
            :to="navTo(item)"
            class="nav-link"
            :class="{ active: isActive(item) }"
          >
            {{ item.label }}
          </RouterLink>
        </template>
      </nav>

      <div class="header-right">
        <slot name="extra" />
        <div v-if="props.showSearch" class="search">
          <NInput
            :value="keyword"
            size="small"
            clearable
            placeholder="搜索公告 / 制度 / 项目"
            @update:value="onKeywordUpdate"
            @keyup.enter="onSearch"
          />
        </div>
        <PqRoleSwitcher v-if="props.showRoleSwitcher" />
        <div v-if="isGuest" class="auth">
          <NButton size="small" @click="goLogin">登录</NButton>
          <NButton size="small" type="primary" @click="goRegister">注册</NButton>
        </div>
        <div v-else class="auth">
          <span class="auth-name">{{ roleLabel }}</span>
          <NButton size="small" quaternary @click="logout">退出</NButton>
        </div>
        <NButton quaternary size="small" class="menu-btn" title="打开导航菜单" @click="openDrawer">
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
          >
            <path d="M3 6h18M3 12h18M3 18h18" />
          </svg>
        </NButton>
      </div>
    </div>

    <NDrawer :show="drawerVisible" placement="right" width="280" @update:show="onDrawerUpdate">
      <div class="drawer">
        <div class="drawer-title">导航</div>
        <RouterLink
          v-for="item in navItems"
          :key="item.label"
          :to="navTo(item)"
          class="drawer-link"
          :class="{ active: isActive(item) }"
          @click="closeDrawer"
        >
          {{ item.label }}
        </RouterLink>
      </div>
    </NDrawer>
  </header>
</template>

<style scoped>
/* 主题变量别名：映射 :root 主题令牌，随主题色 / 明暗模式联动（与伙伴模块同一套口径） */
.pq-header {
  --pv-primary: rgb(var(--primary-color));
  --pv-primary-soft: rgb(var(--primary-color) / 0.12);
  --pv-primary-softer: rgb(var(--primary-color) / 0.07);
  --pv-surface: rgb(var(--container-bg-color));
  --pv-layout: rgb(var(--layout-bg-color));
  --pv-text: rgb(var(--base-text-color));
  --pv-text-2: rgb(var(--base-text-color) / 0.72);
  --pv-muted: rgb(var(--base-text-color) / 0.55);
  --pv-faint: rgb(var(--base-text-color) / 0.38);
  --pv-border: rgb(var(--base-text-color) / 0.12);
  --pv-border-soft: rgb(var(--base-text-color) / 0.08);
  --pv-fill: rgb(var(--base-text-color) / 0.045);
  --pv-radius: 6px;
  --pv-radius-sm: 4px;

  position: sticky;
  top: 0;
  z-index: 12;
  background: var(--pv-surface);
  border-bottom: 1px solid var(--pv-border-soft);
  transition: box-shadow 0.2s;
}
.pq-header.scrolled {
  /* 发丝边阴影（规范 3.6）：不用大投影 */
  box-shadow:
    0 0 0 0.5px rgb(var(--base-text-color) / 0.05),
    0 1px 2px rgb(var(--base-text-color) / 0.06);
}
.pq-topbar {
  border-bottom: 1px solid var(--pv-border-soft);
  background: var(--pv-fill);
}
.pq-topbar-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 4px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}
.pq-topbar-welcome {
  color: var(--pv-faint);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pq-topbar-links {
  display: flex;
  align-items: center;
  gap: 14px;
  flex: 0 0 auto;
}
.pq-topbar-link {
  color: var(--pv-muted);
  text-decoration: none;
}
.pq-topbar-link:hover {
  color: var(--pv-primary);
}
.pq-header-inner {
  max-width: 1280px;
  margin: 0 auto;
  padding: 0 20px;
  height: 60px;
  display: flex;
  align-items: center;
  gap: 16px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
  text-decoration: none;
}
.brand-mark {
  width: 34px;
  height: 34px;
  border-radius: var(--pv-radius);
  display: grid;
  place-items: center;
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-size: 16px;
  font-weight: 600;
}
.brand-text strong {
  display: block;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
}
.brand-text small {
  display: block;
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--pv-faint);
}
.nav-full {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1 1 auto;
  min-width: 0;
}
.nav-link {
  position: relative;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  font-size: 13px;
  color: var(--pv-text-2);
  text-decoration: none;
  white-space: nowrap;
  transition:
    color 0.15s,
    background-color 0.15s;
}
.nav-link:hover {
  color: var(--pv-primary);
  background: var(--pv-primary-softer);
}
.nav-link.active {
  color: var(--pv-primary);
  font-weight: 600;
}
.nav-link.active::after {
  content: '';
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: -1px;
  height: 2px;
  border-radius: 1px;
  background: var(--pv-primary);
}
.header-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
}
.search {
  width: 210px;
}
.auth {
  display: flex;
  align-items: center;
  gap: 6px;
}
.auth-name {
  font-size: 13px;
  color: var(--pv-text-2);
  white-space: nowrap;
}
.menu-btn {
  display: none;
  padding: 0;
  color: var(--pv-text-2);
}
.drawer {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 4px;
}
.drawer-title {
  font-size: 12px;
  color: var(--pv-faint);
  padding: 6px 12px;
}
.drawer-link {
  padding: 10px 12px;
  border-radius: var(--pv-radius-sm);
  font-size: 14px;
  color: var(--pv-text-2);
  text-decoration: none;
}
.drawer-link.active {
  background: var(--pv-primary-soft);
  color: var(--pv-primary);
  font-weight: 600;
}
@media (max-width: 1199px) {
  .nav-full {
    display: none;
  }
  .menu-btn {
    display: inline-flex;
  }
  .search {
    width: 180px;
  }
}
@media (max-width: 767px) {
  .pq-topbar {
    display: none;
  }
  .pq-header-inner {
    height: 54px;
    gap: 10px;
    padding: 0 12px;
  }
  .search {
    display: none;
  }
  .brand-text small {
    display: none;
  }
}
</style>
