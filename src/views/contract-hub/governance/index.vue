<script setup lang="ts">
/**
 * 治理与设置
 *
 * 依赖：状态机、标记口径、数据源标识
 * 被依赖：合同中心路由
 * 约束：本页只呈现已冻结的规则与口径，不提供假开关；审批引擎与电子签在后续阶段接入。
 */
import { computed, ref } from 'vue';
import { NTag } from 'naive-ui';
import { contractRepository, dataSource } from '../adapters';
import type { EngineData } from '../adapters';
import ContractPage from '../components/ContractPage.vue';
import { MARK_META, STATUS_META, STATUS_STAGES, nextStatuses } from '../model/status-machine';
import type { ContractStatus, WarningRule } from '../model/types';

defineOptions({ name: 'ContractHubGovernance' });

const warningRules = ref<WarningRule[]>([]);
contractRepository.listWarningRules().then(list => {
  warningRules.value = list;
});

const engine = ref<EngineData | null>(null);
contractRepository.loadEngineData().then(d => {
  engine.value = d;
});

/** 数据权限矩阵：服务端强制，前端只展示规则定义 */
const permissionMatrix = [
  { role: '经办人', scope: '本人负责', create: true, edit: true, export: false, archive: false },
  { role: '部门负责人', scope: '本部门及下级', create: true, edit: true, export: true, archive: false },
  { role: '法务/合规', scope: '全集团（只读+风险处置）', create: false, edit: true, export: true, archive: false },
  { role: '财务', scope: '全集团（收付款字段）', create: false, edit: true, export: true, archive: false },
  { role: '集团管理员', scope: '集团全部', create: true, edit: true, export: true, archive: true }
];

const statuses = computed(() =>
  Object.entries(STATUS_META).map(([key, meta]) => ({
    key: key as ContractStatus,
    label: meta.label,
    counted: meta.counted,
    next:
      nextStatuses(key as ContractStatus)
        .map(s => STATUS_META[s].label)
        .join('、') || '—'
  }))
);

const marks = computed(() =>
  Object.entries(MARK_META).map(([key, meta]) => ({ key, label: meta.label, type: meta.type }))
);

const rules = [
  { title: '统计分母', text: '仅履行中、已暂停、已完成计入履约与金额统计；草稿、作废、终止、归档不进入分母。' },
  { title: '逾期判定', text: '截止日早于今天，且状态未进入已完成、已归档、已终止，即计入逾期。' },
  { title: '临期判定', text: '未来 30 天内到期且未终态，计入 30 天内到期；与逾期互斥。' },
  { title: '标记语义', text: '变更、逾期、风险、纠纷、受阻均为标记，不占据主状态，也不改变状态流转。' },
  {
    title: '审批与电子签',
    text: '审批权责路由（谁能批多少、偏差加签谁）由规则引擎计算并展示；审批动作本身由其他模块执行，本模块不重复实现、不做电子签。'
  }
];
</script>

