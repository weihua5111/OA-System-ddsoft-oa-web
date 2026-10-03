<script setup lang="ts">
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'FontSizeSettings'
});

const themeStore = useThemeStore();

const fontSizeOptions = [
  { label: '12px', value: '12' },
  { label: '13px', value: '13' },
  { label: '14px (标准)', value: '14' },
  { label: '15px', value: '15' },
  { label: '16px', value: '16' },
  { label: '18px', value: '18' },
  { label: '20px', value: '20' }
];

function handleFontSizeChange(key: 'base' | 'header' | 'sider' | 'tab' | 'content', val: string | number) {
  const num = typeof val === 'string' ? Number.parseInt(val, 10) : val;
  if (!Number.isNaN(num) && num >= 8 && num <= 72) {
    themeStore.fontSize[key] = num;
  }
}
</script>

<template>
  <NDivider>{{ $t('theme.general.fontSize.title') }}</NDivider>
  <div class="flex-col-stretch gap-12px">
    <SettingItem :label="$t('theme.general.fontSize.base')">
      <NSelect
        :value="String(themeStore.fontSize.base)"
        :options="fontSizeOptions"
        filterable
        tag
        size="small"
        class="w-140px"
        @update:value="(val: string | number) => handleFontSizeChange('base', val)"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.header')">
      <NSelect
        :value="String(themeStore.fontSize.header)"
        :options="fontSizeOptions"
        filterable
        tag
        size="small"
        class="w-140px"
        @update:value="(val: string | number) => handleFontSizeChange('header', val)"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.sider')">
      <NSelect
        :value="String(themeStore.fontSize.sider)"
        :options="fontSizeOptions"
        filterable
        tag
        size="small"
        class="w-140px"
        @update:value="(val: string | number) => handleFontSizeChange('sider', val)"
      />
    </SettingItem>

    <!-- 20260902-陈伟华-菜单文字颜色：方便设置菜单背景时搭配字体颜色；为空保持系统默认色 -->
    <SettingItem :label="$t('theme.general.fontSize.menuTextColor')">
      <NColorPicker v-model:value="themeStore.menuTextColor" size="small" class="w-140px" :show-alpha="false" />
    </SettingItem>

    <!-- 20260902-陈伟华-菜单选中文字颜色：区分选中态，与默认态分开；为空回退到菜单文字颜色 -->
    <SettingItem :label="$t('theme.general.fontSize.activeTextColor')">
      <NColorPicker v-model:value="themeStore.activeTextColor" size="small" class="w-140px" :show-alpha="false" />
    </SettingItem>

    <!-- 20260902-陈伟华-菜单选中背景颜色：高亮当前选中项；为空使用系统默认选中背景 -->
    <SettingItem :label="$t('theme.general.fontSize.activeBgColor')">
      <NColorPicker v-model:value="themeStore.activeBgColor" size="small" class="w-140px" :show-alpha="false" />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.tab')">
      <NSelect
        :value="String(themeStore.fontSize.tab)"
        :options="fontSizeOptions"
        filterable
        tag
        size="small"
        class="w-140px"
        @update:value="(val: string | number) => handleFontSizeChange('tab', val)"
      />
    </SettingItem>

    <SettingItem :label="$t('theme.general.fontSize.content')">
      <NSelect
        :value="String(themeStore.fontSize.content)"
        :options="fontSizeOptions"
        filterable
        tag
        size="small"
        class="w-140px"
        @update:value="(val: string | number) => handleFontSizeChange('content', val)"
      />
    </SettingItem>
  </div>
</template>

<style scoped></style>
