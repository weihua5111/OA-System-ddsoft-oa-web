<script setup lang="ts">
/**
 * TaskMini 配置页面
 * 对应j前端 taskMini/configure.vue
 *
 * 功能:
 * 1. 界面模式设置
 * 2. 功能设置
 * 3. 列表设置
 * 4. 新建设置
 * 5. 搜索设置
 * 6. 监控设置
 */
import { defineOptions } from 'vue';
import { ref, onMounted } from 'vue';
import {
  NCard,
  NSwitch,
  NButton,
  NSpace,
  NInput,
  NIcon,
  NCheckbox,
  useMessage
} from 'naive-ui';
import { $t } from '@/locales';
import { useTaskMiniStore } from '@/store/modules/taskMini';
import { fetchTaskMiniConfigSave } from '@/service/api/oa';

defineOptions({ name: 'TaskMiniConfigure' });

const message = useMessage();
const taskMiniStore = useTaskMiniStore();

// ==================== 状态 ====================

/** 界面模式 */
const uiType = ref('3');

/** 功能设置 */
const funcCollFinish = ref(true); // 收起已完成
const funcShowWpage = ref(false); // 上/本/下周显示分页
const funcDiffWeek = ref(true); // 区分上/本/下周

/** 列表设置 */
const listShowStatus = ref(true); // 显示状态
const listSortType = ref(false); // 按分类排序
const listSortEmergenry = ref(false); // 按重要程度排序
const listSortPriority = ref(false); // 按优先级排序
const listShowSearch = ref(false); // 显示搜索块
const listShowFdate = ref(true); // 显示完成时间
const listShowDeadline = ref(true); // 显示截止时间
const listShowReport = ref(false); // 显示清单
const listShowOvertime = ref(true); // 显示超时信息
const listShowType = ref(false); // 显示分类
const listShowEmergenry = ref(false); // 显示重要程度
const listShowPriority = ref(false); // 显示优先级
const listShowTag = ref(false); // 显示标签
const listShowMember = ref(false); // 显示办理人
const createMember = ref(false); // 显示新建人
const listShowCreatedate = ref(false); // 显示新建时间

/** 新建设置 */
const newShowTitle = ref(true); // 显示标题
const newShowMember = ref(true); // 显示办理人
const newShowCopyto = ref(true); // 显示抄送人
const newShowType = ref(true); // 显示分类
const newShowEmergenry = ref(true); // 显示紧急程度
const newShowPriority = ref(false); // 显示优先级
const newShowBatch = ref(true); // 显示批量新建
const newShowAuthority = ref(true); // 显示设置权限
const newShowData = ref(true); // 显示相关数据
const newShowSddate = ref(true); // 显示起止时间
const newShowTag = ref(true); // 显示标签
const newShowNewtask = ref(true); // 显示新建任务
const newShowAttach = ref(true); // 上传附件
const newShowComment = ref(true); // 开启评论
const newShowRemind = ref(true); // 开启提醒
const newShowTerm = ref(true); // 开启期限
const newShowTaskType = ref(true); // 显示任务类型
const newShowWorkHours = ref(true); // 显示工时
const newShowTarget = ref(true); // 显示目标
const newShowRemark = ref(true); // 显示备注
const newShowProject = ref(true); // 显示相关项目
const newShowStage = ref(true); // 显示相关阶段
const newShowFTask = ref(true); // 显示父任务
const newShowList = ref(true); // 显示清单

/** 搜索设置 */
const searchShowKeyword = ref(true); // 关键词
const searchShowTeamworker = ref(true); // 人员
const searchShowDate = ref(true); // 时间
const searchShowType = ref(true); // 分类
const searchShowStatus = ref(true); // 状态
const searchShowEmergenry = ref(true); // 重要程度
const searchShowPriority = ref(false); // 优先级
const searchShowProject = ref(true); // 相关项目
const searchShowTask = ref(true); // 相关任务
const searchWeek = ref(false); // 周工作安排表显示全部

/** 监控设置 */
const monitors = ref([
  {
    monitor: {} as any,
    monitoredList: [] as any[],
    userNameList: '',
    onUserNameList: ''
  }
]);

/** 当前编辑的监控项索引 */
const monitorIndex = ref(0);

/** 保存加载状态 */
const saveLoading = ref(false);

// 用户选择器引用
const userSelectorRef = ref();
const userSelectorLimit = ref(0);

