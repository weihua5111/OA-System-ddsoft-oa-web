<script setup lang="ts">
// 20261227：L1 工程审计标杆 —— 变更签证穿透模型。
// 六类专属规则命中明细（先签后干 / 重复签证 / 超比例 / 拆分 / 隐蔽不一致 / 集中补签），
// 支持规则、等级、核查状态与关键词筛选，点击行下钻证据链与建议程序；核查状态仅前端内存态。
import { computed, reactive, ref } from 'vue';
import { NButton, NDrawer, NDrawerContent, NInput, NSelect } from 'naive-ui';
import { toastOk } from '../../../feedback';
import { exportTableCsv, fileStamp } from '../../../demo/ext/depth-C10';
import AuditFilterBar from '../../../components/AuditFilterBar.vue';
import {
  ENG_VISA_HITS,
  ENG_VISA_RULES,
  ENG_VISA_RULE_MAP,
  type EngVisaHit,
  type EngVisaLevel,
  fmtWan,
  sumVisaHits
} from './eng-data';

defineOptions({ name: 'EngVisaModel' });

type RuleFilter = 'ALL' | string;
type LevelFilter = 'ALL' | EngVisaLevel;
type StateFilter = 'ALL' | 'OPEN' | 'CHECKED';

const ruleFilter = ref<RuleFilter>('ALL');
const levelFilter = ref<LevelFilter>('ALL');
const stateFilter = ref<StateFilter>('ALL');
const keyword = ref('');

/** 内存态核查标记：刷新复位，不写后端、不改签证业务数据 */
const reviewState = reactive<Record<string, 'OPEN' | 'CHECKED'>>({});

function stateOf(id: string): 'OPEN' | 'CHECKED' {
  return reviewState[id] ?? 'OPEN';
}

function toggleReview(hit: EngVisaHit): void {
  if (stateOf(hit.id) === 'OPEN') {
    reviewState[hit.id] = 'CHECKED';
    toastOk(`已标记 ${hit.id} 为核查完成（演示内存态，刷新复位）`);
  } else {
    reviewState[hit.id] = 'OPEN';
    toastOk(`已将 ${hit.id} 退回待核查`);
  }
}

const levelOptions = [
  { label: '全部风险等级', value: 'ALL' },
  { label: '高风险', value: 'HIGH' },
  { label: '中风险', value: 'MID' },
  { label: '低风险', value: 'LOW' }
];

const stateOptions = [
  { label: '全部核查状态', value: 'ALL' },
  { label: '待核查', value: 'OPEN' },
  { label: '已核查', value: 'CHECKED' }
];

const filtered = computed(() => {
  const text = keyword.value.trim().toLowerCase();
  return ENG_VISA_HITS.filter(h => {
    if (ruleFilter.value !== 'ALL' && h.ruleCode !== ruleFilter.value) return false;
    if (levelFilter.value !== 'ALL' && h.level !== levelFilter.value) return false;
    if (stateFilter.value !== 'ALL' && stateOf(h.id) !== stateFilter.value) return false;
    if (text) {
      const hay = [h.id, h.projectName, h.visaNo, h.part, h.title, h.evidence.join(' ')].join(' ').toLowerCase();
      if (!hay.includes(text)) return false;
    }
    return true;
  });
});

const totals = computed(() => sumVisaHits(filtered.value));
const globalTotals = computed(() => sumVisaHits(ENG_VISA_HITS));

function ruleCount(code: string): number {
  return globalTotals.value.byRule[code]?.count ?? 0;
}

function ruleAmount(code: string): number {
  return globalTotals.value.byRule[code]?.amountWan ?? 0;
}

function levelMeta(level: EngVisaLevel): { text: string; cls: string } {
  if (level === 'HIGH') return { text: '高', cls: 'engb-tag-high' };
  if (level === 'MID') return { text: '中', cls: 'engb-tag-mid' };
  return { text: '低', cls: 'engb-tag-low' };
}

function resetFilters(): void {
  ruleFilter.value = 'ALL';
  levelFilter.value = 'ALL';
  stateFilter.value = 'ALL';
  keyword.value = '';
}

/* ---------------- 下钻抽屉 ---------------- */

const drawerShow = ref(false);
const detailId = ref<string | null>(null);
const detail = computed<EngVisaHit | null>(() => ENG_VISA_HITS.find(h => h.id === detailId.value) ?? null);
const detailRule = computed(() => (detail.value ? ENG_VISA_RULE_MAP[detail.value.ruleCode] : null));

function openDetail(hit: EngVisaHit): void {
  detailId.value = hit.id;
  drawerShow.value = true;
}

/* ---------------- 导出（按当前筛选全量，CSV BOM） ---------------- */

