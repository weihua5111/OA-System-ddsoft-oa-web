<script setup lang="ts">
// 20261227：经济责任审计标杆专版 —— 责任事项 × 权力清单映射矩阵。
// 按当前被审计领导人员/岗位展示权力事项、审计关注点、责任类型映射；点击穿透到关联决策与发现问题。
import { computed, ref } from 'vue';
import { NDrawer, NDrawerContent, NTag } from 'naive-ui';
import {
  type EconDecision,
  type EconFinding,
  type EconHit,
  type EconLeader,
  type EconPowerItem,
  RESP_TYPE_MAP,
  fmtWan
} from '../econ-data';

const props = defineProps<{
  leader: EconLeader;
  powers: EconPowerItem[];
  decisions: EconDecision[];
  findings: EconFinding[];
  hitIndex: Record<string, EconHit[]>;
}>();

const selected = ref<EconPowerItem | null>(null);

const rows = computed(() =>
  props.powers.map(p => {
    const ds = props.decisions.filter(d => d.powerId === p.id);
    const fs = props.findings.filter(f => f.powerId === p.id);
    const hitCount = ds.reduce((s, d) => s + (props.hitIndex[d.id]?.length || 0), 0);
    const issueSum = fs.reduce((s, f) => s + f.issueAmountWan, 0);
    return { power: p, decisions: ds, findings: fs, hitCount, issueSum };
  })
);

const detailDecisions = computed(() =>
  selected.value ? props.decisions.filter(d => d.powerId === selected.value?.id) : []
);
const detailFindings = computed(() =>
  selected.value ? props.findings.filter(f => f.powerId === selected.value?.id) : []
);

function open(p: EconPowerItem): void {
  selected.value = p;
}

function respTagType(t: string): 'error' | 'warning' | 'info' {
  if (t === 'DIRECT') return 'error';
  if (t === 'SUPERVISORY') return 'warning';
  return 'info';
}

const HIT_CLASS: Record<string, string> = {
  HIGH: 'eb-tag-h',
  MID: 'eb-tag-m',
  LOW: 'eb-tag-l'
};
const RESP_CLASS: Record<string, string> = {
  DIRECT: 'eb-tag-h',
  SUPERVISORY: 'eb-tag-m',
  LEADER: 'eb-tag-l'
};
function hitClass(level: string): string {
  return HIT_CLASS[level] || 'eb-tag-neutral';
}
function respClass(t: string): string {
  return RESP_CLASS[t] || 'eb-tag-neutral';
}
</script>

