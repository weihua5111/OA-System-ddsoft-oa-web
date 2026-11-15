<script setup lang="ts">
/**
 * 菜单管理主页

 */
import { computed, h, onMounted, ref } from 'vue';
import { NButton, NCard, NDataTable, NIcon, NInput, NModal, NPopconfirm, NRadio, NSpace, useMessage } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { AddOutline } from '@vicons/ionicons5';
import {
  fetchCopyMenuType,
  fetchDeleteMenuType,
  fetchGetMenuTypeList,
  fetchSetDefaultMenuType
} from '@/service/api/system/menu-admin';
import type { MenuType } from '@/service/api/system/menu-admin';
import { getLocale } from '@/utils/format';
import AddStair from '../components/addStair.vue';
import AddChild from '../components/addChild.vue';
import NodeTable from '../components/nodeTable.vue';
// 20261116-旧菜单管理页(system/temp/migrate/menu)下线，角标管理能力迁移保留到菜单管理主页
import MenuBadgeManager from '../components/MenuBadgeManager.vue';

defineOptions({ name: 'MenuAdminHome' });

const message = useMessage();

// ==================== 状态 ====================
const tableData = ref<MenuType[]>([]);
const loading = ref(false);
const keyword = ref('');

const filteredTableData = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  if (!kw) return tableData.value;
  return tableData.value.filter((item: any) => {
    const name = String(item?.name || '').toLowerCase();
    const sub1 = String(item?.subNameOne || '').toLowerCase();
    const sub2 = String(item?.subNameTwo || '').toLowerCase();
    const sub3 = String(item?.subNameTre || item?.subNameThree || '').toLowerCase();
    return name.includes(kw) || sub1.includes(kw) || sub2.includes(kw) || sub3.includes(kw);
  });
});

// 刷新标识
const refreshKey = ref(false);

// ==================== 菜单角标管理弹窗 ====================
const badgeVisible = ref(false);

// ==================== 新增/编辑菜单类型弹窗 ====================
const stairVisible = ref(false);
const stairTitle = ref('新增菜单');
const editingStairId = ref<string | number>('');
const stairDetailData = ref<MenuType>({});

function openAddStair() {
  editingStairId.value = '';
  stairDetailData.value = {};
  stairTitle.value = '新增菜单';
  stairVisible.value = true;
}

function openEditStair(row: MenuType) {
  // 20260527-优先使用idStr（字符串形式）避免JS大数精度丢失
  editingStairId.value = row.idStr || row.id || row.menuTypeId || '';
  stairTitle.value = '编辑菜单';
  // 加载详情数据
  fetchGetMenuTypeList({ id: editingStairId.value }).then((res: any) => {
    if ((res as any)?.code === '0' || Array.isArray(res)) {
      const data = Array.isArray(res) ? res : (res as any)?.data;
      if (data && data.length > 0) {
        stairDetailData.value = data[0];
      }
    }
  });
  stairVisible.value = true;
}

function handleStairSuccess() {
  stairVisible.value = false;
  loadData();
  refreshKey.value = !refreshKey.value;
}

// ==================== 新增/编辑子菜单节点弹窗 ====================
const childVisible = ref(false);
const childTitle = ref('新增节点菜单');
const currentMenuTypeId = ref<string | number | undefined>(undefined);
const currentParentId = ref<string | number>('1');
const editingChildId = ref<string | number | undefined>(undefined);
const childFormData = ref<any>({});

function openAddChild() {
  if (!currentMenuTypeId.value) {
    message.warning('请先选择一个菜单类型');
    return;
  }
  editingChildId.value = '';
  currentParentId.value = '1';
  childFormData.value = {};
  childTitle.value = '新增节点菜单';
  childVisible.value = true;
}

function openChildByParent(parentId: string | number) {
  if (!currentMenuTypeId.value) {
    message.warning('请先选择一个菜单类型');
    return;
  }
  editingChildId.value = '';
  currentParentId.value = parentId;
  childFormData.value = {};
  childTitle.value = '新增节点菜单';
  childVisible.value = true;
}

function openEditChild(data: any) {
  editingChildId.value = data.id || data.menuNodeId || '';
  currentParentId.value = data.parentId || data.parent?.id || '1';
  childFormData.value = { ...data };
  childTitle.value = '编辑节点菜单';
  childVisible.value = true;
}

function handleChildSuccess() {
  childVisible.value = false;
  nodeRefreshToken.value++;
  refreshKey.value = !refreshKey.value;
}

