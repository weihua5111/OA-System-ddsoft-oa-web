<template>
  <div class="version-item" :class="{ selected: isSelected, locked: version.isLocked }">
    <n-checkbox :checked="isSelected" @update:checked="toggleSelect" />

    <div class="version-info">
      <div class="version-header">
        <n-tag type="info" size="small">v{{ version.versionNo }}</n-tag>

        <n-tag
          v-for="tag in version.tags"
          :key="tag.id"
          :color="{ color: tag.tagColor, textColor: '#fff', borderColor: tag.tagColor }"
          size="small"
        >
          {{ tag.tagName }}
        </n-tag>

        <n-tag v-if="version.isLocked" type="warning" size="small">
          <template #icon>
            <n-icon aria-hidden="true"><LockOutlined /></n-icon>
          </template>
          已锁定
        </n-tag>

        <n-tag v-if="version.isCurrent" type="success" size="small">当前版本</n-tag>
      </div>

      <div class="version-meta">
        <span class="meta-item">
          <n-icon aria-hidden="true"><UserOutlined /></n-icon>
          {{ version.createByName || version.createBy }}
        </span>
        <span class="meta-item">
          <n-icon aria-hidden="true"><ClockCircleOutlined /></n-icon>
          {{ formatTime(version.createTime) }}
        </span>
        <span v-if="version.contentSize" class="meta-item">
          {{ formatSize(version.contentSize) }}
        </span>
      </div>
    </div>

    <div class="version-actions">
      <n-button size="small" @click="$emit('preview', version)">预览</n-button>
      <n-button
        size="small"
        type="primary"
        ghost
        :disabled="version.isLocked"
        @click="$emit('restore', version)"
      >
        恢复
      </n-button>
      <n-dropdown :options="actionOptions" @select="handleAction" trigger="click">
        <n-button size="small">更多</n-button>
      </n-dropdown>
    </div>
  </div>
</template>

<script setup lang="tsx">
import { computed } from 'vue'
import { NCheckbox, NTag, NButton, NDropdown, NIcon } from 'naive-ui';


import { LockOutlined, UnlockOutlined, TagOutlined, DeleteOutlined, UserOutlined, ClockCircleOutlined } from '@vicons/antd'

defineOptions({
  name: 'VersionItemNew'
})

const props = defineProps({
  version: {
    type: Object,
    required: true
  },
  selectedVersions: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['select', 'preview', 'restore', 'lock', 'tag', 'delete'])

const isSelected = computed(() => {
  return props.selectedVersions.some(v => v.id === props.version.id)
})

const actionOptions = computed(() => {
  const options = [
    {
      label: props.version.isLocked ? '解锁版本' : '锁定版本',
      key: 'lock',
      icon: () => props.version.isLocked
        ? <UnlockOutlined />
        : <LockOutlined />
    },
    {
      label: '添加标签',
      key: 'tag',
      icon: () => <TagOutlined />
    }
  ]

  if (!props.version.isCurrent && !props.version.isLocked) {
    options.push({
      label: '删除版本',
      key: 'delete',
      icon: () => <DeleteOutlined />
    })
  }

  return options
})

function toggleSelect() {
  emit('select', props.version)
}

function handleAction(key) {
  switch (key) {
    case 'lock':
      emit('lock', props.version)
      break
    case 'tag':
      emit('tag', props.version)
      break
    case 'delete':
      emit('delete', props.version)
      break
  }
}

function formatTime(time) {
  if (!time) return ''
  const date = new Date(time)
  return date.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function formatSize(bytes) {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}
</script>

<style scoped>
.version-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 16px;
  background: #fafafa;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  transition: all 0.2s;
}

.version-item:hover {
  background: #f0f7ff;
  border-color: #1890ff;
}

.version-item.selected {
  background: #e6f7ff;
  border-color: #1890ff;
}

.version-item.locked {
  background: #fff7e6;
  border-color: #faad14;
}

.version-info {
  flex: 1;
  min-width: 0;
}

.version-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 6px;
}

.version-meta {
  display: flex;
  align-items: center;
  gap: 16px;
  color: #666;
  font-size: 12px;
}

.meta-item {
  display: flex;
  align-items: center;
  gap: 4px;
}

.version-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
</style>
