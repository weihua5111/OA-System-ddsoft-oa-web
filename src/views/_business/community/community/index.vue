<script setup lang="ts">
/**
 * 社区模块入口页面
 * @author chenweihua
 */
import { useRouter } from 'vue-router';

defineOptions({ name: 'CommunityIndex' });

const router = useRouter();

const modules = [
  {
    key: 'question',
    title: '问答社区',
    desc: '分享知识，解答疑惑',
    icon: 'icon-park-outline:help',
    color: '#1890ff',
    path: '/community/question'
  },
  {
    key: 'vote',
    title: '投票中心',
    desc: '发起投票，收集意见',
    icon: 'icon-park-outline:ballot',
    color: '#52c41a',
    path: '/community/vote'
  },
  {
    key: 'questionnaire',
    title: '问卷调查',
    desc: '创建问卷，收集反馈',
    icon: 'icon-park-outline:file-search',
    color: '#faad14',
    path: '/community/questionnaire'
  },
  {
    key: 'article',
    title: '社区文章',
    desc: '分享想法，记录生活',
    icon: 'icon-park-outline:edit-one',
    color: '#f5222d',
    path: '/community/article'
  },
  {
    key: 'ebook',
    title: '电子书',
    desc: '海量书籍，随时阅读',
    icon: 'icon-park-outline:book-one',
    color: '#722ed1',
    path: '/community/ebook'
  }
];

function goToModule(path: string) {
  router.push(path);
}
</script>

<template>
  <div class="community-index">
    <div class="page-header">
      <h1 class="title">社区中心</h1>
      <p class="desc">欢迎来到社区中心，这里提供了丰富的社交和知识分享功能</p>
    </div>

    <div class="module-grid">
      <div
        v-for="module in modules"
        :key="module.key"
        class="module-card"
        :style="{ '--module-color': module.color }"
        role="button"
        tabindex="0"
        @click="goToModule(module.path)"
        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
      >
        <div class="module-icon">
          <Icon :icon="module.icon" aria-hidden="true" />
        </div>
        <div class="module-content">
          <h3 class="module-title">{{ module.title }}</h3>
          <p class="module-desc">{{ module.desc }}</p>
        </div>
        <div class="module-arrow">
          <Icon icon="icon-park-outline:right" aria-hidden="true" />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.community-index {
  padding: 24px;
  max-width: 1200px;
  margin: 0 auto;
}

.page-header {
  margin-bottom: 32px;
}

.title {
  font-size: 28px;
  font-weight: 600;
  margin: 0 0 8px;
  color: var(--n-text-color);
}

.desc {
  font-size: 14px;
  color: var(--n-text-color-3);
  margin: 0;
}

.module-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 20px;
}

.module-card {
  display: flex;
  align-items: center;
  padding: 20px;
  background: var(--n-card-color);
  border: 1px solid var(--n-border-color);
  border-radius: 12px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
}

.module-card:hover {
  border-color: var(--module-color);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  transform: translateY(-2px);
}

.module-icon {
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--module-color);
  border-radius: 12px;
  margin-right: 16px;
  font-size: 28px;
  color: white;
}

.module-content {
  flex: 1;
}

.module-title {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 4px;
  color: var(--n-text-color);
}

.module-desc {
  font-size: 13px;
  color: var(--n-text-color-3);
  margin: 0;
}

.module-arrow {
  font-size: 20px;
  color: var(--n-text-color-3);
  transition: transform 0.2s;
}

.module-card:hover .module-arrow {
  transform: translateX(4px);
  color: var(--module-color);
}
</style>
