<script setup lang="ts">
import { ref, computed } from 'vue';
import {
  NInput,
  NSpace,
  NButton,
  NTag
} from 'naive-ui';
import type { Note } from '@/types/api/note';

const props = defineProps<{
  note: Note | null;
}>();

const emit = defineEmits<{
  (e: 'save', data: { title: string; content: string; labels: string[] }): void;
  (e: 'close'): void;
}>();

const title = ref(props.note?.noteTitle || '');
const content = ref(props.note?.noteContent || '');
const labels = ref<string[]>(props.note?.noteLabelList?.map(l => l.labelName) || []);
const newLabel = ref('');

function addLabel() {
  if (newLabel.value && !labels.value.includes(newLabel.value)) {
    labels.value.push(newLabel.value);
    newLabel.value = '';
  }
}

function removeLabel(label: string) {
  const index = labels.value.indexOf(label);
  if (index > -1) {
    labels.value.splice(index, 1);
  }
}

function handleSave() {
  if (!title.value.trim()) {
    window.$message.warning('请输入标题');
    return;
  }
  emit('save', {
    title: title.value,
    content: content.value,
    labels: labels.value
  });
}

function handleClose() {
  emit('close');
}
</script>

<template>
  <div class="note-editor">
    <NSpace vertical :size="16" style="width: 100%">
      <NInput
        v-model:value="title"
        placeholder="请输入笔记标题"
        size="large"
        :autofocus="true"
      />

      <NSpace align="center">
        <NInput
          v-model:value="newLabel"
          placeholder="添加标签"
          size="small"
          style="width: 120px"
          @keyup.enter="addLabel"
        />
        <NButton size="small" @click="addLabel">添加</NButton>
      </NSpace>

      <NSpace v-if="labels.length > 0">
        <NTag
          v-for="label in labels"
          :key="label"
          closable
          @close="removeLabel(label)"
        >
          {{ label }}
        </NTag>
      </NSpace>

      <textarea
        v-model="content"
        class="content-editor"
        placeholder="请输入笔记内容..."
      ></textarea>

      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton type="primary" @click="handleSave">保存</NButton>
      </NSpace>
    </NSpace>
  </div>
</template>

<style scoped>
.note-editor {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.content-editor {
  width: 100%;
  min-height: 400px;
  padding: 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  resize: vertical;
  font-size: 14px;
  line-height: 1.6;
}

.content-editor:focus {
  outline: none;
  border-color: #40a9ff;
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}
</style>
