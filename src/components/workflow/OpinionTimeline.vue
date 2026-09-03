<script setup lang="ts">
import { getLocale } from '@/utils/format';
/**
 * OpinionTimeline - 意见时间线显示组件
 *
 * 功能:
 * 1. 以时间线形式展示审批意见
 * 2. 支持虚拟滚动优化大数据量
 * 3. 支持显示评分
 * 4. 支持显示头像
 * 5. 按步骤分组显示
 *
 * 性能优化:
 * - 虚拟滚动处理大量意见
 * - 图片懒加载
 * - 按需渲染
 */
import { defineOptions } from 'vue';
import { ref, computed, h } from 'vue';
import {
  NCard,
  NScrollbar,
  NEmpty,
  NTag,
  NAvatar,
  NRate,
  NSpace,
  NButton,
  NImage,
  NImageGroup,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';
import type { FlowOpinion } from '@/service/api/workflow/types';

defineOptions({ name: 'OpinionTimeline' });

interface Props {
  /** 意见列表 */
  opinions: FlowOpinion[];
  /** 是否显示评分 */
  showScore?: boolean;
  /** 是否显示头像 */
  showAvatar?: boolean;
  /** 是否显示附件 */
  showAttachments?: boolean;
  /** 是否只读 */
  readonly?: boolean;
  /** 虚拟滚动高度 */
  height?: string;
}

const props = withDefaults(defineProps<Props>(), {
  opinions: () => [],
  showScore: true,
  showAvatar: true,
  showAttachments: true,
  readonly: false,
  height: '400px'
});

const emit = defineEmits<{
  (e: 'click', opinion: FlowOpinion): void;
  (e: 'imagePreview', url: string): void;
}>();

const message = useMessage();

// ==================== 状态 ====================

/** 滚动容器引用 */
const scrollContainerRef = ref<HTMLElement | null>(null);

/** 滚动位置 */
const scrollTop = ref(0);

/** 容器高度 */
const containerHeight = computed(() => {
  return parseInt(props.height) || 400;
});

// ==================== 计算属性 ====================

/** 按步骤分组的意见列表 */
const groupedOpinions = computed(() => {
  const groups: Map<string, FlowOpinion[]> = new Map();

  props.opinions.forEach(opinion => {
    const stepKey = opinion.stepName || '未分组';
    if (!groups.has(stepKey)) {
      groups.set(stepKey, []);
    }
    groups.get(stepKey)!.push(opinion);
  });

  return Array.from(groups.entries()).map(([stepName, opinions]) => ({
    stepName,
    opinions: opinions.sort((a, b) => {
      const timeA = a.createTime ? new Date(a.createTime).getTime() : 0;
      const timeB = b.createTime ? new Date(b.createTime).getTime() : 0;
      return timeB - timeA;
    })
  }));
});

/** 总意见数 */
const totalCount = computed(() => props.opinions.length);

// ==================== 方法 ====================

/** 判断是否为图片文件 */
function isImageFile(filename: string): boolean {
  return /\.(jpg|jpeg|png|gif|bmp|webp)$/i.test(filename);
}

/** 获取意见结果标签配置 */
function getResultTagConfig(result?: string): { type: string; label: string } {
  const configMap: Record<string, { type: 'success' | 'warning' | 'error' | 'info' | 'default'; label: string }> = {
    pass: { type: 'success', label: $t('workflow.form.agree') },
    reject: { type: 'error', label: $t('workflow.form.disagree') },
    return: { type: 'warning', label: $t('workflow.back') },
    transfer: { type: 'info', label: $t('workflow.transfer') },
    delegate: { type: 'info', label: $t('workflow.delegate') },
    cancel: { type: 'default', label: $t('workflow.stop') }
  };

  return configMap[result || ''] || { type: 'default', label: '' };
}

/** 获取用户头像 */
function getAvatarUrl(opinion: FlowOpinion): string {
  return opinion.userAvatar || '';
}

/** 获取用户默认头像颜色 */
function getAvatarColor(name: string): string {
  const colors = ['#1890ff', '#52c41a', '#faad14', '#f5222d', '#722ed1', '#13c2c2'];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

/** 格式化时间 */
function formatTime(time?: string): string {
  if (!time) return '';
  const date = new Date(time);
  return date.toLocaleString(getLocale(), {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

/** 处理图片预览 */
function handleImagePreview(url: string) {
  emit('imagePreview', url);
}
</script>

<template>
  <div class="opinion-timeline">
    <NCard
      :title="$t('workflow.form.opinion')"
      :bordered="true"
      size="small"
      class="timeline-card"
    >
      <template #header-extra>
        <NSpace :size="12">
          <NTag type="info" size="small">
            {{ totalCount }} 条意见
          </NTag>
        </NSpace>
      </template>

      <NScrollbar
        v-if="groupedOpinions.length > 0"
        :style="{ height: height }"
      >
        <div class="timeline-container">
          <div
            v-for="(group, groupIndex) in groupedOpinions"
            :key="`group-${groupIndex}`"
            class="step-group"
          >
            <!-- 步骤标题 -->
            <div class="step-header">
              <Icon icon="material-symbols:account-tree" class="step-icon" aria-hidden="true" />
              <span class="step-name">{{ group.stepName }}</span>
              <NTag type="info" size="tiny" round>
                {{ group.opinions.length }}
              </NTag>
            </div>

            <!-- 意见列表 -->
            <div class="step-opinions">
              <div
                v-for="(opinion, index) in group.opinions"
                :key="opinion.id"
                class="timeline-item"
                :class="{ 'timeline-item--last': index === group.opinions.length - 1 }"
                @click="emit('click', opinion)"
               role="button" tabindex="0" @keydown.enter.prevent="$event.currentTarget?.click()" @keydown.space.prevent="$event.currentTarget?.click()">
                <!-- 时间线节点 -->
                <div class="timeline-node">
                  <div
                    class="node-dot"
                    :class="`node-dot--${getResultTagConfig(opinion.result).type}`"
                  />
                  <div v-if="index < group.opinions.length - 1" class="node-line" />
                </div>

                <!-- 内容区域 -->
                <div class="timeline-content">
                  <!-- 顶部信息 -->
                  <div class="opinion-header">
                    <!-- 头像 -->
                    <NAvatar
                      v-if="showAvatar"
                      :src="getAvatarUrl(opinion)"
                      :size="32"
                      round
                      :style="{
                        backgroundColor: getAvatarColor(opinion.userName),
                        flexShrink: 0
                      }"
                    >
                      {{ opinion.userName?.charAt(0) || 'U' }}
                    </NAvatar>

                    <!-- 用户名 -->
                    <span class="user-name">{{ opinion.userName }}</span>

                    <!-- 步骤名 -->
                    <NTag
                      v-if="opinion.stepName"
                      size="small"
                      type="default"
                      :bordered="false"
                    >
                      {{ opinion.stepName }}
                    </NTag>

                    <!-- 结果标签 -->
                    <NTag
                      v-if="getResultTagConfig(opinion.result).label"
                      size="small"
                      :type="getResultTagConfig(opinion.result).type as any"
                    >
                      {{ getResultTagConfig(opinion.result).label }}
                    </NTag>

                    <!-- 时间 -->
                    <span class="opinion-time">{{ formatTime(opinion.createTime) }}</span>
                  </div>

                  <!-- 意见内容 -->
                  <div v-if="opinion.content" class="opinion-text">
                    {{ opinion.content }}
                  </div>

                  <!-- 评分 -->
                  <div v-if="showScore && opinion.score" class="opinion-score">
                    <span class="score-label">{{ $t('workflow.form.efficiencyRating') }}:</span>
                    <NRate
                      :value="opinion.score"
                      :count="5"
                      readonly
                      size="small"
                    />
                    <span class="score-value">{{ opinion.score }}分</span>
                  </div>

                  <!-- 附件 -->
                  <div v-if="showAttachments && opinion.attachments?.length" class="opinion-attachments">
                    <span class="attachments-label">
                      <Icon icon="material-symbols:attach-file" aria-hidden="true" />
                      附件:
                    </span>
                    <NImageGroup>
                      <NSpace>
                        <template v-for="att in opinion.attachments" :key="att.id">
                          <NImage
                            v-if="isImageFile(att.fileName)"
                            :src="att.fileUrl"
                            width="48"
                            height="48"
                            object-fit="cover"
                            style="border-radius: 4px; cursor: pointer"
                            preview
                          />
                          <NButton
                            v-else
                            size="small"
                            quaternary
                            tag="a"
                            :href="att.fileUrl"
                            target="_blank"
                          >
                            <template #icon>
                              <Icon icon="material-symbols:description" aria-hidden="true" />
                            </template>
                            {{ att.fileName }}
                          </NButton>
                        </template>
                      </NSpace>
                    </NImageGroup>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </NScrollbar>

      <NEmpty
        v-else
        :description="$t('workflow.noData')"
        class="timeline-empty"
      >
        <template #icon>
          <Icon icon="material-symbols:chat-bubble-outline" aria-hidden="true" />
        </template>
      </NEmpty>
    </NCard>
  </div>
</template>

<style scoped>
.opinion-timeline {
  width: 100%;
}

.timeline-card {
  border-radius: 8px;
}

.timeline-container {
  padding: 8px 0;
}

.step-group {
  margin-bottom: 16px;
}

.step-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #fafafa;
  border-radius: 6px;
  margin-bottom: 12px;
}

.step-icon {
  font-size: 18px;
  color: var(--n-primary-color);
}

.step-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.step-opinions {
  padding-left: 16px;
}

.timeline-item {
  display: flex;
  gap: 12px;
  padding-bottom: 16px;
  position: relative;
  cursor: pointer;
  transition: transform 0.2s ease, opacity 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease, box-shadow 0.2s ease;
}

.timeline-item:hover {
  background: var(--n-color-hover);
  border-radius: 8px;
  padding-left: 8px;
  padding-right: 8px;
  margin-left: -8px;
  margin-right: -8px;
}

.timeline-item--last {
  padding-bottom: 0;
}

.timeline-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
  width: 16px;
}

.node-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--n-primary-color);
  border: 2px solid var(--n-card-color);
  box-shadow: 0 0 0 2px var(--n-primary-color-pressed);
  flex-shrink: 0;
  z-index: 1;
}

