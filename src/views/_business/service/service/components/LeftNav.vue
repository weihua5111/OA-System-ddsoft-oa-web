<script setup lang="ts">
/**
 * 左侧导航组件 - LeftNav.vue
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import { NAvatar, NBadge, NCard, NScrollbar, NTabPane, NTabs, useMessage } from 'naive-ui';
import type { AppListItem, TabContentItem, TabSettingItem } from '../types';

import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
const props = withDefaults(defineProps<Props>(), {
  tabSetting: () => []
});

const emit = defineEmits<{
  appClick: [appId: string];
}>();

defineOptions({
  name: 'LeftNav'
});

interface Props {
  tabSetting?: TabSettingItem[];
}

const message = useMessage();
const activeTab = ref(0);

const hasContent = computed(() => {
  return props.tabSetting.length > 0 && props.tabSetting[0].tabName;
});

function handleAppClick(item: AppListItem) {
  if (item.appId || item.id) {
    emit('appClick', item.appId || item.id || '');
  }
}
</script>

<template>
  <div v-if="hasContent" class="left-nav">
    <NCard :bordered="false" class="nav-card">
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane v-for="(tab, tabIndex) in tabSetting" :key="tabIndex" :tab="tab.tabName" :name="tabIndex">
          <NScrollbar style="max-height: 600px">
            <div class="tab-content">
              <div v-for="(content, contentIndex) in tab.tabList" :key="contentIndex" class="content-block">
                <!-- 标题 -->
                <div
                  v-if="content.title"
                  class="content-title"
                  :style="{
                    fontSize: `${content.fontSize || 16}px`,
                    backgroundColor: content.backgroundColor || 'transparent',
                    color: content.titleColor || '#333'
                  }"
                >
                  {{ content.title }}
                </div>

                <!-- 富文本内容 -->
                <div v-if="content.content" class="content-body" v-html="sanitizeRichTextHtml(content.content)"></div>

                <!-- 应用列表 -->
                <div class="content-apps">
                  <div
                    v-for="(app, appIndex) in content.appList"
                    :key="appIndex"
                    class="app-item"
                    :class="{ disabled: !app.appId && !app.id }"
                    role="button"
                    tabindex="0"
                    @click="handleAppClick(app)"
                    @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                    @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                  >
                    <template v-if="app.type === '1'">
                      <NAvatar v-if="app.icon" :size="42" :src="app.icon" :style="{ borderRadius: '8px' }" />
                      <div
                        class="app-label"
                        :style="{
                          background: app.btnColor || 'transparent',
                          color: app.color || '#333'
                        }"
                      >
                        {{ app.name }}
                      </div>
                    </template>

                    <template v-else-if="app.type === '2'">
                      <NBadge v-if="app.num" :value="app.num" :max="99">
                        <NAvatar
                          v-if="app.webIcon"
                          :size="42"
                          :src="`/api${app.webIcon}`"
                          :style="{ borderRadius: '8px' }"
                        />
                      </NBadge>
                      <NAvatar
                        v-else-if="app.webIcon"
                        :size="42"
                        :src="`/api${app.webIcon}`"
                        :style="{ borderRadius: '8px' }"
                      />
                      <div class="app-label" :style="{ color: app.color || '#333' }">
                        {{ app.appName }}
                      </div>
                    </template>

                    <template v-else-if="app.type === '3'">
                      <!-- 信息类型 - 可扩展 -->
                      <NAvatar :size="42" :style="{ borderRadius: '8px' }">
                        <template #icon>
                          <icon-material-symbols-info-outline />
                        </template>
                      </NAvatar>
                      <div class="app-label">信息</div>
                    </template>
                  </div>
                </div>

                <!-- 附件列表 -->
                <div v-if="content.fileList && content.fileList.length > 0" class="content-attachments">
                  <div class="attachment-title">附件：</div>
                  <div class="attachment-list">
                    <a
                      v-for="(file, fileIndex) in content.fileList"
                      :key="fileIndex"
                      :href="file.url"
                      target="_blank"
                      class="attachment-item"
                    >
                      <icon-material-symbols-attach-file />
                      <span>{{ file.name || '附件' }}</span>
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </NScrollbar>
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.left-nav {
  width: 100%;
}

.nav-card {
  border-radius: 12px;
  overflow: hidden;

  :deep(.n-card__content) {
    padding: 0;
  }

  :deep(.n-tabs-nav) {
    padding: 0 16px;
  }

  :deep(.n-tab-pane) {
    padding: 16px;
  }
}

.tab-content {
  padding: 0;
}

.content-block {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 20px;
  margin-bottom: 16px;

  &:last-child {
    margin-bottom: 0;
  }
}

.content-title {
  display: inline-block;
  padding: 8px 12px;
  border-radius: 8px;
  margin-bottom: 16px;
  font-weight: 500;
  word-break: break-all;
}

.content-body {
  margin-bottom: 16px;
  line-height: 1.6;
  color: var(--text-2);
}

.content-apps {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
}

.app-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
  transition: transform 0.2s;

  &:hover:not(.disabled) {
    transform: translateY(-2px);
  }

  &.disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
}

.app-label {
  margin-top: 8px;
  font-size: 12px;
  text-align: center;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 4px 8px;
  border-radius: 4px;
}

.content-attachments {
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
}

.attachment-title {
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.attachment-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.attachment-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  background: var(--hover-bg-color);
  border-radius: 4px;
  color: rgb(var(--primary-color));
  font-size: 12px;
  text-decoration: none;
  transition: background-color 0.3s;

  &:hover {
    background: rgb(var(--primary-color) / 0.06);
  }

  span {
    max-width: 200px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
