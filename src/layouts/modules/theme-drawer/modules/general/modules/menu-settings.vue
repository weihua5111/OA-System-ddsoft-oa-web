<script setup lang="ts">
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'MenuSettings'
});

const themeStore = useThemeStore();

const widthOptions = [
  { label: '180px', value: 180 },
  { label: '200px', value: 200 },
  { label: '220px (标准)', value: 220 },
  { label: '230px', value: 230 },
  { label: '250px', value: 250 },
  { label: '280px', value: 280 },
  { label: '300px', value: 300 }
];

const iconSizeOptions = [
  { label: '14px', value: 14 },
  { label: '16px', value: 16 },
  { label: '18px (标准)', value: 18 },
  { label: '20px', value: 20 },
  { label: '22px', value: 22 },
  { label: '24px', value: 24 }
];
</script>

<template>
  <NDivider>{{ $t('theme.general.menuSettings.title') }}</NDivider>
  <div class="flex-col-stretch gap-12px">
    <SettingItem :label="$t('theme.general.menuSettings.siderWidth')">
      <NSelect
        v-model:value="themeStore.sider.width"
        :options="widthOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.menuSettings.collapsedWidth')">
      <NSelect
        v-model:value="themeStore.sider.collapsedWidth"
        :options="[
          { label: '48px', value: 48 },
          { label: '56px', value: 56 },
          { label: '64px (标准)', value: 64 },
          { label: '72px', value: 72 }
        ]"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.menuSettings.iconSize')">
      <NSelect
        v-model:value="themeStore.menuIconSize"
        :options="iconSizeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>
  </div>
</template>

<style scoped></style>