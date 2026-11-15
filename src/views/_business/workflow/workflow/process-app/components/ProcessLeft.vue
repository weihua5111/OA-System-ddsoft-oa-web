<script setup lang="ts">
import { ref } from 'vue';
import { Icon } from '@iconify/vue';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type { TabSetting } from '../types';

interface Props {
  tabSetting: TabSetting[];
  tabCss?: string | number;
}

withDefaults(defineProps<Props>(), {
  tabCss: '1'
});

const tabKey = ref<number>(0);
</script>

<template>
  <div class="card-container">
    <div class="card-box">
      <NTabs
        v-model:value="tabKey"
        :type="tabCss == 1 ? 'line' : 'card'"
        :placement="tabCss == 1 ? 'top' : 'left'"
        :bar-wrap-style="tabCss != 1 ? { width: '100%' } : undefined"
        :tabs-padding="tabCss != 1 ? 16 : undefined"
      >
        <NTabPane v-for="(item, index) in tabSetting" :key="index" :name="index" :tab="item.tabName">
          <div v-for="(i, idx) in item.tabList" :key="idx" class="box-content">
            <div>
              <div class="card-title">{{ i.title }}</div>
              <div class="content-html" v-html="sanitizeRichTextHtml(i.content)"></div>
              <div v-if="i.fileList && i.fileList.length > 0" class="file-list">
                <div class="file-label">附件：</div>
                <NGrid :cols="4" :x-gap="12" :y-gap="8">
                  <NGi v-for="att in i.fileList" :key="att.id">
                    <a :href="att.url" target="_blank" class="file-link">
                      <NIcon aria-hidden="true"><Icon icon="ion:-attach-outline" aria-hidden="true" /></NIcon>
                      {{ att.name }}
                    </a>
                  </NGi>
                </NGrid>
              </div>
            </div>
          </div>
        </NTabPane>
      </NTabs>
    </div>
  </div>
</template>

<style scoped lang="scss">
.card-container {
  padding: 15px;
  padding-left: 0;
  padding-bottom: 0;
  width: 100%;
}

.card-box {
  :deep(.n-tabs-nav) {
    background: rgb(var(--container-bg-color));
    margin: 0;
    border-radius: 12px 12px 0 0;
  }

  :deep(.n-tab-pane) {
    padding: 0;
  }

  :deep(.n-tabs-tab) {
    color: var(--text-2);
  }

  :deep(.n-tabs-tab--active) {
    color: var(--text-1);
  }

  :deep(.n-tabs-bar) {
    background-color: rgb(var(--primary-color));
  }

  :deep(.n-tab-pane:not(.n-tab-pane--active) ~ .n-tab-pane) {
    border-left: none;
  }
}

.card-title {
  color: var(--text-1);
  word-break: break-all;
  font-weight: 500;
  margin-bottom: 12px;
}

.box-content {
  background: rgb(var(--container-bg-color));
  padding: 20px;
  margin-bottom: 15px;
  border-radius: 0 0 12px 12px;
}

.content-html {
  margin-top: 12px;
  word-break: break-all;
  line-height: 1.8;

  :deep(p) {
    margin-bottom: 8px;
  }

  :deep(ol),
  :deep(ul) {
    padding-left: 20px;
    margin: 8px 0;
  }

  :deep(li) {
    margin-bottom: 4px;
  }

  :deep(strong) {
    color: var(--text-1);
  }
}

.file-list {
  margin-top: 20px;
}

.file-label {
  font-size: 14px;
  color: var(--text-1);
  margin-bottom: 8px;
}

.file-link {
  display: flex;
  align-items: center;
  gap: 4px;
  color: rgb(var(--primary-color));
  text-decoration: none;
  font-size: 14px;

  &:hover {
    text-decoration: underline;
  }
}
</style>
