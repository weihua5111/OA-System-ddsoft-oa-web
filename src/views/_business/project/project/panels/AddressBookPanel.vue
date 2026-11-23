<script setup lang="ts">
/**
 * 通讯录面板组件 - 主面板
 * j前端参考: @/views/addressBook/addressBook.vue
 *
 * 功能说明：
 * 1. 左侧部门树导航（支持懒加载）
 * 2. 右侧联系人列表展示（头像、姓名、部门、职位、电话）
 * 3. 支持搜索功能（按姓名、部门、职位筛选）
 * 4. 点击联系人打开详情抽屉
 * 5. 支持发起聊天/打电话操作
 */
import { computed, h, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  NAvatar,
  NBadge,
  NButton,
  NCard,
  NDataTable,
  NDrawer,
  NEmpty,
  NIcon,
  NInput,
  NPopover,
  NScrollbar,
  NSelect,
  NSpin,
  NTag,
  NTree,
  useMessage
} from 'naive-ui';
import type { DataTableColumns, TreeOption } from 'naive-ui';
import {
  BusinessOutline,
  CallOutline,
  ChatbubbleOutline,
  MailOutline,
  RefreshOutline,
  SearchOutline
} from '@vicons/ionicons5';

const router = useRouter();
const message = useMessage();

const loading = ref(false);
const tableLoading = ref(false);

// 部门树数据
const treeData = ref<TreeOption[]>([]);
const treeExpandedKeys = ref<string[]>([]);

// 搜索参数
const searchParams = ref({
  name: '',
  officeId: null as string | null,
  position: ''
});

// 职位列表（用于自动补全）
const positionOptions = ref<string[]>([]);

// 列表数据
const tableData = ref<ContactItem[]>([]);

// 分页
const pagination = ref({
  page: 1,
  pageSize: 20,
  total: 0
});

// 联系人详情抽屉
const drawerVisible = ref(false);
const drawerData = ref<ContactItem | null>(null);

// 头像加载错误记录
const avatarErrors = ref<Record<string, boolean>>({});

// 头像基础URL
const avatarBaseUrl = '/api';

// 联系人类型定义
interface ContactItem {
  id: string;
  name: string;
  photo: string;
  email: string;
  mobile: string;
  phone: string;
  position: string;
  positionName?: string;
  officeName: string;
  viceOfficeName?: string;
  wechatId?: string;
  address?: string;
  roleName?: string;
  companyName?: string;
  userCount?: number;
}