// ==================== 生命周期 ====================

onMounted(() => {
  loadConfig();
});

// ==================== 方法 ====================

/** 加载配置 */
function loadConfig() {
  const config = taskMiniStore.config;
  if (!config) return;

  uiType.value = config.uiType || '3';
  funcCollFinish.value = config.funcCollFinish === '1';
  funcShowWpage.value = config.funcShowWpage === '1';
  funcDiffWeek.value = config.funcDiffWeek === '1';
  listShowStatus.value = config.listShowStatus === '1';
  listSortType.value = config.listSortType === '1';
  listSortEmergenry.value = config.listSortEmergenry === '1';
  listSortPriority.value = config.listSortPriority === '1';
  listShowSearch.value = config.listShowSearch === '1';
  listShowFdate.value = config.listShowFdate === '1';
  listShowDeadline.value = config.listShowDeadline === '1';
  listShowReport.value = config.listShowReport === '1';
  listShowOvertime.value = config.listShowOvertime === '1';
  listShowType.value = config.listShowType === '1';
  listShowEmergenry.value = config.listShowEmergenry === '1';
  listShowPriority.value = config.listShowPriority === '1';
  listShowTag.value = config.listShowTag === '1';
  listShowMember.value = config.listShowMember === '1';
  createMember.value = config.createMember === '1';
  listShowCreatedate.value = config.listShowCreatedate === '1';
  newShowTitle.value = config.newShowTitle === '1';
  newShowMember.value = config.newShowMember === '1';
  newShowCopyto.value = config.newShowCopyto === '1';
  newShowType.value = config.newShowType === '1';
  newShowEmergenry.value = config.newShowEmergenry === '1';
  newShowPriority.value = config.newShowPriority === '1';
  newShowBatch.value = config.newShowBatch === '1';
  newShowAuthority.value = config.newShowAuthority === '1';
  newShowData.value = config.newShowData === '1';
  newShowSddate.value = config.newShowSddate === '1';
  newShowTag.value = config.newShowTag === '1';
  newShowNewtask.value = config.newShowNewtask === '1';
  newShowAttach.value = config.newShowAttach === '1';
  newShowComment.value = config.newShowComment === '1';
  newShowRemind.value = config.newShowRemind === '1';
  newShowTerm.value = config.newShowTerm === '1';
  newShowTaskType.value = config.newShowTaskType === '1';
  newShowWorkHours.value = config.newShowWorkHours === '1';
  newShowTarget.value = config.newShowTarget === '1';
  newShowRemark.value = config.newShowRemark === '1';
  newShowProject.value = config.newShowProject === '1';
  newShowStage.value = config.newShowStage === '1';
  newShowFTask.value = config.newShowFTask === '1';
  newShowList.value = config.newShowList === '1';
  searchShowKeyword.value = config.searchShowKeyword === '1';
  searchShowTeamworker.value = config.searchShowTeamworker === '1';
  searchShowDate.value = config.searchShowDate === '1';
  searchShowType.value = config.searchShowType === '1';
  searchShowStatus.value = config.searchShowStatus === '1';
  searchShowEmergenry.value = config.searchShowEmergenry === '1';
  searchShowPriority.value = config.searchShowPriority === '1';
  searchShowProject.value = config.searchShowProject === '1';
  searchShowTask.value = config.searchShowTask === '1';
  searchWeek.value = config.searchWeek === '1';

  // 监控设置
  if (config.monitors && config.monitors.length > 0) {
    monitors.value = config.monitors.map(m => ({
      monitor: m.monitor || {},
      monitoredList: m.monitoredList || [],
      userNameList: m.monitor?.name || '',
      onUserNameList: (m.monitoredList || []).map((u: any) => u.name).join(',')
    }));
  }
}

