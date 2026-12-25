<script setup lang="ts">
/** 管理员 AI 工作台主区与行动栏。20261228-chenweihua：左 2/3 运营图表/热门问题，右 1/3 今日关注/最近运行。 */
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NTag } from 'naive-ui';
import { useAuth } from '@/hooks/business/auth';
import type { AiApproval, AiDashboardSummary, AiHotQuestion, AiRun } from '@/types/api/ai';
import PvChart from '@/views/partner/components/PvChart.vue';
import { AI_PERMS } from '../perms';
import { formatNumber, statusLabel, statusTagType } from '../shared';
import { runSub, runTitle, shortTime } from './format';
import type { ChartDatum } from './format';
import type { QuickLink } from './types';

defineProps<{
  summary: AiDashboardSummary | null;
  trendSeries: ChartDatum[];
  trendRuns: number;
  trendFailed: number;
  modelDist: ChartDatum[];
  agentDist: ChartDatum[];
  hotTop: AiHotQuestion[];
  pendingApprovals: AiApproval[];
  failedRuns: AiRun[];
  recentRuns: AiRun[];
  creatingQuestion: string;
  crystallizingQuestion: string;
  canDraftWorkflow: boolean;
  canCrystallize: boolean;
}>();

const emit = defineEmits<{
  (e: 'draft', question: string): void;
  (e: 'crystallize', question: string): void;
}>();

defineOptions({ name: 'AdminDashboardView' });

const router = useRouter();
const { hasAuth } = useAuth();

const approvalLink = computed(() => (hasAuth(AI_PERMS.approvalList.code) ? '/ai/approval' : undefined));
const runLink = computed(() => (hasAuth(AI_PERMS.runList.code) ? '/ai/run' : undefined));

const quickLinks = computed<QuickLink[]>(() => {
  const list: QuickLink[] = [];
  const items: [string, string][] = [
    [AI_PERMS.assistantList.code, '/ai/assistant'],
    [AI_PERMS.agentList.code, '/ai/agent'],
    [AI_PERMS.knowledgeList.code, '/ai/knowledge'],
    [AI_PERMS.workflowList.code, '/ai/workflow'],
    [AI_PERMS.capabilityList.code, '/ai/capability'],
    [AI_PERMS.approvalList.code, '/ai/approval']
  ];
  const labels = ['智能助手', '智能体', '知识库', '工作流', '能力与权限', '写操作审批'];
  items.forEach(([code, path], index) => {
    if (hasAuth(code)) list.push({ label: labels[index], to: path });
  });
  return list;
});

function hotTitle(item: AiHotQuestion): string {
  const samples = item.samples?.length ? `\n相似提问：${item.samples.slice(1).join(' / ')}` : '';
  const rate = item.successRate === undefined ? '' : ` · 成功率 ${item.successRate}%`;
  const err = item.errorSummary ? `\n高频错误：${item.errorSummary}` : '';
  return `${item.question}${rate}${samples}${err}`;
}

function go(path?: string): void {
  if (path) router.push(path);
}
</script>

