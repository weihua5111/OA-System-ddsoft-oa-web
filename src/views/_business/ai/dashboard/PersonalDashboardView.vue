<script setup lang="ts">
/** 普通员工个人工作台。20261228-chenweihua：展示最近运行、可用智能体、待我审批与快捷入口。 */
import { useRouter } from 'vue-router';
import { NEmpty, NTag } from 'naive-ui';
import type { AiApproval, AiChatAgent, AiRun } from '@/types/api/ai';
import { formatNumber, statusLabel, statusTagType } from '../shared';
import { runSub, runTitle, shortTime } from './format';
import type { QuickLink } from './types';

defineProps<{
  recentRuns: AiRun[];
  agents: AiChatAgent[];
  pendingApprovals: AiApproval[];
  pendingCount: number;
  canPersonal: boolean;
  canAssistant: boolean;
  quickLinks: QuickLink[];
}>();
const emit = defineEmits<{ (e: 'quick', link: QuickLink): void }>();

defineOptions({ name: 'PersonalDashboardView' });

const router = useRouter();

function go(path?: string): void {
  if (path) router.push(path);
}
</script>

<template>
  <section class="home-grid">
    <div class="home-main">
      <section class="home-panel">
        <div class="home-panel-head">
          <h3 class="home-panel-title">最近运行</h3>
          <span class="home-panel-extra">最近 {{ recentRuns.length }} 条</span>
        </div>
        <button
          v-for="run in recentRuns"
          :key="run.id"
          type="button"
          class="row"
          :disabled="!canPersonal"
          @click="go(canPersonal ? '/ai/personal' : undefined)"
        >
          <span class="row-main">
            <strong>{{ runTitle(run) }}</strong>
            <span>{{ runSub(run) }}</span>
          </span>
          <NTag size="tiny" :type="statusTagType(run.status)" :bordered="false">
            {{ statusLabel(run.status) }}
          </NTag>
        </button>
        <div v-if="!recentRuns.length" class="row-empty">还没有对话记录，点右上角「开始对话」试试</div>
      </section>

      <section class="home-panel">
        <div class="home-panel-head">
          <h3 class="home-panel-title">可用智能体</h3>
          <span class="home-panel-extra">共 {{ agents.length }} 个</span>
        </div>
        <div v-if="agents.length" class="agent-grid">
          <button
            v-for="agent in agents"
            :key="agent.id"
            type="button"
            class="agent-card"
            :disabled="!canAssistant"
            @click="go(canAssistant ? '/ai/assistant' : undefined)"
          >
            <span class="agent-name">{{ agent.name }}</span>
            <span class="agent-desc">{{ agent.description || '暂无简介' }}</span>
          </button>
        </div>
        <NEmpty v-else :description="canAssistant ? '暂无可用智能体，请联系管理员发布' : '当前账号暂未开通智能助手'" />
      </section>
    </div>

    <aside class="home-rail">
      <section class="home-panel">
        <div class="home-panel-head">
          <h3 class="home-panel-title">今日关注</h3>
          <span class="home-panel-extra">我的待办与快捷入口</span>
        </div>

        <div class="rail-group">
          <div class="rail-group-head">
            <button type="button" class="rail-group-title" @click="go(canPersonal ? '/ai/personal' : undefined)">
              待我审批
              <span class="rail-count warning">{{ formatNumber(pendingCount) }}</span>
            </button>
            <button type="button" class="rail-link" @click="go(canPersonal ? '/ai/personal' : undefined)">
              去处理 →
            </button>
          </div>
          <button
            v-for="item in pendingApprovals.slice(0, 3)"
            :key="item.id"
            type="button"
            class="row"
            :disabled="!canPersonal"
            @click="go(canPersonal ? '/ai/personal' : undefined)"
          >
            <span class="row-main">
              <strong>{{ item.toolName || item.toolCode }}</strong>
              <span>{{ item.summary || shortTime(item.createTime) }}</span>
            </span>
            <NTag size="tiny" type="warning" :bordered="false">待审批</NTag>
          </button>
          <div v-if="!pendingApprovals.length" class="row-empty">暂无待你确认的写操作</div>
        </div>

        <div v-if="quickLinks.length" class="rail-quick">
          <button
            v-for="link in quickLinks"
            :key="link.label"
            type="button"
            class="quick-btn"
            @click="emit('quick', link)"
          >
            {{ link.label }}
          </button>
        </div>
      </section>
    </aside>
  </section>
</template>
