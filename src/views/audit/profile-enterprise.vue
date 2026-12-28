<script setup lang="ts">
// 20261226：需求追溯 FE-W32-01（需求口径闭链补录，仅注释，不改逻辑）
// 20261225-chenweihua：企业全景画像（W32-01/02/03/04，R1 §1.1）：六维 Tab + 画像概览三卡（经营概览/健康度预警/重大投资）。
// 依赖：api-grc.ts（演示/接口双态）；被依赖：导航「画像与情报」；GRC 驾驶舱无直接依赖。
// 约束：画像数据均来自既有域/情报表聚合，展示层不做二次口径计算；健康度等级与亮灯取 W29-05 结果。
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NButton,
  NDataTable,
  NEmpty,
  NInput,
  NInputNumber,
  NModal,
  NPopconfirm,
  NSelect,
  NSpin,
  NTabPane,
  NTabs
} from 'naive-ui';
import AuditPage from './components/AuditPage.vue';
import PanelCard from './components/PanelCard.vue';
import LightTag from './components/LightTag.vue';
import RiskBar from './components/RiskBar.vue';
import AiAdvice from './components/AiAdvice.vue';
import { grcApi } from './api-grc';
import { errText, toastError, toastOk } from './feedback';
import { downloadWord, escapeHtml, fileStamp } from './demo/ext/depth-C06';
import type { AiAdviceData, EnterpriseProfile } from './types-grc';

const loading = ref(false);
const err = ref('');
const list = ref<EnterpriseProfile[]>([]);
const currentId = ref('');

async function load(): Promise<void> {
  loading.value = true;
  err.value = '';
  try {
    list.value = await grcApi.profile.enterprises();
    if (!currentId.value && list.value.length) currentId.value = list.value[0].id;
  } catch (e) {
    err.value = errText(e);
  } finally {
    loading.value = false;
  }
}
onMounted(load);

const options = computed(() => list.value.map(e => ({ label: e.name, value: e.id })));
const cur = computed(() => list.value.find(e => e.id === currentId.value) || list.value[0]);

const GRADE_TONE: Record<string, 'red' | 'yellow' | 'green'> = { 优质: 'green', 健康: 'green', 关注: 'yellow' };
const gradeTone = computed<'red' | 'yellow' | 'green'>(() => GRADE_TONE[cur.value?.checkup.grade || ''] || 'red');

const regionStats = computed(() => {
  const projects = cur.value?.overview.projects || [];
  const total = projects.reduce((s, p) => s + p.amount, 0) || 1;
  const map = new Map<string, number>();
  projects.forEach(p => map.set(p.region, (map.get(p.region) || 0) + p.amount));
  return Array.from(map.entries())
    .map(([region, amount]) => ({ region, amount, pct: Math.round((amount / total) * 100) }))
    .sort((a, b) => b.amount - a.amount);
});

const totalCheck = computed(() => {
  const c = cur.value?.checkup;
  if (!c) return 1;
  return Math.max(1, c.red + c.yellow + c.green);
});

const TABS = [
  { name: 'household', label: '企业户口本' },
  { name: 'scorecard', label: '企业成绩单' },
  { name: 'checkup', label: '企业体检表' },
  { name: 'leaders', label: '企业领导者' },
  { name: 'esg', label: '企业社会责任' },
  { name: 'kaleidoscope', label: '企业万花筒' }
];

const advice = computed<AiAdviceData | null>(() => {
  const c = cur.value;
  if (!c) return null;
  return {
    title: `${c.name} 画像解读`,
    text:
      `该企业健康度得分 ${c.checkup.score}（${c.checkup.grade}），红灯 ${c.checkup.red} 项、黄灯 ${c.checkup.yellow} 项；` +
      `关注点为：${c.checkup.concerns.join('；')}。` +
      `建议结合「指标×风险联动中心」核对红灯指标对应的风险与控制，并对重大投资项目的进度与收益按季复核（建议，需人工确认）。`,
    basis: [
      '健康度得分/等级：W29-05 健康度模型（4+3 维度）',
      '概览财务数据：年度成绩单与合并口径快照',
      '未使用模型生成数值，文本仅做归纳'
    ],
    confidence: 0.87,
    mode: '规则取数 + 模板生成 · 演示口径'
  };
});