function exportHitsCsv(): void {
  if (!filtered.value.length) {
    toastOk('当前筛选结果为空，无可导出数据');
    return;
  }
  exportTableCsv(
    `工程签证穿透命中明细-${fileStamp()}.csv`,
    [
      { title: '命中编号', key: 'id' },
      { title: '规则编号', render: (r: EngVisaHit) => r.ruleCode },
      { title: '命中规则', render: (r: EngVisaHit) => ENG_VISA_RULE_MAP[r.ruleCode]?.name ?? r.ruleCode },
      { title: '项目名称', key: 'projectName' },
      { title: '签证编号', key: 'visaNo' },
      { title: '部位', key: 'part' },
      { title: '事项', key: 'title' },
      { title: '涉及金额(万元,扫描口径)', key: 'amountWan' },
      { title: '初步风险敞口(万元,测算)', key: 'exposureWan' },
      { title: '风险等级', render: (r: EngVisaHit) => levelMeta(r.level).text },
      { title: '签证日期', key: 'visaDate' },
      { title: '事件/验收日期', key: 'eventDate' },
      { title: '核查状态', render: (r: EngVisaHit) => (stateOf(r.id) === 'CHECKED' ? '已核查' : '待核查') },
      { title: '证据链', render: (r: EngVisaHit) => r.evidence.join('；') },
      { title: '建议程序', key: 'suggestion' }
    ],
    filtered.value
  );
  toastOk(`已按当前筛选导出 ${filtered.value.length} 条签证命中明细（CSV）`);
}
</script>

