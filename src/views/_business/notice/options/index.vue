<script setup lang="ts">
/**
 * 通知选项管理页面 - Notice Options Management Page
 *
 * 功能：
 * 1. 通知选项列表展示
 * 2. 选项编辑
 * 3. 用户选项初始化
 * 4. 批量保存选项
 *
 * 对接新后端: D:\20250122\oa\flowengine-reborn\RuoYi-Vue-Plus-5.X
 * 后端接口: /notice/options
 *
 * 技术栈：Vue 3 Composition API + TypeScript + Naive UI
 */
import { defineOptions, h, ref, reactive, computed, onMounted } from 'vue';
import {
  NCard,
  NGrid,
  NGi,
  NInput,
  NInputNumber,
  NSelect,
  NSpace,
  NButton,
  NIcon,
  NSpin,
  NEmpty,
  NTabs,
  NTabPane,
  NTag,
  NTooltip,
  NModal,
  NForm,
  NFormItem,
  NSwitch,
  NDataTable,
  NCheckbox,
  NAlert,
  useMessage,
  useDialog,
  type DataTableColumns
} from 'naive-ui';
import {
  RefreshOutline,
  CreateOutline,
  PersonOutline,
  SettingsOutline,
  TrashOutline,
  SaveOutline
} from '@vicons/ionicons5';
import {
  fetchNoticeOptionsList,
  fetchNoticeOptionsDetail,
  saveNoticeOptions,
  deleteNoticeOptions,
  batchSaveNoticeOptions,
  initUserNoticeOptions,
  type SysNoticeOptions,
  type NoticeOptionsQuery
} from '@/service/api/system/notice-options';
import { useAuthStore } from '@/store/modules/auth';

defineOptions({ name: 'NoticeOptionsManagement' });

const message = useMessage();
const dialog = useDialog();
const authStore = useAuthStore();

// ==================== 状态 ====================
const loading = ref(false);
const noticeOptions = ref<SysNoticeOptions[]>([]);
const currentTab = ref('list');
const currentUserId = ref<string>('');

// 筛选状态
const searchKeyword = ref('');
const selectedGroup = ref<string | null>(null);

// 分组选项
const groupOptions = [
  { label: '全部分组', value: null },
  { label: '通知方式', value: 'notify_method' },
  { label: '通知类型', value: 'notify_type' },
  { label: '提醒设置', value: 'reminder' },
  { label: '声音设置', value: 'sound' }
];

// 编辑弹窗状态
const editVisible = ref(false);
const editLoading = ref(false);
const editForm = ref<SysNoticeOptions>({});

// 用户选项表单
const userOptionsForm = reactive<Record<string, string | boolean>>({});
const noticeOptionsApiAvailable = ref(true);

// ==================== 表格列定义 ====================
const columns: DataTableColumns<SysNoticeOptions> = [
  { title: '选项标签', key: 'optionLabel', width: 150 },
  { title: '选项键', key: 'optionKey', width: 150 },
  { title: '选项值', key: 'optionValue', ellipsis: { tooltip: true } },
  {
    title: '分组',
    key: 'optionGroup',
    width: 120,
    render: (row) => {
      const groupMap: Record<string, string> = {
        notify_method: '通知方式',
        notify_type: '通知类型',
        reminder: '提醒设置',
        sound: '声音设置'
      };
      return groupMap[row.optionGroup || ''] || row.optionGroup;
    }
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (row) => {
      return h(
        NTag,
        { type: row.status === 1 ? 'success' : 'default', size: 'small' },
        () => row.status === 1 ? '启用' : '禁用'
      );
    }
  },
  { title: '排序', key: 'orderNum', width: 80 },
  { title: '备注', key: 'remark', ellipsis: { tooltip: true } },
  {
    title: '操作',
    key: 'actions',
    width: 150,
    fixed: 'right',
    render: (row) => {
      return h(NSpace, { size: 'small' }, () => [
        h(
          NTooltip,
          {},
          {
            trigger: () =>
              h(
                NButton,
                { size: 'small', quaternary: true, onClick: () => handleEdit(row) },
                { icon: () => h(NIcon, {}, () => h(CreateOutline)) }
              ),
            default: () => '编辑'
          }
        ),
        h(
          NTooltip,
          {},
          {
            trigger: () =>
              h(
                NButton,
                { size: 'small', quaternary: true, type: 'error', onClick: () => handleDelete(row) },
                { icon: () => h(NIcon, {}, () => h(TrashOutline)) }
              ),
            default: () => '删除'
          }
        )
      ]);
    }
  }
];

