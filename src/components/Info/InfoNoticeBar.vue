<script setup lang="ts">
/**
 * InfoNoticeBar - 信息平台公告/消息入口（顶部铃铛 + 未读徽标）
 * 点击弹出抽屉展示公告列表，未读可单条标记已读，跳转类公告可直达来源。
 * 已读成功后向父组件 emit('read')，由父组件把徽标数减一：未读总数来自首页聚合接口，
 * 本组件不重复请求，也不能让红点停在旧值上。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { fetchInfoMyNotices, saveInfoNoticeRead } from '@/service/api/info/interaction';
import type { InfoNotice } from '@/service/api/info/types';
import { useAuth } from '@/hooks/business/auth';
import { safeOpenUrl } from '@/utils/safeUrl';
import { activateByKeyboard, formatTime, settleRequest } from '@/utils/info';
import { $t } from '@/locales';

defineProps<Props>();

const emit = defineEmits<{ (e: 'read'): void }>();

defineOptions({ name: 'InfoNoticeBar' });

/** 组件入参 */
interface Props {
  /** 未读公告数（后端聚合返回，用于徽标） */
  unread?: number;
}

const router = useRouter();
const auth = useAuth();

/** 公告管理入口只对管理员开放（后端接口同样按管理员口径拦截） */
const canManageNotice = computed(() => auth.hasRole(['admin', 'superadmin']));

const show = ref(false);
const loading = ref(false);
const list = ref<InfoNotice[]>([]);

/** 打开抽屉时拉取公告（个人消息 + 全员公告） */
async function open() {
  show.value = true;
  loading.value = true;
  const result = await settleRequest(() => fetchInfoMyNotices());
  if (!result.ok) {
    // 失败文案由请求层的全局 toast 给出（含后端 msg / 网关状态），这里只留排障痕迹，
    // 不更新 list —— 停在旧数据或空列表都比「假装加载成功」诚实
    console.error('公告加载失败', result.error);
  } else {
    list.value = result.data || [];
  }
  loading.value = false;
}

/** 标记已读（不阻塞交互） */
async function markRead(item: InfoNotice) {
  if (item.isRead === '1') return;
  const result = await settleRequest(() => saveInfoNoticeRead(item.id));
  if (!result.ok) {
    console.error('公告已读失败', result.error);
    return;
  }
  // 只有后端确认落库才翻本地状态并减徽标，否则红点会自己消失而库里还是未读
  item.isRead = '1';
  emit('read');
}

/** 点击公告：标记已读并按需跳转来源内容 */
function handleClick(item: InfoNotice) {
  markRead(item);
  const url = (item.url || '').trim();
  if (!url) return;
  // 站内路径走路由，站外链接开新标签：来源由管理端自由填写，
  // javascript: / data: 这类配置不能直接交给浏览器，必须过协议白名单。
  // 白名单不通过时不收起抽屉，让用户看得见那条提示。
  if (url.startsWith('/')) {
    router.push(url);
    show.value = false;
    return;
  }
  if (safeOpenUrl(url)) show.value = false;
  else window.$message?.warning('公告来源地址不合法');
}

function goManage() {
  show.value = false;
  router.push('/info/system/notice');
}
</script>

<template>
  <div class="info-notice-bar">
    <NBadge :value="unread || 0" :max="99" :show="!!unread">
      <NButton quaternary circle :aria-label="$t('common.ariaLabel.notification')" @click="open">
        <template #icon>
          <i class="i-ant-design-bell-outlined text-[18px]" />
        </template>
      </NButton>
    </NBadge>

    <NDrawer v-model:show="show" :width="420" placement="right">
      <NDrawerContent title="公告与消息">
        <div v-if="canManageNotice" class="notice-toolbar">
          <NButton size="small" quaternary type="primary" @click="goManage">公告管理</NButton>
        </div>
        <NSpin :show="loading">
          <NEmpty v-if="!loading && list.length === 0" description="暂无公告" />
          <div v-else class="notice-list">
            <div
              v-for="item in list"
              :key="item.id"
              class="notice-item"
              :class="{ unread: item.isRead !== '1' }"
              role="button"
              tabindex="0"
              @click="handleClick(item)"
              @keydown.enter.prevent="activateByKeyboard"
              @keydown.space.prevent="activateByKeyboard"
            >
              <div class="notice-head">
                <span class="notice-title">{{ item.title }}</span>
                <span class="notice-time">{{ formatTime(item.createTime) }}</span>
              </div>
              <p class="notice-content">{{ item.content }}</p>
            </div>
          </div>
        </NSpin>
      </NDrawerContent>
    </NDrawer>
  </div>
</template>

<style scoped>
.info-notice-bar {
  display: inline-flex;
  align-items: center;
}

.notice-list {
  max-height: 100%;
}

.notice-toolbar {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 4px;
}

.notice-item {
  padding: 10px 4px;
  border-bottom: 1px solid var(--line-color);
  cursor: pointer;
}

.notice-item.unread {
  background: rgba(43, 93, 233, 0.04);
}

.notice-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.notice-title {
  font-weight: 600;
  font-size: 14px;
}

.notice-time {
  font-size: 12px;
  color: var(--text-3);
}

.notice-content {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--text-2);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
