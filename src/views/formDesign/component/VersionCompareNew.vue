<template>
  <div class="version-compare">
    <div class="compare-header">
      <div class="version-info left">
        <n-tag type="info" size="large">v{{ version1.versionNo }}</n-tag>
        <span class="version-time">{{ formatTime(version1.createTime) }}</span>
        <span class="version-user">{{ version1.createByName || version1.createBy }}</span>
      </div>

      <div class="compare-arrow">
        <n-icon size="24" aria-hidden="true"><ArrowRightOutlined /></n-icon>
      </div>

      <div class="version-info right">
        <n-tag type="success" size="large">v{{ version2.versionNo }}</n-tag>
        <span class="version-time">{{ formatTime(version2.createTime) }}</span>
        <span class="version-user">{{ version2.createByName || version2.createBy }}</span>
      </div>

      <n-button @click="$emit('back')" style="margin-left: auto">
        <template #icon><ArrowLeftOutlined /></template>
        返回列表
      </n-button>
    </div>

    <div class="compare-summary">
      <n-space>
        <n-statistic label="新增">
          <template #default>
            <span class="stat-added">+{{ diffResult.statistics.addedCount }}</span>
          </template>
        </n-statistic>
        <n-statistic label="删除">
          <template #default>
            <span class="stat-removed">-{{ diffResult.statistics.removedCount }}</span>
          </template>
        </n-statistic>
        <n-statistic label="修改">
          <template #default>
            <span class="stat-modified">~{{ diffResult.statistics.modifiedCount }}</span>
          </template>
        </n-statistic>
        <n-statistic label="未变">
          <template #default>
            <span class="stat-unchanged">={{ diffResult.statistics.unchangedCount }}</span>
          </template>
        </n-statistic>
      </n-space>
    </div>

    <n-tabs type="line" animated>
      <n-tab-pane name="all" tab="全部变更">
        <div class="diff-list">
          <template v-for="field in allChanges" :key="field.fieldId">
            <div class="diff-item" :class="getDiffClass(field.diffType)">
              <div class="diff-icon">
                <n-icon aria-hidden="true">{{ getDiffIcon(field.diffType) }}</n-icon>
              </div>
              <div class="diff-content">
                <div class="diff-header">
                  <span class="diff-type-badge" :class="getDiffTypeClass(field.diffType)">
                    {{ getDiffTypeLabel(field.diffType) }}
                  </span>
                  <span class="field-label">{{ field.fieldLabel || field.fieldId }}</span>
                  <span class="field-type">{{ field.fieldType }}</span>
                </div>
                <div v-if="field.changeDescription" class="diff-desc">
                  {{ field.changeDescription }}
                </div>
                <div class="diff-details">
                  <div v-if="field.oldConfig" class="old-value">
                    <span class="label">旧值:</span>
                    <code>{{ formatConfig(field.oldConfig) }}</code>
                  </div>
                  <div v-if="field.newConfig" class="new-value">
                    <span class="label">新值:</span>
                    <code>{{ formatConfig(field.newConfig) }}</code>
                  </div>
                </div>
              </div>
            </div>
          </template>

          <n-empty v-if="allChanges.length === 0" description="两个版本无差异" />
        </div>
      </n-tab-pane>

      <n-tab-pane name="added" tab="新增">
        <div class="diff-list">
          <template v-for="field in diffResult.addedFields" :key="field.fieldId">
            <div class="diff-item added">
              <div class="diff-icon"><n-icon aria-hidden="true"><PlusCircleOutlined /></n-icon></div>
              <div class="diff-content">
                <div class="diff-header">
                  <span class="field-label">{{ field.fieldLabel || field.fieldId }}</span>
                  <span class="field-type">{{ field.fieldType }}</span>
                </div>
              </div>
            </div>
          </template>
          <n-empty v-if="diffResult.addedFields?.length === 0" description="无新增字段" />
        </div>
      </n-tab-pane>

      <n-tab-pane name="removed" tab="删除">
        <div class="diff-list">
          <template v-for="field in diffResult.removedFields" :key="field.fieldId">
            <div class="diff-item removed">
              <div class="diff-icon"><n-icon aria-hidden="true"><MinusCircleOutlined /></n-icon></div>
              <div class="diff-content">
                <div class="diff-header">
                  <span class="field-label">{{ field.fieldLabel || field.fieldId }}</span>
                  <span class="field-type">{{ field.fieldType }}</span>
                </div>
              </div>
            </div>
          </template>
          <n-empty v-if="diffResult.removedFields?.length === 0" description="无删除字段" />
        </div>
      </n-tab-pane>

      <n-tab-pane name="modified" tab="修改">
        <div class="diff-list">
          <template v-for="field in diffResult.modifiedFields" :key="field.fieldId">
            <div class="diff-item modified">
              <div class="diff-icon"><n-icon aria-hidden="true"><EditOutlined /></n-icon></div>
              <div class="diff-content">
                <div class="diff-header">
                  <span class="field-label">{{ field.fieldLabel || field.fieldId }}</span>
                  <span class="field-type">{{ field.fieldType }}</span>
                </div>
                <div class="diff-desc">{{ field.changeDescription }}</div>
              </div>
            </div>
          </template>
          <n-empty v-if="diffResult.modifiedFields?.length === 0" description="无修改字段" />
        </div>
      </n-tab-pane>
    </n-tabs>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { NTabs, NTabPane, NTag, NButton, NIcon, NSpace, NStatistic, NEmpty } from 'naive-ui';