const scorecardCols = [
  '年度',
  '营业收入(亿元)',
  '利润总额(亿元)',
  '资产规模(亿元)',
  '纳税(亿元)',
  '国有资本保值增值率(%)'
];
const scorecardRows = computed(() =>
  (cur.value?.scorecard || []).map(r => [r.year, r.revenue, r.profit, r.assetScale, r.tax, r.preserveRate])
);

function money(v: number): string {
  return v.toLocaleString(undefined, { maximumFractionDigits: 1 });
}

// 20261225-chenweihua：成绩单表格用 NDataTable 渲染，避免手写表头；数据形状直接取 scorecardRows
const scorecardColumns = scorecardCols.map((title, idx) => ({
  title,
  key: String(idx),
  minWidth: 118,
  render: (row: Array<string | number>) => h('span', { class: 'num' }, String(row[idx]))
}));

// ---------------- C06：关注点 / 领导标签维护 + 画像导出 ----------------

const concernModal = reactive({ show: false, saving: false, text: '' });

function openConcernCreate(): void {
  concernModal.text = '';
  concernModal.show = true;
}

async function submitConcern(): Promise<void> {
  const ent = cur.value;
  if (!ent) return;
  if (!concernModal.text.trim()) {
    toastError('请填写关注点内容');
    return;
  }
  concernModal.saving = true;
  try {
    await grcApi.profile.addConcern(ent.id, concernModal.text.trim());
    toastOk('体检关注点已追加（演示内存态，刷新复位）');
    concernModal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    concernModal.saving = false;
  }
}

async function removeConcern(index: number): Promise<void> {
  const ent = cur.value;
  if (!ent) return;
  try {
    await grcApi.profile.removeConcern(ent.id, index);
    toastOk('关注点已删除（演示内存态）');
  } catch (e) {
    toastError(e);
  }
}

const tagModal = reactive({
  show: false,
  saving: false,
  leaderName: '',
  form: { dim: '业绩', tag: '', score: 80 }
});

function openTagCreate(leaderName: string): void {
  tagModal.leaderName = leaderName;
  tagModal.form = { dim: '业绩', tag: '', score: 80 };
  tagModal.show = true;
}

async function submitTag(): Promise<void> {
  const ent = cur.value;
  if (!ent) return;
  if (!tagModal.form.tag.trim()) {
    toastError('请填写标签内容');
    return;
  }
  tagModal.saving = true;
  try {
    await grcApi.profile.addTag(ent.id, tagModal.leaderName, { ...tagModal.form, tag: tagModal.form.tag.trim() });
    toastOk(`已为 ${tagModal.leaderName} 追加标签（演示内存态）`);
    tagModal.show = false;
  } catch (e) {
    toastError(e);
  } finally {
    tagModal.saving = false;
  }
}

async function removeTag(leaderName: string, index: number): Promise<void> {
  const ent = cur.value;
  if (!ent) return;
  try {
    await grcApi.profile.removeTag(ent.id, leaderName, index);
    toastOk('领导标签已删除（演示内存态）');
  } catch (e) {
    toastError(e);
  }
}

