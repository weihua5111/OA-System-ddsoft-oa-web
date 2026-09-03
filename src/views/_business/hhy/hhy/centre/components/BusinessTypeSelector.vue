<script setup lang="ts">
/**
 * 业务类型选择器组件
 * 功能：展示业务类型Tab，支持管理弹框进行增删改查
 */
import { ref, computed, onMounted } from 'vue';
import {
  NButton,
  NCard,
  NDrawer,
  NDrawerContent,
  NDataTable,
  NForm,
  NFormItem,
  NInput,
  NInputNumber,
  NColorPicker,
  NPopconfirm,
  NSpace,
  NTag,
  NSelect,
  useMessage,
  NIcon,
  NEmpty,
  NSpin
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useLoading } from '@sa/hooks';
import {
  fetchGetBusinessTypeList,
  fetchCreateBusinessType,
  fetchUpdateBusinessType,
  fetchDeleteBusinessType,
  type BusinessType,
  type BusinessTypeOperateParams
} from '@/service/api/app-classify';
import { $t } from '@/locales';

defineOptions({
  name: 'BusinessTypeSelector'
});

interface Props {
  /** 抽屉是否可见 */
  visible?: boolean;
}

interface Emits {
  (e: 'update:visible', value: boolean): void;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false
});

const emit = defineEmits<Emits>();

/** 抽屉可见性（内部状态，与 visible prop 双向绑定） */
const drawerVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
});

const message = useMessage();
const { loading, startLoading, endLoading } = useLoading();

/** 业务类型列表 */
const businessTypes = ref<BusinessType[]>([]);

/** 加载业务类型列表 */
async function loadBusinessTypes() {
  startLoading();
  try {
    const { data, error } = await fetchGetBusinessTypeList();
    if (error) {
      message.error($t('common.getError'));
      return;
    }
    businessTypes.value = data || [];
  } catch (err) {
    console.error('Failed to load business types:', err);
    message.error($t('common.getError'));
  } finally {
    endLoading();
  }
}

/** 初始化加载 */
onMounted(() => {
  loadBusinessTypes();
});

// ==================== 管理弹框相关 ====================

/** 编辑表单数据 */
const editingForm = ref<BusinessTypeOperateParams>({
  name: '',
  code: '',
  icon: '',
  color: '#667eea',
  sort: 0,
  status: 1,
  remark: ''
});

/** 是否为编辑模式 */
const isEdit = ref(false);
const editingId = ref<number | null>(null);

/** 是否显示新增表单（与编辑模式独立控制） */
const showAddForm = ref(false);

/** 表单规则 */
const formRules = {
  name: { required: true, message: '请输入业务类型名称', trigger: 'blur' },
  code: { required: true, message: '请输入业务类型编码', trigger: 'blur' }
};

/** 打开新增弹框 */
function handleAdd() {
  isEdit.value = false;
  editingId.value = null;
  showAddForm.value = true;
  editingForm.value = {
    name: '',
    code: '',
    icon: '',
    color: '#667eea',
    sort: businessTypes.value.length + 1,
    status: 1,
    remark: ''
  };
}

/** 打开编辑弹框 */
function handleEdit(row: BusinessType) {
  isEdit.value = true;
  editingId.value = row.id;
  editingForm.value = {
    name: row.name,
    code: row.code,
    icon: row.icon || '',
    color: row.color || '#667eea',
    sort: row.sort,
    status: row.status,
    remark: row.remark || ''
  };
}

/** 保存业务类型 */
async function handleSave() {
  if (!editingForm.value.name || !editingForm.value.code) {
    message.warning('请填写必填项');
    return;
  }

  // 检查编码重复
  const exists = businessTypes.value.some(
    (item) => item.code === editingForm.value.code && item.id !== editingId.value
  );
  if (exists) {
    message.error('业务类型编码已存在');
    return;
  }

  try {
    if (isEdit.value && editingId.value) {
      const { error } = await fetchUpdateBusinessType(editingId.value, editingForm.value);
      if (error) {
        message.error($t('common.updateError'));
        return;
      }
      message.success($t('common.updateSuccess'));
    } else {
      const { error } = await fetchCreateBusinessType(editingForm.value);
      if (error) {
        message.error($t('common.saveError'));
        return;
      }
      message.success($t('common.saveSuccess'));
    }
    await loadBusinessTypes();
    showAddForm.value = false;
    drawerVisible.value = false;
  } catch (err) {
    console.error('Failed to save business type:', err);
    message.error($t('common.operationError'));
  }
}

/** 删除业务类型 */
async function handleDelete(id: number) {
  const { error } = await fetchDeleteBusinessType(id);
  if (error) {
    message.error($t('common.deleteError'));
    return;
  }
  message.success($t('common.deleteSuccess'));
  await loadBusinessTypes();

  // 如果删除的是当前选中项，重置选中
  if (activeTab.value && !businessTypes.value.find((item) => item.code === activeTab.value)) {
    activeTab.value = undefined;
  }
}

