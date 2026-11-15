<script setup lang="ts">
/**
 * 合同详情页面
 *
 * 功能说明：
 * 1. 合同概览信息展示（需求2：顶部全宽「合同基本信息」卡内嵌 BasicInfo，是本页唯一的信息出口，
 *    原先折叠卡自写的标题/日期/负责人/甲乙方/金额摘要与右侧「收付款统计」卡是同一批数据的重复拷贝，已删）
 * 2. 多Tab页签展示（25个Tab，需求3：scrollable，页签超出宽度时出现左右箭头）
 * 3. 快捷操作（需求4：并入顶部操作栏的下拉，动作直接切到对应页签并打开其新增抽屉）
 */
import type { defineAsyncComponent } from 'vue';
import { computed, h, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NAlert,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDropdown,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NScrollbar,
  NSpace,
  NSpin,
  NStatistic,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
// 20261105-chenweihua 需求4把右侧「快捷操作」卡的 5 个按钮改成顶部下拉菜单（纯 label，不带图标），
// 右侧「收付款统计」卡与折叠卡里重复的 meta 行一并删除，故 Time/Person/DocumentText/Add/Cash/
// Card/Receipt 七个图标在本文件已无引用，留导入会被 no-unused-vars 判死，直接摘掉。
import { ArrowBackOutline, CheckmarkCircleOutline, CreateOutline, RefreshOutline } from '@vicons/ionicons5';
import type {
  ContractDetail,
  ContractStatus,
  ContractType,
  PaymentPlanItem,
  PaymentRecord,
  PaymentType
} from '../types';
// 20260825-修复：fetchContractDetail 实际定义在同级 api.ts（types.ts 仅有类型与 mapBackendToContractDetail）
import { fetchContractDetail } from '../api';
import { mapBackendToContractDetail } from '../types';

// ==================== 组件导入 ====================

import { fetchPaymentPlanList, fetchPaymentRecordList } from '../api';
import {
  BasicInfo,
  ContractAiTab,
  ContractArchiveTab,
  ContractChangeTab,
  ContractCounterpartyTab,
  ContractDisputeTab,
  ContractExecutingTab,
  ContractLifecycleTab,
  ContractOwnerTab,
  ContractPerformanceTab,
  ContractPermissionTab,
  ContractPostFulfillTab,
  ContractPreSignTab,
  ContractPurchaseTab,
  ContractReportTab,
  ContractRiskTab,
  ContractSettlementTab,
  ContractSignEntryTab,
  ContractSignTab,
  ContractStampTab,
  ContractSupplyTab,
  ContractTaskTab,
  ContractTemplateTab,
  ContractWorkOrderTab,
  InvoiceTab,
  PaymentTab
} from './components';

// ==================== 类型定义 ====================

/** Tab配置 */
interface TabConfig {
  key: string;
  label: string;
  component?: ReturnType<typeof defineAsyncComponent>;
}

// 20261105-chenweihua 需求2：原 StatisticsData / statistics / formatMoney 这一组「金额摘要」
// 只服务于折叠卡的 contract-amount-summary 与右侧「收付款统计」卡，两块都已在需求2/需求4中删除，
// 金额口径统一由 BasicInfo 的 amount-section 与收付款 Tab 的统计卡承担，故这里不再保留第三份计算。

interface RecentActivity {
  id: string;
  action: string;
  time: string;
  operator: string;
}

// ==================== 常量定义 ====================

/**
 * 25个Tab配置
 *
 * 20261105-chenweihua 需求2「三者合并信息去重」：基本信息不再占一个 Tab。
 * BasicInfo 已整体内嵌进页面顶部的全宽「合同基本信息」折叠卡，与折叠卡原先自写的
 * 标题/日期/负责人/甲乙方/金额摘要、右侧「收付款统计」卡是同一批信息的三份拷贝，
 * 现在只留 BasicInfo 这一份出口；Tab 里再放一次就成了同页两处重复，故删掉 basic 项。
 */
const TAB_LIST = [
  { key: 'payment', label: '收付款', component: PaymentTab },
  { key: 'invoice', label: '发票管理', component: InvoiceTab },
  { key: 'task', label: '合同任务', component: ContractTaskTab },
  { key: 'workorder', label: '合同工单', component: ContractWorkOrderTab },
  { key: 'change', label: '合同变更', component: ContractChangeTab },
  { key: 'settlement', label: '合同结算', component: ContractSettlementTab },
  { key: 'performance', label: '合同履约', component: ContractPerformanceTab },
  { key: 'risk', label: '合同风险', component: ContractRiskTab },
  { key: 'archive', label: '合同归档', component: ContractArchiveTab },
  { key: 'presign', label: '签订前管理', component: ContractPreSignTab },
  { key: 'executing', label: '执行中管理', component: ContractExecutingTab },
  { key: 'postfulfill', label: '履行后管理', component: ContractPostFulfillTab },
  { key: 'report', label: '合同报表', component: ContractReportTab },
  { key: 'supply', label: '合同供货', component: ContractSupplyTab },
  { key: 'purchase', label: '合同采购', component: ContractPurchaseTab },
  { key: 'owner', label: '合同负责人', component: ContractOwnerTab },
  { key: 'permission', label: '合同权限', component: ContractPermissionTab },
  { key: 'template', label: '合同范本库', component: ContractTemplateTab },
  { key: 'counterparty', label: '相对方管理', component: ContractCounterpartyTab },
  { key: 'lifecycle', label: '全生命周期', component: ContractLifecycleTab },
  { key: 'sign', label: '合同签署', component: ContractSignTab },
  { key: 'dispute', label: '纠纷案件', component: ContractDisputeTab },
  { key: 'stamp', label: '印章管理', component: ContractStampTab },
  { key: 'sign-entry', label: '签署入口', component: ContractSignEntryTab },
  { key: 'ai', label: 'AI机器人', component: ContractAiTab }
];

/** 状态映射 */
const STATUS_MAP: Record<
  ContractStatus,
  { label: string; type: 'default' | 'info' | 'success' | 'warning' | 'error' }
> = {
  '0': { label: '草稿', type: 'default' },
  '1': { label: '履行中', type: 'info' },
  '2': { label: '已违约', type: 'error' },
  '3': { label: '已到期', type: 'warning' },
  '4': { label: '已完成', type: 'success' },
  '5': { label: '已归档', type: 'default' }
};

/** 类型映射 */
const TYPE_MAP: Record<ContractType, { label: string; color: string }> = {
  '1': { label: '正式合同', color: '#0088fe' },
  '2': { label: '临时合同', color: '#e6a23c' },
  '3': { label: '编外合同', color: '#909399' }
};

/** 付款类型映射 */
const PAYMENT_TYPE_MAP: Record<PaymentType, { label: string; color: string }> = {
  '1': { label: '收款', color: '#67c23a' },
  '2': { label: '付款', color: '#0088fe' }
};

// ==================== 响应式数据 ====================

const route = useRoute();
const router = useRouter();
const message = useMessage();

/**
 * 合同ID
 *
 * 20261105-chenweihua 要兼容两种传参，缺一都进不了详情：
 *   - contract_contract_detail（elegant 自动生成，path 里没有 :id）→ id 走 query
 *   - oa_contract_detail（customRoutes 手工注册，path 是 'detail/:id'）→ id 走 params
 * 之前只读 query，从 /oa/contract/detail/xxx 进来时 contractId 恒为 undefined，
 * 页面直接落到「缺少合同ID，请从合同列表进入」的空态。
 */
const contractId = computed(() => (route.params.id ?? route.query.id) as string);

/** 合同详情数据 */
const contractDetail = ref<ContractDetail | null>(null);

/** 加载状态 */
const loading = ref(false);

/** 付款计划列表 */
const paymentPlanList = ref<PaymentPlanItem[]>([]);

/** 付款记录列表 */
const paymentRecordList = ref<PaymentRecord[]>([]);

/**
 * 当前Tab
 *
 * 20261105-chenweihua 需求2把基本信息从 Tab 里摘掉了（基本信息已整体进顶部折叠卡），
 * 默认值必须同步改掉：ref('basic') 指向一个不存在的页签名，NTabs 没有匹配 pane，
 * 首屏内容区会是一片空白。收付款是这页信息密度最高、最常被点的页签，定为默认。
 */
const currentTab = ref('payment');

/**
 * 需求11：元数据（创建人 / 创建时间 / 创建部门 / 采购来源）。
 * 原来这四条是 BasicInfo.vue 右下角一张独立的「元数据」卡，现按要求挪到顶部
 * 「合同编号」的右边，用文字键值对直接展示，BasicInfo 里那张卡随之删除（数据不丢，只是换位置）。
 * 只放有值的项：创建部门/采购来源为空时整项不渲染，沿用原卡 v-if 的口径，避免出现「创建部门：」空标签。
 * 注意 createDate 是映射层（types.ts mapBackendToContractDetail）承接后端 createTime 的唯一字段，
 * ContractDetail 类型上并没有 createTime，原卡里 `data.createDate || data.createTime` 的后半段是存量类型错误，这里不再沿用。
 */
const metaPairs = computed(() => {
  const d = contractDetail.value;
  if (!d) {
    return [];
  }
  return [
    { label: '创建人', value: d.createBy },
    { label: '创建时间', value: d.createDate ? d.createDate.substring(0, 10) : '' },
    { label: '创建部门', value: d.deptName },
    { label: '采购来源', value: d.purchase }
  ].filter(item => Boolean(item.value));
});

/** 最近动态（占位数据） */
const recentActivities = ref<RecentActivity[]>([
  { id: '1', action: '查看了合同详情', time: '2026-04-24 10:30', operator: '张三' },
  { id: '2', action: '更新了收付款计划', time: '2026-04-23 15:20', operator: '李四' },
  { id: '3', action: '上传了合同附件', time: '2026-04-22 09:15', operator: '王五' }
]);

// ==================== 方法定义 ====================

/** 获取状态标签类型 */
function getStatusType(status?: ContractStatus): 'default' | 'info' | 'success' | 'warning' | 'error' {
  return status ? (STATUS_MAP[status]?.type ?? 'default') : 'default';
}

/** 获取状态标签文本 */
function getStatusText(status?: ContractStatus): string {
  return status ? (STATUS_MAP[status]?.label ?? '未知') : '未知';
}

/** 获取类型标签文本 */
function getTypeText(type?: ContractType): string {
  return type ? (TYPE_MAP[type]?.label ?? '正式合同') : '正式合同';
}

/** 获取付款类型文本 */
function getPaymentTypeText(paymentType?: PaymentType): string {
  return paymentType ? (PAYMENT_TYPE_MAP[paymentType]?.label ?? '收款') : '收款';
}

/**
 * 各 Tab 组件通过 defineExpose 暴露的新增入口
 *
 * 20261105-chenweihua 这里只声明本文件真正会调用的方法名，且全部标成可选：
 * 组件实例是 defineExpose 的代理，方法名对不上时宁可什么都不做，也不能抛 TypeError。
 */
interface TabCreateHandle {
  openCreateDrawer?: () => void;
  openAddRecordDrawer?: () => void;
  handleAdd?: () => void;
}

/**
 * 快捷操作（需求4）
 *
 * 原来这 5 个按钮在右侧「快捷操作」卡里竖排堆着，而且一个 @click 都没绑，是纯装饰的死按钮。
 * 现在并入顶部操作栏收成一条下拉：既省出横向空间，也让每一项都真正生效——
 * 先把 currentTab 切到目标页签，等 NTabPane 挂载后再调子组件暴露的新增入口。
 *
 * 没有放「上传附件」：ContractFiles.vue 不接 contractId、也没有上传能力（附件列表靠父层传 list），
 * 本页没有可落地的入口，硬做成按钮就是一个点了没反应的假功能，等有附件上传接口后再补。
 */
const QUICK_ACTIONS: { key: string; label: string; open: keyof TabCreateHandle }[] = [
  { key: 'task', label: '新建任务', open: 'openCreateDrawer' },
  { key: 'payment', label: '添加收付款记录', open: 'openAddRecordDrawer' },
  { key: 'invoice', label: '添加发票', open: 'handleAdd' }
];

/** 已挂载 Tab 组件的实例，按 tab.key 存；组件卸载时由函数 ref 置回 null */
const tabRefs = ref<Record<string, TabCreateHandle | null>>({});

/** 模板函数 ref：v-for 里的 <component> 拿不到静态 ref 名，只能按 key 手工收集 */
function setTabRef(key: string, el: unknown): void {
  tabRefs.value[key] = (el as TabCreateHandle | null) ?? null;
}

/**
 * 执行快捷操作
 *
 * 必须先切页签再 nextTick：NTabs 的 pane 默认 display-directive="if"，
 * 非激活页签的组件根本没挂载，此刻 tabRefs 里还是 null。
 * 全程可选链兜底，对应组件没暴露入口时退化成「只切页签」，不会抛错。
 */
function handleQuickAction(key: string): void {
  const action = QUICK_ACTIONS.find(item => item.key === key);
  if (!action) return;
  currentTab.value = key;
  nextTick(() => tabRefs.value[key]?.[action.open]?.());
}

/** 加载合同详情 */
async function loadContractDetail(): Promise<void> {
  if (!contractId.value) {
    message.warning('缺少合同ID');
    return;
  }

  loading.value = true;

  try {
    const res = await fetchContractDetail(contractId.value);
    if (res?.code === '0' || res?.code === 0) {
      contractDetail.value = mapBackendToContractDetail(res.data as unknown as Record<string, unknown>);
    } else {
      message.error(res.message || '加载合同详情失败');
    }
  } catch (error) {
    console.error('加载合同详情失败:', error);
    message.error('加载合同详情失败');
  } finally {
    loading.value = false;
  }
}

/** 刷新数据 */
async function handleRefresh(): Promise<void> {
  await loadContractDetail();
  await loadPaymentData();
  message.success('刷新成功');
}

/** 加载收付款数据 */
async function loadPaymentData(): Promise<void> {
  if (!contractId.value) return;

  try {
    const [planRes, recordRes] = await Promise.all([
      fetchPaymentPlanList(contractId.value),
      fetchPaymentRecordList(contractId.value)
    ]);

    if (planRes?.code === '0' || planRes?.code === 0) {
      paymentPlanList.value = (planRes.data as PaymentPlanItem[]) ?? [];
    }

    if (recordRes?.code === '0' || recordRes?.code === 0) {
      paymentRecordList.value = (recordRes.data as PaymentRecord[]) ?? [];
    }
  } catch (error) {
    console.error('加载收付款数据失败:', error);
  }
}

/** 返回列表 */
function goBack(): void {
  router.push({ name: 'contract_contract_list' });
}

/** 编辑合同（20261105-chenweihua：'addcontract' 从未在路由表里存在过，点击必失败；统一走已注册的 oa_contract_add，编辑态由 query.type 区分） */
function goToEdit(): void {
  router.push({ name: 'oa_contract_add', query: { id: contractId.value, type: 'edit' } });
}

/** 完成合同 */
function handleComplete(): void {
  message.success('合同已完成');
}

/**
 * 监听路由参数变化
 * 20261105-chenweihua immediate 会让 setup 阶段就发一轮请求，原来紧跟其后的 onMounted 又原样调了
 * 一遍同样的三个接口，等于每次进详情页都白打两份。这里只保留 watch 这一个触发口。
 */
watch(
  contractId,
  () => {
    loadContractDetail();
    loadPaymentData();
  },
  { immediate: true }
);
</script>

<template>
  <div class="contract-details-page">
    <NSpin :show="loading">
      <!-- 无合同ID状态 -->
      <div v-if="!contractId" class="no-contract">
        <NEmpty description="缺少合同ID，请从合同列表进入">
          <template #extra>
            <NButton type="primary" @click="goBack">返回合同列表</NButton>
          </template>
        </NEmpty>
      </div>

      <!-- 未找到合同状态 -->
      <div v-else-if="!contractDetail && !loading" class="no-contract">
        <NEmpty description="未找到合同信息">
          <template #extra>
            <NButton type="primary" @click="handleRefresh">刷新</NButton>
          </template>
        </NEmpty>
      </div>

      <!--
 合同内容
           20261105-chenweihua 原来这里是 v-else，等于「合同详情还没数据、只是 loading=true」时也照样
           往下渲染，各 Tab 组件在数据为 null 的首帧集体抛 TypeError（基本信息/收付款等十余条）。
           改成 v-else-if="contractDetail"：数据到达前只留 NSpin 的转圈，不再拿 null 去渲染子组件。 
-->
      <div v-else-if="contractDetail" class="contract-content">
        <!-- 顶部操作栏 -->
        <NCard :bordered="false" class="toolbar-card">
          <div class="toolbar">
            <div class="toolbar-left">
              <NButton text @click="goBack">
                <template #icon>
                  <NIcon :component="ArrowBackOutline" aria-hidden="true" />
                </template>
                返回
              </NButton>
              <!-- 需求11：合同名称挪到「合同编号」左侧，顶部一行即「名称 + 编号 + 元数据」的身份信息。 -->
              <span class="contract-name">{{ contractDetail?.name || contractDetail?.contractName || '-' }}</span>
              <span class="contract-id">合同编号：{{ contractDetail?.no || contractDetail?.contractNo || '-' }}</span>
              <!-- 需求11：元数据渲染在「合同编号」右侧，取数与空值过滤见 script 里的 metaPairs。 -->
              <span v-for="item in metaPairs" :key="item.label" class="meta-pair">
                <span class="meta-pair-label">{{ item.label }}：</span>
                <span class="meta-pair-value">{{ item.value }}</span>
              </span>
              <!--
                需求1：三个标签统一成同一种外观（round + small）。
                原来「履行中」走 NTag 自带的 :type 配色、没有 size，是 28px 的圆角标签；
                「正式合同」「收款」是 22px 方角、靠内联 background/color 上色，三者高矮圆角全不一致，
                排在一行很割裂。现在统一 round size="small"，各自的色值仍由映射表下发。
              -->
              <NTag v-if="contractDetail?.status" :type="getStatusType(contractDetail?.status)" round size="small">
                {{ getStatusText(contractDetail?.status) }}
              </NTag>
              <NTag
                v-if="contractDetail?.type"
                round
                size="small"
                :style="{
                  backgroundColor: TYPE_MAP[contractDetail.type]?.color + '20',
                  color: TYPE_MAP[contractDetail.type]?.color
                }"
              >
                {{ getTypeText(contractDetail?.type) }}
              </NTag>
              <NTag
                v-if="contractDetail?.paymentType"
                round
                size="small"
                :style="{
                  backgroundColor: PAYMENT_TYPE_MAP[contractDetail.paymentType]?.color + '20',
                  color: PAYMENT_TYPE_MAP[contractDetail.paymentType]?.color
                }"
              >
                {{ getPaymentTypeText(contractDetail?.paymentType) }}
              </NTag>
            </div>

            <div class="toolbar-right">
              <NSpace>
                <!--
                  需求4：原右侧「快捷操作」卡里竖排的按钮全部迁到顶部操作栏，收成一条下拉，
                  最终顺序为 快捷操作 | 刷新 | 完成 | 编辑 —— 新增类入口放最左（频次最高、
                  和右侧原有按钮等价），刷新/完成/编辑这类页面级操作靠右，读序上也符合「先录入后处理」。
                -->
                <NDropdown trigger="click" :options="QUICK_ACTIONS" @select="handleQuickAction">
                  <NButton size="small">快捷操作</NButton>
                </NDropdown>
                <NButton size="small" @click="handleRefresh">
                  <template #icon>
                    <NIcon :component="RefreshOutline" aria-hidden="true" />
                  </template>
                  刷新
                </NButton>
                <NButton v-if="contractDetail?.status !== '4'" size="small" type="success" @click="handleComplete">
                  <template #icon>
                    <NIcon :component="CheckmarkCircleOutline" aria-hidden="true" />
                  </template>
                  完成
                </NButton>
                <NButton size="small" type="primary" @click="goToEdit">
                  <template #icon>
                    <NIcon :component="CreateOutline" aria-hidden="true" />
                  </template>
                  编辑
                </NButton>
              </NSpace>
            </div>
          </div>
        </NCard>

        <!-- 主要内容区 -->
        <!--
          合同基本信息（需求2「三者合并信息去重」后的唯一出口）
          20261105-chenweihua 两处改动：
          1) 整张卡提到 NGrid 之外做全宽。BasicInfo 内部本身就是 3 列网格（左 span=2 主信息 +
             右 span=1 的参与方/合同内容/关联信息/元数据四张小卡），再套进外层 NGrid 的 span=2
             就只剩 2/3 宽，右边那一列会被挤得换行错位。
          2) 卡体只留一个 <BasicInfo>。原先这里自写的合同标题、签署/开始/结束三组日期、负责人与
             部门、甲乙方、四项金额摘要，和 BasicInfo 的内容是同一批数据；右侧「收付款统计」卡是
             第三份拷贝（正是需求里选中的那三处 div）。三份合一，重复字段不再自写。
        -->
        <!--
          需求12：删除「合同基本信息」这张标题行。它原本还自带一个「收起/展开」按钮，
          标题没了、按钮就没有作用对象，故连同 basicInfoCollapsed 状态、NCollapseTransition
          外壳和 .card-header 样式一起清掉，卡内只剩 BasicInfo 一个子组件。
        -->
        <NCard :bordered="false">
          <!--
            BasicInfo 的 prop 名是 data（不是 contract-data）：名字对不上时它收到的是 undefined，
            组件一渲染就抛「Cannot read properties of undefined (reading 'no')」（实测详情页
            连报 no / partyA / content / belongProject / createBy 五条），基本信息整块空白。
            {} 兜底只是为满足 ContractDetail 的非空类型，真正渲染时机由外层
            v-else-if="contractDetail" 保证。
          -->
          <BasicInfo :data="contractDetail || ({} as ContractDetail)" />
        </NCard>

        <!--
          Tab 区与右侧动态：基本信息卡已抽到全宽，这里只剩「左侧页签 + 右侧最近动态」两列。
          需求2 去重后右列的「收付款统计」「快捷操作」两张卡也已删除。
        -->
        <NGrid :cols="3" :x-gap="16" :y-gap="16" style="margin-top: 16px">
          <NGi :span="2">
            <!-- Tab页签区 -->
            <NCard :bordered="false">
              <NTabs v-model:value="currentTab" type="line" :tabs-padding="8" scrollable animated>
                <NTabPane v-for="tab in TAB_LIST" :key="tab.key" :name="tab.key" :tab="tab.label">
                  <!-- 收付款Tab使用实际组件 -->
                  <PaymentTab
                    v-if="tab.key === 'payment'"
                    :ref="el => setTabRef(tab.key, el)"
                    :contract-data="contractDetail"
                    :payment-plan-list="paymentPlanList"
                    :payment-record-list="paymentRecordList"
                    @refresh="loadPaymentData"
                  />
                  <!-- 其他Tab使用动态组件或占位 -->
                  <!--
 20261105-chenweihua 原来这里为「合同任务」单独写了一个显式分支，
                       把 taskList（父层内存副本）和 create/update/delete/addComment 四个事件传下去，
                       父层的处理函数只往数组里 push/splice，刷新即丢。现在任务 Tab 自己对接后端接口，
                       只需要 contract-id / contract-data，落进下面通用分支即可，特例删掉。 
