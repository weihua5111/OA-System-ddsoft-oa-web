<!--
  20261006-chenweihua
  LayoutNavUser — 布局容器用户信息区（纯 div 实现，零依赖）
  头像 + 姓名 + 点击下拉退出系统；已登录态取 authStore，预览态兜底读 localStorage
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';

const props = withDefaults(
  defineProps<{
    /** 侧栏布局时贴底纵向排布 */
    side?: boolean;
    /**
     * 弹层内每行（退出系统）的高度，px。
     * 20261216-chenweihua：「退出系统」本质也是一条菜单项，原先写死 padding 8px（约 33px 行高），
     * 菜单行高压到 32 后弹层仍是另一套尺寸，观感上是两个口径。改为由宿主把生效的
     * 「菜单项高度」传进来：【菜单】组件传 menuItemHeight，布局容器传 navMenu.itemHeight。
     */
    itemHeight?: number;
  }>(),
  { side: false, itemHeight: 32 }
);

const authStore = useAuthStore();
const avatarBroken = ref(false);
const dropdownOpen = ref(false);
const confirmLogout = ref(false);
/**
 * 本次弹出方向：false=向下（默认），true=向上。
 * 20261216-chenweihua：原先侧栏形态（side）无条件向上弹，是因为本组件有两种落位——
 * 【菜单】组件里用户区在整列的最上方（Logo 下面），向上弹会直接被 .menu-viewer 的
 * overflow:hidden 裁掉；布局容器侧栏里用户区靠 margin-top:auto 贴在底部，向下弹又会被
 * .lc__nav 的 overflow-y:auto 裁掉。写死任一侧都必翻车，改为打开瞬间按触发按钮的实际位置判定：
 * 下方放不下弹层就向上弹，两侧都能自适应。
 */
const dropUp = ref(false);
/**
 * 弹层所需高度：一行 itemHeight + 上下 padding 各 4px，再留一点余量。
 * 20261216-chenweihua：行高已改为跟随「菜单项高度」，写死的 60px 会在大行高下低估弹层、
 * 导致该向上翻时仍向下弹而被裁掉，故按实际行高算。
 */
const dropHeight = computed(() => (props.itemHeight || 32) + 16);

/** 解析本地 SSO 缓存（返回其中的昵称与头像） */
function readSsoUser(): { name: string; avatar: string } {
  try {
    const raw = localStorage.getItem('sso_user') || localStorage.getItem('sso_user_info');
    if (!raw) return { name: '', avatar: '' };
    const u = JSON.parse(raw);
    return {
      name: String(u?.nickName || u?.name || u?.username || '').trim(),
      avatar: String(u?.avatar || u?.photo || '').trim()
    };
  } catch {
    return { name: '', avatar: '' };
  }
}

/** 解析本地 OA 用户缓存（补全 SSO 缺失的昵称与头像） */
function readOaUser(): { name: string; avatar: string } {
  try {
    const raw = localStorage.getItem('pro__USER_INFO');
    if (!raw) return { name: '', avatar: '' };
    const parsed = JSON.parse(raw);
    const data = parsed?.value || parsed;
    let avatar = String(data?.photo || data?.avatar || '').trim();
    if (avatar.startsWith('/')) avatar = `${window.location.protocol}//${window.location.host}/api${avatar}`;
    return {
      name: String(data?.name || data?.nickName || '').trim(),
      avatar
    };
  } catch {
    return { name: '', avatar: '' };
  }
}

/** 预览态兜底：合并 SSO / OA 两级本地缓存 */
function readFallbackUser(): { name: string; avatar: string } {
  const sso = readSsoUser();
  const oa = readOaUser();
  return { name: sso.name || oa.name || '', avatar: sso.avatar || oa.avatar || '' };
}

const user = computed(() => (authStore.userInfo?.user || {}) as Record<string, unknown>);

const displayName = computed(() => {
  const fromStore = String(
    user.value.nickName || user.value.name || user.value.userName || user.value.username || ''
  ).trim();
  if (fromStore) return fromStore;
  return readFallbackUser().name || '用户';
});

const avatarUrl = computed(() => {
  if (avatarBroken.value) return '';
  const fromStore = String(user.value.avatar || user.value.photo || '').trim();
  if (fromStore) return fromStore;
  return readFallbackUser().avatar;
});

const nameInitial = computed(() => (displayName.value || '用').slice(0, 1));

function onAvatarError() {
  avatarBroken.value = true;
}

/**
 * 就近找到第一个会裁切子元素的祖先（overflow-y 非 visible），返回其可视区下边界。
 * 弹层是绝对定位、以本组件为包含块，真正限制它的是这个祖先而不是视口：
 * 【菜单】组件里是 .menu-viewer(overflow:hidden)，布局容器侧栏里是 .lc__nav(overflow-y:auto)。
 */
