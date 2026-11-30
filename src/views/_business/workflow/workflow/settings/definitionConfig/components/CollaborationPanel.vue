<script setup lang="ts">
/**
 * CollaborationPanel - 协同工作（会签配置）面板
 *
 * 【对齐tr ProcessDefSet.vue: 协同工作 Tab】
 * 来源：旧tr ProcessDefSet.vue 第3299-3360行
 *
 * 功能：
 * 1. 会签顺序设置（自由审批/顺序审批/逆序审批）
 * 2. 会签通知规则（通知所有经办人/顺序通知经办人）
 * 3. 有主办人会签提交规则（按人数/按比例）
 * 4. 无主办人会签提交规则（最后审批人/任意经办人/指定经办人）
 * 5. 强制提交选项
 * 6. 经办人间交叉查看会签意见选项
 *
 * 对齐tr结构: 接收扁平变量，由父组件同步 curFlowNodeData.sign
 */
import { defineOptions, ref, watch } from 'vue';
import { NCheckbox, NForm, NFormItem, NInputNumber, NRadio, NRadioGroup } from 'naive-ui';
// 20261130-chenweihua：复用「用户设置」Tab 的经办人行，保证 18 种预选人员类型与选择器完全一致
import UserConfigPanel from './UserConfigPanel.vue';

const props = withDefaults(defineProps<Props>(), {
  signOrder: 'free',
  signNoticeRule: 'all',
  sponsorSubmitRule: 'signApprovalRate_radio',
  signApprovalNum: 1,
  signApprovalRate: 100,
  forceSubmitFlag: false,
  notSponsorSubmitRule: 'lastApprovalUser',
  assignApprovalUserIndex: 1,
  assignApprovalUser: '',
  assignApprovalUserRule: null,
  signOpinionOption: true,
  signOpinionMaskFlag: false,
  participantList: () => []
});

const emit = defineEmits<{
  (e: 'update:signOrder', value: string): void;
  (e: 'update:signNoticeRule', value: string): void;
  (e: 'update:sponsorSubmitRule', value: string): void;
  (e: 'update:signApprovalNum', value: number): void;
  (e: 'update:signApprovalRate', value: number): void;
  (e: 'update:forceSubmitFlag', value: boolean): void;
  (e: 'update:notSponsorSubmitRule', value: string): void;
  (e: 'update:assignApprovalUserIndex', value: number): void;
  (e: 'update:assignApprovalUser', value: string): void;
  (e: 'update:assignApprovalUserRule', value: Record<string, any> | null): void;
  (e: 'update:signOpinionOption', value: boolean): void;
  (e: 'update:signOpinionMaskFlag', value: boolean): void;
}>();

defineOptions({ name: 'CollaborationPanel' });

// 接口定义

interface Props {
  signOrder?: string;
  signNoticeRule?: string;
  sponsorSubmitRule?: string;
  signApprovalNum?: number;
  signApprovalRate?: number;
  forceSubmitFlag?: boolean;
  notSponsorSubmitRule?: string;
  assignApprovalUserIndex?: number;
  /** 历史单用户 id，仅用于兼容旧配置回显 */
  assignApprovalUser?: string;
  /** 20261130-chenweihua：与用户设置同构的单条经办人规则（partnerUserGroup + participants 等） */
  assignApprovalUserRule?: Record<string, any> | null;
  /** 供紧凑模式下的步骤/表单字段联动使用 */
  steps?: any[];
  modelId?: string;
  flowId?: string;
  procVersion?: number;
  allFlowNodeData?: Record<string, any>;
  formManagementConfigs?: Record<string, any>;
  signOpinionOption?: boolean;
  signOpinionMaskFlag?: boolean;
  participantList?: Array<{ label: string; value: string }>;
}

// 本地状态（与父组件扁平变量一一对应）