// ==================== 计算属性 ====================
const filteredOptions = computed(() => {
  let list = noticeOptions.value;
  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    list = list.filter(
      opt =>
        opt.optionLabel?.toLowerCase().includes(keyword) ||
        opt.optionKey?.toLowerCase().includes(keyword)
    );
  }
  if (selectedGroup.value) {
    list = list.filter(opt => opt.optionGroup === selectedGroup.value);
  }
  return list;
});

// 按分组显示选项
const groupedOptions = computed(() => {
  const groups: Record<string, SysNoticeOptions[]> = {};
  noticeOptions.value.forEach(opt => {
    const group = opt.optionGroup || 'other';
    if (!groups[group]) {
      groups[group] = [];
    }
    groups[group].push(opt);
  });
  return groups;
});

// ==================== 方法 ====================

/**
 * 加载通知选项列表
 */
async function loadNoticeOptions() {
  loading.value = true;
  try {
    const params: NoticeOptionsQuery = {};
    if (currentUserId.value) {
      params.userId = currentUserId.value;
    }
    if (selectedGroup.value) {
      params.optionGroup = selectedGroup.value;
    }
    const res = await fetchNoticeOptionsList(params);
    const options = extractNoticeOptions(res);
    noticeOptionsApiAvailable.value = true;
    noticeOptions.value = options;
    resetUserOptionsForm();
    options.forEach(opt => {
      userOptionsForm[opt.optionKey || ''] = opt.optionValue || '';
    });
  } catch (error) {
    noticeOptions.value = [];
    resetUserOptionsForm();
    noticeOptionsApiAvailable.value = !isNotFoundError(error);
    console.error('加载通知选项失败:', error);
    if (isNotFoundError(error)) {
      message.warning('通知选项接口不存在，当前页面已降级为空列表显示');
    } else {
      message.error('加载通知选项失败');
    }
  } finally {
    loading.value = false;
  }
}

/**
 * 加载当前用户选项
 */
async function loadCurrentUserOptions() {
  const userId = authStore.userInfo.user?.userId;
  if (userId) {
    currentUserId.value = String(userId);
    await loadNoticeOptions();
  }
}

/**
 * 编辑选项
 */
function handleEdit(option: SysNoticeOptions) {
  editForm.value = { ...option };
  editVisible.value = true;
}

/**
 * 保存选项
 */
async function handleSave() {
  if (!editForm.value.optionKey) {
    message.warning('请输入选项键');
    return;
  }

  editLoading.value = true;
  try {
    await saveNoticeOptions(editForm.value);
    message.success('保存成功');
    editVisible.value = false;
    loadNoticeOptions();
  } catch (error) {
    message.error('保存失败');
  } finally {
    editLoading.value = false;
  }
}

/**
 * 删除选项
 */
function handleDelete(option: SysNoticeOptions) {
  dialog.warning({
    title: '确认删除',
    content: `确定要删除选项"${option.optionLabel}"吗？`,
    positiveText: '确定',
    negativeText: '取消',
    onPositiveClick: async () => {
      try {
        await deleteNoticeOptions(option.id!);
        message.success('删除成功');
        loadNoticeOptions();
      } catch (error) {
        message.error('删除失败');
      }
    }
  });
}

/**
 * 初始化用户选项
 */
async function handleInitUserOptions() {
  const userId = authStore.userInfo.user?.userId;
  if (!userId) {
    message.warning('请先登录');
    return;
  }

  try {
    await initUserNoticeOptions(String(userId));
    message.success('用户选项初始化成功');
    loadNoticeOptions();
  } catch (error) {
    message.error('初始化失败');
  }
}