<template>
  <section id="engb-visa" class="engb-card">
    <header class="engb-sec-head">
      <div>
        <h2 class="engb-sec-title">变更签证穿透模型 · 六类规则命中下钻</h2>
        <p class="engb-sec-sub">
          基于签证台账、隐蔽验收、监理日志与结算资料的确定性规则扫描；点击任意命中行查看证据链与建议审计程序。
          命中涉及金额为
          <b>扫描口径</b>
          ，跨规则 / 同事项可能重叠，
          <b>不是审定问题金额</b>
          。
        </p>
      </div>
      <div class="engb-sec-extra">
        <NButton size="small" type="primary" @click="exportHitsCsv">导出筛选结果 CSV</NButton>
      </div>
    </header>

    <div class="engb-rule-grid">
      <button
        v-for="rule in ENG_VISA_RULES"
        :key="rule.code"
        type="button"
        class="engb-rule-card"
        :class="{ active: ruleFilter === rule.code }"
        @click="ruleFilter = ruleFilter === rule.code ? 'ALL' : rule.code"
      >
        <span class="engb-rule-name">{{ rule.code }} · {{ rule.name }}</span>
        <span class="engb-rule-stats">
          <span>
            <b>{{ ruleCount(rule.code) }}</b>
            条命中
          </span>
          <span>
            涉及
            <b>{{ fmtWan(ruleAmount(rule.code)) }}</b>
            万元
          </span>
        </span>
        <span class="engb-cell-sub">{{ rule.short }} · 程序 {{ rule.catalogCode }}</span>
      </button>
    </div>

    <AuditFilterBar class="engb-toolbar">
      <span class="engb-filter-label">风险等级</span>
      <NSelect v-model:value="levelFilter" class="engb-inl-5" size="small" :options="levelOptions" />
      <span class="engb-filter-label">核查状态</span>
      <NSelect v-model:value="stateFilter" class="engb-inl-5" size="small" :options="stateOptions" />
      <NInput
        v-model:value="keyword"
        class="engb-inl-6"
        size="small"
        clearable
        placeholder="编号 / 项目 / 签证号 / 部位 / 证据关键词"
      />
      <NButton size="small" @click="resetFilters">重置筛选</NButton>
      <span class="engb-toolbar-spacer" />
      <span class="engb-chip">
        筛选命中
        <b>{{ totals.count }}</b>
        条
      </span>
      <span class="engb-chip">
        涉及金额
        <b>{{ fmtWan(totals.amountWan) }}</b>
        万元
      </span>
      <span class="engb-chip">
        初步敞口
        <b>{{ fmtWan(totals.exposureWan) }}</b>
        万元
      </span>
    </AuditFilterBar>

    <div class="engb-table-wrap">
      <table class="engb-table engb-table-wide">
        <thead>
          <tr>
            <th>命中编号</th>
            <th>规则</th>
            <th>项目 / 签证</th>
            <th>事项与部位</th>
            <th class="engb-num">涉及金额</th>
            <th class="engb-num">初步敞口</th>
            <th>等级</th>
            <th>核查状态</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="h in filtered" :key="h.id" class="engb-inl-7" @click="openDetail(h)">
            <td class="engb-mono">{{ h.id }}</td>
            <td>
              <span class="engb-tag engb-tag-primary">{{ h.ruleCode }} {{ ENG_VISA_RULE_MAP[h.ruleCode]?.short }}</span>
            </td>
            <td>
              <span class="engb-cell-main">{{ h.projectName }}</span>
              <span class="engb-cell-sub engb-mono">{{ h.visaNo }}</span>
            </td>
            <td>
              <span class="engb-cell-main">{{ h.title }}</span>
              <span class="engb-cell-sub">{{ h.part }} · 签证 {{ h.visaDate }} / 事件 {{ h.eventDate }}</span>
            </td>
            <td class="engb-num engb-strong">{{ fmtWan(h.amountWan) }}</td>
            <td class="engb-num">{{ fmtWan(h.exposureWan) }}</td>
            <td>
              <span class="engb-tag" :class="levelMeta(h.level).cls">{{ levelMeta(h.level).text }}</span>
            </td>
            <td>
              <span class="engb-tag" :class="stateOf(h.id) === 'CHECKED' ? 'engb-tag-ok' : 'engb-tag-muted'">
                {{ stateOf(h.id) === 'CHECKED' ? '已核查' : '待核查' }}
              </span>
            </td>
            <td><button type="button" class="engb-inline-link" @click.stop="openDetail(h)">下钻查看</button></td>
          </tr>
          <tr v-if="!filtered.length">
            <td colspan="9" class="engb-empty">当前筛选条件下无命中记录，请调整筛选条件。</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="engb-disclosure engb-inl-8">
      <span>ℹ</span>
      <span>
        命中金额为规则扫描口径（同一事项可能被多条规则命中，例如 engb-vh-002 与 engb-vh-009），
        <b>不得直接加总作为问题金额</b>
        ；初步风险敞口为演示测算的拟核减上限，须经现场取证、被审计单位确认后认定。
        核查状态仅保存在浏览器内存，刷新页面复位。
      </span>
    </div>

    <NDrawer v-model:show="drawerShow" :width="720" placement="right">
      <NDrawerContent v-if="detail" closable>
        <div class="engb-drawer-body">
          <div>
            <div class="engb-drawer-title">{{ detail.title }}</div>
            <div class="engb-chip-row engb-inl-9">
              <span class="engb-tag" :class="levelMeta(detail.level).cls">{{ levelMeta(detail.level).text }}风险</span>
              <span class="engb-tag engb-tag-primary">{{ detail.ruleCode }} {{ detailRule?.name }}</span>
              <span class="engb-tag engb-tag-muted">{{ detail.id }}</span>
              <span class="engb-tag" :class="stateOf(detail.id) === 'CHECKED' ? 'engb-tag-ok' : 'engb-tag-muted'">
                {{ stateOf(detail.id) === 'CHECKED' ? '已核查（内存态）' : '待核查' }}
              </span>
            </div>
          </div>

          <div class="engb-kv-grid">
            <div class="engb-kv">
              <label>所属项目</label>
              <span>{{ detail.projectName }}</span>
            </div>
            <div class="engb-kv">
              <label>签证编号</label>
              <span class="engb-mono">{{ detail.visaNo }}</span>
            </div>
            <div class="engb-kv">
              <label>部位</label>
              <span>{{ detail.part }}</span>
            </div>
            <div class="engb-kv">
              <label>签证日期</label>
              <span>{{ detail.visaDate }}</span>
            </div>
            <div class="engb-kv">
              <label>事件 / 验收日期</label>
              <span>{{ detail.eventDate }}</span>
            </div>
            <div class="engb-kv">
              <label>涉及金额（扫描口径）</label>
              <span>{{ fmtWan(detail.amountWan) }} 万元</span>
            </div>
            <div class="engb-kv">
              <label>初步风险敞口（测算）</label>
              <span>{{ fmtWan(detail.exposureWan) }} 万元</span>
            </div>
            <div class="engb-kv">
              <label>对应审计程序</label>
              <span>{{ detailRule?.catalogCode }}（专项目录）</span>
            </div>
          </div>

          <div class="engb-block">
            <label>规则逻辑</label>
            <p>{{ detailRule?.logic }}</p>
          </div>
          <div class="engb-block">
            <label>判定依据</label>
            <p>{{ detailRule?.basis }}</p>
          </div>
          <div class="engb-block">
            <label>证据链（演示索引，正式审计须归集原件）</label>
            <ul class="engb-evidence-list">
              <li v-for="(e, i) in detail.evidence" :key="i">{{ e }}</li>
            </ul>
          </div>
          <div class="engb-block">
            <label>建议审计程序</label>
            <div class="engb-suggest">{{ detail.suggestion }}</div>
          </div>

          <div class="engb-toolbar engb-inl-10">
            <NButton
              size="small"
              :type="stateOf(detail.id) === 'CHECKED' ? 'default' : 'primary'"
              @click="toggleReview(detail)"
            >
              {{ stateOf(detail.id) === 'CHECKED' ? '退回待核查' : '标记为已核查（内存态）' }}
            </NButton>
            <NButton size="small" @click="drawerShow = false">关闭</NButton>
          </div>
        </div>
      </NDrawerContent>
    </NDrawer>
  </section>
</template>
