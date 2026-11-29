<script setup lang="ts">
/**
 * 会议纪要弹窗
 *
 * 包含纪要内容编辑、议题结论、交办事项、抄送人、任务关联等功能
 */
import { computed, ref, shallowRef, watch } from 'vue';
import {
  NAvatar,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NDatePicker,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NModal,
  NScrollbar,
  NSpace,
  NSpin,
  NTabPane,
  NTabs,
  NTag,
  useMessage
} from 'naive-ui';
import { AddOutline, CloseOutline, LinkOutline, TrashOutline } from '@vicons/ionicons5';
import UserSelector from '@/views/design/components/UserSelector/index.vue';
import type { AgendaDetails, AgendaMatter, MeetingMinutes, SysData } from '../types';
import { fetchMeetingMinutes, saveMeetingMinutes } from '../api';
import TaskSelector from '../meeting-detail/components/TaskSelector.vue';

const props = defineProps<{
  visible: boolean;
  meetingId: string;
}>();

const emit = defineEmits<{
  (e: 'update:visible', visible: boolean): void;
  (e: 'success'): void;
}>();

const message = useMessage();

/** 提交状态 */
const loading = ref(false);

/** 当前Tab */
const activeTab = ref('content');

/** 纪要表单 */
const formData = ref({
  title: '',
  content: '',
  memo: '',
  noticeText: '',
  noticeType: '2,3',
  personList: [] as Array<{ id: number; name: string; photo?: string; nickName?: string; userName?: string }>,
  dataFileList: [] as any[],
  agendaList: [] as AgendaDetails[]
});

/** 用户选择器相关 */
const userSelectorRef = ref<InstanceType<typeof UserSelector> | null>(null);
const userSelectorMode = ref<'cc' | 'matter'>('cc');
const currentMatterIndex = ref<{ agendaIndex: number; matterIndex: number } | null>(null);

/** 任务选择器相关 */
const taskSelectorVisible = ref(false);
const currentMatterForTask = ref<{ agendaIndex: number; matterIndex: number } | null>(null);

/** 通知类型选项 */
const noticeTypeOptions = [
  { label: '发到聊天', value: '1' },
  { label: '系统消息', value: '2,3' },
  { label: '短信通知', value: '4' }
];

/** 添加交办事项 */
function addMatter(agenda: AgendaDetails) {
  if (!agenda.matterList) {
    agenda.matterList = [];
  }
  agenda.matterList.push({
    id: undefined,
    name: '',
    content: '',
    deadline: '',
    personList: [],
    sysDataList: []
  });
}

/** 删除交办事项 */
function removeMatter(agenda: AgendaDetails, index: number) {
  agenda.matterList?.splice(index, 1);
}

/** 加载纪要数据 */
async function loadMinutes() {
  if (!props.meetingId) return;

  try {
    const res = await fetchMeetingMinutes(props.meetingId);
    if (res?.data !== null && res?.data !== undefined) {
      const data = res.data || [];
      if (data.length > 0) {
        const minutes = data[0];
        formData.value = {
          title: minutes.title || '',
          content: minutes.content || '',
          memo: minutes.memo || '',
          noticeText: minutes.noticeText || '',
          noticeType: minutes.noticeType || '2,3',
          personList: minutes.personList?.map(p => p.user!).filter(Boolean) || [],
          dataFileList: minutes.dataFileList || [],
          agendaList: minutes.agendaDetailsList || []
        };
        // 确保每个事项都有 sysDataList
        formData.value.agendaList.forEach(agenda => {
          if (agenda.matterList) {
            agenda.matterList.forEach(matter => {
              if (!matter.sysDataList) {
                matter.sysDataList = [];
              }
            });
          }
        });
      } else {
        formData.value = {
          title: '',
          content: '',
          memo: '',
          noticeText: '',
          noticeType: '2,3',
          personList: [],
          dataFileList: [],
          agendaList: []
        };
      }
    }
  } catch (error) {
    console.error('加载纪要失败:', error);
  }
}

/** 打开抄送人员选择器 */
function handleAddPerson() {
  userSelectorMode.value = 'cc';
  userSelectorRef.value?.show(
    formData.value.personList.map(p => ({ id: p.id, name: p.name || p.nickName || p.userName || '', photo: p.photo }))
  );
}

/** 抄送人员选择确认 */
function handleUserSelectorConfirm(users: any[]) {
  if (userSelectorMode.value === 'cc') {
    formData.value.personList = [...formData.value.personList, ...users];
  } else if (currentMatterIndex.value) {
    const { agendaIndex, matterIndex } = currentMatterIndex.value;
    const matter = formData.value.agendaList[agendaIndex]?.matterList?.[matterIndex];
    if (matter) {
      matter.personList = [...(matter.personList || []), ...users];
    }
  }
}

