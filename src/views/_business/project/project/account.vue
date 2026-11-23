<script setup lang="ts">
/**
 * 项目账户视图
 * j前端参考: account.vue
 *
 * 功能说明：
 * 1. 个人账户信息展示
 * 2. 账户设置
 * 3. 个人信息管理
 */
import { onMounted, ref } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NDivider,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NSpace,
  NStatistic,
  NTag,
  useMessage
} from 'naive-ui';
import { LockClosedOutline, MailOutline, PersonOutline, PhoneLandscapeOutline, SaveOutline } from '@vicons/ionicons5';

const message = useMessage();

const loading = ref(false);
const userInfo = ref({
  id: 1,
  name: '张三',
  nickName: 'ZhangSan',
  email: 'zhangsan@example.com',
  phone: '138****8000',
  deptName: '研发部',
  postName: '高级工程师',
  joinDate: '2026-01-15'
});

const isEditing = ref(false);
const editForm = ref({
  name: '',
  nickName: '',
  email: '',
  phone: ''
});

const statistics = ref({
  totalTasks: 48,
  completedTasks: 35,
  ongoingTasks: 10,
  overdueTasks: 3,
  totalProjects: 5,
  completedProjects: 2,
  workflowCount: 12
});

/**
 * 编辑模式
 */
function handleEdit() {
  editForm.value = { ...userInfo.value };
  isEditing.value = true;
}

/**
 * 取消编辑
 */
function handleCancel() {
  isEditing.value = false;
}

/**
 * 保存
 */
function handleSave() {
  userInfo.value = { ...editForm.value };
  isEditing.value = false;
  message.success('保存成功');
}

/**
 * 修改密码
 */
function handleChangePassword() {
  message.info('修改密码功能开发中');
}

onMounted(() => {
  // 加载用户信息
});
</script>

