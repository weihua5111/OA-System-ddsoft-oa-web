<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 门禁核验-右侧栏：今日核验统计（已核验/已通过/未通过）与最近核验记录列表。
 * 依赖：NEmpty；记录数据由 access-verify/index.vue 传入，不在子组件内请求接口。
 */
import { NEmpty } from 'naive-ui';

interface RecentRecord {
  id: number;
  time: string;
  token: string;
  allow: boolean;
  reason: string;
}

defineProps<{
  records: RecentRecord[];
  passCount: number;
  denyCount: number;
}>();
</script>

<template>
  <aside class="rsv-av__side">
    <div class="rsv-av__stats">
      <div class="rsv-av__stat">
        <span>已核验</span>
        <strong>{{ records.length }}</strong>
      </div>
      <div class="rsv-av__stat is-ok">
        <span>已通过</span>
        <strong>{{ passCount }}</strong>
      </div>
      <div class="rsv-av__stat is-no">
        <span>未通过</span>
        <strong>{{ denyCount }}</strong>
      </div>
    </div>
    <section class="rsv-av__recent">
      <h2>最近核验记录</h2>
      <div v-for="r in records" :key="r.id" class="rsv-av__record" :class="r.allow ? 'is-ok' : 'is-no'">
        <span class="rsv-av__record-dot" />
        <div class="rsv-av__record-main">
          <strong>{{ r.token }}</strong>
          <span>{{ r.reason }}</span>
        </div>
        <time>{{ r.time.slice(11) }}</time>
      </div>
      <NEmpty v-if="!records.length" description="暂无核验记录" class="rsv-av__blank" />
    </section>
  </aside>
</template>

<style scoped>
.rsv-av__side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.rsv-av__stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.rsv-av__stat {
  background: var(--av-panel);
  border: 1px solid var(--av-border);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.rsv-av__stat span {
  font-size: 11px;
  color: var(--av-muted);
}
.rsv-av__stat strong {
  font-size: 24px;
  color: var(--av-text);
  font-variant-numeric: tabular-nums;
}
.rsv-av__stat.is-ok strong {
  color: var(--pv-success);
}
.rsv-av__stat.is-no strong {
  color: var(--pv-error);
}
.rsv-av__recent {
  flex: 1;
  background: var(--av-panel);
  border: 1px solid var(--av-border);
  border-radius: 14px;
  padding: 16px;
  min-height: 200px;
}
.rsv-av__recent h2 {
  margin: 0 0 12px;
  font-size: 13px;
  letter-spacing: 0.12em;
  color: var(--av-muted);
  font-weight: 600;
}
.rsv-av__record {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 0;
  border-bottom: 1px solid rgb(148 163 184 / 0.1);
}
.rsv-av__record-dot {
  width: 7px;
  height: 7px;
  margin-top: 5px;
  border-radius: 50%;
  flex: none;
  background: var(--pv-success);
}
.rsv-av__record.is-no .rsv-av__record-dot {
  background: var(--pv-error);
}
.rsv-av__record-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.rsv-av__record-main strong {
  font-size: 12.5px;
  color: var(--av-text);
  font-variant-numeric: tabular-nums;
}
.rsv-av__record-main span {
  font-size: 11.5px;
  color: var(--av-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.rsv-av__record time {
  font-size: 11px;
  color: var(--av-muted);
  font-variant-numeric: tabular-nums;
}
.rsv-av__blank {
  padding: 20px 0;
}
</style>
