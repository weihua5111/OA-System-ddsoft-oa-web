<script setup lang="ts">
/**
 * 合作伙伴管理工作台（静态数据版）
 *
 * 接后端前的演示页面：指标卡 + 待办事项 + 快捷入口。
 * 后续替换 mock 数据为 service/api 调用即可。
 */
import { NButton, NCard, NGi, NGrid, NList, NListItem, NProgress, NStatistic, NTag, NThing } from 'naive-ui';
// 20261114-chenweihua：本文件在 dashboard/ 下一层，mock 位于 partner/mock，故用 ../
import { type TodoItem, dashboardStat, todoItems } from '../mock';

defineOptions({ name: 'PartnerDashboard' });

const priorityType: Record<TodoItem['priority'], 'error' | 'warning' | 'info'> = {
  high: 'error',
  medium: 'warning',
  low: 'info'
};

const priorityLabel: Record<TodoItem['priority'], string> = {
  high: '紧急',
  medium: '重要',
  low: '一般'
};

const typeLabel: Record<TodoItem['type'], string> = {
  admission: '准入',
  qualification: '证照',
  authorization: '授权',
  order: '订单',
  settlement: '对账'
};
</script>

<template>
  <div class="partner-dashboard">
    <!-- 指标卡 -->
    <NGrid :cols="5" :x-gap="16" :y-gap="16" responsive="screen" item-responsive>
      <NGi :span="12" :s="6" :m="6" :l="6" :xl="4" :xxl="4">
        <NCard :bordered="false" size="small">
          <NStatistic label="合作伙伴总数" :value="dashboardStat.partnerTotal" />
          <div class="dash-trend">+3 本月新增</div>
        </NCard>
      </NGi>
      <NGi :span="12" :s="6" :m="6" :l="6" :xl="4" :xxl="4">
        <NCard :bordered="false" size="small">
          <NStatistic label="活跃供应商" :value="dashboardStat.supplierActive" />
          <div class="dash-trend">QCDS 均分 82</div>
        </NCard>
      </NGi>
      <NGi :span="12" :s="6" :m="6" :l="6" :xl="4" :xxl="4">
        <NCard :bordered="false" size="small">
          <NStatistic label="活跃经销商" :value="dashboardStat.dealerActive" />
          <div class="dash-trend">渠道覆盖率 76%</div>
        </NCard>
      </NGi>
      <NGi :span="12" :s="6" :m="6" :l="6" :xl="4" :xxl="4">
        <NCard :bordered="false" size="small">
          <!--
            20261114-chenweihua：单位「元」原先写成了 NCard 的 suffix 槽（NCard 无此槽，内容其实没渲染出来），
            改挂到 NStatistic 的 suffix 槽，单位与数值同行显示，与原意一致。
          -->
          <NStatistic label="本月采购额" :value="dashboardStat.monthPurchase" :precision="0">
            <template #suffix>元</template>
          </NStatistic>
          <div class="dash-trend trend-up">环比 +12%</div>
        </NCard>
      </NGi>
      <NGi :span="12" :s="6" :m="6" :l="6" :xl="4" :xxl="4">
        <NCard :bordered="false" size="small">
          <NStatistic label="本月销售额" :value="dashboardStat.monthSales" :precision="0">
            <template #suffix>元</template>
          </NStatistic>
          <div class="dash-trend trend-up">环比 +8%</div>
        </NCard>
      </NGi>
    </NGrid>

    <NGrid :cols="2" :x-gap="16" :y-gap="16" responsive="screen" item-responsive class="dash-bottom">
      <NGi :span="24" :s="24" :m="24" :l="14" :xl="14">
        <NCard title="待办事项" :bordered="false" size="small">
          <NList>
            <NListItem v-for="todo in todoItems" :key="todo.id">
              <NThing :title="todo.title">
                <template #description>
                  <div class="todo-desc">
                    <NTag size="tiny" :type="priorityType[todo.priority]">{{ priorityLabel[todo.priority] }}</NTag>
                    <NTag size="tiny" :bordered="false">{{ typeLabel[todo.type] }}</NTag>
                    <span class="todo-partner">{{ todo.partnerName }}</span>
                    <span class="todo-due">截止 {{ todo.dueDate }}</span>
                  </div>
                </template>
              </NThing>
            </NListItem>
          </NList>
        </NCard>
      </NGi>
      <NGi :span="24" :s="24" :m="24" :l="10" :xl="10">
        <NCard title="风险预警" :bordered="false" size="small" class="dash-risk">
          <div class="risk-row">
            <div class="risk-label">待处理准入申请</div>
            <!--
              20261114-chenweihua：NProgress 的 type 只认形状（line/circle/multiple-circle/dashboard），
              预警语义在 status 上；原先把 warning/error/info 写在 type 上，属性非法。
              这里形状仍用默认的 line（进度条），语义色改由 status 承担，版式与原意一致。
            -->
            <NProgress type="line" status="warning" :percentage="60" :show-indicator="false" />
            <span class="risk-num">{{ dashboardStat.pendingAdmission }}</span>
          </div>
          <div class="risk-row">
            <div class="risk-label">证照即将到期</div>
            <NProgress type="line" status="error" :percentage="40" :show-indicator="false" />
            <span class="risk-num">{{ dashboardStat.expiringQualifications }}</span>
          </div>
          <div class="risk-row">
            <div class="risk-label">授权书即将到期</div>
            <NProgress type="line" status="info" :percentage="25" :show-indicator="false" />
            <span class="risk-num">{{ dashboardStat.expiringAuthorizations }}</span>
          </div>
          <div class="quick-actions">
            <NButton size="small" type="primary" tertiary class="quick-action-btn">新建伙伴档案</NButton>
            <NButton size="small" tertiary class="quick-action-btn">供应商准入</NButton>
            <NButton size="small" tertiary class="quick-action-btn">经销商授权</NButton>
          </div>
        </NCard>
      </NGi>
    </NGrid>
  </div>
</template>

<style scoped>
.partner-dashboard {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dash-trend {
  margin-top: 6px;
  font-size: 12px;
  color: #999;
}

.trend-up {
  color: #18a058;
}

.dash-bottom {
  margin-top: 0;
}

.todo-desc {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
}

.todo-partner {
  color: #666;
  font-size: 13px;
}

.todo-due {
  color: #999;
  font-size: 12px;
  margin-left: auto;
}

.risk-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.risk-label {
  width: 110px;
  font-size: 13px;
  color: #555;
}

.risk-num {
  width: 24px;
  text-align: right;
  font-weight: 600;
}

.quick-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.quick-action-btn {
  margin-top: 12px;
}
</style>
