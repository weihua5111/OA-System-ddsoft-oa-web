<script setup lang="ts">
import { computed } from 'vue';
import { NDivider, NIcon } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { useFileStore } from '@/store/modules/file';
import { $t } from '@/locales';

const emit = defineEmits<{
  (e: 'addFolder'): void;
  (e: 'recyclerClear'): void;
  (e: 'recycle'): void;
  (e: 'dirLog'): void;
}>();

const fileStore = useFileStore();

const leftMenuKey = computed(() => fileStore.leftMenuKey);
const contextMenuShowClickStatus = computed(() => fileStore.contextMenuShowClickStatus);

const menuStyle = computed(() => {
  const status = contextMenuShowClickStatus.value;
  const boxHeight = 150;
  const boxWidth = 180;

  let top = status.pageY;
  let left = status.pageX;

  if (window.innerHeight - status.pageY < boxHeight) {
    top = status.pageY - boxHeight;
  }

  if (window.innerWidth - status.pageX < boxWidth) {
    left = status.pageX - boxWidth;
  }

  return {
    top: `${top}px`,
    left: `${left}px`
  };
});

function handleAddFolder() {
  emit('addFolder');
  fileStore.hideContextMenu();
}

function handleRecyclerClear() {
  emit('recyclerClear');
  fileStore.hideContextMenu();
}
</script>

<template>
  <div class="context-menu" :style="menuStyle" @click.stop @contextmenu.prevent.stop>
    <div
      class="menu-item"
      role="button"
      tabindex="0"
      @click="handleAddFolder"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <NIcon aria-hidden="true"><Icon icon="ion:-folder-add" aria-hidden="true" /></NIcon>
      <span>{{ $t('fileLibrary.nav.newFolder') }}</span>
    </div>

    <NDivider />

    <div
      class="menu-item"
      role="button"
      tabindex="0"
      @click="handleRecyclerClear"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <NIcon aria-hidden="true"><Icon icon="ion:-trash" aria-hidden="true" /></NIcon>
      <span>{{ $t('fileLibrary.nav.clearRecycleBin') }}</span>
    </div>
  </div>
</template>

<style scoped>
.context-menu {
  position: fixed;
  z-index: 1000;
  background: rgba(255, 255, 255, 0.95);
  backdrop-filter: saturate(180%) blur(20px);
  border-radius: 10px;
  box-shadow:
    0 10px 40px rgba(0, 0, 0, 0.15),
    0 0 0 0.5px rgba(0, 0, 0, 0.1);
  padding: 5px;
  min-width: 180px;
  user-select: none;
}

.menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  color: #1d1d1f;
  transition: background-color 0.1s ease;
}

.menu-item:hover {
  background-color: #007aff;
  color: #fff;
}

.n-divider {
  margin: 4px 0;
}
</style>
