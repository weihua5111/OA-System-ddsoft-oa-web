<script setup lang="ts">
/**
 * 风险监控（§6.5.6）
 * 逾期 / 进度滞后 / 长期未更新 / 阻塞 统计；风险任务一键督办
 */

import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NCard, NEmpty, NGi, NGrid, NSpace, NStatistic, NTag, NText, useMessage } from 'naive-ui';
import { fetchRiskEvents, fetchTaskDetail, handleRisk, urgeTask } from '@/service/api/collab-task';
import { useCollabTaskStore } from '@/store/modules/collab-task';
import { useAuth } from '@/hooks/business/auth';
import { TASK_PERMS } from '@/views/collab-task/perms';
import type { RiskEvent } from '@/types/api/collab-task';
import { RISK_TYPE_LABEL } from '@/types/api/collab-task';

defineOptions({ name: 'CollabTaskMonitorRisk' });

const router = useRouter();
const store = useCollabTaskStore();
const message = useMessage();
const { hasAuth } = useAuth();
const risks = ref<RiskEvent[]>([]);

async function load() {
  risks.value = (await fetchRiskEvents()).data;
}
onMounted(load);
watch(() => store.version, load);

const byType = computed(() => {
  const map: Record<string, number> = {};
  risks.value.forEach(r => (map[r.type] = (map[r.type] || 0) + 1));
  return map;
});

async function onUrge(r: RiskEvent) {
  await urgeTask(r.taskId);
  message.success('督办消息已发送');
}

async function onHandle(r: RiskEvent) {
  await handleRisk(r.id);
  message.success('已标记处理');
  load();
}

async function jump(r: RiskEvent) {
  const t = await fetchTaskDetail(r.taskId).catch(() => null);
  if (t) store.visit(t.data);
  router.push({ name: 'collab-task_report_detail', params: { id: r.taskId } });
}

const typeColor: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
  OVERDUE: 'error',
  LAGGING: 'warning',
  STALE: 'warning',
  BLOCKED: 'error'
};
</script>

<template>
  <div style="display: flex; flex-direction: column; gap: 12px">
    <NGrid :cols="5" :x-gap="12">
      <NGi>
        <NCard size="small"><NStatistic label="风险总数" :value="risks.length" /></NCard>
      </NGi>
      <NGi>
        <NCard size="small"><NStatistic label="逾期" :value="byType['OVERDUE'] || 0" /></NCard>
      </NGi>
      <NGi>
        <NCard size="small"><NStatistic label="进度滞后" :value="byType['LAGGING'] || 0" /></NCard>
      </NGi>
      <NGi>
        <NCard size="small"><NStatistic label="长期未更新" :value="byType['STALE'] || 0" /></NCard>
      </NGi>
      <NGi>
        <NCard size="small"><NStatistic label="阻塞" :value="byType['BLOCKED'] || 0" /></NCard>
      </NGi>
    </NGrid>

    <NCard size="small" :bordered="true" title="风险任务清单">
      <NEmpty v-if="!risks.length" description="暂无风险任务，继续保持" />
      <div
        v-for="r in risks"
        :key="r.id"
        style="display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px dashed var(--line-color, #f0f0f0)"
      >
        <NTag :type="typeColor[r.type]" size="small" :bordered="false">{{ RISK_TYPE_LABEL[r.type] }}</NTag>
        <NTag size="small" :bordered="false" :type="r.level === 'ERROR' ? 'error' : 'warning'">
          {{ r.level === 'ERROR' ? '严重' : '提示' }}
        </NTag>
        <NText depth="2" ellipsis style="max-width: 380px; cursor: pointer" @click="jump(r)">{{ r.message }}</NText>
        <NText depth="3" style="font-size: 12px">{{ r.createTime }}</NText>
        <span style="margin-left: auto">
          <NButton v-if="hasAuth(TASK_PERMS.riskUrge.code)" size="tiny" type="error" text @click="onUrge(r)">一键督办</NButton>
          <NButton v-if="!r.handled" size="tiny" type="primary" text style="margin-left: 10px" @click="onHandle(r)">
            标记处理
          </NButton>
          <NTag v-else size="tiny" type="success" :bordered="false" style="margin-left: 10px">已处理</NTag>
        </span>
      </div>
    </NCard>
  </div>
</template>
