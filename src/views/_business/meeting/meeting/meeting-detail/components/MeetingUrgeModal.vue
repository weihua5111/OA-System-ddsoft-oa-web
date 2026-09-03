<script setup lang="ts">
/**
 * MeetingUrgeModal - 会议催办弹窗组件
 *
 * 功能：
 * - 催办未读：向未阅读会议的部门/人员发送提醒
 * - 催办报名：向未报名的部门/人员发送提醒
 * - 调用 callDept 和 callPerson API
 */
import { ref, computed, watch } from 'vue';
import {
  NModal,
  NCard,
  NButton,
  NSpace,
  NGrid,
  NGi,
  NTag,
  NEmpty,
  NIcon,
  useMessage
} from 'naive-ui';
;
import { callDept, callPerson, fetchMeetingDept, fetchMeetingPerson } from '../../api';
import type { MeetingDept, MeetingPerson } from '../../types';

defineOptions({ name: 'MeetingUrgeModal' });

interface Props {
  /** 弹窗是否可见 */
  visible: boolean;
  /** 会议ID */
  meetingId: string;
  /** 弹窗层级 */
  zIndex?: number;
}

const props = withDefaults(defineProps<Props>(), {
  visible: false,
  zIndex: 2000
});

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

/** 催办类型：未读/报名 */
const urgeType = ref<'unread' | 'signup'>('unread');
/** 加载状态 */
const loading = ref(false);
/** 部门列表 */
const deptList = ref<MeetingDept[]>([]);
/** 人员列表 */
const personList = ref<MeetingPerson[]>([]);

/** 催办参数 */
const urgeParams = computed(() => ({
  meetingId: props.meetingId,
  contentUrl: '/meeting/meetingDetails?id=',
  appContentUrl: '/app/index.html#/meeting/meetingDetails?id='
}));

/** 未读部门列表 */
const unreadDeptList = computed(() =>
  deptList.value.filter(d => d.readFlag === 0)
);

/** 未读人员列表 */
const unreadPersonList = computed(() =>
  personList.value.filter(p => p.readFlag === 0)
);

/** 未报名部门列表 */
const unSignedDeptList = computed(() =>
  deptList.value.filter(d => d.joinCount === 0)
);

/** 未报名人员列表 */
const unSignedPersonList = computed(() =>
  personList.value.filter(p => p.joinFlag === '0')
);

/** 根据催办类型获取统计数据 */
const statsInfo = computed(() => {
  if (urgeType.value === 'unread') {
    return {
      unreadDept: unreadDeptList.value.length,
      unreadPerson: unreadPersonList.value.length,
      label: '催办未读'
    };
  }
  return {
    unreadDept: unSignedDeptList.value.length,
    unreadPerson: unSignedPersonList.value.length,
    label: '催办报名'
  };
});

