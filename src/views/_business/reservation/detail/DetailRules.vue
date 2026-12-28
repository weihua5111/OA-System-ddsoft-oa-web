<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 服务详情规则摘要侧栏：只读 ServiceRuntimeConfig 真实字段，不臆造服务承诺。
 */
import { computed } from 'vue';
import { usePortalText } from '@/hooks/reservation';
import RsvIcon from '../components/RsvIcon.vue';
import { CHECKIN_MODE_LABEL, CREDENTIAL_LABEL, NEED_FLAG_LABEL } from '../shared/meta';

const props = defineProps<{
  config: Api.Reservation.ServiceRuntimeConfig | null;
}>();

const { t } = usePortalText();
const PRIO_LABEL: Record<string, string> = { low: '低', normal: '常规', high: '高', urgent: '紧急' };

const activeFlags = computed(() => {
  const c = props.config;
  if (!c) return [];
  return NEED_FLAG_LABEL.filter(f => c[f.key] === true);
});
const credentialLabel = computed(() => {
  const c = props.config;
  if (!c) return '';
  if (!c.credentialType) return '未配置凭证';
  return CREDENTIAL_LABEL[c.credentialType] ?? c.credentialType;
});
const checkinLabel = computed(() => {
  const c = props.config;
  return c ? (CHECKIN_MODE_LABEL[c.checkinMode] ?? c.checkinMode) : '';
});
const rescheduleText = computed(() => {
  const c = props.config;
  if (!c) return '';
  if (!c.allowReschedule) return '不支持改期';
  const parts: string[] = [];
  if (c.rescheduleDeadlineMin > 0) parts.push(`开始前 ${c.rescheduleDeadlineMin} 分钟截止`);
  if (c.rescheduleLimit > 0) parts.push(`最多 ${c.rescheduleLimit} 次`);
  return parts.length ? `支持改期（${parts.join('，')}）` : '支持改期';
});
const slaItems = computed(() => {
  const sla = props.config?.sla;
  if (!sla) return [];
  const list: Array<{ label: string; value: string }> = [];
  if (typeof sla.firstResponseMin === 'number') list.push({ label: '首次响应', value: `${sla.firstResponseMin} 分钟` });
  if (typeof sla.resolveMin === 'number') list.push({ label: '处理时限', value: `${sla.resolveMin} 分钟` });
  if (sla.prio) list.push({ label: '优先级', value: PRIO_LABEL[sla.prio] ?? sla.prio });
  if (sla.clockType) list.push({ label: '计时方式', value: sla.clockType === 'dual' ? '双时钟' : '单时钟' });
  return list;
});
</script>

<template>
  <aside class="side">
    <section class="rsv-panel">
      <div class="rsv-panel__head">
        <span class="rsv-panel__title">
          <RsvIcon name="shield" :size="16" />
          服务规则摘要
        </span>
      </div>
      <div class="rsv-panel__body rules">
        <template v-if="config">
          <div class="rule">
            <span class="rule__label">流程节点</span>
            <div class="rule__chips">
              <span v-for="f in activeFlags" :key="f.key" class="rsv-chip rsv-chip--primary">{{ f.label }}</span>
              <span v-if="!activeFlags.length" class="rsv-chip">未启用额外流程节点</span>
            </div>
          </div>
          <div class="rule">
            <span class="rule__label">凭证类型</span>
            <span class="rule__value">
              {{ credentialLabel }}
              <em v-if="config.autoIssueCredential">（自动签发）</em>
            </span>
          </div>
          <div class="rule">
            <span class="rule__label">签到方式</span>
            <span class="rule__value">{{ checkinLabel }}</span>
          </div>
          <div class="rule">
            <span class="rule__label">改期规则</span>
            <span class="rule__value">{{ rescheduleText }}</span>
          </div>
          <div v-if="slaItems.length" class="rule">
            <span class="rule__label">SLA 时限</span>
            <div class="rule__chips">
              <span v-for="it in slaItems" :key="it.label" class="rsv-chip">{{ it.label }} · {{ it.value }}</span>
            </div>
          </div>
        </template>
        <p v-else class="rules__empty">服务规则加载中…</p>
      </div>
    </section>
    <section class="rsv-panel">
      <div class="rsv-panel__body tip">
        <p>
          <RsvIcon name="info" :size="15" />
          选择资源与时段后点击「{{ t('action', 'book') }}」，可把所选内容一并带入下单页。
        </p>
      </div>
    </section>
  </aside>
</template>

<style scoped>
.side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.rules {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.rule {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.rule__label {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--pv-muted);
}
.rule__value {
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--pv-text);
}
.rule__value em {
  font-style: normal;
  color: var(--pv-muted);
}
.rule__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.rules__empty {
  margin: 0;
  font-size: 12.5px;
  color: var(--pv-muted);
}
.tip p {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
.tip svg {
  flex: none;
  margin-top: 2px;
}
</style>
