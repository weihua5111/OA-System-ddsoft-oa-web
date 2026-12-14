<!--
  20261215-chenweihua
  DynamicDataViewer — 「动态数据」素材，渲染成工作台 /wecom/workbench 顶部那一排统计卡
  · 观感：待办事项 / 已办事项 / 抄送消息 / 消息 四张卡的图标、底色、字号、间距与 hover 动效，
    逐条照搬 wecom-workbench.vue 的 .stat-cards-row / .stat-card-*（模板 1203、样式 2615），
    工作台改版时按行号回查同步；
  · 数据：待办 / 已办 / 抄送取 useFlowTaskCounts（GET /workflow/task/counts，store 级 5s TTL + 在途去重，
    画布上并排挂多份也只发一次请求），消息取 fetchUnreadMessageCount（GET /admin/oanotice/findUnReadCount，
    进行中去重）；接口异常时数字停在 0，不弹提示 —— 编排页面上任何取数失败都不该打断拖拽；
  · 交互：只有预览 / 运行态（interactive）才新窗口打开对应列表页，跳转地址与工作台一致；
  · 外观：外层不画卡片外壳 —— 节点的 studio-node__body 已经套用右侧【样式】面板给的背景 / 圆角 /
    描边 / 阴影，这里再画一层会出现「套两层圆角 + 改背景无效」。四张卡自身的白底圆角属于内容，保留。
-->
<script setup lang="ts">
/**
 * 20261215-chenweihua
 * DynamicDataViewer — 动态数据（工作台四张统计卡）
 */
import { computed, onMounted, ref } from 'vue';
import { fetchUnreadMessageCount } from '@/service/api/notification';
import { $t } from '@/locales';
import WecomIcon from '@/views/wecom/components/WecomIcon.vue';
import { useFlowTaskCounts } from '@/views/wecom/composables/use-flow-task-counts';
import type { BusinessComponentConfig } from '../../../types/business';

interface Props {
  // eslint-disable-next-line vue/no-unused-properties -- viewer 统一契约（不声明会作为 attr 落到根元素 DOM）
  config: BusinessComponentConfig;
  /** 仅预览 / 运行态为 true：这时点击卡片才会跳转 */
  interactive?: boolean;
}

const props = withDefaults(defineProps<Props>(), { interactive: false });

/** 一张统计卡：图标盒底色 + 图标色 + 数字 + 点击跳转地址 */
interface StatCard {
  key: string;
  icon: string;
  iconColor: string;
  iconBg: string;
  label: string;
  value: number;
  path: string;
}

const { flowTabCounts, loadFlowTabCounts } = useFlowTaskCounts();

/** 未读消息总数（工作台第 4 张卡当前写死 5，这里取真实未读数，接口失败留 0） */
const messageCount = ref(0);

/**
 * 20261215-chenweihua：四张卡与工作台同序同源。
 * 已办的图标色 / 底色走主色，主题色换了它跟着换，和工作台表现一致；
 * 抄送取 flowTabCounts.notify（后端 ccCount），与工作台 tab 上的角标同一口径。
 */
const cards = computed<StatCard[]>(() => [
  {
    key: 'todo',
    icon: 'list-todo',
    iconColor: '#2196F3',
    iconBg: '#e3f2fd',
    label: $t('wecom.statTodoItem'),
    value: flowTabCounts.value.todo,
    path: '/workflow/workflow/approval?tab=todo'
  },
  {
    key: 'done',
    icon: 'check-double',
    iconColor: 'rgb(var(--primary-color))',
    iconBg: 'color-mix(in srgb, rgb(var(--primary-color)) 10%, var(--mix-base))',
    label: $t('wecom.statDoneItem'),
    value: flowTabCounts.value.read,
    path: '/workflow/workflow/approval?tab=done'
  },
  {
    key: 'cc',
    icon: 'mail',
    iconColor: '#8B5CF6',
    iconBg: '#ede7f6',
    label: $t('wecom.statCcMessage'),
    value: flowTabCounts.value.notify,
    path: '/workflow/workflow/approval?tab=cc'
  },
  {
    key: 'message',
    icon: 'megaphone',
    iconColor: '#E91E63',
    iconBg: '#fce4ec',
    label: $t('wecom.statMessage'),
    value: messageCount.value,
    path: '/notification/notification'
  }
]);

/** 20261215-chenweihua：与工作台 openStatCard 一致，新窗口打开，不带 opener 引用 */
function openStatCard(path: string) {
  if (!props.interactive) return;
  window.open(path, '_blank', 'noopener,noreferrer');
}

onMounted(() => {
  loadFlowTabCounts();
  fetchUnreadMessageCount()
    .then(({ data }) => {
      messageCount.value = Number(data) || 0;
    })
    .catch(() => {
      /* 静默：编排态拿不到未读数就留 0 */
    });
});
</script>

<template>
  <div class="dynamic-data-viewer" :class="{ 'dynamic-data-viewer--interactive': interactive }">
    <div class="stat-cards-row">
      <div
        v-for="card in cards"
        :key="card.key"
        class="stat-card-item"
        role="button"
        :tabindex="interactive ? 0 : -1"
        @click="openStatCard(card.path)"
        @keydown.enter="openStatCard(card.path)"
      >
        <div class="stat-card-icon" :style="{ background: card.iconBg }">
          <WecomIcon :name="card.icon" :size="18" :color="card.iconColor" />
        </div>
        <div class="stat-card-info">
          <span class="stat-card-num">{{ card.value }}</span>
          <span class="stat-card-label">{{ card.label }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dynamic-data-viewer {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 14px 16px;
  /* 编辑态不接指针（节点仍可拖拽 / 选中），预览态由 --interactive 打开 */
  pointer-events: none;
}
.dynamic-data-viewer--interactive {
  pointer-events: auto;
}

/* ===== 以下 .stat-cards-row / .stat-card-* 与工作台 wecom-workbench.vue 同规则 ===== */
.stat-cards-row {
  display: flex;
  flex-wrap: nowrap;
  gap: 12px;
  align-items: center;
  box-sizing: border-box;
  flex-shrink: 0;
  width: 100%;
  padding-top: 3px;
}
.stat-card-item {
  display: flex;
  flex: 1 1 0;
  gap: 10px;
  align-items: center;
  box-sizing: border-box;
  min-width: 0;
  padding: 14px 16px;
  cursor: pointer;
  background: rgb(var(--container-bg-color));
  border: 1px solid var(--line-color);
  border-radius: 12px;
  box-shadow: var(--shadow-1);
  transition:
    transform 0.25s,
    border-color 0.25s,
    box-shadow 0.25s;
}
.stat-card-item:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, rgb(var(--primary-color)) 45%, var(--line-color));
  box-shadow: 0 10px 24px -8px color-mix(in srgb, rgb(var(--primary-color)) 18%, rgba(0, 0, 0, 0.12));
}
.stat-card-icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
}
.stat-card-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.stat-card-num {
  font-size: 18px;
  font-weight: 700;
  line-height: 1.2;
  color: var(--text-1);
}
.stat-card-label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
