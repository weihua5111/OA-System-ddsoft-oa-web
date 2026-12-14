<script setup lang="ts">
/**
 * 合同起草（演示数据版，五步向导）
 *
 * 20261204-chenweihua：宿主原 AddContract.vue 走真实接口，字段是扁平的
 * 单页表单；演示环境需要一条能走通的起草链路，因此以 contract-demo 的
 * 向导版为主。向导串起「基本信息 → 条款与期限 → 收付款计划 → 履约任务 →
 * 确认提交」，提交时同步写入合同、条款引用、收付款计划与履约任务四张表。
 * 宿主列表页仍以模态方式复用原 AddContract.vue，这里只服务独立路由。
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NDatePicker,
  NEmpty,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NIcon,
  NInput,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NStep,
  NSteps,
  NTag,
  useMessage
} from 'naive-ui';
import { ArrowLeftOutlined, ArrowRightOutlined, CheckOutlined, DeleteOutlined, PlusOutlined } from '@vicons/antd';
import PageHeader from '../demo/components/page-header.vue';
import {
  addPlan,
  addTask,
  attachClauses,
  createContract,
  getClauseList,
  getContractById,
  getCounterpartyList,
  getPaymentPlans,
  getTasks,
  getTemplateById,
  getTemplateList,
  updateContract
} from '../demo/api';
import { CONTRACT_TYPE_MAP, DEPARTMENTS, DIRECTION_MAP, RISK_LEVEL_MAP, STAFF_POOL } from '../demo/constants';
import type { Clause, Contract, ContractType, PayDirection, RiskLevel } from '../demo/types';

const route = useRoute();
const router = useRouter();
const message = useMessage();

/** 编辑态：外壳内新建传 ?edit=，宿主详情页「编辑」按钮传 ?id= */
const editId = ((route.query.edit || route.query.id) as string) || '';
const templateQueryId = (route.query.templateId as string) || '';
const isEdit = Boolean(editId);

/* ------------------------------ 表单模型 ------------------------------ */
const form = reactive({
  name: '',
  type: 'sale' as ContractType,
  amount: 0,
  partyA: '',
  partyB: '',
  owner: '',
  ownerDept: '',
  signDate: Date.now(),
  effectiveDate: Date.now(),
  expiryDate: Date.now() + 365 * 86400000,
  riskLevel: 'low' as RiskLevel,
  settlementClause: '',
  keyClauses: [] as string[]
});

const rules = {
  name: { required: true, message: '请填写合同名称', trigger: ['blur', 'input'] },
  // 20261204-chenweihua：amount 是 number，规则必须声明 type: 'number'。
  // 不声明时 async-validator 按 string 校验，数字一律判为不合法，且 rule.message
  // 会覆盖掉真实的 "is not a string" 提示，表现为「金额明明填了却报请填写合同金额」。
  amount: { required: true, type: 'number' as const, message: '请填写合同金额', trigger: ['blur', 'change'] },
  partyA: { required: true, message: '请选择甲方（我方）', trigger: ['blur', 'change'] },
  partyB: { required: true, message: '请选择乙方（相对方）', trigger: ['blur', 'change'] },
  owner: { required: true, message: '请选择负责人', trigger: ['blur', 'change'] },
  ownerDept: { required: true, message: '请选择所属部门', trigger: ['blur', 'change'] }
};

const clauseOptions = [
  {
    label: '保密条款',
    value: '双方应对本合同内容及履行过程中知悉的对方商业秘密承担保密义务，未经书面同意不得向第三方披露。'
  },
  {
    label: '知识产权',
    value: '合同履行过程中产生的知识产权归属另行约定；未约定部分归合同相对方各自所有，不得擅自使用。'
  },
  {
    label: '不可抗力',
    value: '因不可抗力不能履行合同的，应及时书面通知对方并提供证明，可部分或全部免除责任。'
  },
  {
    label: '违约责任',
    value: '任何一方违约应承担违约责任，造成损失的应赔偿守约方直接经济损失，赔偿上限不超过合同总金额。'
  },
  {
    label: '争议解决',
    value: '因本合同发生的争议，双方应友好协商解决；协商不成的，提交合同签订地有管辖权的人民法院诉讼解决。'
  },
  { label: '合同变更', value: '经双方协商一致，可书面变更或解除本合同；变更协议与本合同具有同等法律效力。' }
];

