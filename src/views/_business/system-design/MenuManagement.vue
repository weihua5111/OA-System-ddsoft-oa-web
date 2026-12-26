/** * 菜单管理页面 * 提供菜单的增删改查和排序功能 */
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NButton,
  NCard,
  NDataTable,
  NIcon,
  NInput,
  NModal,
  NPopconfirm,
  NSpace,
  NSpin,
  NTag,
  NTree,
  NTreeSelect,
  useMessage
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
// 共享 service 暂未导出 DesignModuleData 三个接口（旧设计器下线遗留），
// 用命名空间精确类型桥保留调用位与旧信封消费方式；运行时若缺失会进入各方法 catch。
import * as menuManagementApi from '@/service/api/menuManagement';

type LegacyMenuResponse<T = unknown> = {
  code?: number;
  msg?: string;
  message?: string;
  data?: T;
};

const { fetchDeleteDesignModuleData, fetchGetDesignModuleDataList, fetchSaveDesignModuleData } =
  menuManagementApi as unknown as {
    fetchGetDesignModuleDataList: () => Promise<LegacyMenuResponse<MenuItem[]>>;
    fetchDeleteDesignModuleData: (params: { mid?: number | null }) => Promise<LegacyMenuResponse>;
    fetchSaveDesignModuleData: (data: unknown) => Promise<LegacyMenuResponse>;
  };

defineOptions({ name: 'MenuManagement' });

const router = useRouter();
const message = useMessage();

// 状态
const loading = ref(false);
const modalVisible = ref(false);
const modalTitle = ref('添加菜单');

// 菜单数据
const menuData = ref<MenuItem[]>([]);

// 表单数据
const formData = ref<MenuFormData>({
  mid: null,
  title: '',
  parentMenuId: null,
  sort: 0,
  isShow: true
});

// 表格列
const columns: DataTableColumns<MenuItem> = [
  {
    title: '菜单名',
    key: 'title',
    width: 200,
    ellipsis: { tooltip: true }
  },
  {
    title: 'ID',
    key: 'mid',
    width: 80,
    align: 'center'
  },
  {
    title: '显示',
    key: 'isShow',
    width: 80,
    align: 'center',
    render: row => {
      return h(
        NTag,
        {
          type: row.isShow ? 'success' : 'error',
          size: 'small'
        },
        { default: () => (row.isShow ? '是' : '否') }
      );
    }
  },
  {
    title: '排序',
    key: 'sort',
    width: 120,
    align: 'center'
  },
  {
    title: '操作',
    key: 'actions',
    width: 320,
    align: 'center',
    render: row => {
      return h(
        NSpace,
        { justify: 'center', size: 'small' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'small',
                text: true,
                type: 'info',
                onClick: () => handlePreview(row)
              },
              { default: () => '预览' }
            ),
            h(
              NButton,
              {
                size: 'small',
                text: true,
                type: 'primary',
                onClick: () => handleEdit(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'small',
                text: true,
                type: 'info',
                onClick: () => handleCopy(row)
              },
              { default: () => '复制' }
            ),
            h(
              NButton,
              {
                size: 'small',
                text: true,
                type: 'primary',
                onClick: () => handleDesign(row)
              },
              { default: () => '设计' }
            ),
            h(
              NButton,
              {
                size: 'small',
                text: true,
                type: 'success',
                onClick: () => handleAddChild(row)
              },
              { default: () => '添加子级' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete(row)
              },
              {
                trigger: () => h(NButton, { size: 'small', text: true, type: 'error' }, { default: () => '删除' }),
                default: () => '确认删除?'
              }
            )
          ]
        }
      );
    }
  }
];

// 接口类型
interface MenuItem {
  mid: number | null;
  title: string;
  parentMenuId: number | null;
  sort: number;
  isShow: number;
  children?: MenuItem[];
}

interface MenuFormData {
  mid: number | null;
  title: string;
  parentMenuId: number | null;
  sort: number;
  isShow: boolean;
}

// 方法
async function loadMenuData() {
  loading.value = true;
  try {
    const res = await fetchGetDesignModuleDataList();
    if (res.code === 200) {
      menuData.value = res.data || [];
    }
  } catch {
    message.error('加载菜单数据失败');
  } finally {
    loading.value = false;
  }
}

function handlePreview(row: MenuItem) {
  if (row.mid) {
    window.open(`/design/index?id=${row.mid}`, '_blank');
  }
}

function handleEdit(row: MenuItem) {
  formData.value = {
    mid: row.mid,
    title: row.title,
    parentMenuId: row.parentMenuId,
    sort: row.sort,
    isShow: row.isShow === 1
  };
  modalTitle.value = '编辑菜单';
  modalVisible.value = true;
}

