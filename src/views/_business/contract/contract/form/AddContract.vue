<script setup lang="ts">
/**
 * 新建/编辑合同页面
 *
 * 提供合同的创建和编辑功能
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NGi, NGrid, NIcon, NInputNumber, NSelect, NSpace, NSpin, NSwitch, useMessage } from 'naive-ui';
// 2026-11-04 chenweihua：返回/保存按钮图标未引入导致 NIcon 渲染为空 <i>，SVG 不显示
import { ArrowBackOutline, SaveOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import type { ContractDetail, ContractFile, ContractFormData, ContractMember } from '../types';
import { fetchContractDetail, fetchContractNo, fetchProjectList, fetchSimpleContractList, saveContract } from '../api';
import { AttachmentUpload, BasicInfoForm, ParticipantForm, PaymentPlanForm } from './components';

/**
 * 合同详情接口在 ContractDetail 之外实际下发的表单回显字段（共享类型未声明，视图侧补全）。
 * subclassList 后端可能返回合同 ID 字符串数组，也可能返回 { contractId } 对象数组。
 */
type ContractDetailForm = ContractDetail & {
  principalName?: string;
  principal?: string | number;
  principalImage?: string;
  contractMember?: ContractMember[];
  cCpersonnel?: ContractMember[];
  subclassList?: string[] | Array<{ contractId: string; contractName?: string }>;
  related?: string;
};

const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  embedded: false
});
/** 组件事件：嵌入式模式下通知父组件关闭弹窗 */
const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'cancel'): void;
}>();
const route = useRoute();
const router = useRouter();
const message = useMessage();
const authStore = useAuthStore();

/**
 * 组件属性（2026-11-04 chenweihua）
 * 列表页以全屏模态方式嵌入本组件时传入 contractId/embedded；
 * 独立页面访问时不传，保持原有的路由 query 读取逻辑。
 */
interface Props {
  /** 编辑的合同 ID，嵌入式模式下由父组件传入 */
  contractId?: string;
  /** 是否嵌入式（模态）模式，为 true 时返回/保存成功不跳转路由 */
  embedded?: boolean;
}
/** 合同ID：优先取属性，独立页面访问时从路由 query 读取 */
const contractId = computed(() => props.contractId || (route.query.id as string | undefined));

/** 页面标题：有合同 ID 时为编辑，否则为新建 */
const pageTitle = computed(() => (contractId.value ? '编辑合同' : '新建合同'));

/** 加载状态 */
const loading = ref(false);

/** 保存状态 */
const saving = ref(false);

/** 表单数据 */
const formData = ref<ContractFormData>({
  name: '',
  type: '1',
  paymentType: '1',
  contractMoney: 0,
  fileList: [],
  reminder: '0'
});

/** 项目列表 */
const projectList = ref<Array<{ id: string; name: string }>>([]);

/** 合同列表（用于选择父合同） */
const contractList = ref<ContractDetail[]>([]);

/** 子合同选择 */
const selectedSubContracts = ref<string[]>([]);

/** 相关数据列表 */
const relatedList = ref<Array<{ moduleName: string; dataContent?: string }>>([]);

/** 是否启用提醒 */
const reminderEnabled = computed({
  get: () => formData.value.reminder === '1',
  set: val => {
    formData.value.reminder = val ? '1' : '0';
  }
});

/**
 * 计划类型文案（2026-11-04 chenweihua：paymentType '2'=付款，默认 '1'=收款；
 * 分隔线标题与付款计划区块文案保持一致）
 */
const planTypeLabel = computed(() => (formData.value.paymentType === '2' ? '付款' : '收款'));

/** 提醒频次选项 */
const remindNumTypeOptions = [
  { label: '仅一次', value: '1' },
  { label: '每天一次', value: '2' },
  { label: '每周一次', value: '3' },
  { label: '每月两次', value: '4' },
  { label: '每月一次', value: '5' }
];

/** 提醒人员选项 */
const reminderMemberOptions = [
  { label: '参与人', value: '1' },
  { label: '负责人', value: '2' },
  { label: '责任人', value: '3' }
];

/** 质保单位选项 */
const qualityUnitOptions = [
  { label: '年', value: '1' },
  { label: '月', value: '2' }
];

