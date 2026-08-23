<script setup lang="ts">
import { $t } from '@/locales';

defineOptions({
  name: 'CreativityBanner'
});
</script>

<template>
  <NCard :title="$t('page.home.creativity')" :bordered="false" size="small" class="h-full card-wrapper">
    <div class="h-full flex-center">
      <n-icon><i class="i-local-banner" /></n-icon>
    </div>
  </NCard>
</template>

<style scoped></style>
