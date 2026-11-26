<script setup lang="ts">
/**
 * IM 设置组件（原 /im/settings 页面功能迁移）
 * 含：悬浮IM开关、通知设置、聊天设置、隐私设置、同步设置、快捷键说明
 * 20260821-重构：数据通过后端 API 持久化，不再使用 localStorage。
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NForm, NFormItem, NInput, NSelect, NSpace, NSwitch, useMessage } from 'naive-ui';
import { ConfigType, fetchUserConfig, saveUserConfig } from '@/service/api/system/user-config';
// 20261112-chenweihua：保存成功后同步全局内存值，让布局里的悬浮球立刻显隐，无需刷新页面
import { setImFloatEnabled } from '@/views/_business/im/im/composables/useImFloatSetting';

const message = useMessage();

// ========== 悬浮IM设置 ==========
/**
 * 「启动悬浮IM」开关（20261112-chenweihua 新增）。
 * 落在 user-config 的 IM 配置里新增的 float 段，与其它设置共用底部「保存设置」按钮持久化；
 * 默认开启（与 BaseLayout 读取失败时的兜底一致，保证老用户升级后行为不变）。
 */
const floatSettings = ref({
  enableFloatIm: true
});

// ========== 通知设置 ==========
const notificationSettings = ref({
  enableNotification: true,
  enableSound: true,
  enableDesktop: true,
  onlyShowUnreadCount: false,
  doNotDisturb: false,
  dndStartTime: '22:00',
  dndEndTime: '08:00'
});

// ========== 聊天设置 ==========
const chatSettings = ref({
  sendMessageKey: 'enter',
  enableEmoji: true,
  enableImagePreview: true,
  enableReadReceipt: true,
  recallTime: 5,
  groupMessageNotify: 'all'
});

// ========== 隐私设置 ==========
const privacySettings = ref({
  showOnlineStatus: true,
  showLastOnlineTime: false,
  allowSearchByName: true,
  allowTempChat: true,
  enableMessageRoaming: true
});

// ========== 同步设置 ==========
const syncSettings = ref({
  syncChatHistory: true,
  syncFiles: true,
  keepDays: 30
});

// ========== 从后端加载 IM 设置 ==========
async function loadSettings() {
  try {
    const json = await fetchUserConfig(ConfigType.IM);
    if (json) {
      const data = JSON.parse(json);
      if (data.float) Object.assign(floatSettings.value, data.float);
      if (data.notification) Object.assign(notificationSettings.value, data.notification);
      if (data.chat) Object.assign(chatSettings.value, data.chat);
      if (data.privacy) Object.assign(privacySettings.value, data.privacy);
      if (data.sync) Object.assign(syncSettings.value, data.sync);
    }
  } catch (err) {
    console.error('加载 IM 设置失败:', err);
  }
}

// ========== 统一保存到后端 ==========
const saveAllSettings = async () => {
  try {
    const data = {
      float: { ...floatSettings.value },
      notification: { ...notificationSettings.value },
      chat: { ...chatSettings.value },
      privacy: { ...privacySettings.value },
      sync: { ...syncSettings.value }
    };
    await saveUserConfig(ConfigType.IM, JSON.stringify(data));
    // 落库成功后同步内存单例：BaseLayout 的悬浮球显隐是响应式的，此处一改全应用立刻生效
    setImFloatEnabled(floatSettings.value.enableFloatIm);
    message.success('所有设置已保存');
  } catch {
    message.error('保存失败');
  }
};

// ========== 辅助：获取用户详情 ==========
/**
 * 20261002-改造：移除 localStorage 读写（USER_ID/USER_NAME）。
 * 当前用户信息统一从登录态/后端获取；IM 模块用户缓存由用户信息接口维护。
 */

// ========== 选项 ==========
const sendKeyOptions = [
  { label: '按回车键(Enter)发送', value: 'enter' },
  { label: '按Ctrl键+回车键(Enter)发送', value: 'enterAndCtrl' }
];
const groupNotifyOptions = [
  { label: '提醒所有人', value: 'all' },
  { label: '仅提醒@我的消息', value: 'mention' },
  { label: '不提醒', value: 'nobody' }
];
const keepDaysOptions = [
  { label: '7天', value: 7 },
  { label: '30天', value: 30 },
  { label: '90天', value: 90 },
  { label: '永久', value: 0 }
];