<template>
  <div class="account-view">
    <NGrid :cols="3" :x-gap="16" :y-gap="16">
      <!-- 个人信息卡片 -->
      <NGi :span="2">
        <NCard title="个人信息" :bordered="false" style="border-radius: 8px">
          <div class="profile-section">
            <div class="profile-header">
              <NAvatar :size="80" src="/image/touxiang.svg" round />
              <div class="profile-info">
                <div class="profile-name">{{ userInfo.name }}</div>
                <div class="profile-dept">{{ userInfo.deptName }} - {{ userInfo.postName }}</div>
                <div class="profile-join">加入时间: {{ userInfo.joinDate }}</div>
              </div>
            </div>

            <NDivider />

            <NForm
              :model="isEditing ? editForm : userInfo"
              label-placement="left"
              label-width="100"
              :disabled="!isEditing"
            >
              <NFormItem label="姓名">
                <NInput v-if="isEditing" v-model:value="editForm.name" />
                <span v-else>{{ userInfo.name }}</span>
              </NFormItem>
              <NFormItem label="昵称">
                <NInput v-if="isEditing" v-model:value="editForm.nickName" />
                <span v-else>{{ userInfo.nickName }}</span>
              </NFormItem>
              <NFormItem label="邮箱">
                <NInput v-if="isEditing" v-model:value="editForm.email" />
                <span v-else>{{ userInfo.email }}</span>
              </NFormItem>
              <NFormItem label="手机号">
                <NInput v-if="isEditing" v-model:value="editForm.phone" />
                <span v-else>{{ userInfo.phone }}</span>
              </NFormItem>
            </NForm>

            <div class="form-actions">
              <NSpace>
                <NButton v-if="isEditing" type="primary" @click="handleSave">
                  <template #icon>
                    <NIcon :component="SaveOutline" aria-hidden="true" />
                  </template>
                  保存
                </NButton>
                <NButton v-if="isEditing" @click="handleCancel">取消</NButton>
                <NButton v-else type="primary" @click="handleEdit">
                  <template #icon>
                    <NIcon :component="PersonOutline" aria-hidden="true" />
                  </template>
                  编辑资料
                </NButton>
              </NSpace>
            </div>
          </div>
        </NCard>
      </NGi>

      <!-- 账户统计 -->
      <NGi>
        <NCard title="账户统计" :bordered="false" style="border-radius: 8px; height: 100%">
          <div class="stats-grid">
            <div class="stat-item">
              <NStatistic :value="statistics.totalTasks">
                <template #label>任务总数</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="statistics.completedTasks">
                <template #label>已完成</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="statistics.ongoingTasks">
                <template #label>进行中</template>
              </NStatistic>
            </div>
            <div class="stat-item warning">
              <NStatistic :value="statistics.overdueTasks">
                <template #label>已超时</template>
              </NStatistic>
            </div>
          </div>

          <NDivider />

          <div class="stats-grid">
            <div class="stat-item">
              <NStatistic :value="statistics.totalProjects">
                <template #label>参与项目</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="statistics.completedProjects">
                <template #label>已完成</template>
              </NStatistic>
            </div>
            <div class="stat-item">
              <NStatistic :value="statistics.workflowCount">
                <template #label>流程数</template>
              </NStatistic>
            </div>
          </div>
        </NCard>
      </NGi>
    </NGrid>

    <!-- 安全设置 -->
    <NCard title="安全设置" :bordered="false" style="border-radius: 8px; margin-top: 16px">
      <div class="security-section">
        <div class="security-item">
          <div class="security-info">
            <NIcon :component="LockClosedOutline" :size="24" aria-hidden="true" />
            <div class="security-text">
              <div class="security-title">登录密码</div>
              <div class="security-desc">定期更换密码可以保护账户安全</div>
            </div>
          </div>
          <NButton @click="handleChangePassword">修改密码</NButton>
        </div>

        <NDivider />

        <div class="security-item">
          <div class="security-info">
            <NIcon :component="PhoneLandscapeOutline" :size="24" aria-hidden="true" />
            <div class="security-text">
              <div class="security-title">手机绑定</div>
              <div class="security-desc">已绑定手机: {{ userInfo.phone }}</div>
            </div>
          </div>
          <NButton>更换手机</NButton>
        </div>

        <NDivider />

        <div class="security-item">
          <div class="security-info">
            <NIcon :component="MailOutline" :size="24" aria-hidden="true" />
            <div class="security-text">
              <div class="security-title">邮箱绑定</div>
              <div class="security-desc">已绑定邮箱: {{ userInfo.email }}</div>
            </div>
          </div>
          <NButton>更换邮箱</NButton>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.account-view {
  padding: 16px;
}

.profile-section {
  padding: 16px;
}

.profile-header {
  display: flex;
  align-items: center;
  gap: 24px;
  margin-bottom: 24px;
}

.profile-info {
  flex: 1;
}

.profile-name {
  font-size: 24px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 8px;
}

.profile-dept {
  font-size: 14px;
  color: var(--text-2);
  margin-bottom: 4px;
}

.profile-join {
  font-size: 13px;
  color: var(--text-3);
}

.form-actions {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line-color);
  display: flex;
  justify-content: flex-end;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.stat-item {
  padding: 16px;
  background: var(--hover-bg-color);
  border-radius: 8px;
  text-align: center;
}

.stat-item.warning :deep(.n-statistic .n-statistic-value) {
  color: #e6a23c;
}

.security-section {
  padding: 16px;
}

.security-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 0;
}

.security-info {
  display: flex;
  align-items: center;
  gap: 16px;
  color: var(--text-2);
}

.security-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.security-title {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-1);
}

.security-desc {
  font-size: 13px;
  color: var(--text-3);
}

:deep(.n-card) {
  border-radius: 8px;
}

:deep(.n-statistic .n-statistic-value) {
  font-size: 28px;
  font-weight: 600;
  color: rgb(var(--primary-color));
}

:deep(.n-statistic .n-statistic-label) {
  font-size: 13px;
  color: var(--text-2);
}
</style>