/** 打开事项负责人选择器 */
function handleAddMatterPerson(agendaIndex: number, matterIndex: number) {
  userSelectorMode.value = 'matter';
  currentMatterIndex.value = { agendaIndex, matterIndex };
  const matter = formData.value.agendaList[agendaIndex]?.matterList?.[matterIndex];
  const preselected = (matter?.personList || []).map((p: any) => ({
    id: p.id || p.userId,
    name: p.name || p.nickName || p.userName || '',
    photo: p.photo
  }));
  userSelectorRef.value?.show(preselected);
}

/** 移除抄送人员 */
function handleRemovePerson(index: number) {
  formData.value.personList.splice(index, 1);
}

/** 移除事项负责人 */
function handleRemoveMatterPerson(agendaIndex: number, matterIndex: number, personIndex: number) {
  formData.value.agendaList[agendaIndex]?.matterList?.[matterIndex]?.personList?.splice(personIndex, 1);
}

/** 打开任务选择器 */
function handleAddTask(agendaIndex: number, matterIndex: number) {
  currentMatterForTask.value = { agendaIndex, matterIndex };
  taskSelectorVisible.value = true;
}

/** 任务选择确认 */
function handleTaskSelectorConfirm(task: any) {
  if (currentMatterForTask.value) {
    const { agendaIndex, matterIndex } = currentMatterForTask.value;
    const matter = formData.value.agendaList[agendaIndex]?.matterList?.[matterIndex];
    if (matter) {
      if (!matter.sysDataList) {
        matter.sysDataList = [];
      }
      // 20261128-chenweihua：旧 /project/task/:id 页面已随旧项目模块下线，
      // 改指向新 PM 项目详情，并用 taskId 定位到具体任务
      const taskUrl = task.projectId ? `/pm/projects/detail/${task.projectId}?taskId=${task.id}` : `/pm/projects`;
      // 检查是否已存在相同任务
      const exists = matter.sysDataList.some((d: SysData) => d.dataUrl === taskUrl);
      if (!exists) {
        matter.sysDataList.push({
          dataName: task.taskName,
          dataUrl: taskUrl,
          appDataUrl: taskUrl,
          type: 'task',
          dataSources: '项目任务'
        });
      } else {
        message.warning('该任务已关联');
      }
    }
  }
  taskSelectorVisible.value = false;
}

/** 移除关联任务 */
function handleRemoveTask(agendaIndex: number, matterIndex: number, taskIndex: number) {
  formData.value.agendaList[agendaIndex]?.matterList?.[matterIndex]?.sysDataList?.splice(taskIndex, 1);
}

/** 关闭弹窗 */
function handleClose() {
  emit('update:visible', false);
}

/** 提交 */
async function handleSubmit() {
  if (!formData.value.content) {
    message.error('请填写会议纪要内容');
    return;
  }

  loading.value = true;

  try {
    const params = {
      minutes: {
        meetingId: props.meetingId,
        title: formData.value.title,
        content: formData.value.content,
        memo: formData.value.memo,
        noticeText:
          formData.value.noticeText ||
          `${formData.value.title || '会议'}的会议纪要已通过会议系统发送给您，请认真阅读贯彻执行！`,
        noticeType: formData.value.noticeType,
        personList: formData.value.personList.map(p => ({ userId: p.id, type: '2' })),
        dataFileList: formData.value.dataFileList.map(f => ({ fileName: f.fileName, filePath: f.filePath }))
      },
      agendaList: formData.value.agendaList.map(a => ({
        id: a.id,
        title: a.title,
        content: a.content,
        reportDept: String(a.reportDept?.id || ''),
        reportUser: String(a.reportUser?.id || ''),
        conclusion: a.conclusion || '',
        matterList:
          a.matterList?.map(m => ({
            id: m.id,
            name: m.name,
            content: m.content,
            deadline: m.deadline,
            personList: m.personList?.map(p => ({ userId: p.id || p.userId })) || [],
            sysDataList:
              m.sysDataList?.map(d => ({
                dataName: d.dataName,
                dataUrl: d.dataUrl,
                appDataUrl: d.appDataUrl,
                type: d.type,
                dataSources: d.dataSources
              })) || []
          })) || []
      }))
    };

    await saveMeetingMinutes(params);
    message.success('保存成功');
    emit('success');
    handleClose();
  } catch (error) {
    console.error('保存失败:', error);
    message.error('保存失败');
  } finally {
    loading.value = false;
  }
}

