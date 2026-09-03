<script setup lang="ts">
/**
 * 指标配置页面
 * @author chenweihua
 * @description 指标配置管理，包含指标开关、数据权限、预警配置等功能
 */
import { ref, reactive, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  NCard,
  NInput,
  NInputGroup,
  NButton,
  NIcon,
  NSpace,
  NSwitch,
  NForm,
  NFormItem,
  NGrid,
  NGridItem,
  NNumberAnimation,
  NSlider,
  NInputNumber,
  NSwitchGroup,
  NTabs,
  NTabPane,
  NTag,
  NText,
  NAlert,
  useMessage,
  NSpin
} from 'naive-ui';
import type { FormItemRule } from 'naive-ui';
;
import {
  fetchIndicatorDetail,
  configIndicator,
  toggleIndicatorFollow,
  type IndicatorItem,
  type IndicatorConfigRequest
} from '@/service/api/onlineform/indicator';
import { $t } from '@/locales';

defineOptions({
  name: 'TargetConfig'
});

// ============ 路由与状态 ============
const route = useRoute();
const router = useRouter();
const message = useMessage();

// 加载状态
const loading = ref(false);
const saving = ref(false);
const followLoading = ref(false);

// 指标ID
const indicatorId = computed(() => Number(route.query.id) || 0);
const isEditMode = computed(() => !!route.query.id);
const isConfigMode = computed(() => route.query.mode === 'config');

// 指标详情
const indicatorDetail = ref<Partial<IndicatorItem>>({});

// 关注状态
const isFollowed = ref(false);

// 指标开关
const startSwitch = ref(false);

// Tab激活项
const activeTab = ref('basic');

// ============ 表单数据 ============

// 基础信息
const basicForm = reactive({
  formName: '',
  description: '',
  personResponsible: '',
  responsibleDepartment: ''
});

// 数据权限
const permissionForm = reactive({
  permissionType: 'all' as 'all' | 'dept' | 'user',
  deptIds: [] as string[],
  userIds: [] as string[]
});

// 预警配置
interface WarningRule {
  id: string;
  fieldName: string;
  threshold: number;
  rule: 'gt' | 'lt' | 'eq' | 'gte' | 'lte';
  message: string;
  enabled: boolean;
}

const warningRules = ref<WarningRule[]>([]);

// 预警规则选项
const ruleOptions = [
  { label: '大于', value: 'gt' },
  { label: '小于', value: 'lt' },
  { label: '等于', value: 'eq' },
  { label: '大于等于', value: 'gte' },
  { label: '小于等于', value: 'lte' }
];

// 选中部门弹窗
const showDeptSelector = ref(false);
const showUserSelector = ref(false);

// ============ 生命周期 ============
onMounted(async () => {
  if (indicatorId.value) {
    await fetchDetail();
  }
});

// ============ 数据获取 ============
async function fetchDetail() {
  loading.value = true;
  try {
    const res = await fetchIndicatorDetail(indicatorId.value);
    if (res?.data) {
      indicatorDetail.value = res.data;
      basicForm.formName = res.data.formName || '';
      basicForm.description = res.data.description || '';
      basicForm.personResponsible = res.data.personResponsibleName || '';
      basicForm.responsibleDepartment = res.data.responsibleDepartmentName || '';
      startSwitch.value = res.data.startSwitch === 1;
      isFollowed.value = res.data.ifFollowWithInterest || false;
    }
  } catch {
    message.error('获取指标详情失败');
  } finally {
    loading.value = false;
  }
}

// ============ 操作方法 ============

// 保存配置
async function handleSave() {
  saving.value = true;
  try {
    const config: IndicatorConfigRequest = {
      formId: indicatorId.value,
      startSwitch: startSwitch.value ? 1 : 0,
      dataPermission: {
        type: permissionForm.permissionType,
        deptIds: permissionForm.permissionType === 'dept' ? permissionForm.deptIds : undefined,
        userIds: permissionForm.permissionType === 'user' ? permissionForm.userIds : undefined
      },
      warningConfig: warningRules.value
        .filter(r => r.enabled)
        .map(r => ({
          fieldName: r.fieldName,
          threshold: r.threshold,
          rule: r.rule,
          message: r.message
        }))
    };

    await configIndicator(config);
    message.success('保存成功');
    router.back();
  } catch {
    message.error('保存失败');
  } finally {
    saving.value = false;
  }
}

