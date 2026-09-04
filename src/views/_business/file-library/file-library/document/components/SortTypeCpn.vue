<template>
  <n-dropdown
    trigger="click"
    :options="sortOptions"
    @select="handleSortSelect"
  >
    <n-button text>
      <template #icon>
        <n-icon aria-hidden="true"><Icon icon="ion:-sort-asc" aria-hidden="true" /></n-icon>
      </template>
      {{ currentSortLabel }}
      <n-icon size="12" aria-hidden="true"><Icon icon="ion:-chevron-down" aria-hidden="true" /></n-icon>
    </n-button>
  </n-dropdown>
</template>

<script setup lang="ts">
import { computed, h } from 'vue';
import { NDropdown, NButton, NIcon } from 'naive-ui';

import { Icon } from '@iconify/vue';;
import { useFileStore } from '@/store/modules/file';
import type { SortType } from '@/types/api/file';

const fileStore = useFileStore();

const sortOptions = [
  {
    label: '按修改时间',
    key: '按修改时间-asc'
  },
  {
    label: '按修改时间（倒序）',
    key: '按修改时间-desc'
  },
  {
    type: 'divider',
    key: 'd1'
  },
  {
    label: '按创建时间',
    key: '按创建时间-asc'
  },
  {
    label: '按创建时间（倒序）',
    key: '按创建时间-desc'
  },
  {
    type: 'divider',
    key: 'd2'
  },
  {
    label: '按名字',
    key: '按名字-asc'
  },
  {
    label: '按名字（倒序）',
    key: '按名字-desc'
  }
];

const currentSortLabel = computed(() => {
  const [type, ascending] = fileStore.sortType;
  if (type === '按名字' && !ascending) {
    return '按名字（倒序）';
  }
  if (type === '按修改时间' && !ascending) {
    return '按修改时间（倒序）';
  }
  if (type === '按创建时间' && ascending) {
    return '按创建时间（倒序）';
  }
  return type;
});

function handleSortSelect(key: string) {
  const [type, order] = key.split('-');
  const ascending = order === 'asc';
  fileStore.changeSortType([type as SortType, ascending]);
}
</script>