function clipBottom(el: HTMLElement): number {
  let cur = el.parentElement;
  while (cur) {
    const ov = getComputedStyle(cur).overflowY;
    if (ov !== 'visible') break;
    cur = cur.parentElement;
  }
  const bottom = cur ? cur.getBoundingClientRect().bottom : Infinity;
  return Math.min(bottom, window.innerHeight);
}

function toggleDropdown(e: MouseEvent) {
  const el = e.currentTarget as HTMLElement;
  if (!dropdownOpen.value) {
    // 下方剩余空间放不下弹层就翻到上方，两侧落位都能自适应
    dropUp.value = clipBottom(el) - el.getBoundingClientRect().bottom < dropHeight.value;
  }
  dropdownOpen.value = !dropdownOpen.value;
  confirmLogout.value = false;
}

/** 两段式退出确认：首次点击进入待确认态，再次点击执行退出 */
async function onLogout() {
  if (!confirmLogout.value) {
    confirmLogout.value = true;
    return;
  }
  dropdownOpen.value = false;
  confirmLogout.value = false;
  try {
    await authStore.logout();
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('[LayoutNavUser] logout failed', e);
    window.location.href = `${window.location.protocol}//${window.location.host}/user/login`;
  }
}

function onDocClick() {
  dropdownOpen.value = false;
  confirmLogout.value = false;
}

onMounted(() => document.addEventListener('click', onDocClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocClick));
</script>

<template>
  <div class="lnu" :class="{ 'lnu--side': side }" :style="{ '--lnu-item-h': `${itemHeight}px` }">
    <button type="button" class="lnu__trigger" :title="displayName" @click.stop="toggleDropdown">
      <span class="lnu__avatar">
        <img v-if="avatarUrl" :src="avatarUrl" alt="" @error="onAvatarError" />
        <span v-else class="lnu__avatar-ph">{{ nameInitial }}</span>
      </span>
      <span class="lnu__name">{{ displayName }}</span>
      <span class="lnu__caret" aria-hidden="true">▾</span>
    </button>

    <div v-if="dropdownOpen" class="lnu__menu" :class="{ 'lnu__menu--side': side, 'lnu__menu--up': dropUp }">
      <button type="button" class="lnu__item" :class="{ 'is-logout': confirmLogout }" @click="onLogout">
        {{ confirmLogout ? '确认退出？' : '退出系统' }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.lnu {
  position: relative;
  flex-shrink: 0;
}
/*
 * 20261216-chenweihua：去掉 border-top —— 按钮自身 .lnu__trigger 是 border:0，
 * 视觉上那条「按钮上边框」其实来自这个包裹层（它 width:100% 紧贴按钮顶部）。
 * 布局容器与【菜单】组件共用本组件，两侧的分隔线一并去掉。
 */
.lnu--side {
  margin-top: auto;
  width: 100%;
}
.lnu__trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 100%;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 0;
  background: transparent;
  cursor: pointer;
  color: inherit;
  border-radius: 6px;
  box-sizing: border-box;
  transition: background-color 0.15s;
}
.lnu__trigger:hover {
  background: rgba(0, 0, 0, 0.05);
}
.lnu__avatar {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  overflow: hidden;
  background: #2563eb;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.lnu__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.lnu__avatar-ph {
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
}
.lnu__name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lnu__caret {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1;
}
.lnu__menu {
  position: absolute;
  right: 0;
  top: calc(100% + 4px);
  z-index: 30;
  min-width: 128px;
  padding: 4px;
  background: rgb(var(--container-bg-color, 255 255 255));
  border-radius: 8px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
}
/*
 * 20261216-chenweihua：side 形态不再强制向上弹（原先这里是 bottom:calc(100%+4px); top:auto）。
 * 【菜单】组件里用户区落在整列最上方，向上弹会被 .menu-viewer 的 overflow:hidden 整个裁掉，
 * 看起来就是「点了退出系统什么都没发生」。方向改由脚本按可用空间判定，见 toggleDropdown / dropUp。
 */
.lnu__menu--side {
  right: 8px;
}
/* 空间不足时的向上弹（放在 --side 之后，同权重下后者不干扰它） */
.lnu__menu--up {
  top: auto;
  bottom: calc(100% + 4px);
}
/*
 * 20261216-chenweihua：由 padding 撑高（约 33px）改为显式行高，读根元素上的 --lnu-item-h，
 * 即宿主传进来的「菜单项高度」；取不到时兜底 32px，与菜单默认档一致。
 */
.lnu__item {
  display: flex;
  align-items: center;
  width: 100%;
  height: var(--lnu-item-h, 32px);
  padding: 0 12px;
  box-sizing: border-box;
  border: 0;
  background: transparent;
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  text-align: left;
  cursor: pointer;
  border-radius: 6px;
  transition: background-color 0.15s;
}
.lnu__item:hover {
  background: #f3f4f6;
  color: #ef4444;
}
</style>