-->
                  <component
                    :is="tab.component"
                    v-else-if="tab.component"
                    :ref="el => setTabRef(tab.key, el)"
                    :contract-id="contractId"
                    :contract-data="contractDetail"
                  />
                  <NEmpty v-else :description="`${tab.label}功能开发中...`" />
                </NTabPane>
              </NTabs>
            </NCard>
          </NGi>

          <!-- 右侧：最近动态（需求2/4：原「收付款统计」「快捷操作」两卡已分别并入基本信息卡与顶部下拉） -->
          <NGi>
            <NCard title="最近动态" :bordered="false">
              <template #extra>
                <NButton text type="primary" size="tiny">查看全部</NButton>
              </template>
              <div class="recent-activities">
                <div v-for="activity in recentActivities" :key="activity.id" class="activity-item">
                  <div class="activity-dot"></div>
                  <div class="activity-content">
                    <div class="activity-action">{{ activity.action }}</div>
                    <div class="activity-meta">
                      <span>{{ activity.operator }}</span>
                      <span class="separator">|</span>
                      <span>{{ activity.time }}</span>
                    </div>
                  </div>
                </div>
                <NEmpty v-if="recentActivities.length === 0" description="暂无动态" size="small" />
              </div>
            </NCard>
          </NGi>
        </NGrid>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.contract-details-page {
  /* 20261108-chenweihua:页面四周间距由布局层 page-host（p-16px）统一注入，
     根元素不再自带 16px，避免内外两层留白叠加 */
  padding: 0;
  min-height: 100%;
}