// Mock数据
const mockContacts: ContactItem[] = [
  {
    id: '1',
    name: '张三',
    photo: '/image/user-avatar/1.jpg',
    email: 'zhangsan@example.com',
    mobile: '13800138000',
    phone: '010-12345678',
    position: 'manager',
    positionName: '经理',
    officeName: '技术部',
    viceOfficeName: '研发一组',
    wechatId: 'zhangsan',
    address: '北京市朝阳区',
    roleName: '管理员',
    companyName: '公司总部'
  },
  {
    id: '2',
    name: '李四',
    photo: '/image/user-avatar/2.jpg',
    email: 'lisi@example.com',
    mobile: '13800138001',
    phone: '010-12345679',
    position: 'staff',
    positionName: '专员',
    officeName: '市场部',
    viceOfficeName: '推广组',
    wechatId: 'lisi',
    address: '北京市海淀区',
    roleName: '普通用户',
    companyName: '公司总部'
  },
  {
    id: '3',
    name: '王五',
    photo: '/image/user-avatar/3.jpg',
    email: 'wangwu@example.com',
    mobile: '13800138002',
    phone: '010-12345680',
    position: 'director',
    positionName: '总监',
    officeName: '销售部',
    viceOfficeName: '华东区',
    wechatId: 'wangwu',
    address: '上海市浦东新区',
    roleName: '部门负责人',
    companyName: '公司总部'
  },
  {
    id: '4',
    name: '赵六',
    photo: '/image/user-avatar/4.jpg',
    email: 'zhaoliu@example.com',
    mobile: '13800138003',
    phone: '010-12345681',
    position: 'staff',
    positionName: '专员',
    officeName: '人力资源部',
    wechatId: 'zhaoliu',
    address: '北京市东城区',
    roleName: '普通用户',
    companyName: '公司总部'
  },
  {
    id: '5',
    name: '孙七',
    photo: '/image/user-avatar/5.jpg',
    email: 'sunqi@example.com',
    mobile: '13800138004',
    phone: '010-12345682',
    position: 'assistant',
    positionName: '助理',
    officeName: '总经理办公室',
    wechatId: 'sunqi',
    address: '北京市西城区',
    roleName: '普通用户',
    companyName: '公司总部'
  },
  {
    id: '6',
    name: '周八',
    photo: '/image/user-avatar/6.jpg',
    email: 'zhouba@example.com',
    mobile: '13800138005',
    phone: '010-12345683',
    position: 'engineer',
    positionName: '工程师',
    officeName: '技术部',
    viceOfficeName: '研发二组',
    wechatId: 'zhouba',
    address: '北京市朝阳区',
    roleName: '普通用户',
    companyName: '公司总部'
  },
  {
    id: '7',
    name: '吴九',
    photo: '/image/user-avatar/7.jpg',
    email: 'wujiu@example.com',
    mobile: '13800138006',
    phone: '010-12345684',
    position: 'manager',
    positionName: '经理',
    officeName: '财务部',
    wechatId: 'wujiu',
    address: '北京市海淀区',
    roleName: '财务负责人',
    companyName: '公司总部'
  },
  {
    id: '8',
    name: '郑十',
    photo: '/image/user-avatar/8.jpg',
    email: 'zhengshi@example.com',
    mobile: '13800138007',
    phone: '010-12345685',
    position: 'staff',
    positionName: '专员',
    officeName: '市场部',
    viceOfficeName: '策划组',
    wechatId: 'zhengshi',
    address: '北京市丰台区',
    roleName: '普通用户',
    companyName: '公司总部'
  }
];

// Mock部门树数据
const mockDeptTree: TreeOption[] = [
  {
    key: 'dept1',
    label: '技术部',
    isLeaf: false,
    children: [
      { key: 'dept1-1', label: '研发一组', isLeaf: false },
      { key: 'dept1-2', label: '研发二组', isLeaf: false }
    ]
  },
  {
    key: 'dept2',
    label: '市场部',
    isLeaf: false,
    children: [
      { key: 'dept2-1', label: '推广组', isLeaf: true },
      { key: 'dept2-2', label: '策划组', isLeaf: true }
    ]
  },
  {
    key: 'dept3',
    label: '销售部',
    isLeaf: false,
    children: [
      { key: 'dept3-1', label: '华东区', isLeaf: true },
      { key: 'dept3-2', label: '华北区', isLeaf: true }
    ]
  },
  { key: 'dept4', label: '人力资源部', isLeaf: true },
  { key: 'dept5', label: '财务部', isLeaf: true },
  { key: 'dept6', label: '总经理办公室', isLeaf: true }
];

// 表格列配置
const columns: DataTableColumns<ContactItem> = [
  {
    title: '姓名',
    key: 'name',
    width: 160,
    render: row => {
      const avatarSrc = row.photo ? avatarBaseUrl + row.photo : null;
      const showDefault = !avatarSrc || avatarErrors.value[row.id];

      return h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' } }, [
        h('div', { style: { position: 'relative' } }, [
          h('img', {
            src: showDefault ? '/image/touxiang.svg' : avatarSrc,
            style: {
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              objectFit: 'cover',
              verticalAlign: 'middle'
            },
            onError: () => {
              avatarErrors.value[row.id] = true;
            }
          }),
          h('img', {
            vShow: !showDefault,
            src: avatarSrc,
            style: {
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              objectFit: 'cover',
              verticalAlign: 'middle',
              position: 'absolute',
              left: 0,
              top: 0
            },
            onError: () => {
              avatarErrors.value[row.id] = true;
            }
          })
        ]),
        h('span', { style: { fontWeight: 500, color: '#34365f' } }, row.name)
      ]);
    }
  },
  {
    title: '部门',
    key: 'officeName',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '副部门',
    key: 'viceOfficeName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '职位',
    key: 'positionName',
    width: 100,
    ellipsis: { tooltip: true }
  },
  {
    title: '电话',
    key: 'phone',
    width: 120,
    ellipsis: { tooltip: true }
  },
  {
    title: '手机',
    key: 'mobile',
    width: 120,
    ellipsis: { tooltip: true }
  }
];

