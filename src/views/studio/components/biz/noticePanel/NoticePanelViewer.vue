<!--
  20261006-chenweihua
  NoticePanelViewer — 公司公告列表
  图标 + 标题 + 摘要 + 部门/时间 + NEW 标记
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore + more 跳转）
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 公司公告列表：图标 + 标题 + 摘要 + NEW 标记
 */
import { computed } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface Notice {
  id: number;
  title: string;
  content: string;
  dept: string;
  time: string;
  icon: string;
  bgColor: string;
  isNew: boolean;
}
interface NoticePanelConfig {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  notices?: Notice[];
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: NoticePanelConfig;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 400 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultNotices: Notice[] = [
  {
    id: 1,
    title: '关于2024年五一劳动节放假安排的通知',
    content: '根据国家法定节假日规定，现将2024年五一劳动节放假安排通知如下…',
    dept: '行政部',
    time: '2024-04-15',
    icon: '假',
    bgColor: '#1890ff',
    isNew: true
  },
  {
    id: 2,
    title: '公司办公系统升级维护公告',
    content: '为提升系统性能，我司将于本周日凌晨进行系统升级维护…',
    dept: 'IT部',
    time: '2024-04-14',
    icon: '升',
    bgColor: '#52c41a',
    isNew: true
  },
  {
    id: 3,
    title: '关于开展2024年度员工体检的通知',
    content: '为保障员工身体健康，公司将于5月份组织全体员工进行年度体检…',
    dept: '人力资源部',
    time: '2024-04-13',
    icon: '体',
    bgColor: '#fa8c16',
    isNew: false
  },
  {
    id: 4,
    title: '财务报销制度调整通知',
    content: '为规范财务报销流程，现对部分报销制度进行调整，请各部门知悉…',
    dept: '财务部',
    time: '2024-04-12',
    icon: '财',
    bgColor: '#f5222d',
    isNew: false
  },
  {
    id: 5,
    title: '2024年度优秀员工评选结果公示',
    content: '经各部门推荐及评审委员会审议，现公布2024年度优秀员工评选结果…',
    dept: '人力资源部',
    time: '2024-04-10',
    icon: '优',
    bgColor: '#faad14',
    isNew: false
  }
];

function handleClick(_notice: Notice) {
  /* 预留：点击查看公告详情 */
}

const notices = computed(() => resolveBizList<Notice>(props.config, 'notices', { mock: defaultNotices }));
const title = computed(() => props.config?.title || '公司公告');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="nop" :style="rootStyle">
    <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
    <div class="nop__body">
      <div class="nop__list">
        <div v-for="notice in notices" :key="notice.id" class="nop__item" @click="handleClick(notice)">
          <div class="nop__icon" :style="{ background: notice.bgColor }">{{ notice.icon }}</div>
          <div class="nop__info">
            <div class="nop__item-title">{{ notice.title }}</div>
            <div class="nop__item-content">{{ notice.content }}</div>
            <div class="nop__item-footer">
              <span class="nop__dept">{{ notice.dept }}</span>
              <span class="nop__time">{{ notice.time }}</span>
            </div>
          </div>
          <span v-if="notice.isNew" class="nop__new">NEW</span>
        </div>
        <div v-if="notices.length === 0" class="nop__empty">暂无公告</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nop {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.nop__body {
  flex: 1;
  padding: 8px 16px;
  min-height: 0;
}
.nop__list {
  max-height: 100%;
  overflow-y: auto;
}
.nop__item {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background 0.2s;
}
.nop__item:hover {
  background: #f9fafb;
}
.nop__item:last-child {
  border-bottom: none;
}
.nop__icon {
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  flex-shrink: 0;
}
.nop__info {
  flex: 1;
  min-width: 0;
}
.nop__item-title {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nop__item-content {
  font-size: 13px;
  color: #666;
  margin-bottom: 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nop__item-footer {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: #999;
}
.nop__dept {
  color: #1890ff;
}
.nop__new {
  padding: 2px 6px;
  border-radius: 4px;
  background: #f5222d;
  color: #fff;
  font-size: 11px;
  font-weight: 600;
  flex-shrink: 0;
  align-self: flex-start;
}
.nop__empty {
  padding: 32px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
</style>
