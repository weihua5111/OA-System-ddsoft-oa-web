<script lang="ts" setup>
import { computed, ref } from 'vue';
import { ElMessageBox } from 'element-plus';
import { useAuthStore } from '@/store/modules/auth';

withDefaults(
  defineProps<{
    /** 侧栏时贴底纵向排布 */
    side?: boolean;
  }>(),
  { side: false }
);

const authStore = useAuthStore();
const avatarBroken = ref(false);

/** 20260914-chenweihua-兜底读本地缓存（设计器预览 / 旧 tr 登录态） */
function readFallbackUser(): { name: string; avatar: string } {
  const out = { name: '', avatar: '' };
  try {
    const ssoRaw = localStorage.getItem('sso_user') || localStorage.getItem('sso_user_info');
    if (ssoRaw) {
      const u = JSON.parse(ssoRaw);
      out.name = String(u?.nickName || u?.name || u?.username || '').trim();
      out.avatar = String(u?.avatar || u?.photo || '').trim();
    }
  } catch {
    /* ignore */
  }
  if (out.name && out.avatar) return out;
  try {
    const raw = localStorage.getItem('pro__USER_INFO');
    if (!raw) return out;
    const parsed = JSON.parse(raw);
    const data = parsed?.value || parsed;
    if (!out.name) out.name = String(data?.name || data?.nickName || '').trim();
    if (!out.avatar) {
      let avatar = String(data?.photo || data?.avatar || '').trim();
      if (avatar.startsWith('/')) {
        avatar = `${window.location.protocol}//${window.location.host}/api${avatar}`;
      }
      out.avatar = avatar;
    }
  } catch {
    /* ignore */
  }
  return out;
}

const displayName = computed(() => {
  const u = authStore.userInfo?.user as any;
  const fromStore = String(u?.nickName || u?.name || u?.userName || u?.username || '').trim();
  if (fromStore) return fromStore;
  return readFallbackUser().name || '用户';
});

const avatarUrl = computed(() => {
  if (avatarBroken.value) return '';
  const u = authStore.userInfo?.user as any;
  const fromStore = String(u?.avatar || u?.photo || '').trim();
  if (fromStore) return fromStore;
  return readFallbackUser().avatar;
});

const nameInitial = computed(() => (displayName.value || '用').slice(0, 1));

function onAvatarError() {
  avatarBroken.value = true;
}

async function onCommand(cmd: string | number) {
  if (cmd !== 'logout') return;
  try {
    await ElMessageBox.confirm('确定退出系统吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    });
  } catch {
    return;
  }
  try {
    await authStore.logout();
  } catch (e) {
    console.error('[LayoutNavUser] logout failed', e);
    window.location.href = `${window.location.protocol}//${window.location.host}/user/login`;
  }
}

defineOptions({ name: 'LayoutNavUser' });
</script>

<template>
  <!-- 20260914-chenweihua-布局容器用户区：头像+用户名+箭头，下拉退出系统 -->
  <ElDropdown
    class="lc-nav-user"
    :class="{ 'lc-nav-user--side': side }"
    trigger="click"
    :placement="side ? 'top-end' : 'bottom-end'"
    @command="onCommand"
  >
    <button type="button" class="lc-nav-user__trigger" :title="displayName">
      <span class="lc-nav-user__avatar">
        <img v-if="avatarUrl" :src="avatarUrl" alt="" @error="onAvatarError" />
        <span v-else class="lc-nav-user__avatar-ph">{{ nameInitial }}</span>
      </span>
      <span class="lc-nav-user__name">{{ displayName }}</span>
      <span class="lc-nav-user__caret" aria-hidden="true">▾</span>
    </button>
    <template #dropdown>
      <ElDropdownMenu>
        <ElDropdownItem command="logout">退出系统</ElDropdownItem>
      </ElDropdownMenu>
    </template>
  </ElDropdown>
</template>

<style scoped>
.lc-nav-user {
  flex-shrink: 0;
  margin-left: auto;
}

.lc-nav-user--side {
  margin-left: 0;
  margin-top: auto;
  width: 100%;
  border-top: 1px solid #ebeef5;
}

.lc-nav-user__trigger {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: 200px;
  height: 40px;
  padding: 0 12px;
  border: 0;
  background: transparent;
  cursor: pointer;
  color: inherit;
  border-radius: 4px;
  box-sizing: border-box;
}

.lc-nav-user--side .lc-nav-user__trigger {
  width: 100%;
  max-width: none;
  height: 52px;
  justify-content: flex-start;
}

.lc-nav-user__trigger:hover {
  background: rgba(0, 0, 0, 0.04);
}

.lc-nav-user__avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  background: #409eff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.lc-nav-user__avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.lc-nav-user__avatar-ph {
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  line-height: 1;
}

.lc-nav-user__name {
  font-size: 13px;
  font-weight: 500;
  color: #303133;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100px;
}

.lc-nav-user--side .lc-nav-user__name {
  max-width: none;
  flex: 1;
  text-align: left;
}

.lc-nav-user__caret {
  font-size: 12px;
  color: #909399;
  line-height: 1;
  flex-shrink: 0;
}
</style>
