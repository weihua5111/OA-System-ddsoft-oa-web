<script setup lang="ts">
/**
 * 考勤日历（结构级 1:1 对齐原型《考勤日历》）
 *
 * 20261027-chenweihua：原型的版面 = 月份标题（居中）+ 右侧「今天 / ‹ / ›」→
 * 周一~周日 七列月历 → 每格里逐条列出当天的打卡记录。
 * 实现在 {@link CrmAttendanceCalendar} 里，本页只负责外壳与页面标题。
 *
 * <p>20261027-chenweihua：**数据来自考勤模块，不是 CRM 模块** ——
 * CRM 契约 §4.5 只覆盖任务 / 日程 / 工作报告，但 oa-service 里本来就有
 * flowengine-attendance-* 这一套（打卡记录 / 考勤统计 / 考勤地点 / 考勤规则），
 * 直接复用它，日历就有真数据了，不用再排一个 BP 包。
 *
 * <p>20261027-chenweihua：考勤模块的打卡记录接口**只返回当前登录人自己的**，
 * 所以这一页展示的是「我的考勤日历」；
 * 「按部门 / 按人员看别人」的考勤统计与移动签到在另两页（考勤统计 / 移动签到）。
 */
import CrmPageShell from '@/views/crms/components/CrmPageShell.vue';
import CrmAttendanceCalendar from '@/views/crms/office/attendance/components/CrmAttendanceCalendar.vue';

defineOptions({ name: 'CrmOfficeAttendance' });
</script>

<template>
  <CrmPageShell title="考勤日历" description="按日历查看每日出勤与请假出差情况">
    <NCard size="small" :bordered="false">
      <CrmAttendanceCalendar />
    </NCard>
  </CrmPageShell>
</template>

<style scoped></style>