/* ------------------------------ 相对方 / 模板 / 条款库 ------------------------------ */
const cpOptions = ref<{ label: string; value: string }[]>([]);
const templates = ref<{ id: string; name: string; category: string }[]>([]);
const selectedTemplate = ref<string | null>(null);
const clauseLib = ref<Clause[]>([]);
const selectedClauseIds = ref<string[]>([]);

const clauseLibOptions = computed(() => clauseLib.value.map(c => ({ label: `${c.code} ${c.title}`, value: c.id })));
const selectedRestricted = computed(() =>
  clauseLib.value.filter(c => selectedClauseIds.value.includes(c.id) && c.type === 'restricted')
);

async function applyTemplate(tplId: string | null) {
  if (!tplId) return;
  const t = templates.value.find(x => x.id === tplId);
  if (!t) return;
  // 用模板正文补全结算条款与关键条款（已有内容不覆盖）
  const detail = await getTemplateById(tplId);
  const sections = detail?.sections ?? [];
  const paySection = sections.find(s => /结算|支付|付款/.test(`${s.title}${s.content}`));
  if (!form.settlementClause) {
    form.settlementClause =
      paySection?.content ?? '付款方式：银行转账；开具增值税专用发票；付款节点以本合同付款计划为准。';
  }
  if (!form.keyClauses.length) {
    form.keyClauses = sections.length
      ? sections.slice(0, 5).map(s => `${s.title}：${s.content}`)
      : clauseOptions.slice(0, 4).map(c => c.value);
  }
  message.success(`已应用模板《${t.name}》，条款已带入`);
}

/* ------------------------------ 收付款计划 ------------------------------ */
interface PlanRow {
  name: string;
  direction: PayDirection;
  ratio: number;
  amount: number;
  planDate: number;
  condition: string;
}

const plans = ref<PlanRow[]>([
  {
    name: '预付款（30%）',
    direction: 'pay',
    ratio: 30,
    amount: 0,
    planDate: Date.now() + 30 * 86400000,
    condition: '合同签订后 10 个工作日内支付'
  }
]);

function syncPlanAmount(i: number) {
  if (form.amount > 0 && plans.value[i].ratio > 0) {
    plans.value[i].amount = Math.round((form.amount * plans.value[i].ratio) / 100);
  }
}

function syncAllPlanAmount() {
  plans.value.forEach((_, i) => syncPlanAmount(i));
}

function addPlanRow() {
  plans.value.push({
    name: `付款节点 ${plans.value.length + 1}`,
    direction: 'pay',
    ratio: 0,
    amount: 0,
    planDate: Date.now() + (plans.value.length + 1) * 90 * 86400000,
    condition: ''
  });
}

function removePlanRow(i: number) {
  plans.value.splice(i, 1);
}

/* ------------------------------ 履约任务 ------------------------------ */
const TASK_TYPES = [
  { label: '里程碑', value: 'milestone' },
  { label: '交付物', value: 'delivery' },
  { label: '验收', value: 'acceptance' },
  { label: '维保', value: 'maintenance' },
  { label: '其他', value: 'other' }
];

interface TaskRow {
  title: string;
  type: string;
  assignee: string;
  dueDate: number;
  priority: 'high' | 'medium' | 'low';
  description: string;
}

const tasks = ref<TaskRow[]>([]);

function addTaskRow() {
  tasks.value.push({
    title: '',
    type: 'milestone',
    assignee: form.owner || STAFF_POOL[0],
    dueDate: Date.now() + 60 * 86400000,
    priority: 'medium',
    description: ''
  });
}

function removeTaskRow(i: number) {
  tasks.value.splice(i, 1);
}