// ========== 生命周期：加载已保存设置 ==========
onMounted(() => {
  loadSettings();
});
</script>

<template>
  <div class="im-settings-page">
    <!-- 悬浮IM开关：独立卡片放在「设置」上方，随底部「保存设置」一起落库 -->
    <NCard title="悬浮IM" size="small" class="float-card">
      <div class="float-row">
        <div class="float-text">
          <span class="float-title">启动悬浮IM</span>
          <span class="float-desc">
            开启后在所有页面右侧显示 IM
            悬浮球，点击可全屏打开消息面板（不跳转页面）。修改后需点击下方「保存设置」才生效。
          </span>
        </div>
        <NSwitch v-model:value="floatSettings.enableFloatIm" />
      </div>
    </NCard>

    <!-- 合并后的统一设置卡片：通知/聊天/隐私/同步 共用一个保存按钮 -->
    <NCard title="设置" size="small" class="settings-card">
      <!-- 通知设置 -->
      <h3 class="group-title">通知设置</h3>
      <NForm class="form-2col" label-placement="top" label-align="left">
        <NFormItem label="开启通知">
          <NSwitch v-model:value="notificationSettings.enableNotification" />
        </NFormItem>
        <NFormItem label="声音提醒">
          <NSwitch v-model:value="notificationSettings.enableSound" />
        </NFormItem>
        <NFormItem label="桌面通知">
          <NSwitch v-model:value="notificationSettings.enableDesktop" />
        </NFormItem>
        <NFormItem label="仅显示未读数">
          <NSwitch v-model:value="notificationSettings.onlyShowUnreadCount" />
        </NFormItem>
        <NFormItem label="免打扰模式">
          <NSwitch v-model:value="notificationSettings.doNotDisturb" />
        </NFormItem>
        <template v-if="notificationSettings.doNotDisturb">
          <!-- 含开始/结束两个时间，占半行 2 列 -->
          <NFormItem label="免打扰时间" class="form-span2">
            <NSpace>
              <NInput v-model:value="notificationSettings.dndStartTime" style="width: 100px" placeholder="开始时间" />
              <span>至</span>
              <NInput v-model:value="notificationSettings.dndEndTime" style="width: 100px" placeholder="结束时间" />
            </NSpace>
          </NFormItem>
        </template>
      </NForm>

      <!-- 聊天设置 -->
      <h3 class="group-title">聊天设置</h3>
      <NForm class="form-2col" label-placement="top" label-align="left">
        <NFormItem label="发送消息快捷键" class="form-span2">
          <NSelect v-model:value="chatSettings.sendMessageKey" :options="sendKeyOptions" style="width: 100%" />
        </NFormItem>
        <NFormItem label="表情包">
          <NSwitch v-model:value="chatSettings.enableEmoji" />
        </NFormItem>
        <NFormItem label="图片预览">
          <NSwitch v-model:value="chatSettings.enableImagePreview" />
        </NFormItem>
        <NFormItem label="已读回执">
          <NSwitch v-model:value="chatSettings.enableReadReceipt" />
        </NFormItem>
        <NFormItem label="撤回时间（分钟）">
          <NSelect
            v-model:value="chatSettings.recallTime"
            :options="[
              { label: '2分钟', value: 2 },
              { label: '5分钟', value: 5 },
              { label: '10分钟', value: 10 },
              { label: '不限', value: 0 }
            ]"
            style="width: 100%"
          />
        </NFormItem>
        <NFormItem label="群消息提醒">
          <NSelect v-model:value="chatSettings.groupMessageNotify" :options="groupNotifyOptions" style="width: 100%" />
        </NFormItem>
      </NForm>

      <!-- 隐私设置 -->
      <h3 class="group-title">隐私设置</h3>
      <NForm class="form-2col" label-placement="top" label-align="left">
        <NFormItem label="显示在线状态">
          <NSwitch v-model:value="privacySettings.showOnlineStatus" />
        </NFormItem>
        <NFormItem label="显示最后上线时间">
          <NSwitch v-model:value="privacySettings.showLastOnlineTime" />
        </NFormItem>
        <NFormItem label="允许被搜索">
          <NSwitch v-model:value="privacySettings.allowSearchByName" />
        </NFormItem>
        <NFormItem label="允许发起临时会话">
          <NSwitch v-model:value="privacySettings.allowTempChat" />
        </NFormItem>
        <NFormItem label="消息漫游">
          <NSwitch v-model:value="privacySettings.enableMessageRoaming" />
        </NFormItem>
      </NForm>

      <!-- 同步设置 -->
      <h3 class="group-title">同步设置</h3>
      <NForm class="form-2col" label-placement="top" label-align="left">
        <NFormItem label="同步聊天记录">
          <NSwitch v-model:value="syncSettings.syncChatHistory" />
        </NFormItem>
        <NFormItem label="同步文件">
          <NSwitch v-model:value="syncSettings.syncFiles" />
        </NFormItem>
        <NFormItem label="保留天数">
          <NSelect v-model:value="syncSettings.keepDays" :options="keepDaysOptions" style="width: 100%" />
        </NFormItem>
      </NForm>

      <!-- 统一保存按钮 -->
      <div class="card-footer">
        <NButton type="primary" @click="saveAllSettings">保存设置</NButton>
      </div>
    </NCard>

    <!-- 快捷键说明：独立信息卡片，无保存逻辑 -->
    <NCard title="快捷键说明" size="small" class="settings-card shortcut-card">
      <div class="shortcut-list">
        <div class="shortcut-item">
          <span class="shortcut-key">Enter</span>
          <span class="shortcut-desc">发送消息</span>
        </div>
        <div class="shortcut-item">
          <span class="shortcut-key">Shift + Enter</span>
          <span class="shortcut-desc">换行</span>
        </div>
        <div class="shortcut-item">
          <span class="shortcut-key">Ctrl + Enter</span>
          <span class="shortcut-desc">发送消息（切换模式后）</span>
        </div>
        <div class="shortcut-item">
          <span class="shortcut-key">Esc</span>
          <span class="shortcut-desc">关闭表情选择器</span>
        </div>
      </div>
    </NCard>
  </div>