import {
  ArrowRightOutlined, ArrowLeftOutlined,
  PlusCircleOutlined, MinusCircleOutlined,
  EditOutlined, SwapOutlined, CloseCircleOutlined
} from '@vicons/antd'

defineOptions({
  name: 'VersionCompareNew'
})

const props = defineProps({
  version1: Object,
  version2: Object,
  diffResult: Object
})

defineEmits(['back'])

const allChanges = computed(() => {
  if (!props.diffResult) return []
  return [
    ...(props.diffResult.addedFields || []),
    ...(props.diffResult.modifiedFields || []),
    ...(props.diffResult.removedFields || [])
  ]
})

function getDiffClass(diffType) {
  return {
    'added': diffType === 'ADD',
    'removed': diffType === 'REMOVE',
    'modified': diffType === 'MODIFY',
    'unchanged': diffType === 'UNCHANGED'
  }
}

function getDiffIcon(diffType) {
  switch (diffType) {
    case 'ADD': return PlusCircleOutlined
    case 'REMOVE': return MinusCircleOutlined
    case 'MODIFY': return EditOutlined
    default: return SwapOutlined
  }
}

function getDiffTypeLabel(diffType) {
  switch (diffType) {
    case 'ADD': return '新增'
    case 'REMOVE': return '删除'
    case 'MODIFY': return '修改'
    case 'UNCHANGED': return '未变'
    default: return diffType
  }
}

function getDiffTypeClass(diffType) {
  return (diffType || '').toLowerCase();
}

function formatTime(time) {
  if (!time) return ''
  return new Date(time).toLocaleString('zh-CN')
}

function formatConfig(config) {
  if (!config) return ''
  if (typeof config === 'string') return config.substring(0, 100)
  try {
    const str = JSON.stringify(config)
    return str.length > 100 ? str.substring(0, 100) + '...' : str
  } catch {
    return String(config)
  }
}
</script>

<style scoped>
.version-compare {
  padding: 16px 0;
}

.compare-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: #fafafa;
  border-radius: 8px;
  margin-bottom: 16px;
}

.version-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.version-time {
  font-size: 12px;
  color: #666;
}

.version-user {
  font-size: 12px;
  color: #999;
}

.compare-arrow {
  color: #1890ff;
}

.compare-summary {
  padding: 12px 16px;
  background: #f0f7ff;
  border-radius: 6px;
  margin-bottom: 16px;
}

.stat-added { color: #52c41a; font-weight: bold; }
.stat-removed { color: #ff4d4f; font-weight: bold; }
.stat-modified { color: #faad14; font-weight: bold; }
.stat-unchanged { color: #999; font-weight: bold; }

.diff-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: 500px;
  overflow-y: auto;
}

.diff-item {
  display: flex;
  gap: 12px;
  padding: 12px;
  border-radius: 6px;
  border: 1px solid #e8e8e8;
  background: #fff;
}

.diff-item.added {
  border-color: #b7eb8f;
  background: #f6ffed;
}

.diff-item.removed {
  border-color: #ffccc7;
  background: #fff2f0;
}

.diff-item.modified {
  border-color: #ffe58f;
  background: #fffbe6;
}

.diff-icon {
  font-size: 18px;
}

.diff-item.added .diff-icon { color: #52c41a; }
.diff-item.removed .diff-icon { color: #ff4d4f; }
.diff-item.modified .diff-icon { color: #faad14; }

.diff-content {
  flex: 1;
}

.diff-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.diff-type-badge {
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  color: #fff;
}

.diff-type-badge.add { background: #52c41a; }
.diff-type-badge.remove { background: #ff4d4f; }
.diff-type-badge.modify { background: #faad14; }

.field-label {
  font-weight: 500;
}

.field-type {
  font-size: 12px;
  color: #999;
}

.diff-desc {
  font-size: 12px;
  color: #666;
  margin-top: 4px;
}

.diff-details {
  margin-top: 8px;
  padding: 8px;
  background: #fafafa;
  border-radius: 4px;
  font-size: 12px;
}

.old-value { color: #999; margin-bottom: 4px; }
.new-value { color: #52c41a; }

code {
  background: #f0f0f0;
  padding: 2px 4px;
  border-radius: 2px;
  font-family: monospace;
}
</style>
