<script setup lang="ts">
/**
 * 合同基础信息组件
 *
 * 展示合同基本信息、数据卡片、详细信息网格布局
 * 参考 ProjectDetails.vue 风格设计
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDivider,
  NEmpty,
  NGi,
  NGrid,
  NIcon,
  NPopover,
  NSpin,
  NTag,
  NTooltip,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import {
  ArrowForwardOutline,
  BusinessOutline,
  CallOutline,
  CheckmarkCircleOutline,
  CopyOutline,
  DocumentTextOutline,
  PersonOutline
} from '@vicons/ionicons5';
import { getLocale } from '@/utils/format';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';
import type {
  ContractDetail,
  ContractMember,
  ContractMemberType,
  ContractStatus,
  ContractType,
  PaymentType
} from '../../types';
import { CONTRACT_MEMBER_TYPE_MAP, CONTRACT_STATUS_MAP, CONTRACT_TYPE_MAP, PAYMENT_TYPE_MAP } from '../../types';

/**
 * 后端详情实际会下发、但共享 ContractDetail 尚未声明的联系人/项目字段。
 * 仅在本视图做交叉类型补全（字段均可选），不改变运行时取值。
 */
type BasicContractDetail = ContractDetail & {
  partyAContact?: string;
  partyAPhone?: string;
  partyBContact?: string;
  partyBPhone?: string;
  projectId?: string | number;
  projectName?: string;
};

/** 成员对象在部分后端聚合数据里以 name/photo 而非 userName/userImage 下发 */
type BasicContractMember = ContractMember & {
  name?: string;
  photo?: string;
};

interface Props {
  /** 合同详情数据 */
  data: BasicContractDetail;
  /** 加载状态 */
  loading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  loading: false
});

const router = useRouter();
const message = useMessage();

/** 复制成功的反馈 */
const copySuccess = ref(false);

/** 复制合同编号 */
async function handleCopyContractNo() {
  const contractNo = props.data.no || props.data.contractNo || '';
  if (!contractNo) {
    message.warning('合同编号为空');
    return;
  }

  try {
    await navigator.clipboard.writeText(contractNo);
    copySuccess.value = true;
    message.success('复制成功');
    setTimeout(() => {
      copySuccess.value = false;
    }, 2000);
  } catch {
    message.error('复制失败');
  }
}

/** 格式化金额显示 */
function formatMoney(amount: number | undefined, precision = 2): string {
  if (amount === undefined || amount === null) {
    return '0.00';
  }
  return amount.toLocaleString(getLocale(), {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision
  });
}

/** 格式化日期（截取年月日） */
function formatDate(dateStr: string | undefined): string {
  if (!dateStr) {
    return '-';
  }
  return dateStr.substring(0, 10);
}

/** 获取状态类型映射 */
function getStatusType(status?: string): 'default' | 'info' | 'success' | 'warning' | 'error' {
  const typeMap: Record<string, 'default' | 'info' | 'success' | 'warning' | 'error'> = {
    '0': 'default',
    '1': 'info',
    '2': 'error',
    '3': 'warning',
    '4': 'success',
    '5': 'default'
  };
  return typeMap[status || '0'] || 'default';
}

/** 获取状态标签配置 */
function getStatusConfig(status?: string) {
  return CONTRACT_STATUS_MAP[status as ContractStatus] || CONTRACT_STATUS_MAP['0'];
}

/** 获取合同类型配置 */
function getContractTypeConfig(type?: string) {
  return CONTRACT_TYPE_MAP[type as ContractType] || CONTRACT_TYPE_MAP['1'];
}

/** 获取付款类型配置 */
function getPaymentTypeConfig(type?: string) {
  return PAYMENT_TYPE_MAP[type as PaymentType] || PAYMENT_TYPE_MAP['1'];
}

/** 获取成员类型配置 */
function getMemberTypeConfig(type?: string) {
  return CONTRACT_MEMBER_TYPE_MAP[type as ContractMemberType] || CONTRACT_MEMBER_TYPE_MAP['0'];
}

/** 负责人列表 */
const principals = computed<BasicContractMember[]>(() => {
  if (!props.data.contractMember) {
    return [];
  }
  return props.data.contractMember.filter(m => m.type === '2');
});