function exportProfileWord(): void {
  const ent = cur.value;
  if (!ent) {
    toastError('请先选择企业');
    return;
  }
  const c = ent.checkup;
  const body = `
    <h2>${escapeHtml(ent.name)} 企业全景画像（演示导出）</h2>
    <p>导出时间：${new Date().toLocaleString('zh-CN', { hour12: false })}；数据来源：前端演示内存态，刷新复位。</p>
    <h3>一、健康度体检</h3>
    <p>综合得分 <b>${c.score}</b>（${escapeHtml(c.grade)}），红灯 ${c.red} 项 / 黄灯 ${c.yellow} 项 / 绿灯 ${c.green} 项。</p>
    <ul>${c.concerns.map(x => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
    <h3>二、企业领导者标签</h3>
    ${ent.leaders
      .map(
        l =>
          `<p><b>${escapeHtml(l.name)}（${escapeHtml(l.position)}）</b></p><ul>${l.tags
            .map(t => `<li>${escapeHtml(t.dim)}：${escapeHtml(t.tag)}（${t.score}）</li>`)
            .join('')}</ul>`
      )
      .join('')}
    <h3>三、年度成绩单</h3>
    <table border="1" cellspacing="0" cellpadding="4"><thead><tr>${scorecardCols
      .map(x => `<th>${escapeHtml(x)}</th>`)
      .join('')}</tr></thead><tbody>${scorecardRows.value
      .map(r => `<tr>${r.map(x => `<td>${escapeHtml(String(x))}</td>`).join('')}</tr>`)
      .join('')}</tbody></table>
    <h3>四、社会责任</h3>
    <p>就业 ${escapeHtml(ent.esg.employment)}；税收 ${escapeHtml(ent.esg.tax)}；公益 ${escapeHtml(ent.esg.charity)}；安全事故 ${ent.esg.safetyAccident} 起；环保处罚 ${ent.esg.envPenalty} 起；${escapeHtml(ent.esg.energy)}。</p>
  `;
  downloadWord(`企业全景画像-${ent.name}-${fileStamp()}.doc`, `${ent.name} 全景画像`, body);
  toastOk('画像 Word 已导出（基于当前企业全量数据）');
}
</script>

