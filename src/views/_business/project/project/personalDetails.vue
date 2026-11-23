<script setup lang="ts">
/**
 * 个人详情视图
 * j前端参考: personalDetails.vue, MissionProfile.vue
 *
 * 功能说明：
 * 1. 个人详细信息展示
 * 2. 编辑个人资料
 */
import { ref } from 'vue';
import { NAvatar, NButton, NCard, NForm, NFormItem, NIcon, NInput, NSpace, useMessage } from 'naive-ui';
import { SaveOutline } from '@vicons/ionicons5';

const message = useMessage();

const formData = ref({
  name: '张三',
  nickName: '张三',
  email: 'zhangsan@example.com',
  phone: '13800138000',
  deptName: '销售管理部',
  postName: '项目部经理'
});

/**
 * 保存
 */
function handleSave() {
  message.success('保存成功');
}
</script>

<template>
  <div class="personal-details-view">
    <NCard title="个人资料" :bordered="false" style="border-radius: 8px">
      <div class="profile-header">
        <NAvatar :size="80" src="/image/touxiang.svg" round />
        <div class="profile-info">
          <div class="profile-name">{{ formData.name }}</div>
          <div class="profile-dept">{{ formData.deptName }} - {{ formData.postName }}</div>
        </div>
      </div>

      <NForm :model="formData" label-placement="left" label-width="80" style="margin-top: 24px">
        <NFormItem label="姓名">
          <NInput v-model:value="formData.name" placeholder="请输入姓名" />
        </NFormItem>
        <NFormItem label="昵称">
          <NInput v-model:value="formData.nickName" placeholder="请输入昵称" />
        </NFormItem>
        <NFormItem label="部门">
          <NInput v-model:value="formData.deptName" placeholder="请输入部门" />
        </NFormItem>
        <NFormItem label="职位">
          <NInput v-model:value="formData.postName" placeholder="请输入职位" />
        </NFormItem>
        <NFormItem label="邮箱">
          <NInput v-model:value="formData.email" placeholder="请输入邮箱" />
        </NFormItem>
        <NFormItem label="手机号">
          <NInput v-model:value="formData.phone" placeholder="请输入手机号" />
        </NFormItem>
      </NForm>

      <div class="form-footer">
        <NButton type="primary" @click="handleSave">
          <template #icon>
            <NIcon :component="SaveOutline" aria-hidden="true" />
          </template>
          保存
        </NButton>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
.personal-details-view {
  padding: 16px;
  max-width: 600px;
}

.profile-header {
  display: flex;
  align-items: center;
  gap: 24px;
  padding-bottom: 24px;
  border-bottom: 1px solid var(--line-color);
}

.profile-info {
  flex: 1;
}

.profile-name {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-1);
  margin-bottom: 4px;
}

.profile-dept {
  font-size: 14px;
  color: var(--text-2);
}

.form-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 24px;
  border-top: 1px solid var(--line-color);
}
</style>