/** 保存配置 */
async function handleSave() {
  saveLoading.value = true;
  try {
    // 构建监控数据
    const monitorsData = monitors.value
      .filter(m => m.monitor?.id)
      .map(m => ({
        monitorId: String(m.monitor.id),
        monitoredIds: m.monitoredList.map((u: any) => String(u.id))
      }));

    await fetchTaskMiniConfigSave({
      uiType: uiType.value,
      funcCollFinish: funcCollFinish.value ? '1' : '0',
      funcShowWpage: funcShowWpage.value ? '1' : '0',
      funcDiffWeek: funcDiffWeek.value ? '1' : '0',
      listShowStatus: listShowStatus.value ? '1' : '0',
      listSortType: listSortType.value ? '1' : '0',
      listSortEmergenry: listSortEmergenry.value ? '1' : '0',
      listSortPriority: listSortPriority.value ? '1' : '0',
      listShowSearch: listShowSearch.value ? '1' : '0',
      listShowFdate: listShowFdate.value ? '1' : '0',
      listShowDeadline: listShowDeadline.value ? '1' : '0',
      listShowReport: listShowReport.value ? '1' : '0',
      listShowOvertime: listShowOvertime.value ? '1' : '0',
      listShowType: listShowType.value ? '1' : '0',
      listShowEmergenry: listShowEmergenry.value ? '1' : '0',
      listShowPriority: listShowPriority.value ? '1' : '0',
      listShowTag: listShowTag.value ? '1' : '0',
      listShowMember: listShowMember.value ? '1' : '0',
      createMember: createMember.value ? '1' : '0',
      listShowCreatedate: listShowCreatedate.value ? '1' : '0',
      newShowTitle: newShowTitle.value ? '1' : '0',
      newShowMember: newShowMember.value ? '1' : '0',
      newShowCopyto: newShowCopyto.value ? '1' : '0',
      newShowType: newShowType.value ? '1' : '0',
      newShowEmergenry: newShowEmergenry.value ? '1' : '0',
      newShowPriority: newShowPriority.value ? '1' : '0',
      newShowBatch: newShowBatch.value ? '1' : '0',
      newShowAuthority: newShowAuthority.value ? '1' : '0',
      newShowData: newShowData.value ? '1' : '0',
      newShowSddate: newShowSddate.value ? '1' : '0',
      newShowTag: newShowTag.value ? '1' : '0',
      newShowNewtask: newShowNewtask.value ? '1' : '0',
      newShowAttach: newShowAttach.value ? '1' : '0',
      newShowComment: newShowComment.value ? '1' : '0',
      newShowRemind: newShowRemind.value ? '1' : '0',
      newShowTerm: newShowTerm.value ? '1' : '0',
      newShowTaskType: newShowTaskType.value ? '1' : '0',
      newShowWorkHours: newShowWorkHours.value ? '1' : '0',
      newShowTarget: newShowTarget.value ? '1' : '0',
      newShowRemark: newShowRemark.value ? '1' : '0',
      newShowProject: newShowProject.value ? '1' : '0',
      newShowStage: newShowStage.value ? '1' : '0',
      newShowFTask: newShowFTask.value ? '1' : '0',
      newShowList: newShowList.value ? '1' : '0',
      searchShowKeyword: searchShowKeyword.value ? '1' : '0',
      searchShowTeamworker: searchShowTeamworker.value ? '1' : '0',
      searchShowDate: searchShowDate.value ? '1' : '0',
      searchShowType: searchShowType.value ? '1' : '0',
      searchShowStatus: searchShowStatus.value ? '1' : '0',
      searchShowEmergenry: searchShowEmergenry.value ? '1' : '0',
      searchShowPriority: searchShowPriority.value ? '1' : '0',
      searchShowProject: searchShowProject.value ? '1' : '0',
      searchShowTask: searchShowTask.value ? '1' : '0',
      searchWeek: searchWeek.value ? '1' : '0'
    });

    await taskMiniStore.loadConfig();
    message.success('保存成功');
  } catch (error: any) {
    message.error(error.message || '保存失败');
  } finally {
    saveLoading.value = false;
  }
}

/** 添加监控行 */
function addMonitor() {
  monitors.value.push({
    monitor: {},
    monitoredList: [],
    userNameList: '',
    onUserNameList: ''
  });
}

/** 删除监控行 */
function deleteMonitor(index: number) {
  if (monitors.value.length > 1) {
    monitors.value.splice(index, 1);
  }
}

/** 选择监控人 */
function selectMonitor(index: number, limit: number) {
  monitorIndex.value = index;
  userSelectorLimit.value = limit;
  if (limit === 1) {
    userSelectorRef.value?.show([monitors.value[index].monitor]);
  } else {
    userSelectorRef.value?.show(monitors.value[index].monitoredList);
  }
}