// 切换关注
async function handleToggleFollow() {
  if (!indicatorId.value) return;
  followLoading.value = true;
  try {
    const res = await toggleIndicatorFollow(indicatorId.value);
    if (res?.data !== undefined) {
      isFollowed.value = res.data;
      message.success(res.data ? '关注成功' : '取消关注');
    }
  } catch {
    message.error('操作失败');
  } finally {
    followLoading.value = false;
  }
}

// 返回
function handleBack() {
  router.back();
}

// 添加预警规则
function handleAddWarningRule() {
  warningRules.value.push({
    id: Date.now().toString(),
    fieldName: '',
    threshold: 0,
    rule: 'gt',
    message: '',
    enabled: true
  });
}

// 删除预警规则
function handleRemoveWarningRule(id: string) {
  const index = warningRules.value.findIndex(r => r.id === id);
  if (index > -1) {
    warningRules.value.splice(index, 1);
  }
}

// 选中部门回调
function handleDeptSelected(depts: { key: string; title: string }[]) {
  if (depts.length > 0) {
    permissionForm.deptIds = depts.map(d => d.key);
    basicForm.responsibleDepartment = depts.map(d => d.title).join(',');
  } else {
    permissionForm.deptIds = [];
  }
  showDeptSelector.value = false;
}

// 选中人员回调
function handleUserSelected(users: { id: string; name: string }[]) {
  if (users.length > 0) {
    permissionForm.userIds = users.map(u => u.id);
    basicForm.personResponsible = users.map(u => u.name).join(',');
  } else {
    permissionForm.userIds = [];
  }
  showUserSelector.value = false;
}

// 验证规则
const rules: Record<string, FormItemRule[]> = {
  formName: [{ required: true, message: '请输入指标名称', trigger: 'blur' }]
};
</script>