/** 加载会议部门数据 */
async function loadMeetingDept() {
  try {
    const res = await fetchMeetingDept(props.meetingId);
    if (res?.code === '0' || res?.code === 0) {
      deptList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载部门数据失败:', error);
  }
}

/** 加载会议人员数据 */
async function loadMeetingPerson() {
  try {
    const res = await fetchMeetingPerson(props.meetingId);
    if (res?.code === '0' || res?.code === 0) {
      personList.value = res.data || [];
    }
  } catch (error) {
    console.error('加载人员数据失败:', error);
  }
}

/** 催办 */
async function handleUrge() {
  loading.value = true;

  try {
    const baseParams = urgeParams.value;

    // 催办部门
    const targetDepts = urgeType.value === 'unread'
      ? unreadDeptList.value
      : unSignedDeptList.value;

    const deptIds = targetDepts
      .map(d => d.dept?.id)
      .filter(Boolean) as number[];

    if (deptIds.length > 0) {
      await callDept({
        ...baseParams,
        deptIds: deptIds.map(String)
      });
    }

    // 催办人员
    const targetPersons = urgeType.value === 'unread'
      ? unreadPersonList.value
      : unSignedPersonList.value;

    const userIds = targetPersons
      .map(p => p.userId)
      .filter(Boolean) as number[];

    if (userIds.length > 0) {
      await callPerson({
        ...baseParams,
        userIds: userIds.map(String)
      });
    }

    message.success('催办成功！');
    emit('success');
    handleClose();
  } catch (error) {
    console.error('催办失败:', error);
    message.error('催办失败，请重试');
  } finally {
    loading.value = false;
  }
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 监听显示状态 */
watch(() => props.visible, (val) => {
  if (val) {
    // 重置状态
    urgeType.value = 'unread';
    deptList.value = [];
    personList.value = [];
    // 加载数据
    Promise.all([
      loadMeetingDept(),
      loadMeetingPerson()
    ]);
  }
});
</script>

<template>
  <NModal
    :show="visible"
    :z-index="zIndex"
    preset="card"
    :title="statsInfo.label"
    style="width: 600px; max-width: 95vw;"
    :bordered="false"
    @update:show="(val: boolean) => emit('update:visible', val)"
  >
    <div class="urge-container">
      <!-- 催办类型切换 -->
      <div class="urge-type-selector">
        <NButton
          :type="urgeType === 'unread' ? 'primary' : 'default'"
          @click="urgeType = 'unread'"
        >
          催办未读
        </NButton>
        <NButton
          :type="urgeType === 'signup' ? 'primary' : 'default'"
          @click="urgeType = 'signup'"
        >
          催办报名
        </NButton>
      </div>

      <!-- 催办统计 -->
      <div class="urge-stats">
        <NGi>
          <div class="stat-item">
            <div class="stat-value">{{ statsInfo.unreadDept }}</div>
            <div class="stat-label">未读部门</div>
          </div>
        </NGi>
        <NGi>
          <div class="stat-item">
            <div class="stat-value">{{ statsInfo.unreadPerson }}</div>
            <div class="stat-label">未读人员</div>
          </div>
        </NGi>
      </div>

      <!-- 未读部门列表 -->
      <div class="urge-section" v-if="urgeType === 'unread'">
        <div class="section-title">
          <NIcon :component="NotificationsOutline" aria-hidden="true" />
          <span>未读部门 ({{ unreadDeptList.length }})</span>
        </div>
        <div class="dept-tags" v-if="unreadDeptList.length > 0">
          <NTag
            v-for="dept in unreadDeptList"
            :key="dept.id"
            type="warning"
            size="small"
          >
            {{ dept.dept?.name || dept.dept?.title || '未知部门' }}
          </NTag>
        </div>
        <NEmpty v-else description="暂无未读部门" size="small" />

        <div class="section-title" style="margin-top: 16px;">
          <NIcon :component="NotificationsOutline" aria-hidden="true" />
          <span>未读人员 ({{ unreadPersonList.length }})</span>
        </div>
        <div class="person-tags" v-if="unreadPersonList.length > 0">
          <NTag
            v-for="person in unreadPersonList"
            :key="person.id"
            type="warning"
            size="small"
          >
            {{ person.user?.name || person.user?.nickName || '未知人员' }}
          </NTag>
        </div>
        <NEmpty v-else description="暂无未读人员" size="small" />
      </div>

      <!-- 未报名列表 -->
      <div class="urge-section" v-else>
        <div class="section-title">
          <NIcon :component="NotificationsOutline" aria-hidden="true" />
          <span>未报名部门 ({{ unSignedDeptList.length }})</span>
        </div>
        <div class="dept-tags" v-if="unSignedDeptList.length > 0">
          <NTag
            v-for="dept in unSignedDeptList"
            :key="dept.id"
            type="info"
            size="small"
          >
            {{ dept.dept?.name || dept.dept?.title || '未知部门' }}
          </NTag>
        </div>
        <NEmpty v-else description="暂无未报名部门" size="small" />

        <div class="section-title" style="margin-top: 16px;">
          <NIcon :component="NotificationsOutline" aria-hidden="true" />
          <span>未报名人员 ({{ unSignedPersonList.length }})</span>
        </div>
        <div class="person-tags" v-if="unSignedPersonList.length > 0">
          <NTag
            v-for="person in unSignedPersonList"
            :key="person.id"
            type="info"
            size="small"
          >
            {{ person.user?.name || person.user?.nickName || '未知人员' }}
          </NTag>
        </div>
        <NEmpty v-else description="暂无未报名人员" size="small" />
      </div>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="handleClose">取消</NButton>
        <NButton
          type="warning"
          :loading="loading"
          @click="handleUrge"
        >
          确认催办
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped lang="scss">
.urge-container {
  padding: 8px 0;
}

.urge-type-selector {
  display: flex;
  gap: 12px;
  margin-bottom: 20px;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.urge-stats {
  display: flex;
  gap: 24px;
  margin-bottom: 24px;

  .stat-item {
    flex: 1;
    text-align: center;
    padding: 16px;
    background: var(--hover-bg-color);
    border-radius: 8px;

    .stat-value {
      font-size: 28px;
      font-weight: 600;
      color: #ff6b00;
      line-height: 1.2;
    }

    .stat-label {
      font-size: 13px;
      color: #666;
      margin-top: 4px;
    }
  }
}

.urge-section {
  .section-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-weight: 500;
    color: #333;
    margin-bottom: 12px;

    .n-icon {
      color: #ff6b00;
    }
  }

  .dept-tags,
  .person-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
}
</style>
