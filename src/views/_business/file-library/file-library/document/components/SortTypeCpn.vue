<script setup lang="ts">
import { computed } from 'vue';
import { NButton, NDropdown, NIcon } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { useFileStore } from '@/store/modules/file';
import type { SortType } from '@/types/api/file';
import { $t } from '@/locales';

const fileStore = useFileStore();

/** 下拉项的机器 key（与 store 的 SortType 解耦，避免把中文写进 DOM key） */
type SortKey = 'updateDate' | 'createDate' | 'fileShowName';

/** 机器 key → store 的 SortType（按名称与按名字视为同一种排序） */
const SORT_TYPE_MAP: Record<SortKey, SortType> = {
  updateDate: '按修改时间',
  createDate: '按创建时间',
  fileShowName: '按名字'
};

/** store 的 SortType → 机器 key */
const SORT_KEY_MAP: Record<string, SortKey> = {
  按修改时间: 'updateDate',
  按创建时间: 'createDate',
  按名字: 'fileShowName',
  按名称: 'fileShowName'
};

/** 排序项标签（按当前语言求值）；asc 为正序文案，desc 为倒序文案 */
const sortLabel = (key: SortKey, descending: boolean) => {
  const labels: Record<SortKey, { asc: string; desc: string }> = {
    updateDate: {
      asc: $t('fileLibrary.sort.byUpdateTime'),
      desc: $t('fileLibrary.sort.byUpdateTimeDesc')
    },
    createDate: {
      asc: $t('fileLibrary.sort.byCreateTime'),
      desc: $t('fileLibrary.sort.byCreateTimeDesc')
    },
    fileShowName: {
      asc: $t('fileLibrary.sort.byName'),
      desc: $t('fileLibrary.sort.byNameDesc')
    }
  };
  return descending ? labels[key].desc : labels[key].asc;
};

const sortOptions = computed(() => [
  {
    label: sortLabel('updateDate', false),
    key: 'updateDate-asc'
  },
  {
    label: sortLabel('updateDate', true),
    key: 'updateDate-desc'
  },
  {
    type: 'divider',
    key: 'd1'
  },
  {
    label: sortLabel('createDate', false),
    key: 'createDate-asc'
  },
  {
    label: sortLabel('createDate', true),
    key: 'createDate-desc'
  },
  {
    type: 'divider',
    key: 'd2'
  },
  {
    label: sortLabel('fileShowName', false),
    key: 'fileShowName-asc'
  },
  {
    label: sortLabel('fileShowName', true),
    key: 'fileShowName-desc'
  }
]);

const currentSortLabel = computed(() => {
  const [type, ascending] = fileStore.sortType;
  const key = SORT_KEY_MAP[type] || 'updateDate';
  // 保持与原实现一致：按修改时间/按名字用 !ascending 判断倒序，按创建时间用 ascending 判断倒序
  const descending = key === 'createDate' ? ascending : !ascending;
  return sortLabel(key, descending);
});

function handleSortSelect(key: string) {
  const [type, order] = key.split('-');
  const ascending = order === 'asc';
  const sortType = SORT_TYPE_MAP[type as SortKey];
  if (!sortType) return;
  fileStore.changeSortType([sortType, ascending]);
}
</script>

<template>
  <NDropdown trigger="click" :options="sortOptions" @select="handleSortSelect">
    <NButton text>
      <template #icon>
        <NIcon aria-hidden="true"><Icon icon="ion:-sort-asc" aria-hidden="true" /></NIcon>
      </template>
      {{ currentSortLabel }}
      <NIcon size="12" aria-hidden="true"><Icon icon="ion:-chevron-down" aria-hidden="true" /></NIcon>
    </NButton>
  </NDropdown>
</template>