/** 初始化表单数据 */
async function initForm() {
  loading.value = true;

  try {
    const [noRes, projectRes, contractRes] = await Promise.all([
      fetchContractNo(),
      fetchProjectList(),
      fetchSimpleContractList()
    ]);

    if (noRes?.code === '0' || noRes?.code === 0) {
      formData.value.no = noRes.data;
    }

    if (projectRes?.code === '0' || projectRes?.code === 0) {
      projectList.value = projectRes.data || [];
    }

    if (contractRes?.code === '0' || contractRes?.code === 0) {
      contractList.value = contractRes.data || [];
    }

    // 如果是编辑模式，加载合同详情
    if (contractId.value) {
      await loadContractDetail();
    } else {
      // 新建模式，初始化负责人为当前用户
      const userInfo = authStore.userInfo.user;
      if (userInfo) {
        formData.value.principalList = [
          {
            id: userInfo.userId,
            name: userInfo.nickName || userInfo.userName,
            photo: userInfo.avatar
          }
        ];
      }
    }
  } catch (error) {
    console.error('初始化表单失败:', error);
    message.error('初始化表单失败');
  } finally {
    loading.value = false;
  }
}

/** 加载合同详情 */
async function loadContractDetail() {
  if (!contractId.value) return;

  try {
    const res = await fetchContractDetail(contractId.value);
    if (res?.code === '0' || res?.code === 0) {
      // 后端详情可能返回对象或单元素数组，运行时两种形态都兼容；这里仅补联合类型，不改取值逻辑
      const detailPayload = res.data as ContractDetailForm | ContractDetailForm[] | undefined;
      const data: ContractDetailForm | undefined = Array.isArray(detailPayload) ? detailPayload[0] : detailPayload;
      if (data) {
        formData.value = {
          ...formData.value,
          ...data,
          // 表单模型声明 subclassList 为 string[]；运行时保持后端原值透传（对象数组也原样保留），仅在类型边界收窄
          subclassList: data.subclassList as string[] | undefined,
          principalList: data.principalName
            ? [
                {
                  id: data.principal as string | number,
                  name: data.principalName,
                  photo: data.principalImage
                }
              ]
            : [],
          contractMember:
            data.contractMember?.map((m: ContractMember) => ({
              id: m.userId,
              name: m.userName || '',
              photo: m.userImage
            })) || [],
          cCpersonnel:
            data.cCpersonnel?.map((m: ContractMember) => ({
              id: m.userId,
              name: m.userName || '',
              photo: m.userImage
            })) || []
        };

        // 子合同（兼容 string[] 与 { contractId }[] 两种下发形态）
        if (data.subclassList && data.subclassList.length > 0) {
          selectedSubContracts.value = data.subclassList.map(s => (typeof s === 'string' ? s : s.contractId));
        }

        // 相关数据
        if (data.related) {
          try {
            relatedList.value = JSON.parse(data.related);
          } catch {
            relatedList.value = [];
          }
        }
      }
    } else {
      message.error(res.message || '加载合同详情失败');
    }
  } catch (error) {
    console.error('加载合同详情失败:', error);
    message.error('加载合同详情失败');
  }
}

/** 返回列表 / 关闭弹窗 */
function goBack() {
  // 2026-11-04 chenweihua：嵌入式（全屏弹窗）模式下交给父组件关闭，不再跳路由
  if (props.embedded) {
    emit('cancel');
    return;
  }
  router.push({ name: 'oa_contract_list' });
}