/** 参与人列表 */
const participants = computed<BasicContractMember[]>(() => {
  if (!props.data.contractMember) {
    return [];
  }
  return props.data.contractMember.filter(m => m.type === '0');
});

/** 抄送人列表 */
const ccPersonnel = computed<BasicContractMember[]>(() => {
  if (!props.data.cCpersonnel) {
    return props.data.contractMember?.filter(m => m.type === '1') || [];
  }
  return props.data.cCpersonnel;
});

/** 合同甲方 */
const partyAContact = computed(() => {
  return props.data.partyA || '-';
});

/** 合同乙方 */
const partyBContact = computed(() => {
  return props.data.partyB || '-';
});

/** 合同丙方 */
const partyCContact = computed(() => {
  return props.data.partyC || null;
});

/** 合同丁方 */
const partyDContact = computed(() => {
  return props.data.partyD || null;
});

/** 质保期显示文本 */
const warrantyText = computed(() => {
  if (!props.data.qualityCount) {
    return '-';
  }
  const unitMap: Record<string, string> = {
    '1': '天',
    '2': '周',
    '3': '月',
    '4': '年'
  };
  return `${props.data.qualityCount}${unitMap[props.data.qualityUnit || '1'] || '天'}`;
});

/**
 * 需求14：日期键值对（签订/生效/到期/质保）。
 * 取值口径与改前的 .date-grid 四块完全一致，只是渲染形态由「图标底色块」变成「文字键值对」，
 * 位置也从独立的一节挪到「合同编号」这一行的右侧，故这里只做取数，不加任何新逻辑。
 * 必须排在 warrantyText 之后：本数组在 computed 里读 warrantyText.value。
 */
const datePairs = computed(() => [
  { label: '签订日期', value: formatDate(props.data.signTime || props.data.signingDate) },
  { label: '生效日期', value: formatDate(props.data.startTime || props.data.startDate) },
  { label: '到期日期', value: formatDate(props.data.endTime || props.data.endDate) },
  { label: '质保期', value: warrantyText.value }
]);

/** 质保开始时间 */
const warrantyStartDate = computed(() => {
  if (!props.data.qualityStartDate) {
    return null;
  }
  return formatDate(props.data.qualityStartDate);
});

/** 合同进度百分比 */
const contractProgress = computed(() => {
  if (!props.data.contractMoney) {
    return 0;
  }
  const total = props.data.contractMoney;
  const received = props.data.gathering || 0;
  const paid = props.data.payment || 0;
  const amount = props.data.paymentType === '2' ? received : paid;
  return Math.min(100, Math.round((amount / total) * 100));
});

/** 获取头像URL */
function getAvatarUrl(member: BasicContractMember): string {
  if (member.userImage) {
    return `/api${member.userImage}`;
  }
  if (member.photo) {
    return `/api${member.photo}`;
  }
  return '/image/touxiang.svg';
}

/** 跳转项目详情 */
function goToProject(projectId: string | number | undefined) {
  if (!projectId) return;
  router.push({ name: 'projectdetails', query: { projectId: String(projectId) } });
}

/**
 * 跳转子合同详情
 *
 * 20261105-chenweihua 修两处：
 *   1) 'contractdetail' 这个路由名全项目都不存在，点击直接失配；
 *   2) 就算名字对，详情页取的是 query.id（现兼容 params.id），这里传的却是 contractId，
 *      参数名不一致会让目标页 contractId 恒空、显示「缺少合同ID」。
 * oa_contract_detail 的 path 是 'detail/:id'，所以用 params 传，语义最贴合。
 */
function goToSubContract(contractId: string | number | undefined) {
  if (!contractId) return;
  router.push({ name: 'oa_contract_detail', params: { id: String(contractId) } });
}

/** 是否显示甲方联系人信息 */
const hasPartyAContact = computed(() => {
  return Boolean(props.data.partyAContact || props.data.partyAPhone);
});

/** 是否显示乙方联系人信息 */
const hasPartyBContact = computed(() => {
  return Boolean(props.data.partyBContact || props.data.partyBPhone);
});
</script>