<template>
  <div class="target-config-container">
    <!-- 顶部工具栏 -->
    <n-card class="toolbar-card">
      <n-space justify="space-between" align="center">
        <n-space align="center">
          <n-button quaternary @click="handleBack">
            <template #icon>
              <n-icon aria-hidden="true"><back-icon /></n-icon>
            </template>
          </n-button>
          <n-text strong style="font-size: 18px">
            {{ isEditMode ? (isConfigMode ? '配置指标' : '编辑指标') : '新建指标' }}
          </n-text>
        </n-space>

        <n-space align="center">
          <n-button
            v-if="isEditMode"
            :loading="followLoading"
            quaternary
            @click="handleToggleFollow"
          >
            <template #icon>
              <n-icon aria-hidden="true">
                <heart-filled-icon v-if="isFollowed" style="color: #f5222d" />
                <heart-icon v-else />
              </n-icon>
            </template>
            {{ isFollowed ? '已关注' : '关注' }}
          </n-button>

          <n-button type="primary" :loading="saving" @click="handleSave">
            <template #icon>
              <n-icon aria-hidden="true"><save-icon /></n-icon>
            </template>
            保存
          </n-button>
        </n-space>
      </n-space>
    </n-card>

    <!-- 配置内容 -->
    <n-card class="content-card">
      <n-spin :show="loading">
        <n-tabs v-model:value="activeTab" type="line" animated>
          <!-- 基础配置 -->
          <n-tab-pane name="basic" tab="基础配置">
            <n-grid :cols="2" :x-gap="24" :y-gap="16">
              <n-grid-item>
                <n-form-item label="指标名称" path="formName" :rule="rules.formName">
                  <n-input
                    v-model:value="basicForm.formName"
                    placeholder="请输入指标名称"
                    :disabled="!isEditMode && isConfigMode"
                  />
                </n-form-item>
              </n-grid-item>

              <n-grid-item>
                <n-form-item label="负责人">
                  <n-input-group>
                    <n-input
                      v-model:value="basicForm.personResponsible"
                      placeholder="请选择负责人"
                      readonly
                      :disabled="!isEditMode"
                    />
                    <n-button
                      v-if="isEditMode"
                      @click="showUserSelector = true"
                      :disabled="!isEditMode"
                    >
                      选择
                    </n-button>
                  </n-input-group>
                </n-form-item>
              </n-grid-item>

              <n-grid-item>
                <n-form-item label="责任部门">
                  <n-input-group>
                    <n-input
                      v-model:value="basicForm.responsibleDepartment"
                      placeholder="请选择责任部门"
                      readonly
                      :disabled="!isEditMode"
                    />
                    <n-button
                      v-if="isEditMode"
                      @click="showDeptSelector = true"
                      :disabled="!isEditMode"
                    >
                      选择
                    </n-button>
                  </n-input-group>
                </n-form-item>
              </n-grid-item>

              <n-grid-item :span="2">
                <n-form-item label="指标描述">
                  <n-input
                    v-model:value="basicForm.description"
                    type="textarea"
                    placeholder="请输入指标描述"
                    :rows="3"
                    :disabled="!isEditMode"
                  />
                </n-form-item>
              </n-grid-item>
            </n-grid>
          </n-tab-pane>

          <!-- 开关配置 -->
          <n-tab-pane name="switch" tab="指标开关">
            <n-card title="指标开关" size="small">
              <n-space vertical :size="16">
                <n-alert type="info" :show-icon="true">
                  开启指标开关后，用户可以在指标汇总页面查看该指标的实时数据报表
                </n-alert>

                <n-switch v-model:value="startSwitch">
                  <template #checked>已启用</template>
                  <template #unchecked>已禁用</template>
                </n-switch>

                <n-divider />

                <n-text depth="3" style="font-size: 12px">
                  启用状态: {{ startSwitch ? '该指标将在指标汇总页面显示数据报表入口' : '该指标将不显示数据报表' }}
                </n-text>
              </n-space>
            </n-card>
          </n-tab-pane>

          <!-- 权限配置 -->
          <n-tab-pane name="permission" tab="数据权限">
            <n-card title="数据权限设置" size="small">
              <n-space vertical :size="16">
                <n-alert type="info" :show-icon="true">
                  设置哪些用户或部门可以查看该指标的详细数据
                </n-alert>

                <n-form-item label="权限类型">
                  <n-radio-group v-model:value="permissionForm.permissionType" name="permissionType">
                    <n-radio value="all">所有人可见</n-radio>
                    <n-radio value="dept">按部门</n-radio>
                    <n-radio value="user">按人员</n-radio>
                  </n-radio-group>
                </n-form-item>

                <!-- 部门选择 -->
                <n-form-item v-if="permissionForm.permissionType === 'dept'" label="选择部门">
                  <n-button @click="showDeptSelector = true">选择部门</n-button>
                  <n-tag
                    v-for="deptId in permissionForm.deptIds"
                    :key="deptId"
                    closable
                    style="margin-left: 8px"
                    @close="permissionForm.deptIds = permissionForm.deptIds.filter(id => id !== deptId)"
                  >
                    {{ deptId }}
                  </n-tag>
                </n-form-item>

                <!-- 人员选择 -->
                <n-form-item v-if="permissionForm.permissionType === 'user'" label="选择人员">
                  <n-button @click="showUserSelector = true">选择人员</n-button>
                  <n-tag
                    v-for="userId in permissionForm.userIds"
                    :key="userId"
                    closable
                    style="margin-left: 8px"
                    @close="permissionForm.userIds = permissionForm.userIds.filter(id => id !== userId)"
                  >
                    {{ userId }}
                  </n-tag>
                </n-form-item>
              </n-space>
            </n-card>
          </n-tab-pane>

          <!-- 预警配置 -->
          <n-tab-pane name="warning" tab="预警配置">
            <n-card title="预警规则设置" size="small">
              <n-space vertical :size="16">
                <n-alert type="warning" :show-icon="true">
                  设置预警规则后，当指标数据达到阈值时将触发预警通知
                </n-alert>

                <!-- 预警规则列表 -->
                <div v-if="warningRules.length > 0">
                  <div
                    v-for="(rule, index) in warningRules"
                    :key="rule.id"
                    class="warning-rule-item"
                  >
                    <n-space align="center" :size="12">
                      <n-switch v-model:value="rule.enabled" size="small" />

                      <n-select
                        v-model:value="rule.fieldName"
                        placeholder="选择字段"
                        style="width: 150px"
                        :disabled="!rule.enabled"
                        :options="[
                          { label: '当期值', value: 'currentValue' },
                          { label: '累计值', value: 'accumulateValue' },
                          { label: '平均值', value: 'averageValue' }
                        ]"
                      />

                      <n-select
                        v-model:value="rule.rule"
                        placeholder="规则"
                        style="width: 100px"
                        :disabled="!rule.enabled"
                        :options="ruleOptions"
                      />

                      <n-input-number
                        v-model:value="rule.threshold"
                        placeholder="阈值"
                        style="width: 120px"
                        :disabled="!rule.enabled"
                      />

                      <n-input
                        v-model:value="rule.message"
                        placeholder="预警消息"
                        style="flex: 1"
                        :disabled="!rule.enabled"
                      />

                      <n-button
                        size="small"
                        quaternary
                        type="error"
                        @click="handleRemoveWarningRule(rule.id)"
                      >
                        <template #icon>
                          <n-icon aria-hidden="true"><delete-icon /></n-icon>
                        </template>
                      </n-button>
                    </n-space>
                  </div>
                </div>

                <n-button type="primary" dashed @click="handleAddWarningRule">
                  <template #icon>
                    <n-icon aria-hidden="true"><add-icon /></n-icon>
                  </template>
                  添加预警规则
                </n-button>
              </n-space>
            </n-card>
          </n-tab-pane>
        </n-tabs>
      </n-spin>
    </n-card>

    <!-- 部门选择弹窗 -->
    <n-modal
      v-model:show="showDeptSelector"
      preset="card"
      title="选择部门"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <div class="modal-content">
        <n-alert type="info" :show-icon="false">
          部门选择组件 - 请在下方集成实际的部门选择器
        </n-alert>
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showDeptSelector = false">取消</n-button>
          <n-button type="primary" @click="handleDeptSelected([])">确定</n-button>
        </n-space>
      </template>
    </n-modal>

    <!-- 人员选择弹窗 -->
    <n-modal
      v-model:show="showUserSelector"
      preset="card"
      title="选择人员"
      :style="{ width: '600px' }"
      :mask-closable="false"
    >
      <div class="modal-content">
        <n-alert type="info" :show-icon="false">
          人员选择组件 - 请在下方集成实际的人员选择器
        </n-alert>
      </div>
      <template #footer>
        <n-space justify="end">
          <n-button @click="showUserSelector = false">取消</n-button>
          <n-button type="primary" @click="handleUserSelected([])">确定</n-button>
        </n-space>
      </template>
    </n-modal>
  </div>
</template>

<style scoped>
.target-config-container {
  padding: 16px;
  height: calc(100vh - 120px);
  overflow: auto;
}

.toolbar-card {
  margin-bottom: 16px;
  border-radius: 8px;
}

.content-card {
  border-radius: 8px;
}

.warning-rule-item {
  padding: 12px;
  background: #f9f9f9;
  border-radius: 8px;
  margin-bottom: 12px;
}

.modal-content {
  min-height: 200px;
}

:deep(.n-form-item) {
  margin-bottom: 16px;
}

:deep(.n-tabs-tab) {
  padding: 12px 16px;
}
</style>