/**
 * 加载部门树（懒加载）
 */
async function loadDeptTree() {
  try {
    // 实际项目中应调用真实API
    // const res = await fetchDeptTree();
    treeData.value = mockDeptTree;
  } catch (error) {
    console.error('加载部门树失败:', error);
    message.error('加载部门树失败');
  }
}

/**
 * 懒加载子部门
 */
function handleLoadTree({ option }: { option: TreeOption }) {
  return new Promise<void>(resolve => {
    // 模拟API延迟
    setTimeout(() => {
      // 如果有子部门，添加子节点
      if (option.key === 'dept1' && !option.children) {
        option.children = [
          { key: 'dept1-1', label: '研发一组', isLeaf: true },
          { key: 'dept1-2', label: '研发二组', isLeaf: true }
        ];
      } else if (option.key === 'dept2' && !option.children) {
        option.children = [
          { key: 'dept2-1', label: '推广组', isLeaf: true },
          { key: 'dept2-2', label: '策划组', isLeaf: true }
        ];
      } else if (option.key === 'dept3' && !option.children) {
        option.children = [
          { key: 'dept3-1', label: '华东区', isLeaf: true },
          { key: 'dept3-2', label: '华北区', isLeaf: true }
        ];
      }
      resolve();
    }, 300);
  });
}

/**
 * 部门树选择
 */
function handleTreeSelect(keys: string[], option: TreeOption[]) {
  if (option.length > 0) {
    searchParams.value.officeId = option[0].key as string;
  } else {
    searchParams.value.officeId = null;
  }
  pagination.value.page = 1;
  loadContacts();
}

/**
 * 加载联系人列表
 */
async function loadContacts() {
  tableLoading.value = true;

  try {
    // 模拟API延迟
    await new Promise(resolve => setTimeout(resolve, 300));

    // 实际项目中应调用真实API
    // const res = await fetchContacts({
    //   name: searchParams.value.name,
    //   officeId: searchParams.value.officeId,
    //   position: searchParams.value.position,
    //   pageNo: pagination.value.page,
    //   pageSize: pagination.value.pageSize
    // });

    // Mock过滤
    let filtered = mockContacts;
    if (searchParams.value.name) {
      filtered = filtered.filter(c => c.name.includes(searchParams.value.name));
    }
    if (searchParams.value.officeId) {
      filtered = filtered.filter(c => c.officeName.includes(searchParams.value.officeId as string));
    }

    tableData.value = filtered;
    pagination.value.total = filtered.length;
  } catch (error) {
    console.error('加载联系人失败:', error);
    message.error('加载联系人失败');
  } finally {
    tableLoading.value = false;
  }
}

/**
 * 搜索
 */
function handleSearch() {
  pagination.value.page = 1;
  loadContacts();
}

/**
 * 重置搜索
 */
function handleReset() {
  searchParams.value = {
    name: '',
    officeId: null,
    position: ''
  };
  pagination.value.page = 1;
  loadContacts();
}

/**
 * 表格行点击
 */
function handleRowClick(row: ContactItem) {
  drawerData.value = row;
  drawerVisible.value = true;
}

/**
 * 刷新
 */
function handleRefresh() {
  loadDeptTree();
  loadContacts();
  message.success('刷新成功');
}

/**
 * 发起聊天
 */
function startChat(contact: ContactItem) {
  // 跳转到IM聊天页面
  window.open(`/im/chat?userId=${contact.id}`, '_blank');
}

/**
 * 拨打电话
 */
function makeCall(phone: string) {
  window.location.href = `tel:${phone}`;
}

/**
 * 发送邮件
 */
function sendEmail(email: string) {
  window.location.href = `mailto:${email}`;
}

