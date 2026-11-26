<script setup lang="ts">
// 20261127-chenweihua：变更详情抽屉——影响分析五项只读展示 + 决议信息 + 实施任务关联。
import { ref, watch } from 'vue';
import dayjs from 'dayjs';
import { pmChangeApi, pmTaskApi } from '@/service/api/pm';
import type { PmChange } from '@/types/api/pm';
import { pmSettle } from '../../../components/pm-data';
import { CHANGE_STATUS_OPTIONS, cnOf } from './riskShared';

const props = defineProps<{ show: boolean; changeId: string | null }>();
const emit = defineEmits<{ (e: 'update:show', v: boolean): void }>();

const loading = ref(false);
const loadFailed = ref(false);
const detail = ref<PmChange | null>(null);
const taskTitle = ref('');

function fmtTime(v?: string | null): string {
  return v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '—';
}

async function loadTaskTitle(taskId: string) {
  taskTitle.value = '';
  const res = await pmSettle(() => pmTaskApi.detail(taskId));
  if (res.ok) {
    const t = res.data as { title?: string; taskCode?: string } | null;
    taskTitle.value = t ? `${t.taskCode ? `${t.taskCode} ` : ''}${t.title ?? ''}` : '';
  }
}

async function load() {
  if (!props.changeId) return;
  loading.value = true;
  loadFailed.value = false;
  detail.value = null;
  const res = await pmSettle(() => pmChangeApi.detail(String(props.changeId)));
  loading.value = false;
  if (!res.ok) {
    loadFailed.value = true;
    return;
  }
  detail.value = res.data;
  if (res.data?.implementTaskId) {
    loadTaskTitle(String(res.data.implementTaskId));
  }
}

watch(
  () => props.show,
  v => {
    if (v) load();
  }
);
</script>

<template>
  <NDrawer :show="show" :width="560" @update:show="v => emit('update:show', v)">
    <NDrawerContent title="变更详情" closable>
      <NSpin :show="loading">
        <div class="drawer-body">
          <NResult v-if="loadFailed" status="error" title="变更详情加载失败" description="网络或服务异常，请重试">
            <template #footer>
              <NButton @click="load">重试</NButton>
            </template>
          </NResult>
          <template v-else-if="detail">
            <div class="section-title">基本信息</div>
            <NDescriptions :column="1" label-placement="left" size="small" class="desc-block">
              <NDescriptionsItem label="编号">{{ detail.changeCode || '—' }}</NDescriptionsItem>
              <NDescriptionsItem label="标题">{{ detail.title }}</NDescriptionsItem>
              <NDescriptionsItem label="来源">{{ detail.source || '—' }}</NDescriptionsItem>
              <NDescriptionsItem label="状态">{{ cnOf(CHANGE_STATUS_OPTIONS, detail.status) }}</NDescriptionsItem>
              <NDescriptionsItem label="描述">{{ detail.description || '—' }}</NDescriptionsItem>
              <NDescriptionsItem label="理由">{{ detail.reason || '—' }}</NDescriptionsItem>
            </NDescriptions>

            <div class="section-title">影响分析</div>
            <NDescriptions :column="1" label-placement="left" size="small" bordered class="desc-block">
              <NDescriptionsItem label="影响范围">{{ detail.impactScope || '—' }}</NDescriptionsItem>
              <NDescriptionsItem label="工期影响">
                {{ detail.impactDays != null ? `${detail.impactDays} 天` : '—' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="成本影响">
                {{ detail.impactCost != null ? `${detail.impactCost} 元` : '—' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="资源影响">{{ detail.impactResource || '—' }}</NDescriptionsItem>
              <NDescriptionsItem label="新增风险">{{ detail.impactRisk || '—' }}</NDescriptionsItem>
            </NDescriptions>

            <div class="section-title">决议</div>
            <NDescriptions :column="1" label-placement="left" size="small" class="desc-block">
              <NDescriptionsItem label="决议人">{{ detail.decidedName || '—' }}</NDescriptionsItem>
              <NDescriptionsItem label="决议时间">{{ fmtTime(detail.decidedAt) }}</NDescriptionsItem>
              <NDescriptionsItem label="决议意见">{{ detail.decisionNote || '—' }}</NDescriptionsItem>
            </NDescriptions>

            <div class="section-title">关联</div>
            <NDescriptions :column="1" label-placement="left" size="small" class="desc-block">
              <NDescriptionsItem label="实施任务">
                {{ detail.implementTaskId ? taskTitle || `任务 ${detail.implementTaskId}` : '—' }}
              </NDescriptionsItem>
              <NDescriptionsItem label="关联基线">
                {{ detail.baselineId ? `基线 ${detail.baselineId}（已重设留痕）` : '—' }}
              </NDescriptionsItem>
            </NDescriptions>
          </template>
          <NEmpty v-else-if="!loading" description="暂无详情" />
        </div>
      </NSpin>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.drawer-body {
  min-height: 200px;
}
.section-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-2);
  padding-bottom: 6px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--line-color);
}
.desc-block {
  margin-bottom: 20px;
}
</style>
