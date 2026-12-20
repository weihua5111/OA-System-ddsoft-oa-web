<script setup lang="ts">
// 20261218-chenweihua：会议材料上传器（纪要 / 文档 / 视频 / 其他）。
// 依赖：demo/upload（uploadMeetingFile 统一附件接口，模块 meeting）、demo/store、demo/theme。
// 被依赖：detail.vue「会议材料」页签、execute.vue 纪要区。
// 约束：文件真实上传走统一入口 POST /admin/file_upload/direct（见 docs/20260812-统一附件上传使用指南.md），
//       登记 fileHref 后可打开；归档/取消会议 readonly 只读（隐藏上传与移除，store 层同样拦截）。
import { computed, ref } from 'vue';
import { NButton, NSelect, NTag } from 'naive-ui';
import { addMeetingMaterial, db, materialsOf, pushToast, removeMeetingMaterial } from '../demo/source';
import { uploadMeetingFile } from '../demo/upload';
import { materialCategoryColor, materialCategoryLabel, materialRoleLabel } from '../demo/theme';
import type { MaterialCategory, MaterialRole } from '../demo/types';
import McIcon from './McIcon.vue';
import McUserPicker from './McUserPicker.vue';

const props = withDefaults(defineProps<{ meetingId: string; compact?: boolean; readonly?: boolean }>(), {
  compact: false,
  readonly: false
});

defineOptions({ name: 'McMaterialUploader' });

const meeting = computed(() => db.meetings.find(m => m.id === props.meetingId));
const materials = computed(() => materialsOf(props.meetingId));

const fileInput = ref<HTMLInputElement | null>(null);
const staged = ref<File[]>([]);
const uploader = ref('');
const role = ref<MaterialRole>('assistant');
const categoryMode = ref<'auto' | MaterialCategory>('auto');
const dragging = ref(false);
const uploading = ref(false);

const roleOptions = [
  { label: '会议助理', value: 'assistant' },
  { label: '会议发布人', value: 'publisher' },
  { label: '记录人', value: 'recorder' },
  { label: '参会人', value: 'participant' }
];
const categoryOptions = [
  { label: '自动识别', value: 'auto' },
  { label: '会议纪要', value: 'minutes' },
  { label: '文档资料', value: 'document' },
  { label: '会议录像', value: 'video' },
  { label: '其他材料', value: 'other' }
];

function defaultUploader(r: MaterialRole): string {
  const m = meeting.value;
  if (!m) return '';
  if (r === 'publisher') return m.host;
  if (r === 'recorder') return m.recorder || m.host;
  if (r === 'participant') return m.participants.find(p => p.role === 'member')?.name || m.participants[0]?.name || '';
  return m.recorder || m.host;
}

function onRoleChange(v: MaterialRole): void {
  role.value = v;
  uploader.value = defaultUploader(v);
}

function guessCategory(name: string): MaterialCategory {
  if (/纪要|minutes|会议记录/i.test(name)) return 'minutes';
  if (/\.(mp4|mov|avi|mkv|webm|m4v|wmv)$/i.test(name)) return 'video';
  if (/\.(doc|docx|pdf|xls|xlsx|ppt|pptx|csv|txt|md)$/i.test(name)) return 'document';
  return 'other';
}

function categoryOf(name: string): MaterialCategory {
  return categoryMode.value === 'auto' ? guessCategory(name) : categoryMode.value;
}

