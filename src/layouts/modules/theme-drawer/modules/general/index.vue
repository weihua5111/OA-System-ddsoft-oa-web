<script setup lang="ts">
import GlobalSettings from './modules/global-settings.vue';
import FontSizeSettings from './modules/font-size-settings.vue';
import BackgroundSettings from './modules/background-settings.vue';
import MenuBackgroundSettings from './modules/menu-background-settings.vue';
import MenuSettings from './modules/menu-settings.vue';
import MenuHeightSettings from './modules/menu-height-settings.vue';
import WatermarkSettings from './modules/watermark-settings.vue';

defineOptions({
  name: 'GeneralSettings'
});
</script>

<template>
  <div class="flex-col-stretch gap-16px">
    <GlobalSettings />
    <FontSizeSettings />
    <MenuHeightSettings />
    <BackgroundSettings />
    <MenuBackgroundSettings />
    <MenuSettings />
    <WatermarkSettings />
  </div>
</template>

<style scoped></style>
