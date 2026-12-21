<script setup lang="ts">
// 20261220-chenweihua：维修工单详情抽屉，展示 SLA/备件/费用/推荐方案，并按状态给出可执行动作。
// 依赖：naive-ui、@/service/api/asset、@/hooks/business/auth、../demo*、../perms、WorkOrderSparePicker.vue。
// 约束：已关闭/已取消只读不渲染写按钮；推荐/引用走真接口；工单暂无权限码（待补权限码）不门控。
import { computed, ref, watch } from 'vue';
import { type DataTableColumns, useMessage } from 'naive-ui';
import { recommendKnowledge, referenceKnowledge } from '@/service/api/asset';
import { useAuth } from '@/hooks/business/auth';
import { db, fmtMoney } from '../demo';
import { mapKnowledgeVO } from '../demo/f0-map';
import type { Knowledge } from '../demo/f0-types';
import { isBackendMode } from '../demo/source';
import type { WorkOrder } from '../demo/types';
import { ASSET_F0_PERMS } from '../perms';
import { numCell, twoLineCell } from './cell';
import WorkOrderSparePicker from './WorkOrderSparePicker.vue';

type SpareUse = WorkOrder['spares'][number];
type RemindInfo = { count: number; lastTime: string };

const props = defineProps<{ show: boolean; workOrder: WorkOrder | null; remind?: RemindInfo }>();
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'accept'): void;
  (e: 'assign'): void;
  (e: 'start'): void;
  (e: 'finish'): void;
  (e: 'acceptance'): void;
  (e: 'pause'): void;
  (e: 'resume'): void;
  (e: 'cancel'): void;
  (e: 'remind'): void;
}>();
defineOptions({ name: 'WorkOrderDetailDrawer' });

const message = useMessage();
const { hasAuth } = useAuth();
const showProxy = computed({
  get: () => props.show,
  set: (v: boolean) => emit('update:show', v)
});

const isFinal = computed(() => {
  const s = props.workOrder?.status;
  return s === '已关闭' || s === '已取消';
});

const remindText = computed(() => {
  const r = props.remind;
  return r ? `已催办 ${r.count} 次，最近 ${r.lastTime}` : '已催办 0 次，最近 —';
});

const spareColumns: DataTableColumns<SpareUse> = [
  { title: '备件', key: 'partCode', width: 200, render: (r: SpareUse) => twoLineCell(r.partName, r.partCode) },
  { title: '数量', key: 'qty', width: 72, render: (r: SpareUse) => numCell(r.qty) },
  { title: '批次', key: 'batch', width: 148 }
];

const recommended = ref<Knowledge[]>([]);

// 20261220-chenweihua：推荐方案按故障码匹配历史知识；后台态走真接口，演示态取本地生效条目。
async function loadRecommendations(faultCode: string): Promise<void> {
  if (!faultCode) {
    recommended.value = [];
    return;
  }
  if (isBackendMode()) {
    try {
      recommended.value = (await recommendKnowledge(faultCode)).map(mapKnowledgeVO);
    } catch {
      recommended.value = [];
    }
    return;
  }
  // 20261220-chenweihua：种子数组的 status 推断为 string，用类型守卫收窄到 Knowledge，避免整段赋值报类型错。
  recommended.value = db.knowledgeBase
    .filter((k): k is Knowledge => k.faultCode === faultCode && k.status === '生效')
    .slice(0, 3);
}

// 20261220-chenweihua：引用方案让知识条目引用计数 +1；后台态走真接口，演示态改本地计数。
async function reference(k: Knowledge): Promise<void> {
  const woNo = props.workOrder?.orderNo ?? '';
  if (isBackendMode()) {
    try {
      await referenceKnowledge(k.id, woNo);
      k.uses += 1;
      message.success(`已引用方案「${k.title}」，引用计数 +1（已同步后台）`);
    } catch {
      // 请求层已原样弹出后端错误
    }
    return;
  }
  k.uses += 1;
  message.success(`已引用方案「${k.title}」，引用计数 +1（演示数据仅存于当前会话）`);
}

watch(
  () => props.workOrder,
  w => {
    if (w) loadRecommendations(w.faultCode);
    else recommended.value = [];
  }
);
</script>