/** 保存合同 */
async function handleSave() {
  if (!formData.value.name) {
    message.warning('请填写合同标题');
    return;
  }

  saving.value = true;

  try {
    // 构建提交数据
    const principal = formData.value.principalList?.[0];
    const submitData: any = {
      ...formData.value,
      // 负责人三列是库里的冗余展示列，表单只维护 principalList：
      // 不从这里展开的话，新建的合同在列表页「负责人」一栏永远是空的。
      principal: principal?.id,
      principalName: principal?.name,
      principalImage: principal?.photo,
      contractMember: formData.value.contractMember?.map(m => ({
        userId: m.id,
        type: '0' as const
      })),
      cCpersonnel: formData.value.cCpersonnel?.map(m => ({
        userId: m.id,
        type: '1' as const
      })),
      subclassList: selectedSubContracts.value.map(id => ({
        contractId: id
      })),
      related: JSON.stringify(relatedList.value)
    };

    // 如果是编辑，添加ID
    if (contractId.value) {
      submitData.id = contractId.value;
    }

    const res = await saveContract(submitData);

    if (res?.code === '0' || res?.code === 0) {
      message.success('保存成功');
      // 2026-11-04 chenweihua：嵌入式模式通知父组件关闭弹窗，独立页面模式返回合同列表
      if (props.embedded) {
        emit('success');
      } else {
        router.push({ name: 'oa_contract_list' });
      }
    } else {
      message.error(res.message || '保存失败');
    }
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

/** 添加相关数据 */
function handleAddRelated(data: { moduleName: string; dataContent?: string }) {
  relatedList.value.push(data);
}

/** 删除相关数据 */
function handleRemoveRelated(index: number) {
  relatedList.value.splice(index, 1);
}

/** 监听路由变化 */
watch(
  () => route.query,
  () => {
    // 2026-11-04 chenweihua：addcontract 路由已移除，独立页面统一使用 oa_contract_add
    if (route.name === 'oa_contract_add') {
      initForm();
    }
  },
  { immediate: false }
);

onMounted(() => {
  initForm();
});
</script>

<template>
  <div class="add-contract-page">
    <NSpin :show="loading">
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
            <span class="page-title">{{ pageTitle }}</span>
          </div>
          <div class="toolbar-right">
            <NButton @click="goBack">取消</NButton>
            <NButton type="primary" :loading="saving" @click="handleSave">
              <template #icon>
                <NIcon :component="SaveOutline" aria-hidden="true" />
              </template>
              保存
            </NButton>
          </div>
        </div>
      </NCard>

      <!-- 表单内容（2026-11-04 chenweihua：新建页不再分 tab，基础信息/参与方/计划/提醒各一张卡片纵向平铺） -->
      <div class="form-body">
        <!-- 基础信息 -->
        <div class="section-card">
          <div class="section-heading">基础信息</div>
          <BasicInfoForm v-model="formData" :project-list="projectList" />

          <!-- 合同附件（2026-11-04 chenweihua：附件不再需要单独标题，去掉分隔线标题） -->
          <AttachmentUpload v-model="formData" />
        </div>

        <!-- 参与方 -->
        <div class="section-card">
          <div class="section-heading">参与方</div>
          <ParticipantForm v-model="formData" />
        </div>

        <!-- 付款/收款计划（标题随付款类型联动） -->
        <div class="section-card">
          <!--
            20261104-chenweihua 标题改由 title 插槽交给子组件的汇总行渲染，
            「收款计划」与「总批次/总比例/总金额」并到同一行，卡片顶部少一行高度。
            具名插槽内容在父作用域编译，自带父组件的 scope 属性，.section-heading 样式照常生效。
          -->
          <PaymentPlanForm v-model="formData">
            <template #title>
              <div class="section-heading">{{ planTypeLabel }}计划</div>
            </template>
          </PaymentPlanForm>
        </div>

        <!-- 提醒设置 -->
        <div class="section-card">
          <!-- 20261104-chenweihua 区块标题与「启用提醒」开关同行，省掉标题独占的一行 -->
          <div class="head-row">
            <div class="section-heading">提醒设置</div>
            <div class="section-header">
              <span class="section-title">启用提醒</span>
              <NSwitch v-model:value="reminderEnabled" />
            </div>
          </div>
          <div class="reminder-section">
            <template v-if="reminderEnabled">
              <NGrid :cols="3" :x-gap="16" :y-gap="12">
                <NGi>
                  <div class="reminder-item">
                    <div class="item-label">到期前提醒</div>
                    <div class="item-content">
                      <span>提前</span>
                      <NInputNumber
                        v-model:value="formData.beforeDay"
                        :min="1"
                        :max="365"
                        size="small"
                        style="width: 80px; margin: 0 8px"
                      />
                      <span>天</span>
                    </div>
                  </div>
                </NGi>

                <NGi>
                  <div class="reminder-item">
                    <div class="item-label">提醒人员</div>
                    <NSelect
                      v-model:value="formData.beforeCautionMember"
                      :options="reminderMemberOptions"
                      placeholder="请选择"
                      size="small"
                      style="width: 100%"
                    />
                  </div>
                </NGi>

                <NGi>
                  <div class="reminder-item">
                    <div class="item-label">提醒频次</div>
                    <NSelect
                      v-model:value="formData.beforeNum"
                      :options="remindNumTypeOptions"
                      placeholder="请选择"
                      size="small"
                      style="width: 100%"
                    />
                  </div>
                </NGi>

                <NGi>
                  <div class="reminder-item">
                    <div class="item-label">超期提醒</div>
                    <NSwitch v-model:value="formData.out" />
                  </div>
                </NGi>

                <NGi>
                  <div class="reminder-item">
                    <div class="item-label">超期提醒人员</div>
                    <NSelect
                      v-model:value="formData.outCautionMember"
                      :options="reminderMemberOptions"
                      placeholder="请选择"
                      size="small"
                      style="width: 100%"
                    />
                  </div>
                </NGi>

                <NGi>
                  <div class="reminder-item">
                    <div class="item-label">质保期</div>
                    <NSpace>
                      <NInputNumber v-model:value="formData.qualityCount" :min="0" size="small" style="width: 80px" />
                      <NSelect
                        v-model:value="formData.qualityUnit"
                        :options="qualityUnitOptions"
                        size="small"
                        style="width: 80px"
                      />
                    </NSpace>
                  </div>
                </NGi>
              </NGrid>
            </template>
          </div>
        </div>
      </div>
    </NSpin>
  </div>
</template>

<style scoped>
.add-contract-page {
  padding: 16px;
  min-height: 100%;
  /* 2026-11-04 chenweihua：底色改用系统主题背景变量（亮色 #F2F2F7、暗色自动跟随），
     白色区块卡片在其上层次更清晰 */
  background-color: rgb(var(--layout-bg-color));
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

/* 2026-11-04 chenweihua：顶部操作栏内容区加浅灰底，与表单区拉开层次 */
.toolbar-card :deep(.n-card-content) {
  background-color: #f7f7f7;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.page-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-1);
}

/* 2026-11-04 chenweihua：区块各自成卡片后留白由卡片负责，form-body 只负责卡片间距 */
.form-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 2026-11-04 chenweihua：区块卡片——白底 + 圆角 + 极浅投影，在系统灰底上形成清晰层次 */
.section-card {
  padding: 10px 16px 14px;
  background-color: var(--surface-bg-color);
  border-radius: 10px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 6%);
}

/*
  区块卡片内嵌的子卡片（附件、收付款计划、参与方人员）只作为分组容器，
  去掉其自身内边距，避免与区块卡片的留白叠加成双重间距
*/
.section-card :deep(.n-card) {
  padding: 0;
}

.section-card :deep(.n-card-content) {
  padding: 0;
}

/* 2026-11-04 chenweihua：基础信息内部的空分隔线仅做视觉分组，margin 收紧为 8px */
.form-body :deep(.n-divider) {
  margin: 8px 0;
}

/*
  2026-11-04 chenweihua：区块标题由 NDivider 改为「色条 + 文字」轻量样式，
  NDivider 默认行高加 24px 上下 margin 单个标题要占 50px+，改为 15px 加粗文字
  前置 4px 蓝色圆角色条，整体高度压到 24px 左右
*/
.section-heading {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 10px;
  font-size: 15px;
  font-weight: 600;
  line-height: 24px;
  color: #1f2225;
}

.section-heading::before {
  content: '';
  flex: none;
  width: 4px;
  height: 14px;
  border-radius: 2px;
  background-color: #007aff;
}

/*
  20261104-chenweihua 标题行：区块标题与右侧操作/开关并到同一行。
  标题自带 10px 下边距、.section-header 也自带 10px 下边距，放进同一行会叠加出双倍留白，
  故由本行统一接管下边距，行内元素的下边距清零。
*/
.head-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.head-row > * {
  margin-bottom: 0;
}

/*
  20261104-chenweihua 收款计划标题通过 title 插槽渲染进了子组件的汇总行，
  汇总行自己有高度与留白，标题的 10px 下边距在这里是多余的。
  后代选择器只有最后一个复合选择器带 scope 属性，父组件仍能命中插槽内容。
*/
.plan-summary .section-heading {
  margin-bottom: 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--line-color);
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-1);
}

.reminder-item {
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.item-label {
  font-size: 13px;
  color: var(--text-2);
  margin-bottom: 8px;
}

.item-content {
  display: flex;
  align-items: center;
}

:deep(.n-card) {
  border-radius: 8px;
}
</style>
