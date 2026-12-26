<script setup lang="ts">
import { onMounted, ref } from 'vue';
import {
  NAlert,
  NButton,
  NCard,
  NCheckbox,
  NCheckboxGroup,
  NCollapse,
  NCollapseItem,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NIcon,
  NInput,
  NInputNumber,
  NRadio,
  NRadioGroup,
  NSelect,
  NSpace,
  NSwitch,
  NTag
} from 'naive-ui';
import {
  fetchGetTaskAuth,
  fetchGetTaskNoticeOption,
  fetchSaveTaskAuth,
  fetchSaveTaskNoticeOption
} from '@/service/api/system/personal-setting';
import type { TaskAuth, TaskNoticeItem, TaskUserRule } from '@/types/api/personal-setting';
import UserSelector from '@/views/design/components/UserSelector/index.vue';

defineOptions({ name: 'TaskSetting' });

const loading = ref(false);
const saving = ref(false);

/**
 * minutes 历史以字符串承载（loadData 中 String() 回填），NInputNumber 要求 number|null，
 * 本地放宽为 any 以通过模板类型检查，运行时取值不变。
 */
type TaskNoticeForm = { minutes: any; memberType: string[]; noticeType: string[] };

// 超时前提醒
const beforeForm = reactive<TaskNoticeForm>({
  minutes: '',
  memberType: [] as string[],
  noticeType: [] as string[]
});

// 超时后提醒
const afterForm = reactive<TaskNoticeForm>({
  minutes: '',
  memberType: [] as string[],
  noticeType: [] as string[]
});

interface UserRuleItem extends TaskUserRule {
  userName: string;
  dataName: string;
}

const ckList = ref<UserRuleItem[]>([
  { userType: '1', userId: '', dataType: '1', dataId: 'all', userName: '', dataName: '' }
]);
const jkList = ref<UserRuleItem[]>([
  { userType: '2', userId: '', dataType: '1', dataId: 'all', userName: '', dataName: '' }
]);

const userSelectorRef = ref<InstanceType<typeof UserSelector>>();
const searchUserType = ref('');
const searchIndex = ref(0);

const scopeList = [
  { label: '全部', value: '1' },
  { label: '指定部门', value: '2' },
  { label: '指定人员', value: '3' }
];

const memberTypeOptions = [
  { label: '任务成员', value: '1' },
  { label: '抄送人', value: '2' },
  { label: '负责人', value: '3' },
  { label: '监控人', value: '4' },
  { label: '分配人', value: '5' }
];

const noticeTypeOptions = [
  { label: 'IM通知', value: '1' },
  { label: '系统通知', value: '2' },
  { label: '短信通知', value: '3' }
];

function openUserSelector(userType: string, index: number) {
  searchUserType.value = userType;
  searchIndex.value = index;

  let existingUsers: { id: string; name: string }[] = [];

  if (userType.startsWith('check')) {
    existingUsers = ckList.value[index]?.userId
      ? ckList.value[index].userId.split(',').map((id, i) => ({
          id,
          name: ckList.value[index].userName.split('、')[i] || ''
        }))
      : [];
  } else if (userType.startsWith('monitoring')) {
    existingUsers = jkList.value[index]?.userId
      ? jkList.value[index].userId.split(',').map((id, i) => ({
          id,
          name: jkList.value[index].userName.split('、')[i] || ''
        }))
      : [];
  } else if (userType.startsWith('designeeCheck')) {
    existingUsers =
      ckList.value[index]?.dataId && ckList.value[index].dataId !== 'all'
        ? ckList.value[index].dataId.split(',').map((id, i) => ({
            id,
            name: ckList.value[index].dataName.split('、')[i] || ''
          }))
        : [];
  } else if (userType.startsWith('dataMonitoring')) {
    existingUsers =
      jkList.value[index]?.dataId && jkList.value[index].dataId !== 'all'
        ? jkList.value[index].dataId.split(',').map((id, i) => ({
            id,
            name: jkList.value[index].dataName.split('、')[i] || ''
          }))
        : [];
  }

  userSelectorRef.value?.show(existingUsers);
}

