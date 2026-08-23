<script setup lang="ts">
import { computed } from 'vue';
import { $t } from '@/locales';
import { useSiteSettingsStore } from '@/store/modules/site-settings';

defineOptions({
  name: 'GlobalLogo'
});

interface Props {
  /** Whether to show the title */
  showTitle?: boolean;
}

/** 站点设置 store：系统标题 + 自定义 Logo（空则显示默认 SystemLogo） */
const siteStore = useSiteSettingsStore();

/**
 * 标题优先级：站点设置的自定义系统标题 > 国际化默认标题（综合智慧工作平台）
 */
const displayTitle = computed(() => siteStore.title || $t('system.title'));

withDefaults(defineProps<Props>(), {
  showTitle: true
});
</script>

<template>
  <RouterLink to="/" class="flex justify-start items-center w-full whitespace-nowrap overflow-hidden pl-16px">
    <img
      v-if="siteStore.logoUrl"
      :src="siteStore.logoUrl"
      class="rounded object-contain"
      style="width: 30px; height: 30px;"
      alt="logo"
    />
    <SystemLogo v-else class="fill-primary text-30px" />
    <h2 v-show="showTitle" class="pl-12px text-16px text-primary font-bold transition duration-300 ease-in-out">
      {{ displayTitle }}
    </h2>
  </RouterLink>
</template>

<style scoped></style>