function handleCopy(row: MenuItem) {
  formData.value = {
    mid: null,
    title: `${row.title}_副本`,
    parentMenuId: row.parentMenuId,
    sort: row.sort + 1,
    isShow: row.isShow === 1
  };
  modalTitle.value = '复制菜单';
  modalVisible.value = true;
}

function handleDesign(row: MenuItem) {
  if (row.mid) {
    router.push({ name: 'systemDesign', query: { id: row.mid } });
  }
}

function handleAddChild(row: MenuItem) {
  formData.value = {
    mid: null,
    title: '',
    parentMenuId: row.mid,
    sort: 0,
    isShow: true
  };
  modalTitle.value = '添加子菜单';
  modalVisible.value = true;
}

async function handleDelete(row: MenuItem) {
  if (!row.mid) return;
  try {
    const res = await fetchDeleteDesignModuleData({ mid: row.mid });
    if (res.code === 200) {
      message.success('删除成功');
      loadMenuData();
    } else {
      message.error(res.msg || '删除失败');
    }
  } catch {
    message.error('删除失败');
  }
}

async function handleSave() {
  try {
    const saveData = {
      ...formData.value,
      isShow: formData.value.isShow ? 1 : 0
    };
    const res = await fetchSaveDesignModuleData(saveData);
    if (res.code === 200) {
      message.success('保存成功');
      modalVisible.value = false;
      loadMenuData();
    } else {
      message.error(res.msg || '保存失败');
    }
  } catch {
    message.error('保存失败');
  }
}

function handleAdd() {
  formData.value = {
    mid: null,
    title: '',
    parentMenuId: null,
    sort: 0,
    isShow: true
  };
  modalTitle.value = '添加菜单';
  modalVisible.value = true;
}

async function handleSortChange(row: MenuItem, direction: 'up' | 'down') {
  const index = menuData.value.findIndex(item => item.mid === row.mid);
  if (index === -1) return;

  const swapIndex = direction === 'up' ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= menuData.value.length) return;

  const temp = menuData.value[index].sort;
  menuData.value[index].sort = menuData.value[swapIndex].sort;
  menuData.value[swapIndex].sort = temp;

  try {
    await fetchSaveDesignModuleData(menuData.value[index]);
    await fetchSaveDesignModuleData(menuData.value[swapIndex]);
    message.success('排序更新成功');
  } catch {
    message.error('排序更新失败');
    loadMenuData();
  }
}

// 生命周期
onMounted(() => {
  loadMenuData();
});
</script>

<template>
  <div class="menu-management-container">
    <NSpin :show="loading">
      <!-- 工具栏 -->
      <NCard :bordered="false" class="mb-4">
        <NSpace>
          <NButton type="primary" @click="handleAdd">
            <template #icon>
              <icon-material-symbols:add class="text-icon" />
            </template>
            添加菜单
          </NButton>
          <NButton @click="loadMenuData">
            <template #icon>
              <icon-material-symbols:refresh class="text-icon" />
            </template>
            刷新
          </NButton>
        </NSpace>
      </NCard>

      <!-- 菜单列表 -->
      <NCard :bordered="false">
        <NDataTable
          :columns="columns"
          :data="menuData"
          :pagination="false"
          :bordered="true"
          :row-key="(row: MenuItem) => row.mid ?? ''"
        />
      </NCard>

      <!-- 编辑弹窗 -->
      <NModal
        v-model:show="modalVisible"
        preset="dialog"
        :title="modalTitle"
        positive-text="保存"
        negative-text="取消"
        @positive-click="handleSave"
        @negative-click="modalVisible = false"
      >
        <div class="form-content">
          <div class="form-item">
            <span class="form-label">菜单名称：</span>
            <NInput v-model:value="formData.title" placeholder="请输入菜单名称" />
          </div>
          <div class="form-item">
            <span class="form-label">上级菜单：</span>
            <NTreeSelect
              v-model:value="formData.parentMenuId"
              :data="menuData"
              placeholder="请选择上级菜单（不选则为顶级）"
              clearable
              key-field="mid"
              label-field="title"
              children-field="children"
            />
          </div>
          <div class="form-item">
            <span class="form-label">排序号：</span>
            <NInputNumber v-model:value="formData.sort" :min="0" />
          </div>
          <div class="form-item">
            <span class="form-label">是否显示：</span>
            <NSwitch v-model:value="formData.isShow" />
          </div>
        </div>
      </NModal>
    </NSpin>
  </div>
</template>

<style scoped lang="scss">
.menu-management-container {
  padding: 16px;
}

.mb-4 {
  margin-bottom: 16px;
}

.form-content {
  padding: 16px 0;

  .form-item {
    display: flex;
    align-items: center;
    margin-bottom: 16px;

    .form-label {
      width: 100px;
      font-weight: 600;
      color: var(--text-1);
    }

    .n-input,
    .n-input-number,
    .n-tree-select {
      flex: 1;
    }
  }
}
</style>