// ==================== 节点菜单弹窗 ====================
const nodeVisible = ref(false);
const nodeConfirmLoading = ref(false);
const nodeMenuTypeId = ref<string | number>('');
const nodeRefreshToken = ref(0);
// 20261104-chenweihua-节点菜单搜索关键词：仅对当前弹窗内的节点树生效，关闭/重开弹窗时清空
const nodeKeyword = ref('');

function handleMenuTree() {
  // 20260520-陈伟华-稳定性：占位回调使用稳定函数引用，避免模板内每次渲染创建新函数
}

function isApiSuccess(res: any) {
  // 20261028-陈伟华-"假成功"修复（与 addChild.vue 同一处缺陷的另两份副本）：
  // 菜单相关请求走 createFlatRequest（flat 模式），返回结构是 { data, error, response }，
  // 业务码在 res.data.code 而不是 res.code。原实现 `code == null` 兜底 → res.code 恒为
  // undefined → 条件恒真，于是 HTTP 层失败（请求没落库）也提示"操作成功"，
  // 用户以为删掉了/改好了，实际什么都没发生。
  // flat 模式下 error 就是唯一失败判据；只有非 flat 的裸响应才回退看 code，
  // 且 code 缺失一律按失败处理（宁可误报失败，绝不伪装成功）。
  // 失败详情由请求层 onError 统一 showErrorMsg 弹中文提示，这里的兜底文案无需再解析 error。
  if (res && typeof res === 'object' && 'error' in res) return !res.error;
  const code = res?.code ?? res?.data?.code;
  return code === '0' || code === 0 || code === 200 || code === '200' || code === '0000';
}

function openNodeMenu(row: MenuType) {
  const selectedId = row.id || row.menuTypeId || '';
  nodeMenuTypeId.value = selectedId;
  currentMenuTypeId.value = selectedId;
  nodeRefreshToken.value++;
  // 20261104-chenweihua-每次打开都重置搜索词，避免上一次的过滤结果带到别的菜单套
  nodeKeyword.value = '';
  nodeVisible.value = true;
}

function closeNodeMenu() {
  nodeVisible.value = false;
}

function handleChildAdd(parentId: string | number) {
  openChildByParent(parentId);
}

// ==================== 删除菜单类型（密码验证） ====================
const psdVisible = ref(false);
const psdValue = ref('');
const psdMenuId = ref<string | number>('');

function openDeletePsd(id: string | number) {
  psdValue.value = '';
  psdMenuId.value = id;
  psdVisible.value = true;
}

function confirmDelete() {
  if (!psdValue.value) {
    message.warning('请输入密码');
    return;
  }
  fetchDeleteMenuType(psdMenuId.value, psdValue.value).then((res: any) => {
    if (isApiSuccess(res)) {
      message.success('删除成功');
      loadData();
      psdVisible.value = false;
    } else {
      message.error((res as any)?.msg || (res as any)?.message || '删除失败');
    }
  });
}

// ==================== 复制菜单类型 ====================
const copyVisible = ref(false);
const copyName = ref('');
const copyMenuId = ref<string | number>('');

function openCopy(id: string | number) {
  copyName.value = '';
  copyMenuId.value = id;
  copyVisible.value = true;
}

function confirmCopy() {
  if (!copyName.value) {
    message.warning('请输入菜单名称');
    return;
  }
  fetchCopyMenuType(copyMenuId.value, copyName.value).then((res: any) => {
    if (isApiSuccess(res)) {
      message.success('操作成功');
      loadData();
      copyVisible.value = false;
    } else {
      message.error((res as any)?.msg || (res as any)?.message || '复制失败');
    }
  });
}

// ==================== 设置默认菜单 ====================
function handleSetDefault(row: MenuType) {
  // 20260527-优先使用idStr（字符串形式）避免JS大数精度丢失
  const menuId = row.idStr || row.id || row.menuTypeId || '';
  fetchSetDefaultMenuType(menuId).then((res: any) => {
    if (isApiSuccess(res)) {
      message.success('设置默认菜单成功');
      loadData();
    } else {
      message.error((res as any)?.msg || (res as any)?.message || '设置失败');
    }
  });
}

