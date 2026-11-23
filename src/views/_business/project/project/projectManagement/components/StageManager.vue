<script setup lang="ts">
/**
 * 阶段管理组件
 * 用于管理项目的阶段和里程碑
 *
 * 功能说明：
 * 1. 阶段列表展示
 * 2. 阶段进度显示
 * 3. 点击查看详情
 */
import { computed, ref } from 'vue';
import { NEmpty, NProgress, NSpin, NTree, useMessage } from 'naive-ui';
import type { TreeOption } from 'naive-ui';
import type { Milestone } from '../types';
import { fetchMilestone } from '../api';

interface Props {
  /** 父阶段ID */
  parentStageId?: string | null;
  /** 是否加载中 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  parentStageId: null,
  loading: false
});

const emit = defineEmits<{
  (e: 'stage-click', stage: Milestone): void;
}>();

const message = useMessage();

/** 里程碑数据 */
const milestoneData = ref<Milestone[]>([]);

/** 本地加载状态 */
const localLoading = ref(false);

/** 加载里程碑数据 */
async function loadMilestone() {
  if (!props.parentStageId) {
    milestoneData.value = [];
    return;
  }

  localLoading.value = true;

  try {
    const res = await fetchMilestone(props.parentStageId);
    if (res?.code === '0') {
      milestoneData.value = res.data?.children || [];
    }
  } catch (error) {
    console.error('加载里程碑失败:', error);
    message.error('加载里程碑加载失败');
  } finally {
    localLoading.value = false;
  }
}

/** 转换为树形选项 */
const treeOptions = computed<TreeOption[]>(() => {
  return milestoneData.value.map(m => ({
    key: m.id,
    label: m.name,
    data: m,
    children:
      m.children?.map(c => ({
        key: c.id,
        label: c.name,
        data: c
      })) || []
  }));
});

/** 获取进度颜色 */
function getProgressColor(percent?: number): string {
  if (!percent) return '#909399';
  if (percent < 30) return '#f56c6c';
  if (percent < 70) return '#e6a23c';
  return '#67c23a';
}

/** 处理节点点击 */
function handleNodeClick(key: string, option: TreeOption) {
  if (option.data) {
    emit('stage-click', option.data as Milestone);
  }
}

/** 暴露方法 */
defineExpose({
  reload: loadMilestone
});
</script>

<template>
  <div class="stage-manager">
    <NSpin :show="localLoading || loading">
      <div v-if="!parentStageId" class="stage-empty">
        <NEmpty description="暂无阶段数据" />
      </div>

      <div v-else-if="milestoneData.length === 0 && !localLoading" class="stage-empty">
        <NEmpty description="暂无里程碑" />
      </div>

      <div v-else class="stage-list">
        <div
          v-for="stage in milestoneData"
          :key="stage.id"
          class="stage-item"
          role="button"
          tabindex="0"
          @click="emit('stage-click', stage)"
          @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
          @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
        >
          <div class="stage-header">
            <span class="stage-name">{{ stage.name }}</span>
            <span class="stage-progress">{{ stage.progress || 0 }}%</span>
          </div>
          <NProgress
            type="line"
            :percentage="stage.progress || 0"
            :color="getProgressColor(stage.progress)"
            :show-indicator="false"
            :height="6"
            :border-radius="3"
          />
          <div v-if="stage.children && stage.children.length > 0" class="stage-children">
            <div v-for="child in stage.children" :key="child.id" class="child-stage">
              <span class="child-name">{{ child.name }}</span>
              <NProgress
                type="line"
                :percentage="child.progress || 0"
                :color="getProgressColor(child.progress)"
                :show-indicator="false"
                :height="4"
                :border-radius="2"
                size="small"
              />
            </div>
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.stage-manager {
  padding: 16px;
}

.stage-empty {
  padding: 40px;
  text-align: center;
}

.stage-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.stage-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
}

.stage-item:hover {
  background: var(--fill-3);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.stage-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.stage-name {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1);
}

.stage-progress {
  font-size: 14px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

.stage-children {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px dashed var(--line-color);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.child-stage {
  padding: 8px 12px;
  background: rgb(var(--container-bg-color));
  border-radius: 6px;
}

.child-name {
  display: block;
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}
</style>