function handleUserSelectorConfirm(users: Array<{ id: string | number; name: string }>) {
  const names = users.map(u => u.name).join('、');
  const ids = users.map(u => u.id).join(',');

  if (searchUserType.value.startsWith('check')) {
    ckList.value[searchIndex.value].userId = ids;
    ckList.value[searchIndex.value].userName = names;
  } else if (searchUserType.value.startsWith('monitoring')) {
    jkList.value[searchIndex.value].userId = ids;
    jkList.value[searchIndex.value].userName = names;
  } else if (searchUserType.value.startsWith('designeeCheck')) {
    ckList.value[searchIndex.value].dataId = ids;
    ckList.value[searchIndex.value].dataName = names;
  } else if (searchUserType.value.startsWith('dataMonitoring')) {
    jkList.value[searchIndex.value].dataId = ids;
    jkList.value[searchIndex.value].dataName = names;
  }
}

function addCkItem() {
  ckList.value.push({ userType: '1', userId: '', dataType: '1', dataId: 'all', userName: '', dataName: '' });
}

function removeCkItem(index: number) {
  ckList.value.splice(index, 1);
}

function addJkItem() {
  jkList.value.push({ userType: '2', userId: '', dataType: '1', dataId: 'all', userName: '', dataName: '' });
}

function removeJkItem(index: number) {
  jkList.value.splice(index, 1);
}

function handleCkDataTypeChange(value: string, index: number) {
  ckList.value[index].dataId = value === '1' ? 'all' : '';
  ckList.value[index].dataName = '';
}

function handleJkDataTypeChange(value: string, index: number) {
  jkList.value[index].dataId = value === '1' ? 'all' : '';
  jkList.value[index].dataName = '';
}

async function loadData() {
  loading.value = true;
  try {
    const [noticeRes, authRes] = await Promise.allSettled([fetchGetTaskNoticeOption(), fetchGetTaskAuth()]);

    if (noticeRes.status === 'fulfilled' && noticeRes.value.data) {
      // 接口泛型为宽松 {}，按历史数组结构读取，边界断言为 any（仅类型层）
      const notices = noticeRes.value.data as any;
      if (notices.length > 0) {
        beforeForm.minutes = String(notices[0].minutes || '');
        beforeForm.memberType = (notices[0].memberType || '').split(',').filter(Boolean);
        beforeForm.noticeType = (notices[0].noticeType || '').split(',').filter(Boolean);
      }
      if (notices.length > 1) {
        afterForm.minutes = String(notices[1].minutes || '');
        afterForm.memberType = (notices[1].memberType || '').split(',').filter(Boolean);
        afterForm.noticeType = (notices[1].noticeType || '').split(',').filter(Boolean);
      }
    }

    if (authRes.status === 'fulfilled' && authRes.value.data) {
      // 接口泛型为宽松 {}，按历史 ckList/jkList 结构读取，边界断言为 any（仅类型层）
      const auth = authRes.value.data as any;
      if (auth.ckList && auth.ckList.length > 0) {
        ckList.value = auth.ckList.map((r: TaskUserRule) => ({
          ...r,
          userName: r.userName || '',
          dataName: r.dataName || ''
        }));
      }
      if (auth.jkList && auth.jkList.length > 0) {
        jkList.value = auth.jkList.map((r: TaskUserRule) => ({
          ...r,
          userName: r.userName || '',
          dataName: r.dataName || ''
        }));
      }
    }
  } finally {
    loading.value = false;
  }
}

