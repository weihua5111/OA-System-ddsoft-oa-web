<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { ElSegmented } from 'element-plus';
import type { WorkbenchComponentConfig } from '@/views/design/types/businessContainer';

// 纯展示组件：轮播自动切换 + tabs 切换仅演示外观，不触发业务跳转
const props = defineProps<{ config?: WorkbenchComponentConfig }>();

// 配置启用的栏目决定 tabs；默认通知公告+重要信息
const inactive = (props.config?.noticeColumns || []).filter(Boolean);
const showNotice = inactive.length === 0 || inactive.includes('notice');
const showImportant = inactive.length === 0 || inactive.includes('important');

// 静态轮播数据（与工作台默认渐变一致）
const slides = [
  {
    tag: '办事',
    title: '网上办事大厅全新升级',
    sub: '合同、对账、订单、售后等事项一站式在线办理',
    bg: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 70%, #1e40af 100%)'
  },
  {
    tag: '服务',
    title: '供应商对账周期调整',
    sub: '2026 年 9 月起对账周期由月改半月，请提前关注',
    bg: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 70%, #0369a1 100%)'
  }
];

// 2026-09-14 chenweihua：noticeList/importantList 必须在 tabs computed 之前声明，否则 TDZ 报 Cannot access before initialization
const noticeList = [
  { type: '通知', text: '关于 2026 年 9 月起供应商对账周期调整的通知', date: '2026-08-14' },
  { type: '更新', text: '「合同签订申请」事项材料清单优化升级', date: '2026-08-12' },
  { type: '通知', text: '平台将于 2026-08-20 23:00-24:00 进行系统升级维护', date: '2026-08-11' },
  { type: '公告', text: '关于规范合作方数据查询权限使用的公告', date: '2026-08-08' },
  { type: '更新', text: '新增「往来数据报表」自助下载服务', date: '2026-08-05' }
];
const importantList = [
  { type: '重要', text: '对账周期调整：9 月起改半月对账', date: '2026-08-14' },
  { type: '重要', text: '平台 08-20 23:00-24:00 维护升级', date: '2026-08-11' },
  { type: '重要', text: '服务热线更新为 400-800-1234', date: '2026-08-09' }
];

const tabs = computed(() => {
  const list: { key: string; label: string; count: number }[] = [];
  if (showNotice) list.push({ key: 'notice', label: '通知公告', count: noticeList.length });
  if (showImportant) list.push({ key: 'important', label: '重要信息', count: importantList.length });
  return list;
});

const activeTabKey = ref(tabs.value[0]?.key || 'notice');

// el-segmented 选项：label 内嵌数量
const heroSegOptions = computed(() => tabs.value.map(t => ({ value: t.key, label: `${t.label}(${t.count})` })));

const activeList = computed(() => (activeTabKey.value === 'important' ? importantList : noticeList));

// 轮播自动切换（纯展示）
const slideIndex = ref(0);
let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  timer = setInterval(() => {
    slideIndex.value = (slideIndex.value + 1) % slides.length;
  }, 4000);
});
onUnmounted(() => {
  if (timer) clearInterval(timer);
});
</script>

<template>
  <!-- 信息栏目：复现 /wecom/workbench 通知公告卡片外观（纯展示） -->
  <div class="notice-column-viewer">
    <div class="right-card notice-card">
      <!-- 轮播图（固定静态渐变 slide，纯展示） -->
      <div class="sh-carousel">
        <div class="sh-carousel-viewport">
          <div class="sh-carousel-track" :style="{ transform: `translateX(-${slideIndex * 100}%)` }">
            <div v-for="(slide, i) in slides" :key="i" class="sh-carousel-slide" :style="{ background: slide.bg }">
              <div class="sh-carousel-slide-text">
                <span class="sh-carousel-slide-tag">{{ slide.tag }}</span>
                <h4 class="sh-carousel-slide-title">{{ slide.title }}</h4>
                <p class="sh-carousel-slide-sub">{{ slide.sub }}</p>
              </div>
            </div>
          </div>
          <div class="sh-carousel-dots">
            <span
              v-for="(s, i) in slides"
              :key="i"
              class="sh-carousel-dot"
              :class="{ active: i === slideIndex }"
            ></span>
          </div>
        </div>
      </div>

      <!-- 通知公告 tab：按配置的栏目渲染（Element Plus el-segmented） -->
      <ElSegmented v-if="tabs.length" v-model="activeTabKey" :options="heroSegOptions" size="small" />

      <!-- 消息列表 -->
      <div class="sh-hero-notice-list">
        <div v-for="(n, i) in activeList" :key="i" class="sh-notice-item">
          <span class="sh-notice-type">{{ n.type }}</span>
          <span class="sh-notice-title">{{ n.text }}</span>
          <span class="sh-notice-date">{{ n.date }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.notice-column-viewer {
  width: 100%;
  height: 100%;
  box-sizing: border-box;
}
.right-card {
  background: #fff;
  /* 不设自带圆角：外轮廓由设计编辑器「样式-圆角」设置控制 */
  padding: 16px 18px;
  border: 1px solid #eef0f5;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%; /* 高度随容器自适应，不写死 */
  box-sizing: border-box;
}
.sh-carousel {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sh-carousel-viewport {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
  height: 150px;
  flex-shrink: 0;
}
.sh-carousel-track {
  display: flex;
  height: 100%;
  transition: transform 0.5s cubic-bezier(0.4, 0, 0.2, 1);
}
.sh-carousel-slide {
  position: relative;
  flex: 0 0 100%;
  height: 100%;
  display: flex;
  align-items: flex-end;
  overflow: hidden;
}
.sh-carousel-slide-text {
  position: relative;
  z-index: 2;
  padding: 16px 18px;
  color: #fff;
}
.sh-carousel-slide-tag {
  display: inline-block;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  border: 1px solid rgba(255, 255, 255, 0.35);
  margin-bottom: 8px;
}
.sh-carousel-slide-title {
  font-size: 17px;
  font-weight: 800;
  margin: 0 0 4px;
  line-height: 1.3;
}
.sh-carousel-slide-sub {
  font-size: 12px;
  line-height: 1.6;
  margin: 0;
  opacity: 0.92;
}
.sh-carousel-dots {
  position: absolute;
  bottom: 10px;
  left: 0;
  right: 0;
  display: flex;
  justify-content: center;
  gap: 6px;
  z-index: 3;
}
.sh-carousel-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #d7dbe4;
  transition: all 0.2s;
}
.sh-carousel-dot.active {
  width: 18px;
  background: #2563eb;
}
.sh-hero-notice-list {
  display: flex;
  flex-direction: column;
  flex: 1; /* 占据卡片剩余高度，适应容器高度 */
  min-height: 0;
  overflow: auto;
}
.sh-notice-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 6px;
  border-bottom: 1px solid #f2f4f8;
}
.sh-notice-item:last-child {
  border-bottom: none;
}
.sh-notice-type {
  font-size: 11px;
  font-weight: 600;
  color: #2563eb;
  background: #eff6ff;
  border-radius: 6px;
  padding: 2px 9px;
  flex-shrink: 0;
}
.sh-notice-title {
  flex: 1;
  font-size: 14px;
  color: #1f2937;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sh-notice-date {
  font-size: 12px;
  color: #9ca3af;
  flex-shrink: 0;
}
</style>
