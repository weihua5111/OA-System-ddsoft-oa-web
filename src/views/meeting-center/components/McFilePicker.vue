<script setup lang="ts">
// 20261218-chenweihua：会议/议程附件选择器（新建会议、议程条目共用）。
// 依赖：demo/upload（统一附件接口，模块 meeting）、demo/store（pushToast）。
// 被依赖：meeting.vue（会议附件、议程行附件）、detail.vue（议程编辑附件）。
// 约束：选择即上传（不依赖会议 id，拿 fileHref 即可挂到任意实体）；父组件持有数组，本组件只 emit add/remove。
import { ref } from 'vue';
import { NButton } from 'naive-ui';
import { pushToast } from '../demo/store';
import { type UploadedMeetingFile, formatFileSize, uploadMeetingFile } from '../demo/upload';
import type { MeetingFile } from '../demo/types';

withDefaults(defineProps<{ files: MeetingFile[]; editable?: boolean; label?: string }>(), {
  editable: true,
  label: '上传附件'
});

const emit = defineEmits<{ (e: 'add', file: MeetingFile): void; (e: 'remove', id: string): void }>();

defineOptions({ name: 'McFilePicker' });

const input = ref<HTMLInputElement | null>(null);
const uploading = ref(false);

async function onPicked(e: Event): Promise<void> {
  const el = e.target as HTMLInputElement;
  const list = el.files ? Array.from(el.files) : [];
  el.value = '';
  if (!list.length || uploading.value) return;
  uploading.value = true;
  // 并行上传：单个失败只影响该文件，不打断其余
  const results = await Promise.all(
    list.map(async (file): Promise<{ file: File; up?: UploadedMeetingFile; err?: unknown }> => {
      try {
        return { file, up: await uploadMeetingFile(file) };
      } catch (err) {
        return { file, err };
      }
    })
  );
  results.forEach(r => {
    if (r.up) {
      emit('add', {
        id: `f${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
        name: r.up.name,
        url: r.up.url,
        size: r.up.size,
        fileType: r.up.fileType
      });
      return;
    }
    const reason = r.err instanceof Error && r.err.message ? r.err.message : '请稍后重试';
    pushToast('error', `「${r.file.name}」上传失败：${reason}`);
  });
  uploading.value = false;
}
</script>

<template>
  <div class="file-picker">
    <span v-for="f in files" :key="f.id" class="file-chip">
      <a :href="f.url" target="_blank" rel="noopener noreferrer" :title="f.name">{{ f.name }}</a>
      <em>{{ formatFileSize(f.size) }}</em>
      <button v-if="editable" type="button" class="rm" title="移除附件" @click="emit('remove', f.id)">×</button>
    </span>
    <NButton v-if="editable" size="tiny" secondary :loading="uploading" @click="input?.click()">{{ label }}</NButton>
    <input ref="input" type="file" multiple class="hidden-input" @change="onPicked" />
  </div>
</template>

<style scoped>
.file-picker {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
.file-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 3px 4px 3px 8px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 999px;
  background: var(--mc-hover);
  font-size: 11px;
  color: var(--mc-text);
}
.file-chip a {
  max-width: 180px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--mc-primary);
  text-decoration: none;
}
.file-chip a:hover {
  text-decoration: underline;
}
.file-chip em {
  flex: 0 0 auto;
  font-style: normal;
  color: var(--mc-faint);
}
.file-chip .rm {
  flex: 0 0 auto;
  width: 16px;
  height: 16px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--mc-faint);
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
}
.file-chip .rm:hover {
  color: rgb(var(--error-color));
  background: rgb(var(--error-color) / 0.12);
}
.hidden-input {
  display: none;
}
</style>
