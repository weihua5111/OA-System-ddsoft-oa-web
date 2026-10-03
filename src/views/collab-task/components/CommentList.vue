<script setup lang="ts">
/**
 * 评论面板（§6.4.1 树形/回复/@ 提及；§6.4.6① 楼中楼线程回复）
 */
import { computed, ref } from 'vue';
import { NButton, NEmpty, NInput, NSpace, NTag, NText } from 'naive-ui';
import type { TaskComment } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';

const props = withDefaults(defineProps<{ comments: TaskComment[]; currentUser?: string }>(), { currentUser: '张伟' });

const emit = defineEmits<{
  (e: 'add', payload: { content: string; parentId?: string; scope: TaskComment['scope'] }): void;
  (e: 'like', id: string): void;
}>();

/** 评论可见范围权限（F-P4-05）：无权限时隐藏外部评论、禁止发布外部评论 */
const { canSeeExternalComment } = usePerms();
const canExternal = computed(() => canSeeExternalComment());

const content = ref('');
const scope = ref<TaskComment['scope']>('INTERNAL');
const replyingTo = ref<string | undefined>(undefined);

/** 树形化评论（楼中楼）；无外部权限时过滤外部评论 */
const threads = computed(() => {
  const list = canExternal.value ? props.comments : props.comments.filter(c => c.scope !== 'EXTERNAL');
  const roots: (TaskComment & { replies: TaskComment[] })[] = [];
  const map = new Map<string, TaskComment & { replies: TaskComment[] }>();
  list.forEach(c => map.set(c.id, { ...c, replies: [] }));
  map.forEach(c => {
    if (c.parentId && map.has(c.parentId)) map.get(c.parentId)!.replies.push(c);
    else roots.push(c);
  });
  return roots;
});

function submit(parentId?: string) {
  const text = content.value.trim();
  if (!text) return;
  emit('add', { content: text, parentId: parentId || undefined, scope: scope.value });
  content.value = '';
  replyingTo.value = undefined;
}

/** 切换内/外部评论：无外部权限时锁定为内部 */
function toggleScope() {
  if (!canExternal.value) return;
  scope.value = scope.value === 'INTERNAL' ? 'EXTERNAL' : 'INTERNAL';
}

/** 模拟 @ 提及：在输入框中插入 @用户名 便于演示 */
function mention(name: string) {
  content.value = `${content.value}@${name} `;
}
</script>

<template>
  <div>
    <!-- 输入区 -->
    <div class="comment-input">
      <NInput
        v-model:value="content"
        type="textarea"
        :rows="3"
        placeholder="写评论…可用 @ 提及成员（楼中楼回复请点击「回复」）"
      />
      <NSpace align="center" style="margin-top: 8px">
        <NTag
          :bordered="false"
          :color="scope === 'INTERNAL' ? '#e8f3ff' : '#f5efe0'"
          style="cursor: pointer"
          @click="toggleScope"
        >
          {{ scope === 'INTERNAL' ? '内部评论' : '外部评论' }}
        </NTag>
        <NButton size="small" type="primary" @click="submit()">发表</NButton>
      </NSpace>
    </div>

    <!-- 评论列表 -->
    <NEmpty v-if="!threads.length" description="暂无评论" style="margin-top: 24px" />
    <div v-for="c in threads" :key="c.id" class="comment-item">
      <div class="comment-head">
        <NText strong depth="1">{{ c.userName }}</NText>
        <NTag v-if="c.scope === 'EXTERNAL'" size="tiny" :bordered="false" type="warning">外部</NTag>
        <NText depth="3" style="font-size: 12px">{{ c.createTime }}</NText>
      </div>
      <NText depth="2" style="white-space: pre-wrap">{{ c.content }}</NText>
      <NSpace size="12" style="margin-top: 4px">
        <NButton size="tiny" text type="primary" @click="emit('like', c.id)">点赞({{ c.likes }})</NButton>
        <NButton size="tiny" text @click="replyingTo = replyingTo === c.id ? undefined : c.id">回复</NButton>
      </NSpace>

      <!-- 楼中楼回复 -->
      <div v-if="replyingTo === c.id" style="margin: 8px 0 0 24px">
        <NInput v-model:value="content" type="textarea" :rows="2" placeholder="回复…" />
        <NButton size="small" type="primary" style="margin-top: 6px" @click="submit(c.id)">回复</NButton>
      </div>
      <div v-for="r in c.replies" :key="r.id" class="comment-item reply">
        <div class="comment-head">
          <NText strong depth="1">{{ r.userName }}</NText>
          <NText depth="3" style="font-size: 12px">{{ r.createTime }}</NText>
        </div>
        <NText depth="2" style="white-space: pre-wrap">{{ r.content }}</NText>
      </div>
    </div>

    <!-- 常用 @ 提及快捷操作 -->
    <NSpace size="4" style="margin-top: 12px">
      <NText depth="3" style="font-size: 12px">快捷 @：</NText>
      <NButton
        v-for="name in ['李娜', '王强', '刘洋', '陈杰']"
        :key="name"
        size="tiny"
        text
        type="info"
        @click="mention(name)"
      >
        @{{ name }}
      </NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.comment-input {
  padding: 12px;
  border: 1px solid var(--n-border-color, #e5e7eb);
  border-radius: 8px;
  margin-bottom: 16px;
}
.comment-item {
  padding: 10px 12px;
  border-bottom: 1px dashed #ececec;
}
.comment-item.reply {
  margin-left: 24px;
  background: var(--hover-bg-color);
  border-radius: 6px;
}
.comment-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
</style>
