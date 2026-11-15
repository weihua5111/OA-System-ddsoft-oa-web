<script setup lang="ts">
/**
 * 合同参与方组件
 *
 * 显示合同的负责人、成员和抄送人
 */
import { h } from 'vue';
import { NAvatar, NCard, NDivider, NEmpty, NIcon, NPopover, NTag } from 'naive-ui';
// 20261105-chenweihua 补齐本文件用到的图标导入（原先没导入：写在 <script setup> 里会直接抛
// ReferenceError 让整个组件崩掉，写在模板里则是 render warn + 图标不显示）
import { PersonOutline } from '@vicons/ionicons5';
import type { ContractMember } from '../../types';

interface Props {
  /** 负责人列表 */
  principalList?: ContractMember[];
  /** 成员列表 */
  memberList?: ContractMember[];
  /** 抄送人员列表 */
  ccList?: ContractMember[];
}

// withDefaults/defineProps 是编译宏，只能出现在 <script setup> 中；
// 放进普通 <script> 块会导致宏不被编译，运行时抛 "withDefaults is not defined"。
const props = withDefaults(defineProps<Props>(), {
  principalList: () => [],
  memberList: () => [],
  ccList: () => []
});

/** 获取成员类型标签 */
function getMemberTypeLabel(type?: string): string {
  const map: Record<string, string> = {
    '0': '参与人',
    '1': '抄送人',
    '2': '负责人'
  };
  return map[type || '0'] || '成员';
}

/** 获取头像URL */
function getAvatarUrl(image?: string): string {
  if (image) {
    return image.startsWith('/api') ? image : `/api${image}`;
  }
  return '/image/touxiang.svg';
}
</script>

<template>
  <NCard title="参与方信息" :bordered="false">
    <div class="participant-list">
      <!-- 负责人 -->
      <div v-if="principalList.length > 0" class="participant-group">
        <div class="group-header">
          <NTag type="warning" size="small" round>负责人</NTag>
        </div>
        <div class="participant-avatars">
          <NPopover v-for="item in principalList" :key="item.userId" trigger="hover">
            <!--
 20261105-chenweihua 触发元素必须放进 #trigger：原先头像和浮层内容一起平铺在默认插槽，
                 NPopover 取不到 trigger，渲染即抛 [naive/getFirstSlotVNode]: slot[trigger] is empty，
                 并连带抛 [vueuc/follower]: slot[default] should have exactly one child，弹层也出不来。
                 下面「参与人 / 抄送人」两组是同一段代码的复制，修法一致。 
-->
            <template #trigger>
              <NAvatar :size="40" round :src="getAvatarUrl(item.userImage)" />
            </template>
            <div class="user-info-card">
              <div class="user-name">{{ item.userName || '-' }}</div>
              <div class="user-role">负责人</div>
            </div>
          </NPopover>
        </div>
      </div>

      <NDivider v-if="principalList.length > 0 && memberList.length > 0" />

      <!-- 成员 -->
      <div v-if="memberList.length > 0" class="participant-group">
        <div class="group-header">
          <NTag type="info" size="small" round>参与人</NTag>
        </div>
        <div class="participant-avatars">
          <NPopover v-for="item in memberList" :key="item.userId" trigger="hover">
            <!-- 20261105-chenweihua 触发元素放进 #trigger，原因见「负责人」处注释 -->
            <template #trigger>
              <NAvatar :size="40" round :src="getAvatarUrl(item.userImage)" />
            </template>
            <div class="user-info-card">
              <div class="user-name">{{ item.userName || '-' }}</div>
              <div class="user-role">参与人</div>
            </div>
          </NPopover>
        </div>
      </div>

      <NDivider v-if="(principalList.length > 0 || memberList.length > 0) && ccList.length > 0" />

      <!-- 抄送人 -->
      <div v-if="ccList.length > 0" class="participant-group">
        <div class="group-header">
          <NTag type="default" size="small" round>抄送人</NTag>
        </div>
        <div class="participant-avatars">
          <NPopover v-for="item in ccList" :key="item.userId" trigger="hover">
            <!-- 20261105-chenweihua 触发元素放进 #trigger，原因见「负责人」处注释 -->
            <template #trigger>
              <NAvatar :size="40" round :src="getAvatarUrl(item.userImage)" />
            </template>
            <div class="user-info-card">
              <div class="user-name">{{ item.userName || '-' }}</div>
              <div class="user-role">抄送人</div>
            </div>
          </NPopover>
        </div>
      </div>

      <!-- 空状态 -->
      <NEmpty
        v-if="principalList.length === 0 && memberList.length === 0 && ccList.length === 0"
        description="暂无参与方信息"
        :icon="() => h(NIcon, null, { component: PersonOutline })"
      />
    </div>
  </NCard>
</template>

<style scoped>
.participant-list {
  padding: 8px 0;
}

.participant-group {
  margin-bottom: 12px;
}

.group-header {
  margin-bottom: 12px;
}

.participant-avatars {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.participant-avatars :deep(.n-avatar) {
  cursor: pointer;
  transition:
    transform 0.3s,
    opacity 0.3s,
    background-color 0.3s,
    border-color 0.3s,
    color 0.3s,
    box-shadow 0.3s;
  border: 2px solid #fff;
}

.participant-avatars :deep(.n-avatar:hover) {
  transform: scale(1.1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
}

.user-info-card {
  padding: 4px 0;
}

.user-name {
  font-weight: 600;
  font-size: 14px;
  color: var(--text-1);
}

.user-role {
  font-size: 12px;
  color: var(--text-2);
  margin-top: 2px;
}
</style>
