<script setup lang="ts">
/**
 * 20261228-chenweihua
 * 周期预约提交结果卡：成功/部分跳过概览 + 跳过明细 + 前往我的预约/继续规划/返回广场。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import RsvIcon from '../components/RsvIcon.vue';

const props = defineProps<{
  result: Api.Reservation.RecurringSubmitResult;
}>();

const emit = defineEmits<{
  (e: 'my'): void;
  (e: 'again'): void;
  (e: 'plaza'): void;
}>();

const okCount = computed(() => props.result.childOrderIds.length);
const skipped = computed(() => props.result.skipped ?? []);
const partial = computed(() => skipped.value.length > 0);
</script>

<template>
  <section class="rsv-panel result" :class="{ 'is-partial': partial }">
    <div class="result__body">
      <span class="result__ico" aria-hidden="true">
        <RsvIcon :name="partial ? 'warn' : 'check'" :size="30" />
      </span>
      <h2 class="result__title">{{ partial ? '周期预约部分生成' : '周期预约提交成功' }}</h2>
      <p class="result__sub">
        成功生成 {{ okCount }} 期
        <template v-if="partial">，跳过 {{ skipped.length }} 期</template>
      </p>

      <div class="result__stats">
        <span class="rsv-chip rsv-chip--success">成功 {{ okCount }} 期</span>
        <span v-if="partial" class="rsv-chip rsv-chip--warning">跳过 {{ skipped.length }} 期</span>
        <span v-if="result.parentOrderId" class="rsv-chip">周期单 {{ result.parentOrderId }}</span>
      </div>

      <ul v-if="partial" class="result__skipped">
        <li v-for="s in skipped" :key="s.date + s.reason">
          <strong>{{ s.date }}</strong>
          <span>{{ s.reason }}</span>
        </li>
      </ul>

      <div class="result__actions">
        <NButton type="primary" @click="emit('my')">前往我的预约</NButton>
        <NButton secondary @click="emit('again')">继续规划</NButton>
        <NButton secondary @click="emit('plaza')">返回广场</NButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.result__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 36px 18px;
  text-align: center;
}
.result__ico {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 60px;
  height: 60px;
  border-radius: 50%;
  color: var(--pv-success);
  background: var(--pv-success-soft);
}
.result.is-partial .result__ico {
  color: var(--pv-warning);
  background: var(--pv-warning-soft);
}
.result__title {
  margin: 6px 0 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--pv-text);
}
.result__sub {
  margin: 0;
  font-size: 12.5px;
  color: var(--pv-muted);
}
.result__stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  margin-top: 4px;
}
.result__skipped {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
  width: min(460px, 100%);
}
.result__skipped li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 7px 12px;
  border-radius: var(--pv-radius);
  background: var(--pv-warning-soft);
  font-size: 12px;
  color: var(--pv-text-2);
  text-align: left;
}
.result__skipped strong {
  font-variant-numeric: tabular-nums;
  color: var(--pv-warning);
}
.result__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
  margin-top: 12px;
}
</style>
