<script setup lang="ts">
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'FontSizeSettings'
});

const themeStore = useThemeStore();

const fontSizeOptions = [
  { label: '12px', value: 12 },
  { label: '13px', value: 13 },
  { label: '14px (标准)', value: 14 },
  { label: '15px', value: 15 },
  { label: '16px', value: 16 },
  { label: '18px', value: 18 }
];
</script>

<template>
  <NDivider>{{ $t('theme.general.fontSize.title') }}</NDivider>
  <div class="flex-col-stretch gap-12px">
    <SettingItem :label="$t('theme.general.fontSize.base')">
      <NSelect
        v-model:value="themeStore.fontSize.base"
        :options="fontSizeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.header')">
      <NSelect
        v-model:value="themeStore.fontSize.header"
        :options="fontSizeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.sider')">
      <NSelect
        v-model:value="themeStore.fontSize.sider"
        :options="fontSizeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.tab')">
      <NSelect
        v-model:value="themeStore.fontSize.tab"
        :options="fontSizeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.content')">
      <NSelect
        v-model:value="themeStore.fontSize.content"
        :options="fontSizeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>
  </div>
</template>

<style scoped></style>