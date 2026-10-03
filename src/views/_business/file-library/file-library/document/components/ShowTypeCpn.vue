<script setup lang="ts">
import { computed } from 'vue';
import { NButton, NButtonGroup, NIcon } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { useFileStore } from '@/store/modules/file';

const fileStore = useFileStore();

const showType = computed(() => fileStore.showType);

function handleChange(type: 'box' | 'list') {
  fileStore.changeShowType(type);
}
</script>

<template>
  <NButtonGroup>
    <NButton text :type="showType === 'box' ? 'primary' : 'default'" @click="handleChange('box')">
      <template #icon>
        <NIcon aria-hidden="true"><Icon icon="ion:-apps" aria-hidden="true" /></NIcon>
      </template>
    </NButton>
    <NButton text :type="showType === 'list' ? 'primary' : 'default'" @click="handleChange('list')">
      <template #icon>
        <NIcon aria-hidden="true"><Icon icon="ion:-list" aria-hidden="true" /></NIcon>
      </template>
    </NButton>
  </NButtonGroup>
</template>