// ==================== 表格列定义 ====================
const columns: DataTableColumns<MenuType> = [
  {
    title: '序号',
    key: 'index',
    width: 60,
    align: 'center',
    render: (_, index) => index + 1
  },
  {
    title: '菜单名称',
    key: 'name',
    align: 'center',
    ellipsis: { tooltip: true }
  },
  {
    title: '创建时间',
    key: 'createDate',
    width: 180,
    align: 'center'
  },
  {
    title: '副名称1',
    key: 'subNameOne',
    width: 150,
    align: 'center',
    ellipsis: { tooltip: true }
  },
  {
    title: '展开级别',
    key: 'level',
    width: 100,
    align: 'center'
  },
  {
    title: '默认菜单',
    key: 'isDefault',
    width: 100,
    align: 'center',
    // 20260527-陈伟华-使用onChange而非onClick，避免重复触发
    render: row => {
      const isDefault = row.choose === 1 || row.choose === '1' || row.choose === true;
      return h(NRadio, {
        checked: isDefault,
        'onUpdate:checked': () => handleSetDefault(row)
      });
    }
  },
  {
    title: '更多设置',
    key: 'more',
    width: 100,
    align: 'center'
  },
  {
    title: '操作',
    key: 'actions',
    width: 220,
    align: 'center',
    fixed: 'right',
    render: row => {
      return h(
        NSpace,
        { size: 'small', justify: 'center' },
        {
          default: () => [
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'default',
                onClick: () => openCopy(row.idStr || row.id || row.menuTypeId || '')
              },
              { default: () => '复制' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'primary',
                onClick: () => openEditStair(row)
              },
              { default: () => '编辑' }
            ),
            h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'info',
                onClick: () => openNodeMenu(row)
              },
              { default: () => '节点菜单' }
            ),
            h(
              NPopconfirm,
              {
                onPositiveClick: () => openDeletePsd(row.idStr || row.id || row.menuTypeId || '')
              },
              {
                trigger: () =>
                  h(
                    NButton,
                    {
                      size: 'tiny',
                      quaternary: true,
                      type: 'error'
                    },
                    { default: () => '删除' }
                  ),
                default: () => '确定要删除此菜单类型吗？'
              }
            )
          ]
        }
      );
    }
  }
];

// ==================== 数据加载 ====================
function normalizeDateText(value: any): string {
  if (value == null || value === '') return '';
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toLocaleString(getLocale(), { hour12: false });
  if (typeof value === 'number') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleString(getLocale(), { hour12: false });
  }
  // 兼容后端返回 LocalDateTime 序列化对象
  if (typeof value === 'object') {
    const year = value.year;
    const month = value.monthValue ?? value.month;
    const day = value.dayOfMonth ?? value.day;
    const hour = value.hour ?? 0;
    const minute = value.minute ?? 0;
    const second = value.second ?? 0;
    if (year && month && day) {
      const mm = String(month).padStart(2, '0');
      const dd = String(day).padStart(2, '0');
      const hh = String(hour).padStart(2, '0');
      const mi = String(minute).padStart(2, '0');
      const ss = String(second).padStart(2, '0');
      return `${year}-${mm}-${dd} ${hh}:${mi}:${ss}`;
    }
  }
  return String(value);
}

function loadData() {
  if (loading.value) return;
  loading.value = true;
  fetchGetMenuTypeList()
    .then((res: any) => {
      const list = Array.isArray(res) ? res : (res as any)?.data || [];
      // 20260527-陈伟华-确保数据排序稳定：先按orderNum升序，再按id升序
      const sortedList = [...list].sort((a: any, b: any) => {
        const orderA = Number(a?.orderNum ?? 0);
        const orderB = Number(b?.orderNum ?? 0);
        if (orderA !== orderB) return orderA - orderB;
        // 如果orderNum相同，按id字符串排序确保顺序一致
        const idA = String(a?.id || a?.typeId || a?.menuTypeId || '');
        const idB = String(b?.id || b?.typeId || b?.menuTypeId || '');
        return idA.localeCompare(idB);
      });
      tableData.value = sortedList.map((item: any) => ({
        ...item,
        createDate: normalizeDateText(item?.createDate || item?.createTime)
      }));
    })
    .catch(() => {
      tableData.value = [];
    })
    .finally(() => {
      loading.value = false;
    });
}

// ==================== 生命周期 ====================
onMounted(() => {
  loadData();
  // 20260519-陈伟华-100%对齐旧版：窗口尺寸变化只影响布局，不应重复请求菜单类型列表
});
</script>

