<script setup lang="ts">
interface Category {
  id: string;
  name: string;
  icon?: string;
}

withDefaults(
  defineProps<{
    categories: Category[];
    activeId?: string;
  }>(),
  {
    activeId: 'all'
  }
);

const emit = defineEmits(['change']);

const handleClick = (category: Category) => {
  emit('change', category.id);
};
</script>

<template>
  <div class="category-bar">
    <div class="category-scroll">
      <div class="category-list">
        <div
          v-for="category in categories"
          :key="category.id"
          class="category-item"
          :class="[{ active: activeId === category.id }]"
          role="button"
          tabindex="0"
          @click="handleClick(category)"
          @keydown.enter.prevent="$event.currentTarget?.click()"
          @keydown.space.prevent="$event.currentTarget?.click()"
        >
          <span class="category-icon">{{ category.icon || '📚' }}</span>
          <span class="category-name">{{ category.name }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.category-bar {
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  padding: 16px 20px;
  margin-bottom: 24px;
}

.category-scroll {
  overflow-x: auto;
  margin: 0 -8px;
  padding: 4px 0;
}

.category-scroll::-webkit-scrollbar {
  height: 4px;
}

.category-scroll::-webkit-scrollbar-thumb {
  background: #d9d9d9;
  border-radius: 2px;
}

.category-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.category-list {
  display: flex;
  gap: 8px;
  min-width: max-content;
}

.category-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 20px;
  border-radius: 24px;
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  white-space: nowrap;
  background: var(--hover-bg-color);
}

.category-item:hover {
  background: #e8eaff;
  color: #667eea;
}

.category-item.active {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #ffffff;
}

.category-item.active .category-icon {
  transform: scale(1.1);
}

.category-icon {
  font-size: 20px;
  transition: transform 0.2s;
}

.category-name {
  font-size: 14px;
  font-weight: 500;
}

/* 动画效果 */
.category-item::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  opacity: 0;
  transition: opacity 0.3s;
}

.category-item:hover::before {
  opacity: 0.05;
}
</style>
