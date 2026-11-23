<script setup lang="ts">
/**
 * 卡片视图组件
 */
import { computed } from 'vue';
import { NAvatar, NButton, NCard, NDropdown, NGi, NGrid, NIcon, NSpace, NTag } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import { CalendarOutline, EllipsisVerticalOutline, PersonOutline, TimeOutline } from '@vicons/ionicons5';
import type { MeetingDetail } from '../../types';

const props = defineProps<{
  data: MeetingDetail[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  (e: 'action', action: string, meeting: MeetingDetail): void;
  (e: 'click', meeting: MeetingDetail): void;
}>();

/** 获取状态类型 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const map: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    未开始: 'default',
    即将开始: 'warning',
    进行中: 'info',
    已完成: 'success'
  };
  return map[status || ''] || 'default';
}

/** 获取状态颜色 */
function getStatusColor(status?: string): string {
  const map: Record<string, string> = {
    未开始: '#8c8c8c',
    即将开始: '#FF685E',
    进行中: '#1890FF',
    已完成: '#52C41A'
  };
  return map[status || ''] || '#8c8c8c';
}

/** 获取操作菜单 */
function getActionMenu(meeting: MeetingDetail): DropdownOption[] {
  const actions = [...(meeting._action1 || []), ...(meeting._action2 || [])];
  return actions.map(a => ({ label: a, key: a }));
}

/** 处理操作 */
function handleAction(key: string, meeting: MeetingDetail) {
  emit('action', key, meeting);
}

/** 处理卡片点击 */
function handleCardClick(meeting: MeetingDetail) {
  emit('click', meeting);
}
</script>

<template>
  <NGrid :cols="4" :x-gap="16" :y-gap="16">
    <NGi v-for="meeting in data" :key="meeting.id">
      <NCard class="meeting-card" hoverable @click="handleCardClick(meeting)">
        <template #header>
          <div class="card-header">
            <NTag :type="getStatusType(meeting.status)" size="small" round>
              {{ meeting.status }}
            </NTag>
            <NDropdown
              :options="getActionMenu(meeting)"
              trigger="click"
              @select="key => handleAction(key, meeting)"
              @click.stop
            >
              <NButton quaternary circle size="small" @click.stop>
                <template #icon>
                  <NIcon :component="EllipsisVerticalOutline" aria-hidden="true" />
                </template>
              </NButton>
            </NDropdown>
          </div>
        </template>

        <div class="card-title">{{ meeting.title }}</div>

        <div class="card-meta">
          <div class="meta-item">
            <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
            <span>新建人：</span>
            <span class="meta-value">{{ meeting.createByName }}</span>
          </div>
          <div class="meta-item">
            <NIcon :component="CalendarOutline" :size="14" aria-hidden="true" />
            <span>会议类型：</span>
            <span class="meta-value">{{ meeting.typeName || meeting.type }}</span>
          </div>
          <div class="meta-item">
            <NIcon :component="PersonOutline" :size="14" aria-hidden="true" />
            <span>参与人数：</span>
            <span class="meta-value highlight">{{ meeting.userCount }}人</span>
          </div>
          <div class="meta-item">
            <NIcon :component="TimeOutline" :size="14" aria-hidden="true" />
            <span>总时长：</span>
            <span class="meta-value">{{ meeting.duration || 0 }}分钟</span>
          </div>
        </div>

        <div class="card-time">
          <div class="time-item">
            <span class="time-label">开会时间</span>
            <span class="time-value">{{ meeting.beginDate }}</span>
          </div>
          <div class="time-item">
            <span class="time-label">结束时间</span>
            <span class="time-value">{{ meeting.endDate }}</span>
          </div>
          <div class="time-item">
            <span class="time-label">报名截止</span>
            <span class="time-value warning">{{ meeting.deadline }}</span>
          </div>
        </div>

        <div class="card-room">
          {{ meeting.room?.name }}
        </div>
      </NCard>
    </NGi>
  </NGrid>
</template>

<style scoped lang="scss">
.meeting-card {
  border-radius: 8px;
  cursor: pointer;
  height: 100%;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    transform: translateY(-4px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
  }

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .card-title {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-1);
    margin-bottom: 12px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .card-meta {
    margin-bottom: 12px;

    .meta-item {
      display: flex;
      align-items: center;
      gap: 6px;
      margin-bottom: 6px;
      font-size: 13px;
      color: var(--text-2);

      .meta-value {
        color: var(--text-1);

        &.highlight {
          color: rgb(var(--primary-color));
        }
      }
    }
  }

  .card-time {
    padding-top: 12px;
    border-top: 1px dashed var(--line-color);

    .time-item {
      display: flex;
      justify-content: space-between;
      margin-bottom: 6px;
      font-size: 12px;

      .time-label {
        color: var(--text-3);
      }

      .time-value {
        color: var(--text-2);

        &.warning {
          color: #ff685e;
        }
      }
    }
  }

  .card-room {
    margin-top: 12px;
    padding-top: 12px;
    border-top: 1px dashed var(--line-color);
    font-size: 13px;
    color: rgb(var(--primary-color));
    text-align: center;
  }
}
</style>
