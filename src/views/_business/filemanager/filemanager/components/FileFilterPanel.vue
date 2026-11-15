<script setup lang="ts">
/**
 * 20261115-chenweihua：P1-10 高级筛选面板（类型 / 创建时间区间 / 大小区间 + 服务端排序）。
 * 只负责收集与回显筛选值，不发请求、不碰列表状态——搜索由主责在 index.vue 统一接线，
 * 避免面板和列表各持一份筛选状态导致口径漂移。
 * 对外契约：v-model 控制面板显隐；filter 传入当前生效筛选用于回显；
 * apply 抛出与 fileManagerSearchAdvanced 参数一致的 FileAdvancedFilter。
 */
import { ref, watch } from 'vue';
import { NButton, NDatePicker, NDrawer, NDrawerContent, NInputNumber, NSelect, useMessage } from 'naive-ui';
import type { FileAdvancedFilter } from '@/service/api/filemanager';
import { $t } from '@/locales';

const props = defineProps<{
  /** 面板显隐（v-model） */
  modelValue: boolean;
  /** 当前生效的筛选值（API 口径：时间为字符串、大小为字节），打开时回显 */
  filter?: FileAdvancedFilter | null;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void;
  (e: 'apply', filter: FileAdvancedFilter): void;
}>();

const message = useMessage();

const MB = 1024 * 1024;

// 面板内部用「毫秒时间戳 + MB」的交互口径，apply 时再转 API 口径（字符串时间 + 字节）
const fileType = ref<string | null>(null);
const timeRange = ref<[number, number] | null>(null);
const sizeMinMb = ref<number | null>(null);
const sizeMaxMb = ref<number | null>(null);
// 排序 ref 用宽 string 类型：NSelect 的 update:value 回调是宽类型，窄联合 ref 会卡赋值类型检查；
// 选项值本身受 sortFieldOptions/sortOrderOptions 约束，buildFilter 时再收窄回 API 契约
const sortField = ref<string>('createTime');
const sortOrder = ref<string>('desc');

const typeOptions = [
  { label: $t('filemanager.filter.typeImage'), value: 'image' },
  { label: $t('filemanager.filter.typeVideo'), value: 'video' },
  { label: $t('filemanager.filter.typeAudio'), value: 'audio' },
  { label: $t('filemanager.filter.typePdf'), value: 'pdf' },
  { label: $t('filemanager.filter.typeWord'), value: 'word' },
  { label: $t('filemanager.filter.typeExcel'), value: 'excel' },
  { label: $t('filemanager.filter.typePpt'), value: 'ppt' },
  { label: $t('filemanager.filter.typeText'), value: 'text' },
  { label: $t('filemanager.filter.typeZip'), value: 'zip' },
  { label: $t('filemanager.filter.typeOther'), value: 'other' }
];

const sortFieldOptions = [
  { label: $t('filemanager.filter.sortCreateTime'), value: 'createTime' },
  { label: $t('filemanager.filter.sortName'), value: 'name' },
  { label: $t('filemanager.filter.sortSize'), value: 'size' }
];

const sortOrderOptions = [
  { label: $t('filemanager.filter.sortDesc'), value: 'desc' },
  { label: $t('filemanager.filter.sortAsc'), value: 'asc' }
];

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** 毫秒时间戳 → 'YYYY-MM-DD HH:mm:ss'（本地时区，与后端 TIMESTAMP 无时区口径一致） */
function formatDateTime(ts: number) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 'YYYY-MM-DD HH:mm:ss' → 毫秒时间戳；解析失败返回 null，回显时宁可不填也不显示 Invalid Date */
function parseDateTime(value?: string | null): number | null {
  if (!value) return null;
  const ts = new Date(String(value).replace(' ', 'T')).getTime();
  return Number.isNaN(ts) ? null : ts;
}

/** 打开面板时从当前生效筛选回显；每次打开都重置内部状态，避免上次未 apply 的草稿残留 */
function hydrateFromProps() {
  const f = props.filter ?? {};
  fileType.value = f.fileType ?? null;
  const start = parseDateTime(f.createTimeStart);
  const end = parseDateTime(f.createTimeEnd);
  timeRange.value = start !== null && end !== null ? [start, end] : null;
  sizeMinMb.value = typeof f.sizeMin === 'number' ? f.sizeMin / MB : null;
  sizeMaxMb.value = typeof f.sizeMax === 'number' ? f.sizeMax / MB : null;
  sortField.value = f.sortField ?? 'createTime';
  sortOrder.value = f.sortOrder ?? 'desc';
}

