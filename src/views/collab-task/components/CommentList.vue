<script setup lang="ts">
/**
 * 评论面板（§6.4.1 树形/回复/@ 提及；§6.4.6① 楼中楼线程回复）
 * 20261115-chenweihua P1-03：@提及真实化——候选来自真实用户接口（fetchUsers 全站缓存），
 * 选中的提及随评论上送 atUsers 并触发后端通知；移除硬编码假名快捷@。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NEmpty, NInput, NSpace, NTag, NText } from 'naive-ui';
import { fetchUsers } from '@/service/api/collab-task';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { TaskComment, UserInfo } from '@/types/api/collab-task';
import { usePerms } from '@/views/collab-task/composables/usePerms';

const props = withDefaults(
  defineProps<{ comments: TaskComment[]; currentUser?: string; allowLike?: boolean }>(),
  // 20261206-chenweihua：项目任务评论来自 pm_comment（无点赞列），详情页按来源关闭点赞入口
  { currentUser: '', allowLike: true }
);

const emit = defineEmits<{
  (e: 'add', payload: { content: string; parentId?: string; scope: TaskComment['scope']; mentions?: string[] }): void;
  (e: 'like', id: string): void;
}>();

/** 评论可见范围权限（F-P4-05）：无权限时隐藏外部评论、禁止发布外部评论 */
const { canSeeExternalComment } = usePerms();
const canExternal = computed(() => canSeeExternalComment());

const content = ref('');
const scope = ref<TaskComment['scope']>('INTERNAL');
const replyingTo = ref<string | undefined>(undefined);

/** 用户姓名映射（真实用户接口）：仅用于评论列表把提及 id 反查成姓名 */
const users = ref<UserInfo[]>([]);
const nameOf = (id: string) => users.value.find(u => String(u.id) === id)?.name || id;

/**
 * 20261120：@ 提及改用全站统一人员选择器（design UserSelector，ref+show() 接入，
 * 见 docs/20260515-UserSelector 用户选择器使用指南.md）。原 NSelect 下拉依赖
 * fetchUsers 一次拉全量，接口异常时下拉没有任何选项；选择器自带组织树/搜索/分页，稳定可用。
 */
const mentionSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
/** 已选提及人员（id+name）：name 直接用于输入区标签展示，不依赖姓名缓存 */
const mentionedUsers = ref<{ id: string; name: string }[]>([]);
/** 打开选择器并带入当前已选，便于增删 */
function openMentionSelector() {
  mentionSelectorRef.value?.show(mentionedUsers.value);
}
/** 选择器确定：回传选中人员，统一转成字符串 id */
function onMentionConfirm(list: { id: string | number; name: string }[]) {
  mentionedUsers.value = list.map(u => ({ id: String(u.id), name: u.name }));
}
/** 输入区标签点 × 移除单个提及 */
function removeMention(id: string) {
  mentionedUsers.value = mentionedUsers.value.filter(u => u.id !== id);
}

onMounted(async () => {
  users.value = (await fetchUsers()).data;
});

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
  emit('add', {
    content: text,
    parentId: parentId || undefined,
    scope: scope.value,
    mentions: mentionedUsers.value.map(u => u.id)
  });
  content.value = '';
  mentionedUsers.value = [];
  replyingTo.value = undefined;
}

/** 切换内/外部评论：无外部权限时锁定为内部 */
function toggleScope() {
  if (!canExternal.value) return;
  scope.value = scope.value === 'INTERNAL' ? 'EXTERNAL' : 'INTERNAL';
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
          :color="scope === 'INTERNAL' ? { color: '#e8f3ff' } : { color: '#f5efe0' }"
          style="cursor: pointer"
          @click="toggleScope"
        >
          {{ scope === 'INTERNAL' ? '内部评论' : '外部评论' }}
        </NTag>
        <!-- @ 提及：打开统一人员选择器；已选人员以可关闭标签展示，点 × 移除 -->
        <NButton size="small" secondary @click="openMentionSelector">@ 提及成员</NButton>
        <NTag
          v-for="u in mentionedUsers"
          :key="u.id"
          size="small"
          closable
          :bordered="false"
          type="info"
          @close="removeMention(u.id)"
        >
          {{ u.name }}
        </NTag>
        <NButton size="small" type="primary" @click="submit()">发表</NButton>
      </NSpace>
      <!-- 人员选择器弹框：指南接入方式 ref+show()，@confirm 回传选中人员；多选不限制人数 -->
      <UserSelector ref="mentionSelectorRef" :limit="0" @confirm="onMentionConfirm" />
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
      <NSpace v-if="c.mentions && c.mentions.length" size="small" style="margin-top: 4px">
        <NTag v-for="m in c.mentions" :key="`${m.type}:${m.id}`" size="tiny" :bordered="false" type="info">
          @{{ m.type === 'USER' ? nameOf(m.id) : m.id }}
        </NTag>
      </NSpace>
      <NSpace :size="12" style="margin-top: 4px">
        <NButton v-if="allowLike" size="tiny" text type="primary" @click="emit('like', c.id)">
          点赞({{ c.likes }})
        </NButton>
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
  </div>
</template>

<style scoped>
.comment-input {
  padding: 12px;
  border: 1px solid var(--line-color);
  border-radius: 8px;
  margin-bottom: 16px;
}
.comment-item {
  padding: 10px 12px;
  border-bottom: 1px dashed var(--line-color, #ececec);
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
