<script setup lang="ts">
import { useAppStore } from '@/store/modules/app';
import { $t } from '@/locales';

defineOptions({
  name: 'ThemeButton'
});

const appStore = useAppStore();

function handleToggleThemeDrawer() {
  appStore.themeDrawerVisible = !appStore.themeDrawerVisible;
}
</script>

<template>
  <ButtonIcon
    icon="majesticons:color-swatch-line"
    :tooltip-content="$t('icon.themeConfig')"
    @click="handleToggleThemeDrawer"
  />
</template>

<style scoped></style>
