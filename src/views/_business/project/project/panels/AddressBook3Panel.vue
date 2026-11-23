<script setup lang="ts">
/**
 * 通讯录面板组件 - 紧凑列表式变体
 * j前端参考: @/views/addressBook/addressBook.vue
 *
 * 功能说明：
 * 1. 紧凑列表布局，适合小空间展示
 * 2. 左侧头像、右侧姓名+部门+职位一行展示
 * 3. 快速操作：发起聊天、打电话
 * 4. 按部门分组显示
 * 5. 点击展开更多详情
 */
import { computed, onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NEmpty,
  NIcon,
  NInput,
  NPopover,
  NScrollbar,
  NSpin,
  NTag,
  useMessage
} from 'naive-ui';
import {
  BusinessOutline,
  CallOutline,
  ChatbubbleOutline,
  MailOutline,
  PersonOutline,
  RefreshOutline,
  SearchOutline
} from '@vicons/ionicons5';

const message = useMessage();

const loading = ref(false);
const searchKeyword = ref('');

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
  wechatId?: string;
  roleName?: string;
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
    roleName: '管理员'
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
    roleName: '普通用户'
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
    roleName: '部门负责人'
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
    roleName: '普通用户'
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
    officeName: '技术部',
    roleName: '普通用户'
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
    roleName: '普通用户'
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
    roleName: '财务负责人'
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
    roleName: '普通用户'
  },
  {
    id: '9',
    name: '陈十一',
    photo: '/image/user-avatar/9.jpg',
    email: 'chenshiyi@example.com',
    mobile: '13800138008',
    phone: '010-12345686',
    position: 'director',
    positionName: '总监',
    officeName: '市场部',
    roleName: '部门负责人'
  },
  {
    id: '10',
    name: '林十二',
    photo: '/image/user-avatar/10.jpg',
    email: 'linshiier@example.com',
    mobile: '13800138009',
    phone: '010-12345687',
    position: 'engineer',
    positionName: '工程师',
    officeName: '技术部',
    roleName: '普通用户'
  }
];

// 所有联系人
const allContacts = ref<ContactItem[]>([]);

// 部门列表
const deptList = computed(() => {
  const depts = new Set(allContacts.value.map(c => c.officeName));
  return Array.from(depts);
});

// 过滤后的联系人（按部门分组）
const groupedContacts = computed(() => {
  let filtered = allContacts.value;

  if (searchKeyword.value) {
    const keyword = searchKeyword.value.toLowerCase();
    filtered = filtered.filter(
      c =>
        c.name.toLowerCase().includes(keyword) ||
        c.officeName.toLowerCase().includes(keyword) ||
        c.positionName?.toLowerCase().includes(keyword)
    );
  }

  // 按部门分组
  const groups: Record<string, ContactItem[]> = {};
  filtered.forEach(contact => {
    if (!groups[contact.officeName]) {
      groups[contact.officeName] = [];
    }
    groups[contact.officeName].push(contact);
  });

  // 转换为数组格式
  return deptList.value
    .filter(dept => groups[dept])
    .map(dept => ({
      name: dept,
      count: groups[dept].length,
      children: groups[dept]
    }));
});

// 已展开的部门
const expandedDepts = ref<string[]>([]);

// 头像基础URL
const avatarBaseUrl = '/api';

/**
 * 获取头像URL
 */
function getAvatarUrl(photo: string): string {
  return photo ? avatarBaseUrl + photo : '';
}

/**
 * 加载数据
 */
async function loadContacts() {
  loading.value = true;
  try {
    await new Promise(resolve => setTimeout(resolve, 300));
    allContacts.value = mockContacts;
    // 默认展开第一个部门
    if (deptList.value.length > 0) {
      expandedDepts.value = [deptList.value[0]];
    }
  } catch (error) {
    console.error('加载联系人失败:', error);
    message.error('加载联系人失败');
  } finally {
    loading.value = false;
  }
}

/**
 * 搜索
 */
function handleSearch() {
  // 搜索由computed自动处理
}

/**
 * 刷新
 */
function handleRefresh() {
  loadContacts();
  message.success('刷新成功');
}

/**
 * 发起聊天
 */