/* ------------------------------ 初始化 ------------------------------ */
onMounted(async () => {
  const [cps, tpls, cls] = await Promise.all([
    getCounterpartyList({ page: 1, pageSize: 200, keyword: '' }),
    getTemplateList({ page: 1, pageSize: 100 }),
    getClauseList({ page: 1, pageSize: 100, status: 'enabled' })
  ]);
  cpOptions.value = cps.list.map(c => ({ label: `${c.shortName}（${c.name}）`, value: c.id }));
  templates.value = tpls.list;
  clauseLib.value = cls.list;

  // 从模板库「套用起草」进入：自动选中并应用模板
  if (templateQueryId && !isEdit) {
    const t = templates.value.find(x => x.id === templateQueryId);
    if (t) {
      selectedTemplate.value = t.id;
      const catMap: Record<string, ContractType> = {
        销售类: 'sale',
        采购类: 'purchase',
        服务类: 'service',
        人力资源类: 'labor',
        工程类: 'framework',
        战略类: 'framework',
        其他类: 'other'
      };
      form.type = t.category ? (catMap[t.category] ?? 'other') : form.type;
      await applyTemplate(t.id);
      message.success(`已套用模板《${t.name}》，请完善合同信息`);
    }
  }

  if (!isEdit || !editId) return;

  const [c, p, t] = await Promise.all([getContractById(editId), getPaymentPlans(editId), getTasks(editId)]);
  if (!c) {
    message.warning('未找到该合同，已切换为新建模式');
    return;
  }
  form.name = c.name;
  form.type = c.type;
  form.amount = c.amount;
  form.owner = c.owner;
  form.ownerDept = c.ownerDept;
  form.signDate = new Date(c.signDate).getTime();
  form.effectiveDate = new Date(c.effectiveDate).getTime();
  form.expiryDate = new Date(c.expiryDate).getTime();
  form.riskLevel = c.riskLevel;
  form.settlementClause = c.settlementClause;
  form.keyClauses = [...c.keyClauses];
  // 相对方通过名称匹配
  const cpA = cpOptions.value.find(o => o.label.includes(c.partyA.slice(0, 6)));
  const cpB = cpOptions.value.find(o => o.label.includes(c.partyB.slice(0, 6)));
  form.partyA = cpA?.value ?? c.partyA;
  form.partyB = cpB?.value ?? c.partyB;

  if (p.length) {
    plans.value = p.map(x => ({
      name: x.name,
      direction: x.direction,
      ratio: x.ratio,
      amount: x.amount,
      planDate: new Date(x.planDate).getTime(),
      condition: x.condition
    }));
  }
  if (t.length) {
    tasks.value = t.map(x => ({
      title: x.title,
      type: x.type,
      assignee: x.assignee,
      dueDate: new Date(x.dueDate).getTime(),
      priority: x.priority,
      description: x.description ?? ''
    }));
  }
});

/* ------------------------------ 步骤与提交 ------------------------------ */
const current = ref(0);
const formRef = ref<InstanceType<typeof NForm> | null>(null);
/**
 * 提交结果（20261204-chenweihua）
 *
 * 演示数据写的是本地 mock 库，宿主合同列表/详情读的是真实接口，两者不互通。
 * 若提交后直接跳台账，用户会看到「刚建完却不在列表里」。因此提交成功后
 * 留在本页展示结果屏，并给出去向明确的两个入口（收付款台账 / 再建一份）。
 */
const created = ref<Contract | null>(null);
const createdStat = reactive({ plans: 0, tasks: 0, clauses: 0 });

async function goNext() {
  if (current.value === 0) {
    // 20261204-chenweihua：不能写成 `const err = await validate().catch(e => e); if (err) return`。
    // 新版 Naive 的 validate() 成功时 resolve 的是对象（{}），对象恒为真，
    // 会把「下一步」永久卡在第 1 步且不报任何错。只能靠 reject 判断失败。
    try {
      await formRef.value?.validate();
    } catch {
      return;
    }
  }
  if (current.value === 2 && form.amount <= 0) {
    message.warning('请先在基本信息中填写合同金额');
    return;
  }
  current.value += 1;
}

function goPrev() {
  current.value -= 1;
}

const canSubmit = computed(() => {
  if (form.amount <= 0) return false;
  // 20261204-chenweihua：确认页是第 5 步（current === 4）。原条件写的是 3，
  // 导致提交按钮在确认页恒为 disabled，永远点不下去。
  return plans.value.every(p => p.amount > 0) && current.value === 4;
});

