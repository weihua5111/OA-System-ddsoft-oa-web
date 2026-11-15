<script setup lang="ts">
/**
 * 信息平台 - 专题列表页
 * 路由：/info/special
 * 功能：卡片式展示启用中的专题，点击进入专题详情
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NSpin, NTag, useMessage } from 'naive-ui';
import { fetchInfoSpecialList } from '@/service/api/info/special';
import type { InfoSpecial } from '@/service/api/info/types';
import { useAuth } from '@/hooks/business/auth';
import { activateByKeyboard, resolveMediaUrl } from '@/utils/info';

defineOptions({ name: 'InfoSpecialList' });

const router = useRouter();
const message = useMessage();
const auth = useAuth();

/** 维护入口与后端 InfoSpecialController 的管理员口径一致；userInfo 是异步装载的，必须用 computed */
const canManage = computed(() => auth.hasRole(['admin', 'superadmin']));

const list = ref<InfoSpecial[]>([]);
const loading = ref(true);

/** 专题封面（无封面用渐变底色） */
function coverUrl(item: InfoSpecial): string {
  return resolveMediaUrl(item.coverImageUrl || '');
}

onMounted(async () => {
  try {
    list.value = (await fetchInfoSpecialList()).data || [];
  } catch (error) {
    console.error('专题列表加载失败', error);
    message.error('专题加载失败');
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="special-page">
    <div class="page-header">
      <div>
        <h2 class="page-title">信息专题</h2>
        <span class="page-sub">聚合专题内容，一站浏览</span>
      </div>
      <NButton v-if="canManage" type="primary" ghost @click="router.push('/info/special/manage')">管理专题</NButton>
    </div>

    <NSpin :show="loading">
      <NEmpty v-if="list.length === 0 && !loading" description="暂无专题" />
      <div v-else class="special-grid">
        <div
          v-for="item in list"
          :key="item.id"
          class="special-card"
          role="button"
          tabindex="0"
          @click="router.push(`/info/special/detail/${item.id}`)"
          @keydown.enter.prevent="activateByKeyboard($event)"
          @keydown.space.prevent="activateByKeyboard($event)"
        >
          <div
            class="special-cover"
            :style="{ backgroundImage: coverUrl(item) ? `url(${coverUrl(item)})` : undefined }"
          >
            <div v-if="!coverUrl(item)" class="cover-fallback">
              {{ (item.specialName || '专题').slice(0, 1) }}
            </div>
            <NTag v-if="item.status !== '1'" size="small" type="default">停用</NTag>
          </div>
          <div class="special-body">
            <div class="special-name">{{ item.specialName }}</div>
            <div v-if="item.description" class="special-desc">{{ item.description }}</div>
            <div class="special-meta">
              <span v-if="item.createName">创建人：{{ item.createName }}</span>
              <span v-if="item.topicCategory">分类：{{ item.topicCategory }}</span>
            </div>
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.special-page {
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px 16px;
}

.page-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 20px;
}

.page-title {
  font-size: 22px;
  font-weight: 700;
  margin: 0 0 4px;
}

.page-sub {
  color: var(--text-3);
  font-size: 13px;
}

.special-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 16px;
}

.special-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: box-shadow 0.2s;
}

.special-card:hover {
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
}

.special-cover {
  height: 140px;
  background-size: cover;
  background-position: center;
  position: relative;
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 48px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, #2080f0, #7c3aed);
}

.special-cover .n-tag {
  position: absolute;
  top: 8px;
  right: 8px;
}

.special-body {
  padding: 14px 16px 16px;
}

.special-name {
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 6px;
}

.special-desc {
  color: var(--text-2);
  font-size: 13px;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  margin-bottom: 10px;
}

.special-meta {
  display: flex;
  gap: 12px;
  color: var(--text-3);
  font-size: 12px;
}
</style>
