<script setup lang="ts">
/**
 * 分享对话框：链接与成员权限走服务器。没连上时退回本机记录。
 * 20260920-chenweihua
 */
import { computed, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { collabRole } from '../core/collab/bus';
import { collabFollowId, collabPeers, collabSelf, toggleFollow } from '../composables/useCollabSync';
import {
  collabConnected,
  collabMemberRoles,
  collabShare,
  grantCollabRole,
  requestCollabShare
} from '../composables/useOnlineCollab';
import { useFocusTrap } from '../composables/useFocusTrap';
import {
  SHARE_ROLES,
  type ShareRole,
  ensureShare,
  linkPermissionOf,
  memberRole,
  refreshShareRecords,
  setLinkPermission,
  setMemberRole,
  shareLink
} from '../core/share/roster';
import { usePrefsStore } from '../stores';

const props = defineProps<{
  open: boolean;
  projectId: string;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
}>();

defineOptions({ name: 'StudioShareDialog' });

const prefs = usePrefsStore();
const { resolvedTheme } = storeToRefs(prefs);
const panelRef = ref<HTMLElement | null>(null);
const openRef = computed(() => props.open);
const copied = ref('');
const roleTick = ref(0);

useFocusTrap(panelRef, openRef);

watch(
  () => [props.open, collabConnected.value] as const,
  ([open, connected]) => {
    if (!open) return;
    copied.value = '';
    if (connected) requestCollabShare();
    // 分享数据主存后台（文档 35 §7.4）：打开即从后台确认一次；完成后把链接/权限/成员
    // 全部重算（token 可能被跨设备发布的后台主 token 覆盖，linkPermTick 驱动重算）
    void refreshShareRecords(props.projectId).then(() => {
      linkPermTick.value += 1;
      roleTick.value += 1;
    });
  }
);

const link = computed(() => {
  // 空读取：只用于把 linkPermTick 登记为本 computed 的依赖（后台刷新/权限变更后重算链接）
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  linkPermTick.value;
  if (!props.projectId) return '';
  const origin = typeof location === 'undefined' ? '' : location.origin;
  const token = collabShare.value?.token || ensureShare(props.projectId).token;
  return shareLink(origin, props.projectId, token);
});

const linkPermTick = ref(0);
const linkPermission = computed(() => {
  // 同上：依赖 linkPermTick
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  linkPermTick.value;
  return linkPermissionOf(props.projectId);
});

function onLinkPermission(role: Exclude<ShareRole, 'owner'>) {
  if (!props.projectId) return;
  if (collabConnected.value) return;
  setLinkPermission(props.projectId, role);
  linkPermTick.value += 1;
}

const liveIds = computed(() => new Set(collabPeers.value.map(peer => peer.id)));

const iAmOwner = computed(() => !collabConnected.value || collabRole.value === 'owner');

const members = computed(() => {
  // 同上：依赖 roleTick（成员角色变更后重算）
  // eslint-disable-next-line @typescript-eslint/no-unused-expressions
  roleTick.value;
  const self = collabSelf.value;
  const rows: { id: string; name: string; color: string; role: ShareRole; live: boolean; owner: boolean }[] = [
    {
      id: self.id || 'me',
      name: self.name || '我',
      color: self.color,
      role: iAmOwner.value ? 'owner' : ((collabRole.value || 'editor') as ShareRole),
      live: true,
      owner: iAmOwner.value
    }
  ];
  for (const peer of collabPeers.value) {
    const stored = collabConnected.value
      ? (collabMemberRoles.value[peer.id] as ShareRole | undefined)
      : memberRole(props.projectId, peer.id, 'editor');
    rows.push({
      id: peer.id,
      name: peer.name,
      color: peer.color,
      role: stored || 'editor',
      live: true,
      owner: false
    });
  }
  return rows;
});

const followTarget = computed(() => collabPeers.value[0] ?? null);
const following = computed(() => followTarget.value != null && collabFollowId.value === followTarget.value.id);

function onRole(memberId: string, role: ShareRole) {
  if (!props.projectId || role === 'owner') return;
  if (collabConnected.value) {
    if (collabRole.value !== 'owner') return;
    grantCollabRole(memberId, role);
    return;
  }
  setMemberRole(props.projectId, memberId, role);
  roleTick.value += 1;
}

function follow() {
  const target = followTarget.value;
  if (!target) return;
  toggleFollow(target.id);
}

async function copyLink() {
  if (!link.value) return;
  try {
    await navigator.clipboard.writeText(link.value);
    copied.value = '链接已复制';
  } catch {
    copied.value = '请手动复制';
  }
}

function close() {
  emit('close');
}

function onOverlayClick(event: MouseEvent) {
  if (event.target === event.currentTarget) close();
}

function onOverlayKeydown(event: KeyboardEvent) {
  if (event.code === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    close();
  }
}
</script>

<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="studio-cheat-sheet"
      :data-theme="resolvedTheme"
      role="presentation"
      @click="onOverlayClick"
      @keydown="onOverlayKeydown"
    >
      <div
        ref="panelRef"
        class="studio-cheat-sheet__panel studio-share"
        role="dialog"
        aria-modal="true"
        aria-label="分享与协作"
        @click.stop
      >
        <header class="studio-share__head">
          <h2>分享与协作</h2>
          <button type="button" class="studio-icon-btn" aria-label="关闭" @click="close">
            <span class="i-lucide-x" />
          </button>
        </header>
        <p class="studio-share__sub">
          {{
            collabConnected
              ? '打开链接先进入只读预览；可编辑者再进编辑器。只显示正在线上的人。'
              : '还没连上协作服务，链接只记在这台电脑；默认打开只读预览。'
          }}
        </p>

        <label class="studio-share__label">链接</label>
        <input
          class="studio-share__link"
          :value="link"
          readonly
          @focus="($event.target as HTMLInputElement).select()"
        />

        <label v-if="!collabConnected" class="studio-share__label">链接默认权限</label>
        <select
          v-if="!collabConnected"
          class="studio-share__select studio-share__link-perm"
          :value="linkPermission"
          @change="onLinkPermission(($event.target as HTMLSelectElement).value as Exclude<ShareRole, 'owner'>)"
        >
          <option v-for="option in SHARE_ROLES" :key="option.value" :value="option.value">
            {{ option.label }}
          </option>
        </select>

        <label class="studio-share__label">成员与权限</label>
        <ul class="studio-share__list">
          <li v-for="member in members" :key="member.id" class="studio-share__row">
            <i class="studio-share__dot" :style="{ background: member.color }" />
            <b>{{ member.name }}</b>
            <span v-if="member.live && !member.owner" class="studio-share__tag">在线</span>
            <span v-if="member.owner" class="studio-share__role">所有者</span>
            <select
              v-else
              class="studio-share__select"
              :value="member.role"
              :disabled="collabConnected && collabRole !== 'owner'"
              @change="onRole(member.id, ($event.target as HTMLSelectElement).value as ShareRole)"
            >
              <option v-for="option in SHARE_ROLES" :key="option.value" :value="option.value">
                {{ option.label }}
              </option>
            </select>
            <button
              v-if="liveIds.has(member.id)"
              type="button"
              class="studio-share__follow"
              :class="{ 'is-on': collabFollowId === member.id }"
              @click="toggleFollow(member.id)"
            >
              {{ collabFollowId === member.id ? '跟随中' : '跟随' }}
            </button>
          </li>
        </ul>

        <div class="studio-share__actions">
          <button v-if="followTarget" type="button" class="studio-text-btn" @click="follow">
            {{ following ? '停止跟随' : '跟随在线成员' }}
          </button>
          <span class="studio-share__copied">{{ copied }}</span>
          <button type="button" class="studio-text-btn" @click="copyLink">复制链接</button>
          <button type="button" class="studio-text-btn" @click="close">关闭</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.studio-share {
  width: min(480px, 92vw);
  padding: 16px 18px 14px;
}

.studio-share__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.studio-share__head h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.studio-share__sub {
  margin: 8px 0 12px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--st-text-secondary, #64748b);
}

.studio-share__label {
  display: block;
  margin: 10px 0 6px;
  font-size: 12px;
  color: var(--st-text-secondary, #64748b);
}

.studio-share__link {
  width: 100%;
  box-sizing: border-box;
  height: 32px;
  padding: 0 8px;
  font-size: 12px;
  color: inherit;
  background: transparent;
  border: 1px solid var(--st-border, rgb(15 23 42 / 12%));
  border-radius: 6px;
}

.studio-share__list {
  max-height: 240px;
  padding: 0;
  margin: 0;
  overflow: auto;
  list-style: none;
}

.studio-share__row {
  display: flex;
  gap: 8px;
  align-items: center;
  height: 36px;
}

.studio-share__dot {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  flex: none;
}

.studio-share__row b {
  font-size: 13px;
  font-weight: 600;
}

.studio-share__tag {
  font-size: 11px;
  color: var(--st-text-secondary, #64748b);
}

.studio-share__role {
  margin-left: auto;
  font-size: 11px;
  color: var(--st-text-secondary, #64748b);
}

.studio-share__select {
  margin-left: auto;
  height: 26px;
  font-size: 12px;
}

.studio-share__follow {
  height: 26px;
  margin-left: 6px;
  padding: 0 8px;
  color: inherit;
  cursor: pointer;
  background: transparent;
  border: 1px solid var(--st-border, rgb(15 23 42 / 12%));
  border-radius: 6px;
}

.studio-share__follow.is-on {
  color: #4c6fff;
  border-color: #4c6fff;
}

.studio-share__actions {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
  margin-top: 14px;
}

.studio-share__copied {
  margin-right: auto;
  font-size: 12px;
  color: #30a46c;
}
</style>
