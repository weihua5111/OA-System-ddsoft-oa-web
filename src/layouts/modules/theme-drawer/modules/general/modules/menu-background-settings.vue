<script setup lang="ts">
import { ref } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { UploadFileInfo } from 'naive-ui';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'MenuBackgroundSettings'
});

const themeStore = useThemeStore();
const menuBgFileList = ref<UploadFileInfo[]>([]);

const backgroundTypeOptions = [
  { label: $t('theme.general.menuBackground.typeNone'), value: 'none' },
  { label: $t('theme.general.menuBackground.typeColor'), value: 'color' },
  { label: $t('theme.general.menuBackground.typeGradient'), value: 'gradient' },
  { label: $t('theme.general.menuBackground.typeImage'), value: 'image' }
];

const repeatOptions = [
  { label: $t('theme.general.menuBackground.repeatNo'), value: 'no-repeat' },
  { label: $t('theme.general.menuBackground.repeatYes'), value: 'repeat' },
  { label: $t('theme.general.menuBackground.repeatX'), value: 'repeat-x' },
  { label: $t('theme.general.menuBackground.repeatY'), value: 'repeat-y' }
];

const sizeOptions = [
  { label: $t('theme.general.menuBackground.sizeCover'), value: 'cover' },
  { label: $t('theme.general.menuBackground.sizeContain'), value: 'contain' },
  { label: $t('theme.general.menuBackground.sizeAuto'), value: 'auto' }
];

const gradientPresets = [
  'linear-gradient(180deg, #1a1a2e 0%, #16213e 100%)',
  'linear-gradient(180deg, #0f3460 0%, #16213e 100%)',
  'linear-gradient(180deg, #533483 0%, #16213e 100%)',
  'linear-gradient(180deg, #e94560 0%, #16213e 100%)',
  'linear-gradient(180deg, #2c3e50 0%, #34495e 100%)',
  'linear-gradient(180deg, #1e3c72 0%, #2a5298 100%)',
  'linear-gradient(180deg, #0f2027 0%, #203a43 50%, #2c5364 100%)',
  'linear-gradient(180deg, #141e30 0%, #243b55 100%)'
];

function applyGradient(preset: string) {
  themeStore.menuBackground.gradient = preset;
}

/** 20260831-陈伟华-菜单背景图本地上传 */
async function handleMenuBgUpload({ file }: { file: UploadFileInfo }) {
  const raw = file.file as File;
  if (!raw) return;
  try {
    const uploaded = await uploadFile(raw, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const fileHref = fileInfo?.fileHref || '';
    const url = fileHref.split('?')[0];
    themeStore.menuBackground.image = url;
    menuBgFileList.value = [{ id: 'menu-bg', name: raw.name, status: 'finished', url } as UploadFileInfo];
  } catch {
    menuBgFileList.value = [];
  }
}
</script>

<template>
  <NDivider>{{ $t('theme.general.menuBackground.title') }}</NDivider>
  <div class="flex-col-stretch gap-12px">
    <!-- 背景类型 -->
    <SettingItem :label="$t('theme.general.menuBackground.type')">
      <NSelect
        v-model:value="themeStore.menuBackground.type"
        :options="backgroundTypeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <!-- 纯色背景 -->
    <template v-if="themeStore.menuBackground.type === 'color'">
      <SettingItem :label="$t('theme.general.menuBackground.color')">
        <NColorPicker
          v-model:value="themeStore.menuBackground.color"
          size="small"
          style="width: 120px"
        />
      </SettingItem>
    </template>

    <!-- 渐变背景 -->
    <template v-if="themeStore.menuBackground.type === 'gradient'">
      <SettingItem :label="$t('theme.general.menuBackground.gradient')">
        <NInput
          v-model:value="themeStore.menuBackground.gradient"
          size="small"
          class="w-180px"
          placeholder="linear-gradient(...)"
        />
      </SettingItem>
      <div class="flex flex-wrap gap-6px">
        <div
          v-for="preset in gradientPresets"
          :key="preset"
          class="h-24px w-24px cursor-pointer border border-primary/10 rounded-4px transition-transform hover:scale-110"
          :style="{ background: preset }"
          :class="{ 'ring-2 ring-primary': themeStore.menuBackground.gradient === preset }"
          @click="applyGradient(preset)"
        />
      </div>
    </template>

    <!-- 背景图 -->
    <template v-if="themeStore.menuBackground.type === 'image'">
      <SettingItem :label="$t('theme.general.menuBackground.imageUrl')">
        <NInput
          v-model:value="themeStore.menuBackground.image"
          size="small"
          class="w-180px"
          placeholder="https://..."
        />
      </SettingItem>
      <!-- 20260831-陈伟华-菜单背景图本地上传 -->
      <SettingItem :label="$t('theme.general.menuBackground.upload')">
        <NUpload
          v-model:file-list="menuBgFileList"
          :max="1"
          :custom-request="handleMenuBgUpload"
          accept="image/*"
        >
          <NButton size="small" type="primary">{{ $t('theme.general.menuBackground.uploadBtn') }}</NButton>
        </NUpload>
      </SettingItem>
      <SettingItem :label="$t('theme.general.menuBackground.repeat')">
        <NSelect
          v-model:value="themeStore.menuBackground.repeat"
          :options="repeatOptions"
          size="small"
          class="w-140px"
        />
      </SettingItem>
      <SettingItem :label="$t('theme.general.menuBackground.size')">
        <NSelect
          v-model:value="themeStore.menuBackground.size"
          :options="sizeOptions"
          size="small"
          class="w-140px"
        />
      </SettingItem>
    </template>
  </div>
</template>

<style scoped></style>
