<script setup lang="ts">
// 20261218-chenweihua：会议室新增 / 编辑弹层（会议室管理端维护入口，含图库维护）。
// 依赖：demo/store（saveRoom/db/pushToast）、demo/data（SERVICE_CATALOG）、naive-ui。
// 被依赖：room.vue（列表页新增/编辑）、room-detail.vue（详情页编辑/删除后刷新）。
// 约束：详情页只读展示图片，图片的上传/移除只在本表单内维护；时间字段统一用 NTimePicker。
import { computed, ref, watch } from 'vue';
import { NButton, NInput, NModal, NSelect, NTimePicker, NUpload } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { SERVICE_CATALOG } from '../demo/data';
import { db, pushToast, saveRoom } from '../demo/source';
import type { MeetingRoom, RoomImage } from '../demo/types';

const props = withDefaults(
  defineProps<{
    show: boolean;
    /** 传入则为编辑，空则为新增 */
    room?: MeetingRoom | null;
  }>(),
  { room: null }
);

const emit = defineEmits<{
  (e: 'update:show', v: boolean): void;
  (e: 'saved', room: MeetingRoom): void;
}>();

defineOptions({ name: 'McRoomForm' });

const deviceKeys = ['投影', '视频会议', '白板', '电视', '同传'];
const weekDays = [
  { v: 1, l: '一' },
  { v: 2, l: '二' },
  { v: 3, l: '三' },
  { v: 4, l: '四' },
  { v: 5, l: '五' },
  { v: 6, l: '六' },
  { v: 0, l: '日' }
];
const statusOptions = [
  { label: '可用', value: 'enabled' },
  { label: '停用', value: 'disabled' },
  { label: '维护中', value: 'maintenance' }
];
const kindOptions: { label: string; value: RoomImage['kind'] }[] = [
  { label: '实景 3D 角度', value: '3d' },
  { label: '鸟瞰俯视图', value: 'bird' },
  { label: '平面布置图', value: 'floorplan' },
  { label: '实景照片', value: 'photo' }
];
const kindLabel: Record<RoomImage['kind'], string> = {
  '3d': '3D 角度',
  bird: '鸟瞰图',
  floorplan: '平面图',
  photo: '实景照'
};

function blankRoom(): MeetingRoom {
  return {
    id: '',
    name: '',
    building: '总部 A 座',
    floor: '',
    capacity: 10,
    devices: [],
    services: [],
    images: [],
    photos: 0,
    openDays: [1, 2, 3, 4, 5],
    openBegin: '08:00',
    openEnd: '20:00',
    status: 'enabled',
    sort: db.rooms.length + 1,
    remark: ''
  };
}

const form = ref<MeetingRoom>(blankRoom());
const editingId = ref('');
const uploadKind = ref<RoomImage['kind']>('3d');
const formError = ref('');
const processedUids = new Set<string>();

watch(
  () => props.show,
  show => {
    if (!show) return;
    formError.value = '';
    processedUids.clear();
    uploadKind.value = '3d';
    if (props.room) {
      editingId.value = props.room.id;
      form.value = JSON.parse(JSON.stringify(props.room)) as MeetingRoom;
    } else {
      editingId.value = '';
      form.value = blankRoom();
    }
  },
  { immediate: true }
);

const durationText = computed(() => {
  const toMin = (t: string): number => {
    const [h, m] = t.split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : Number.NaN;
  };
  const diff = toMin(form.value.openEnd) - toMin(form.value.openBegin);
  if (!Number.isFinite(diff) || diff <= 0) return '—';
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return [h ? `${h} 小时` : '', m ? `${m} 分钟` : ''].filter(Boolean).join(' ') || '—';
});

function toggleDevice(key: string): void {
  const i = form.value.devices.indexOf(key);
  if (i >= 0) form.value.devices.splice(i, 1);
  else form.value.devices.push(key);
}
function toggleService(key: string): void {
  const i = form.value.services.indexOf(key);
  if (i >= 0) form.value.services.splice(i, 1);
  else form.value.services.push(key);
}
function toggleDay(day: number): void {
  const i = form.value.openDays.indexOf(day);
  if (i >= 0) form.value.openDays.splice(i, 1);
  else form.value.openDays.push(day);
}

/** 上传图片：演示态用 FileReader 转 dataURL 暂存，保存会议室时随表单一起落库 */
function onFilesPicked(options: { file: UploadFileInfo }): void {
  const info = options.file;
  const uid = String(info.id ?? info.name ?? '');
  if (processedUids.has(uid)) return;
  processedUids.add(uid);
  const raw = info.file;
  if (!raw) return;
  if (!raw.type.startsWith('image/')) {
    pushToast('warning', `「${raw.name}」不是图片文件`);
    return;
  }
  if (raw.size > 1.5 * 1024 * 1024) {
    pushToast('warning', `「${raw.name}」超过 1.5MB，请压缩后再上传`);
    return;
  }
  const kind = uploadKind.value;
  const reader = new FileReader();
  reader.onload = () => {
    form.value.images.push({
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: raw.name,
      url: String(reader.result || ''),
      kind
    });
  };
  reader.readAsDataURL(raw);
}