/**
 * 批量保存用户选项（调用后端 /notice/options/batch 端点）
 */
async function handleBatchSave() {
  editLoading.value = true;
  try {
    const optionsToSave = noticeOptions.value.map(opt => ({
      ...opt,
      optionValue: String(userOptionsForm[opt.optionKey || ''] || '')
    }));
    await batchSaveNoticeOptions(optionsToSave);
    message.success('保存成功');
  } catch {
    message.error('保存失败');
  } finally {
    editLoading.value = false;
  }
}

/**
 * 新建选项
 */
function handleCreate() {
  editForm.value = {
    optionType: '1',
    status: 1,
    orderNum: 0
  };
  editVisible.value = true;
}

/**
 * 获取分组名称
 */
function getGroupName(group: string): string {
  const groupMap: Record<string, string> = {
    notify_method: '通知方式',
    notify_type: '通知类型',
    reminder: '提醒设置',
    sound: '声音设置',
    other: '其他'
  };
  return groupMap[group] || group;
}

function extractNoticeOptions(payload: unknown): SysNoticeOptions[] {
  if (Array.isArray(payload)) {
    return payload;
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.data)) {
      return record.data as SysNoticeOptions[];
    }
    if (Array.isArray(record.rows)) {
      return record.rows as SysNoticeOptions[];
    }
    if (record.data && typeof record.data === 'object') {
      const nested = record.data as Record<string, unknown>;
      if (Array.isArray(nested.rows)) {
        return nested.rows as SysNoticeOptions[];
      }
      if (Array.isArray(nested.list)) {
        return nested.list as SysNoticeOptions[];
      }
    }
  }

  return [];
}

function resetUserOptionsForm() {
  Object.keys(userOptionsForm).forEach(key => {
    delete userOptionsForm[key];
  });
}

function isNotFoundError(error: unknown): boolean {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return status === 404;
}

/**
 * 获取选项输入组件类型
 */
function getOptionInputType(option: SysNoticeOptions): 'switch' | 'checkbox' | 'input' {
  // 根据选项键判断输入类型
  if (option.optionKey?.includes('enable') || option.optionKey?.includes('enabled')) {
    return 'switch';
  }
  if (option.optionValue === '1' || option.optionValue === '0' || option.optionValue === 'true' || option.optionValue === 'false') {
    return 'checkbox';
  }
  return 'input';
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadNoticeOptions();
});
</script>

