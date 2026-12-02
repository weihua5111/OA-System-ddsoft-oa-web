<script setup lang="ts">
import { computed } from 'vue';
import { useSiteSettingsStore } from '@/store/modules/site-settings';
import { $t } from '@/locales';

withDefaults(defineProps<Props>(), {
  showTitle: true
});

defineOptions({
  name: 'GlobalLogo'
});

interface Props {
  /** Whether to show the title */
  showTitle?: boolean;
  /** 20261203-chenweihua：去掉左内边距（顶栏顶部类布局下 logo 紧贴左侧应用按钮时由父组件开启） */
  flushLeft?: boolean;
}

/** 站点设置 store：系统标题 + 自定义 Logo（空则显示默认 SystemLogo） */
const siteStore = useSiteSettingsStore();

/**
 * 标题优先级：站点设置的自定义系统标题 > 国际化默认标题（综合智慧工作平台）
 */
const displayTitle = computed(() => siteStore.title || $t('system.title'));
</script>

<template>
  <RouterLink
    to="/"
    class="w-full flex items-center justify-start overflow-hidden whitespace-nowrap"
    :class="flushLeft ? 'pl-0' : 'pl-16px'"
  >
    <img
      v-if="siteStore.logoUrl"
      :src="siteStore.logoUrl"
      class="rounded object-contain"
      style="width: 30px; height: 30px"
      alt="logo"
    />
    <SystemLogo v-else class="fill-primary text-30px" />
    <h2 v-show="showTitle" class="pl-12px text-16px text-primary font-bold transition duration-300 ease-in-out">
      {{ displayTitle }}
    </h2>
  </RouterLink>
</template>

<style scoped></style>
