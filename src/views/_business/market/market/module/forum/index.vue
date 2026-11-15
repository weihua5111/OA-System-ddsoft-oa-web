<script setup lang="ts">
import { computed, h, markRaw, ref } from 'vue';
import { useRouter } from 'vue-router';
// 20260605-修复论坛页渲染报错：DataTable render 中使用了 NTag，这里显式导入避免运行时未定义
import { NIcon, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';

const router = useRouter();
const activeTab = ref<string>('all');
const sortType = ref<string>('latest');

const sortOptions = [
  { label: '最新发布', value: 'latest' },
  { label: '最多回复', value: 'replies' },
  { label: '最多浏览', value: 'views' }
];

const VolumeIconRaw = markRaw(VolumeIcon);
const StarIconRaw = markRaw(StarIcon);
const UserIconRaw = markRaw(UserIcon);
const MessageIconRaw = markRaw(MessageIcon);
const EyeIconRaw = markRaw(EyeIcon);
const EditIconRaw = markRaw(EditIcon);

const mockPosts = [
  {
    id: '1',
    title: 'Flowable 流程实例挂起/激活的最佳实践',
    category: '技术交流',
    author: '张工',
    replyCount: 8,
    viewCount: 156,
    isEssence: true,
    createTime: '2026-03-28'
  },
  {
    id: '2',
    title: 'Vue3 + Naive UI 项目性能优化经验总结',
    category: '经验分享',
    author: '前端小李',
    replyCount: 15,
    viewCount: 320,
    isEssence: true,
    createTime: '2026-03-26'
  },
  {
    id: '3',
    title: 'Spring Boot 4.0 集成 Redis 缓存问题求助',
    category: '问题求助',
    author: 'Java王',
    replyCount: 3,
    viewCount: 45,
    isEssence: false,
    createTime: '2026-03-25'
  },
  {
    id: '4',
    title: 'FlowEngine 工作流设计器源码分享',
    category: '资源下载',
    author: '架构师老赵',
    replyCount: 22,
    viewCount: 580,
    isEssence: false,
    createTime: '2026-03-20'
  },
  {
    id: '5',
    title: 'PostgreSQL 分库分表方案对比',
    category: '技术交流',
    author: '数据库老刘',
    replyCount: 12,
    viewCount: 280,
    isEssence: false,
    createTime: '2026-03-19'
  },
  {
    id: '6',
    title: '前端团队代码评审流程优化',
    category: '经验分享',
    author: '技术总监孙',
    replyCount: 6,
    viewCount: 120,
    isEssence: false,
    createTime: '2026-03-18'
  }
];

const essencePosts = computed(() => mockPosts.filter(p => p.isEssence));

const filteredPosts = computed(() => {
  let posts = [...mockPosts];

  if (activeTab.value !== 'all') {
    const categoryMap: Record<string, string> = {
      tech: '技术交流',
      experience: '经验分享',
      help: '问题求助',
      resource: '资源下载'
    };
    posts = posts.filter(p => p.category === categoryMap[activeTab.value]);
  }

  if (sortType.value === 'replies') {
    posts.sort((a, b) => b.replyCount - a.replyCount);
  } else if (sortType.value === 'views') {
    posts.sort((a, b) => b.viewCount - a.viewCount);
  }

  return posts;
});

const columns: DataTableColumns<any> = [
  {
    title: '标题',
    key: 'title',
    render(row) {
      const children: ReturnType<typeof h>[] = [];
      if (row.isEssence) {
        children.push(h('span', { class: 'essence-dot' }, ''));
      }
      children.push(h('a', { class: 'post-title-link' }, row.title));
      return h(
        'div',
        {
          class: 'post-title-cell',
          onClick: () => goToPost(row.id)
        },
        children
      );
    }
  },
  {
    title: '分类',
    key: 'category',
    width: 100,
    render(row) {
      const typeMap: Record<string, 'info' | 'success' | 'warning' | 'error'> = {
        技术交流: 'info',
        经验分享: 'success',
        问题求助: 'warning',
        资源下载: 'error'
      };
      return h(NTag, { type: typeMap[row.category] || 'default', size: 'small' }, () => row.category);
    }
  },
  { title: '作者', key: 'author', width: 100 },
  { title: '回复', key: 'replyCount', width: 80, align: 'center' },
  { title: '浏览', key: 'viewCount', width: 80, align: 'center' },
  { title: '发布时间', key: 'createTime', width: 120 }
];

const pagination = {
  pageSize: 10
};

const handleSelectionChange = (keys: any[]) => {
  // 20261019-chenweihua-原 console.log 已随控制台降噪移除，保留空实现
};

const goToPost = (id: string) => {
  router.push(`/market/module/forum/post/${id}`);
};

const goToPublish = () => {
  router.push('/market/module/forum/publish');
};
</script>

<template>
  <div class="forum-container">
    <!-- 公告栏 -->
    <NAlert type="info" class="notice-bar">
      <template #icon>
        <NIcon aria-hidden="true"><component :is="VolumeIconRaw" /></NIcon>
      </template>
      欢迎来到技术论坛！分享经验、解决问题、共同成长。
    </NAlert>

    <!-- Tab 标签 -->
    <NTabs v-model:value="activeTab" type="line" class="forum-tabs">
      <NTab name="all">全部</NTab>
      <NTab name="tech">技术交流</NTab>
      <NTab name="experience">经验分享</NTab>
      <NTab name="help">问题求助</NTab>
      <NTab name="resource">资源下载</NTab>
    </NTabs>

    <!-- 精华帖推荐区 -->
    <div v-if="essencePosts.length > 0" class="essence-section">
      <div class="section-title">
        <NIcon size="18" color="#667eea" aria-hidden="true"><component :is="StarIconRaw" /></NIcon>
        <span>精华推荐</span>
      </div>
      <NGrid :cols="2" :x-gap="16" :y-gap="16" responsive="screen" :item-responsive="true">
        <NGi v-for="post in essencePosts" :key="post.id" span="0:12">
          <NCard class="essence-card" hoverable @click="goToPost(post.id)">
            <div class="essence-content">
              <NTag type="warning" size="small" class="essence-tag">精华</NTag>
              <span class="essence-title">{{ post.title }}</span>
              <div class="essence-meta">
                <span>
                  <NIcon aria-hidden="true"><component :is="UserIconRaw" /></NIcon>
                  {{ post.author }}
                </span>
                <span>
                  <NIcon aria-hidden="true"><component :is="MessageIconRaw" /></NIcon>
                  {{ post.replyCount }}
                </span>
                <span>
                  <NIcon aria-hidden="true"><component :is="EyeIconRaw" /></NIcon>
                  {{ post.viewCount }}
                </span>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </div>

    <!-- 最新帖子列表 -->
    <NCard class="post-list-card">
      <template #header>
        <div class="list-header">
          <span class="list-title">最新帖子</span>
          <NSpace>
            <NSelect v-model:value="sortType" :options="sortOptions" size="small" style="width: 120px" />
          </NSpace>
        </div>
      </template>
      <NDataTable
        :columns="columns"
        :data="filteredPosts"
        :pagination="pagination"
        :row-key="(row: any) => row.id"
        @update:checked-row-keys="handleSelectionChange"
      />
    </NCard>

    <!-- 发帖按钮 -->
    <div class="publish-btn-wrapper">
      <NButton type="primary" class="publish-btn" @click="goToPublish">
        <template #icon>
          <NIcon aria-hidden="true"><component :is="EditIconRaw" /></NIcon>
        </template>
        我要发帖
      </NButton>
    </div>
  </div>
</template>

<style scoped>
.forum-container {
  padding: 20px;
  min-height: calc(100vh - 60px);
}

.notice-bar {
  margin-bottom: 16px;
  border-radius: 12px;
}

.forum-tabs {
  background: rgb(var(--container-bg-color));
  padding: 16px;
  border-radius: 12px;
  margin-bottom: 16px;
}

.essence-section {
  margin-bottom: 16px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 12px;
}

.essence-card {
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

.essence-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.15);
}

.essence-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.essence-tag {
  align-self: flex-start;
}

.essence-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
  line-height: 1.5;
}

.essence-meta {
  display: flex;
  gap: 16px;
  font-size: 13px;
  color: var(--text-3);
}

.essence-meta span {
  display: flex;
  align-items: center;
  gap: 4px;
}

.post-list-card {
  border-radius: 12px;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.list-title {
  font-size: 16px;
  font-weight: 600;
}

.post-title-cell {
  display: flex;
  align-items: center;
  gap: 8px;
}

.essence-dot {
  width: 6px;
  height: 6px;
  background: #f5a623;
  border-radius: 50%;
}

.post-title-link {
  color: var(--text-1);
  text-decoration: none;
  cursor: pointer;
}

.post-title-link:hover {
  color: #667eea;
}

.publish-btn-wrapper {
  position: fixed;
  right: 40px;
  bottom: 80px;
  z-index: 100;
}

.publish-btn {
  border-radius: 24px;
  padding: 12px 24px;
  font-size: 15px;
  box-shadow: 0 4px 16px rgba(102, 126, 234, 0.35);
}
</style>