<template>
  <NDrawer v-model:show="showProxy" :width="860" placement="right">
    <NDrawerContent v-if="workOrder" :title="`${workOrder.faultName} · ${workOrder.orderNo}`" closable>
      <NDescriptions :column="2" size="small" label-placement="left" bordered>
        <NDescriptionsItem label="资产">{{ workOrder.assetName }}（{{ workOrder.assetNo }}）</NDescriptionsItem>
        <NDescriptionsItem label="位置">{{ workOrder.location }}</NDescriptionsItem>
        <NDescriptionsItem label="类型 / 来源">{{ workOrder.type }} / {{ workOrder.source }}</NDescriptionsItem>
        <NDescriptionsItem label="故障码">{{ workOrder.faultCode }} {{ workOrder.faultName }}</NDescriptionsItem>
        <NDescriptionsItem label="报修人 / 时间">
          {{ workOrder.reporter }} / {{ workOrder.reportTime }}
        </NDescriptionsItem>
        <NDescriptionsItem label="处理人">{{ workOrder.assignee ?? '未派工' }}</NDescriptionsItem>
        <NDescriptionsItem label="响应时限">{{ workOrder.responseDeadline ?? '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="修复时限">{{ workOrder.repairDeadline ?? '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="到场 / 开始">
          {{ workOrder.arriveTime ?? '—' }} / {{ workOrder.startTime ?? '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="完工">{{ workOrder.finishTime ?? '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="停机时长">
          {{ workOrder.downtimeHours !== undefined ? `${workOrder.downtimeHours} 小时` : '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="返修次数">{{ workOrder.reworkCount }}</NDescriptionsItem>
        <NDescriptionsItem label="验收 / 满意度">
          {{ workOrder.acceptance ?? '—' }} / {{ workOrder.satisfaction ?? '—' }}
        </NDescriptionsItem>
        <NDescriptionsItem label="催办记录">{{ remindText }}</NDescriptionsItem>
        <NDescriptionsItem label="故障原因" :span="2">{{ workOrder.cause ?? '—' }}</NDescriptionsItem>
        <NDescriptionsItem label="处理措施" :span="2">{{ workOrder.action ?? '—' }}</NDescriptionsItem>
      </NDescriptions>

      <template v-if="workOrder.status === '处理中'">
        <div class="block-title">备件领用（领用即扣库存并累计备件费用）</div>
        <WorkOrderSparePicker :work-order="workOrder" />
      </template>

      <div class="block-title">备件消耗（{{ workOrder.spares.length }}）</div>
      <NDataTable
        size="small"
        :bordered="false"
        :columns="spareColumns"
        :data="workOrder.spares"
        :row-key="(r: SpareUse) => r.partCode + r.batch"
      />
      <NEmpty v-if="!workOrder.spares.length" description="本工单未消耗备件" size="small" />

      <div class="block-title">费用构成</div>
      <div class="cost-row">
        <span>人工 {{ fmtMoney(workOrder.laborCost) }}</span>
        <span>备件 {{ fmtMoney(workOrder.spareCost) }}</span>
        <span>委外 {{ fmtMoney(workOrder.outsourceCost) }}</span>
        <strong>合计 {{ fmtMoney(workOrder.laborCost + workOrder.spareCost + workOrder.outsourceCost) }}</strong>
      </div>

      <div class="block-title">推荐方案（按故障码 {{ workOrder.faultCode }} 匹配）</div>
      <div v-if="recommended.length" class="recommend-list">
        <div v-for="k in recommended" :key="k.id" class="recommend-item">
          <strong>{{ k.title }}</strong>
          <span>原因：{{ k.cause }}</span>
          <span>措施：{{ k.action }}</span>
          <span class="recommend-meta">引用 {{ k.uses }} · 评分 {{ k.rating }} · 平均 {{ k.avgHours }} 小时</span>
          <NButton
            v-if="hasAuth(ASSET_F0_PERMS.knowledgeReference.code)"
            size="tiny"
            text
            type="primary"
            class="recommend-ref"
            @click="reference(k)"
          >
            引用此方案
          </NButton>
        </div>
      </div>
      <NEmpty v-else description="该故障码暂无生效的历史方案" size="small" />

      <div class="rule-note">
        规则：完工必须填写故障原因与处理措施（≥ 10
        字）；标记停机必须填停机时间；验收不通过回到处理中并计返修次数；关闭后不可修改，只能追加备注。
      </div>

      <template #footer>
        <NSpace v-if="!isFinal">
          <NButton v-if="workOrder.status === '已报修'" size="small" type="primary" @click="emit('accept')">
            受理
          </NButton>
          <NButton v-if="workOrder.status === '已受理'" size="small" type="primary" @click="emit('assign')">
            派工
          </NButton>
          <NButton v-if="workOrder.status === '已派工'" size="small" type="primary" @click="emit('start')">
            接单/开始
          </NButton>
          <NButton v-if="workOrder.status === '处理中'" size="small" type="primary" @click="emit('finish')">
            完工
          </NButton>
          <NButton v-if="workOrder.status === '处理中'" size="small" @click="emit('pause')">暂停</NButton>
          <NButton v-if="workOrder.status === '已暂停'" size="small" type="primary" @click="emit('resume')">
            恢复
          </NButton>
          <NButton v-if="workOrder.status === '待验收'" size="small" type="primary" @click="emit('acceptance')">
            验收
          </NButton>
          <NButton size="small" @click="emit('remind')">催办</NButton>
          <NButton size="small" @click="emit('cancel')">取消工单</NButton>
        </NSpace>
        <span v-else class="readonly-note">已关闭 / 已取消工单只读，不可再操作</span>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
.block-title {
  margin: 16px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.cost-row {
  display: flex;
  gap: 16px;
  align-items: center;
  padding: 10px 12px;
  font-size: 13px;
  color: var(--text-2);
  background: var(--fill-2);
  border-radius: 6px;
}

.cost-row strong {
  margin-left: auto;
  font-weight: 600;
  color: var(--text-1);
}

.recommend-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.recommend-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-2);
  background: var(--fill-2);
  border-left: 3px solid var(--primary-color);
  border-radius: 4px;
}

.recommend-item strong {
  font-size: 13px;
  color: var(--text-1);
}

.recommend-meta {
  color: var(--text-3);
  font-variant-numeric: tabular-nums;
}

.recommend-ref {
  align-self: flex-start;
}

.rule-note {
  margin-top: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--text-2);
}

.readonly-note {
  font-size: 12px;
  color: var(--text-3);
}
</style>
