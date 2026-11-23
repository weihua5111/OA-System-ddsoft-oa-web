<script lang="ts" setup>
import { computed, ref, toRaw, watch } from 'vue';
import { storeToRefs } from 'pinia';
import { ElMessage } from 'element-plus';
import {
  ArrowDown,
  ArrowRight,
  Close,
  Connection,
  Delete,
  Hide,
  Link,
  Plus,
  Refresh,
  RefreshLeft,
  Switch,
  View
} from '@element-plus/icons-vue';
import { useMainStore } from '@/views/design/store/modules/main';
import { useTemplatesStore } from '@/views/design/store';
import type { ActionConfig, ActionType, EventConfig, EventType } from '@/views/design/types/events';
import {
  ACTION_TYPE_OPTIONS,
  EVENT_TYPE_OPTIONS,
  createEmptyEvent,
  getActionDescription,
  getActionTypeLabel,
  getEventTypeLabel
} from '@/views/design/types/events';
import ActionConfigDialog from './ActionConfigDialog.vue';

const mainStore = useMainStore();
const templatesStore = useTemplatesStore();
const { canvasObject } = storeToRefs(mainStore);

// 事件列表
const events = ref<EventConfig[]>([]);

// 可用的事件类型
const availableEventTypes = computed(() => EVENT_TYPE_OPTIONS);

// 检查事件类型是否已使用
const isEventTypeUsed = (eventType: EventType): boolean => {
  return events.value.some(e => e.eventType === eventType);
};

// 行为配置窗口
const actionDialogVisible = ref(false);
const currentAction = ref<ActionConfig | null>(null);
const currentEventType = ref<EventType>('click');
const currentEventId = ref<string>('');
const currentActionIndex = ref<number>(-1);

// 键盘按键捕获
const capturingEventId = ref<string>('');

// 开始监听按键
const startCapture = (event: EventConfig) => {
  capturingEventId.value = event.id;
};

// 停止捕获
const stopCapture = () => {
  capturingEventId.value = '';
};

// 处理按键捕获
const handleKeyCapture = (e: KeyboardEvent, event: EventConfig) => {
  e.preventDefault();
  e.stopPropagation();

  const keys: string[] = [];
  if (e.ctrlKey) keys.push('Ctrl');
  if (e.altKey) keys.push('Alt');
  if (e.shiftKey) keys.push('Shift');
  if (e.metaKey) keys.push('Meta');

  // 获取按键名称
  let keyName = e.key;
  if (keyName === ' ') keyName = 'Space';
  else if (keyName === 'Control' || keyName === 'Alt' || keyName === 'Shift' || keyName === 'Meta') {
    // 如果只按了修饰键，不记录
    return;
  }

  keys.push(keyName.length === 1 ? keyName.toUpperCase() : keyName);

  event.keyboardKey = keys.join('+');
  saveEvents();
  stopCapture();
};

// 监听选中元素变化，加载事件配置
// 20260321-陈伟华-性能优化：使用 toRaw + structuredClone 替代 JSON.parse(JSON.stringify())
// toRaw() 去除 Vue reactive 代理，避免 DataCloneError
watch(
  canvasObject,
  newObj => {
    if (newObj && (newObj as any).events) {
      events.value = structuredClone(toRaw((newObj as any).events));
    } else {
      events.value = [];
    }
  },
  { immediate: true }
);

// 保存事件到元素
const saveEvents = () => {
  if (canvasObject.value) {
    // 20260321-陈伟华-性能优化：使用 toRaw + structuredClone 替代 JSON.parse(JSON.stringify())
    (canvasObject.value as any).events = structuredClone(toRaw(events.value));
    canvasObject.value.setCoords();
    canvasObject.value.canvas?.requestRenderAll();
    // 20260109-陈伟华-只保存到内存，用户点击右上角保存按钮时才保存到后台
  }
};

// 添加事件
const handleAddEvent = (eventType: EventType) => {
  if (isEventTypeUsed(eventType)) return;

  const newEvent = createEmptyEvent(eventType);
  events.value.push(newEvent);
  saveEvents();
};

// 删除事件
const handleDeleteEvent = (eventId: string) => {
  const index = events.value.findIndex(e => e.id === eventId);
  if (index > -1) {
    events.value.splice(index, 1);
    saveEvents();
  }
};

// 切换事件展开/收起
const toggleEventExpand = (event: EventConfig) => {
  event.expanded = !event.expanded;
};