<template>
  <ContractPage title="治理与设置" desc="规则先于功能冻结：状态主线、标记语义、统计口径在此集中查看">
    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">数据源</h3>
        <span class="ch-panel-extra">页面只认仓储接口，不直接读演示数组</span>
      </div>
      <div class="source-row">
        <NTag :type="dataSource.key === 'demo' ? 'warning' : 'success'" size="small" :bordered="false">
          {{ dataSource.label }}
        </NTag>
        <span class="ch-muted">{{ dataSource.note }}</span>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">统计口径</h3>
        <span class="ch-panel-extra">工作台、台账筛选、洞察报表共用</span>
      </div>
      <div class="rule-list">
        <div v-for="rule in rules" :key="rule.title" class="rule-item">
          <strong>{{ rule.title }}</strong>
          <span>{{ rule.text }}</span>
        </div>
      </div>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">状态主线</h3>
        <span class="ch-panel-extra">合法流转由状态机校验，页面不自行拼接</span>
      </div>
      <table class="rule-table">
        <thead>
          <tr>
            <th>状态</th>
            <th>计入统计</th>
            <th>合法下一步</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="item in statuses" :key="item.key">
            <td>{{ item.label }}</td>
            <td>{{ item.counted ? '是' : '否' }}</td>
            <td>{{ item.next }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">数据权限矩阵</h3>
        <span class="ch-panel-extra">服务端强制，前端只展示规则定义</span>
      </div>
      <table class="rule-table">
        <thead>
          <tr>
            <th>角色</th>
            <th>数据范围</th>
            <th>新建</th>
            <th>编辑</th>
            <th>导出</th>
            <th>归档</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in permissionMatrix" :key="row.role">
            <td>{{ row.role }}</td>
            <td>{{ row.scope }}</td>
            <td>{{ row.create ? '是' : '—' }}</td>
            <td>{{ row.edit ? '是' : '—' }}</td>
            <td>{{ row.export ? '是' : '—' }}</td>
            <td>{{ row.archive ? '是' : '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">审批权责路由</h3>
        <span class="ch-panel-extra">规则引擎按金额/类型/偏差算出必经节点，审批动作由其他模块执行</span>
      </div>
      <table class="rule-table">
        <thead>
          <tr>
            <th>合同</th>
            <th>金额档位</th>
            <th>必经审批节点</th>
            <th>偏差加签</th>
            <th>高额审批</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in engine?.approvalRoutes ?? []" :key="r.contractId">
            <td>{{ r.name }}</td>
            <td class="ch-num">{{ r.route.nodes.length > 0 ? (r.route.highValue ? '高额' : '常规') : '—' }}</td>
            <td>
              <span class="node-chain">
                <template v-for="(n, i) in r.route.nodes" :key="n.seq">
                  <span v-if="i > 0" class="node-arrow">→</span>
                  <span class="node-label">{{ n.label }}</span>
                </template>
              </span>
            </td>
            <td>
              <NTag :type="r.route.legalEscalated ? 'warning' : 'default'" size="small" :bordered="false">
                {{ r.route.legalEscalated ? '法务必审' : '无需' }}
              </NTag>
            </td>
            <td>
              <NTag :type="r.route.highValue ? 'error' : 'default'" size="small" :bordered="false">
                {{ r.route.highValue ? '总裁办' : '无需' }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="ch-panel">
      <div class="ch-panel-head">
        <h3 class="ch-panel-title">预警规则</h3>
        <span class="ch-panel-extra">触发 + 条件 + 动作</span>
      </div>
      <table class="rule-table">
        <thead>
          <tr>
            <th>规则</th>
            <th>触发</th>
            <th>条件</th>
            <th>动作</th>
            <th>状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="rule in warningRules" :key="rule.id">
            <td>{{ rule.name }}</td>
            <td>{{ rule.trigger }}</td>
            <td>{{ rule.condition }}</td>
            <td>{{ rule.action }}</td>
            <td>
              <NTag :type="rule.enabled ? 'success' : 'default'" size="small" :bordered="false">
                {{ rule.enabled ? '启用' : '停用' }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="pair">
      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">标记定义</h3>
          <span class="ch-panel-extra">与状态分离</span>
        </div>
        <div class="ch-list">
          <div v-for="mark in marks" :key="mark.key" class="ch-list-item static">
            <span class="ch-dot" :class="mark.type" />
            <span class="ch-list-main">
              <span class="ch-list-title">{{ mark.label }}</span>
              <span class="ch-list-sub">标记键：{{ mark.key }}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="ch-panel">
        <div class="ch-panel-head">
          <h3 class="ch-panel-title">阶段分组</h3>
          <span class="ch-panel-extra">详情时间轴按此分组</span>
        </div>
        <div class="stage-list">
          <div v-for="stage in STATUS_STAGES" :key="stage.key" class="stage-item">
            <strong>{{ stage.label }}</strong>
            <span>{{ stage.statuses.map(s => STATUS_META[s].label).join(' · ') }}</span>
          </div>
        </div>
      </div>
    </div>
  </ContractPage>
</template>

<style scoped>
.source-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
}
.rule-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.rule-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid var(--ch-border-soft);
  border-radius: var(--ch-radius-sm);
}
.rule-item strong {
  color: var(--ch-text);
  font-size: 13px;
}
.rule-item span {
  color: var(--ch-muted);
  font-size: 12px;
  line-height: 1.6;
}
.rule-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
}
.rule-table th,
.rule-table td {
  padding: 9px 10px;
  border-bottom: 1px solid var(--ch-border-soft);
  text-align: left;
}
.rule-table th {
  color: var(--ch-muted);
  font-weight: 600;
}
.rule-table td {
  color: var(--ch-text-2);
}
.node-chain {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.node-label {
  padding: 2px 6px;
  border-radius: 4px;
  background: var(--ch-fill);
  color: var(--ch-text-2);
  font-size: 11px;
}
.node-arrow {
  color: var(--ch-faint);
  font-size: 11px;
}
.pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.ch-list-item.static {
  cursor: default;
}
.stage-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.stage-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.stage-item strong {
  color: var(--ch-text);
  font-size: 13px;
}
.stage-item span {
  color: var(--ch-muted);
  font-size: 12px;
}
@media (max-width: 1100px) {
  .rule-list,
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
