<script setup lang="ts">
// 20261116-chenweihua：绩效任务详情弹窗（P3 Task 8 子组件，主页面 ≤500 行拆分）。只读指标明细
// （指标名/目标/实际/得分/权重）+加权得分（weightedScore）/自评/上级评+OKR 完成度演示投影与跳转 /okr。
// 可见性门由父页面 openDetail 承担（canSeeTask），本组件按 taskId 只读投影渲染；OKR 投影口径与父页面
// okrProgressOf 一致（同引用同值，演示态不臆造真实接口，真实口径待后端 flowengine-okr 读接口替换）。
// 依赖：demo/store（只读投影）、demo/logic-talent（weightedScore）。被依赖：performance/task.vue。
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { hdb } from '../../demo/store';
import { weightedScore } from '../../demo/logic-talent';

const props = defineProps<{ taskId: string | null }>();
const emit = defineEmits<{ (e: 'close'): void }>();

const router = useRouter();
const detail = computed(() => hdb.perfTasks.find(t => t.id === props.taskId) ?? null);
const empMap = computed(() => new Map(hdb.employees.map(e => [e.id, e.name])));
const indicatorMap = computed(() => new Map(hdb.perfIndicators.map(it => [it.id, it.name])));
const STATUS_TEXT: Record<string, string> = {
  pending: '待自评',
  selfDone: '待上级评',
  managerDone: '待校准',
  calibrated: '待确认',
  confirmed: '已确认'
};
function nameOf(userId: string): string {
  return empMap.value.get(userId) ?? userId;
}
function indicatorName(id: string): string {
  return indicatorMap.value.get(id) ?? id;
}
// OKR 完成度演示投影：由引用标识确定性派生（与父页面 okrProgressOf 同算法，同引用同值）。
function okrProgressOf(okrRef: string): number {
  if (!okrRef) return 0;
  let h = 0;
  for (let i = 0; i < okrRef.length; i += 1) h = (h * 31 + okrRef.charCodeAt(i)) % 997;
  return 50 + (h % 51);
}
function gotoOkr() {
  router.push('/okr');
}
</script>

<template>
  <NModal
    :show="!!detail"
    preset="card"
    title="考核任务详情"
    class="hr-detail__modal"
    @update:show="
      (v: boolean) => {
        if (!v) emit('close');
      }
    "
  >
    <template v-if="detail">
      <div class="hr-detail__meta">
        {{ nameOf(detail.userId) }} · {{ detail.period }} · {{ STATUS_TEXT[detail.status] }}
        <template v-if="detail.grade">· 等级 {{ detail.grade }}</template>
      </div>
      <table class="hr-detail__items">
        <thead>
          <tr>
            <th>指标</th>
            <th>目标</th>
            <th>实际</th>
            <th>得分</th>
            <th>权重(%)</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="it in detail.items" :key="it.indicatorId">
            <td>{{ indicatorName(it.indicatorId) }}</td>
            <td>{{ it.target }}</td>
            <td>{{ it.actual }}</td>
            <td>{{ it.score }}</td>
            <td>{{ it.weight }}</td>
          </tr>
        </tbody>
      </table>
      <div class="hr-detail__meta">
        加权得分 {{ weightedScore(detail.items) }} · 自评 {{ detail.selfScore }} · 上级评 {{ detail.managerScore }}
      </div>
      <div v-if="detail.okrRef" class="hr-detail__okr">
        OKR 完成度 {{ okrProgressOf(detail.okrRef) }}%（{{ detail.okrRef }}，演示投影）
        <NButton size="small" text type="primary" @click="gotoOkr">跳转 OKR</NButton>
      </div>
      <div v-else class="hr-detail__okr">无 OKR 引用</div>
    </template>
  </NModal>
</template>

<style scoped>
/* 20261119-chenweihua：弹框经 teleport 挂 body，不带本页 scoped 属性，宽度须 :global 才生效。 */
:global(.hr-detail__modal) {
  width: 640px;
}
.hr-detail__meta {
  margin: 6px 0;
  font-size: 13px;
  font-weight: 600;
}
.hr-detail__items {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.hr-detail__items th,
.hr-detail__items td {
  border: 1px solid var(--divider-color, #efeff5);
  padding: 4px 8px;
  text-align: left;
}
.hr-detail__okr {
  margin-top: 8px;
  font-size: 13px;
  /* 宿主 --primary-color 是 r g b 三元组，须 rgb() 包裹才成色值（R49） */
  color: rgb(var(--primary-color));
}
</style>