function fmtDay(v: number): string {
  const d = new Date(v);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function partyName(id: string): string {
  return cpOptions.value.find(o => o.value === id)?.label.split('（')[0] ?? id;
}

async function submit() {
  if (!canSubmit.value) return;
  const base: Partial<Contract> = {
    name: form.name,
    type: form.type,
    amount: form.amount,
    owner: form.owner,
    ownerDept: form.ownerDept,
    signDate: fmtDay(form.signDate),
    effectiveDate: fmtDay(form.effectiveDate),
    expiryDate: fmtDay(form.expiryDate),
    riskLevel: form.riskLevel,
    settlementClause: form.settlementClause || undefined,
    keyClauses: form.keyClauses,
    partyA: partyName(form.partyA),
    partyB: partyName(form.partyB),
    status: 'pending'
  };

  const loading = message.loading('正在提交…', { duration: 0 });
  try {
    let contractId = editId;
    if (isEdit && editId) {
      await updateContract(editId, base);
    } else {
      const c = await createContract(base);
      contractId = c.id;
    }
    if (!contractId) {
      loading.destroy();
      message.error('合同编号生成失败，请重试');
      return;
    }
    // 条款库引用：建立合同-条款关系并记录偏离判定（编辑态不重复挂载，避免重复引用）
    if (!isEdit && selectedClauseIds.value.length) {
      await attachClauses(contractId, selectedClauseIds.value);
    }
    // 收付款计划与履约任务都按录入顺序落库（页面按创建序展示），因此串行写入
    /* eslint-disable no-await-in-loop */
    for (const p of plans.value) {
      await addPlan({
        contractId,
        name: p.name,
        direction: p.direction,
        ratio: p.ratio,
        amount: p.amount,
        planDate: fmtDay(p.planDate),
        condition: p.condition
      });
    }
    for (const t of tasks.value.filter(x => x.title.trim())) {
      await addTask({
        contractId,
        title: t.title,
        type: t.type as 'milestone' | 'delivery' | 'acceptance' | 'maintenance' | 'other',
        assignee: t.assignee,
        dueDate: fmtDay(t.dueDate),
        priority: t.priority,
        progress: 0,
        description: t.description
      });
    }
    /* eslint-enable no-await-in-loop */
    loading.destroy();
    message.success(isEdit ? '合同已更新' : '合同已创建并进入待签订状态');
    if (isEdit) {
      router.push('/oa/contract/homes/list');
      return;
    }
    createdStat.plans = plans.value.length;
    createdStat.tasks = tasks.value.filter(t => t.title.trim()).length;
    createdStat.clauses = selectedClauseIds.value.length;
    created.value = (await getContractById(contractId)) ?? null;
  } catch {
    loading.destroy();
    message.error('提交失败，请检查填写内容');
  }
}

/** 再建一份：清空向导状态回到第一步 */
function createAnother() {
  created.value = null;
  current.value = 0;
  Object.assign(form, {
    name: '',
    type: 'sale' as ContractType,
    amount: 0,
    partyA: '',
    partyB: '',
    owner: '',
    ownerDept: '',
    signDate: Date.now(),
    effectiveDate: Date.now(),
    expiryDate: Date.now() + 365 * 86400000,
    riskLevel: 'low' as RiskLevel,
    settlementClause: '',
    keyClauses: []
  });
  plans.value = [
    {
      name: '预付款（30%）',
      direction: 'pay',
      ratio: 30,
      amount: 0,
      planDate: Date.now() + 30 * 86400000,
      condition: '合同签订后 10 个工作日内支付'
    }
  ];
  tasks.value = [];
  selectedClauseIds.value = [];
  selectedTemplate.value = null;
  createdStat.plans = 0;
  createdStat.tasks = 0;
  createdStat.clauses = 0;
}

const planTotal = computed(() => plans.value.reduce((s, p) => s + p.amount, 0));
</script>

<template>
  <div class="create-page ct-demo-page">
    <PageHeader
      :title="isEdit ? '编辑合同' : '合同起草'"
      kicker="CONTRACT DRAFTING"
      :subtitle="
        isEdit
          ? '调整合同要素后重新提交，变更将同步至台账'
          : '向导式录入：基本信息 → 条款与期限 → 收付款计划 → 履约任务 → 确认提交'
      "
      :refresh="false"
    >
      <NButton size="small" secondary @click="router.push('/oa/contract/homes/list')">
        <template #icon><NIcon :component="ArrowLeftOutlined" /></template>
        返回台账
      </NButton>
    </PageHeader>

    <!-- 提交结果屏：演示数据不进宿主台账，留在这里给出明确去向 -->
    <NCard v-if="created" :bordered="false" class="result-card !shadow-sm">
      <div class="result-head">
        <div class="result-badge"><NIcon :component="CheckOutlined" /></div>
        <div>
          <h2 class="result-title">合同已创建</h2>
          <p class="result-sub">已以「待签订」状态写入演示数据，可在收付款台账与履约跟踪中看到对应节点。</p>
        </div>
      </div>
      <NGrid :cols="24" :x-gap="16" responsive="screen" item-responsive class="result-grid">
        <NGridItem span="24 m:8">
          <div class="result-cell">
            <span class="result-label">合同编号</span>
            <span class="result-value mono">{{ created.contractNo }}</span>
          </div>
        </NGridItem>
        <NGridItem span="24 m:8">
          <div class="result-cell">
            <span class="result-label">合同名称</span>
            <span class="result-value">{{ created.name }}</span>
          </div>
        </NGridItem>
        <NGridItem span="24 m:8">
          <div class="result-cell">
            <span class="result-label">合同金额</span>
            <span class="result-value numeric">¥{{ created.amount.toLocaleString() }}</span>
          </div>
        </NGridItem>
        <NGridItem span="24 m:8">
          <div class="result-cell">
            <span class="result-label">收付款节点</span>
            <span class="result-value numeric">{{ createdStat.plans }} 个</span>
          </div>
        </NGridItem>
        <NGridItem span="24 m:8">
          <div class="result-cell">
            <span class="result-label">履约任务</span>
            <span class="result-value numeric">{{ createdStat.tasks }} 个</span>
          </div>
        </NGridItem>
        <NGridItem span="24 m:8">
          <div class="result-cell">
            <span class="result-label">引用条款</span>
            <span class="result-value numeric">{{ createdStat.clauses }} 条</span>
          </div>
        </NGridItem>
      </NGrid>
      <NSpace :size="8" class="result-actions">
        <NButton type="primary" @click="router.push('/oa/contract/homes/payments')">去收付款台账</NButton>
        <NButton @click="createAnother">再建一份</NButton>
        <NButton quaternary @click="router.push('/oa/contract/homes/list')">返回合同列表</NButton>
      </NSpace>
    </NCard>

    <template v-else>
      <div class="step-bar enterprise-card">
        <!--
 20261204-chenweihua：本仓库的 n-steps 按 1 起计数（current=0 时全部 wait-status），
           而页面内容用 0 起的 current 判断，因此这里必须 +1，否则步骤条整体比内容慢一格 
-->
        <NSteps :current="current + 1" size="small">
          <NStep title="基本信息" description="合同要素" />
          <NStep title="条款与期限" description="权利义务" />
          <NStep title="收付款计划" description="资金安排" />
          <NStep title="履约任务" description="关键节点" />
          <NStep title="确认提交" description="预览与保存" />
        </NSteps>
      </div>

      <NCard :bordered="false" class="!shadow-sm">
        <!-- 第 1 步：基本信息 -->
        <template v-if="current === 0">
          <NForm ref="formRef" :model="form" :rules="rules" label-placement="left" :label-width="132">
            <NGrid :cols="24" :x-gap="20" responsive="screen" item-responsive>
              <NGridItem span="24 m:12">
                <NFormItem label="合同名称" path="name">
                  <NInput v-model:value="form.name" placeholder="如：年度云服务采购合同" clearable />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:12">
                <NFormItem label="合同类型" required>
                  <NSelect
                    v-model:value="form.type"
                    :options="Object.entries(CONTRACT_TYPE_MAP).map(([v, m]) => ({ label: m.label, value: v }))"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:12">
                <NFormItem label="合同金额" path="amount">
                  <NInputNumber
                    v-model:value="form.amount"
                    :min="0"
                    :step="10000"
                    w-full
                    placeholder="元"
                    @update:value="syncAllPlanAmount"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:12">
                <NFormItem label="风险等级" required>
                  <NRadioGroup v-model:value="form.riskLevel">
                    <NRadio v-for="(m, k) in RISK_LEVEL_MAP" :key="k" :value="k">
                      <NTag size="small" :type="m.tag" :bordered="false">{{ m.label }}</NTag>
                    </NRadio>
                  </NRadioGroup>
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:12">
                <NFormItem label="甲方（我方）" path="partyA">
                  <NSelect
                    v-model:value="form.partyA"
                    :options="cpOptions"
                    filterable
                    clearable
                    placeholder="选择我方主体（默认思软信息科技集团）"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:12">
                <NFormItem label="乙方（相对方）" path="partyB">
                  <NSelect
                    v-model:value="form.partyB"
                    :options="cpOptions"
                    filterable
                    clearable
                    placeholder="选择合作相对方"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:12">
                <NFormItem label="负责人" path="owner">
                  <NSelect
                    v-model:value="form.owner"
                    :options="STAFF_POOL.map(s => ({ label: s, value: s }))"
                    filterable
                    clearable
                    placeholder="选择合同负责人"
                  />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:12">
                <NFormItem label="所属部门" path="ownerDept">
                  <NSelect
                    v-model:value="form.ownerDept"
                    :options="DEPARTMENTS.map(d => ({ label: d, value: d }))"
                    clearable
                  />
                </NFormItem>
              </NGridItem>
            </NGrid>
            <NAlert type="info" :show-icon="false" class="mt-2">
              <div class="flex items-center justify-between gap-4 py-1">
                <span class="text-13px text-gray-600">可基于标准模板快速起草，模板将自动带入常用条款语料。</span>
                <NSelect
                  v-model:value="selectedTemplate"
                  :options="templates.map(t => ({ label: `${t.name}（${t.category}）`, value: t.id }))"
                  placeholder="选择模板…"
                  clearable
                  class="!w-72"
                  size="small"
                  @update:value="applyTemplate"
                />
              </div>
            </NAlert>
          </NForm>
        </template>

        <!-- 第 2 步：条款与期限 -->
        <template v-else-if="current === 1">
          <NForm label-placement="left" :label-width="120">
            <NGrid :cols="24" :x-gap="20" responsive="screen" item-responsive>
              <NGridItem span="24 m:8">
                <NFormItem label="签订日期" required>
                  <NDatePicker v-model:value="form.signDate" type="date" w-full />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:8">
                <NFormItem label="生效日期" required>
                  <NDatePicker v-model:value="form.effectiveDate" type="date" w-full />
                </NFormItem>
              </NGridItem>
              <NGridItem span="24 m:8">
                <NFormItem label="到期日期" required>
                  <NDatePicker v-model:value="form.expiryDate" type="date" w-full />
                </NFormItem>
              </NGridItem>
            </NGrid>
            <NFormItem label="引用条款">
              <div class="w-full">
                <NSelect
                  v-model:value="selectedClauseIds"
                  multiple
                  filterable
                  clearable
                  :options="clauseLibOptions"
                  :max-tag-count="4"
                  placeholder="从条款库选择标准条款，保存后自动建立引用与偏离记录"
                />
                <div class="clause-hint">
                  已选 {{ selectedClauseIds.length }} 条标准条款
                  <span v-if="selectedRestricted.length" class="clause-warn">
                    · 含 {{ selectedRestricted.length }} 条受限条款（{{
                      selectedRestricted.map(c => c.title).join('、')
                    }}），保存后将标记为重大偏离
                  </span>
                </div>
              </div>
            </NFormItem>
            <NFormItem label="结算条款">
              <NInput
                v-model:value="form.settlementClause"
                type="textarea"
                :rows="3"
                placeholder="约定结算方式、开票要求、付款账户与对账周期等"
              />
            </NFormItem>
            <NFormItem label="关键条款">
              <NCheckboxGroup v-model:value="form.keyClauses">
                <div class="grid grid-cols-1 w-full gap-2 md:grid-cols-2">
                  <NCheckbox v-for="c in clauseOptions" :key="c.label" :value="c.value" class="text-13px">
                    {{ c.label }}
                  </NCheckbox>
                </div>
              </NCheckboxGroup>
            </NFormItem>
            <NAlert v-if="form.keyClauses.length" type="success" :show-icon="false" class="mt-2">
              <div class="max-h-32 overflow-auto pr-2">
                <p v-for="(c, i) in form.keyClauses" :key="i" class="mb-1 text-13px text-gray-600">
                  {{ i + 1 }}. {{ c }}
                </p>
              </div>
            </NAlert>
          </NForm>
        </template>

        <!-- 第 3 步：收付款计划 -->
        <template v-else-if="current === 2">
          <div class="mb-3 flex items-center justify-between">
            <span class="text-14px font-semibold">
              资金安排（{{ plans.length }} 个节点，合计 ¥{{ planTotal.toLocaleString() }}）
            </span>
            <NButton size="small" @click="addPlanRow">
              <template #icon>
                <NIcon><PlusOutlined /></NIcon>
              </template>
              添加节点
            </NButton>
          </div>
          <NSpace vertical :size="12">
            <NCard v-for="(p, i) in plans" :key="i" size="small" :bordered="true">
              <NGrid :cols="24" :x-gap="12" responsive="screen" item-responsive>
                <NGridItem span="24 m:6 l:2">
                  <NInput v-model:value="p.name" placeholder="节点名称" size="small" />
                </NGridItem>
                <NGridItem span="24 m:6 l:1">
                  <NSelect
                    v-model:value="p.direction"
                    :options="Object.entries(DIRECTION_MAP).map(([v, m]) => ({ label: m.label, value: v }))"
                    size="small"
                  />
                </NGridItem>
                <NGridItem span="24 m:6 l:1">
                  <NInputNumber
                    v-model:value="p.ratio"
                    :min="0"
                    :max="100"
                    size="small"
                    placeholder="占比%"
                    @update:value="syncPlanAmount(i)"
                  />
                </NGridItem>
                <NGridItem span="24 m:6 l:2">
                  <NInputNumber v-model:value="p.amount" :min="0" size="small" placeholder="金额（元）" w-full />
                </NGridItem>
                <NGridItem span="24 m:6 l:3">
                  <NDatePicker v-model:value="p.planDate" type="date" size="small" w-full />
                </NGridItem>
                <NGridItem span="24 m:6 l:5">
                  <NInput v-model:value="p.condition" placeholder="支付条件，如：验收合格后 15 日内" size="small" />
                </NGridItem>
                <NGridItem span="24 m:6 l:1">
                  <NButton
                    quaternary
                    circle
                    size="small"
                    type="error"
                    :disabled="plans.length <= 1"
                    @click="removePlanRow(i)"
                  >
                    <template #icon>
                      <NIcon><DeleteOutlined /></NIcon>
                    </template>
                  </NButton>
                </NGridItem>
              </NGrid>
            </NCard>
          </NSpace>
        </template>

        <!-- 第 4 步：履约任务 -->
        <template v-else-if="current === 3">
          <div class="mb-3 flex items-center justify-between">
            <span class="text-14px font-semibold">履约关键任务（可选，建议覆盖交付与验收）</span>
            <NButton size="small" @click="addTaskRow">
              <template #icon>
                <NIcon><PlusOutlined /></NIcon>
              </template>
              添加任务
            </NButton>
          </div>
          <NEmpty v-if="!tasks.length" description="暂未添加履约任务，可直接跳过" class="py-8" />
          <NSpace vertical :size="12">
            <NCard v-for="(t, i) in tasks" :key="i" size="small" :bordered="true">
              <NGrid :cols="24" :x-gap="12" responsive="screen" item-responsive>
                <NGridItem span="24 m:6 l:2">
                  <NInput v-model:value="t.title" placeholder="任务名称，如：系统交付" size="small" />
                </NGridItem>
                <NGridItem span="24 m:6 l:1">
                  <NSelect v-model:value="t.type" :options="TASK_TYPES" size="small" />
                </NGridItem>
                <NGridItem span="24 m:6 l:1">
                  <NSelect
                    v-model:value="t.assignee"
                    :options="STAFF_POOL.map(s => ({ label: s, value: s }))"
                    size="small"
                    filterable
                  />
                </NGridItem>
                <NGridItem span="24 m:6 l:2">
                  <NDatePicker v-model:value="t.dueDate" type="date" size="small" w-full />
                </NGridItem>
                <NGridItem span="24 m:6 l:1">
                  <NSelect
                    v-model:value="t.priority"
                    :options="[
                      { label: '高', value: 'high' },
                      { label: '中', value: 'medium' },
                      { label: '低', value: 'low' }
                    ]"
                    size="small"
                  />
                </NGridItem>
                <NGridItem span="24 m:6 l:4">
                  <NInput v-model:value="t.description" placeholder="任务说明（可选）" size="small" />
                </NGridItem>
                <NGridItem span="24 m:6 l:1">
                  <NButton quaternary circle size="small" type="error" @click="removeTaskRow(i)">
                    <template #icon>
                      <NIcon><DeleteOutlined /></NIcon>
                    </template>
                  </NButton>
                </NGridItem>
              </NGrid>
            </NCard>
          </NSpace>
        </template>

        <!-- 第 5 步：确认提交 -->
        <template v-else>
          <div class="mb-3 text-14px font-semibold">合同信息确认</div>
          <NGrid :cols="24" :x-gap="16" responsive="screen" item-responsive class="mb-2">
            <NGridItem span="24 m:8">
              <NCard size="small" title="基本信息" :bordered="true">
                <p class="mb-1 text-14px font-medium">{{ form.name }}</p>
                <p class="mb-1 text-13px text-gray-500">
                  {{ CONTRACT_TYPE_MAP[form.type].label }} · {{ RISK_LEVEL_MAP[form.riskLevel].label }}
                </p>
                <p class="text-13px text-gray-500">
                  金额 ¥{{ form.amount.toLocaleString() }} · 负责人 {{ form.owner }}（{{ form.ownerDept }}）
                </p>
              </NCard>
            </NGridItem>
            <NGridItem span="24 m:8">
              <NCard size="small" title="期限" :bordered="true">
                <p class="mb-1 text-13px text-gray-500">
                  签订 {{ fmtDay(form.signDate) }} → 生效 {{ fmtDay(form.effectiveDate) }}
                </p>
                <p class="text-13px text-gray-500">到期 {{ fmtDay(form.expiryDate) }}</p>
              </NCard>
            </NGridItem>
            <NGridItem span="24 m:8">
              <NCard size="small" title="资金安排" :bordered="true">
                <p class="mb-1 text-13px text-gray-500">{{ plans.length }} 个收付款节点</p>
                <p class="text-13px text-gray-500">合计 ¥{{ planTotal.toLocaleString() }}</p>
              </NCard>
            </NGridItem>
          </NGrid>
          <NAlert type="info" :show-icon="false" class="mb-2">
            <div class="text-13px text-gray-600">
              提交后合同将以「待签订」状态进入台账，可在详情页持续维护收付款流水、履约任务与变更记录（审批流程不在本演示范围内）。
            </div>
          </NAlert>
        </template>

        <!-- 底部操作 -->
        <div class="mt-6 flex items-center justify-between border-t pt-4">
          <NButton :disabled="current === 0" @click="goPrev">
            <template #icon>
              <NIcon><ArrowLeftOutlined /></NIcon>
            </template>
            上一步
          </NButton>
          <NSpace>
            <NButton quaternary @click="router.push('/oa/contract/homes/list')">取消</NButton>
            <NButton v-if="current < 4" type="primary" @click="goNext">
              下一步
              <template #icon>
                <NIcon><ArrowRightOutlined /></NIcon>
              </template>
            </NButton>
            <NButton v-else type="primary" :disabled="!canSubmit" @click="submit">
              <template #icon>
                <NIcon><CheckOutlined /></NIcon>
              </template>
              {{ isEdit ? '保存修改' : '提交创建' }}
            </NButton>
          </NSpace>
        </div>
      </NCard>
    </template>
  </div>
