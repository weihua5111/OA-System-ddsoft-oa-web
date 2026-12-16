<!--
  20261006-chenweihua
  LayoutNavUser — 布局容器用户信息区（纯 div 实现，零依赖）
  头像 + 姓名 + 点击下拉退出系统；已登录态取 authStore，预览态兜底读 localStorage
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useAuthStore } from '@/store/modules/auth';

withDefaults(
  defineProps<{
    /** 侧栏布局时贴底纵向排布 */
    side?: boolean;
  }>(),
  { side: false }
);

const authStore = useAuthStore();
const avatarBroken = ref(false);
const dropdownOpen = ref(false);
const confirmLogout = ref(false);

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

function toggleDropdown() {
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
  <div class="lnu" :class="{ 'lnu--side': side }">
    <button type="button" class="lnu__trigger" :title="displayName" @click.stop="toggleDropdown">
      <span class="lnu__avatar">
        <img v-if="avatarUrl" :src="avatarUrl" alt="" @error="onAvatarError" />
        <span v-else class="lnu__avatar-ph">{{ nameInitial }}</span>
      </span>
      <span class="lnu__name">{{ displayName }}</span>
      <span class="lnu__caret" aria-hidden="true">▾</span>
    </button>

    <div v-if="dropdownOpen" class="lnu__menu" :class="{ 'lnu__menu--side': side }">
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
.lnu__menu--side {
  right: 8px;
  bottom: calc(100% + 4px);
  top: auto;
}
.lnu__item {
  display: block;
  width: 100%;
  padding: 8px 12px;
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