function startChat(contact: ContactItem) {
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

/**
 * 获取职位标签类型
 */
function getPositionType(position: string): 'success' | 'info' | 'warning' {
  switch (position) {
    case 'manager':
    case 'director':
      return 'success';
    case 'engineer':
      return 'info';
    default:
      return 'warning';
  }
}

// 初始化
onMounted(() => {
  loadContacts();
});
</script>

<template>
  <div class="address-book3-panel">
    <NCard :bordered="false" :body-style="{ padding: '0' }" style="border-radius: 8px">
      <template #header>
        <div class="panel-header">
          <div class="header-title">
            <NIcon :component="PersonOutline" :size="20" aria-hidden="true" />
            <span>通讯录</span>
            <NTag size="small" type="info" style="margin-left: 8px">{{ allContacts.length }} 人</NTag>
          </div>

          <div class="header-actions">
            <NInput
              v-model:value="searchKeyword"
              placeholder="搜索联系人"
              clearable
              style="width: 160px"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <NIcon :component="SearchOutline" aria-hidden="true" />
              </template>
            </NInput>

            <NButton quaternary circle @click="handleRefresh">
              <template #icon>
                <NIcon :component="RefreshOutline" aria-hidden="true" />
              </template>
            </NButton>
          </div>
        </div>
      </template>

      <!-- 联系人列表 -->
      <NSpin :show="loading">
        <NEmpty v-if="!loading && allContacts.length === 0" description="暂无联系人" />

        <NScrollbar v-else style="max-height: 500px">
          <div class="contact-list">
            <NCollapse v-model:expanded-names="expandedDepts" accordion>
              <NCollapseItem v-for="group in groupedContacts" :key="group.name" :name="group.name">
                <template #header>
                  <div class="collapse-header">
                    <NIcon :component="BusinessOutline" :size="16" aria-hidden="true" />
                    <span class="dept-name">{{ group.name }}</span>
                    <NTag size="small" round>{{ group.count }}</NTag>
                  </div>
                </template>

                <div class="contact-items">
                  <div v-for="contact in group.children" :key="contact.id" class="contact-item">
                    <!-- 头像 -->
                    <div class="item-avatar">
                      <NAvatar :src="getAvatarUrl(contact.photo)" :size="40" round fallback-src="/image/touxiang.svg" />
                    </div>

                    <!-- 信息 -->
                    <div class="item-info">
                      <div class="info-main">
                        <span class="contact-name">{{ contact.name }}</span>
                        <NTag :type="getPositionType(contact.position)" size="small">
                          {{ contact.positionName }}
                        </NTag>
                      </div>
                      <div class="info-sub">
                        <span class="phone">{{ contact.mobile }}</span>
                      </div>
                    </div>

                    <!-- 操作 -->
                    <div class="item-actions">
                      <NPopover trigger="hover" :delay="200">
                        <template #trigger>
                          <NButton size="tiny" quaternary @click="startChat(contact)">
                            <template #icon>
                              <NIcon :component="ChatbubbleOutline" aria-hidden="true" />
                            </template>
                          </NButton>
                        </template>
                        <span>发起聊天</span>
                      </NPopover>

                      <NPopover trigger="hover" :delay="200">
                        <template #trigger>
                          <NButton size="tiny" quaternary @click="makeCall(contact.mobile)">
                            <template #icon>
                              <NIcon :component="CallOutline" aria-hidden="true" />
                            </template>
                          </NButton>
                        </template>
                        <span>{{ contact.mobile }}</span>
                      </NPopover>

                      <NPopover trigger="hover" :delay="200">
                        <template #trigger>
                          <NButton size="tiny" quaternary @click="sendEmail(contact.email)">
                            <template #icon>
                              <NIcon :component="MailOutline" aria-hidden="true" />
                            </template>
                          </NButton>
                        </template>
                        <span>{{ contact.email }}</span>
                      </NPopover>
                    </div>
                  </div>
                </div>
              </NCollapseItem>
            </NCollapse>
          </div>
        </NScrollbar>
      </NSpin>
    </NCard>
  </div>
</template>

<style scoped>
.address-book3-panel {
  width: 100%;
  height: 100%;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
}

.header-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 16px;
  font-weight: 500;
  color: #34365f;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.contact-list {
  padding: 8px 16px;
}

.collapse-header {
  display: flex;
  align-items: center;
  gap: 8px;
}

.dept-name {
  font-weight: 500;
  color: #34365f;
}

.contact-items {
  padding: 4px 0;
}

.contact-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border-radius: 8px;
  transition: background-color 0.2s;
  cursor: pointer;
}

.contact-item:hover {
  background-color: var(--hover-bg-color);
}

.item-avatar {
  flex-shrink: 0;
  margin-right: 12px;
}

.item-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.info-main {
  display: flex;
  align-items: center;
  gap: 8px;
}

.contact-name {
  font-weight: 500;
  color: #34365f;
  font-size: 14px;
}

.info-sub {
  font-size: 12px;
  color: var(--text-3);
}

.phone {
  font-family: 'Monaco', 'Menlo', monospace;
}

.item-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

:deep(.n-collapse-item__header) {
  padding: 8px 0;
}

:deep(.n-collapse-item__content-inner) {
  padding-top: 0;
}

:deep(.n-collapse-item) {
  margin-top: 0;
}

:deep(.n-card__header) {
  padding: 0 16px;
}

:deep(.n-card__content) {
  padding: 0;
}
</style>