<template>
  <div class="menu-admin-home">
    <!-- 顶部按钮 -->
    <div class="top-bar">
      <NSpace align="center" :size="12">
        <NInput v-model:value="keyword" clearable placeholder="搜索菜单名称/副名称" style="width: 260px" />
        <NButton type="primary" @click="openAddStair">
          <template #icon>
            <NIcon aria-hidden="true"><AddOutline /></NIcon>
          </template>
          新增
        </NButton>
        <NButton @click="badgeVisible = true">角标管理</NButton>
      </NSpace>
    </div>

    <!-- 主数据表格 -->
    <NCard size="small">
      <NDataTable
        :columns="columns"
        :data="filteredTableData"
        :loading="loading"
        :bordered="true"
        :single-line="false"
        size="small"
        striped
        :row-key="row => String(row.id || row.menuTypeId)"
      />
    </NCard>

    <!-- 菜单角标管理弹窗（原旧菜单管理页能力，20261116 迁移保留） -->
    <NModal
      v-model:show="badgeVisible"
      preset="card"
      title="菜单角标管理"
      :style="{ width: '1100px', maxHeight: '80vh' }"
      :mask-closable="false"
    >
      <div class="modal-body">
        <MenuBadgeManager v-if="badgeVisible" />
      </div>
    </NModal>

    <!-- 新增/编辑菜单类型弹窗 -->
    <NModal
      v-model:show="stairVisible"
      preset="card"
      :title="stairTitle"
      :style="{ width: '1200px', maxHeight: '80vh' }"
      :mask-closable="false"
    >
      <div class="modal-body">
        <AddStair :menu-type-id="editingStairId" :stair-detail-data="stairDetailData" @success="handleStairSuccess" />
      </div>
    </NModal>

    <!-- 新增/编辑节点菜单弹窗 -->
    <NModal
      v-model:show="childVisible"
      preset="card"
      :title="childTitle"
      :style="{ width: '1300px', maxHeight: '80vh' }"
      :mask-closable="false"
    >
      <div class="modal-body">
        <AddChild
          :menu-type-id="currentMenuTypeId || ''"
          :menu-node-id="editingChildId || ''"
          :parent-id="currentParentId"
          :form-data="childFormData"
          @success="handleChildSuccess"
        />
      </div>
    </NModal>

    <!-- 节点菜单弹窗 -->
    <NModal
      v-model:show="nodeVisible"
      preset="card"
      :style="{ width: '800px', maxHeight: '80vh' }"
      :mask-closable="false"
    >
      <template #header>
        <div class="node-modal-header">
          <span>节点菜单</span>
          <div class="node-modal-tools">
            <NButton type="primary" size="small" @click="openAddChild">
              <template #icon>
                <NIcon aria-hidden="true"><AddOutline /></NIcon>
              </template>
              新增节点
            </NButton>
            <!-- 20261104-chenweihua-节点搜索：按节点名称过滤下方节点树，命中项自动展开定位 -->
            <NInput
              v-model:value="nodeKeyword"
              size="small"
              clearable
              placeholder="搜索节点名称"
              class="node-modal-search"
            />
          </div>
        </div>
      </template>
      <div class="node-modal-body">
        <div class="node-table-wrap">
          <NodeTable
            :id-menu="String(nodeMenuTypeId)"
            :refresh-token="nodeRefreshToken"
            :keyword="nodeKeyword"
            @append="handleChildAdd"
            @node-table="openEditChild"
            @menu-tree="handleMenuTree"
          />
        </div>
      </div>
    </NModal>

    <!-- 删除密码验证弹窗 -->
    <NModal v-model:show="psdVisible" preset="card" title="删除确认" :style="{ width: '300px' }">
      <NSpace vertical>
        <NInput v-model:value="psdValue" type="password" placeholder="请输入密码" @keyup.enter="confirmDelete" />
        <NButton type="error" block @click="confirmDelete">确认删除</NButton>
      </NSpace>
    </NModal>

    <!-- 复制菜单弹窗 -->
    <NModal v-model:show="copyVisible" preset="card" title="复制菜单" :style="{ width: '300px' }">
      <NSpace vertical>
        <NInput v-model:value="copyName" placeholder="请输入菜单名称" @keyup.enter="confirmCopy" />
        <NButton type="primary" block @click="confirmCopy">确认复制</NButton>
      </NSpace>
    </NModal>
  </div>
</template>

<style scoped>
/* 间距交由 page-host 容器统一注入（p-16px），页面自身不再加 padding，避免间距加倍 */
.menu-admin-home {
  background: transparent;
  color: inherit;
  min-height: calc(100vh - 120px);
}

.top-bar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}

.modal-body {
  padding: 8px 0;
  box-sizing: border-box;
  max-height: calc(80vh - 120px);
  overflow-y: auto;
  overflow-x: hidden;
}

.node-modal-body {
  display: flex;
  flex-direction: column;
}

.node-modal-header {
  /* 20261104-chenweihua-标题占满可用头部宽度，搜索框才能落在「新增节点」右侧 */
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.node-modal-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.node-modal-search {
  width: 200px;
}

.node-table-wrap {
  min-height: 300px;
}
</style>
