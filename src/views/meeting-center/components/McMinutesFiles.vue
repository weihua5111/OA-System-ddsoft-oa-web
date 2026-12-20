<script setup lang="ts">
// 20261218-chenweihua：会议纪要附件（上传 / 打开 / 移除；归档会议只读）。
// 依赖：demo/upload（uploadMeetingFile 统一附件接口，模块 meeting）、demo/store（addMinutesFile/removeMinutesFile）、naive-ui。
// 被依赖：execute.vue 纪要录入区、detail.vue「纪要任务」页签。
// 约束：上传只走 uploadMeetingFile（不自行拼请求）；归档/取消会议隐藏上传与移除（store 层同样拦截）。
import { computed, ref } from 'vue';
import { NButton, NUpload } from 'naive-ui';
import type { UploadCustomRequestOptions } from 'naive-ui';
import { addMinutesFile, db, pushToast, removeMinutesFile } from '../demo/source';
import { formatFileSize, uploadMeetingFile } from '../demo/upload';
import McIcon from './McIcon.vue';

const props = withDefaults(defineProps<{ meetingId: string; readonly?: boolean }>(), { readonly: false });

defineOptions({ name: 'McMinutesFiles' });

const meeting = computed(() => db.meetings.find(m => m.id === props.meetingId));
const files = computed(() => meeting.value?.minutesFiles || []);
const uploading = ref(false);

async function handleUpload({ file, onFinish, onError }: UploadCustomRequestOptions): Promise<void> {
  if (props.readonly) {
    onError();
    return;
  }
  const raw = file.file;
  if (!raw) {
    onError();
    return;
  }
  uploading.value = true;
  try {
    const up = await uploadMeetingFile(raw);
    const added = await addMinutesFile(props.meetingId, up);
    if (!added) throw new Error('会议已归档，不可上传');
    onFinish();
  } catch (e) {
    onError();
    pushToast('error', `「${raw.name}」上传失败：${e instanceof Error && e.message ? e.message : '请稍后重试'}`);
  } finally {
    uploading.value = false;
  }
}

function openFile(url: string): void {
  if (url) window.open(url, '_blank', 'noopener');
}
</script>

<template>
  <div class="mf">
    <div class="mf-head">
      <span class="mf-title">纪要附件（{{ files.length }}）</span>
      <NUpload v-if="!readonly" :show-file-list="false" :custom-request="handleUpload" multiple :disabled="uploading">
        <NButton size="tiny" type="primary" secondary :loading="uploading">上传附件</NButton>
      </NUpload>
      <span v-else class="mf-lock">只读</span>
    </div>

    <div v-for="f in files" :key="f.id" class="mf-row">
      <McIcon name="paperclip" :size="14" class="mf-ico" />
      <span class="mf-name" :title="f.name">{{ f.name }}</span>
      <span class="mf-size mc-faint">{{ formatFileSize(f.size) }}</span>
      <span class="mf-time mc-faint">{{ f.uploadedAt }}</span>
      <button type="button" class="mf-link" @click="openFile(f.url)">打开</button>
      <button v-if="!readonly" type="button" class="mf-link danger" @click="removeMinutesFile(meetingId, f.id)">
        移除
      </button>
    </div>

    <div v-if="!files.length" class="mf-empty">
      {{
        readonly
          ? '暂无纪要附件'
          : '暂无纪要附件，可上传 Word / PDF / 图片 / 视频等纪要材料（统一附件接口，模块 meeting）'
      }}
    </div>
  </div>
</template>

<style scoped>
.mf {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mf-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.mf-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--mc-text);
}
.mf-lock {
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--mc-hover);
  color: var(--mc-muted);
  font-size: 11px;
}
.mf-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: 1px solid var(--mc-border-soft);
  border-radius: 8px;
  background: var(--mc-hover);
  font-size: 12px;
}
.mf-ico {
  flex: 0 0 auto;
  color: var(--mc-muted);
}
.mf-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--mc-text);
}
.mf-size,
.mf-time {
  flex: 0 0 auto;
  font-size: 11px;
}
.mf-link {
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--mc-primary);
  font-size: 11px;
  cursor: pointer;
}
.mf-link:hover {
  text-decoration: underline;
}
.mf-link.danger {
  color: rgb(var(--error-color));
}
.mf-empty {
  padding: 12px;
  border: 1px dashed var(--mc-border);
  border-radius: 8px;
  text-align: center;
  font-size: 11px;
  color: var(--mc-faint);
}
</style>