async function onSave() {
  saving.value = true;
  try {
    const noticeList: TaskNoticeItem[] = [
      {
        type: 1,
        memberType: beforeForm.memberType.join(','),
        noticeType: beforeForm.noticeType.join(','),
        minutes: beforeForm.minutes
      },
      {
        type: 2,
        memberType: afterForm.memberType.join(','),
        noticeType: afterForm.noticeType.join(','),
        minutes: afterForm.minutes
      }
    ];

    // 本地 TaskNoticeItem[] 与 API 声明的 defs.flowengine.TaskNoticeItem[] 结构不一致，边界收敛
    const noticeSave = await fetchSaveTaskNoticeOption(
      noticeList as unknown as Parameters<typeof fetchSaveTaskNoticeOption>[0]
    );
    const authSave = await fetchSaveTaskAuth({ ckList: ckList.value, jkList: jkList.value });
    // 历史代码按 R 信封读取 data.code；flat 请求层 data 实际为 boolean，此处仅做类型断言，运行时访问路径不变
    const noticeCode = (noticeSave.data as unknown as { code?: number } | null)?.code;
    const authCode = (authSave.data as unknown as { code?: number } | null)?.code;
    if (noticeCode !== 200 || authCode !== 200) {
      throw new Error('任务设置保存失败');
    }

    window.$message?.success('保存成功');
    await loadData();
  } catch {
    window.$message?.error('保存失败');
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  loadData();
});
</script>