function removeImage(index: number): void {
  form.value.images.splice(index, 1);
}

async function submit(): Promise<void> {
  if (!form.value.name.trim()) {
    formError.value = '请填写会议室名称';
    return;
  }
  if (!Number(form.value.capacity) || form.value.capacity < 1) {
    formError.value = '容量必须大于 0';
    return;
  }
  if (form.value.openBegin >= form.value.openEnd) {
    formError.value = '开放结束时间必须晚于开始时间';
    return;
  }
  if (!form.value.openDays.length) {
    formError.value = '至少选择一个开放日';
    return;
  }
  const dup = db.rooms.some(r => r.name === form.value.name.trim() && r.id !== editingId.value);
  if (dup) {
    formError.value = `已存在同名会议室「${form.value.name.trim()}」`;
    return;
  }
  const payload = JSON.parse(JSON.stringify(form.value)) as MeetingRoom;
  payload.name = payload.name.trim();
  payload.photos = payload.images.length;
  delete (payload as Partial<MeetingRoom>).id;
  const saved = await saveRoom({ id: editingId.value || undefined, payload: payload as Omit<MeetingRoom, 'id'> });
  emit('saved', saved);
  emit('update:show', false);
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="room ? '编辑会议室' : '新增会议室'"
    style="width: 900px; max-width: 96vw"
    :mask-closable="false"
    @update:show="v => emit('update:show', v)"
  >
    <div class="mc-modal room-form">
      <div class="section-title">基本信息</div>
      <div class="form-grid">
        <label class="field">
          <span>
            名称
            <i>*</i>
          </span>
          <NInput v-model:value="form.name" size="small" placeholder="如：泰山厅" />
        </label>
        <label class="field">
          <span>楼栋</span>
          <NInput v-model:value="form.building" size="small" placeholder="如：总部 A 座" />
        </label>
        <label class="field">
          <span>楼层</span>
          <NInput v-model:value="form.floor" size="small" placeholder="如：12F" />
        </label>
        <label class="field">
          <span>
            容量（人）
            <i>*</i>
          </span>
          <NInput
            :value="String(form.capacity)"
            size="small"
            placeholder="如：10"
            @update:value="v => (form.capacity = Number(v) || 0)"
          />
        </label>
        <label class="field">
          <span>状态</span>
          <NSelect v-model:value="form.status" size="small" :options="statusOptions" />
        </label>
        <label class="field">
          <span>排序</span>
          <NInput :value="String(form.sort)" size="small" @update:value="v => (form.sort = Number(v) || 0)" />
        </label>
        <label class="field">
          <span>开放开始</span>
          <NTimePicker
            v-model:formatted-value="form.openBegin"
            value-format="HH:mm"
            format="HH:mm"
            size="small"
            :clearable="false"
            :actions="['now', 'confirm']"
            style="width: 100%"
          />
        </label>
        <label class="field">
          <span>开放结束</span>
          <NTimePicker
            v-model:formatted-value="form.openEnd"
            value-format="HH:mm"
            format="HH:mm"
            size="small"
            :clearable="false"
            :actions="['now', 'confirm']"
            style="width: 100%"
          />
        </label>
        <div class="field">
          <span>每日开放时长</span>
          <div class="duration-box">{{ durationText }}</div>
        </div>
        <div class="field">
          <span>开放日</span>
          <div class="chip-row">
            <button
              v-for="w in weekDays"
              :key="w.v"
              type="button"
              class="chip"
              :class="{ on: form.openDays.includes(w.v) }"
              @click="toggleDay(w.v)"
            >
              周{{ w.l }}
            </button>
          </div>
        </div>
        <div class="field">
          <span>设备配置</span>
          <div class="chip-row">
            <button
              v-for="d in deviceKeys"
              :key="d"
              type="button"
              class="chip"
              :class="{ on: form.devices.includes(d) }"
              @click="toggleDevice(d)"
            >
              {{ d }}
            </button>
          </div>
        </div>
        <div class="field">
          <span>可提供服务</span>
          <div class="chip-row">
            <button
              v-for="s in SERVICE_CATALOG"
              :key="s"
              type="button"
              class="chip"
              :class="{ on: form.services.includes(s) }"
              @click="toggleService(s)"
            >
              {{ s }}
            </button>
          </div>
        </div>
        <label class="field span2">
          <span>备注</span>
          <NInput
            v-model:value="form.remark"
            size="small"
            type="textarea"
            :rows="2"
            placeholder="位置说明、适用场景等"
          />
        </label>
      </div>

      <div class="section-title">
        <span>会议室图库</span>
        <em>详情页只读展示；3D 效果图 / 鸟瞰图 / 平面图 / 实景照片都在这里维护</em>
      </div>
      <div class="img-toolbar">
        <NSelect v-model:value="uploadKind" size="small" :options="kindOptions" style="width: 150px" />
        <NUpload :show-file-list="false" accept="image/*" multiple :default-upload="false" @change="onFilesPicked">
          <NButton size="small" type="primary">上传图片</NButton>
        </NUpload>
        <span class="img-hint">演示态暂存本机，单张 ≤ 1.5MB；保存会议室后生效</span>
      </div>
      <div class="img-grid">
        <div v-for="(img, i) in form.images" :key="img.id" class="img-item">
          <img :src="img.url" :alt="img.name" />
          <span class="img-kind">{{ kindLabel[img.kind] }}</span>
          <div class="img-meta">
            <span :title="img.name">{{ img.name }}</span>
            <button type="button" class="img-remove" title="移除图片" @click="removeImage(i)">×</button>
          </div>
        </div>
        <div v-if="!form.images.length" class="img-empty">暂无图片，点击「上传图片」添加</div>
      </div>

      <div v-if="formError" class="form-error">{{ formError }}</div>
    </div>
    <template #footer>
      <div class="modal-foot">
        <NButton size="small" @click="emit('update:show', false)">取消</NButton>
        <NButton size="small" type="primary" @click="submit">{{ room ? '保存修改' : '新增会议室' }}</NButton>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
/* NModal 挂到 body，主题别名在弹层内重新挂载 */
.mc-modal {
  --mc-primary: rgb(var(--primary-color));
  --mc-primary-soft: rgb(var(--primary-color) / 0.12);
  --mc-surface: rgb(var(--container-bg-color));
  --mc-text: rgb(var(--base-text-color));
  --mc-muted: rgb(var(--base-text-color) / 0.72);
  --mc-faint: rgb(var(--base-text-color) / 0.42);
  --mc-border: rgb(var(--base-text-color) / 0.12);
  --mc-border-soft: rgb(var(--base-text-color) / 0.08);
  --mc-hover: rgb(var(--base-text-color) / 0.05);
}
.section-title {
  display: flex;
  align-items: baseline;
  gap: 8px;
  margin: 4px 0 10px;
  font-size: 13px;
  font-weight: 600;
  color: var(--mc-text);
}
.section-title:not(:first-child) {
  margin-top: 18px;
}
.section-title em {
  flex: 1;
  font-style: normal;
  font-weight: 400;
  font-size: 11px;
  color: var(--mc-faint);
}
.form-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 14px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  color: var(--mc-muted);
  min-width: 0;
}
.field i {
  color: rgb(var(--error-color));
  font-style: normal;
}
.span2 {
  grid-column: 1 / -1;
}
.duration-box {
  height: 30px;
  padding: 0 10px;
  display: flex;
  align-items: center;
  border: 1px dashed var(--mc-border);
  border-radius: 6px;
  background: var(--mc-hover);
  color: var(--mc-text);
  font-size: 12px;
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  padding: 4px 10px;
  border: 1px solid var(--mc-border);
  border-radius: 14px;
  background: transparent;
  color: var(--mc-muted);
  font-size: 12px;
  cursor: pointer;
}
.chip.on {
  border-color: var(--mc-primary);
  color: var(--mc-primary);
  background: var(--mc-primary-soft);
}
.img-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.img-hint {
  font-size: 11px;
  color: var(--mc-faint);
}
.img-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-top: 10px;
  max-height: 220px;
  overflow-y: auto;
}
.img-item {
  position: relative;
  border: 1px solid var(--mc-border-soft);
  border-radius: 8px;
  overflow: hidden;
  background: var(--mc-hover);
}
.img-item img {
  display: block;
  width: 100%;
  height: 68px;
  object-fit: cover;
}
.img-kind {
  position: absolute;
  top: 4px;
  left: 4px;
  padding: 1px 5px;
  border-radius: 4px;
  background: rgb(0 0 0 / 0.55);
  color: #fff;
  font-size: 10px;
}
.img-meta {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px 6px;
  font-size: 11px;
  color: var(--mc-muted);
}
.img-meta span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.img-remove {
  border: 0;
  background: transparent;
  color: var(--mc-faint);
  font-size: 14px;
  line-height: 1;
  cursor: pointer;
}
.img-remove:hover {
  color: rgb(var(--error-color));
}
.img-empty {
  grid-column: 1 / -1;
  padding: 18px;
  border: 1px dashed var(--mc-border);
  border-radius: 8px;
  text-align: center;
  font-size: 12px;
  color: var(--mc-faint);
}
.form-error {
  margin-top: 10px;
  padding: 6px 10px;
  border-radius: 6px;
  background: rgb(var(--error-color) / 0.1);
  color: rgb(var(--error-color));
  font-size: 12px;
}
.modal-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
@media (max-width: 900px) {
  .form-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
