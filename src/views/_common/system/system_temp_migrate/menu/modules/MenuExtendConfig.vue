<script setup lang="ts">
/**
 * 菜单扩展配置面板组件
 * 支持：红标配置、右键菜单、更多菜单等
 */
import { ref, watch } from 'vue';
import { NFormItem, NSwitch, NInput, NInputNumber, NGrid, NFormItemGi, NAlert } from 'naive-ui';

import { fetchGetMenuExtendConfig, fetchSaveMenuExtendConfig } from '@/service/api/system/menu-extend';
import { $t } from '@/locales';

defineOptions({
  name: 'MenuExtendConfig'
});

interface Props {
  menuId?: number;
  modelValue?: MenuExtendConfig;
}

interface MenuExtendConfig {
  // ========== 红标配置 ==========
  /** 红标开启?*/
  badgeEnabled?: boolean;
  /** 红标URL */
  badgeUrl?: string;
  /** 刷新间隔(秒) */
  badgeRefreshInterval?: number;
  /** 红标格式 */
  badgeFormat?: string;
  // ========== 右键菜单 ==========
  /** 右键菜单ID */
  contextMenuId?: number;
  // ========== 更多菜单 ==========
  /** 更多菜单开启?*/
  moreEnabled?: boolean;
  /** 更多样式: 0-默认 1-自定义*/
  moreStyle?: number;
}

const props = withDefaults(defineProps<Props>(), {
  menuId: undefined,
  modelValue: () => ({
    badgeEnabled: false,
    badgeUrl: '',
    badgeRefreshInterval: 30,
    badgeFormat: '',
    contextMenuId: undefined,
    moreEnabled: false,
    moreStyle: 0
  })
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: MenuExtendConfig): void;
  (e: 'change', value: MenuExtendConfig): void;
}>();

const localConfig = ref<MenuExtendConfig>({
  badgeEnabled: false,
  badgeUrl: '',
  badgeRefreshInterval: 30,
  badgeFormat: '',
  contextMenuId: undefined,
  moreEnabled: false,
  moreStyle: 0
});

const loading = ref(false);

// 初始化数据
async function initConfig() {
  if (props.menuId) {
    loading.value = true;
    try {
      const { data } = await fetchGetMenuExtendConfig(props.menuId);
      if (data) {
        localConfig.value = {
          badgeEnabled: data.badgeEnabled ?? false,
          badgeUrl: data.badgeUrl || '',
          badgeRefreshInterval: data.badgeRefreshInterval ?? 30,
          badgeFormat: data.badgeFormat || '',
          contextMenuId: data.contextMenuId,
          moreEnabled: data.moreEnabled ?? false,
          moreStyle: data.moreStyle ?? 0
        };
      }
    } finally {
      loading.value = false;
    }
  } else if (props.modelValue) {
    localConfig.value = { ...props.modelValue };
  }
}

// 保存配置
async function saveConfig() {
  if (props.menuId) {
    loading.value = true;
    try {
      await fetchSaveMenuExtendConfig({
        ...localConfig.value,
        menuId: props.menuId
      });
      window.$message?.success($t('common.updateSuccess'));
    } finally {
      loading.value = false;
    }
  }
  emit('update:modelValue', localConfig.value);
  emit('change', localConfig.value);
}

// 更新配置
function updateConfig() {
  emit('update:modelValue', localConfig.value);
  emit('change', localConfig.value);
}

watch(
  () => props.menuId,
  () => {
    initConfig();
  },
  { immediate: true }
);

watch(
  localConfig,
  () => {
    updateConfig();
  },
  { deep: true }
);

// 暴露方法
defineExpose({
  saveConfig,
  getConfig: () => localConfig.value
});
</script>

<template>
  <div class="menu-extend-config">
    <NAlert :title="$t('page.system.menu.extend.alertTitle')" type="info" class="mb-16px">
      {{ $t('page.system.menu.extend.alertDesc') }}
    </NAlert>

    <!-- 红标配置 -->
    <div class="config-section">
      <div class="section-title">{{ $t('page.system.menu.extend.badgeConfig') }}</div>

      <NGrid :cols="2" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
        <NFormItemGi :span="2" :label="$t('page.system.menu.extend.badgeEnabled')">
          <NSwitch v-model:value="localConfig.badgeEnabled" />
        </NFormItemGi>

        <NFormItemGi v-if="localConfig.badgeEnabled" :span="2" :label="$t('page.system.menu.extend.badgeUrl')">
          <NInput
            v-model:value="localConfig.badgeUrl"
            :placeholder="$t('page.system.menu.extend.badgeUrlPlaceholder')"
          />
        </NFormItemGi>

        <NFormItemGi v-if="localConfig.badgeEnabled" :span="1" :label="$t('page.system.menu.extend.badgeRefreshInterval')">
          <NInputNumber
            v-model:value="localConfig.badgeRefreshInterval"
            :min="5"
            :max="3600"
            :step="5"
            class="w-full"
          >
            <template #suffix>{{ $t('page.system.menu.extend.seconds') }}</template>
          </NInputNumber>
        </NFormItemGi>

        <NFormItemGi v-if="localConfig.badgeEnabled" :span="1" :label="$t('page.system.menu.extend.badgeFormat')">
          <NInput
            v-model:value="localConfig.badgeFormat"
            :placeholder="$t('page.system.menu.extend.badgeFormatPlaceholder')"
          />
        </NFormItemGi>
      </NGrid>
    </div>

    <!-- 右键菜单配置 -->
    <div class="config-section">
      <div class="section-title">{{ $t('page.system.menu.extend.contextMenuConfig') }}</div>

      <NGrid :cols="2" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
        <NFormItemGi :span="2" :label="$t('page.system.menu.extend.contextMenuId')">
          <NInputNumber
            v-model:value="localConfig.contextMenuId"
            :min="0"
            :placeholder="$t('page.system.menu.extend.contextMenuIdPlaceholder')"
            class="w-full"
          />
        </NFormItemGi>
      </NGrid>
    </div>

    <!-- 更多菜单配置 -->
    <div class="config-section">
      <div class="section-title">{{ $t('page.system.menu.extend.moreMenuConfig') }}</div>

      <NGrid :cols="2" :x-gap="16" :y-gap="12" responsive="screen" item-responsive>
        <NFormItemGi :span="2" :label="$t('page.system.menu.extend.moreEnabled')">
          <NSwitch v-model:value="localConfig.moreEnabled" />
        </NFormItemGi>

        <NFormItemGi v-if="localConfig.moreEnabled" :span="2" :label="$t('page.system.menu.extend.moreStyle')">
          <NSwitch
            v-model:value="localConfig.moreStyle"
            :checked-value="1"
            :unchecked-value="0"
          />
          <span class="ml-8px">{{ localConfig.moreStyle === 1 ? '自定义' : '默认' }}</span>
        </NFormItemGi>
      </NGrid>
    </div>
  </div>
</template>

<style scoped lang="scss">
.menu-extend-config {
  padding: 8px 0;

  .config-section {
    margin-bottom: 20px;
    padding: 12px;
    background: var(--n-color);
    border-radius: 6px;
    border: 1px solid var(--n-border-color);

    .section-title {
      font-size: 14px;
      font-weight: 500;
      color: var(--n-text-color-1);
      margin-bottom: 12px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--n-border-color);
    }
  }
}
</style>
