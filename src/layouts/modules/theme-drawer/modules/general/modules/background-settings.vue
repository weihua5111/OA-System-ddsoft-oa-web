<script setup lang="ts">
import { ref } from 'vue';
import { useThemeStore } from '@/store/modules/theme';
import { $t } from '@/locales';
import { uploadFile } from '@/service/api/system/personal-setting';
import type { UploadFileInfo } from 'naive-ui';
import SettingItem from '../../../components/setting-item.vue';

defineOptions({
  name: 'BackgroundSettings'
});

const themeStore = useThemeStore();
const bgFileList = ref<UploadFileInfo[]>([]);

const backgroundTypeOptions = [
  { label: $t('theme.general.background.typeNone'), value: 'none' },
  { label: $t('theme.general.background.typeColor'), value: 'color' },
  { label: $t('theme.general.background.typeGradient'), value: 'gradient' },
  { label: $t('theme.general.background.typeImage'), value: 'image' }
];

const repeatOptions = [
  { label: $t('theme.general.background.repeatNo'), value: 'no-repeat' },
  { label: $t('theme.general.background.repeatYes'), value: 'repeat' },
  { label: $t('theme.general.background.repeatX'), value: 'repeat-x' },
  { label: $t('theme.general.background.repeatY'), value: 'repeat-y' }
];

const sizeOptions = [
  { label: $t('theme.general.background.sizeCover'), value: 'cover' },
  { label: $t('theme.general.background.sizeContain'), value: 'contain' },
  { label: $t('theme.general.background.sizeAuto'), value: 'auto' }
];

const gradientPresets = [
  'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
  'linear-gradient(135deg, #f5f7fa 0%, #c3cfe2 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
  'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
  'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
  'linear-gradient(135deg, #ff9a9e 0%, #fecfef 99%, #fecfef 100%)',
  'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
  'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
  'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
  'linear-gradient(135deg, #fa709a 0%, #fee140 100%)'
];

function applyGradient(preset: string) {
  themeStore.background.gradient = preset;
}

/** 20260831-陈伟华-背景图本地上传 */
async function handleBgUpload({ file }: { file: UploadFileInfo }) {
  const raw = file.file as File;
  if (!raw) return;
  try {
    const uploaded = await uploadFile(raw, 'filemanager');
    const fileInfo = Array.isArray(uploaded) ? uploaded[0] : uploaded;
    const fileHref = fileInfo?.fileHref || '';
    const url = fileHref.split('?')[0]; // 去掉参数
    themeStore.background.image = url;
    bgFileList.value = [{ id: 'bg', name: raw.name, status: 'finished', url } as UploadFileInfo];
  } catch {
    bgFileList.value = [];
  }
}
</script>

<template>
  <NDivider>{{ $t('theme.general.background.title') }}</NDivider>
  <div class="flex-col-stretch gap-12px">
    <SettingItem :label="$t('theme.general.background.type')">
      <NSelect
        v-model:value="themeStore.background.type"
        :options="backgroundTypeOptions"
        size="small"
        class="w-140px"
      />
    </SettingItem>

    <template v-if="themeStore.background.type === 'color'">
      <SettingItem :label="$t('theme.general.background.color')">
        <NColorPicker
          v-model:value="themeStore.background.color"
          size="small"
          style="width: 120px"
        />
      </SettingItem>
    </template>

    <template v-if="themeStore.background.type === 'gradient'">
      <SettingItem :label="$t('theme.general.background.gradient')">
        <NInput
          v-model:value="themeStore.background.gradient"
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
          :class="{ 'ring-2 ring-primary': themeStore.background.gradient === preset }"
          @click="applyGradient(preset)"
        />
      </div>
    </template>

    <template v-if="themeStore.background.type === 'image'">
      <SettingItem :label="$t('theme.general.background.imageUrl')">
        <NInput
          v-model:value="themeStore.background.image"
          size="small"
          class="w-180px"
          placeholder="https://..."
        />
      </SettingItem>
      <!-- 20260831-陈伟华-背景图本地上传 -->
      <SettingItem :label="$t('theme.general.background.upload')">
        <NUpload
          v-model:file-list="bgFileList"
          :max="1"
          :custom-request="handleBgUpload"
          accept="image/*"
        >
          <NButton size="small" type="primary">{{ $t('theme.general.background.uploadBtn') }}</NButton>
        </NUpload>
      </SettingItem>
      <SettingItem :label="$t('theme.general.background.repeat')">
        <NSelect
          v-model:value="themeStore.background.repeat"
          :options="repeatOptions"
          size="small"
          class="w-140px"
        />
      </SettingItem>
      <SettingItem :label="$t('theme.general.background.size')">
        <NSelect
          v-model:value="themeStore.background.size"
          :options="sizeOptions"
          size="small"
          class="w-140px"
        />
      </SettingItem>
    </template>
  </div>
</template>

<style scoped></style>