<template>
  <section class="home-grid">
    <div class="home-main">
      <section class="home-panel">
        <div class="home-panel-head">
          <h3 class="home-panel-title">近 30 天运行趋势</h3>
          <span class="home-panel-extra">
            累计 {{ formatNumber(trendRuns) }} 次 · 失败 {{ formatNumber(trendFailed) }} 次
          </span>
        </div>
        <PvChart v-if="trendSeries.length" type="line" :data="trendSeries" :height="240" unit=" 次" />
        <NEmpty v-else description="暂无运行数据" />
      </section>

      <div class="chart-duo">
        <section class="home-panel">
          <div class="home-panel-head">
            <h3 class="home-panel-title">模型调用分布</h3>
            <span class="home-panel-extra">近 30 天</span>
          </div>
          <PvChart v-if="modelDist.length" type="donut" :data="modelDist" :height="200" unit="次" />
          <NEmpty v-else description="暂无模型调用数据" />
        </section>
        <section class="home-panel">
          <div class="home-panel-head">
            <h3 class="home-panel-title">智能体调用分布</h3>
            <span class="home-panel-extra">近 30 天</span>
          </div>
          <PvChart v-if="agentDist.length" type="donut" :data="agentDist" :height="200" unit="次" />
          <NEmpty v-else description="暂无智能体调用数据" />
        </section>
      </div>

      <section class="home-panel">
        <div class="home-panel-head">
          <h3 class="home-panel-title">热门问题</h3>
          <span class="home-panel-extra">近 30 天 Top 5</span>
        </div>
        <div v-if="hotTop.length" class="hot-list">
          <div v-for="item in hotTop" :key="item.question" class="hot-row">
            <span class="hot-q" :title="hotTitle(item)">{{ item.question }}</span>
            <span class="hot-num">{{ formatNumber(item.count) }} 次</span>
            <span class="hot-num hot-duration">
              {{
                item.avgDurationMs ? `${item.avgDurationMs}ms` : item.lastDurationMs ? `${item.lastDurationMs}ms` : '-'
              }}
            </span>
            <div class="hot-actions">
              <NButton
                size="tiny"
                type="primary"
                secondary
                :loading="creatingQuestion === item.question"
                :disabled="!canDraftWorkflow || !!crystallizingQuestion"
                @click="emit('draft', item.question)"
              >
                生成草稿
              </NButton>
              <NButton
                v-if="canCrystallize"
                size="tiny"
                type="primary"
                :loading="crystallizingQuestion === item.question"
                :disabled="!canDraftWorkflow || !!creatingQuestion"
                @click="emit('crystallize', item.question)"
              >
                一键固化
              </NButton>
            </div>
          </div>
        </div>
        <NEmpty v-else description="暂无热门问题" />
      </section>
    </div>

    <aside class="home-rail">
      <section class="home-panel">
        <div class="home-panel-head">
          <h3 class="home-panel-title">今日关注</h3>
          <span class="home-panel-extra">按处理优先级排列</span>
        </div>

        <div class="rail-group">
          <div class="rail-group-head">
            <button type="button" class="rail-group-title" @click="go(approvalLink)">
              待审批
              <span class="rail-count warning">{{ formatNumber(summary?.pendingApprovals) }}</span>
            </button>
            <button type="button" class="rail-link" @click="go(approvalLink)">全部 →</button>
          </div>
          <button
            v-for="item in pendingApprovals.slice(0, 3)"
            :key="item.id"
            type="button"
            class="row"
            :disabled="!approvalLink"
            @click="go(approvalLink)"
          >
            <span class="row-main">
              <strong>{{ item.toolName || item.toolCode }}</strong>
              <span>{{ item.summary || shortTime(item.createTime) }}</span>
            </span>
            <NTag size="tiny" type="warning" :bordered="false">待审批</NTag>
          </button>
          <div v-if="!pendingApprovals.length" class="row-empty">
            {{ approvalLink ? '暂无待审批事项' : '当前账号无审批明细查看权限' }}
          </div>
        </div>

        <div class="rail-group">
          <div class="rail-group-head">
            <button type="button" class="rail-group-title" @click="go(runLink)">
              今日失败运行
              <span class="rail-count danger">{{ formatNumber(summary?.todayFailed) }}</span>
            </button>
            <button type="button" class="rail-link" @click="go(runLink)">排查 →</button>
          </div>
          <button
            v-for="run in failedRuns.slice(0, 3)"
            :key="run.id"
            type="button"
            class="row"
            :disabled="!runLink"
            @click="go(runLink)"
          >
            <span class="row-main">
              <strong>{{ runTitle(run) }}</strong>
              <span>{{ run.errorMessage || runSub(run) }}</span>
            </span>
            <NTag size="tiny" type="error" :bordered="false">失败</NTag>
          </button>
          <div v-if="!failedRuns.length" class="row-empty">
            {{ runLink ? '暂无失败运行' : '当前账号无运行记录查看权限' }}
          </div>
        </div>

        <div v-if="quickLinks.length" class="rail-quick">
          <button v-for="link in quickLinks" :key="link.label" type="button" class="quick-btn" @click="go(link.to)">
            {{ link.label }}
          </button>
        </div>
      </section>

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
          :disabled="!runLink"
          @click="go(runLink)"
        >
          <span class="row-main">
            <strong>{{ runTitle(run) }}</strong>
            <span>{{ runSub(run) }}</span>
          </span>
          <NTag size="tiny" :type="statusTagType(run.status)" :bordered="false">
            {{ statusLabel(run.status) }}
          </NTag>
        </button>
        <div v-if="!recentRuns.length" class="row-empty">
          {{ runLink ? '暂无运行记录' : '当前账号无运行记录查看权限' }}
        </div>
      </section>
    </aside>
  </section>
</template>
