<script setup lang="ts">
/**
 * 指标在线动态监测 — 我的待办页签（FR-TODO-01，V2.1 六类）
 * 依赖：../../data/service
 * 被依赖：../../ticket.vue
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import type { TodoItem } from '@/types/api/indicator';
import { DS } from '../../data/service';
import { useIndicatorStore } from '../../store';
import { errText } from '../../utils';

const router = useRouter();
const store = useIndicatorStore();

const loading = ref(false);
const todos = ref<TodoItem[]>([]);

const message = useMessage();

const total = computed(() => todos.value.reduce((acc, t) => acc + t.count, 0));

async function load() {
  loading.value = true;
  try {
    todos.value = await DS.get('todos');
  } catch (err) {
    message.error(`加载失败：${errText(err)}`);
  } finally {
    loading.value = false;
    store.touch();
  }
}

onMounted(load);
watch(() => store.version, load);
</script>

<template>
  <NSpin :show="loading">
    <div class="im-todo">
      <NCard size="small" :bordered="false">
        <span class="im-todo__hint">
          当前待办共
          <b class="im-todo__total">{{ total }}</b>
          项，点击卡片进入对应办理页面
        </span>
      </NCard>

      <NCard size="small" :bordered="false">
        <div class="im-todo__grid">
          <NCard
            v-for="t in todos"
            :key="t.type"
            size="small"
            hoverable
            class="im-todo__item"
            @click="router.push(t.route)"
          >
            <div class="im-todo__type">{{ t.type }}</div>
            <div class="im-todo__count">{{ t.count }}</div>
          </NCard>
          <NEmpty v-if="!todos.length && !loading" description="暂无待办" class="im-todo__empty" />
        </div>
      </NCard>

      <NCard size="small" :bordered="false">
        <p class="im-todo__note">
          待办口径（V2.1 六类）：消息通知、指标预警工单、数据预警工单、数据质量工单、数据修正工单、指标信息修改工单。
          <br />
          原「会议待办」「报告待办」已随会议/报告模块移除（FR-HOME-05 / FR-HOME-08 删除说明）。
        </p>
      </NCard>
    </div>
  </NSpin>
</template>

<style scoped>
.im-todo {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.im-todo__hint {
  font-size: 13px;
  color: rgb(var(--base-text-color) / 0.75);
}

.im-todo__total {
  color: rgb(var(--primary-color));
}

.im-todo__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
  min-height: 108px;
}

.im-todo__item {
  cursor: pointer;
}

.im-todo__type {
  font-size: 12px;
  color: rgb(var(--base-text-color) / 0.65);
}

.im-todo__count {
  margin-top: 8px;
  font-size: 24px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: rgb(var(--primary-color));
}

.im-todo__empty {
  grid-column: 1 / -1;
  padding: 24px 0;
}

.im-todo__note {
  margin: 0;
  font-size: 12px;
  line-height: 2;
  color: rgb(var(--base-text-color) / 0.55);
}
</style>