</template>

<style scoped>
.create-page {
  max-width: 1180px;
  margin: 0 auto;
  padding: 2px 0 24px;
}
.step-bar {
  padding: 16px 20px 6px;
  margin-bottom: 14px;
}
.step-bar :deep(.n-step-content) {
  padding-bottom: 12px;
}
.step-bar :deep(.n-step-content__description) {
  font-size: 11.5px;
}
.clause-hint {
  font-size: 11.5px;
  color: var(--ink-muted);
  margin-top: 6px;
  line-height: 1.6;
}
.clause-warn {
  color: #b45309;
}

/* 提交结果屏 */
.result-card {
  max-width: 880px;
  margin: 0 auto;
}
.result-head {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding-bottom: 18px;
  border-bottom: 1px solid var(--line);
}
.result-badge {
  flex: none;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--primary-color) / 0.12);
  color: rgb(var(--primary-color));
  font-size: 19px;
}
.result-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: var(--ink);
}
.result-sub {
  margin: 5px 0 0;
  font-size: 13px;
  color: var(--ink-muted);
  line-height: 1.6;
}
.result-grid {
  padding: 18px 0 6px;
}
.result-cell {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 14px;
  border-radius: 10px;
  background: rgb(var(--base-text-color) / 0.03);
  min-width: 0;
}
.result-label {
  font-size: 12px;
  color: var(--ink-muted);
}
.result-value {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.result-actions {
  padding-top: 16px;
  border-top: 1px solid var(--line);
}
</style>
