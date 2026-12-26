<script setup lang="ts">
import { computed } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'ThemeColor'
});

const themeStore = useThemeStore();

// vue-tsc 对 setup-maybe-ref 的 store 绑定在模板里直接访问其 ref/getter 字段时会误判为
// 仍需 .value（TS2339: Property 'value' does not exist on type 'Store'）。
// 在脚本侧显式解包为顶层 computed 供模板绑定，get/set 与直接读写 store 完全等价。
const recommendColorModel = computed({
  get: () => themeStore.recommendColor,
  set: (value: boolean) => {
    themeStore.recommendColor = value;
  }
});
const infoFollowPrimaryModel = computed({
  get: () => themeStore.isInfoFollowPrimary,
  set: (value: boolean) => {
    themeStore.isInfoFollowPrimary = value;
  }
});
const themeColorMap = computed(() => themeStore.themeColors);

function handleUpdateColor(color: string, key: App.Theme.ThemeColorKey) {
  themeStore.updateThemeColors(key, color);
}

const swatches: string[] = [
  '#3b82f6',
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#0ea5e9',
  '#06b6d4',
  '#f43f5e',
  '#ef4444',
  '#ec4899',
  '#d946ef',
  '#f97316',
  '#f59e0b',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#10b981'
];
</script>

<template>
  <NDivider>{{ $t('theme.appearance.themeColor.title') }}</NDivider>
  <div class="flex-col-stretch gap-12px">
    <SettingItem key="recommend-color" :label="$t('theme.appearance.recommendColor')">
      <template #suffix>
        <NTooltip>
          <template #trigger>
            <span class="cursor-help">
              <NIcon :size="16" aria-hidden="true"><i class="i-material-symbols-help-outline" /></NIcon>
            </span>
          </template>
          <p>
            <span class="pr-12px">{{ $t('theme.appearance.recommendColorDesc') }}</span>
            <br />
            <NButton
              text
              tag="a"
              href="https://uicolors.app/create"
              target="_blank"
              rel="noopener noreferrer"
              class="text-gray"
            >
              https://uicolors.app/create
            </NButton>
          </p>
        </NTooltip>
      </template>
      <NSwitch v-model:value="recommendColorModel" />
    </SettingItem>

    <SettingItem v-for="(_, key) in themeColorMap" :key="key" :label="$t(`theme.appearance.themeColor.${key}`)">
      <template v-if="key === 'info'" #suffix>
        <NCheckbox v-model:checked="infoFollowPrimaryModel">
          {{ $t('theme.appearance.themeColor.followPrimary') }}
        </NCheckbox>
      </template>
      <NColorPicker
        class="w-90px"
        :value="themeColorMap[key]"
        :disabled="key === 'info' && infoFollowPrimaryModel"
        :show-alpha="false"
        :swatches="swatches"
        @update:value="handleUpdateColor($event, key)"
      />
    </SettingItem>
  </div>
</template>

<style scoped></style>
