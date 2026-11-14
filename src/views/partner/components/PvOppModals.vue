<script setup lang="ts">
// 20261114-chenweihua：联合商机写操作弹窗组——新建商机 / 赢单丢单关闭（强制复盘）/ 复盘补录 / 新建联合方案（分成实时预检）。
import { computed, reactive, ref } from 'vue';
import {
  type Opportunity,
  PRODUCT_LINES,
  REGIONS,
  backfillReview,
  checkSolution,
  closeOpp,
  createOpportunity,
  createSolution,
  isActiveOpp,
  odb
} from '../demo/opportunity';
import { db } from '../demo/store';

type OppSource = Opportunity['source'];

const modalStyle = { width: '520px' };
const partnerOptions = computed(() =>
  db.partners.filter(p => p.status === 'qualified').map(p => ({ label: p.shortName, value: p.id }))
);
const regionOptions = REGIONS.map(r => ({ label: r, value: r }));
const lineOptions = PRODUCT_LINES.map(l => ({ label: l, value: l }));
const sourceOptions = ['伙伴报备', '自拓', '转介绍'].map(s => ({ label: s, value: s }));
const resultOptions = [
  { label: '赢单', value: 'won' },
  { label: '丢单', value: 'lost' }
];
const oppOptions = computed(() =>
  odb.opps.filter(isActiveOpp).map(o => ({ label: `${o.title}（${o.oppNo}）`, value: o.id }))
);

// ---------------------------------------------------------------- 新建商机
const createShow = ref(false);
const createForm = reactive({
  title: '',
  partnerId: '',
  customerName: '',
  region: '',
  line: '',
  amount: 100 as number | null,
  source: '伙伴报备' as OppSource,
  owner: '渠道部·赵磊',
  closeAt: ''
});
function openCreate(): void {
  createShow.value = true;
  Object.assign(createForm, {
    title: '',
    partnerId: '',
    customerName: '',
    region: '',
    line: '',
    amount: 100,
    source: '伙伴报备',
    owner: '渠道部·赵磊',
    closeAt: ''
  });
}
async function submitCreate(): Promise<void> {
  const ok = await createOpportunity({
    title: createForm.title,
    partnerId: createForm.partnerId,
    customerName: createForm.customerName,
    region: createForm.region,
    line: createForm.line,
    expectedAmount: createForm.amount ?? 0,
    source: createForm.source,
    owner: createForm.owner,
    expectedCloseAt: createForm.closeAt
  });
  if (ok) createShow.value = false;
}

// ---------------------------------------------------------------- 关闭商机（赢单/丢单）
const closeTarget = ref<Opportunity | null>(null);
const closeForm = reactive({ result: 'won' as 'won' | 'lost', reason: '', lessons: '', reviewer: '' });
function openClose(o: Opportunity): void {
  closeTarget.value = o;
  Object.assign(closeForm, { result: 'won', reason: '', lessons: '', reviewer: '' });
}
async function submitClose(): Promise<void> {
  if (!closeTarget.value) return;
  const ok = await closeOpp({
    id: closeTarget.value.id,
    result: closeForm.result,
    reason: closeForm.reason,
    lessons: closeForm.lessons,
    reviewer: closeForm.reviewer
  });
  if (ok) closeTarget.value = null;
}

// ---------------------------------------------------------------- 复盘补录
const reviewTarget = ref<Opportunity | null>(null);
const reviewForm = reactive({ reason: '', lessons: '', reviewer: '' });
function openReview(o: Opportunity): void {
  reviewTarget.value = o;
  Object.assign(reviewForm, { reason: o.closeNote ?? '', lessons: '', reviewer: '' });
}
async function submitReview(): Promise<void> {
  if (!reviewTarget.value) return;
  const ok = await backfillReview({
    oppId: reviewTarget.value.id,
    reason: reviewForm.reason,
    lessons: reviewForm.lessons,
    reviewer: reviewForm.reviewer
  });
  if (ok) reviewTarget.value = null;
}

