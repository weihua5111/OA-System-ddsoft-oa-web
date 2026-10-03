<script setup lang="ts">
/**
 * 任务内协作（§6.4.1 / §6.4.6①）
 * 评论区（富文本/@/表情/楼中楼线程）；@ 我的聚合入口；内/外部评论区分
 */

import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  NBadge,
  NButton,
  NCard,
  NEmpty,
  NGi,
  NGrid,
  NList,
  NListItem,
  NSpace,
  NTag,
  NText,
  useMessage
} from 'naive-ui';
import { addComment, fetchComments, fetchTaskPage, fetchUsers, likeComment } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import type { Task, TaskComment, UserInfo } from '@/types/api/collab-task';
import CommentList from '@/views/collab-task/components/CommentList.vue';

defineOptions({ name: 'CollabTaskCollabCollab' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
const tasks = ref<Task[]>([]);
const users = ref<UserInfo[]>([]);
const selectedId = ref('');
const comments = ref<TaskComment[]>([]);

async function load() {
  tasks.value = (await fetchTaskPage({ pageSize: 100 })).data.list;
  users.value = (await fetchUsers()).data;
}
onMounted(load);
watch(() => store.version, load);

async function selectTask(id: string) {
  selectedId.value = id;
  comments.value = (await fetchComments(id)).data;
}

async function onAdd(payload: { content: string; parentId?: string; scope: TaskComment['scope'] }) {
  if (!selectedId.value) return message.warning('请先选择任务');
  await addComment(selectedId.value, payload.content, payload.parentId, payload.scope);
  comments.value = (await fetchComments(selectedId.value)).data;
  store.bump();
}

async function onLike(id: string) {
  await likeComment(id);
  comments.value = (await fetchComments(selectedId.value)).data;
}

/** 含 @ 的评论（精准提及演示：直接匹配 @用户名 文本） */
const mentionCount = computed(() =>
  tasks.value.reduce((sum, t) => sum + comments.value.filter(c => c.content.includes('@张伟')).length, 0)
);
</script>

<template>
  <NGrid :cols="3" :x-gap="12">
    <!-- 任务列表 -->
    <NGi>
      <NCard title="选择任务" size="small" style="height: 100%">
        <NList v-if="tasks.length" style="max-height: 560px; overflow-y: auto">
          <NListItem
            v-for="t in tasks.slice(0, 30)"
            :key="t.id"
            style="cursor: pointer"
            :class="{ selected: t.id === selectedId }"
            @click="selectTask(t.id)"
          >
            <div style="display: flex; align-items: center; gap: 6px; font-size: 13px">
              <NTag size="tiny" :bordered="false" :color="{ color: '#f0f0f0' }">{{ t.code }}</NTag>
              <NText depth="2" ellipsis style="max-width: 160px">{{ t.title }}</NText>
            </div>
          </NListItem>
        </NList>
        <NEmpty v-else description="暂无任务" size="small" />
      </NCard>
    </NGi>

    <!-- 评论区 -->
    <NGi :span="2">
      <NCard size="small" :bordered="true">
        <template #header>
          <NSpace align="center">
            <span>任务内协作</span>
            <NBadge :value="mentionCount" :max="99" :show-zero="false">
              <NButton size="tiny" secondary @click="message.info('@我的聚合：所有含 @张伟 的评论（演示）')">
                @我的
              </NButton>
            </NBadge>
            <NTag size="tiny" :bordered="false" :color="{ color: '#f0f0f0' }">
              支持 楼中楼线程 / @精准提及 / 内外部评论区分
            </NTag>
          </NSpace>
        </template>
        <NEmpty v-if="!selectedId" description="请在左侧选择任务" />
        <CommentList v-else :comments="comments" @add="onAdd" @like="onLike" />
      </NCard>
    </NGi>
  </NGrid>
</template>

<style scoped>
.selected {
  background: #e8f3ff;
}
</style>
