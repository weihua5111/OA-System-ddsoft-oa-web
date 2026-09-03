<script setup lang="ts">
/**
 * 参与人选择组件
 */
import { ref, computed } from 'vue';
import {
  NButton,
  NSpace,
  NTag,
  NAvatar,
  NIcon,
  NPopover
} from 'naive-ui';
;

const props = defineProps<{
  modelValue: Array<{ id: number; name: string; photo?: string }>;
  multiple?: boolean;
  placeholder?: string;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: Array<{ id: number; name: string; photo?: string }>): void;
  (e: 'select'): void;
}>();

/** 参与人列表 */
const selectedList = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
});

/** 显示用户选择器 */
const showUserSelector = ref(false);

/** 用户头像URL前缀 */
const imgUrl = '/api';

/** 添加参与人 */
function handleAdd() {
  // TODO: 打开用户选择器弹窗
  showUserSelector.value = true;
}

/** 移除参与人 */
function handleRemove(index: number) {
  selectedList.value = selectedList.value.filter((_, i) => i !== index);
}

/** 头像加载失败 */
function handleAvatarError(e: Event) {
  const img = e.target as HTMLImageElement;
  img.src = '/assets/images/avatar.png';
}
</script>

<template>
  <div class="participant-select">
    <NSpace>
      <div
        v-for="(user, index) in selectedList"
        :key="user.id"
        class="user-item"
      >
        <NAvatar
          :size="32"
          :src="imgUrl + user.photo"
          @error="handleAvatarError"
        >
          {{ user.name?.charAt(0) }}
        </NAvatar>
        <span class="user-name">{{ user.name }}</span>
        <NIcon
          :component="CloseOutline"
          class="remove-icon"
          @click="handleRemove(index)" aria-hidden="true"
        />
      </div>

      <NButton
        v-if="!multiple || selectedList.length === 0"
        quaternary
        @click="handleAdd"
      >
        <template #icon>
          <NIcon :component="AddOutline" aria-hidden="true" />
        </template>
        添加
      </NButton>
    </NSpace>

    <div v-if="selectedList.length === 0" class="placeholder">
      {{ placeholder || '请选择参与人' }}
    </div>
  </div>
</template>

<style scoped lang="scss">
.participant-select {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 4px 8px;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  background: var(--hover-bg-color);

  .user-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    background: rgb(var(--container-bg-color));
    border-radius: 4px;
    border: 1px solid #e8e8e8;

    .user-name {
      font-size: 13px;
      max-width: 80px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .remove-icon {
      font-size: 14px;
      cursor: pointer;
      color: #999;

      &:hover {
        color: #f56c6c;
      }
    }
  }

  .placeholder {
    color: #bbb;
    font-size: 13px;
  }
}
</style>