const signOrder = ref(props.signOrder);
const signNoticeRule = ref(props.signNoticeRule);
const sponsorSubmitRule = ref(props.sponsorSubmitRule);
const signApprovalNum = ref(props.signApprovalNum);
const signApprovalRate = ref(props.signApprovalRate);
const forceSubmitFlag = ref(props.forceSubmitFlag);
const notSponsorSubmitRule = ref(props.notSponsorSubmitRule);
const assignApprovalUserIndex = ref(props.assignApprovalUserIndex);
const assignApprovalUser = ref(props.assignApprovalUser);
const signOpinionOption = ref(props.signOpinionOption);
const signOpinionMaskFlag = ref(props.signOpinionMaskFlag);

/**
 * 指定提交人规则：用 UserConfigPanel 的 participantList 结构承载。
 * 旧配置是单个 userId 字符串，这里自动升级成「指定人」规则，保证回显后仍可编辑。
 */
function normalizeAssignRule(rule: Record<string, any> | null | undefined, legacyUserId?: string) {
  if (rule && typeof rule === 'object' && (rule.partnerUserGroup || rule.participants)) {
    return JSON.parse(JSON.stringify(rule));
  }
  if (legacyUserId) {
    return {
      partnerUserGroup: 'user',
      participantUserName: '',
      participants: [{ id: legacyUserId, name: legacyUserId }],
      deptType: 1
    };
  }
  return {
    partnerUserGroup: 'user',
    participantUserName: '',
    participants: [],
    deptType: 1
  };
}

const assignApprovalUserRule = ref(normalizeAssignRule(props.assignApprovalUserRule, props.assignApprovalUser));

// 方法

function setSignOrder(value: string) {
  // 2026-10-16 审计 N18：原先这里会顺带 emit('update:signNoticeRule', 'all')，
  // 用户只是改"签署顺序"，通知规则就被静默改成"全部"并一起落库 —— 典型的
  // "父级开关连带覆盖同级值"。通知规则有独立的 setSignNoticeRule 入口，不在此处代改。
  emit('update:signOrder', value);
}

function setSignNoticeRule(value: string) {
  emit('update:signNoticeRule', value);
}

function setSponsorSubmitRule(value: string) {
  emit('update:sponsorSubmitRule', value);
}

function setSignApprovalNum(value: number | null) {
  emit('update:signApprovalNum', value ?? 1);
}

function setSignApprovalRate(value: number | null) {
  emit('update:signApprovalRate', value ?? 100);
}

function setForceSubmit() {
  forceSubmitFlag.value = !forceSubmitFlag.value;
  emit('update:forceSubmitFlag', forceSubmitFlag.value);
}

function setNotSponsorSubmitRule(value: string) {
  emit('update:notSponsorSubmitRule', value);
}

function setAssignApprovalUserIndex(value: number | null) {
  emit('update:assignApprovalUserIndex', value ?? 1);
}

function setAssignApprovalUser(value: string | null) {
  emit('update:assignApprovalUser', value || '');
}

function setSignOption() {
  signOpinionOption.value = !signOpinionOption.value;
  emit('update:signOpinionOption', signOpinionOption.value);
}

function setSignMaskOption() {
  signOpinionMaskFlag.value = !signOpinionMaskFlag.value;
  emit('update:signOpinionMaskFlag', signOpinionMaskFlag.value);
}

/** 20261130-chenweihua：紧凑面板 emit 整个 userConfig，这里只取第一条经办人规则 */
function handleAssignRuleUpdate(config: Record<string, any>) {
  const item = normalizeAssignRule(config?.participantList?.[0], props.assignApprovalUser);
  assignApprovalUserRule.value = item;
  emit('update:assignApprovalUserRule', item);
}

// 监听props变化（切换步骤时从父组件同步新值）

