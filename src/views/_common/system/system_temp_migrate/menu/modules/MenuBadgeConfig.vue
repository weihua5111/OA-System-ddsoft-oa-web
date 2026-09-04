<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NInputNumber, NSelect, NSpace, NSwitch } from 'naive-ui';

import type { BadgeConfig } from '@/service/api/system/menu-badge';

interface Props {
  /** 红标配置 */
  modelValue: BadgeConfig;
  /** 是否显示 */
  visible?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  visible: true
});

const emit = defineEmits<{
  'update:modelValue': [value: BadgeConfig];
  'update:visible': [value: boolean];
  /** 保存配置 */
  save: [config: BadgeConfig];
  /** 重置配置 */
  reset: [];
}>();

/** 本地配置副本 */
const localConfig = shallowRef<BadgeConfig>({
  menuId: 0,
  isEnabled: false,
  badgeUrl: '',
  refreshInterval: 30,
  badgeFormat: 'number',
  customText: '',
  maxCount: 99
});

/** 红标格式选项 */
const formatOptions = [
  { label: '数字', value: 'number' },
  { label: '红点', value: 'dot' },
  { label: '自定义', value: 'custom' }
];

/** 刷新间隔选项（秒）*/
const intervalOptions = [
  { label: '不刷新', value: 0 },
  { label: '10秒', value: 10 },
  { label: '30秒', value: 30 },
  { label: '1分钟', value: 60 },
  { label: '5分钟', value: 300 },
  { label: '10分钟', value: 600 }
];

/** 监听外部配置变量*/
watch(
  () => props.modelValue,
  val => {
    if (val) {
      localConfig.value = { ...val };
    }
  },
  { immediate: true, deep: true }
);

/** 是否启用 */
const isEnabled = computed({
  get: () => localConfig.value.isEnabled,
  set: (val: boolean) => {
    localConfig.value = { ...localConfig.value, isEnabled: val };
    emit('update:modelValue', localConfig.value);
  }
});

/** 红标URL */
const badgeUrl = computed({
  get: () => localConfig.value.badgeUrl || '',
  set: (val: string) => {
    localConfig.value = { ...localConfig.value, badgeUrl: val };
    emit('update:modelValue', localConfig.value);
  }
});

/** 刷新间隔 */
const refreshInterval = computed({
  get: () => localConfig.value.refreshInterval || 30,
  set: (val: number) => {
    localConfig.value = { ...localConfig.value, refreshInterval: val };
    emit('update:modelValue', localConfig.value);
  }
});

/** 红标格式 */
const badgeFormat = computed({
  get: () => localConfig.value.badgeFormat || 'number',
  set: (val: 'number' | 'dot' | 'custom') => {
    localConfig.value = { ...localConfig.value, badgeFormat: val };
    emit('update:modelValue', localConfig.value);
  }
});

/** 自定义文本*/
const customText = computed({
  get: () => localConfig.value.customText || '',
  set: (val: string) => {
    localConfig.value = { ...localConfig.value, customText: val };
    emit('update:modelValue', localConfig.value);
  }
});

/** 最大数量*/
const maxCount = computed({
  get: () => localConfig.value.maxCount || 99,
  set: (val: number) => {
    localConfig.value = { ...localConfig.value, maxCount: val };
    emit('update:modelValue', localConfig.value);
  }
});

/** 是否显示高级选项 */
const showAdvanced = computed(() => isEnabled.value && badgeFormat.value !== 'dot');

/**
 * 保存配置
 */
function handleSave() {
  emit('save', localConfig.value);
}

/**
 * 重置配置
 */
function handleReset() {
  localConfig.value = {
    menuId: props.modelValue.menuId,
    isEnabled: false,
    badgeUrl: '',
    refreshInterval: 30,
    badgeFormat: 'number',
    customText: '',
    maxCount: 99
  };
  emit('reset');
}
</script>

<template>
  <div v-if="visible" class="menu-badge-config">
    <NForm label-placement="left" label-width="100" :show-feedback="false">
      <NFormItem :label="$t('page.system.menuBadge.enabled')">
        <NSwitch v-model:value="isEnabled" />
      </NFormItem>

      <template v-if="isEnabled">
        <NFormItem :label="$t('page.system.menuBadge.badgeUrl')">
          <NInput
            v-model:value="badgeUrl"
            :placeholder="$t('page.system.menuBadge.badgeUrlPlaceholder')"
            clearable
          />
        </NFormItem>

        <NFormItem :label="$t('page.system.menuBadge.refreshInterval')">
          <NSelect
            v-model:value="refreshInterval"
            :options="intervalOptions"
            style="width: 200px"
          />
        </NFormItem>

        <NFormItem :label="$t('page.system.menuBadge.badgeFormat')">
          <NSelect
            v-model:value="badgeFormat"
            :options="formatOptions"
            style="width: 200px"
          />
        </NFormItem>

        <template v-if="showAdvanced">
          <NFormItem v-if="badgeFormat === 'number'" :label="$t('page.system.menuBadge.maxCount')">
            <NInputNumber
              v-model:value="maxCount"
              :min="1"
              :max="9999"
              style="width: 200px"
            />
          </NFormItem>

          <NFormItem v-if="badgeFormat === 'custom'" :label="$t('page.system.menuBadge.customText')">
            <NInput
              v-model:value="customText"
              :placeholder="$t('page.system.menuBadge.customTextPlaceholder')"
              clearable
            />
          </NFormItem>
        </template>
      </template>

      <NSpace justify="end" class="mt-16px">
        <NButton @click="handleReset">{{ $t('common.reset') }}</NButton>
        <NButton type="primary" @click="handleSave">{{ $t('common.save') }}</NButton>
      </NSpace>
    </NForm>
  </div>
</template>

<style scoped lang="scss">
.menu-badge-config {
  padding: 16px;

  .mt-16px {
    margin-top: 16px;
  }
}
</style>
