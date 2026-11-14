<script setup lang="ts">
// 20261115-mavis：对外采购网站顶栏（文字 Logo、主导航、全局搜索、身份切换器、登录/注册与退出）。
// 依赖：vue-router（导航与登录/退出跳转）、demo/identity.ts（当前身份与访客判定）、PqRoleSwitcher。
// 被依赖：PqSiteShell。
// 约束：站内跳转一律用 RouterLink / useRouter，不写 <a href>；「数据看板」属 P2 批次，保留入口但标注暂未开放；
// 配色走 --pv-* 变量别名，随 OA 明暗与主色联动。
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ROLE_LABEL, currentIdentity, switchIdentity } from '../../demo/identity';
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
    showSearch: true,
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
  soon?: boolean;
}

const navItems: NavItem[] = [
  { label: '首页', path: '/procurement' },
  { label: '采购公告', path: '/procurement/notices' },
  { label: '结果公示', path: '/procurement/results' },
  { label: '供应商服务', path: '/procurement/workbench' },
  { label: '制度文件', path: '/procurement/rules' },
  { label: '数据看板', path: '/procurement/dashboard', soon: true }
];

const route = useRoute();
const router = useRouter();
const keyword = ref('');
const drawerVisible = ref(false);
const scrolled = ref(false);

const isGuest = computed(() => currentIdentity.value === 'guest');
const roleLabel = computed(() => ROLE_LABEL[currentIdentity.value]);

/** 首页是顶级路径前缀，逐段比较会把所有子页都点亮，故单独按全等判定 */
function isActive(item: NavItem): boolean {
  if (item.path === '/procurement') return route.path === '/procurement';
  return route.path === item.path || route.path.startsWith(`${item.path}/`);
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

function onScroll(): void {
  scrolled.value = window.scrollY > 8;
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
});
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll);
});
</script>

<template>
  <header class="pq-header" :class="{ scrolled }">
    <div class="pq-header-inner">
      <RouterLink to="/procurement" class="brand">
        <span class="brand-mark">采</span>
        <span class="brand-text">
          <strong>{{ props.brandName }}</strong>
          <small>{{ props.brandSubtitle }}</small>
        </span>
      </RouterLink>

      <nav class="nav-full">
        <template v-for="item in navItems">
          <RouterLink
            v-if="!item.soon"
            :key="item.path"
            :to="item.path"
            class="nav-link"
            :class="{ active: isActive(item) }"
          >
            {{ item.label }}
          </RouterLink>
          <span v-else :key="item.path" class="nav-link soon" :title="`${item.label}（P2 批次，暂未开放）`">
            {{ item.label }}
            <em class="soon-tag">P2</em>
          </span>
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
        <template v-for="item in navItems">
          <RouterLink
            v-if="!item.soon"
            :key="item.path"
            :to="item.path"
            class="drawer-link"
            :class="{ active: isActive(item) }"
            @click="closeDrawer"
          >
            {{ item.label }}
          </RouterLink>
          <span v-else :key="item.path" class="drawer-link soon" :title="`${item.label}（P2 批次，暂未开放）`">
            {{ item.label }}
            <em class="soon-tag">P2</em>
          </span>
        </template>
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
  padding: 6px 10px;
  border-radius: var(--pv-radius-sm);
  font-size: 14px;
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
  left: 10px;
  right: 10px;
  bottom: -1px;
  height: 2px;
  border-radius: 1px;
  background: var(--pv-primary);
}
.nav-link.soon {
  color: var(--pv-faint);
  cursor: not-allowed;
}
.soon-tag {
  font-size: 11px;
  font-style: normal;
  border: 1px solid var(--pv-border);
  border-radius: var(--pv-radius-sm);
  padding: 0 4px;
  margin-left: 4px;
  color: var(--pv-faint);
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
.drawer-link.soon {
  color: var(--pv-faint);
  cursor: not-allowed;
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
