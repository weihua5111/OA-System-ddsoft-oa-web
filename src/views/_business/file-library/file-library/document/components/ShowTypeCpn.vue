<template>
  <n-button-group>
    <n-button
      text
      :type="showType === 'box' ? 'primary' : 'default'"
      @click="handleChange('box')"
    >
      <template #icon>
        <n-icon aria-hidden="true"><Icon icon="ion:-apps" aria-hidden="true" /></n-icon>
      </template>
    </n-button>
    <n-button
      text
      :type="showType === 'list' ? 'primary' : 'default'"
      @click="handleChange('list')"
    >
      <template #icon>
        <n-icon aria-hidden="true"><Icon icon="ion:-list" aria-hidden="true" /></n-icon>
      </template>
    </n-button>
  </n-button-group>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { NButtonGroup, NButton, NIcon } from 'naive-ui';

import { Icon } from '@iconify/vue';;
import { useFileStore } from '@/store/modules/file';

const fileStore = useFileStore();

const showType = computed(() => fileStore.showType);

function handleChange(type: 'box' | 'list') {
  fileStore.changeShowType(type);
}
</script>
