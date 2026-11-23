<script setup lang="ts">
/**
 * 会议筛选组件
 */
import { computed, ref } from 'vue';
import { NButton, NDatePicker, NForm, NFormItem, NInput, NSelect, NSpace } from 'naive-ui';
import { CloseOutline, SearchOutline } from '@vicons/ionicons5';
import type { MeetingRoom } from '../../types';

const props = defineProps<{
  roomList: MeetingRoom[];
  typeList: Array<{ label: string; value: string }>;
}>();

const emit = defineEmits<{
  (e: 'search', filters: FilterParams): void;
  (e: 'reset'): void;
}>();

export interface FilterParams {
  title?: string;
  roomId?: number | null;
  beginBeginDate?: number | null;
  endBeginDate?: number | null;
  searchUserId?: string;
}

const filters = ref<FilterParams>({
  title: '',
  roomId: null,
  beginBeginDate: null,
  endBeginDate: null,
  searchUserId: ''
});

/** 会议室选项 */
const roomOptions = computed(() => [
  { label: '全部会议室', value: null },
  ...props.roomList.map(r => ({ label: r.name, value: r.id as unknown as number }))
]);

/** 会议类型选项 */
const typeOptions = computed(() => [{ label: '全部类型', value: '' }, ...props.typeList]);

/** 搜索 */
function handleSearch() {
  emit('search', { ...filters.value });
}

/** 重置 */
function handleReset() {
  filters.value = {
    title: '',
    roomId: null,
    beginBeginDate: null,
    endBeginDate: null,
    searchUserId: ''
  };
  emit('reset');
}
</script>

<template>
  <div class="meeting-filters">
    <NForm :model="filters" inline>
      <NFormItem label="会议名称">
        <NInput
          v-model:value="filters.title"
          placeholder="搜索会议名称"
          clearable
          style="width: 200px"
          @keyup.enter="handleSearch"
        />
      </NFormItem>

      <NFormItem label="会议室">
        <NSelect
          v-model:value="filters.roomId"
          :options="roomOptions"
          placeholder="选择会议室"
          clearable
          style="width: 150px"
        />
      </NFormItem>

      <NFormItem label="开始时间">
        <NDatePicker
          v-model:value="filters.beginBeginDate"
          type="datetime"
          placeholder="开始时间"
          clearable
          style="width: 180px"
        />
        <span style="padding: 0 8px">-</span>
        <NDatePicker
          v-model:value="filters.endBeginDate"
          type="datetime"
          placeholder="结束时间"
          clearable
          style="width: 180px"
        />
      </NFormItem>

      <NFormItem>
        <NSpace>
          <NButton type="primary" @click="handleSearch">
            <template #icon>
              <NIcon :component="SearchOutline" aria-hidden="true" />
            </template>
            搜索
          </NButton>
          <NButton @click="handleReset">
            <template #icon>
              <NIcon :component="CloseOutline" aria-hidden="true" />
            </template>
            重置
          </NButton>
        </NSpace>
      </NFormItem>
    </NForm>
  </div>
</template>

<style scoped lang="scss">
.meeting-filters {
  padding: 16px;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
  margin-bottom: 16px;
}
</style>