.no-contract {
  padding: 100px;
  text-align: center;
  background: rgb(var(--container-bg-color));
  border-radius: 8px;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left {
  display: flex;
  /* 需求11 后这一行多了「合同名称」和四条元数据，窄屏必须允许换行，否则右侧按钮组会被挤出可视区 */
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}

/* 需求11：合同名称是这一行的主语，字号/字重高于编号与元数据，形成「名称 > 编号 > 元数据」的层级 */
.contract-name {
  font-size: 15px;
  font-weight: 600;
  color: #1f2225;
}

.toolbar-right {
  display: flex;
  align-items: center;
}

.contract-id {
  font-size: 13px;
  color: var(--text-2);
}

/* 需求11：顶部元数据文字键值对，沿用原「元数据」卡的弱化配色（标签浅灰、值中灰），13px 与编号同基准 */
.meta-pair {
  font-size: 13px;
  white-space: nowrap;
}

.meta-pair-label {
  color: var(--text-3);
}

.meta-pair-value {
  color: var(--text-2);
}

.contract-content {
  /* 内容区 */
}

:deep(.n-card) {
  border-radius: 8px;
}

/*
 * 20261105-chenweihua 需求2/4 一并删除的失效样式：
 * .contract-header/.contract-title/.contract-meta/.meta-item/.meta-separator/
 * .contract-amount-summary 及 .amount-* —— 折叠卡里自写的标题、meta 行、金额摘要已整体交给
 * BasicInfo（样式在 BasicInfo.vue 内 scoped 定义）；
 * 需求12 又删除了 .card-header ——「合同基本信息」标题行连同「收起/展开」按钮整体去掉后该选择器不再有命中节点。
 * .statistics-section / .stat-item / .stat-label / .stat-value / .progress-wrapper —— 右侧「收付款统计」卡已删；
 * .quick-actions —— 右侧「快捷操作」卡已改成顶部 NDropdown。
 * 这些选择器在本文件模板中已无任何命中节点，留着就是死代码。
 */
.recent-activities {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.activity-item {
  display: flex;
  gap: 12px;
  position: relative;
}

.activity-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 4px;
  top: 16px;
  bottom: -16px;
  width: 1px;
  background: var(--hover-bg-color);
}

.activity-dot {
  width: 8px;
  height: 8px;
  background: rgb(var(--primary-color));
  border-radius: 50%;
  flex-shrink: 0;
  margin-top: 4px;
}

.activity-content {
  flex: 1;
  min-width: 0;
}

.activity-action {
  font-size: 13px;
  color: var(--text-1);
  margin-bottom: 4px;
}

.activity-meta {
  font-size: 12px;
  color: var(--text-3);
  display: flex;
  gap: 4px;
}

.separator {
  color: #e8e8e8;
}

.tab-placeholder {
  padding: 40px;
  text-align: center;
  color: var(--text-3);
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.tab-placeholder p {
  margin: 8px 0;
}

.tab-loading {
  padding: 40px;
  text-align: center;
  color: var(--text-2);
}
</style>