// ---------------------------------------------------------------- 新建联合方案
const solShow = ref(false);
const solForm = reactive({
  oppId: '',
  title: '',
  amount: 100 as number | null,
  ourPct: 60 as number | null,
  partnerPct: 40 as number | null,
  submittedBy: ''
});
const solIssues = computed(() =>
  checkSolution({
    ourShare: (solForm.ourPct ?? 0) / 100,
    partnerShare: (solForm.partnerPct ?? 0) / 100,
    amount: solForm.amount ?? 0
  })
);
function openSolution(oppId?: string): void {
  solShow.value = true;
  Object.assign(solForm, { oppId: oppId ?? '', title: '', amount: 100, ourPct: 60, partnerPct: 40, submittedBy: '' });
}
async function submitSol(): Promise<void> {
  const ok = await createSolution({
    title: solForm.title,
    oppId: solForm.oppId,
    ourShare: (solForm.ourPct ?? 0) / 100,
    partnerShare: (solForm.partnerPct ?? 0) / 100,
    amount: solForm.amount ?? 0,
    submittedBy: solForm.submittedBy
  });
  if (ok) solShow.value = false;
}

defineExpose({ openCreate, openClose, openReview, openSolution });
</script>

<template>
  <div>
    <NModal
      :show="createShow"
      preset="card"
      title="报备新商机"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) createShow = false;
        }
      "
    >
      <p class="modal-info">
        仅「合格」主档伙伴可报备商机；新商机进入线索阶段，阶段概率由阶段自动推导，预计关闭日期必须晚于今天。
      </p>
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="商机名称">
          <NInput
            :value="createForm.title"
            placeholder="如：华东汽配产线追溯系统"
            @update:value="(v: string) => (createForm.title = v)"
          />
        </NFormItem>
        <NFormItem label="伙伴">
          <NSelect
            :value="createForm.partnerId || null"
            :options="partnerOptions"
            placeholder="仅合格伙伴"
            filterable
            @update:value="(v: string | null) => (createForm.partnerId = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="客户名称">
          <NInput
            :value="createForm.customerName"
            placeholder="最终客户"
            @update:value="(v: string) => (createForm.customerName = v)"
          />
        </NFormItem>
        <NFormItem label="区域">
          <NSelect
            :value="createForm.region || null"
            :options="regionOptions"
            placeholder="选择区域"
            @update:value="(v: string | null) => (createForm.region = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="产品线">
          <NSelect
            :value="createForm.line || null"
            :options="lineOptions"
            placeholder="选择产品线"
            @update:value="(v: string | null) => (createForm.line = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="预计金额(万)">
          <NInputNumber
            :value="createForm.amount"
            :min="1"
            class="num-input"
            @update:value="(v: number | null) => (createForm.amount = v)"
          />
        </NFormItem>
        <NFormItem label="来源">
          <NSelect
            :value="createForm.source"
            :options="sourceOptions"
            @update:value="(v: string | null) => (createForm.source = (v ?? '伙伴报备') as OppSource)"
          />
        </NFormItem>
        <NFormItem label="负责人">
          <NInput :value="createForm.owner" @update:value="(v: string) => (createForm.owner = v)" />
        </NFormItem>
        <NFormItem label="预计关闭">
          <NDatePicker
            type="date"
            value-format="yyyy-MM-dd"
            class="num-input"
            :formatted-value="createForm.closeAt || null"
            @update:formatted-value="(v: number | string | null) => (createForm.closeAt = v ? String(v) : '')"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="createShow = false">取消</NButton>
          <NButton type="primary" @click="submitCreate">创建商机</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="!!closeTarget"
      preset="card"
      title="关闭商机（赢单 / 丢单）"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) closeTarget = null;
        }
      "
    >
      <template v-if="closeTarget">
        <p class="modal-info">
          {{ closeTarget.title }}（{{ closeTarget.oppNo }}）· 预计 {{ closeTarget.expectedAmount }} 万。
          关闭必须填写原因与经验教训，同步生成赢单/丢单复盘，丢单也是复盘的输入。
        </p>
        <NForm label-placement="left" label-width="92" size="small">
          <NFormItem label="关闭结果">
            <NSelect
              :value="closeForm.result"
              :options="resultOptions"
              @update:value="(v: string | null) => (closeForm.result = (v ?? 'won') as 'won' | 'lost')"
            />
          </NFormItem>
          <NFormItem label="赢单/丢单原因">
            <NInput
              :value="closeForm.reason"
              placeholder="必填，可追溯"
              @update:value="(v: string) => (closeForm.reason = v)"
            />
          </NFormItem>
          <NFormItem label="经验教训">
            <NInput
              :value="closeForm.lessons"
              type="textarea"
              :rows="3"
              placeholder="必填，沉淀给后续商机复用"
              @update:value="(v: string) => (closeForm.lessons = v)"
            />
          </NFormItem>
          <NFormItem label="复盘人">
            <NInput
              :value="closeForm.reviewer"
              placeholder="必填"
              @update:value="(v: string) => (closeForm.reviewer = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="closeTarget = null">取消</NButton>
          <NButton type="primary" @click="submitClose">确认关闭</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="!!reviewTarget"
      preset="card"
      title="补录赢单 / 丢单复盘"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) reviewTarget = null;
        }
      "
    >
      <template v-if="reviewTarget">
        <p class="modal-info">
          {{ reviewTarget.title }} 已关闭（{{ reviewTarget.stage === 'won' ? '赢单' : '丢单' }}）但缺少复盘。
          补录不改变商机阶段，补齐后巡检不再点名。
        </p>
        <NForm label-placement="left" label-width="92" size="small">
          <NFormItem label="原因">
            <NInput
              :value="reviewForm.reason"
              placeholder="必填"
              @update:value="(v: string) => (reviewForm.reason = v)"
            />
          </NFormItem>
          <NFormItem label="经验教训">
            <NInput
              :value="reviewForm.lessons"
              type="textarea"
              :rows="3"
              placeholder="必填"
              @update:value="(v: string) => (reviewForm.lessons = v)"
            />
          </NFormItem>
          <NFormItem label="复盘人">
            <NInput
              :value="reviewForm.reviewer"
              placeholder="必填"
              @update:value="(v: string) => (reviewForm.reviewer = v)"
            />
          </NFormItem>
        </NForm>
      </template>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="reviewTarget = null">取消</NButton>
          <NButton type="primary" @click="submitReview">补录复盘</NButton>
        </NSpace>
      </template>
    </NModal>

    <NModal
      :show="solShow"
      preset="card"
      title="新建联合方案"
      :style="modalStyle"
      :mask-closable="false"
      @update:show="
        (v: boolean) => {
          if (!v) solShow = false;
        }
      "
    >
      <p class="modal-info">
        仅进行中商机可建联合方案；分成合计必须 100%、伙伴分成不超 50%，提交后进入审批，审批通过才生效。
      </p>
      <NForm label-placement="left" label-width="92" size="small">
        <NFormItem label="商机">
          <NSelect
            :value="solForm.oppId || null"
            :options="oppOptions"
            placeholder="仅进行中商机"
            filterable
            @update:value="(v: string | null) => (solForm.oppId = v ?? '')"
          />
        </NFormItem>
        <NFormItem label="方案名称">
          <NInput
            :value="solForm.title"
            placeholder="如：化工园区安全监测联合方案"
            @update:value="(v: string) => (solForm.title = v)"
          />
        </NFormItem>
        <NFormItem label="金额(万)">
          <NInputNumber
            :value="solForm.amount"
            :min="1"
            class="num-input"
            @update:value="(v: number | null) => (solForm.amount = v)"
          />
        </NFormItem>
        <NFormItem label="我方分成(%)">
          <NInputNumber
            :value="solForm.ourPct"
            :min="0"
            :max="100"
            class="num-input"
            @update:value="(v: number | null) => (solForm.ourPct = v)"
          />
        </NFormItem>
        <NFormItem label="伙伴分成(%)">
          <NInputNumber
            :value="solForm.partnerPct"
            :min="0"
            :max="100"
            class="num-input"
            @update:value="(v: number | null) => (solForm.partnerPct = v)"
          />
        </NFormItem>
        <NFormItem label="提交人">
          <NInput
            :value="solForm.submittedBy"
            placeholder="必填，复核人不得与其相同"
            @update:value="(v: string) => (solForm.submittedBy = v)"
          />
        </NFormItem>
      </NForm>
      <NAlert v-if="solIssues.length" type="warning" title="分成实时预检" class="issue-alert">
        {{ solIssues.join('；') }}
      </NAlert>
      <NAlert v-else type="success" title="分成预检通过" class="issue-alert">
        合计 100% 且伙伴分成在上限内，可提交审批。
      </NAlert>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="solShow = false">取消</NButton>
          <NButton type="primary" @click="submitSol">提交审批</NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.modal-info {
  margin: 0 0 12px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--pv-muted);
}
.num-input {
  width: 100%;
}
.issue-alert {
  margin-top: 4px;
}
</style>