/** 监听显示状态 */
watch(
  () => props.visible,
  val => {
    if (val) {
      loadMinutes();
    }
  },
  { immediate: true }
);
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    title="会议纪要"
    style="width: 95%; max-width: 1100px"
    @close="handleClose"
  >
    <NSpin :show="loading">
      <NTabs v-model:value="activeTab" type="line">
        <!-- 纪要内容 -->
        <NTabPane name="content" tab="纪要内容">
          <NForm :model="formData" label-placement="left" label-width="100" class="minutes-form">
            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NFormItem label="纪要标题">
                  <NInput v-model:value="formData.title" placeholder="请输入纪要标题" />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="特别备注">
                  <NInput
                    v-model:value="formData.memo"
                    type="textarea"
                    placeholder="请输入备注"
                    :autosize="{ minRows: 1, maxRows: 3 }"
                  />
                </NFormItem>
              </NGi>
            </NGrid>

            <NFormItem label="会议纪要内容">
              <NInput
                v-model:value="formData.content"
                type="textarea"
                placeholder="请输入会议纪要内容"
                :autosize="{ minRows: 6, maxRows: 12 }"
              />
            </NFormItem>

            <NFormItem label="抄送人员">
              <div class="person-list">
                <div v-for="(person, index) in formData.personList" :key="person.id" class="person-item">
                  <NAvatar :size="32">{{ person.name?.charAt(0) || person.nickName?.charAt(0) || 'U' }}</NAvatar>
                  <span>{{ person.name || person.nickName || person.userName }}</span>
                  <NIcon
                    :component="CloseOutline"
                    class="remove-icon"
                    aria-hidden="true"
                    @click="handleRemovePerson(index)"
                  />
                </div>
                <NButton quaternary @click="handleAddPerson">
                  <template #icon><NIcon :component="AddOutline" aria-hidden="true" /></template>
                  添加
                </NButton>
              </div>
            </NFormItem>

            <NFormItem label="通知设置">
              <NSpace align="center">
                <NInput v-model:value="formData.noticeText" placeholder="通知文本" style="width: 400px" />
                <NButton
                  v-for="opt in noticeTypeOptions"
                  :key="opt.value"
                  :type="formData.noticeType.includes(opt.value) ? 'primary' : 'default'"
                  @click="formData.noticeType = opt.value"
                >
                  {{ opt.label }}
                </NButton>
              </NSpace>
            </NFormItem>
          </NForm>
        </NTabPane>

        <!-- 议题详情 -->
        <NTabPane name="agenda" tab="议题详情">
          <div v-if="formData.agendaList.length > 0" class="agenda-list">
            <NCollapse>
              <NCollapseItem
                v-for="(agenda, agendaIndex) in formData.agendaList"
                :key="agendaIndex"
                :title="`议题 ${agendaIndex + 1}：${agenda.title || '未命名'}`"
                :name="String(agendaIndex)"
              >
                <template #header-extra>
                  <NTag size="small" type="info">{{ agenda.reportDept?.name || '未指定部门' }}</NTag>
                </template>

                <NForm label-placement="left" label-width="90">
                  <NGrid :cols="2" :x-gap="16">
                    <NGi>
                      <NFormItem label="议题标题">{{ agenda.title }}</NFormItem>
                    </NGi>
                    <NGi>
                      <NFormItem label="汇报部门">{{ agenda.reportDept?.name || '-' }}</NFormItem>
                    </NGi>
                    <NGi>
                      <NFormItem label="汇报人">{{ agenda.reportUser?.name || '-' }}</NFormItem>
                    </NGi>
                  </NGrid>

                  <NFormItem label="议题结论">
                    <NInput
                      v-model:value="agenda.conclusion"
                      type="textarea"
                      placeholder="请输入议题结论"
                      :autosize="{ minRows: 2, maxRows: 4 }"
                    />
                  </NFormItem>

                  <!-- 交办事项 -->
                  <NFormItem label="交办事项">
                    <div class="matter-list">
                      <div v-for="(matter, matterIndex) in agenda.matterList" :key="matterIndex" class="matter-item">
                        <div class="matter-header">
                          <span class="matter-title">事项 {{ matterIndex + 1 }}</span>
                          <NButton size="small" text type="error" @click="removeMatter(agenda, matterIndex)">
                            删除
                          </NButton>
                        </div>
                        <NGrid :cols="2" :x-gap="12">
                          <NGi>
                            <NFormItem label="事项名称">
                              <NInput v-model:value="matter.name" placeholder="请输入事项名称" />
                            </NFormItem>
                          </NGi>
                          <NGi>
                            <NFormItem label="截止时间">
                              <NDatePicker
                                v-model:value="matter.deadline"
                                type="date"
                                placeholder="选择截止时间"
                                style="width: 100%"
                              />
                            </NFormItem>
                          </NGi>
                        </NGrid>
                        <NFormItem label="事项内容">
                          <NInput
                            v-model:value="matter.content"
                            type="textarea"
                            placeholder="请输入事项内容"
                            :autosize="{ minRows: 2, maxRows: 3 }"
                          />
                        </NFormItem>
                        <NFormItem label="负责人">
                          <div class="person-list">
                            <div v-for="(person, pIndex) in matter.personList" :key="pIndex" class="person-item small">
                              <span>{{ person.name || person.nickName || person.userName || person.user?.name }}</span>
                              <NIcon
                                :component="CloseOutline"
                                class="remove-icon"
                                aria-hidden="true"
                                @click="handleRemoveMatterPerson(agendaIndex, matterIndex, pIndex)"
                              />
                            </div>
                            <NButton size="small" quaternary @click="handleAddMatterPerson(agendaIndex, matterIndex)">
                              <template #icon><NIcon :component="AddOutline" aria-hidden="true" /></template>
                              添加
                            </NButton>
                          </div>
                        </NFormItem>
                        <NFormItem label="关联任务">
                          <div class="task-list">
                            <div v-for="(task, tIndex) in matter.sysDataList" :key="tIndex" class="task-item">
                              <NIcon :component="LinkOutline" class="task-icon" aria-hidden="true" />
                              <span class="task-name">{{ task.dataName }}</span>
                              <NTag size="small" type="info">{{ task.dataSources }}</NTag>
                              <NIcon
                                :component="TrashOutline"
                                class="remove-icon"
                                aria-hidden="true"
                                @click="handleRemoveTask(agendaIndex, matterIndex, tIndex)"
                              />
                            </div>
                            <NButton size="small" quaternary @click="handleAddTask(agendaIndex, matterIndex)">
                              <template #icon><NIcon :component="AddOutline" aria-hidden="true" /></template>
                              关联任务
                            </NButton>
                          </div>
                        </NFormItem>
                      </div>
                      <NButton @click="addMatter(agenda)">
                        <template #icon><NIcon :component="AddOutline" aria-hidden="true" /></template>
                        添加交办事项
                      </NButton>
                    </div>
                  </NFormItem>
                </NForm>
              </NCollapseItem>
            </NCollapse>
          </div>
          <div v-else class="empty-agenda">
            <p>暂无会议议题</p>
          </div>
        </NTabPane>
      </NTabs>

      <template #footer>
        <NSpace justify="end">
          <NButton @click="handleClose">取消</NButton>
          <NButton type="primary" :loading="loading" @click="handleSubmit">保存</NButton>
        </NSpace>
      </template>
    </NSpin>
  </NModal>

  <!-- 用户选择器 -->
  <UserSelector ref="userSelectorRef" :limit="0" @confirm="handleUserSelectorConfirm" />

  <!-- 任务选择器 -->
  <TaskSelector v-model:visible="taskSelectorVisible" @ok="handleTaskSelectorConfirm" />