<template>
  <div class="notice-options-management">
    <!-- 页面标题 -->
    <NCard>
      <div class="page-header">
        <h2>通知选项管理</h2>
        <NSpace>
          <NInput
            v-model:value="searchKeyword"
            placeholder="搜索选项..."
            clearable
            style="width: 200px"
          >
            <template #prefix>
              <NIcon aria-hidden="true"><SettingsOutline /></NIcon>
            </template>
          </NInput>
          <NSelect
            v-model:value="selectedGroup"
            :options="groupOptions"
            placeholder="选择分组"
            clearable
            style="width: 150px"
          />
          <NButton type="primary" @click="handleCreate">
            <template #icon>
              <NIcon aria-hidden="true"><CreateOutline /></NIcon>
            </template>
            新建选项
          </NButton>
        </NSpace>
      </div>
    </NCard>

    <!-- 内容区域 -->
    <NCard class="mt-4">
      <NTabs v-model:value="currentTab" type="line">
        <!-- 选项列表 -->
        <NTabPane name="list" tab="选项列表">
          <NSpin :show="loading">
            <NAlert
              v-if="!noticeOptionsApiAvailable"
              type="warning"
              title="通知选项接口暂不可用"
              class="mb-4"
            >
              当前后端未提供 `/notice/options/list`，页面已自动降级为空列表展示。
            </NAlert>
            <NDataTable
              :columns="columns"
              :data="filteredOptions"
              :pagination="{ pageSize: 10 }"
              :row-key="(row: SysNoticeOptions) => row.id"
            />
            <NEmpty v-if="filteredOptions.length === 0" description="暂无选项，点击新建按钮添加" />
          </NSpin>
        </NTabPane>

        <!-- 用户通知设置 -->
        <NTabPane name="user-settings" tab="用户通知设置">
          <template #tab>
            <NSpace>
              <NIcon aria-hidden="true"><PersonOutline /></NIcon>
              我的通知设置
            </NSpace>
          </template>
          <NCard title="我的通知偏好设置" size="small" class="mb-4">
            <NSpace vertical>
              <NButton type="primary" @click="handleBatchSave" :loading="editLoading">
                <template #icon>
                  <NIcon aria-hidden="true"><SaveOutline /></NIcon>
                </template>
                保存设置
              </NButton>
              <NButton @click="handleInitUserOptions">
                <template #icon>
                  <NIcon aria-hidden="true"><RefreshOutline /></NIcon>
                </template>
                恢复默认
              </NButton>
            </NSpace>
          </NCard>

          <NSpin :show="loading">
            <NGrid :cols="2" :x-gap="16" :y-gap="16">
              <NGi v-for="(options, group) in groupedOptions" :key="group">
                <NCard :title="getGroupName(group as string)" size="small">
                  <NForm label-placement="left" label-width="120">
                    <NFormItem
                      v-for="option in options"
                      :key="option.id"
                      :label="option.optionLabel"
                    >
                      <!-- 开关类型 -->
                      <NSwitch
                        v-if="getOptionInputType(option) === 'switch'"
                        v-model:value="userOptionsForm[option.optionKey || '']"
                        @update:value="(val: boolean) => userOptionsForm[option.optionKey || ''] = val ? '1' : '0'"
                      />
                      <!-- 复选框类型 -->
                      <NCheckbox
                        v-else-if="getOptionInputType(option) === 'checkbox'"
                        v-model:checked="userOptionsForm[option.optionKey || '']"
                        @update:checked="(val: boolean) => userOptionsForm[option.optionKey || ''] = val ? '1' : '0'"
                      >
                        {{ option.optionLabel }}
                      </NCheckbox>
                      <!-- 输入框类型 -->
                      <NInput
                        v-else
                        v-model:value="userOptionsForm[option.optionKey || '']"
                        :placeholder="option.remark || '请输入'"
                      />
                    </NFormItem>
                  </NForm>
                </NCard>
              </NGi>
            </NGrid>
            <NEmpty v-if="Object.keys(groupedOptions).length === 0" description="暂无通知选项" />
          </NSpin>
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 编辑弹窗 -->
    <NModal
      v-model:show="editVisible"
      preset="card"
      :title="editForm.id ? '编辑选项' : '新建选项'"
      style="width: 500px"
    >
      <NForm label-placement="left" label-width="100">
        <NFormItem label="选项标签" required>
          <NInput v-model:value="editForm.optionLabel" placeholder="请输入选项标签" />
        </NFormItem>
        <NFormItem label="选项键" required>
          <NInput v-model:value="editForm.optionKey" placeholder="请输入选项键（英文）" />
        </NFormItem>
        <NFormItem label="选项值">
          <NInput v-model:value="editForm.optionValue" placeholder="请输入选项值" />
        </NFormItem>
        <NFormItem label="选项分组">
          <NSelect
            v-model:value="editForm.optionGroup"
            :options="groupOptions.slice(1)"
            placeholder="选择分组"
          />
        </NFormItem>
        <NFormItem label="显示顺序">
          <NInputNumber v-model:value="editForm.orderNum" :min="0" />
        </NFormItem>
        <NFormItem label="状态">
          <NSwitch v-model:value="editForm.status" :checked-value="1" :unchecked-value="0" />
        </NFormItem>
        <NFormItem label="备注">
          <NInput
            v-model:value="editForm.remark"
            type="textarea"
            placeholder="请输入备注"
            :rows="2"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="editVisible = false">取消</NButton>
          <NButton type="primary" :loading="editLoading" @click="handleSave">
            保存
          </NButton>
        </NSpace>
      </template>
    </NModal>
  </div>
</template>

<style scoped>
.notice-options-management {
  padding: 16px;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.page-header h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.mt-4 {
  margin-top: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}
</style>
