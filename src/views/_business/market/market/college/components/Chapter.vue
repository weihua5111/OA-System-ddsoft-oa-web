<script setup lang="ts">
import { ref, watch } from 'vue';
import { NButton, NIcon, NTag, NTooltip } from 'naive-ui';
import { ArrowBackOutline, PlayCircleOutline } from '@vicons/ionicons5';

const props = defineProps<{ screenHeight?: string }>();
const emit = defineEmits<{ (e: 'update:visible', v: boolean): void }>();

const visible = defineModel<boolean>('visible', { default: true });
const currentId = ref<string>('');

const chapterList = ref([
  {
    title: '第1章 Docker 企业运维实战（2）',
    id: 1,
    expanded: true,
    chapterChildList: [
      { title: '1-1 课程简介 && 自我介绍', infoId: '1-1', watched: true },
      { title: '1-2 环境搭建', infoId: '1-2', watched: true },
      { title: '1-3 容器基础操作', infoId: '1-3', watched: false }
    ]
  },
  {
    title: '第2章 Docker 企业运维实战（2）',
    id: 2,
    expanded: false,
    chapterChildList: [
      { title: '2-1 网络配置', infoId: '2-1', watched: false },
      { title: '2-2 存储管理', infoId: '2-2', watched: false }
    ]
  }
]);

const currentArticle = ref<any>(null);

function toggleSidebar() {
  visible.value = !visible.value;
  emit('update:visible', visible.value);
}
function handleReturn() {
  window.history.back();
}
function toggleChapter(chapter: any) {
  chapter.expanded = !chapter.expanded;
}
function selectChild(child: any) {
  currentId.value = child.infoId;
}

watch(visible, v => emit('update:visible', v));
</script>

<template>
  <div class="chapter-panel" :style="{ height: screenHeight }">
    <Transition name="slide">
      <div v-if="visible" class="chapter-sidebar" :style="{ height: screenHeight }">
        <div class="chapter-header">
          <NTooltip placement="left">
            <template #trigger>
              <NButton quaternary circle @click="handleReturn">
                <template #icon>
                  <NIcon aria-hidden="true"><ArrowBackOutline /></NIcon>
                </template>
              </NButton>
            </template>
            返回
          </NTooltip>
          <span class="current-title">当前播放：{{ currentArticle?.articleTitle || '课程视频' }}</span>
        </div>
        <div class="chapter-list">
          <div v-for="(chapter, ci) in chapterList" :key="ci" class="chapter-item">
            <div
              class="chapter-title"
              role="button"
              tabindex="0"
              @click="toggleChapter(chapter)"
              @keydown.enter.prevent="$event.currentTarget?.click()"
              @keydown.space.prevent="$event.currentTarget?.click()"
            >
              <span>{{ chapter.title }}</span>
              <NIcon aria-hidden="true">
                <ChevronDownOutline v-if="chapter.expanded" />
                <ChevronForwardOutline v-else />
              </NIcon>
            </div>
            <Transition name="expand">
              <div v-if="chapter.expanded !== false" class="chapter-children">
                <div
                  v-for="(child, ki) in chapter.chapterChildList"
                  :key="ki"
                  class="chapter-child"
                  :class="{ active: child.infoId === currentId, watched: child.watched }"
                  role="button"
                  tabindex="0"
                  @click="selectChild(child)"
                  @keydown.enter.prevent="$event.currentTarget?.click()"
                  @keydown.space.prevent="$event.currentTarget?.click()"
                >
                  <NIcon aria-hidden="true"><PlayCircleOutline /></NIcon>
                  <span class="child-title">{{ child.title }}</span>
                  <NTag v-if="child.watched" size="tiny" :bordered="false" class="watched-tag">已看</NTag>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </div>
    </Transition>
    <div
      class="toggle-btn"
      :style="{ left: visible ? '434px' : '0' }"
      role="button"
      tabindex="0"
      @click="toggleSidebar"
      @keydown.enter.prevent="$event.currentTarget?.click()"
      @keydown.space.prevent="$event.currentTarget?.click()"
    >
      <NIcon :size="16" aria-hidden="true">
        <ChevronForwardOutline v-if="visible" />
        <ChevronBackOutline v-else />
      </NIcon>
    </div>
  </div>
</template>

<style scoped>
.chapter-panel {
  position: relative;
  display: flex;
}
.chapter-sidebar {
  width: 435px;
  background: #0f0f0f;
  color: #fff;
  overflow-y: auto;
  flex-shrink: 0;
}
.chapter-header {
  display: flex;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #1b1b1b;
}
.current-title {
  font-size: 14px;
  margin-left: 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.chapter-list {
  padding: 0 20px;
}
.chapter-item {
  margin-top: 20px;
}
.chapter-title {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 16px;
  cursor: pointer;
  padding: 8px 0;
}
.chapter-child {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 0 12px 24px;
  cursor: pointer;
  color: #9298a4;
  font-size: 14px;
  transition: color 0.2s;
}
.chapter-child:hover {
  color: #fff;
}
.chapter-child.active {
  color: #1684fc;
  font-weight: 600;
}
.play-icon {
  font-size: 16px;
  flex-shrink: 0;
}
.child-title {
  flex: 1;
}
.watched-tag {
  background: #3f3818;
  color: #f1ce72;
  border-radius: 4px;
}
.toggle-btn {
  position: absolute;
  top: 40%;
  width: 20px;
  height: 60px;
  background: #0f0f0f;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 10;
  color: #5c6066;
  border-radius: 0 2px 2px 0;
  transition: left 0.3s;
}
.toggle-btn:hover {
  color: #fff;
}
.slide-enter-active,
.slide-leave-active {
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
}
.slide-enter-from,
.slide-leave-to {
  width: 0;
  opacity: 0;
}
.expand-enter-active,
.expand-leave-active {
  transition:
    transform 0.2s ease,
    opacity 0.2s ease,
    background-color 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease,
    box-shadow 0.2s ease;
  overflow: hidden;
}
.expand-enter-from,
.expand-leave-to {
  max-height: 0;
  opacity: 0;
}
.expand-enter-to,
.expand-leave-from {
  max-height: 500px;
  opacity: 1;
}
</style>
