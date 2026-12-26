<script setup lang="ts">
import { computed, h, onMounted, reactive, ref } from 'vue';
import {
  NAlert,
  NBadge,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTabPane,
  NTabs,
  NTag,
  NText
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import {
  fetchAddDemoUser,
  fetchDeleteDemoUser,
  fetchDisableDemoMode,
  fetchEnableDemoMode,
  fetchGetDemoModeConfig,
  fetchGetDemoUsers,
  fetchGetOaPlanning,
  fetchIsDemoModeEnabled
} from '@/service/api/system/personal-setting';
import type { DemoModeConfig } from '@/types/api/personal-setting';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({ name: 'DemoModeSettings' });

/** 演示用户本地视图模型（类型文件未导出 DemoUser，按页面实际读取结构声明） */
interface DemoUser {
  id?: string | number;
  name?: string;
  [key: string]: any;
}

/**
 * 表单模型：remindTime/loginTime/loginNum 初始值为 null，后端也可能回传字符串，
 * 而 NInputNumber 按 number|null 绑定；本地覆盖这三个字段，仅类型层适配，运行时不变。
 */
type DemoModeForm = Omit<DemoModeConfig, 'remindTime' | 'loginTime' | 'loginNum'> & {
  remindTime?: number | null;
  loginTime?: number | null;
  loginNum?: number | null;
};

const loading = ref(false);
const saving = ref(false);
const enabled = ref(false);
const demoDataEnabled = ref(true);
const activeTab = ref('config');

const formData = ref<DemoModeForm>({
  remindTime: null,
  tableId: '',
  tableName: '',
  loginType: '1',
  loginTime: null,
  loginNum: null,
  remindMsg: '',
  userIds: []
});

const demoUsers = ref<DemoUser[]>([]);
const userSelectorRef = ref<InstanceType<typeof UserSelector>>();
const currentUserName = ref('');

// 流程选择相关
const flowModalVisible = ref(false);
const flowLoading = ref(false);
const selectedFlowId = ref<string>('');
const flowPagination = reactive({ page: 1, pageSize: 10, total: 0 });

/** 流程项类型 */
interface FlowItem {
  id: string;
  name: string;
}

/** 原始API返回的流程项 */
interface RawFlowItem {
  id?: string | number;
  name?: string;
  tableName?: string;
}

// 演示场景预设
const sceneOptions = [
  { label: '完整功能演示', value: 'full', description: '展示所有系统功能' },
  { label: '审批流程演示', value: 'approval', description: '专注于审批流程' },
  { label: '数据管理演示', value: 'data', description: '展示数据管理能力' },
  { label: '自定义场景', value: 'custom', description: '自定义演示场景' }
];

const selectedScene = ref('full');
const sceneConfig = ref({
  showWorkflow: true,
  showForm: true,
  showReport: true,
  showData: true
});

const flowList = ref<FlowItem[]>([]);

const isSceneConfigVisible = computed(() => selectedScene.value === 'custom');

// 流程表格列定义
const flowColumns: DataTableColumns<{ id: string; name: string }> = [
  {
    title: '选择',
    key: 'select',
    width: 60,
    render(row) {
      return h('div', {}, [
        h('input', {
          type: 'radio',
          name: 'flow-select',
          checked: selectedFlowId.value === row.id,
          onChange: () => selectFlow(row)
        })
      ]);
    }
  },
  { title: '流程名称', key: 'name' }
];

// 加载流程列表
async function loadFlowList() {
  flowLoading.value = true;
  try {
    const res = await fetchGetOaPlanning();
    // 【20261002-整改: 查询类 res.data 已剥壳；后端返回 {oaplanning,fileplanning,userplanning}，兼容数组旧形态】
    // API 泛型声明为 OaPlanning[]，此处保留运行时“对象取 oaplanning、否则用数组本身”的兼容逻辑，仅做边界断言
    const list =
      ((res.data as unknown as { oaplanning?: RawFlowItem[] } | null | undefined)?.oaplanning ||
        (res.data as unknown as RawFlowItem[]) ||
        []) as RawFlowItem[];
    if (Array.isArray(list)) {
      flowList.value = list.map((item: RawFlowItem) => ({
        id: String(item.id || ''),
        name: item.name || item.tableName || ''
      }));
      flowPagination.total = flowList.value.length;
    }
  } catch {
    window.$message?.error('加载流程列表失败');
  } finally {
    flowLoading.value = false;
  }
}

// 选择流程
function selectFlow(row: { id: string; name: string }) {
  selectedFlowId.value = row.id;
}

// 打开流程弹窗
function openFlowModal() {
  selectedFlowId.value = formData.value.tableId || '';
  loadFlowList();
  flowModalVisible.value = true;
}

// 确认选择流程
function confirmFlowSelection() {
  const selected = flowList.value.find(f => f.id === selectedFlowId.value);
  if (selected) {
    formData.value.tableId = selected.id;
    formData.value.tableName = selected.name;
  }
  flowModalVisible.value = false;
}

async function loadData() {
  loading.value = true;
  try {
    const [configRes, usersRes] = await Promise.allSettled([fetchGetDemoModeConfig(), fetchGetDemoUsers()]);

    if (configRes.status === 'fulfilled' && configRes.value.data) {
      // API 泛型为 defs.flowengine.DemoModeConfig，边界收敛到本页表单模型
      formData.value = configRes.value.data as unknown as DemoModeForm;
    }

    if (usersRes.status === 'fulfilled' && usersRes.value.data) {
      const remoteUsers = (usersRes.value.data || []) as unknown as DemoUser[];
      demoUsers.value = remoteUsers;
      currentUserName.value = remoteUsers
        .map((u: DemoUser) => (typeof u === 'object' && 'name' in u ? u.name : ''))
        .filter(Boolean)
        .join('、');
    }
  } finally {
    loading.value = false;
  }
}

// 获取演示模式启用状态
async function loadEnabledStatus() {
  try {
    const res = await fetchIsDemoModeEnabled();
    if (res.data !== undefined) {
      enabled.value = Boolean(res.data);
    }
  } catch {
    // 忽略错误，使用默认值
  }
}

async function toggleDemoMode() {
  try {
    if (enabled.value) {
      await fetchDisableDemoMode();
    } else {
      await fetchEnableDemoMode();
    }
    enabled.value = !enabled.value;
    window.$message?.success(enabled.value ? '演示模式已启用' : '演示模式已禁用');
  } catch {
    window.$message?.error('操作失败');
  }
}

async function onSave() {
  saving.value = true;
  try {
    // 不标注为 DemoModeConfig：表单模型三个数值字段允许 null，而该类型为 string|number；
    // 下方 fetchAddDemoUser 调用边界已有整体 unknown 断言，此处仅保留推断对象，运行时不变
    const params = {
      ...formData.value,
      userIds: formData.value.userIds as (string | number)[]
    };
    // 页面 DemoModeConfig 与 API 声明的 defs.flowengine.DemoUser 结构不一致，按入参类型边界收敛
    await fetchAddDemoUser(params as unknown as Parameters<typeof fetchAddDemoUser>[0]);
    window.$message?.success('保存成功');
    await loadData();
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

async function handleDeleteDemoUser(id: string | number) {
  try {
    await fetchDeleteDemoUser(id);
    window.$message?.success('删除成功');
    await loadData();
  } catch {
    window.$message?.error('删除失败');
  }
}

function openUserSelector() {
  const users = (demoUsers.value || []).map((u: DemoUser) => ({
    id: String(u.id || u),
    name: (u as unknown as { name?: string }).name || ''
  }));
  userSelectorRef.value?.show(users);
}

function handleUserSelectorConfirm(users: Array<{ id: string | number; name: string }>) {
  formData.value.userIds = users.map(u => u.id);
  currentUserName.value = users.map(u => u.name).join('、');
}

// 切换演示数据开关
function toggleDemoData() {
  window.$message?.info(demoDataEnabled.value ? '演示数据已开启' : '演示数据已关闭');
}

// 场景选择变化处理
function handleSceneChange(scene: string) {
  selectedScene.value = scene;
  switch (scene) {
    case 'full':
      sceneConfig.value = { showWorkflow: true, showForm: true, showReport: true, showData: true };
      break;
    case 'approval':
      sceneConfig.value = { showWorkflow: true, showForm: true, showReport: false, showData: false };
      break;
    case 'data':
      sceneConfig.value = { showWorkflow: false, showForm: false, showReport: true, showData: true };
      break;
    case 'custom':
      break;
  }
}

onMounted(() => {
  loadData();
  loadEnabledStatus();
});
</script>

<template>
  <NCard title="演示模式设置" :bordered="false" class="demo-card">
    <NTabs v-model:value="activeTab" type="line" animated>
      <!-- 基础配置 -->
      <NTabPane name="config" tab="基础配置">
        <NAlert type="warning" :show-icon="true" class="mb-16px">
          演示模式开启后，指定账号将进入演示状态，可用于系统演示和数据展示
        </NAlert>

        <!-- 启用开关 -->
        <div class="enable-section">
          <NSpace align="center">
            <span class="enable-label">启用演示模式</span>
            <NSwitch :value="enabled" @update:value="toggleDemoMode" />
            <NTag :type="enabled ? 'success' : 'default'" size="small">
              {{ enabled ? '已启用' : '已禁用' }}
            </NTag>
          </NSpace>
          <NDivider />
          <NSpace align="center">
            <span class="enable-label">演示数据开关</span>
            <NSwitch v-model:value="demoDataEnabled" @update:value="toggleDemoData" />
            <NText depth="3" style="font-size: 12px">开启后使用模拟数据，关闭后使用真实数据</NText>
          </NSpace>
        </div>

        <NCollapse default-expanded-names="['users', 'config']" class="mt-16px">
          <!-- 演示用户配置 -->
          <NCollapseItem title="演示用户配置" name="users">
            <NForm label-placement="left" label-width="140">
              <NFormItem label="演示模式生效账号">
                <NSpace align="center">
                  <NInput
                    v-model:value="currentUserName"
                    placeholder="请选择演示用户"
                    readonly
                    style="width: 300px; cursor: pointer"
                    @click="openUserSelector"
                  />
                  <NButton type="primary" size="small" @click="openUserSelector">选择用户</NButton>
                </NSpace>
              </NFormItem>

              <NFormItem v-if="demoUsers.length > 0" label="已有演示用户">
                <NSpace>
                  <NTag v-for="user in demoUsers" :key="user.id" closable @close="handleDeleteDemoUser(user.id!)">
                    {{ (user as unknown as { name?: string }).name || user.id }}
                  </NTag>
                </NSpace>
              </NFormItem>
            </NForm>
          </NCollapseItem>

          <!-- 演示模式参数 -->
          <NCollapseItem title="演示模式参数" name="config">
            <NForm label-placement="left" label-width="140">
              <NGrid :cols="2" :x-gap="16">
                <NGi>
                  <NFormItem label="登录后提醒时间">
                    <NSpace align="center">
                      <NInputNumber
                        v-model:value="formData.remindTime"
                        :min="1"
                        placeholder="分钟"
                        style="width: 100px"
                      />
                      <span>分钟后弹出验证框</span>
                    </NSpace>
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="账号过期方式">
                    <NSelect
                      v-model:value="formData.loginType"
                      :options="[
                        { label: '按时间', value: '1' },
                        { label: '按次数', value: '2' }
                      ]"
                      style="width: 160px"
                    />
                  </NFormItem>
                </NGi>
                <NGi v-if="formData.loginType === '1'">
                  <NFormItem label="有效期">
                    <NSpace align="center">
                      <NInputNumber
                        v-model:value="formData.loginTime"
                        :min="1"
                        placeholder="分钟"
                        style="width: 100px"
                      />
                      <span>分钟</span>
                    </NSpace>
                  </NFormItem>
                </NGi>
                <NGi v-if="formData.loginType === '2'">
                  <NFormItem label="使用次数">
                    <NSpace align="center">
                      <NInputNumber
                        v-model:value="formData.loginNum"
                        :min="1"
                        placeholder="次数"
                        style="width: 100px"
                      />
                      <span>次</span>
                    </NSpace>
                  </NFormItem>
                </NGi>
                <NGi>
                  <NFormItem label="过期提醒文字">
                    <NInput v-model:value="formData.remindMsg" placeholder="请输入过期提醒文字" style="width: 300px" />
                  </NFormItem>
                </NGi>
              </NGrid>
            </NForm>
          </NCollapseItem>
        </NCollapse>

        <div class="save-btn-wrapper">
          <NButton type="primary" :loading="saving" size="large" @click="onSave">保存演示配置</NButton>
        </div>
      </NTabPane>

      <!-- 演示场景 -->
      <NTabPane name="scene" tab="演示场景">
        <NAlert type="info" :show-icon="true" class="mb-16px">选择预设的演示场景，快速配置演示内容</NAlert>

        <NGrid :cols="4" :x-gap="16" :y-gap="16" class="scene-grid">
          <NGi v-for="scene in sceneOptions" :key="scene.value">
            <div
              class="scene-card"
              :class="{ 'scene-card-active': selectedScene === scene.value }"
              role="button"
              tabindex="0"
              @click="handleSceneChange(scene.value)"
              @keydown.enter.prevent="($event.currentTarget as HTMLElement).click()"
              @keydown.space.prevent="($event.currentTarget as HTMLElement).click()"
            >
              <div class="scene-icon">
                <NBadge v-if="selectedScene === scene.value" dot type="success" />
              </div>
              <div class="scene-info">
                <NText strong>{{ scene.label }}</NText>
                <NText depth="3" style="font-size: 12px">{{ scene.description }}</NText>
              </div>
            </div>
          </NGi>
        </NGrid>

        <!-- 自定义场景配置 -->
        <NCollapse v-if="isSceneConfigVisible" class="mt-16px">
          <NCollapseItem title="自定义场景配置" name="custom">
            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NFormItem label="工作流模块">
                  <NSwitch v-model:value="sceneConfig.showWorkflow" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="表单模块">
                  <NSwitch v-model:value="sceneConfig.showForm" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="报表模块">
                  <NSwitch v-model:value="sceneConfig.showReport" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="数据模块">
                  <NSwitch v-model:value="sceneConfig.showData" />
                </NFormItem>
              </NGi>
            </NGrid>
          </NCollapseItem>
        </NCollapse>
      </NTabPane>

      <!-- 流程配置 -->
      <NTabPane name="flow" tab="流程配置">
        <NAlert type="info" :show-icon="true" class="mb-16px">选择演示流程，配置演示表单提交场景</NAlert>

        <NForm label-placement="left" label-width="140">
          <NFormItem label="演示提交表单">
            <NSpace align="center">
              <NInput v-model:value="formData.tableName" placeholder="请选择流程表单" readonly style="width: 300px" />
              <NButton type="primary" size="small" @click="openFlowModal">选择流程</NButton>
              <NButton
                v-if="formData.tableName"
                size="small"
                type="error"
                ghost
                @click="
                  formData.tableId = '';
                  formData.tableName = '';
                "
              >
                清除
              </NButton>
            </NSpace>
          </NFormItem>
        </NForm>
      </NTabPane>
    </NTabs>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserSelectorConfirm" />

    <!-- 流程选择弹窗 -->
    <NModal v-model:show="flowModalVisible" preset="card" title="选择流程" style="width: 600px" :mask-closable="false">
      <NSpin :show="flowLoading">
        <NDataTable
          :columns="flowColumns"
          :data="flowList"
          :pagination="false"
          :row-key="(row: { id: string }) => row.id"
          :row-class-name="() => 'cursor-pointer'"
          @click:row="(row: FlowItem) => selectFlow(row)"
        />
      </NSpin>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="flowModalVisible = false">取消</NButton>
          <NButton type="primary" @click="confirmFlowSelection">确认</NButton>
        </NSpace>
      </template>
    </NModal>
  </NCard>
</template>

<style scoped>
.demo-card {
  max-width: 900px;
}

.mb-16px {
  margin-bottom: 16px;
}

.mt-16px {
  margin-top: 16px;
}

.enable-section {
  padding: 16px;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
}

.enable-label {
  font-size: 15px;
  font-weight: 500;
  margin-right: 8px;
}

.save-btn-wrapper {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
}

.scene-grid {
  margin-top: 16px;
}

.scene-card {
  padding: 16px;
  border: 2px solid var(--n-border-color);
  border-radius: 8px;
  cursor: pointer;
  transition:
    transform 0.3s ease,
    opacity 0.3s ease,
    background-color 0.3s ease,
    border-color 0.3s ease,
    color 0.3s ease,
    box-shadow 0.3s ease;
  background: var(--n-color);
}

.scene-card:hover {
  border-color: var(--primary-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
}

.scene-card-active {
  border-color: var(--primary-color);
  background: var(--n-color-embedded);
}

.scene-icon {
  width: 40px;
  height: 40px;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--hover-bg-color);
  border-radius: 8px;
}

.scene-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

:deep(.cursor-pointer) {
  cursor: pointer;
}
</style>
