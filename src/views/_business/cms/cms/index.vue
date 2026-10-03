<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { NButton, NCard, NGrid, NGridItem, NIcon, NScrollbar, NSpace, NStatistic, NTag, NText } from 'naive-ui';
import SvgIcon from '@/components/custom/svg-icon.vue';

const route = useRoute();
const activeTab = ref((route.query.tab as string) || 'article');

// 菜单配置
const menuItems = [
  {
    key: 'article',
    label: '文章管理',
    icon: 'material-symbols:article-outline',
    path: '/cms/article',
    description: '管理站点文章内容'
  },
  {
    key: 'category',
    label: '栏目管理',
    icon: 'material-symbols:folder-outline',
    path: '/cms/category',
    description: '管理内容分类栏目'
  },
  {
    key: 'party-member',
    label: '党员管理',
    icon: 'material-symbols:groups',
    path: '/cms/party-member',
    description: '管理党员用户信息'
  },
  {
    key: 'site',
    label: '站点管理',
    icon: 'material-symbols:language',
    path: '/cms/site',
    description: '配置站点信息'
  },
  {
    key: 'guestbook',
    label: '留言板',
    icon: 'material-symbols:chat-outline',
    path: '/cms/guestbook',
    description: '管理用户留言反馈'
  },
  {
    key: 'link',
    label: '链接管理',
    icon: 'material-symbols:link',
    path: '/cms/link',
    description: '管理友情链接'
  }
];

const currentItem = computed(() => menuItems.find(item => item.key === activeTab.value) || menuItems[0]);

function navigateTo(path: string) {
  window.location.href = path;
}

watch(
  () => route.query.tab,
  val => {
    if (val) activeTab.value = val as string;
  }
);
</script>

<template>
  <div class="cms-home p-16px">
    <NGrid :cols="4" :x-gap="16" :y-gap="16" class="mb-16px">
      <NGridItem v-for="item in menuItems" :key="item.key">
        <NCard
          :bordered="activeTab === item.key"
          hoverable
          class="cms-card cursor-pointer"
          :class="[{ active: activeTab === item.key }]"
          @click="
            activeTab = item.key;
            navigateTo(item.path);
          "
        >
          <div class="flex items-center gap-12px">
            <div class="cms-icon-wrapper">
              <SvgIcon :icon="item.icon" class="text-28px" />
            </div>
            <div class="min-w-0 flex-1">
              <div class="truncate text-14px font-medium">{{ item.label }}</div>
              <div class="mt-4px truncate text-12px text-gray-500">{{ item.description }}</div>
            </div>
            <SvgIcon icon="material-symbols:chevron-right" class="text-20px text-gray-400" />
          </div>
        </NCard>
      </NGridItem>
    </NGrid>

    <NCard :bordered="false" class="cms-info-card">
      <div class="mb-16px flex items-center gap-16px">
        <SvgIcon :icon="currentItem.icon" class="text-32px text-primary" />
        <div>
          <div class="text-18px font-medium">{{ currentItem.label }}</div>
          <div class="mt-4px text-14px text-gray-500">{{ currentItem.description }}</div>
        </div>
        <NButton type="primary" class="ml-auto" @click="navigateTo(currentItem.path)">
          <template #icon>
            <icon-material-symbols:open-in-new />
          </template>
          立即访问
        </NButton>
      </div>

      <div class="cms-modules">
        <div class="cms-module-item">
          <div class="module-header">
            <SvgIcon icon="material-symbols:article-outline" class="text-20px" />
            <span class="ml-8px">文章管理</span>
          </div>
          <div class="module-desc">支持文章发布、编辑、审核、置顶、推荐、热门设置，支持文章评论管理和访问统计。</div>
          <div class="module-tags">
            <NTag size="small">发布管理</NTag>
            <NTag size="small">审核流程</NTag>
            <NTag size="small">评论管理</NTag>
            <NTag size="small">访问统计</NTag>
          </div>
        </div>

        <div class="cms-module-item">
          <div class="module-header">
            <SvgIcon icon="material-symbols:groups" class="text-20px" />
            <span class="ml-8px">党员管理</span>
          </div>
          <div class="module-desc">管理党员用户信息，支持按部门查询、查看人物档案和履历信息。</div>
          <div class="module-tags">
            <NTag size="small">用户管理</NTag>
            <NTag size="small">部门树</NTag>
            <NTag size="small">人物档案</NTag>
          </div>
        </div>

        <div class="cms-module-item">
          <div class="module-header">
            <SvgIcon icon="material-symbols:folder-outline" class="text-20px" />
            <span class="ml-8px">栏目管理</span>
          </div>
          <div class="module-desc">支持多级栏目分类管理，可配置栏目显示方式、外链、评论权限、审核流程。</div>
          <div class="module-tags">
            <NTag size="small">树形结构</NTag>
            <NTag size="small">多级分类</NTag>
            <NTag size="small">外链配置</NTag>
          </div>
        </div>

        <div class="cms-module-item">
          <div class="module-header">
            <SvgIcon icon="material-symbols:language" class="text-20px" />
            <span class="ml-8px">站点管理</span>
          </div>
          <div class="module-desc">配置站点基本信息、域名、Logo、SEO优化参数、版权信息等。</div>
          <div class="module-tags">
            <NTag size="small">多站点</NTag>
            <NTag size="small">SEO配置</NTag>
            <NTag size="small">版权管理</NTag>
          </div>
        </div>

        <div class="cms-module-item">
          <div class="module-header">
            <SvgIcon icon="material-symbols:chat-outline" class="text-20px" />
            <span class="ml-8px">留言板</span>
          </div>
          <div class="module-desc">管理用户留言反馈，支持留言审核、回复、批量管理。</div>
          <div class="module-tags">
            <NTag size="small">审核管理</NTag>
            <NTag size="small">在线回复</NTag>
            <NTag size="small">数据统计</NTag>
          </div>
        </div>

        <div class="cms-module-item">
          <div class="module-header">
            <SvgIcon icon="material-symbols:link" class="text-20px" />
            <span class="ml-8px">链接管理</span>
          </div>
          <div class="module-desc">管理友情链接和合作伙伴链接，支持链接分类、审核、排序。</div>
          <div class="module-tags">
            <NTag size="small">分类管理</NTag>
            <NTag size="small">审核机制</NTag>
            <NTag size="small">排序控制</NTag>
          </div>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped lang="scss">
.cms-home {
  background: var(--n-color);
  min-height: calc(100vh - 120px);
}

.cms-card {
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 2px solid transparent;

  &.active {
    border-color: var(--n-primary-color);
    background: var(--n-primary-color-suppl-color);
  }

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }

  .cms-icon-wrapper {
    width: 48px;
    height: 48px;
    border-radius: 12px;
    background: linear-gradient(135deg, var(--n-primary-color) 0%, var(--n-primary-color-suppl-color) 100%);
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
  }
}

.cms-info-card {
  border: 1px solid var(--n-border-color);
}

.cms-modules {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.cms-module-item {
  padding: 16px;
  border-radius: 8px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;

  &:hover {
    border-color: var(--n-primary-color);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  }

  .module-header {
    display: flex;
    align-items: center;
    font-weight: 500;
    margin-bottom: 8px;
    color: var(--n-text-color);
  }

  .module-desc {
    font-size: 12px;
    color: var(--n-text-color-3);
    line-height: 1.6;
    margin-bottom: 12px;
  }

  .module-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
}

@media (max-width: 1200px) {
  .cms-modules {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 768px) {
  .cms-modules {
    grid-template-columns: 1fr;
  }
}
</style>