watch(
  () => props.signOrder,
  v => {
    signOrder.value = v || 'free';
  }
);
watch(
  () => props.signNoticeRule,
  v => {
    signNoticeRule.value = v || 'all';
  }
);
watch(
  () => props.sponsorSubmitRule,
  v => {
    sponsorSubmitRule.value = v || 'signApprovalRate_radio';
  }
);
watch(
  () => props.signApprovalNum,
  v => {
    signApprovalNum.value = v ?? 1;
  }
);
watch(
  () => props.signApprovalRate,
  v => {
    signApprovalRate.value = v ?? 100;
  }
);
watch(
  () => props.forceSubmitFlag,
  v => {
    forceSubmitFlag.value = Boolean(v);
  }
);
watch(
  () => props.notSponsorSubmitRule,
  v => {
    notSponsorSubmitRule.value = v || 'lastApprovalUser';
  }
);
watch(
  () => props.assignApprovalUserIndex,
  v => {
    assignApprovalUserIndex.value = v ?? 1;
  }
);
watch(
  () => props.assignApprovalUser,
  v => {
    assignApprovalUser.value = v || '';
  }
);
watch(
  () => props.assignApprovalUserRule,
  v => {
    assignApprovalUserRule.value = normalizeAssignRule(v, props.assignApprovalUser);
  },
  { deep: true }
);
watch(
  () => props.signOpinionOption,
  v => {
    signOpinionOption.value = v !== undefined ? v : true;
  }
);
watch(
  () => props.signOpinionMaskFlag,
  v => {
    signOpinionMaskFlag.value = Boolean(v);
  }
);
</script>