function formatSize(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function addFiles(list: FileList | null): void {
  if (!list) return;
  staged.value.push(...Array.from(list));
  if (!uploader.value) uploader.value = defaultUploader(role.value);
}

function onPicked(e: Event): void {
  addFiles((e.target as HTMLInputElement).files);
  (e.target as HTMLInputElement).value = '';
}

function onDrop(e: DragEvent): void {
  dragging.value = false;
  addFiles(e.dataTransfer?.files || null);
}

function dropStaged(index: number): void {
  staged.value.splice(index, 1);
}

async function submit(): Promise<void> {
  if (!staged.value.length || props.readonly || uploading.value) return;
  uploading.value = true;
  // 并行上传：每份文件独立记录失败，避免前一份失败阻断后续文件
  const results = await Promise.all(
    staged.value.map(async file => {
      try {
        // 统一附件接口：先上传拿 fileHref，再登记会议材料
        const up = await uploadMeetingFile(file);
        const added = await addMeetingMaterial({
          meetingId: props.meetingId,
          name: up.name,
          category: categoryOf(up.name),
          role: role.value,
          uploader: uploader.value.trim() || defaultUploader(role.value) || '当前用户',
          size: up.size,
          url: up.url,
          fileType: up.fileType
        });
        if (!added) throw new Error('会议已归档，不可上传');
        return null;
      } catch (e) {
        pushToast('error', `「${file.name}」上传失败：${e instanceof Error && e.message ? e.message : '请稍后重试'}`);
        return file;
      }
    })
  );
  staged.value = results.filter((file): file is File => file !== null);
  uploading.value = false;
}

/** 打开已上传材料（fileHref 为站内相对地址，直接新窗口打开） */
function openMaterial(url?: string): void {
  if (url) window.open(url, '_blank', 'noopener');
}

function tagType(key: string): 'default' | 'primary' | 'info' | 'success' | 'warning' | 'error' {
  return materialCategoryColor[key] || 'default';
}
</script>

<template>
  <div class="material-uploader" :class="{ compact }">
    <div
      v-if="!readonly"
      class="drop-zone"
      :class="{ dragging }"
      @click="fileInput?.click()"
      @dragover.prevent="dragging = true"
      @dragleave.prevent="dragging = false"
      @drop.prevent="onDrop"
    >
      <div class="drop-icon"><McIcon name="upload" :size="24" :stroke-width="1.7" /></div>
      <div class="drop-title">点击选择或拖拽文件到这里上传</div>
      <div class="drop-sub">支持纪要、Word / PDF / Excel / PPT、视频等；走统一附件接口（模块 meeting）</div>
      <input
        ref="fileInput"
        type="file"
        multiple
        accept=".doc,.docx,.pdf,.txt,.md,.xls,.xlsx,.ppt,.pptx,.csv,video/*,image/*"
        class="hidden-input"
        @change="onPicked"
      />
    </div>

    <div v-if="!readonly" class="upload-form">
      <label class="field">
        <span>上传身份</span>
        <NSelect
          :value="role"
          size="small"
          :options="roleOptions"
          @update:value="(v: MaterialRole) => onRoleChange(v)"
        />
      </label>
      <label class="field">
        <span>上传人</span>
        <McUserPicker v-model="uploader" placeholder="选择上传人" />
      </label>
      <label class="field">
        <span>材料类型</span>
        <NSelect v-model:value="categoryMode" size="small" :options="categoryOptions" />
      </label>
      <NButton size="small" type="primary" :disabled="!staged.length || uploading" :loading="uploading" @click="submit">
        {{ uploading ? '上传中' : `上传${staged.length ? `（${staged.length}）` : ''}` }}
      </NButton>
    </div>

    <div v-if="!readonly && staged.length" class="staged-list">
      <span v-for="(f, i) in staged" :key="`${f.name}-${i}`" class="staged-item">
        {{ f.name }}
        <span class="mc-faint">{{ formatSize(f.size) }}</span>
        <button class="remove-dot" title="移除" @click="dropStaged(i)">×</button>
      </span>
    </div>

    <div class="mc-panel-head material-head">
      <h3 class="mc-panel-title">已上传材料（{{ materials.length }}）</h3>
      <span v-if="readonly" class="readonly-tag">只读</span>
      <span class="mc-panel-extra">
        纪要 {{ materials.filter(m => m.category === 'minutes').length }} · 文档
        {{ materials.filter(m => m.category === 'document').length }} · 视频
        {{ materials.filter(m => m.category === 'video').length }}
      </span>
    </div>
    <div v-if="!materials.length" class="empty">
      {{ readonly ? '暂无材料' : '暂无材料，会议助理或发布人可在此上传' }}
    </div>
    <div v-for="m in materials" :key="m.id" class="material-row">
      <NTag size="small" :type="tagType(m.category)" :bordered="false">{{ materialCategoryLabel[m.category] }}</NTag>
      <div class="material-main">
        <div class="material-name">{{ m.name }}</div>
        <div class="material-meta mc-faint">
          {{ materialRoleLabel[m.role] }} · {{ m.uploader }} · {{ formatSize(m.size) }} · {{ m.uploadedAt }}
        </div>
      </div>
      <NButton v-if="m.url" size="tiny" quaternary type="primary" @click="openMaterial(m.url)">打开</NButton>
      <NButton v-if="!readonly" size="tiny" quaternary type="error" @click="removeMeetingMaterial(m.id)">移除</NButton>
    </div>
  </div>
</template>

<style scoped>
.material-uploader {
  display: block;
}
.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 22px 16px;
  border: 1px dashed var(--mc-border);
  border-radius: var(--mc-radius);
  background: var(--mc-primary-softer);
  cursor: pointer;
  transition:
    border-color 0.18s ease,
    background 0.18s ease;
}
.drop-zone:hover,
.drop-zone.dragging {
  border-color: var(--mc-primary);
  background: var(--mc-primary-soft);
}
.compact .drop-zone {
  padding: 14px 12px;
}
.drop-icon {
  font-size: 22px;
  line-height: 1;
  color: var(--mc-primary);
}
.drop-title {
  font-size: 12px;
  font-weight: 600;
  color: var(--mc-text);
}
.drop-sub {
  font-size: 11px;
  color: var(--mc-muted);
  text-align: center;
}
.hidden-input {
  display: none;
}
.upload-form {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr)) auto;
  align-items: end;
  gap: 10px;
  margin-top: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.field > span {
  font-size: 11px;
  color: var(--mc-muted);
}
.staged-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}
.staged-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 999px;
  background: var(--mc-hover);
  border: 1px solid var(--mc-border-soft);
  font-size: 11px;
  color: var(--mc-text);
}
.remove-dot {
  border: 0;
  background: transparent;
  color: var(--mc-error);
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  padding: 0 2px;
}
.material-head {
  margin-top: 20px;
}
.readonly-tag {
  padding: 2px 8px;
  border-radius: 10px;
  background: var(--mc-hover);
  color: var(--mc-muted);
  font-size: 11px;
}
.material-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--mc-border-soft);
}
.material-row:last-child {
  border-bottom: 0;
}
.material-main {
  flex: 1;
  min-width: 0;
}
.material-name {
  font-size: 12px;
  color: var(--mc-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.material-meta {
  margin-top: 3px;
  font-size: 10px;
}
.empty {
  padding: 18px;
  text-align: center;
  color: var(--mc-faint);
  font-size: 12px;
}
@media (max-width: 900px) {
  .upload-form {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