// 初始化
onMounted(() => {
  loadDeptTree();
  loadContacts();
  positionOptions.value = ['经理', '总监', '专员', '工程师', '助理'];
});
</script>

<template>
  <div class="address-book-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <div class="panel-container">
        <!-- 左侧部门导航 -->
        <div class="left-sidebar">
          <div class="sidebar-header">
            <NIcon :component="BusinessOutline" :size="18" aria-hidden="true" />
            <span>部门导航</span>
          </div>
          <NScrollbar style="max-height: calc(100% - 50px)">
            <NTree
              :data="treeData"
              block-line
              expand-on-click
              :expanded-keys="treeExpandedKeys"
              selectable
              render-label="{label}"
              @update:expanded-keys="keys => (treeExpandedKeys = keys)"
              @load="handleLoadTree"
              @update:selected-keys="handleTreeSelect"
            />
          </NScrollbar>
        </div>

        <!-- 右侧主内容 -->
        <div class="main-content">
          <!-- 搜索栏 -->
          <div class="search-bar">
            <NInput
              v-model:value="searchParams.name"
              placeholder="搜索姓名"
              clearable
              style="width: 160px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>

            <NSelect
              v-model:value="searchParams.officeId"
              placeholder="部门"
              clearable
              style="width: 140px"
              :options="treeData.map(d => ({ label: d.label as string, value: d.key as string }))"
            />

            <NSelect
              v-model:value="searchParams.position"
              placeholder="职位"
              clearable
              style="width: 140px"
              :options="positionOptions.map(p => ({ label: p, value: p }))"
            />

            <NButton type="primary" @click="handleSearch">搜索</NButton>
            <NButton @click="handleReset">重置</NButton>

            <div class="spacer"></div>

            <NButton quaternary circle @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>

          <!-- 联系人表格 -->
          <NSpin :show="tableLoading">
            <NScrollbar style="max-height: calc(100% - 120px)">
              <NEmpty v-if="!tableLoading && tableData.length === 0" description="暂无联系人" />
              <NDataTable
                v-else
                :columns="columns"
                :data="tableData"
                :pagination="{
                  page: pagination.page,
                  pageSize: pagination.pageSize,
                  pageSizes: [10, 20, 30, 50],
                  showSizePicker: true,
                  showQuickJumper: true,
                  onUpdatePage: page => {
                    pagination.page = page;
                    loadContacts();
                  },
                  onUpdatePageSize: pageSize => {
                    pagination.pageSize = pageSize;
                    pagination.page = 1;
                    loadContacts();
                  }
                }"
                :bordered="false"
                size="small"
                :row-key="(row: ContactItem) => row.id"
                :row-props="
                  (row: ContactItem) => ({
                    style: 'cursor: pointer;',
                    onClick: () => handleRowClick(row)
                  })
                "
              />
            </NScrollbar>
          </NSpin>
        </div>
      </div>
    </NCard>

    <!-- 联系人详情抽屉 -->
    <NDrawer v-model:show="drawerVisible" :width="300" placement="right">
      <div v-if="drawerData" class="drawer-content">
        <div class="personal-header">
          <div class="portrait">
            <NAvatar
              :src="drawerData.photo ? avatarBaseUrl + drawerData.photo : ''"
              :size="64"
              round
              fallback-src="/image/touxiang.svg"
            />
          </div>
          <div class="user-info">
            <div class="user-name">{{ drawerData.name }}</div>
            <div class="user-position">{{ drawerData.positionName }}</div>
          </div>
        </div>

        <div class="action-buttons">
          <NPopover trigger="hover">
            <template #trigger>
              <NButton type="primary" quaternary @click="startChat(drawerData)">
                <template #icon>
                  <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
                </template>
                发起聊天
              </NButton>
            </template>
            <span>发起即时通讯</span>
          </NPopover>

          <NPopover trigger="hover">
            <template #trigger>
              <NButton type="primary" quaternary @click="makeCall(drawerData.mobile)">
                <template #icon>
                  <NIcon :component="CallOutline" aria-hidden="true" />
                </template>
                打电话
              </NButton>
            </template>
            <span>{{ drawerData.mobile }}</span>
          </NPopover>

          <NPopover trigger="hover">
            <template #trigger>
              <NButton type="primary" quaternary @click="sendEmail(drawerData.email)">
                <template #icon>
                  <NIcon :component="MailOutline" aria-hidden="true" />
                </template>
                发邮件
              </NButton>
            </template>
            <span>{{ drawerData.email }}</span>
          </NPopover>
        </div>

        <NDivider />

        <div class="info-section">
          <div class="section-title">联系方式</div>
          <div class="info-item">
            <NIcon :component="MailOutline" :size="16" aria-hidden="true" />
            <span>{{ drawerData.email || '-' }}</span>
          </div>
          <div class="info-item">
            <NIcon :component="CallOutline" :size="16" aria-hidden="true" />
            <span>{{ drawerData.phone || '-' }}</span>
          </div>
          <div class="info-item">
            <NIcon :component="CallOutline" :size="16" aria-hidden="true" />
            <span>{{ drawerData.mobile || '-' }}</span>
          </div>
          <div v-if="drawerData.wechatId" class="info-item">
            <span class="label">微信：</span>
            <span>{{ drawerData.wechatId }}</span>
          </div>
          <div v-if="drawerData.address" class="info-item">
            <span class="label">地址：</span>
            <span>{{ drawerData.address }}</span>
          </div>
        </div>

        <NDivider />

        <div class="info-section">
          <div class="section-title">职位信息</div>
          <div class="info-item">
            <span class="label">部门：</span>
            <span>{{ drawerData.officeName }}</span>
          </div>
          <div v-if="drawerData.viceOfficeName" class="info-item">
            <span class="label">副部门：</span>
            <span>{{ drawerData.viceOfficeName }}</span>
          </div>
          <div class="info-item">
            <span class="label">角色：</span>
            <span>{{ drawerData.roleName || '-' }}</span>
          </div>
          <div class="info-item">
            <span class="label">公司：</span>
            <span>{{ drawerData.companyName || '-' }}</span>
          </div>
        </div>
      </div>
    </NDrawer>
  </div>
