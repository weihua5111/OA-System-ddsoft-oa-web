<script setup lang="ts">
/**
 * 个人空间-我的助手与会话。20261228-chenweihua：展示可用员工助手和我的历史会话，一键回到助手页继续对话。
 */
import { h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NEmpty, NGi, NGrid, NTag, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { fetchChatAgents, fetchConversations } from '@/service/api/ai';
import type { AiChatAgent, AiConversation } from '@/types/api/ai';
import { errText, fmtTime } from '../shared';

defineOptions({ name: 'AiPersonalConversations' });

const router = useRouter();
const message = useMessage();
const loading = ref(false);
const agents = ref<AiChatAgent[]>([]);
const conversations = ref<AiConversation[]>([]);

function openConversation(row: AiConversation): void {
  router.push({
    path: '/ai/assistant',
    query: { conversationId: row.id, ...(row.agentId ? { agentId: row.agentId } : {}) }
  });
}

function startChat(agentId?: string): void {
  router.push({ path: '/ai/assistant', query: agentId ? { agentId } : {} });
}

const columns: DataTableColumns<AiConversation> = [
  {
    title: '会话标题',
    key: 'title',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row => row.title || '未命名会话'
  },
  {
    title: '状态',
    key: 'pinned',
    width: 80,
    render: row => (row.pinned ? h(NTag, { size: 'small', type: 'warning', round: true }, () => '置顶') : '-')
  },
  {
    title: '最近消息',
    key: 'lastMessageTime',
    width: 170,
    render: row => fmtTime(row.lastMessageTime || row.createTime)
  },
  { title: '创建时间', key: 'createTime', width: 170, render: row => fmtTime(row.createTime) },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
    render: row =>
      h(NButton, { text: true, size: 'small', type: 'primary', onClick: () => openConversation(row) }, () => '继续对话')
  }
];

async function load(): Promise<void> {
  loading.value = true;
  try {
    const [agentList, convList] = await Promise.all([fetchChatAgents(), fetchConversations()]);
    agents.value = agentList || [];
    conversations.value = convList || [];
  } catch (e) {
    message.error(errText(e));
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="conv-wrap">
    <div class="filter-bar">
      <span class="tab-hint">这里汇总你可用的助手和最近会话，点击即可回到智能助手继续处理</span>
      <NButton size="small" type="primary" secondary @click="startChat()">新建对话</NButton>
    </div>

    <template v-if="agents.length">
      <div class="conv-section-title">我的助手</div>
      <NGrid cols="1 s:2 m:3" responsive="screen" item-responsive :x-gap="12" :y-gap="12">
        <NGi v-for="agent in agents" :key="agent.id" span="1">
          <NCard size="small" :bordered="true">
            <div class="agent-name">{{ agent.name }}</div>
            <div class="agent-desc">{{ agent.description || '暂无描述' }}</div>
            <div class="agent-foot">
              <NTag size="small" round>{{ agent.category || '助手' }}</NTag>
              <NButton size="small" type="primary" @click="startChat(agent.id)">开始对话</NButton>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </template>

    <div class="conv-section-title">我的会话</div>
    <NDataTable
      :columns="columns"
      :data="conversations"
      :loading="loading"
      :row-key="row => row.id"
      :scroll-x="760"
      size="small"
    >
      <template #empty>
        <NEmpty description="暂无会话，点击右上角「新建对话」开始" />
      </template>
    </NDataTable>
  </div>
</template>

<style scoped>
.conv-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.tab-hint {
  font-size: 12px;
  opacity: 0.65;
}
.conv-section-title {
  margin-top: 8px;
  font-size: 13px;
  font-weight: 600;
}
.agent-name {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 4px;
}
.agent-desc {
  font-size: 12px;
  opacity: 0.65;
  min-height: 34px;
  line-height: 1.5;
}
.agent-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
}
</style>