<template>
  <AuditPage
    title="企业全景画像"
    desc="六维画像（户口本/成绩单/体检表/领导者/社会责任/万花筒）+ 概览三卡；数据全部来自既有域聚合"
  >
    <template #actions>
      <NSelect
        v-model:value="currentId"
        size="small"
        class="enterprise-select"
        :options="options"
        placeholder="选择企业"
      />
      <NButton size="small" @click="exportProfileWord">导出画像（Word）</NButton>
      <NButton size="small" :loading="loading" @click="load">刷新</NButton>
    </template>

    <div v-if="err" class="err">加载失败：{{ err }}</div>

    <NSpin :show="loading && !list.length">
      <template v-if="cur">
        <!-- 20261226-chenweihua：AI 解读面板移到页面内容最上方 -->
        <AiAdvice :advice="advice" />

        <div class="grid3">
          <PanelCard title="经营概览" :extra="`合并口径 · ${cur.industry}`">
            <div class="nums">
              <div class="num-item">
                <span class="num-k">总资产</span>
                <b class="num-v">
                  {{ money(cur.overview.totalAsset) }}
                  <i>亿元</i>
                </b>
              </div>
              <div class="num-item">
                <span class="num-k">总负债</span>
                <b class="num-v">
                  {{ money(cur.overview.totalLiability) }}
                  <i>亿元</i>
                </b>
              </div>
              <div class="num-item">
                <span class="num-k">营业总收入</span>
                <b class="num-v">
                  {{ money(cur.overview.revenue) }}
                  <i>亿元</i>
                </b>
              </div>
              <div class="num-item">
                <span class="num-k">营业总成本</span>
                <b class="num-v">
                  {{ money(cur.overview.cost) }}
                  <i>亿元</i>
                </b>
              </div>
              <div class="num-item">
                <span class="num-k">利润总额</span>
                <b class="num-v">
                  {{ money(cur.overview.profit) }}
                  <i>亿元</i>
                </b>
              </div>
              <div class="num-item">
                <span class="num-k">净利润</span>
                <b class="num-v">
                  {{ money(cur.overview.netProfit) }}
                  <i>亿元</i>
                </b>
              </div>
            </div>
          </PanelCard>

          <PanelCard title="健康度预警" :extra="`口径：W29-05 · 评级 ${cur.checkup.grade}`">
            <div class="health">
              <div class="health-score">
                <b class="health-v">{{ cur.checkup.score }}</b>
                <LightTag :tone="gradeTone" :text="cur.checkup.grade" />
              </div>
              <div class="health-bar">
                <span class="hb seg-red" :style="{ width: `${Math.round((cur.checkup.red / totalCheck) * 100)}%` }" />
                <span
                  class="hb seg-yellow"
                  :style="{ width: `${Math.round((cur.checkup.yellow / totalCheck) * 100)}%` }"
                />
                <span
                  class="hb seg-green"
                  :style="{ width: `${Math.round((cur.checkup.green / totalCheck) * 100)}%` }"
                />
              </div>
              <div class="health-legend">
                <span>红 {{ cur.checkup.red }}</span>
                <span>黄 {{ cur.checkup.yellow }}</span>
                <span>绿 {{ cur.checkup.green }}</span>
              </div>
              <ul class="concerns concern-edit">
                <li v-for="(c, idx) in cur.checkup.concerns" :key="`${c}-${idx}`">
                  <span>{{ c }}</span>
                  <NPopconfirm @positive-click="removeConcern(idx)">
                    <template #trigger>
                      <NButton size="tiny" text type="error">删除</NButton>
                    </template>
                    确认删除该关注点？（演示内存态）
                  </NPopconfirm>
                </li>
              </ul>
              <NButton size="tiny" dashed block @click="openConcernCreate">追加关注点</NButton>
            </div>
          </PanelCard>

          <PanelCard
            title="重大投资"
            :extra="`合计 ${money(cur.overview.investTotal)} 亿元 · 收益 ${money(cur.overview.investReturn)} 亿元`"
          >
            <div class="invest-list">
              <div v-for="p in cur.overview.projects" :key="p.name" class="invest-row">
                <span class="invest-name">{{ p.name }}</span>
                <span class="invest-tag">{{ p.industry }} · {{ p.region }}</span>
                <b class="invest-amt">{{ money(p.amount) }} 亿</b>
              </div>
            </div>
            <div class="region-bars">
              <div v-for="r in regionStats" :key="r.region" class="region-row">
                <span class="region-name">{{ r.region }}</span>
                <span class="region-track"><i class="region-fill" :style="{ width: `${r.pct}%` }" /></span>
                <span class="region-pct">{{ r.pct }}%</span>
              </div>
            </div>
          </PanelCard>
        </div>

        <PanelCard :title="cur.name" :extra="`统一社会信用代码 ${cur.creditCode}`">
          <NTabs type="line" size="small" animated>
            <NTabPane v-for="t in TABS" :key="t.name" :name="t.name" :tab="t.label">
              <!-- 户口本 -->
              <div v-if="t.name === 'household'" class="pane">
                <div class="kv-grid">
                  <div class="kv">
                    <span class="kv-k">法定代表人</span>
                    <span class="kv-v">{{ cur.legalPerson }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">登记状态</span>
                    <span class="kv-v">{{ cur.regStatus }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">所属行业</span>
                    <span class="kv-v">{{ cur.industry }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">注册资本</span>
                    <span class="kv-v">{{ cur.regCapital }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">成立日期</span>
                    <span class="kv-v">{{ cur.foundDate }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">注册地址</span>
                    <span class="kv-v">{{ cur.address }}</span>
                  </div>
                </div>
                <div class="block-h">企业简介</div>
                <p class="para">{{ cur.intro }}</p>
                <div class="block-h">经营范围</div>
                <p class="para">{{ cur.scope }}</p>
                <div class="block-h">股权结构</div>
                <div class="share-list">
                  <div v-for="s in cur.shareholding" :key="s.holder" class="share-row">
                    <span class="share-name">{{ s.holder }}</span>
                    <span class="share-track"><i class="share-fill" :style="{ width: `${s.ratio}%` }" /></span>
                    <b class="share-pct">{{ s.ratio }}%</b>
                  </div>
                </div>
                <div class="block-h">组织架构</div>
                <div class="dept-list">
                  <div v-for="d in cur.orgStructure" :key="d.dept" class="dept">
                    <b>{{ d.dept }}</b>
                    <span>负责人 {{ d.head }} · {{ d.headcount }} 人</span>
                  </div>
                </div>
              </div>

              <!-- 成绩单 -->
              <div v-else-if="t.name === 'scorecard'" class="pane">
                <NDataTable
                  :columns="scorecardColumns"
                  :data="scorecardRows"
                  :bordered="false"
                  size="small"
                  :max-height="560"
                  :row-key="(r: Array<string | number>) => String(r[0])"
                />
                <div class="note">
                  口径：历年经审计合并报表；2026 为年度预计数（E）；国有资本保值增值率 = 期末国有权益 ÷ 期初国有权益 ×
                  100%。
                </div>
              </div>

              <!-- 体检表 -->
              <div v-else-if="t.name === 'checkup'" class="pane">
                <div class="checkup">
                  <div class="checkup-l">
                    <span class="block-h">综合健康度得分</span>
                    <b class="health-v">{{ cur.checkup.score }}</b>
                    <LightTag :tone="gradeTone" :text="cur.checkup.grade" />
                    <RiskBar :value="cur.checkup.score" />
                    <span class="note">
                      评级区间：[80,100] 优质 / [60,80) 健康 / [40,60) 关注 / [0,40)
                      重点关注（R-PROF-002，可配置并版本化）
                    </span>
                  </div>
                  <div class="checkup-r">
                    <div class="block-h-row">
                      <span class="block-h">关注点（亮红灯/黄灯事项）</span>
                      <NButton size="tiny" secondary @click="openConcernCreate">追加</NButton>
                    </div>
                    <ul class="concerns concern-edit">
                      <li v-for="(c, idx) in cur.checkup.concerns" :key="`${c}-${idx}`">
                        <span>{{ c }}</span>
                        <NPopconfirm @positive-click="removeConcern(idx)">
                          <template #trigger>
                            <NButton size="tiny" text type="error">删除</NButton>
                          </template>
                          确认删除该关注点？（演示内存态）
                        </NPopconfirm>
                      </li>
                    </ul>
                    <div class="note">
                      阈值三参考与波动率规则在「健康度阈值与外部情报」页维护；本页关注点可手工追加/删除（演示内存态，刷新复位）。
                    </div>
                  </div>
                </div>
              </div>

              <!-- 领导者 -->
              <div v-else-if="t.name === 'leaders'" class="pane">
                <div v-for="l in cur.leaders" :key="l.name" class="leader">
                  <div class="leader-head">
                    <b class="leader-name">{{ l.name }}</b>
                    <span class="leader-pos">{{ l.position }}</span>
                  </div>
                  <div class="leader-tags">
                    <div v-for="(tg, ti) in l.tags" :key="`${tg.dim}-${ti}`" class="lt-item">
                      <span class="lt-dim">{{ tg.dim }}</span>
                      <span class="lt-tag">{{ tg.tag }}</span>
                      <span class="lt-score">{{ tg.score }}</span>
                      <NPopconfirm @positive-click="removeTag(l.name, ti)">
                        <template #trigger>
                          <NButton size="tiny" text type="error">×</NButton>
                        </template>
                        确认删除标签「{{ tg.dim }}·{{ tg.tag }}」？（演示内存态）
                      </NPopconfirm>
                    </div>
                    <NButton size="tiny" dashed @click="openTagCreate(l.name)">+ 标签</NButton>
                  </div>
                </div>
                <div class="note">
                  标签化评估按业绩/素质/能力/廉洁四维度登记，可在本页追加/删除（演示内存态）；佐证材料随评估记录归档（W32-03）。
                </div>
              </div>

              <!-- 社会责任 -->
              <div v-else-if="t.name === 'esg'" class="pane">
                <div class="kv-grid">
                  <div class="kv">
                    <span class="kv-k">就业贡献</span>
                    <span class="kv-v">{{ cur.esg.employment }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">税收贡献</span>
                    <span class="kv-v">{{ cur.esg.tax }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">公益投入</span>
                    <span class="kv-v">{{ cur.esg.charity }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">安全生产事故（起）</span>
                    <span class="kv-v">{{ cur.esg.safetyAccident }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">环保处罚（起）</span>
                    <span class="kv-v">{{ cur.esg.envPenalty }}</span>
                  </div>
                  <div class="kv">
                    <span class="kv-k">绿色低碳</span>
                    <span class="kv-v">{{ cur.esg.energy }}</span>
                  </div>
                </div>
              </div>

              <!-- 万花筒 -->
              <div v-else class="pane">
                <div class="kale">
                  <div v-for="k in cur.kaleidoscope" :key="k.label" class="kale-item">
                    <span class="kale-k">{{ k.label }}</span>
                    <span class="kale-v">{{ k.value }}</span>
                  </div>
                </div>
              </div>
            </NTabPane>
          </NTabs>
        </PanelCard>
      </template>
      <NEmpty v-else description="暂无企业画像数据" />
    </NSpin>

    <NModal v-model:show="concernModal.show" preset="card" title="追加体检关注点" style="width: 480px">
      <div class="c06-form">
        <label>
          关注点内容
          <i>*</i>
        </label>
        <NInput
          v-model:value="concernModal.text"
          type="textarea"
          :rows="3"
          placeholder="如：应收账款周转放缓，关注回款风险"
        />
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="concernModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="concernModal.saving" @click="submitConcern">保存</NButton>
        </div>
      </template>
    </NModal>

    <NModal
      v-model:show="tagModal.show"
      preset="card"
      :title="`为 ${tagModal.leaderName} 追加评估标签`"
      style="width: 480px"
    >
      <div class="c06-form">
        <div class="c06-row">
          <label>评估维度</label>
          <NSelect
            v-model:value="tagModal.form.dim"
            size="small"
            :options="['业绩', '素质', '能力', '廉洁'].map(x => ({ label: x, value: x }))"
          />
        </div>
        <div class="c06-row">
          <label>
            标签内容
            <i>*</i>
          </label>
          <NInput v-model:value="tagModal.form.tag" size="small" placeholder="如：经营稳健 / 群众认可度高" />
        </div>
        <div class="c06-row">
          <label>评分（0–100）</label>
          <NInputNumber v-model:value="tagModal.form.score" size="small" :min="0" :max="100" style="width: 100%" />
        </div>
      </div>
      <template #footer>
        <div class="c06-foot">
          <NButton size="small" @click="tagModal.show = false">取消</NButton>
          <NButton size="small" type="primary" :loading="tagModal.saving" @click="submitTag">保存</NButton>
        </div>
      </template>
    </NModal>
  </AuditPage>
</template>

<style scoped>
.err {
  padding: 10px 12px;
  border: 1px solid var(--pv-error);
  border-radius: var(--pv-radius);
  color: var(--pv-error);
  font-size: 12px;
}
.enterprise-select {
  width: 260px;
}
.grid3 {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  /* 20261226-chenweihua：三张卡片同高，默认 stretch 让 PanelCard 撑满行高 */
  align-items: stretch;
}
.nums {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
}
.num-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 0;
}
.num-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.num-v {
  font-size: 18px;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.num-v i {
  margin-left: 4px;
  font-size: 11px;
  font-weight: 400;
  font-style: normal;
  color: var(--pv-muted);
}
.health {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.health-score {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.health-v {
  font-size: 28px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.health-bar {
  display: flex;
  gap: 2px;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
  background: rgb(var(--base-text-color) / 0.1);
}
.hb {
  display: block;
  height: 100%;
}
.seg-red {
  background: rgb(var(--error-color));
}
.seg-yellow {
  background: rgb(var(--warning-color));
}
.seg-green {
  background: rgb(var(--success-color));
}
.health-legend {
  display: flex;
  gap: 12px;
  font-size: 12px;
  color: var(--pv-muted);
}
.concerns {
  margin: 0;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.8;
  color: var(--pv-text-2);
}
.invest-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.invest-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 4px;
  border-bottom: 1px solid var(--pv-border-soft);
  font-size: 12px;
}
.invest-row:last-child {
  border-bottom: 0;
}
.invest-name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.invest-tag {
  flex: 0 0 auto;
  color: var(--pv-muted);
}
.invest-amt {
  flex: 0 0 auto;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.region-bars {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--pv-border-soft);
}
.region-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.region-name {
  flex: 0 0 44px;
  color: var(--pv-muted);
}
.region-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: 4px;
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.region-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: rgb(var(--primary-color) / 0.7);
}
.region-pct {
  flex: 0 0 40px;
  text-align: right;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 4px;
}
.block-h {
  font-size: 13px;
  font-weight: 600;
  color: var(--pv-text-2);
}
.para {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--pv-text-2);
}
.kv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px 16px;
}
.kv {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 0;
}
.kv-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.kv-v {
  font-size: 13px;
  color: var(--pv-text);
  word-break: break-all;
}
.share-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.share-row {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
}
.share-name {
  flex: 0 0 150px;
  overflow: hidden;
  color: var(--pv-text-2);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.share-track {
  flex: 1 1 auto;
  height: 6px;
  border-radius: 4px;
  background: rgb(var(--base-text-color) / 0.1);
  overflow: hidden;
}
.share-fill {
  display: block;
  height: 100%;
  border-radius: 4px;
  background: rgb(var(--primary-color) / 0.7);
}
.share-pct {
  flex: 0 0 46px;
  text-align: right;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.dept-list {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.dept {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
  color: var(--pv-muted);
}
.dept b {
  font-size: 13px;
  color: var(--pv-text);
}
.checkup {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
  gap: 16px;
}
.checkup-l {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
}
.checkup-r {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.leader {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius);
}
.leader-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.leader-name {
  font-size: 14px;
  color: var(--pv-text);
}
.leader-pos {
  font-size: 12px;
  color: var(--pv-muted);
}
.leader-tags {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 12px;
}
.lt-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--pv-radius-sm);
  font-size: 12px;
}
.lt-dim {
  flex: 0 0 32px;
  color: var(--pv-muted);
}
.lt-tag {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--pv-text);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.lt-score {
  flex: 0 0 auto;
  font-weight: 600;
  color: var(--pv-text);
  font-variant-numeric: tabular-nums;
}
.kale {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 12px 16px;
}
.kale-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 12px;
  border: 1px solid var(--pv-border-soft);
  border-radius: var(--pv-radius-sm);
}
.kale-k {
  font-size: 12px;
  color: var(--pv-muted);
}
.kale-v {
  font-size: 13px;
  color: var(--pv-text);
}
.note {
  padding: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--pv-muted);
}
:deep(.n-data-table) {
  background: transparent;
  border-radius: var(--pv-radius);
  overflow: hidden;
}
:deep(.n-data-table .n-data-table__pagination) {
  padding: 12px 16px;
  border-top: 1px solid var(--pv-border-soft);
}
@media (max-width: 1100px) {
  .checkup {
    grid-template-columns: minmax(0, 1fr);
  }
}
.concern-edit li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.block-h-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.c06-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.c06-form label {
  font-size: 12px;
  color: var(--pv-muted);
}
.c06-form label i {
  color: rgb(var(--error-color));
  font-style: normal;
  margin-left: 2px;
}
.c06-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.c06-foot {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}
</style>