</template>

<style scoped lang="scss">
.minutes-form {
  padding: 16px 0;
}

.person-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  .person-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    background: var(--hover-bg-color);
    border-radius: 4px;

    &.small {
      padding: 2px 6px;
      font-size: 12px;

      span {
        max-width: 60px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
    }

    .remove-icon {
      cursor: pointer;
      color: var(--text-3);
      font-size: 14px;

      &:hover {
        color: #f56c6c;
      }
    }
  }
}

.task-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;

  .task-item {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 4px 8px;
    background: rgb(var(--primary-color) / 0.06);
    border-radius: 4px;
    font-size: 13px;

    .task-icon {
      color: rgb(var(--primary-color));
    }

    .task-name {
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .remove-icon {
      cursor: pointer;
      color: var(--text-3);
      font-size: 14px;
      margin-left: 4px;

      &:hover {
        color: #f56c6c;
      }
    }
  }
}

.agenda-list {
  max-height: 500px;
  overflow-y: auto;
  padding: 8px 0;
}

.empty-agenda {
  text-align: center;
  padding: 40px 0;
  color: var(--text-3);
}

.matter-list {
  width: 100%;

  .matter-item {
    background: #f9f9f9;
    border-radius: 8px;
    padding: 12px;
    margin-bottom: 12px;

    .matter-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 12px;

      .matter-title {
        font-weight: 600;
        color: var(--text-1);
      }
    }
  }
}
</style>
