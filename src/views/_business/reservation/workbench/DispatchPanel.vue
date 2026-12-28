<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 调度工作台-派单侧栏：候选受约人列表（匹配原因/今日负载/评分）、手动派单、自动派单与转派表单。
 * 依赖：RsvIcon、shortTime；派单/转派接口调用与面板状态集中在 workbench/index.vue，本组件只回传动作。
 */
import { NButton, NInput, NSpin, NText } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';
import { shortTime } from '../shared/meta';

defineProps<{
  panelOrder: Api.Reservation.Order;
  candidates: Api.Reservation.DispatchCandidate[];
  panelLoading: boolean;
  dispatching: boolean;
  autoLoading: boolean;
  transferLoading: boolean;
  transferTarget: string;
  transferReason: string;
  showTransfer: boolean;
}>();

const emit = defineEmits<{
  (e: 'close'): void;
  (e: 'dispatchTo', userId: string): void;
  (e: 'auto'): void;
  (e: 'toggleTransfer'): void;
  (e: 'changeTransferTarget', v: string): void;
  (e: 'changeTransferReason', v: string): void;
  (e: 'confirmTransfer'): void;
}>();

const { t } = usePortalText();
</script>

<template>
  <aside class="rsv-panel rsv-wb__panel">
    <div class="rsv-panel__head">
      <span class="rsv-panel__title rsv-wb__panel-title">{{ panelOrder.orderNo }}</span>
      <NButton quaternary circle size="tiny" @click="emit('close')">×</NButton>
    </div>
    <div class="rsv-panel__body">
      <div class="rsv-wb__panel-meta">
        <strong>{{ panelOrder.serviceName }}</strong>
        <span>{{ panelOrder.applicantName || '--' }} · 预约 {{ shortTime(panelOrder.slotTime) }}</span>
      </div>
      <NSpin v-if="panelLoading" class="rsv-wb__loading" />
      <template v-else>
        <div class="rsv-wb__panel-tip">
          <RsvIcon name="route" :size="14" />
          候选受约人（按匹配度排序）
        </div>
        <div v-for="c in candidates" :key="c.userId" class="rsv-wb__cand">
          <div class="rsv-wb__cand-main">
            <strong>{{ c.userName }}</strong>
            <NText type="info" depth="2" class="rsv-wb__reason">{{ c.matchReason }}</NText>
            <span v-if="c.tags?.length" class="rsv-wb__tags">
              <i v-for="tag in c.tags" :key="tag">{{ tag }}</i>
            </span>
          </div>
          <div class="rsv-wb__cand-side">
            <NText depth="3" class="rsv-wb__load">今日 {{ c.loadToday }} 单</NText>
            <NText v-if="c.score !== undefined" depth="3" class="rsv-wb__load">评分 {{ c.score }}</NText>
          </div>
          <NButton
            size="tiny"
            secondary
            type="primary"
            :loading="dispatching"
            :disabled="dispatching"
            @click="emit('dispatchTo', c.userId)"
          >
            {{ t('action', 'dispatch') }}
          </NButton>
        </div>
        <p v-if="!candidates.length" class="rsv-wb__no-cand">暂无匹配候选，可转派或自动进入抢单池</p>
        <NButton
          class="rsv-wb__auto"
          dashed
          block
          size="tiny"
          type="primary"
          :loading="autoLoading"
          :disabled="autoLoading || dispatching"
          @click="emit('auto')"
        >
          <template #icon><RsvIcon name="zap" :size="14" /></template>
          自动派单
        </NButton>
        <NButton dashed block size="tiny" class="rsv-wb__transfer-btn" @click="emit('toggleTransfer')">
          {{ t('action', 'transfer') }}
        </NButton>
        <div v-if="showTransfer" class="rsv-wb__transfer">
          <NInput
            :value="transferTarget"
            :placeholder="t('nav', 'f_user_id')"
            size="small"
            @update:value="(v: string) => emit('changeTransferTarget', v)"
          />
          <NInput
            :value="transferReason"
            :placeholder="t('action', 'reason')"
            size="small"
            @update:value="(v: string) => emit('changeTransferReason', v)"
          />
          <NButton
            type="primary"
            size="small"
            :loading="transferLoading"
            :disabled="transferLoading"
            @click="emit('confirmTransfer')"
          >
            {{ t('action', 'confirm') }}
          </NButton>
        </div>
      </template>
    </div>
  </aside>
</template>

<style scoped>
.rsv-wb__panel {
  width: 340px;
  flex: none;
  position: sticky;
  top: 12px;
}
.rsv-wb__panel-title {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.rsv-wb__panel-meta {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding-bottom: 10px;
  margin-bottom: 10px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-wb__panel-meta strong {
  font-size: 13.5px;
  color: var(--pv-text);
}
.rsv-wb__loading {
  display: block;
  padding: 24px 0;
}
.rsv-wb__panel-tip {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-wb__cand {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px solid var(--pv-border-soft);
}
.rsv-wb__cand-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-wb__cand-main strong {
  font-size: 13px;
  color: var(--pv-text);
}
.rsv-wb__reason {
  font-size: 12px;
}
.rsv-wb__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 2px;
}
.rsv-wb__tags i {
  padding: 0 5px;
  border-radius: 4px;
  font-style: normal;
  font-size: 10.5px;
  color: var(--pv-muted);
  background: var(--pv-fill);
}
.rsv-wb__cand-side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}
.rsv-wb__load {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.rsv-wb__no-cand {
  margin: 4px 0 10px;
  font-size: 12px;
  color: var(--pv-muted);
}
.rsv-wb__auto {
  margin-top: 10px;
}
.rsv-wb__transfer-btn {
  margin-top: 8px;
}
.rsv-wb__transfer {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 10px;
}
@media (max-width: 960px) {
  .rsv-wb__panel {
    width: 100%;
    position: static;
  }
}
</style>
