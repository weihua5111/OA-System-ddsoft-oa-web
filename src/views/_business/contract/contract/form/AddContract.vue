<script setup lang="ts">
/**
 * 新建/编辑合同页面
 *
 * 提供合同的创建和编辑功能
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDivider,
  NGi,
  NGrid,
  NIcon,
  NInputNumber,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  useMessage
} from 'naive-ui';
// 2026-11-04 chenweihua：返回/保存按钮图标未引入导致 NIcon 渲染为空 <i>，SVG 不显示
import { ArrowBackOutline, SaveOutline } from '@vicons/ionicons5';
import { useAuthStore } from '@/store/modules/auth';
import type { ContractDetail, ContractFile, ContractFormData, ContractMember } from '../types';
import { fetchContractDetail, fetchContractNo, fetchProjectList, fetchSimpleContractList, saveContract } from '../api';
import { AttachmentUpload, BasicInfoForm, ParticipantForm, PaymentPlanForm } from './components';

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
const props = withDefaults(defineProps<Props>(), {
  contractId: '',
  embedded: false
});

/** 组件事件：嵌入式模式下通知父组件关闭弹窗 */
const emit = defineEmits<{
  (e: 'success'): void;
  (e: 'cancel'): void;
}>();

/** 合同ID：优先取属性，独立页面访问时从路由 query 读取 */
const contractId = computed(() => props.contractId || (route.query.id as string | undefined));

/** 页面标题：有合同 ID 时为编辑，否则为新建 */
const pageTitle = computed(() => (contractId.value ? '编辑合同' : '新建合同'));

/** 加载状态 */
const loading = ref(false);

/** 保存状态 */
const saving = ref(false);

/** 当前Tab */
const currentTab = ref('basic');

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
            name: userInfo.nickName || userInfo.username,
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
      const data = res.data?.[0] || res.data;
      if (data) {
        formData.value = {
          ...formData.value,
          ...data,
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
              name: m.userName,
              photo: m.userImage
            })) || [],
          cCpersonnel:
            data.cCpersonnel?.map((m: ContractMember) => ({
              id: m.userId,
              name: m.userName,
              photo: m.userImage
            })) || []
        };

        // 子合同
        if (data.subclassList && data.subclassList.length > 0) {
          selectedSubContracts.value = data.subclassList.map((s: any) => s.contractId);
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
    const submitData: any = {
      ...formData.value,
      principal: formData.value.principalList?.[0]?.id,
      contractMember: formData.value.contractMember?.map(m => ({
        userId: m.id,
        type: '0' as const
      })),
      cCpersonnel: formData.value.cCpersonnel?.map(m => ({
        userId: m.id,
        type: '1' as const
      })),
      subclassList: selectedSubContracts.value.map(id => ({ contractId: id })),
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

      <!-- 表单内容 -->
      <NCard :bordered="false" class="form-card">
        <NTabs v-model:value="currentTab" type="line" animated>
          <!-- 基础信息 -->
          <NTabPane name="basic" tab="基础信息">
            <BasicInfoForm v-model="formData" :project-list="projectList" />
          </NTabPane>

          <!-- 参与方 -->
          <NTabPane name="participant" tab="参与方">
            <ParticipantForm v-model="formData" />
          </NTabPane>

          <!-- 付款计划 -->
          <NTabPane name="payment" tab="付款计划">
            <PaymentPlanForm v-model="formData" />
          </NTabPane>

          <!-- 附件 -->
          <NTabPane name="attachment" tab="附件">
            <AttachmentUpload v-model="formData" />
          </NTabPane>

          <!-- 提醒设置 -->
          <NTabPane name="reminder" tab="提醒设置">
            <div class="reminder-section">
              <div class="section-header">
                <span class="section-title">提醒设置</span>
                <NSwitch v-model:value="reminderEnabled" />
              </div>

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
          </NTabPane>
        </NTabs>
      </NCard>
    </NSpin>
  </div>
</template>

<style scoped>
.add-contract-page {
  padding: 16px;
  min-height: 100%;
  /* 2026-11-04 chenweihua：页面底色改为纯白（弹窗内全屏展示时与遮罩区分更清晰） */
  background-color: #ffffff;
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
  color: #333;
}

.form-card {
  border-radius: 8px;
}

/* 2026-11-04 chenweihua：表单卡片内容区去掉内边距，让页签贴边铺满 */
.form-card :deep(.n-card-content) {
  padding: 0;
}

.reminder-section {
  padding: 16px 0;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.section-title {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.reminder-item {
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
}

.item-label {
  font-size: 13px;
  color: #666;
  margin-bottom: 8px;
}

.item-content {
  display: flex;
  align-items: center;
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-tabs-tab) {
  font-size: 14px;
}
</style>