/** 用户选择回调 */
function handleUserSelected(data: any[]) {
  if (!data || data.length === 0) return;

  if (userSelectorLimit.value === 1) {
    // 单选 - 监控人
    monitors.value[monitorIndex.value].monitor = data[0];
    monitors.value[monitorIndex.value].userNameList = data[0].name;
  } else {
    // 多选 - 被监控人
    monitors.value[monitorIndex.value].monitoredList = data;
    monitors.value[monitorIndex.value].onUserNameList = data.map(u => u.name).join(',');
  }
}
</script>

<template>
  <div class="taskmini-configure">
    <!-- 界面设置 -->
    <NCard title="界面设置" class="config-card">
      <div class="config-row">
        <div :class="['mode-label', { active: uiType === '1' }]">综合模式</div>
        <NInput placeholder="选择人员（第一优先）" readonly />
      </div>
      <div class="config-row">
        <div :class="['mode-label', { active: uiType === '3' }]">待办模式</div>
        <NInput placeholder="所有人默认已经是此模式（不可再选），有设置其他模式时其他模式优先（第三优先）" readonly />
      </div>
      <div class="config-row">
        <div :class="['mode-label', { active: uiType === '2' }]">微博模式</div>
        <NInput placeholder="选择人员（第二优先）" readonly />
      </div>
    </NCard>

    <!-- 功能设置 -->
    <NCard title="功能设置" class="config-card">
      <NSpace vertical>
        <NSpace>
          <NCheckbox v-model:checked="funcCollFinish">默认收起已完成</NCheckbox>
          <NCheckbox v-model:checked="funcShowWpage">上/本/下周显示分页</NCheckbox>
        </NSpace>
        <NCheckbox v-model:checked="funcDiffWeek">区分上/本/下周</NCheckbox>
      </NSpace>
    </NCard>

    <!-- 列表设置 -->
    <NCard title="列表设置" class="config-card">
      <NSpace vertical>
        <NSpace>
          <NCheckbox v-model:checked="listShowStatus">显示状态</NCheckbox>
          <NCheckbox v-model:checked="listSortType">按分类排序</NCheckbox>
          <NCheckbox v-model:checked="listSortEmergenry">按重要程度排序</NCheckbox>
          <NCheckbox v-model:checked="listSortPriority">按优先级排序</NCheckbox>
        </NSpace>
        <NSpace>
          <NCheckbox v-model:checked="listShowFdate">显示完成时间</NCheckbox>
          <NCheckbox v-model:checked="listShowDeadline">显示截止时间</NCheckbox>
          <NCheckbox v-model:checked="listShowReport">显示清单</NCheckbox>
        </NSpace>
        <NSpace>
          <NCheckbox v-model:checked="listShowOvertime">显示超时信息</NCheckbox>
          <NCheckbox v-model:checked="listShowType">显示分类</NCheckbox>
          <NCheckbox v-model:checked="listShowEmergenry">显示重要程度</NCheckbox>
          <NCheckbox v-model:checked="listShowPriority">显示优先级</NCheckbox>
          <NCheckbox v-model:checked="listShowTag">显示标签</NCheckbox>
        </NSpace>
        <NSpace>
          <NCheckbox v-model:checked="listShowMember">显示办理人</NCheckbox>
          <NCheckbox v-model:checked="createMember">显示新建人</NCheckbox>
          <NCheckbox v-model:checked="listShowCreatedate">显示新建时间</NCheckbox>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 新建设置 -->
    <NCard title="新建设置" class="config-card">
      <NSpace vertical>
        <NSpace>
          <NCheckbox v-model:checked="newShowTitle">显示标题</NCheckbox>
          <NCheckbox v-model:checked="newShowMember">显示办理人员</NCheckbox>
          <NCheckbox v-model:checked="newShowCopyto">显示抄送人员</NCheckbox>
          <NCheckbox v-model:checked="newShowType">显示分类</NCheckbox>
          <NCheckbox v-model:checked="newShowEmergenry">显示重要程度</NCheckbox>
          <NCheckbox v-model:checked="newShowPriority">显示优先级</NCheckbox>
        </NSpace>
        <NSpace>
          <NCheckbox v-model:checked="newShowBatch">显示批量新建</NCheckbox>
          <NCheckbox v-model:checked="newShowAuthority">显示设置权限</NCheckbox>
          <NCheckbox v-model:checked="newShowData">显示相关数据</NCheckbox>
          <NCheckbox v-model:checked="newShowSddate">显示起止时间</NCheckbox>
          <NCheckbox v-model:checked="newShowTag">显示标签</NCheckbox>
          <NCheckbox v-model:checked="newShowNewtask">显示新建任务</NCheckbox>
          <NCheckbox v-model:checked="newShowAttach">上传附件</NCheckbox>
        </NSpace>
        <NSpace>
          <NCheckbox v-model:checked="newShowComment">开启评论</NCheckbox>
          <NCheckbox v-model:checked="newShowRemind">开启提醒</NCheckbox>
          <NCheckbox v-model:checked="newShowTerm">开启期限</NCheckbox>
          <NCheckbox v-model:checked="newShowTaskType">显示任务类型</NCheckbox>
          <NCheckbox v-model:checked="newShowWorkHours">显示工时</NCheckbox>
          <NCheckbox v-model:checked="newShowTarget">显示目标</NCheckbox>
          <NCheckbox v-model:checked="newShowRemark">显示备注</NCheckbox>
        </NSpace>
        <NSpace>
          <NCheckbox v-model:checked="newShowProject">显示相关项目</NCheckbox>
          <NCheckbox v-model:checked="newShowStage">显示相关阶段</NCheckbox>
          <NCheckbox v-model:checked="newShowFTask">显示父任务</NCheckbox>
          <NCheckbox v-model:checked="newShowList">显示清单</NCheckbox>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 搜索设置 -->
    <NCard title="搜索设置" class="config-card">
      <NSpace vertical>
        <NCheckbox v-model:checked="listShowSearch">显示搜索块</NCheckbox>
        <NSpace>
          <NCheckbox v-model:checked="searchShowKeyword">关键词</NCheckbox>
          <NCheckbox v-model:checked="searchShowTeamworker">人员</NCheckbox>
          <NCheckbox v-model:checked="searchShowDate">时间</NCheckbox>
          <NCheckbox v-model:checked="searchShowType">分类</NCheckbox>
          <NCheckbox v-model:checked="searchShowStatus">状态</NCheckbox>
          <NCheckbox v-model:checked="searchShowEmergenry">重要程度</NCheckbox>
          <NCheckbox v-model:checked="searchShowPriority">优先级</NCheckbox>
        </NSpace>
        <NSpace>
          <NCheckbox v-model:checked="searchShowProject">相关项目</NCheckbox>
          <NCheckbox v-model:checked="searchShowTask">相关任务</NCheckbox>
        </NSpace>
      </NSpace>
    </NCard>

    <!-- 周工作安排表设置 -->
    <NCard title="周工作安排表设置" class="config-card">
      <NCheckbox v-model:checked="searchWeek">显示本周任务</NCheckbox>
    </NCard>

    <!-- 监控设置 -->
    <NCard title="监控设置" class="config-card">
      <div
        v-for="(item, index) in monitors"
        :key="index"
        class="monitor-row"
      >
        <NInput
          :value="item.userNameList"
          readonly
          placeholder="选择监控人员"
          @click="selectMonitor(index, 1)"
        />
        <NInput
          :value="item.onUserNameList"
          readonly
          placeholder="选择被监控人员"
          @click="selectMonitor(index, 0)"
        />
        <NSpace>
          <NIcon name="plus-circle" class="add-icon" @click="addMonitor" aria-hidden="true" />
          <NIcon
            v-if="monitors.length  aria-hidden="true"> 1"
            name="minus-circle"
            class="remove-icon"
            @click="deleteMonitor(index)"
          />
        </NSpace>
      </div>
    </NCard>

    <!-- 保存按钮 -->
    <div class="save-button">
      <NButton type="primary" size="large" :loading="saveLoading" @click="handleSave">
        保存
      </NButton>
    </div>

    <!-- 用户选择器 -->
    <UserSelector ref="userSelectorRef" :limit="userSelectorLimit" @ok="handleUserSelected" />
  </div>
</template>

<style scoped>
.taskmini-configure {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  max-width: 800px;
}

.config-card {
  border-radius: 12px;
}

.config-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 12px;
}

.mode-label {
  width: 80px;
  color: #9b9b9d;
  font-weight: bold;
}

.mode-label.active {
  color: #4790ff;
}

.monitor-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 12px;
}

.monitor-row .n-input {
  flex: 1;
}

.add-icon {
  color: #4790ff;
  font-size: 20px;
  cursor: pointer;
}

.remove-icon {
  color: #ff1011;
  font-size: 20px;
  cursor: pointer;
}

.save-button {
  display: flex;
  justify-content: center;
  margin-top: 24px;
}
</style>