// 添加行为
const handleAddAction = (event: EventConfig) => {
  currentEventId.value = event.id;
  currentEventType.value = event.eventType;
  currentAction.value = null;
  currentActionIndex.value = -1;
  actionDialogVisible.value = true;
};

// 编辑行为
const handleEditAction = (event: EventConfig, actionIndex: number) => {
  currentEventId.value = event.id;
  currentEventType.value = event.eventType;
  // 20260321-陈伟华-性能优化：使用 toRaw + structuredClone 替代 JSON.parse(JSON.stringify())
  currentAction.value = structuredClone(toRaw(event.actions[actionIndex]));
  currentActionIndex.value = actionIndex;
  actionDialogVisible.value = true;
};

// 删除行为
const handleDeleteAction = (event: EventConfig, actionIndex: number) => {
  event.actions.splice(actionIndex, 1);
  saveEvents();
};

// 保存行为
const handleSaveAction = (action: ActionConfig) => {
  const event = events.value.find(e => e.id === currentEventId.value);
  if (!event) return;

  if (currentActionIndex.value === -1) {
    // 新增
    event.actions.push(action);
  } else {
    // 编辑
    event.actions[currentActionIndex.value] = action;
  }
  saveEvents();
  actionDialogVisible.value = false;
};

// 获取行为图标
const getActionIcon = (actionType: ActionType) => {
  const iconMap: Record<ActionType, any> = {
    openUrl: Link,
    executeApi: Connection,
    goBack: RefreshLeft,
    refresh: Refresh,
    showElement: View,
    hideElement: Hide,
    toggleElement: Switch
  };
  return iconMap[actionType] || Link;
};
</script>

<template>
  <div class="event-panel">
    <!-- 添加事件按钮 -->
    <div class="add-event-section">
      <ElDropdown trigger="click" @command="handleAddEvent">
        <ElButton class="add-event-btn" size="large">
          <ElIcon><Plus /></ElIcon>
          添加事件
          <ElIcon class="el-icon--right"><ArrowDown /></ElIcon>
        </ElButton>
        <template #dropdown>
          <ElDropdownMenu>
            <ElDropdownItem
              v-for="eventType in availableEventTypes"
              :key="eventType.value"
              :command="eventType.value"
              :disabled="isEventTypeUsed(eventType.value)"
            >
              <span class="event-type-item">
                {{ eventType.label }}
                <span v-if="isEventTypeUsed(eventType.value)" class="used-tag">已添加</span>
              </span>
            </ElDropdownItem>
          </ElDropdownMenu>
        </template>
      </ElDropdown>
    </div>

    <!-- 事件列表 -->
    <div v-if="events.length > 0" class="event-list">
      <div v-for="event in events" :key="event.id" class="event-item">
        <!-- 事件头部 -->
        <div
          class="event-header"
          role="button"
          tabindex="0"
          @click="toggleEventExpand(event)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="event-header-left">
            <ElIcon class="expand-icon" :class="{ expanded: event.expanded }">
              <ArrowRight />
            </ElIcon>
            <span class="event-type-label">{{ getEventTypeLabel(event.eventType) }}</span>
            <span v-if="event.eventType === 'keydown' && event.keyboardKey" class="keyboard-key">
              ({{ event.keyboardKey }})
            </span>
          </div>
          <div class="event-header-right">
            <ElIcon class="delete-icon" @click.stop="handleDeleteEvent(event.id)">
              <Delete />
            </ElIcon>
          </div>
        </div>

        <!-- 事件内容（行为列表） -->
        <div v-show="event.expanded" class="event-content">
          <!-- 键盘事件的按键设置 -->
          <div v-if="event.eventType === 'keydown'" class="keyboard-setting">
            <span class="setting-label">监听按键：</span>
            <div
              class="keyboard-capture"
              :class="{ capturing: capturingEventId === event.id }"
              tabindex="0"
              @click="startCapture(event)"
              @keydown="handleKeyCapture($event, event)"
              @blur="stopCapture"
            >
              <span v-if="event.keyboardKey">{{ event.keyboardKey }}</span>
              <span v-else-if="capturingEventId === event.id" class="capturing-text">请按下按键...</span>
              <span v-else class="placeholder-text">点击设置按键</span>
            </div>
          </div>

          <!-- 行为列表 -->
          <div class="action-list">
            <div v-for="(action, actionIndex) in event.actions" :key="actionIndex" class="action-item">
              <div class="action-icon">
                <ElIcon><component :is="getActionIcon(action.type)" /></ElIcon>
              </div>
              <div
                class="action-info"
                role="button"
                tabindex="0"
                @click="handleEditAction(event, actionIndex)"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <span class="action-type">{{ getActionTypeLabel(action.type) }}</span>
                <span class="action-desc">{{ getActionDescription(action) }}</span>
              </div>
              <ElIcon class="action-delete" @click.stop="handleDeleteAction(event, actionIndex)">
                <Close />
              </ElIcon>
            </div>
          </div>

          <!-- 添加行为按键 -->
          <div
            class="add-action"
            role="button"
            tabindex="0"
            @click="handleAddAction(event)"
            @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
            @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
          >
            <ElIcon><Plus /></ElIcon>
            <span>添加行为</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else class="empty-state">
      <p>暂无事件</p>
      <p class="empty-tip">点击上方按钮添加事件</p>
    </div>

    <!-- 行为配置窗口 -->
    <ActionConfigDialog
      v-model:visible="actionDialogVisible"
      :action="currentAction"
      :event-type="currentEventType"
      @save="handleSaveAction"
    />
  </div>