watch(
  () => props.modelValue,
  visible => {
    if (visible) hydrateFromProps();
  }
);

function buildFilter(): FileAdvancedFilter {
  return {
    fileType: fileType.value || null,
    createTimeStart: timeRange.value ? formatDateTime(timeRange.value[0]) : null,
    createTimeEnd: timeRange.value ? formatDateTime(timeRange.value[1]) : null,
    // MB → 字节取整；后端按字节闭区间比较
    sizeMin: sizeMinMb.value !== null ? Math.round(sizeMinMb.value * MB) : null,
    sizeMax: sizeMaxMb.value !== null ? Math.round(sizeMaxMb.value * MB) : null,
    sortField: sortField.value as FileAdvancedFilter['sortField'],
    sortOrder: sortOrder.value as FileAdvancedFilter['sortOrder']
  };
}

function apply() {
  // 下限大于上限时后端会交换兜底，但前端先拦截提示，避免用户误以为筛出了反直觉结果
  if (sizeMinMb.value !== null && sizeMaxMb.value !== null && sizeMinMb.value > sizeMaxMb.value) {
    message.warning($t('filemanager.filter.sizeRangeInvalid'));
    return;
  }
  emit('apply', buildFilter());
  emit('update:modelValue', false);
}

function reset() {
  fileType.value = null;
  timeRange.value = null;
  sizeMinMb.value = null;
  sizeMaxMb.value = null;
  sortField.value = 'createTime';
  sortOrder.value = 'desc';
  // 重置即应用默认口径，让列表立刻回到无筛选状态，而不是只清面板
  emit('apply', buildFilter());
  emit('update:modelValue', false);
}

function close() {
  emit('update:modelValue', false);
}
</script>

<template>
  <NDrawer :show="modelValue" :width="360" placement="right" @update:show="close">
    <NDrawerContent :title="$t('filemanager.filter.title')" closable>
      <div class="fm-filter">
        <div class="fm-filter__item">
          <div class="fm-filter__label">{{ $t('filemanager.filter.type') }}</div>
          <NSelect
            :value="fileType"
            :options="typeOptions"
            :placeholder="$t('filemanager.filter.typePlaceholder')"
            clearable
            @update:value="fileType = $event"
          />
        </div>
        <div class="fm-filter__item">
          <div class="fm-filter__label">{{ $t('filemanager.filter.timeRange') }}</div>
          <NDatePicker
            :value="timeRange"
            type="datetimerange"
            clearable
            :start-placeholder="$t('filemanager.filter.startPlaceholder')"
            :end-placeholder="$t('filemanager.filter.endPlaceholder')"
            @update:value="timeRange = $event"
          />
        </div>
        <div class="fm-filter__item">
          <div class="fm-filter__label">{{ $t('filemanager.filter.sizeRange') }}</div>
          <div class="fm-filter__range">
            <NInputNumber
              :value="sizeMinMb"
              :min="0"
              :placeholder="$t('filemanager.filter.sizeMin')"
              class="fm-filter__num"
              @update:value="sizeMinMb = $event"
            />
            <span class="fm-filter__sep">-</span>
            <NInputNumber
              :value="sizeMaxMb"
              :min="0"
              :placeholder="$t('filemanager.filter.sizeMax')"
              class="fm-filter__num"
              @update:value="sizeMaxMb = $event"
            />
          </div>
        </div>
        <div class="fm-filter__item">
          <div class="fm-filter__label">{{ $t('filemanager.filter.sortBy') }}</div>
          <div class="fm-filter__range">
            <NSelect
              :value="sortField"
              :options="sortFieldOptions"
              class="fm-filter__num"
              @update:value="sortField = $event"
            />
            <NSelect
              :value="sortOrder"
              :options="sortOrderOptions"
              class="fm-filter__num"
              @update:value="sortOrder = $event"
            />
          </div>
        </div>
      </div>
      <template #footer>
        <div class="fm-filter__footer">
          <NButton @click="reset">{{ $t('filemanager.filter.reset') }}</NButton>
          <NButton type="primary" @click="apply">{{ $t('filemanager.filter.apply') }}</NButton>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.fm-filter {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.fm-filter__label {
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
}
.fm-filter__range {
  display: flex;
  align-items: center;
  gap: 8px;
}
.fm-filter__num {
  flex: 1;
  min-width: 0;
}
.fm-filter__sep {
  color: var(--fm-text-inherit-muted, #999);
}
.fm-filter__footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