<template>
  <section class="eb-card">
    <div class="eb-card-head">
      <div>
        <h3 class="eb-card-title">责任事项 × 权力清单映射矩阵</h3>
        <p class="eb-card-sub">
          对象：{{ leader.name }} · {{ leader.position }}（{{
            leader.orgName
          }}）。按权力事项列示审计关注点与直接/主管/领导责任映射，点击「穿透」查看对应决策事项与发现问题。
        </p>
      </div>
      <div class="eb-card-extra">
        <span class="eb-chip">
          权力事项
          <b>{{ powers.length }}</b>
          类
        </span>
        <span class="eb-chip">
          关联决策
          <b>{{ decisions.length }}</b>
          项
        </span>
        <span class="eb-chip">
          关联问题
          <b>{{ findings.length }}</b>
          个
        </span>
      </div>
    </div>

    <div class="eb-table-wrap">
      <table class="eb-table">
        <thead>
          <tr>
            <th class="eb-u-b66caf85">权力事项 / 类别</th>
            <th class="eb-u-c1c4e59e">审计关注点</th>
            <th class="eb-u-438700fa">责任类型映射</th>
            <th>程序</th>
            <th class="eb-u-438700fa">关联决策 / 命中 / 问题金额</th>
            <th class="eb-u-306e2af2">穿透</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.power.id">
            <td>
              <div class="eb-strong">{{ r.power.name }}</div>
              <div class="eb-mono eb-u-f005b881">{{ r.power.id }} · {{ r.power.category }}</div>
            </td>
            <td>
              <div v-for="f in r.power.focus" :key="f" class="eb-u-43ff79ff">· {{ f }}</div>
            </td>
            <td>
              <div class="eb-u-5e254dbb">
                <NTag v-for="t in r.power.respTypes" :key="t" size="small" :bordered="false" :type="respTagType(t)">
                  {{ RESP_TYPE_MAP[t] }}
                </NTag>
              </div>
            </td>
            <td class="eb-mono">{{ r.power.programCode }}</td>
            <td>
              <div class="eb-num">决策 {{ r.decisions.length }} 项 · 命中 {{ r.hitCount }} 条</div>
              <div class="eb-num eb-u-f005b881">问题金额 {{ fmtWan(r.issueSum) }} 万元</div>
            </td>
            <td>
              <button type="button" class="eb-link" @click="open(r.power)">穿透查看 →</button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <NDrawer
      :show="selected !== null"
      :width="680"
      placement="right"
      @update:show="
        (v: boolean) => {
          if (!v) selected = null;
        }
      "
    >
      <NDrawerContent v-if="selected" closable>
        <div class="eb-drawer-section">
          <h4>
            {{ selected.name }}
            <span class="eb-mono">{{ selected.id }}</span>
          </h4>
          <p class="eb-note">{{ selected.authorityNote }}</p>
        </div>
        <div class="eb-drawer-section">
          <h4>审计关注点</h4>
          <ul class="eb-evidence-list">
            <li v-for="f in selected.focus" :key="f">{{ f }}</li>
          </ul>
          <div class="eb-u-d2457a84">
            <NTag v-for="t in selected.respTypes" :key="t" size="small" :bordered="false" :type="respTagType(t)">
              {{ RESP_TYPE_MAP[t] }}
            </NTag>
            <span class="eb-chip">对应方法库程序 {{ selected.programCode }}</span>
          </div>
        </div>

        <div class="eb-drawer-section">
          <h4>关联决策事项（{{ detailDecisions.length }}）</h4>
          <div v-if="!detailDecisions.length" class="eb-empty">本对象暂无该权力事项的决策样本</div>
          <div v-for="d in detailDecisions" :key="d.id" class="eb-hit-item eb-u-d51702bf">
            <div class="eb-hit-head">
              <span class="eb-mono">{{ d.id }}</span>
              <span>{{ d.title }}</span>
            </div>
            <div class="eb-hit-detail">
              {{ d.meetingName || '无会议记录' }} {{ d.meetingDate }} · 项目涉及金额 {{ fmtWan(d.amountWan) }} 万元 ·
              校验命中 {{ hitIndex[d.id]?.length || 0 }} 条
            </div>
            <div v-if="hitIndex[d.id]?.length" class="eb-hit-evidence">
              <span v-for="h in hitIndex[d.id]" :key="h.code" class="eb-tag eb-u-8144c392" :class="hitClass(h.level)">
                {{ h.label }}
              </span>
            </div>
          </div>
        </div>

        <div class="eb-drawer-section">
          <h4>关联发现问题（{{ detailFindings.length }}）</h4>
          <div v-if="!detailFindings.length" class="eb-empty">本对象暂无该权力事项的问题认定</div>
          <div v-for="f in detailFindings" :key="f.id" class="eb-hit-item eb-u-d51702bf" :class="`is-${f.severity}`">
            <div class="eb-hit-head">
              <span class="eb-mono">{{ f.id }}</span>
              <span>{{ f.title }}</span>
              <span class="eb-tag" :class="respClass(f.responsibility)">
                {{ RESP_TYPE_MAP[f.responsibility] }}
              </span>
            </div>
            <div class="eb-hit-detail">
              项目涉及金额 {{ fmtWan(f.projectAmountWan) }} 万元 · 问题金额 {{ fmtWan(f.issueAmountWan) }} 万元
              {{ f.provisional ? '· 在途疑点（未计入台账已认定数）' : '' }}
            </div>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </section>
</template>
