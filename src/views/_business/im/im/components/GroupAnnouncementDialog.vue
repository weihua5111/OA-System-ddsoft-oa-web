<script setup lang="ts">
/**
 * FlowEngine IM 群公告管理弹窗
 * 功能：查看/发布/删除群公告
 * @author chenweihua
 */
import { computed, ref } from 'vue';
import { NButton, NCard, NEmpty, NInput, NModal, NPopconfirm, NScrollbar, NSpace, useMessage } from 'naive-ui';
import type { FlatResponseData } from '@sa/axios';
import { request } from '@/service/request';
import { getLocale } from '@/utils/format';
import { extractList, isOk } from '@/utils/response';
import { getCurrentUserId } from '../utils/user-cache';

// flat 响应失败时后端消息位于 error.response.data，兼容旧代码直接读 msg/message 的形态
function getFlatErrorMessage(res: unknown, fallback: string): string {
  const flat = res as FlatResponseData<unknown, unknown> | null | undefined;
  const respData = flat?.error?.response?.data as { msg?: string; message?: string } | undefined;
  return respData?.msg || respData?.message || flat?.error?.message || fallback;
}

interface Announcement {
  id: string;
  groupId: string;
  content: string;
  publisherId: string;
  publisherName: string;
  publishTime: string;
}

const message = useMessage();

const visible = ref(false);
const groupId = ref('');
const groupName = ref('');
const announcements = ref<Announcement[]>([]);
const loading = ref(false);
const showPublish = ref(false);
const newContent = ref('');
const publishing = ref(false);

const currentUserId = computed(() => getCurrentUserId());
const myPosition = ref('3');

async function open(gid: string, gname: string, position: string = '3') {
  groupId.value = gid;
  groupName.value = gname;
  myPosition.value = position;
  visible.value = true;
  showPublish.value = false;
  newContent.value = '';
  await fetchList();
}

async function fetchList() {
  loading.value = true;
  try {
    const res = await request({
      url: '/fe/im/announcement/list',
      method: 'get',
      params: { groupId: groupId.value }
    });
    if (isOk(res)) {
      announcements.value = extractList(res);
    }
  } finally {
    loading.value = false;
  }
}

async function handlePublish() {
  if (!newContent.value.trim()) {
    message.warning('公告内容不能为空');
    return;
  }
  publishing.value = true;
  try {
    const res = await request({
      url: '/fe/im/announcement/publish',
      method: 'post',
      params: { groupId: groupId.value, content: newContent.value.trim() }
    });
    if (isOk(res)) {
      message.success('发布成功');
      newContent.value = '';
      showPublish.value = false;
      await fetchList();
    } else {
      message.error(getFlatErrorMessage(res, '发布失败'));
    }
  } finally {
    publishing.value = false;
  }
}

async function handleDelete(id: string) {
  try {
    const res = await request({
      url: '/fe/im/announcement/delete',
      method: 'delete',
      params: { id }
    });
    if (isOk(res)) {
      message.success('删除成功');
      await fetchList();
    } else {
      message.error(getFlatErrorMessage(res, '删除失败'));
    }
  } catch {
    message.error('删除失败');
  }
}

function formatTime(time: string) {
  if (!time) return '';
  return new Date(time).toLocaleString(getLocale());
}

const isAdmin = computed(() => myPosition.value === '1' || myPosition.value === '2');

defineExpose({ open });
</script>

<template>
  <NModal v-model:show="visible" preset="card" :title="`${groupName} - 群公告`" style="width: 600px">
    <NSpace vertical :size="16">
      <div v-if="isAdmin" style="text-align: right">
        <NButton v-if="!showPublish" type="primary" @click="showPublish = true">发布公告</NButton>
        <NButton v-else @click="showPublish = false">取消</NButton>
      </div>

      <div v-if="showPublish" style="padding: 12px; background: var(--hover-bg-color); border-radius: 4px">
        <NInput
          v-model:value="newContent"
          type="textarea"
          placeholder="输入公告内容..."
          :rows="4"
          :maxlength="500"
          show-count
        />
        <div style="margin-top: 8px; text-align: right">
          <NButton type="primary" :loading="publishing" @click="handlePublish">发布</NButton>
        </div>
      </div>

      <NScrollbar style="max-height: 400px">
        <NSpace v-if="announcements.length" vertical :size="12">
          <div
            v-for="item in announcements"
            :key="item.id"
            style="
              padding: 12px;
              background: rgb(var(--container-bg-color));
              border: 1px solid var(--line-color);
              border-radius: 4px;
            "
          >
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px">
              <span style="font-size: 12px; color: var(--text-3)">
                {{ item.publisherName }} · {{ formatTime(item.publishTime) }}
              </span>
              <NPopconfirm v-if="isAdmin || item.publisherId === currentUserId" @positive-click="handleDelete(item.id)">
                <template #trigger>
                  <NButton text type="error" size="small">删除</NButton>
                </template>
                确认删除此公告？
              </NPopconfirm>
            </div>
            <div style="white-space: pre-wrap; word-break: break-word">{{ item.content }}</div>
          </div>
        </NSpace>
        <NEmpty v-else description="暂无公告" style="padding: 40px 0" />
      </NScrollbar>
    </NSpace>
  </NModal>
</template>