<template>
  <!-- 20261115-chenweihua：标签改为左侧、与右侧控件同一行显示（原 vertical 会把标签排在上方独占一行） -->
  <NForm label-placement="left" label-width="170" label-align="right" style="height: 85vh">
    <!-- 会签顺序 - 【对齐tr: 第3301-3307行】 -->
    <NFormItem label="会签顺序:" style="margin-top: 15px">
      <NRadioGroup :value="signOrder" class="collab-radio-group" @update:value="setSignOrder">
        <NRadio value="free">自由审批</NRadio>
        <NRadio value="queue">顺序审批</NRadio>
        <NRadio value="reverse">逆序审批</NRadio>
      </NRadioGroup>
    </NFormItem>

    <!-- 会签通知规则 - 【对齐tr: 第3308-3313行，仅在顺序或逆序审批时显示】 -->
    <NFormItem v-if="signOrder === 'queue' || signOrder === 'reverse'" label="会签通知规则:" style="margin-top: 15px">
      <NRadioGroup
        :value="signNoticeRule"
        class="collab-radio-group"
        @update:value="setSignNoticeRule"
      >
        <NRadio value="all">通知所有经办人</NRadio>
        <NRadio value="order">顺序通知经办人</NRadio>
      </NRadioGroup>
    </NFormItem>

    <!-- 有主办人会签提交规则 - 【对齐tr: 第3314-3327行】 -->
    <NFormItem label="有主办人会签提交规则:" style="margin-top: 15px">
      <NRadioGroup :value="sponsorSubmitRule" class="collab-radio-group" @update:value="setSponsorSubmitRule">
        <NRadio value="signApprovalNum_radio">
          <span class="collab-radio-text">经办人已审批人数大于等于</span>
          <NInputNumber
            :min="1"
            :value="signApprovalNum"
            class="collab-input"
            :show-button="false"
            @update:value="setSignApprovalNum"
          />
        </NRadio>
        <NRadio value="signApprovalRate_radio">
          <span class="collab-radio-text">经办人已审批人数占比</span>
          <NInputNumber
            :min="1"
            :max="100"
            :value="signApprovalRate"
            class="collab-input"
            :show-button="false"
            @update:value="setSignApprovalRate"
          />
          <span class="collab-radio-text">%</span>
        </NRadio>
      </NRadioGroup>
      <NCheckbox :checked="forceSubmitFlag" class="collab-checkbox" @update:checked="setForceSubmit">
        强制提交
        <span class="force-submit-tip">（指经办人已审批人数未达到指定要求，主办人也可以提交）</span>
      </NCheckbox>
    </NFormItem>

    <!-- 无主办人会签提交规则 - 【对齐tr: 第3328-3353行】 -->
    <NFormItem label="无主办人会签提交规则:" style="margin-top: 15px">
      <NRadioGroup
        :value="notSponsorSubmitRule"
        class="collab-radio-group"
        @update:value="setNotSponsorSubmitRule"
      >
        <NRadio value="lastApprovalUser">
          <span class="collab-radio-text">最后审批经办人往下提交</span>
        </NRadio>
        <NRadio value="allApprovalUser">
          <span class="collab-radio-text">任意经办人都可提交</span>
        </NRadio>
        <NRadio value="assignApprovalUserIndex_radio">
          <span class="collab-radio-text">第</span>
          <NInputNumber
            :min="1"
            :max="100"
            :value="assignApprovalUserIndex"
            class="collab-input"
            :show-button="false"
            @update:value="setAssignApprovalUserIndex"
          />
          <span class="collab-radio-text">个审批经办人提交</span>
        </NRadio>
        <NRadio value="assignApprovalUser_radio">
          <span class="collab-radio-text">指定会签经办人</span>
          <span class="collab-radio-text">提交（支持与用户设置相同的多种用户类型）</span>
        </NRadio>
      </NRadioGroup>
      <!-- 20261130-chenweihua：与「用户设置」Tab 复用同一经办人行，18 种用户类型完全一致 -->
      <div v-if="notSponsorSubmitRule === 'assignApprovalUser_radio'" class="collab-assign-rule">
        <UserConfigPanel
          compact
          :step-user-config="{ participantList: [assignApprovalUserRule] }"
          :steps="steps || []"
          :model-id="modelId"
          :flow-id="flowId"
          :proc-version="procVersion"
          :all-flow-node-data="allFlowNodeData"
          :form-management-configs="formManagementConfigs"
          @update:step-user-config="handleAssignRuleUpdate"
        />
      </div>
    </NFormItem>

    <!-- 选项 - 【对齐tr: 第3354-3358行】 -->
    <NFormItem label="选项:" style="margin-top: 15px">
      <NCheckbox
        :checked="signOpinionOption"
        @update:checked="setSignOption"
      >
        本步骤经办人间允许交叉查看会签意见
      </NCheckbox>
      <NCheckbox
        :checked="signOpinionMaskFlag"
        @update:checked="setSignMaskOption"
      >
        允许显示但意见打
        <span class="force-submit-tip">**</span>
      </NCheckbox>
    </NFormItem>
  </NForm>
</template>

<style scoped>
/* 纵向排列 radio，每行一个 */
.collab-radio-group {
  flex-direction: column;
  gap: 8px;
}

/* 强制 NRadio label 不换行，内部所有子元素在一行 */
.collab-radio-group :deep(.n-radio) {
  flex-wrap: nowrap;
  white-space: nowrap;
  align-items: center;
  vertical-align: middle;
  line-height: 1;
}

/* radio label 内部 slot 内容也在一行 */
.collab-radio-group :deep(.n-radio__label) {
  display: inline-flex;
  flex-wrap: nowrap;
  align-items: center;
  white-space: nowrap;
}

.collab-radio-text {
  white-space: nowrap;
}

.collab-input {
  width: 80px;
}

.collab-clear-user {
  margin-left: 4px;
}

/* 指定提交人规则面板：与用户设置同款 UI，缩进对齐到 radio 文本之后 */
.collab-assign-rule {
  width: 100%;
  margin-top: 8px;
}

.collab-assign-rule :deep(.n-card) {
  background: transparent;
  box-shadow: none;
  border: none;
}

.collab-checkbox {
  display: inline-flex;
  align-items: center;
  margin-top: 4px;
}

.collab-checkbox :deep(.n-checkbox__label) {
  white-space: nowrap;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.force-submit-tip {
  color: red;
}
</style>