<template>
  <NSpin :show="loading">
    <div class="contract-basic-info">
      <NGrid :cols="3" :x-gap="16" :y-gap="16">
        <!-- 左侧：合同核心信息卡片 -->
        <NGi :span="2">
          <NCard :bordered="false" class="info-card left-card">
            <!-- 合同标题区 -->
            <div class="contract-header">
              <div class="contract-no-row">
                <span class="contract-no-label">合同编号：</span>
                <span class="contract-no-value">{{ data.no || data.contractNo || '-' }}</span>
                <NTooltip>
                  <template #trigger>
                    <NButton quaternary circle size="tiny" class="copy-btn" @click="handleCopyContractNo">
                      <template #icon>
                        <NIcon
                          :component="copySuccess ? CheckmarkCircleOutline : CopyOutline"
                          :class="{ 'copy-success': copySuccess }"
                          aria-hidden="true"
                        />
                      </template>
                    </NButton>
                  </template>
                  {{ copySuccess ? '已复制' : '复制合同编号' }}
                </NTooltip>

                <!--
                  需求14：签订/生效/到期/质保四个日期，原来是带图标底色块的 2×2 网格，
                  改成纯文字键值对横向排在「合同编号」这一行的右边。
                  用 v-for 而不是四段重复标签：四项结构完全一致，只有 label/value 两列，
                  数组一处定义（见 script 里的 datePairs），以后增删字段只动数据不动模板。
                -->
                <div class="date-pairs">
                  <span v-for="item in datePairs" :key="item.label" class="date-pair">
                    <span class="date-pair-label">{{ item.label }}：</span>
                    <span class="date-pair-value">{{ item.value }}</span>
                  </span>
                </div>
              </div>
              <h2 class="contract-title">{{ data.name || data.contractName || '-' }}</h2>
              <div class="contract-tags">
                <NTag :color="{ color: getContractTypeConfig(data.type).color, textColor: '#fff' }" round>
                  {{ getContractTypeConfig(data.type).label }}
                </NTag>
                <NTag :type="getStatusType(data.status)" round>
                  {{ getStatusConfig(data.status).label }}
                </NTag>
                <NTag :type="data.paymentType === '2' ? 'info' : 'success'" round>
                  {{ getPaymentTypeConfig(data.paymentType).label }}
                </NTag>
              </div>
            </div>

            <NDivider />

            <!-- 金额信息区 -->
            <div class="amount-section">
              <div class="amount-card primary">
                <div class="amount-label">合同总金额</div>
                <div class="amount-value primary">
                  <span class="currency">￥</span>
                  <span class="money">{{ formatMoney(data.contractMoney || data.amount) }}</span>
                </div>
              </div>

              <!--
                需求13：一行三个金额卡。原来「已付/待付」被包在 .amount-stats 里竖排成一列，
                和左侧「合同总金额」拼起来一行只有两块；现在三块都是 .amount-section（3 列等宽网格）
                的直接子项，包裹层删掉——同一网格下的三个格子不需要再多一层盒模型。
              -->
              <div class="amount-stat-item">
                <div class="stat-label">
                  {{ data.paymentType === '2' ? '已收金额' : '已付金额' }}
                </div>
                <div class="stat-value success">
                  ￥{{ formatMoney(data.paymentType === '2' ? data.gathering : data.payment) }}
                </div>
              </div>
              <div class="amount-stat-item">
                <div class="stat-label">
                  {{ data.paymentType === '2' ? '待收金额' : '待付金额' }}
                </div>
                <div class="stat-value warning">
                  ￥{{
                    formatMoney(
                      data.paymentType === '2'
                        ? (data.contractMoney || data.amount || 0) - (data.gathering || 0)
                        : (data.contractMoney || data.amount || 0) - (data.payment || 0)
                    )
                  }}
                </div>
              </div>
            </div>

            <!-- 负责人信息 -->
            <NDivider>合同负责人</NDivider>
            <div class="principal-section">
              <div v-if="principals.length > 0" class="principal-list">
                <div v-for="principal in principals" :key="principal.userId" class="principal-item">
                  <NAvatar :size="40" round :src="getAvatarUrl(principal)" />
                  <div class="principal-info">
                    <div class="principal-name">{{ principal.userName || principal.name || '-' }}</div>
                    <div class="principal-dept">{{ data.deptName || '-' }}</div>
                  </div>
                </div>
              </div>
              <div v-else-if="data.principalName" class="principal-item single">
                <NAvatar
                  :size="40"
                  round
                  :src="data.principalImage ? `/api${data.principalImage}` : '/image/touxiang.svg'"
                />
                <div class="principal-info">
                  <div class="principal-name">{{ data.principalName }}</div>
                  <div class="principal-dept">{{ data.deptName || '-' }}</div>
                </div>
              </div>
              <NEmpty v-else description="暂无负责人信息" :show-icon="false" size="small" />
            </div>

            <!-- 参与人信息 -->
            <template v-if="participants.length > 0">
              <NDivider>参与人</NDivider>
              <div class="members-section">
                <div class="member-group">
                  <div class="member-avatars">
                    <NPopover v-for="member in participants" :key="member.userId" trigger="hover" placement="bottom">
                      <!--
 20261105-chenweihua 触发元素必须放进 #trigger：原先头像和人员卡片一起平铺在默认插槽，
                           NPopover 取不到 trigger，渲染即抛 [naive/getFirstSlotVNode]: slot[trigger] is empty，
                           并连带抛 [vueuc/follower]: slot[default] should have exactly one child。
                           本夹具合同参与人为空所以没暴露，一旦有参与人就会刷屏。抄送人处同理。