</template>

<style scoped>
/* 20260819-卡片布局：统一设置卡片占满整行，快捷键说明另起一行 */
.im-settings-page {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
/* 悬浮IM开关卡片：单行「说明文字 + 开关」，右侧开关不被长文案挤走 */
.float-card {
  border-radius: 8px;
}
.float-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}
.float-text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.float-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--bs-text-2);
}
.float-desc {
  font-size: 13px;
  color: var(--bs-text-6);
  line-height: 1.6;
}

.settings-card {
  border-radius: 8px;
  min-width: 0;
}
/* 统一设置卡片紧跟在悬浮IM卡片之后，占满整行宽度 */
.float-card + .settings-card {
  width: 100%;
}
/* 快捷键说明卡片较窄，右对齐靠内容 */
.shortcut-card {
  width: max-content;
  min-width: 320px;
}

/* 分组标题：通知/聊天/隐私/同步 各区块之间的分隔 */
.group-title {
  margin: 0 0 16px;
  padding-bottom: 8px;
  font-size: 14px;
  font-weight: 600;
  color: var(--bs-brand-deep);
  /* 标题底部分隔线（主题色），区分不同设置区块 */
  border-bottom: 1px solid var(--bs-brand-deep);
}
/* 相邻分组标题之间留出上间距 */
.group-title:not(:first-child) {
  margin-top: 20px;
}

/* 表单项五列网格：一行 5 个，超出才换行 */
.form-2col {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  column-gap: 12px;
}
/* 较宽的项占 2 列（如快捷键/免打扰时间） */
.form-2col .form-span2 {
  grid-column: span 2;
}

/* 设置卡片底部操作 */
.card-footer {
  display: flex;
  justify-content: flex-end;
  padding-top: 16px;
  border-top: 1px solid var(--bs-line-3);
  margin-top: 16px;
}

/* 快捷键说明 */
.shortcut-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.shortcut-item {
  display: flex;
  align-items: center;
  gap: 16px;
}
.shortcut-key {
  background: var(--hover-bg-color);
  padding: 4px 12px;
  border-radius: 4px;
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--bs-text-6);
  min-width: 120px;
  text-align: center;
}
.shortcut-desc {
  font-size: 14px;
  color: var(--bs-text-2);
}
</style>
