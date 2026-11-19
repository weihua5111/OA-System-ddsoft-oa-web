<script setup lang="ts">
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'GlobalSettings'
});

const themeStore = useThemeStore();
</script>

<template>
  <NDivider>{{ $t('theme.general.title') }}</NDivider>
  <SettingItem :label="$t('theme.general.multilingual.visible')">
    <NSwitch v-model:value="themeStore.header.multilingual.visible" />
  </SettingItem>

  <SettingItem :label="$t('theme.general.globalSearch.visible')">
    <NSwitch v-model:value="themeStore.header.globalSearch.visible" />
  </SettingItem>

  <!--
 20261120-chenweihua：顶页浮空间隙开关+间隙值——开启后工作台整页四周按值浮空，默认关闭；
       间隙值仅在开启时显示，min/max 与 base-layout 夹取口径一致 
-->
  <SettingItem :label="$t('theme.general.homeFloat.title')">
    <NSwitch v-model:value="themeStore.homeFloat.visible" />
  </SettingItem>
  <SettingItem v-if="themeStore.homeFloat.visible" :label="$t('theme.general.homeFloat.size')">
    <NInputNumber v-model:value="themeStore.homeFloat.size" :min="0" :max="64" :step="1" size="small" class="w-100px" />
  </SettingItem>
</template>

<style scoped>
.setting-list-move,
.setting-list-enter-active,
.setting-list-leave-active {
  --uno: transition-all-300;
}

.setting-list-enter-from,
.setting-list-leave-to {
  --uno: opacity-0 -translate-x-30px;
}

.setting-list-leave-active {
  --uno: absolute;
}
</style>
