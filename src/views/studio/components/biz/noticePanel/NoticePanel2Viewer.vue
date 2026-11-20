<!--
  20261006-chenweihua
  NoticePanel2Viewer — 公告中心
  轮播公告 + 折叠公告列表（重要标记/附件/筛选）
  20261006-chenweihua: 接入统一标题栏契约（showBuiltinTitle/builtinMore）；补 banner 图标、轮播左右箭头、附件下载日志
-->
<script setup lang="ts">
/**
 * 20261006-chenweihua
 * 公告中心：轮播 + 折叠列表
 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import PanelHeader from '../shared/PanelHeader.vue';
import type { MoreAction } from '../shared/PanelHeader.vue';
import { resolveBizList } from '../../../core/data/bizData';

interface TopNotice {
  id: number;
  title: string;
  time: string;
  type: string;
  color1: string;
  color2: string;
}
interface Notice {
  id: number;
  title: string;
  content: string;
  dept: string;
  time: string;
  publishTime: string;
  type: string;
  isImportant: boolean;
  attachments?: string[];
}
interface NoticePanel2Config {
  title?: string;
  showBuiltinTitle?: boolean;
  builtinMore?: MoreAction;
  topNotices?: TopNotice[];
  notices?: Notice[];
  autoPlayMs?: number;
  bgColor?: string;
}

const props = withDefaults(
  defineProps<{
    config: NoticePanel2Config;
    width?: number;
    height?: number;
  }>(),
  { width: 520, height: 440 }
);

const emit = defineEmits<{
  (e: 'more', action: MoreAction): void;
}>();

const defaultBanners: TopNotice[] = [
  {
    id: 1,
    title: '关于2024年度战略目标的通知',
    time: '2024-04-15',
    type: '公司要闻',
    color1: '#667eea',
    color2: '#764ba2'
  },
  { id: 2, title: '系统维护升级公告', time: '2024-04-14', type: '系统通知', color1: '#f093fb', color2: '#f5576c' },
  { id: 3, title: '五一假期安排通知', time: '2024-04-13', type: '行政公告', color1: '#4facfe', color2: '#00f2fe' }
];
const defaultNotices: Notice[] = [
  {
    id: 1,
    title: '关于2024年度战略目标的通知',
    content:
      '根据公司董事会决议，现将2024年度战略目标发布如下：一、营收目标：同比增长30%；二、市场份额：提升5个百分点；三、客户满意度：达到95%以上。',
    dept: '董事会办公室',
    time: '2024-04-15',
    publishTime: '2024-04-15 09:00',
    type: '公司要闻',
    isImportant: true,
    attachments: ['2024年度战略目标.pdf', '战略规划书.docx']
  },
  {
    id: 2,
    title: 'OA系统升级维护通知',
    content:
      '为提升系统性能，我司将于本周日凌晨2:00-6:00进行系统升级维护，届时系统将暂停服务，请各部门提前做好工作安排。',
    dept: 'IT信息部',
    time: '2024-04-14',
    publishTime: '2024-04-14 15:00',
    type: '系统通知',
    isImportant: false
  },
  {
    id: 3,
    title: '五一劳动节放假安排',
    content:
      '根据国家法定节假日规定，2024年五一劳动节放假安排如下：5月1日至5月5日放假调休，共5天。4月28日（星期日）、5月11日（星期六）上班。',
    dept: '行政部',
    time: '2024-04-13',
    publishTime: '2024-04-13 10:00',
    type: '行政公告',
    isImportant: true,
    attachments: ['假期值班表.xlsx']
  },
  {
    id: 4,
    title: '财务报销制度调整通知',
    content:
      '为规范财务报销流程，提高工作效率，现对部分报销制度进行调整，主要涉及差旅费标准、招待费标准等，请各部门知悉。',
    dept: '财务部',
    time: '2024-04-12',
    publishTime: '2024-04-12 14:00',
    type: '制度通知',
    isImportant: false
  }
];

const filters = [
  { label: '全部', value: 'all' },
  { label: '重要', value: 'important' },
  { label: '普通', value: 'normal' }
];

const idx = ref(0);
const openId = ref<number | null>(1);
const activeFilter = ref('all');
const downloadLogs = ref<string[]>([]);

const banners = computed(() => resolveBizList<TopNotice>(props.config, 'topNotices', { mock: defaultBanners }));
const notices = computed(() => resolveBizList<Notice>(props.config, 'notices', { mock: defaultNotices }));
const autoPlayMs = computed(() => props.config?.autoPlayMs ?? 6000);
const title = computed(() => props.config?.title || '公告中心');
const rootStyle = computed(() => ({
  width: `${props.width}px`,
  height: `${props.height}px`,
  background: props.config?.bgColor || '#fff'
}));
const filteredList = computed(() => {
  if (activeFilter.value === 'important') return notices.value.filter(n => n.isImportant);
  if (activeFilter.value === 'normal') return notices.value.filter(n => !n.isImportant);
  return notices.value;
});

function slide(delta: number) {
  const len = banners.value.length;
  if (!len) return;
  idx.value = (idx.value + delta + len) % len;
}

let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    idx.value = (idx.value + 1) % banners.value.length;
  }, autoPlayMs.value);
});
onBeforeUnmount(() => {
  if (timer) clearInterval(timer);
});

function toggle(id: number) {
  openId.value = openId.value === id ? null : id;
}
function handleDownload(file: string) {
  const log = `已下载 ${file}（${new Date().toLocaleTimeString('zh-CN', { hour12: false })}）`;
  downloadLogs.value = [log, ...downloadLogs.value].slice(0, 3);
}
function handleMore(action: MoreAction) {
  emit('more', action);
  if (!action.enabled || !action.url) return;
  if (action.openMode === 'router') window.location.href = action.url;
  else window.open(action.url, '_blank', 'noopener,noreferrer');
}
</script>

<template>
  <div class="nop2" :style="rootStyle">
    <div class="nop2__header">
      <PanelHeader :title="title" :show-title="config.showBuiltinTitle" :more="config.builtinMore" @more="handleMore" />
      <div class="nop2__seg">
        <button
          v-for="f in filters"
          :key="f.value"
          class="nop2__seg-btn"
          :class="{ 'nop2__seg-btn--active': activeFilter === f.value }"
          type="button"
          @click="activeFilter = f.value"
        >
          {{ f.label }}
        </button>
      </div>
    </div>
    <div class="nop2__body">
      <div class="nop2__carousel">
        <button class="nop2__arrow nop2__arrow--prev" type="button" aria-label="上一张" @click="slide(-1)">‹</button>
        <button class="nop2__arrow nop2__arrow--next" type="button" aria-label="下一张" @click="slide(1)">›</button>
        <div
          class="nop2__slide"
          :style="{ background: `linear-gradient(135deg, ${banners[idx].color1} 0%, ${banners[idx].color2} 100%)` }"
        >
          <i class="nop2__banner-icon i-lucide-megaphone" />
          <span class="nop2__badge">{{ banners[idx].type }}</span>
          <div class="nop2__banner-title">{{ banners[idx].title }}</div>
          <div class="nop2__banner-time">{{ banners[idx].time }}</div>
        </div>
        <div class="nop2__dots">
          <button
            v-for="(b, i) in banners"
            :key="`dot-${b.id}`"
            class="nop2__dot"
            :class="{ 'nop2__dot--active': i === idx }"
            type="button"
            @click="idx = i"
          />
        </div>
      </div>
      <div class="nop2__list">
        <div
          v-for="notice in filteredList"
          :key="notice.id"
          class="nop2__item"
          :class="{ 'nop2__item--open': openId === notice.id }"
        >
          <button class="nop2__item-header" type="button" @click="toggle(notice.id)">
            <span v-if="notice.isImportant" class="nop2__important">重要</span>
            <span class="nop2__item-title">{{ notice.title }}</span>
            <span class="nop2__item-time">{{ notice.time }}</span>
            <span class="nop2__fold-arrow">▾</span>
          </button>
          <div v-if="openId === notice.id" class="nop2__detail">
            <div class="nop2__detail-row">
              <span class="nop2__label">发布部门:</span>
              {{ notice.dept }}
            </div>
            <div class="nop2__detail-row">
              <span class="nop2__label">发布时间:</span>
              {{ notice.publishTime }}
            </div>
            <div class="nop2__text">{{ notice.content }}</div>
            <div v-if="notice.attachments && notice.attachments.length > 0" class="nop2__files">
              <span class="nop2__label">附件:</span>
              <button
                v-for="(file, fi) in notice.attachments"
                :key="fi"
                class="nop2__file"
                type="button"
                @click="handleDownload(file)"
              >
                <i class="i-lucide-paperclip" />
                {{ file }}
              </button>
            </div>
          </div>
        </div>
        <div v-if="filteredList.length === 0" class="nop2__empty">暂无公告</div>
      </div>
      <div v-if="downloadLogs.length" class="nop2__logs">
        <div v-for="(log, li) in downloadLogs" :key="li" class="nop2__log">{{ log }}</div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nop2 {
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  overflow: hidden;
  font-size: 14px;
}
.nop2__header {
  display: flex;
  align-items: center;
  background: rgb(var(--container-bg-color, 255 255 255));
  gap: 8px;
}
.nop2__header :deep(.panel-header) {
  flex: 1;
  min-width: 0;
}
.nop2__seg {
  display: flex;
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  overflow: hidden;
  margin-right: 16px;
  flex-shrink: 0;
}
.nop2__seg-btn {
  padding: 4px 10px;
  border: none;
  background: rgb(var(--container-bg-color, 255 255 255));
  font-size: 12px;
  color: var(--text-2, rgb(102, 102, 102));
  cursor: pointer;
}
.nop2__seg-btn + .nop2__seg-btn {
  border-left: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
}
.nop2__seg-btn--active {
  background: #409eff;
  color: #fff;
}
.nop2__body {
  flex: 1;
  padding: 12px 16px;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.nop2__carousel {
  position: relative;
  margin-bottom: 16px;
}
.nop2__slide {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  height: 140px;
  padding: 20px;
  border-radius: 8px;
  color: #fff;
  overflow: hidden;
}
.nop2__banner-icon {
  position: absolute;
  top: 12px;
  right: 16px;
  width: 36px;
  height: 36px;
  opacity: 0.35;
}
.nop2__badge {
  display: inline-flex;
  padding: 4px 12px;
  background: rgba(255, 255, 255, 0.2);
  font-size: 12px;
  border-radius: 4px;
  margin-bottom: 12px;
}
.nop2__banner-title {
  font-size: 18px;
  font-weight: 600;
  margin-bottom: 8px;
}
.nop2__banner-time {
  font-size: 12px;
  opacity: 0.8;
}
.nop2__arrow {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  z-index: 2;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.25);
  color: #fff;
  font-size: 16px;
  cursor: pointer;
  transition: background 0.15s;
}
.nop2__arrow:hover {
  background: rgba(0, 0, 0, 0.45);
}
.nop2__arrow--prev {
  left: 8px;
}
.nop2__arrow--next {
  right: 8px;
}
.nop2__dots {
  position: absolute;
  bottom: 8px;
  right: 12px;
  display: flex;
  gap: 6px;
}
.nop2__dot {
  width: 6px;
  height: 6px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.5);
  cursor: pointer;
}
.nop2__dot--active {
  width: 14px;
  border-radius: 3px;
  background: rgb(var(--container-bg-color, 255 255 255));
}
.nop2__list {
  flex: 1;
  overflow-y: auto;
}
.nop2__item {
  border: 1px solid var(--line-color, rgba(0, 0, 0, 0.08));
  border-radius: 4px;
  margin-bottom: 8px;
  overflow: hidden;
}
.nop2__item--open {
  border-color: #409eff;
}
.nop2__item-header {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 10px 12px;
  border: none;
  background: rgb(var(--container-bg-color, 255 255 255));
  cursor: pointer;
  text-align: left;
}
.nop2__item-header:hover {
  background: var(--fill-2, rgb(247, 248, 250));
}
.nop2__important {
  padding: 1px 6px;
  border-radius: 3px;
  background: #f5222d;
  color: #fff;
  font-size: 11px;
  flex-shrink: 0;
}
.nop2__item-title {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1, rgb(26, 26, 26));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nop2__item-time {
  font-size: 12px;
  color: #999;
  flex-shrink: 0;
}
.nop2__fold-arrow {
  color: var(--text-4, rgb(187, 187, 187));
  font-size: 12px;
  transition: transform 0.2s;
}
.nop2__detail {
  padding: 12px;
  background: #f9fafb;
  border-top: 1px solid #eef0f3;
}
.nop2__detail-row {
  font-size: 13px;
  color: var(--text-1, rgb(26, 26, 26));
  margin-bottom: 8px;
}
.nop2__label {
  color: #666;
  margin-right: 8px;
}
.nop2__text {
  font-size: 13px;
  color: #666;
  line-height: 1.6;
  margin-bottom: 12px;
}
.nop2__files {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 13px;
  align-items: center;
}
.nop2__file {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: none;
  color: #1890ff;
  cursor: pointer;
  font-size: 13px;
}
.nop2__file i {
  width: 13px;
  height: 13px;
}
.nop2__file:hover {
  text-decoration: underline;
}
.nop2__empty {
  padding: 32px;
  text-align: center;
  color: var(--text-4, rgb(187, 187, 187));
}
.nop2__logs {
  padding-top: 8px;
  border-top: 1px dashed var(--line-color, rgba(0, 0, 0, 0.08));
  font-size: 12px;
  color: var(--text-3, rgb(136, 136, 136));
  line-height: 1.8;
  flex-shrink: 0;
}
.nop2__log::before {
  content: '· ';
}
</style>
