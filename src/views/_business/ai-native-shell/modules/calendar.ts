import type { ModuleAiNativeConfig } from '../moduleEntry';

/**
 * 日历（/rili-calendar）AI 原生语义入口配置（20261226-chenweihua）。
 * 读动作 calendar.event.list 已接入 Action Gateway 只读扩展（委派 OaCalendarAppService.listEvents），
 * 写动作复用既有 calendar.event.create（L2 需确认）。
 */
export const calendarAiNativeConfig: ModuleAiNativeConfig = {
  moduleId: 'rili-calendar',
  uiSchemaId: 'rili-calendar',
  featureId: 'CALENDAR-RILI',
  title: '日历',
  classicRoute: '/rili-calendar',
  classicComponent: 'src/views/_business/rili-calendar/index.vue',
  routePrefixes: ['/rili-calendar'],
  intents: [
    {
      id: 'calendar-event-list',
      label: '查询我的日程',
      utterance: '查询我的日程安排',
      keywords: ['我的日程', '日历事件', '日程列表', '查日程'],
      action: 'calendar.event.list',
      description: '按日期窗口查询当前用户日程（含协同人日程与重复事件展开，与经典日历同口径）。',
      riskLevel: 0,
      inputs: [
        { name: 'startDate', label: '起始日期', placeholder: 'yyyy-MM-dd，可空（默认本月）' },
        { name: 'endDate', label: '结束日期', placeholder: 'yyyy-MM-dd，可空' },
        { name: 'limit', label: '最多返回条数', numeric: true, placeholder: '1~30，默认 10' }
      ],
      resultHint: 'list',
      resultColumns: ['title', 'startTime', 'endTime', 'location']
    },
    {
      id: 'calendar-event-create',
      label: '新建日程',
      utterance: '新建一个日程',
      keywords: ['新建日程', '创建日程', '添加日程', '安排会议'],
      action: 'calendar.event.create',
      description: '创建个人日程（L2 写操作，提交后由网关生成确认单）。',
      riskLevel: 2,
      inputs: [
        { name: 'title', label: '日程标题', required: true, placeholder: '不超过 200 字' },
        { name: 'startTime', label: '开始时间', required: true, placeholder: 'yyyy-MM-dd HH:mm' },
        { name: 'endTime', label: '结束时间', placeholder: 'yyyy-MM-dd HH:mm，可空' },
        { name: 'location', label: '地点', placeholder: '可空' },
        { name: 'content', label: '日程内容', placeholder: '可空' }
      ],
      resultHint: 'detail'
    }
  ]
};
