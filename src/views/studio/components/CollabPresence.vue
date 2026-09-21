<script setup lang="ts">
/**
 * 同一项目其他标签页的在线名单。点名字开始或取消跟随视角。
 * 20260919-chenweihua
 */
import { collabFollowId, collabPeers, toggleFollow } from '../composables/useCollabSync';
import { collabNotice } from '../composables/useOnlineCollab';

defineOptions({ name: 'StudioCollabPresence' });
</script>

<template>
  <div v-if="collabPeers.length > 0 || collabNotice" class="studio-presence" role="status">
    <span v-if="collabPeers.length > 0" class="studio-presence__icon i-lucide-users" />
    <button
      v-for="peer in collabPeers"
      :key="peer.id"
      type="button"
      class="studio-presence__peer"
      :class="{ 'is-following': collabFollowId === peer.id }"
      @click="toggleFollow(peer.id)"
    >
      <i class="studio-presence__dot" :style="{ background: peer.color }" />
      {{ peer.name }}
      <span class="studio-presence__action">{{ collabFollowId === peer.id ? '跟随中' : '跟随' }}</span>
    </button>
    <span v-if="collabNotice" class="studio-presence__notice">{{ collabNotice }}</span>
  </div>
</template>

<style scoped>
.studio-presence {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 6;
  display: flex;
  gap: 6px;
  align-items: center;
  max-width: 420px;
  padding: 4px;
  background: var(--studio-panel, #fff);
  border: 1px solid var(--studio-line, rgb(15 23 42 / 12%));
  border-radius: 8px;
  box-shadow: 0 8px 24px rgb(15 23 42 / 8%);
}

.studio-presence__icon {
  width: 16px;
  height: 16px;
  margin-left: 4px;
  color: var(--studio-muted, #64748b);
}

.studio-presence__peer {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  height: 28px;
  padding: 0 8px;
  font-size: 12px;
  color: inherit;
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
}

.studio-presence__peer:hover,
.studio-presence__peer.is-following {
  background: rgb(76 111 255 / 10%);
}

.studio-presence__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.studio-presence__action {
  color: var(--studio-muted, #64748b);
}

.studio-presence__notice {
  max-width: 200px;
  padding: 0 8px;
  font-size: 12px;
  color: var(--studio-muted, #64748b);
  white-space: nowrap;
}
</style>