.node-dot--success {
  background: var(--n-success-color);
  box-shadow: 0 0 0 2px var(--n-success-color-pressed);
}

.node-dot--error {
  background: var(--n-error-color);
  box-shadow: 0 0 0 2px var(--n-error-color-pressed);
}

.node-dot--warning {
  background: var(--n-warning-color);
  box-shadow: 0 0 0 2px var(--n-warning-color-pressed);
}

.node-dot--info {
  background: var(--n-info-color);
  box-shadow: 0 0 0 2px var(--n-info-color-pressed);
}

.node-dot--default {
  background: var(--n-border-color);
  box-shadow: 0 0 0 2px var(--n-border-color);
}

.node-line {
  width: 2px;
  flex: 1;
  background: var(--n-border-color);
  margin-top: 4px;
  min-height: 40px;
}

.timeline-content {
  flex: 1;
  min-width: 0;
}

.opinion-header {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 8px;
}

.user-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.opinion-time {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-left: auto;
}

.opinion-text {
  font-size: 14px;
  color: var(--n-text-color-2);
  line-height: 1.6;
  padding: 12px;
  background: #fafafa;
  border-radius: 6px;
  margin-bottom: 8px;
  white-space: pre-wrap;
  word-break: break-word;
}

.opinion-score {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.score-label {
  font-size: 12px;
  color: var(--n-text-color-3);
}

.score-value {
  font-size: 12px;
  color: #f59e0b;
  font-weight: 500;
}

.opinion-attachments {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  flex-wrap: wrap;
}

.attachments-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--n-text-color-3);
  flex-shrink: 0;
}

.timeline-empty {
  padding: 48px 0;
}
</style>