-->
                      <template #trigger>
                        <NAvatar :size="32" round :src="getAvatarUrl(member)" />
                      </template>
                      <div class="user-popover">
                        <div class="user-name">{{ member.userName || member.name }}</div>
                        <div class="user-role">{{ getMemberTypeConfig(member.type).label }}</div>
                      </div>
                    </NPopover>
                  </div>
                  <span v-if="participants.length > 5" class="member-count">+{{ participants.length - 5 }}</span>
                </div>
              </div>
            </template>

            <!-- 抄送人信息 -->
            <template v-if="ccPersonnel.length > 0">
              <NDivider>抄送人</NDivider>
              <div class="members-section">
                <div class="member-group">
                  <div class="member-avatars">
                    <NPopover v-for="member in ccPersonnel" :key="member.userId" trigger="hover" placement="bottom">
                      <!-- 20261105-chenweihua 触发元素放进 #trigger，原因见「参与人」处注释 -->
                      <template #trigger>
                        <NAvatar :size="32" round :src="getAvatarUrl(member)" />
                      </template>
                      <div class="user-popover">
                        <div class="user-name">{{ member.userName || member.name }}</div>
                        <div class="user-role">抄送人</div>
                      </div>
                    </NPopover>
                  </div>
                </div>
              </div>
            </template>
          </NCard>
        </NGi>

        <!-- 右侧：详细信息网格 -->
        <NGi>
          <!-- 参与方信息卡片 -->
          <NCard title="参与方信息" :bordered="false" class="info-card">
            <div class="party-section">
              <!-- 甲方 -->
              <div class="party-item">
                <div class="party-header">
                  <span class="party-label">甲方</span>
                </div>
                <div class="party-content">
                  <div class="party-name">{{ partyAContact }}</div>
                  <div v-if="hasPartyAContact" class="party-contact">
                    <span v-if="data.partyAContact">
                      <NIcon :component="PersonOutline" aria-hidden="true" />
                      {{ data.partyAContact }}
                    </span>
                    <span v-if="data.partyAPhone">
                      <NIcon :component="CallOutline" aria-hidden="true" />
                      {{ data.partyAPhone }}
                    </span>
                  </div>
                </div>
              </div>

              <NDivider />

              <!-- 乙方 -->
              <div class="party-item">
                <div class="party-header">
                  <span class="party-label">乙方</span>
                </div>
                <div class="party-content">
                  <div class="party-name">{{ partyBContact }}</div>
                  <div v-if="hasPartyBContact" class="party-contact">
                    <span v-if="data.partyBContact">
                      <NIcon :component="PersonOutline" aria-hidden="true" />
                      {{ data.partyBContact }}
                    </span>
                    <span v-if="data.partyBPhone">
                      <NIcon :component="CallOutline" aria-hidden="true" />
                      {{ data.partyBPhone }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- 丙方（可选） -->
              <template v-if="partyCContact">
                <NDivider />
                <div class="party-item">
                  <div class="party-header">
                    <span class="party-label">丙方</span>
                  </div>
                  <div class="party-content">
                    <div class="party-name">{{ partyCContact }}</div>
                  </div>
                </div>
              </template>

              <!-- 丁方（可选） -->
              <template v-if="partyDContact">
                <NDivider />
                <div class="party-item">
                  <div class="party-header">
                    <span class="party-label">丁方</span>
                  </div>
                  <div class="party-content">
                    <div class="party-name">{{ partyDContact }}</div>
                  </div>
                </div>
              </template>
            </div>
          </NCard>

          <!-- 合同内容卡片 -->
          <NCard title="合同内容" :bordered="false" class="info-card" style="margin-top: 16px">
            <template #header-extra>
              <NTag v-if="data.content" size="small" type="info">详细内容</NTag>
            </template>
            <NCollapse v-if="data.content" :accordion="false">
              <NCollapseItem title="合同内容" name="content">
                <div class="content-text" v-html="sanitizeRichTextHtml(data.content)"></div>
              </NCollapseItem>
            </NCollapse>
            <NEmpty v-else description="暂无合同内容" :show-icon="false" size="small" />

            <template v-if="data.important">
              <NDivider />
              <div class="section-block">
                <div class="section-title">
                  <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                  重要条款
                </div>
                <div class="section-content">{{ data.important }}</div>
              </div>
            </template>

            <template v-if="data.remarks || data.remark">
              <NDivider />
              <div class="section-block">
                <div class="section-title">
                  <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                  说明备注
                </div>
                <div class="section-content">{{ data.remarks || data.remark }}</div>
              </div>
            </template>
          </NCard>

          <!-- 关联信息卡片 -->
          <NCard title="关联信息" :bordered="false" class="info-card" style="margin-top: 16px">
            <div class="relation-section">
              <!-- 关联项目 -->
              <div class="relation-item">
                <div class="relation-label">
                  <NIcon :component="BusinessOutline" aria-hidden="true" />
                  关联项目
                </div>
                <div class="relation-content">
                  <template v-if="data.belongProject || data.projectId">
                    <span
                      class="relation-link"
                      role="button"
                      tabindex="0"
                      @click="goToProject(data.belongProject || data.projectId)"
                      @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                      @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                    >
                      {{ data.projectName || '查看项目' }}
                      <NIcon :component="ArrowForwardOutline" aria-hidden="true" />
                    </span>
                  </template>
                  <span v-else class="relation-empty">暂无关联项目</span>
                </div>
              </div>

              <NDivider />

              <!-- 子合同 -->
              <div class="relation-item">
                <div class="relation-label">
                  <NIcon :component="DocumentTextOutline" aria-hidden="true" />
                  子合同
                </div>
                <div class="relation-content">
                  <template v-if="data.subclassList && data.subclassList.length > 0">
                    <div class="subcontract-list">
                      <span
                        v-for="sub in data.subclassList"
                        :key="sub.contractId"
                        class="relation-link"
                        role="button"
                        tabindex="0"
                        @click="goToSubContract(sub.contractId)"
                        @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
                        @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
                      >
                        {{ sub.contractName || sub.contractId }}
                        <NIcon :component="ArrowForwardOutline" aria-hidden="true" />
                      </span>
                    </div>
                  </template>
                  <span v-else class="relation-empty">暂无子合同</span>
                </div>
              </div>
            </div>
          </NCard>
        </NGi>
      </NGrid>
    </div>
  </NSpin>
</template>

<style scoped>
.contract-basic-info {
  padding: 8px 0;
}

.info-card {
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
}

.info-card :deep(.n-card-header) {
  padding: 12px 16px;
  font-weight: 600;
}

/* 合同标题区 */
.contract-header {
  padding: 8px 0;
}

.contract-no-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.contract-no-label {
  font-size: 13px;
  color: var(--text-2);
}

.contract-no-value {
  font-size: 13px;
  color: var(--text-1);
  font-family: var(--font-mono);
}

.copy-btn {
  opacity: 0.6;
  transition: opacity 0.2s;
}

.copy-btn:hover {
  opacity: 1;
}

.copy-success {
  color: #67c23a;
}

.contract-title {
  margin: 0 0 12px 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
  line-height: 1.4;
}

.contract-tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* 金额区域：需求13 —— 合同总金额 / 已付(收) / 待付(收) 三块等宽并排。
   用 grid 而不是 flex：三列宽度由 grid-template-columns 一次定死，
   少一张卡时也不会把剩下的卡拉宽变形，等宽等高都由网格天然保证。 */
.amount-section {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16px;
  align-items: stretch;
}

.amount-card {
  padding: 16px;
  border-radius: 8px;
  background: linear-gradient(135deg, #0088fe 0%, #0055cc 100%);
  color: #fff;
}

.amount-card.primary {
  background: linear-gradient(135deg, #0088fe 0%, #0055cc 100%);
}

.amount-label {
  font-size: 13px;
  opacity: 0.9;
  margin-bottom: 8px;
}

.amount-value {
  display: flex;
  align-items: baseline;
}

.amount-value .currency {
  font-size: 16px;
  font-weight: 500;
}

.amount-value .money {
  font-size: 28px;
  font-weight: 700;
  font-family: var(--font-sans);
}

/* 需求13：原 .amount-stats 包裹层已删（两块不再竖排），三格直接同层并排，内边距与总金额卡对齐 */
.amount-stat-item {
  padding: 16px;
  background: #f9f9f9;
  border-radius: 8px;
}

.stat-label {
  font-size: 12px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.stat-value {
  font-size: 16px;
  font-weight: 600;
}

.stat-value.success {
  color: #67c23a;
}

.stat-value.warning {
  color: #e6a23c;
}

/* 需求14：日期由独立一节（带图标底色块的 2×2 网格）改成文字键值对，挂在「合同编号」行右侧。
   .date-pairs 自身用 flex 横向排 4 项；左内边距 + 分隔线把它与编号/复制按钮在视觉上分组，
   窄容器下整行 flex-wrap 换行，4 项也一起换行，不会挤压编号。 */
.date-pairs {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
  margin-left: 8px;
  padding-left: 16px;
  border-left: 1px solid var(--line-color);
}

.date-pair {
  font-size: 13px;
  white-space: nowrap;
}

.date-pair-label {
  color: var(--text-2);
}

.date-pair-value {
  color: var(--text-1);
  font-weight: 500;
}

/* 负责人区域 */
.principal-section {
  padding: 8px 0;
}

.principal-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.principal-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.principal-info {
  flex: 1;
}

.principal-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-1);
}

.principal-dept {
  font-size: 12px;
  color: var(--text-3);
}

/* 成员区域 */
.members-section {
  padding: 8px 0;
}

.member-group {
  display: flex;
  align-items: center;
  gap: 12px;
}

.member-avatars {
  display: flex;
}

.member-avatars :deep(.n-avatar) {
  margin-left: -8px;
  border: 2px solid #fff;
}

.member-avatars :deep(.n-avatar:first-child) {
  margin-left: 0;
}

.member-count {
  font-size: 12px;
  color: var(--text-3);
  margin-left: 8px;
}

.user-popover {
  padding: 4px 0;
  text-align: center;
}

.user-popover .user-name {
  font-weight: 600;
  font-size: 14px;
}

.user-popover .user-role {
  font-size: 12px;
  color: var(--text-2);
}

/* 参与方区域 */
.party-section {
  padding: 8px 0;
}

.party-item {
  padding: 8px 0;
}

.party-header {
  margin-bottom: 8px;
}

.party-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
}

.party-content {
  padding-left: 12px;
  border-left: 3px solid rgb(var(--primary-color));
}

.party-name {
  font-size: 14px;
  color: var(--text-1);
  margin-bottom: 4px;
}

.party-contact {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: var(--text-2);
}

.party-contact span {
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 内容区域 */
.content-text {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.8;
  max-height: 200px;
  overflow-y: auto;
}

.section-block {
  margin-top: 12px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}

.section-content {
  font-size: 13px;
  color: var(--text-2);
  line-height: 1.8;
  white-space: pre-wrap;
}

/* 关联信息区域 */
.relation-section {
  padding: 8px 0;
}

.relation-item {
  padding: 8px 0;
}

.relation-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.relation-content {
  padding-left: 24px;
}

.relation-empty {
  font-size: 13px;
  color: var(--text-3);
  font-style: italic;
}

.relation-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px;
  background: rgb(var(--primary-color) / 0.06);
  color: rgb(var(--primary-color));
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  margin-bottom: 4px;
}

.relation-link:hover {
  background: rgb(var(--primary-color));
  color: #fff;
}

.subcontract-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 响应式布局：容器不足 900px 时三块金额卡改为纵向堆叠，保证金额文本不被压缩 */
@media (max-width: 900px) {
  .amount-section {
    grid-template-columns: 1fr;
  }
}
</style>
