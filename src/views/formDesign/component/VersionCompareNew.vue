<script setup>
import { computed } from 'vue';
import { NButton, NEmpty, NIcon, NSpace, NStatistic, NTabPane, NTabs, NTag } from 'naive-ui';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CloseCircleOutlined,
  EditOutlined,
  MinusCircleOutlined,
  PlusCircleOutlined,
  SwapOutlined
} from '@vicons/antd';

const props = defineProps({
  version1: Object,
  version2: Object,
  diffResult: Object
});

defineEmits(['back']);

defineOptions({
  name: 'VersionCompareNew'
});

const allChanges = computed(() => {
  if (!props.diffResult) return [];
  return [
    ...(props.diffResult.addedFields || []),
    ...(props.diffResult.modifiedFields || []),
    ...(props.diffResult.removedFields || [])
  ];
});

function getDiffClass(diffType) {
  return {
    added: diffType === 'ADD',
    removed: diffType === 'REMOVE',
    modified: diffType === 'MODIFY',
    unchanged: diffType === 'UNCHANGED'
  };
}

function getDiffIcon(diffType) {
  switch (diffType) {
    case 'ADD':
      return PlusCircleOutlined;
    case 'REMOVE':
      return MinusCircleOutlined;
    case 'MODIFY':
      return EditOutlined;
    default:
      return SwapOutlined;
  }
}

function getDiffTypeLabel(diffType) {
  switch (diffType) {
    case 'ADD':
      return '新增';
    case 'REMOVE':
      return '删除';
    case 'MODIFY':
      return '修改';
    case 'UNCHANGED':
      return '未变';
    default:
      return diffType;
  }
}

function getDiffTypeClass(diffType) {
  return (diffType || '').toLowerCase();
}

function formatTime(time) {
  if (!time) return '';
  return new Date(time).toLocaleString('zh-CN');
}

function formatConfig(config) {
  if (!config) return '';
  if (typeof config === 'string') return config.substring(0, 100);
  try {
    const str = JSON.stringify(config);
    return str.length > 100 ? `${str.substring(0, 100)}...` : str;
  } catch {
    return String(config);
  }
}
</script>

<template>
  <div class="version-compare">
    <div class="compare-header">
      <div class="version-info left">
        <NTag type="info" size="large">v{{ version1.versionNo }}</NTag>
        <span class="version-time">{{ formatTime(version1.createTime) }}</span>
        <span class="version-user">{{ version1.createByName || version1.createBy }}</span>
      </div>

      <div class="compare-arrow">
        <NIcon size="24" aria-hidden="true"><ArrowRightOutlined /></NIcon>
      </div>

      <div class="version-info right">
        <NTag type="success" size="large">v{{ version2.versionNo }}</NTag>
        <span class="version-time">{{ formatTime(version2.createTime) }}</span>
        <span class="version-user">{{ version2.createByName || version2.createBy }}</span>
      </div>

      <NButton style="margin-left: auto" @click="$emit('back')">
        <template #icon><ArrowLeftOutlined /></template>
        返回列表
      </NButton>
    </div>

    <div class="compare-summary">
      <NSpace>
        <NStatistic label="新增">
          <template #default>
            <span class="stat-added">+{{ diffResult.statistics.addedCount }}</span>
          </template>
        </NStatistic>
        <NStatistic label="删除">
          <template #default>
            <span class="stat-removed">-{{ diffResult.statistics.removedCount }}</span>
          </template>
        </NStatistic>
        <NStatistic label="修改">
          <template #default>
            <span class="stat-modified">~{{ diffResult.statistics.modifiedCount }}</span>
          </template>
        </NStatistic>
        <NStatistic label="未变">
          <template #default>
            <span class="stat-unchanged">={{ diffResult.statistics.unchangedCount }}</span>
          </template>
        </NStatistic>
      </NSpace>
    </div>

    <NTabs type="line" animated>
      <NTabPane name="all" tab="全部变更">
        <div class="diff-list">
          <template v-for="field in allChanges" :key="field.fieldId">
            <div class="diff-item" :class="getDiffClass(field.diffType)">
              <div class="diff-icon">
                <NIcon aria-hidden="true">{{ getDiffIcon(field.diffType) }}</NIcon>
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

          <NEmpty v-if="allChanges.length === 0" description="两个版本无差异" />
        </div>
      </NTabPane>

      <NTabPane name="added" tab="新增">
        <div class="diff-list">
          <template v-for="field in diffResult.addedFields" :key="field.fieldId">
            <div class="diff-item added">
              <div class="diff-icon">
                <NIcon aria-hidden="true"><PlusCircleOutlined /></NIcon>
              </div>
              <div class="diff-content">
                <div class="diff-header">
                  <span class="field-label">{{ field.fieldLabel || field.fieldId }}</span>
                  <span class="field-type">{{ field.fieldType }}</span>
                </div>
              </div>
            </div>
          </template>
          <NEmpty v-if="diffResult.addedFields?.length === 0" description="无新增字段" />
        </div>
      </NTabPane>

      <NTabPane name="removed" tab="删除">
        <div class="diff-list">
          <template v-for="field in diffResult.removedFields" :key="field.fieldId">
            <div class="diff-item removed">
              <div class="diff-icon">
                <NIcon aria-hidden="true"><MinusCircleOutlined /></NIcon>
              </div>
              <div class="diff-content">
                <div class="diff-header">
                  <span class="field-label">{{ field.fieldLabel || field.fieldId }}</span>
                  <span class="field-type">{{ field.fieldType }}</span>
                </div>
              </div>
            </div>
          </template>
          <NEmpty v-if="diffResult.removedFields?.length === 0" description="无删除字段" />
        </div>
      </NTabPane>

      <NTabPane name="modified" tab="修改">
        <div class="diff-list">
          <template v-for="field in diffResult.modifiedFields" :key="field.fieldId">
            <div class="diff-item modified">
              <div class="diff-icon">
                <NIcon aria-hidden="true"><EditOutlined /></NIcon>
              </div>
              <div class="diff-content">
                <div class="diff-header">
                  <span class="field-label">{{ field.fieldLabel || field.fieldId }}</span>
                  <span class="field-type">{{ field.fieldType }}</span>
                </div>
                <div class="diff-desc">{{ field.changeDescription }}</div>
              </div>
            </div>
          </template>
          <NEmpty v-if="diffResult.modifiedFields?.length === 0" description="无修改字段" />
        </div>
      </NTabPane>
    </NTabs>
  </div>
</template>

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

.stat-added {
  color: #52c41a;
  font-weight: bold;
}
.stat-removed {
  color: #ff4d4f;
  font-weight: bold;
}
.stat-modified {
  color: #faad14;
  font-weight: bold;
}
.stat-unchanged {
  color: #999;
  font-weight: bold;
}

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

.diff-item.added .diff-icon {
  color: #52c41a;
}
.diff-item.removed .diff-icon {
  color: #ff4d4f;
}
.diff-item.modified .diff-icon {
  color: #faad14;
}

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

.diff-type-badge.add {
  background: #52c41a;
}
.diff-type-badge.remove {
  background: #ff4d4f;
}
.diff-type-badge.modify {
  background: #faad14;
}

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

.old-value {
  color: #999;
  margin-bottom: 4px;
}
.new-value {
  color: #52c41a;
}

code {
  background: #f0f0f0;
  padding: 2px 4px;
  border-radius: 2px;
  font-family: var(--font-mono);
}
</style>