<template>
  <NCard title="任务设置" :bordered="false" class="task-setting-card">
    <NCollapse default-expanded-names="['notice', 'auth']" accordion>
      <!-- 任务超时提醒 -->
      <NCollapseItem title="任务超时提醒" name="notice">
        <NAlert type="info" :show-icon="true" class="mb-16px">配置任务超时前后的提醒人员、提醒方式和提醒时间</NAlert>

        <NForm label-placement="left" label-width="120">
          <div class="notice-section">
            <h4 class="section-sub-title">超时前提醒</h4>
            <NGrid :cols="3" :x-gap="16">
              <NGi>
                <NFormItem label="超时前">
                  <NSpace align="center">
                    <NInputNumber v-model:value="beforeForm.minutes" :min="1" placeholder="分钟" style="width: 100px" />
                    <span>分钟</span>
                  </NSpace>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="提醒对象">
                  <NCheckboxGroup v-model:value="beforeForm.memberType">
                    <NSpace>
                      <NCheckbox
                        v-for="opt in memberTypeOptions"
                        :key="opt.value"
                        :value="opt.value"
                        :label="opt.label"
                      />
                    </NSpace>
                  </NCheckboxGroup>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="通知方式">
                  <NCheckboxGroup v-model:value="beforeForm.noticeType">
                    <NSpace>
                      <NCheckbox
                        v-for="opt in noticeTypeOptions"
                        :key="opt.value"
                        :value="opt.value"
                        :label="opt.label"
                      />
                    </NSpace>
                  </NCheckboxGroup>
                </NFormItem>
              </NGi>
            </NGrid>
          </div>

          <div class="notice-section">
            <h4 class="section-sub-title">超时后提醒</h4>
            <NGrid :cols="3" :x-gap="16">
              <NGi>
                <NFormItem label="超时后">
                  <NSpace align="center">
                    <NInputNumber v-model:value="afterForm.minutes" :min="1" placeholder="分钟" style="width: 100px" />
                    <span>分钟</span>
                  </NSpace>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="提醒对象">
                  <NCheckboxGroup v-model:value="afterForm.memberType">
                    <NSpace>
                      <NCheckbox
                        v-for="opt in memberTypeOptions"
                        :key="opt.value"
                        :value="opt.value"
                        :label="opt.label"
                      />
                    </NSpace>
                  </NCheckboxGroup>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="通知方式">
                  <NCheckboxGroup v-model:value="afterForm.noticeType">
                    <NSpace>
                      <NCheckbox
                        v-for="opt in noticeTypeOptions"
                        :key="opt.value"
                        :value="opt.value"
                        :label="opt.label"
                      />
                    </NSpace>
                  </NCheckboxGroup>
                </NFormItem>
              </NGi>
            </NGrid>
          </div>
        </NForm>
      </NCollapseItem>

      <!-- 任务权限配置 -->
      <NCollapseItem title="任务权限配置" name="auth">
        <NAlert type="info" :show-icon="true" class="mb-16px">
          配置任务查看权限和监控权限，设置哪些人员可以看到哪些任务
        </NAlert>

        <div class="notice-section">
          <h4 class="section-sub-title">任务查看权限</h4>
          <div v-for="(item, index) in ckList" :key="index" class="auth-item">
            <NGrid :cols="4" :x-gap="12">
              <NGi>
                <NFormItem label="查看人员" :show-feedback="false">
                  <NInput
                    v-model:value="item.userName"
                    placeholder="请选择查看人员"
                    readonly
                    style="cursor: pointer"
                    @click="openUserSelector('check#' + index, index)"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="查看范围" :show-feedback="false">
                  <NSelect
                    v-model:value="item.dataType"
                    :options="scopeList"
                    @update:value="(val: string) => handleCkDataTypeChange(val, index)"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="指定对象" :show-feedback="false">
                  <NInput
                    v-if="item.dataType === '2' || item.dataType === '3'"
                    v-model:value="item.dataName"
                    placeholder="请选择"
                    readonly
                    style="cursor: pointer"
                    @click="
                      openUserSelector(
                        item.dataType === '2' ? 'designeeCheck#' + index : 'designeeCheck#' + index,
                        index
                      )
                    "
                  />
                  <NTag v-else type="info">全部任务</NTag>
                </NFormItem>
              </NGi>
              <NGi>
                <NSpace>
                  <NButton size="small" type="primary" ghost @click="addCkItem">+</NButton>
                  <NButton v-if="ckList.length > 1" size="small" type="error" ghost @click="removeCkItem(index)">
                    -
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </div>
        </div>

        <div class="notice-section">
          <h4 class="section-sub-title">任务监控权限</h4>
          <div v-for="(item, index) in jkList" :key="index" class="auth-item">
            <NGrid :cols="4" :x-gap="12">
              <NGi>
                <NFormItem label="监控人员" :show-feedback="false">
                  <NInput
                    v-model:value="item.userName"
                    placeholder="请选择监控人员"
                    readonly
                    style="cursor: pointer"
                    @click="openUserSelector('monitoring#' + index, index)"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="监控范围" :show-feedback="false">
                  <NSelect
                    v-model:value="item.dataType"
                    :options="scopeList"
                    @update:value="(val: string) => handleJkDataTypeChange(val, index)"
                  />
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="指定对象" :show-feedback="false">
                  <NInput
                    v-if="item.dataType === '2' || item.dataType === '3'"
                    v-model:value="item.dataName"
                    placeholder="请选择"
                    readonly
                    style="cursor: pointer"
                    @click="
                      openUserSelector(
                        item.dataType === '2' ? 'dataMonitoring#' + index : 'dataMonitoring#' + index,
                        index
                      )
                    "
                  />
                  <NTag v-else type="info">全部任务</NTag>
                </NFormItem>
              </NGi>
              <NGi>
                <NSpace>
                  <NButton size="small" type="primary" ghost @click="addJkItem">+</NButton>
                  <NButton v-if="jkList.length > 1" size="small" type="error" ghost @click="removeJkItem(index)">
                    -
                  </NButton>
                </NSpace>
              </NGi>
            </NGrid>
          </div>
        </div>
      </NCollapseItem>
    </NCollapse>

    <div class="save-bar">
      <NButton type="primary" size="large" :loading="saving" @click="onSave">保存任务设置</NButton>
    </div>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" @confirm="handleUserSelectorConfirm" />
  </NCard>
</template>

<style scoped>
.task-setting-card {
  max-width: 1000px;
}

.mb-16px {
  margin-bottom: 16px;
}

.notice-section {
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--n-border-color);
}

.section-sub-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--n-text-color-1);
  margin-bottom: 12px;
}

.auth-item {
  padding: 12px;
  margin-bottom: 8px;
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  background: var(--n-color);
}

.save-bar {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--n-border-color);
  display: flex;
  justify-content: flex-end;
}
</style>
