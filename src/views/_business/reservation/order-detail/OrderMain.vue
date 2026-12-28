<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 订单详情主栏：申请表单快照 / 服务表单快照 / 履约信息 / 流转时间轴。
 * 只读展示，数据全部来自 fetchOrderDetail 返回的 detail。
 */
import { NTimeline, NTimelineItem } from 'naive-ui';
import { usePortalText } from '@/hooks/reservation';
import DynamicForm from '../components/DynamicForm.vue';
import RsvIcon from '../components/RsvIcon.vue';
import { shortTime } from '../shared/meta';

defineProps<{
  detail: Api.Reservation.OrderDetail;
  orderId: string;
}>();

const { t } = usePortalText();
</script>

<template>
  <div class="rsv-od__main">
    <!-- 表单快照：只读渲染，后台改模板不影响存量单 -->
    <section v-if="detail.applyFormSnapshot" class="rsv-panel">
      <header class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="file" :size="15" />
          {{ t('nav', 'f_form') }}
        </span>
      </header>
      <div class="rsv-panel__body">
        <DynamicForm
          :rules="detail.applyFormSnapshot.rules"
          :initial-values="detail.applyFormSnapshot.values"
          read-only
          :form-id="`rsv-snap-${orderId}`"
        />
      </div>
    </section>

    <section v-if="detail.serviceFormSnapshot" class="rsv-panel">
      <header class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="file" :size="15" />
          {{ t('nav', 'service_form') }}
        </span>
      </header>
      <div class="rsv-panel__body">
        <DynamicForm
          :rules="detail.serviceFormSnapshot.rules"
          :initial-values="detail.serviceFormSnapshot.values"
          read-only
          :form-id="`rsv-svc-${orderId}`"
        />
      </div>
    </section>

    <!-- 履约信息：实际开始/结束时间与备注 -->
    <section v-if="detail.fulfill" class="rsv-panel">
      <header class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="check" :size="15" />
          履约信息
        </span>
      </header>
      <div class="rsv-panel__body">
        <dl class="rsv-od__kv">
          <div>
            <dt>实际开始</dt>
            <dd>{{ shortTime(detail.fulfill.actualStartAt) }}</dd>
          </div>
          <div>
            <dt>实际结束</dt>
            <dd>{{ shortTime(detail.fulfill.actualEndAt) }}</dd>
          </div>
          <div class="rsv-od__kv-wide">
            <dt>履约备注</dt>
            <dd>{{ detail.fulfill.remark || '--' }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="rsv-panel">
      <header class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="clock" :size="15" />
          {{ t('nav', 'f_trace') }}
        </span>
      </header>
      <div class="rsv-panel__body">
        <NTimeline>
          <NTimelineItem
            v-for="(tr, i) in detail.traces"
            :key="i"
            type="info"
            :title="tr.statusLabel"
            :time="`${tr.time} ${tr.operator}`"
          >
            <span v-if="tr.remark" class="rsv-od__trace-remark">{{ tr.remark }}</span>
          </NTimelineItem>
        </NTimeline>
      </div>
    </section>
  </div>
</template>

<style scoped>
.rsv-od__main {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.rsv-od__kv {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
  margin: 0;
}
.rsv-od__kv > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.rsv-od__kv-wide {
  grid-column: 1 / -1;
}
.rsv-od__kv dt {
  font-size: 11.5px;
  color: var(--pv-faint);
}
.rsv-od__kv dd {
  margin: 0;
  font-size: 13px;
  color: var(--pv-text-2);
  word-break: break-word;
  font-variant-numeric: tabular-nums;
}
.rsv-od__trace-remark {
  font-size: 12px;
  color: var(--pv-muted);
}
@media (max-width: 640px) {
  .rsv-od__kv {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
