<!--
  20261006-chenweihua
  AffairsTopicViewer — 办事专题
  专题卡片网格（热门/新增标签 + 服务数）
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 办事专题：卡片网格 + 标签
 */
import { computed } from 'vue';
import PanelHeader, { type MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface Topic {
  id: number;
  name: string;
  desc: string;
  color: string;
  hot?: boolean;
  isNew?: boolean;
  count: number;
}

interface AffairsTopicConfig {
  title?: string;
  /** 是否显示内置标题栏（默认 true），与全局 BusinessComponentConfig 契约对齐 */
  showBuiltinTitle?: boolean;
  topics?: Topic[];
  bgColor?: string;
  /** 「更多」按钮配置：由标题 Tab 的「更多」开关写入（镜像字段 builtinMore） */
  builtinMore?: MoreAction;
}

const props = withDefaults(
  defineProps<{
    config: AffairsTopicConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 400 }
);

const defaultTopics: Topic[] = [
  { id: 1, name: '员工入职', desc: '入职手续办理、转正申请', color: '#409eff', hot: true, count: 8 },
  { id: 2, name: '请假申请', desc: '年假、病假、事假申请', color: '#67c23a', hot: true, count: 5 },
  { id: 3, name: '费用报销', desc: '差旅费、业务招待费报销', color: '#e6a23c', isNew: true, count: 12 },
  { id: 4, name: '用车申请', desc: '公务用车申请与调度', color: '#f56c6c', count: 6 },
  { id: 5, name: '采购申请', desc: '办公用品、设备采购', color: '#909399', hot: true, count: 9 },
  { id: 6, name: '会议室预定', desc: '会议室查询与在线预订', color: '#c71585', isNew: true, count: 4 }
];

const title = computed(() => props.config?.title || '办事专题');
const topics = computed(() => resolveBizList<Topic>(props.config, 'topics', { mock: defaultTopics }));

/**
 * 2026-10-10 chenweihua：改为响应式读builtinMore。
 * 原来是无条件 `{ enabled: true }` 常量 —— 组件里没有任何开关能关掉这个按钮，
 * 用户在标题 Tab 取消勾选「更多」后画布依旧显示（用户截图反馈）。
 */
const more = computed<MoreAction>(() => props.config?.builtinMore || { enabled: false, text: '更多' });

const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`
}));

function handleClick(_topic: Topic) {}
function handleMoreClick(_action: MoreAction) {}
</script>

<template>
  <div class="at" :style="rootStyle">
    <!-- 2026-10-10 chenweihua：补 show-title —— 此前漏传导致 PanelHeader 用默认 true，「开启标题」开关在这些组件上完全失效 -->
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle !== false" :more="more" @more="handleMoreClick" />
    <div class="at__grid">
      <div
        v-for="topic in topics"
        :key="topic.id"
        class="at__card"
        :style="{ '--topic-color': topic.color }"
        @click="handleClick(topic)"
      >
        <div class="at__card-bg" />
        <div class="at__content">
          <div class="at__icon" :style="{ background: topic.color }">
            <span>{{ topic.name.charAt(0) }}</span>
          </div>
          <div class="at__info">
            <div class="at__name">{{ topic.name }}</div>
            <div class="at__desc">{{ topic.desc }}</div>
          </div>
          <span class="at__arrow">›</span>
        </div>
        <div class="at__footer">
          <span v-if="topic.hot" class="at__tag at__tag--hot">热门</span>
          <span v-if="topic.isNew" class="at__tag at__tag--new">新增</span>
          <span class="at__count">{{ topic.count }}项服务</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.at {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  font-size: 14px;
}
.at__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  padding: 16px;
  overflow-y: auto;
}
.at__card {
  position: relative;
  background: rgb(var(--container-bg-color, 255 255 255));
  border: 1px solid #eef0f3;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  transition:
    box-shadow 0.2s,
    transform 0.2s;
}
.at__card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.08);
  border-color: var(--topic-color);
}
.at__card-bg {
  position: absolute;
  inset: 0 0 auto;
  height: 64px;
  background: linear-gradient(135deg, var(--topic-color), var(--topic-color));
  opacity: 0.08;
}
.at__content {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 12px 14px;
}
.at__icon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  margin-bottom: 10px;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.15);
}
.at__info {
  text-align: center;
}
.at__name {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
  margin-bottom: 3px;
}
.at__desc {
  font-size: 11px;
  color: #9ca3af;
  line-height: 1.4;
}
.at__arrow {
  position: absolute;
  top: 12px;
  right: 12px;
  color: #d1d5db;
  font-size: 16px;
}
.at__footer {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  border-top: 1px solid #f3f4f6;
  background: var(--fill-2, rgb(247, 248, 250));
}
.at__tag {
  padding: 1px 7px;
  border-radius: 4px;
  font-size: 10px;
  font-weight: 600;
}
.at__tag--hot {
  background: #fff2e6;
  color: #fa8c16;
}
.at__tag--new {
  background: #e6f7ff;
  color: #1890ff;
}
.at__count {
  font-size: 11px;
  color: #9ca3af;
}
</style>