</template>

<style lang="scss" scoped>
.event-panel {
  padding: 16px;
  height: 100%;
  overflow-y: auto;
}

.add-event-section {
  margin-bottom: 16px;

  :deep(.el-dropdown) {
    display: block;
    width: 100%;
  }
}

.add-event-btn {
  width: 100%;
  justify-content: center;
  font-size: 14px;
  height: 40px;
}

.event-type-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;

  .used-tag {
    font-size: 12px;
    color: #999;
    margin-left: 8px;
  }
}

.event-list {
  .event-item {
    background: #f5f7fa;
    border-radius: 6px;
    margin-bottom: 8px;
    overflow: hidden;
  }

  .event-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px 12px;
    cursor: pointer;

    &:hover {
      background: #ebeef5;
    }
  }

  .event-header-left {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .expand-icon {
    transition: transform 0.2s;
    font-size: 12px;

    &.expanded {
      transform: rotate(90deg);
    }
  }

  .event-type-label {
    font-weight: 500;
    font-size: 14px;
  }

  .keyboard-key {
    font-size: 12px;
    color: #666;
  }

  .delete-icon {
    color: #999;
    cursor: pointer;

    &:hover {
      color: #f56c6c;
    }
  }

  .event-content {
    padding: 0 12px 12px;
  }

  .keyboard-setting {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 10px;
    padding: 8px;
    background: #fff;
    border-radius: 4px;

    .setting-label {
      font-size: 13px;
      color: #666;
      white-space: nowrap;
    }

    .keyboard-capture {
      flex: 1;
      min-width: 120px;
      padding: 6px 12px;
      border: 1px solid #dcdfe6;
      border-radius: 4px;
      cursor: pointer;
      font-size: 13px;
      text-align: center;
      transition: all 0.2s;
      outline: none;

      &:hover {
        border-color: #409eff;
      }

      &:focus,
      &.capturing {
        border-color: #409eff;
        box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.2);
      }

      .placeholder-text {
        color: #c0c4cc;
      }

      .capturing-text {
        color: #409eff;
        animation: blink 1s infinite;
      }
    }
  }
}

@keyframes blink {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
}

.action-list {
  .action-item {
    display: flex;
    align-items: center;
    padding: 8px 10px;
    background: #fff;
    border-radius: 4px;
    margin-bottom: 6px;
    cursor: pointer;

    &:hover {
      background: #f0f2f5;

      .action-delete {
        opacity: 1;
      }
    }
  }

  .action-icon {
    width: 24px;
    height: 24px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #e6f7ff;
    border-radius: 4px;
    color: #1890ff;
    margin-right: 10px;
  }

  .action-info {
    flex: 1;
    min-width: 0;
  }

  .action-type {
    font-size: 13px;
    font-weight: 500;
    margin-right: 8px;
  }

  .action-desc {
    font-size: 12px;
    color: #999;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .action-delete {
    opacity: 0;
    color: #999;
    cursor: pointer;
    transition: opacity 0.2s;

    &:hover {
      color: #f56c6c;
    }
  }
}

.add-action {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px;
  color: #1890ff;
  cursor: pointer;
  border: 1px dashed #d9d9d9;
  border-radius: 4px;
  font-size: 13px;

  &:hover {
    border-color: #1890ff;
    background: #e6f7ff;
  }
}

.empty-state {
  text-align: center;
  padding: 40px 20px;
  color: #999;

  p {
    margin: 0;
  }

  .empty-tip {
    font-size: 12px;
    margin-top: 8px;
  }
}
</style>