/** 表格列定义 */
const columns: DataTableColumns<BusinessType> = [
  {
    title: '排序',
    key: 'sort',
    width: 80
  },
  {
    title: '名称',
    key: 'name',
    width: 120
  },
  {
    title: '编码',
    key: 'code',
    width: 120
  },
  {
    title: '颜色',
    key: 'color',
    width: 80,
    render: (row) => {
      return h('div', {
        style: {
          width: '20px',
          height: '20px',
          backgroundColor: row.color || '#667eea',
          borderRadius: '4px'
        }
      });
    }
  },
  {
    title: '图标',
    key: 'icon',
    width: 120,
    ellipsis: { tooltip: true },
    render: (row) => row.icon || '-'
  },
  {
    title: '状态',
    key: 'status',
    width: 80,
    render: (row) => {
      return h(
        NTag,
        { type: row.status === 1 ? 'success' : 'error', size: 'small' },
        { default: () => (row.status === 1 ? '启用' : '禁用') }
      );
    }
  },
  {
    title: '备注',
    key: 'remark',
    ellipsis: { tooltip: true }
  },
  {
    title: '操作',
    key: 'actions',
    width: 120,
    fixed: 'right',
    render: (row) => {
      return h(
        NSpace,
        { size: 'small' },
        {
          default: () => [
            h(
              NButton,
              { size: 'small', text: true, type: 'primary', onClick: () => handleEdit(row) },
              { default: () => '编辑' }
            ),
            h(
              NPopconfirm,
              { onPositiveClick: () => handleDelete(row.id) },
              {
                trigger: () =>
                  h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
                default: () => '确定删除该业务类型?'
              }
            )
          ]
        }
      );
    }
  }
];

// 导入 h 函数
import { h } from 'vue';
</script>

<template>
  <div class="business-type-selector">
    <!-- 管理抽屉 -->
    <n-drawer v-model:show="drawerVisible" :width="800" placement="right">
      <n-drawer-content :title="'业务类型管理'" closable>
        <template #header>
          <div class="drawer-header">
            <span>业务类型管理</span>
            <n-button type="primary" size="small" @click="handleAdd">
              <template #icon>
                <n-icon :component="AddOutline" aria-hidden="true" />
              </template>
              新增
            </n-button>
          </div>
        </template>

        <n-spin :show="loading">
          <!-- 编辑/新增表单 -->
          <n-card v-if="isEdit || showAddForm" :bordered="false" class="edit-form-card">
            <n-form
              :model="editingForm"
              :rules="formRules"
              label-placement="left"
              label-width="80"
              require-mark-placement="right-hanging"
            >
              <n-form-item label="名称" path="name">
                <n-input v-model:value="editingForm.name" placeholder="请输入业务类型名称" />
              </n-form-item>
              <n-form-item label="编码" path="code">
                <n-input
                  v-model:value="editingForm.code"
                  placeholder="请输入业务类型编码"
                  :disabled="isEdit"
                />
              </n-form-item>
              <n-form-item label="颜色" path="color">
                <n-color-picker
                  v-model:value="editingForm.color"
                  :swatches="['#667eea', '#10b981', '#f59e0b', '#3b82f6', '#ec4899', '#ef4444']"
                />
              </n-form-item>
              <n-form-item label="图标" path="icon">
                <n-input v-model:value="editingForm.icon" placeholder="请输入图标名称，如 material-symbols:apps" />
              </n-form-item>
              <n-form-item label="排序" path="sort">
                <n-input-number v-model:value="editingForm.sort" :min="0" :max="999" />
              </n-form-item>
              <n-form-item label="状态" path="status">
                <n-select
                  v-model:value="editingForm.status"
                  :options="[
                    { label: '启用', value: 1 },
                    { label: '禁用', value: 0 }
                  ]"
                  style="width: 120px"
                />
              </n-form-item>
              <n-form-item label="备注" path="remark">
                <n-input
                  v-model:value="editingForm.remark"
                  type="textarea"
                  placeholder="请输入备注"
                  :rows="2"
                />
              </n-form-item>
              <n-form-item>
                <n-space>
                  <n-button type="primary" @click="handleSave">保存</n-button>
                  <n-button @click="showAddForm = false; isEdit = false">取消</n-button>
                </n-space>
              </n-form-item>
            </n-form>
          </n-card>

          <!-- 数据表格 -->
          <n-data-table
            :columns="columns"
            :data="businessTypes"
            :pagination="{ pageSize: 10 }"
            :bordered="false"
          />

          <n-empty v-if="businessTypes.length === 0 && !loading" description="暂无业务类型" />
        </n-spin>
      </n-drawer-content>
    </n-drawer>
  </div>
</template>

<script lang="ts">
// 图标导入
import { AddOutline } from '@vicons/ionicons5';
export default {
  data() {
    return {
      AddOutline
    };
  }
};
</script>

<style scoped>
.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.edit-form-card {
  margin-bottom: 16px;
  background: var(--hover-bg-color);
}
</style>
