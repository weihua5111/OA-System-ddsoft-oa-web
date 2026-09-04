<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { NModal, NGrid, NGridItem, NInput, NButton, NScrollbar, NEmpty } from 'naive-ui';


defineOptions({
  name: 'IconSelector'
});

interface Props {
  visible: boolean;
  modelValue?: string;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  modelValue: ''
});

interface Emits {
  (e: 'update:visible', value: boolean): void;
  (e: 'update:modelValue', value: string): void;
  (e: 'confirm', value: string): void;
}

const emit = defineEmits<Emits>();

const localValue = ref(props.modelValue);
const searchValue = ref('');

const iconSets = {
  'Material Symbols': [
    'material-symbols:home-outline',
    'material-symbols:search',
    'material-symbols:settings-outline',
    'material-symbols:person-outline',
    'material-symbols:notifications-outline',
    'material-symbols:menu',
    'material-symbols:add',
    'material-symbols:edit',
    'material-symbols:delete-outline',
    'material-symbols:visibility-outline',
    'material-symbols:download',
    'material-symbols:upload',
    'material-symbols:share',
    'material-symbols:print',
    'material-symbols:close',
    'material-symbols:check',
    'material-symbols:arrow-back',
    'material-symbols:arrow-forward',
    'material-symbols:arrow-upward',
    'material-symbols:arrow-downward',
    'material-symbols:refresh',
    'material-symbols:fullscreen',
    'material-symbols:fullscreen-exit',
    'material-symbols:info-outline',
    'material-symbols:warning-outline',
    'material-symbols:error-outline',
    'material-symbols:help-outline',
    'material-symbols:lock-outline',
    'material-symbols:lock-open-outline'
  ],
  'Remix Icons': [
    'ri:home-line',
    'ri:search-line',
    'ri:settings-line',
    'ri:user-line',
    'ri:notification-line',
    'ri:menu-line',
    'ri:add-line',
    'ri:edit-line',
    'ri:delete-bin-line',
    'ri:eye-line',
    'ri:download-line',
    'ri:upload-line',
    'ri:share-line',
    'ri:printer-line',
    'ri:close-line',
    'ri:check-line',
    'ri:arrow-left-line',
    'ri:arrow-right-line',
    'ri:arrow-up-line',
    'ri:arrow-down-line',
    'ri:refresh-line',
    'ri:fullscreen-line',
    'ri:information-line',
    'ri:alert-line',
    'ri:error-warning-line',
    'ri:question-line',
    'ri:lock-line',
    'ri:lock-unlock-line'
  ]
};

const filteredIcons = computed(() => {
  const result: Record<string, string[]> = {};

  for (const [setName, icons] of Object.entries(iconSets)) {
    const filtered = icons.filter(icon =>
      icon.toLowerCase().includes(searchValue.value.toLowerCase())
    );
    if (filtered.length > 0) {
      result[setName] = filtered;
    }
  }

  return result;
});

function handleSelect(icon: string) {
  localValue.value = icon;
}

function handleConfirm() {
  emit('update:modelValue', localValue.value);
  emit('confirm', localValue.value);
  emit('update:visible', false);
}

function handleCancel() {
  emit('update:visible', false);
}

watch(
  () => props.modelValue,
  val => {
    localValue.value = val;
  }
);

watch(
  () => props.visible,
  val => {
    if (val) {
      searchValue.value = '';
    }
  }
);
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="选择图标"
    :width="680"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
  >
    <NSpace vertical :size="16">
      <NInput
        v-model:value="searchValue"
        placeholder="搜索图标..."
        clearable
      >
        <template #prefix>
          <n-icon aria-hidden="true"><i class="i-material-symbols:search" /></n-icon>
        </template>
      </NInput>

      <NEmpty v-if="Object.keys(filteredIcons).length === 0" description="未找到匹配的图标" />

      <NScrollbar style="max-height: 400px">
        <div v-for="(icons, setName) in filteredIcons" :key="setName" class="icon-set">
          <div class="icon-set-title">{{ setName }}</div>
          <NGrid :cols="8" :x-gap="12" :y-gap="12">
            <NGridItem
              v-for="icon in icons"
              :key="icon"
              class="icon-item"
              :class="{ selected: localValue === icon }"
              @click="handleSelect(icon)"
            >
              <component :is="() => getIconComponent(icon)" />
              <span class="icon-name">{{ icon.split(':')[1] }}</span>
            </NGridItem>
          </NGrid>
        </div>
      </NScrollbar>

      <div v-if="localValue" class="selected-preview">
        <span>已选择：</span>
        <component :is="() => getIconComponent(localValue)" />
        <span class="selected-name">{{ localValue }}</span>
      </div>
    </NSpace>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">取消</NButton>
        <NButton type="primary" @click="handleConfirm">确定</NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<script lang="ts">
import { defineComponent, h } from 'vue';

export default defineComponent({
  name: 'IconSelectorScript'
});

export function getIconComponent(iconName: string) {
  // Return a simple span with icon class for rendering
  return () => h('span', { class: ['icon-display', iconName] });
}
</script>

<style scoped lang="scss">
.icon-set {
  margin-bottom: 24px;
}

.icon-set-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--n-text-color-2);
}

.icon-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 12px 8px;
  border-radius: 8px;
  cursor: pointer;
  transition: transform 0.2s, opacity 0.2s, background-color 0.2s, border-color 0.2s, color 0.2s, box-shadow 0.2s;
  border: 2px solid transparent;

  &:hover {
    background-color: var(--n-color-hover);
  }

  &.selected {
    border-color: var(--n-primary-color);
    background-color: var(--n-primary-color-hover);
  }
}

.icon-name {
  font-size: 10px;
  margin-top: 4px;
  text-align: center;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
}

.selected-preview {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px;
  background: var(--n-color);
  border-radius: 8px;
}

.selected-name {
  font-size: 12px;
  color: var(--n-text-color-2);
}
</style>
