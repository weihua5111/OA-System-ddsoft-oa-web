<script setup lang="ts">
/**
 * 轮播图名称编辑弹窗
 */
import { ref, watch } from 'vue';
import { NButton, NInput, NModal, NSpace } from 'naive-ui';
import { $t } from '@/locales';

const props = defineProps<{
  visible: boolean;
  name: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'confirm', name: string): void;
}>();

const localName = ref('');

watch(
  () => props.visible,
  val => {
    if (val) {
      localName.value = props.name;
    }
  }
);

function handleConfirm() {
  const trimmed = localName.value.trim();
  if (!trimmed) return;
  emit('confirm', trimmed);
}

function handleCancel() {
  emit('update:visible', false);
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    :title="$t('portal.carousel.editNameTitle')"
    :width="400"
    :mask-closable="false"
    @update:show="val => emit('update:visible', val)"
  >
    <NInput
      v-model:value="localName"
      :placeholder="$t('portal.carousel.namePlaceholder')"
      maxlength="50"
      show-count
      @keyup.enter="handleConfirm"
    />

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleCancel">{{ $t('common.cancel') }}</NButton>
        <NButton type="primary" :disabled="!localName.trim()" @click="handleConfirm">
          {{ $t('portal.common.ok') }}
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>
