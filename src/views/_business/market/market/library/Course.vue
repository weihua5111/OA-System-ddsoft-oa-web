<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NEmpty, NIcon } from 'naive-ui';
import { type LibraryFileItem, fetchLibraryFileList } from '@/service/api/market';

const router = useRouter();
const courseList = ref<LibraryFileItem[]>([]);
const API_BASE = '/api';

const buildImgUrl = (path: string) => {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_BASE}${path}`;
};

const loadData = async () => {
  try {
    const res = await fetchLibraryFileList({ pageSize: 5 });
    courseList.value = res.fileDatas || [];
  } catch (e) {
    console.error('loadData error', e);
  }
};

const goToDetail = (id: string | number) => {
  router.push(`/market/library/detail/${id}`);
};

onMounted(() => {
  loadData();
});
</script>

<template>
  <div class="course">
    <!-- 超值爆款课程侧边栏（对应旧 course.vue） -->
    <div class="course-card">
      <div class="card-title">📚 超值爆款课程</div>
      <div v-if="courseList.length" class="course-list">
        <div
          v-for="item in courseList"
          :key="item.id"
          class="course-item"
          role="button"
          tabindex="0"
          @click="goToDetail(item.id)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="course-cover">
            <img
              v-if="item.cover || item.thumbnailPath"
              :src="buildImgUrl(item.cover || item.thumbnailPath)"
              :alt="item.title"
            />
            <div v-else class="cover-placeholder">
              <NIcon size="20" aria-hidden="true"><BookIcon /></NIcon>
            </div>
          </div>
          <div class="course-text">{{ item.title || item.fileName }}</div>
        </div>
      </div>
      <div v-else class="empty-state">
        <NEmpty description="暂无课程" size="small" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.course {
  margin-bottom: 16px;
}

.course-card {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 18px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}

.card-title {
  font-size: 15px;
  font-weight: 500;
  color: #222;
  padding-bottom: 14px;
  border-bottom: 2px solid #eee;
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.course-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.course-item {
  width: calc(50% - 6px);
  cursor: pointer;
}

.course-item:hover .course-text {
  color: #667eea;
}

.course-cover {
  width: 100%;
  height: 70px;
  border-radius: 6px;
  overflow: hidden;
  background: #e6e6e6;
  margin-bottom: 8px;
}

.course-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover-placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #999;
}

.course-text {
  font-size: 12px;
  color: #666;
  line-height: 18px;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  margin-bottom: 8px;
}

.empty-state {
  padding: 20px 0;
}
</style>