</template>

<style scoped>
.address-book-panel {
  width: 100%;
  height: 100%;
}

.panel-container {
  display: flex;
  height: 100%;
  min-height: 500px;
}

.left-sidebar {
  width: 220px;
  border-right: 1px solid var(--line-color);
  padding: 16px;
  background: var(--hover-bg-color);
  flex-shrink: 0;
}

.sidebar-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-bottom: 12px;
  font-weight: 500;
  color: #34365f;
  border-bottom: 1px solid var(--line-color);
  margin-bottom: 12px;
}

.main-content {
  flex: 1;
  padding: 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.search-bar {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-color);
  flex-wrap: wrap;
}

.search-bar .spacer {
  flex: 1;
}

.drawer-content {
  padding: 20px;
}

.personal-header {
  text-align: center;
  padding: 24px 0;
}

.portrait {
  margin-bottom: 12px;
}

.user-name {
  font-size: 18px;
  font-weight: 600;
  color: #34365f;
  margin-bottom: 4px;
}

.user-position {
  font-size: 14px;
  color: var(--text-3);
}

.action-buttons {
  display: flex;
  justify-content: center;
  gap: 8px;
  flex-wrap: wrap;
}

.info-section {
  margin-bottom: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 500;
  color: #34365f;
  margin-bottom: 12px;
}

.info-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  font-size: 13px;
  color: var(--text-3);
  border-bottom: 1px solid #f6f5fa;
}

.info-item .label {
  color: #34365f;
  min-width: 60px;
}

:deep(.n-tree) {
  font-size: 13px;
}

:deep(.n-tree-node) {
  padding: 6px 0;
}

:deep(.n-data-table) {
  font-size: 13px;
}

:deep(.n-data-table-th) {
  background: var(--hover-bg-color) !important;
  font-weight: 500;
}

:deep(.n-data-table-td) {
  padding: 10px 16px !important;
}

:deep(.n-drawer-body) {
  padding: 0;
}
</style>
