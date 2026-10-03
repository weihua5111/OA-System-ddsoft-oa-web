<script setup lang="ts">
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'MenuHeightSettings'
});

const themeStore = useThemeStore();

const menuHeightOptions = [
  { label: '32px (紧凑)', value: '32' },
  { label: '36px', value: '36' },
  { label: '40px (标准)', value: '40' },
  { label: '44px', value: '44' },
  { label: '48px (宽松)', value: '48' },
  { label: '52px', value: '52' },
  { label: '56px', value: '56' }
];

function handleMenuHeightChange(val: string | number) {
  const num = typeof val === 'string' ? Number.parseInt(val, 10) : val;
  if (!Number.isNaN(num) && num >= 20 && num <= 120) {
    themeStore.menuItemHeight = num;
  }
}
</script>

<template>
  <NDivider>{{ $t('theme.general.menuHeight.title') }}</NDivider>
  <div class="flex-col-stretch gap-12px">
    <SettingItem :label="$t('theme.general.menuHeight.item')">
      <NSelect
        :value="String(themeStore.menuItemHeight)"
        :options="menuHeightOptions"
        filterable
        tag
        size="small"
        class="w-140px"
        @update:value="(val: string | number) => handleMenuHeightChange(val)"
      />
    </SettingItem>
  </div>
</template>

<style scoped></style>
