<script setup lang="ts">
/**
 * 顶部导航组件 - TopHeader.vue
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import { NAvatar, NBadge, NButton, NCol, NDropdown, NGi, NGrid, NIcon, NInput, NRow, NSpace, NText } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import type { HeadSettingItem } from '../types';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = withDefaults(defineProps<Props>(), {
  headSetting: () => [],
  headTitle: '',
  headColor: '#fff',
  headContent: '',
  headBackgroundStyle: '',
  showMessage: true,
  showTodo: true,
  showMine: true,
  messageCount: 0,
  todoCount: 0
});

const emit = defineEmits<{
  appClick: [appId: string];
  search: [keyword: string];
  messageClick: [];
  todoClick: [];
  mineClick: [];
}>();

defineOptions({
  name: 'TopHeader'
});

interface Props {
  headSetting?: HeadSettingItem[];
  headTitle?: string;
  headColor?: string;
  headContent?: string;
  headBackgroundStyle?: string;
  showMessage?: boolean;
  showTodo?: boolean;
  showMine?: boolean;
  messageCount?: number;
  todoCount?: number;
}

const searchKeyword = ref('');

const monthList = Array.from({ length: 12 }, (_, i) => `${i + 1}月`);
const currentMonth = ref(`${new Date().getMonth() + 1}月`);

const positionGroups = computed(() => {
  const groups: Record<string, HeadSettingItem[]> = {
    leftTop: [],
    topCenter: [],
    rightTop: [],
    leftBottom: [],
    bottomCenter: [],
    rightBottom: [],
    default: []
  };

  props.headSetting.forEach(item => {
    if (item.position && groups[item.position]) {
      groups[item.position].push(item);
    } else {
      groups.default.push(item);
    }
  });

  return groups;
});

function handleAppClick(app: HeadSettingItem) {
  if (app.type === '2' && app.appId) {
    emit('appClick', app.appId);
  }
}

function handleSearch() {
  emit('search', searchKeyword.value);
}

function handleMonthSelect(option: DropdownOption) {
  currentMonth.value = option.key as string;
}

function handleMessageClick() {
  emit('messageClick');
}

function handleTodoClick() {
  emit('todoClick');
}

function handleMineClick() {
  emit('mineClick');
}
</script>

<template>
  <div
    class="top-header"
    :style="{
      background: headBackgroundStyle || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      backgroundSize: 'cover'
    }"
  >
    <!-- 顶部导航区域 -->
    <div class="header-nav">
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <div class="nav-corner">
            <div
              v-for="(item, index) in positionGroups.leftTop"
              :key="index"
              class="nav-item"
              role="button"
              tabindex="0"
              @click="handleAppClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.icon" :size="16" :src="item.icon" />
              <NBadge v-if="item.num" :value="item.num" :max="99" />
              <span :style="{ color: item.color }">{{ item.title || item.appName }}</span>
            </div>
          </div>
        </NGi>

        <NGi>
          <div class="nav-center">
            <div
              v-for="(item, index) in positionGroups.topCenter"
              :key="index"
              class="nav-item"
              role="button"
              tabindex="0"
              @click="handleAppClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.icon" :size="16" :src="item.icon" />
              <NBadge v-if="item.num" :value="item.num" :max="99" />
              <span :style="{ color: item.color }">{{ item.title || item.appName }}</span>
            </div>
          </div>
        </NGi>

        <NGi>
          <div class="nav-corner nav-corner-right">
            <div
              v-for="(item, index) in positionGroups.rightTop"
              :key="index"
              class="nav-item"
              role="button"
              tabindex="0"
              @click="handleAppClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.icon" :size="16" :src="item.icon" />
              <NBadge v-if="item.num" :value="item.num" :max="99" />
              <span :style="{ color: item.color }">{{ item.title || item.appName }}</span>
            </div>
          </div>
        </NGi>
      </NGrid>
    </div>

    <!-- 主内容区域 -->
    <div class="header-content">
      <NRow :gutter="24">
        <NCol :span="16">
          <div class="title-section">
            <h1 class="header-title" :style="{ color: headColor }">{{ headTitle }}</h1>
            <div class="header-subtitle" v-html="sanitizeRichTextHtml(headContent)"></div>
          </div>

          <!-- 快捷按钮区域 -->
          <div class="quick-buttons">
            <div
              v-for="(item, index) in positionGroups.default"
              :key="index"
              class="quick-button"
              :style="{
                background: item.btnColor || 'rgba(255,255,255,0.2)',
                color: item.color || '#fff'
              }"
              role="button"
              tabindex="0"
              @click="handleAppClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.icon" :size="42" :src="item.icon" :style="{ borderRadius: '8px' }" />
              <NBadge v-if="item.num" :value="item.num" :max="99">
                <NAvatar v-if="item.webIcon" :size="42" :src="`/api${item.webIcon}`" :style="{ borderRadius: '8px' }" />
              </NBadge>
              <div class="button-label">{{ item.title || item.appName }}</div>
            </div>
          </div>
        </NCol>

        <NCol :span="8">
          <div class="right-section">
            <!-- 搜索框 -->
            <div class="search-box">
              <NInput v-model:value="searchKeyword" placeholder="" class="search-input" @keyup.enter="handleSearch">
                <template #suffix>
                  <NIcon class="search-icon" aria-hidden="true">
                    <icon-material-symbols-search />
                  </NIcon>
                </template>
              </NInput>
            </div>

            <!-- 月份选择 -->
            <div class="month-selector">
              <NDropdown
                :options="monthList.map(m => ({ label: m, key: m }))"
                trigger="click"
                @select="handleMonthSelect"
              >
                <NText class="month-text">
                  {{ currentMonth }}
                  <NIcon aria-hidden="true">
                    <icon-material-symbols-expand-more />
                  </NIcon>
                </NText>
              </NDropdown>
            </div>

            <!-- 统计区域 -->
            <div class="stats-section">
              <div
                v-if="showTodo"
                class="stat-item"
                role="button"
                tabindex="0"
                @click="handleTodoClick"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="stat-icon">
                  <NAvatar :size="32">
                    <template #icon>
                      <icon-material-symbols-task-alt />
                    </template>
                  </NAvatar>
                </div>
                <div class="stat-info">
                  <div class="stat-number">{{ todoCount }}</div>
                  <div class="stat-label">待办</div>
                </div>
              </div>

              <div
                v-if="showMessage"
                class="stat-item"
                role="button"
                tabindex="0"
                @click="handleMessageClick"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="stat-icon">
                  <NBadge :value="messageCount" :max="99">
                    <NAvatar :size="32">
                      <template #icon>
                        <icon-material-symbols-mark-email-unread />
                      </template>
                    </NAvatar>
                  </NBadge>
                </div>
                <div class="stat-info">
                  <div class="stat-number">{{ messageCount }}</div>
                  <div class="stat-label">消息</div>
                </div>
              </div>

              <div
                v-if="showMine"
                class="stat-item"
                role="button"
                tabindex="0"
                @click="handleMineClick"
                @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
              >
                <div class="stat-icon">
                  <NAvatar :size="32">
                    <template #icon>
                      <icon-material-symbols-account-circle />
                    </template>
                  </NAvatar>
                </div>
                <div class="stat-info">
                  <div class="stat-label">我的</div>
                </div>
              </div>
            </div>
          </div>
        </NCol>
      </NRow>
    </div>

    <!-- 底部导航区域 -->
    <div class="header-footer">
      <NGrid :cols="3" :x-gap="24">
        <NGi>
          <div class="nav-corner">
            <div
              v-for="(item, index) in positionGroups.leftBottom"
              :key="index"
              class="nav-item"
              role="button"
              tabindex="0"
              @click="handleAppClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.icon" :size="16" :src="item.icon" />
              <span :style="{ color: item.color }">{{ item.title || item.appName }}</span>
            </div>
          </div>
        </NGi>

        <NGi>
          <div class="nav-center">
            <div
              v-for="(item, index) in positionGroups.bottomCenter"
              :key="index"
              class="nav-item"
              role="button"
              tabindex="0"
              @click="handleAppClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.icon" :size="16" :src="item.icon" />
              <span :style="{ color: item.color }">{{ item.title || item.appName }}</span>
            </div>
          </div>
        </NGi>

        <NGi>
          <div class="nav-corner nav-corner-right">
            <div
              v-for="(item, index) in positionGroups.rightBottom"
              :key="index"
              class="nav-item"
              role="button"
              tabindex="0"
              @click="handleAppClick(item)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <NAvatar v-if="item.icon" :size="16" :src="item.icon" />
              <span :style="{ color: item.color }">{{ item.title || item.appName }}</span>
            </div>
          </div>
        </NGi>
      </NGrid>
    </div>
  </div>
</template>

<style scoped lang="scss">
.top-header {
  height: 400px;
  border-radius: 12px;
  position: relative;
  overflow: hidden;
}

.header-nav {
  z-index: 10;
  padding: 14px 30px;
  background: rgba(49, 49, 49, 0.13);
  background-size: 100% 100%;
  background-repeat: no-repeat;
  position: absolute;
  left: 0;
  right: 0;
}

.nav-corner {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.nav-corner-right {
  align-items: flex-end;
}

.nav-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.nav-item {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 4px;
  transition: background-color 0.3s;

  &:hover {
    background-color: rgba(255, 255, 255, 0.2);
  }
}

.header-content {
  width: 100%;
  margin: 0 auto;
  display: flex;
  padding-top: 80px;
  position: relative;
}

.title-section {
  margin-bottom: 24px;
}

.header-title {
  font-size: 38px;
  font-weight: 700;
  margin: 0 0 16px 0;
  letter-spacing: 0.95px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-subtitle {
  font-size: 18px;
  color: #fff;
  opacity: 0.9;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.quick-buttons {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
}

.quick-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 20px;
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
  min-width: 100px;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  }
}

.button-label {
  margin-top: 8px;
  font-size: 14px;
  text-align: center;
  max-width: 100px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.right-section {
  position: absolute;
  right: 0;
  top: 80px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 16px;
}

.search-box {
  width: 320px;
}

.search-input {
  border-radius: 27px;

  :deep(.n-input) {
    border-radius: 27px;
    background: rgba(255, 255, 255, 0.5);
  }
}

.search-icon {
  font-size: 21px;
  color: #fff;
}

.month-selector {
  cursor: pointer;
}

.month-text {
  color: #fff;
  font-size: 14px;
}

.stats-section {
  display: flex;
  gap: 24px;
}

.stat-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transition: transform 0.2s;

  &:hover {
    transform: scale(1.05);
  }
}

.stat-info {
  margin-top: 8px;
  text-align: center;
}

.stat-number {
  font-size: 22px;
  font-weight: 700;
  color: #fff;
}

.stat-label {
  font-size: 12px;
  color: #fff;
}

.header-footer {
  position: absolute;
  bottom: 16px;
  left: 30px;
  right: 30px;
}
</style>
