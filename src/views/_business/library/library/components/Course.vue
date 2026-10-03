<script setup lang="ts">
interface CourseItem {
  id: string;
  title: string;
  cover?: string;
  author?: string;
  price?: number;
  tag?: string;
  [key: string]: any;
}

defineProps<{
  courseList?: CourseItem[];
}>();

const getImageUrl = (path: string) => {
  if (!path) return '/placeholder.png';
  if (path.startsWith('http')) return path;
  return `/api${path}`;
};

const goCourse = (id: string) => {
  window.open(`/course/detail/${id}`, '_blank');
};
</script>

<template>
  <div class="course">
    <div class="course-box">
      <div class="course-title">
        <span class="icon-kecheng"></span>
        <span class="title-text">精品课程</span>
      </div>
      <div class="course-list">
        <div
          v-for="(item, i) in courseList"
          :key="i"
          class="course-item"
          role="button"
          tabindex="0"
          @click="goCourse(item.id)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <div class="item-cover">
            <img :src="getImageUrl(item.cover)" :alt="item.title" />
            <span v-if="item.tag" class="tag">{{ item.tag }}</span>
          </div>
          <div class="item-info">
            <div class="item-title">{{ item.title }}</div>
            <div class="item-meta">
              <span class="author">{{ item.author }}</span>
              <span v-if="item.price > 0" class="price">¥{{ item.price }}</span>
              <span v-else class="free">免费</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.course {
  margin-top: 30px;
}

.course-box {
  background: rgb(var(--container-bg-color));
  border-radius: 10px;
  padding: 24px;
}

.course-title {
  display: flex;
  align-items: center;
  margin-bottom: 20px;
}

.icon-kecheng {
  width: 18px;
  height: 18px;
  background: #52c41a;
  border-radius: 4px;
}

.title-text {
  font-size: 18px;
  font-weight: 600;
  color: #222222;
  margin-left: 10px;
}

.course-list {
  display: flex;
  overflow-x: auto;
  gap: 20px;
  padding-bottom: 10px;
}

.course-item {
  width: 180px;
  flex-shrink: 0;
  cursor: pointer;
  border-radius: 8px;
  overflow: hidden;
  transition:
    transform 0.2s,
    box-shadow 0.2s;
}

.course-item:hover {
  transform: translateY(-4px);
  box-shadow: 0 8px 16px rgba(0, 0, 0, 0.1);
}

.item-cover {
  position: relative;
  width: 100%;
  height: 100px;
  border-radius: 8px;
  overflow: hidden;
  background: #f0f0f0;
}

.item-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.tag {
  position: absolute;
  left: 0;
  top: 0;
  padding: 2px 8px;
  background: rgba(78, 128, 253, 0.9);
  color: #ffffff;
  font-size: 12px;
  border-radius: 8px 0 8px 0;
}

.item-info {
  padding: 12px 4px;
}

.item-title {
  font-size: 14px;
  color: #333333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-bottom: 8px;
}

.item-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.author {
  font-size: 12px;
  color: #999999;
}

.price {
  font-size: 14px;
  font-weight: 600;
  color: #ff6b6b;
}

.free {
  font-size: 14px;
  font-weight: 600;
  color: #52c41a;
}
</style>
