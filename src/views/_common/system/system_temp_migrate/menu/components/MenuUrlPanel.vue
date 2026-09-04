<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { NCard, NFormItem, NInput, NSelect, NSwitch, NSpace, NButton, NAlert } from 'naive-ui';


defineOptions({
  name: 'MenuUrlPanel'
});

interface Props {
  modelValue: MenuUrlConfig;
}

const props = defineProps<Props>();

interface Emits {
  (e: 'update:modelValue', value: MenuUrlConfig): void;
}

const emit = defineEmits<Emits>();

export interface MenuUrlConfig {
  href: string;
  urlType: string;
  urlCorresponding: string;
  urlOpen: string;
  target: string;
  isExternal: boolean;
}

const localConfig = ref<MenuUrlConfig>({
  href: '',
  urlType: '0',
  urlCorresponding: '',
  urlOpen: '0',
  target: '_self',
  isExternal: false
});

const urlTypeOptions = [
  { value: '0', label: '内部链接' },
  { value: '1', label: '外部链接' },
  { value: '2', label: '添加到菜单' },
];

const urlOpenOptions = [
  { value: '0', label: '当前窗口' },
  { value: '1', label: '新窗口' },
  { value: '2', label: '新标签页' },
];

watch(
  () => props.modelValue,
  val => {
    localConfig.value = { ...val };
  },
  { immediate: true, deep: true }
);

watch(
  () => localConfig.value,
  val => {
    emit('update:modelValue', { ...val });
  },
  { deep: true }
);

function handleUrlTypeChange(value: string) {
  if (value === '1') {
    localConfig.value.isExternal = true;
  } else {
    localConfig.value.isExternal = false;
  }
}

function handleOpenWindow() {
  if (localConfig.value.href) {
    const target = localConfig.value.urlOpen === '1' ? '_blank' : '_self';
    window.open(localConfig.value.href, target);
  }
}
</script>

<template>
  <NCard title="URL配置" :bordered="false" size="small">
    <NSpace vertical :size="12">
      <NFormItem label="链接类型" path="urlType">
        <NSelect
          v-model:value="localConfig.urlType"
          :options="urlTypeOptions"
          placeholder="请选择链接类型"
          @update:value="handleUrlTypeChange"
        />
      </NFormItem>

      <NFormItem v-if="localConfig.urlType !== '2'" label="链接地址" path="href">
        <NInput
          v-model:value="localConfig.href"
          placeholder="请输入链接的地址，例如：https://example.com"
        />
      </NFormItem>

      <NFormItem v-if="localConfig.urlType === '2'" label="对应菜单" path="urlCorresponding">
        <NInput
          v-model:value="localConfig.urlCorresponding"
          placeholder="请输入菜单路径"
        />
      </NFormItem>

      <NFormItem v-if="localConfig.urlType !== '0'" label="打开方式" path="urlOpen">
        <NSelect
          v-model:value="localConfig.urlOpen"
          :options="urlOpenOptions"
          placeholder="请选择打开方式"
        />
      </NFormItem>

      <NFormItem v-if="localConfig.href" label="预览内容">
        <NSpace>
          <span class="link-preview">{{ localConfig.href }}</span>
          <NButton size="small" @click="handleOpenWindow">
            <template #icon>
              <n-icon aria-hidden="true"><i class="i-material-symbols-open-in-new" /></n-icon>
            </template>
            预览
          </NButton>
        </NSpace>
      </NFormItem>

      <NAlert v-if="localConfig.isExternal" type="warning" :show-icon="true">
        外部链接会使用新窗口打开，请确保链接地址安全可靠
      </NAlert>
    </NSpace>
  </NCard>
</template>

<style scoped>
.link-preview {
  max-width: 300px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--n-text-color-3);
  font-size: 12px;
}
</style>