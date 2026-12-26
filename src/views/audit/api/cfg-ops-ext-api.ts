/**
 * 20261225-chenweihua：W11 配置中心 · 日历 / 消息订阅 / 定时任务 / 开放集成数据出口。
 * 演示态走 ../demo/ext/cfg-ops 内存库；后台态走 /audit/v1/cfg/** 接口。
 */
import { AUDIT_BASE as BASE, http, registerNumericKeys, via } from '../http-client';
import * as demo from '../demo/ext/cfg-ops';
import type { PageData } from '../types';
import type {
  DeliveryLog,
  Milestone,
  NotifyChannel,
  NotifyTemplate,
  OpenApp,
  ScheduledJob,
  Subscription,
  Webhook
} from '../demo/ext/cfg-ops';

registerNumericKeys(['days', 'attempts', 'sort']);

export const cfgOpsApi = {
  calendar: {
    holidays: () =>
      via(
        () => demo.holidayList(),
        () => http<demo.Holiday[]>({ url: `${BASE}/cfg/calendar/holidays`, method: 'get' })
      ),
    holidaySave: (cmd: { id?: string; name: string; start: string; end: string }) =>
      via(
        () => demo.holidaySave(cmd),
        () => http({ url: `${BASE}/cfg/calendar/holiday/save`, method: 'post', data: cmd })
      ),
    milestones: () =>
      via(
        () => demo.milestoneList(),
        () => http<Milestone[]>({ url: `${BASE}/cfg/calendar/milestones`, method: 'get' })
      ),
    milestoneToggle: (id: string) =>
      via(
        () => demo.milestoneToggle(id),
        () => http({ url: `${BASE}/cfg/calendar/milestone/${id}/toggle`, method: 'post' })
      )
  },
  notify: {
    templatePage: (params: { channel?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.templatePage(params),
        () => http<PageData<NotifyTemplate>>({ url: `${BASE}/cfg/notify/template/page`, method: 'get', params })
      ),
    templateDetail: (id: string) =>
      via(
        () => demo.templateDetail(id),
        () => http<NotifyTemplate>({ url: `${BASE}/cfg/notify/template/${id}`, method: 'get' })
      ),
    templateSave: (cmd: {
      id?: string;
      scene: string;
      channel: NotifyChannel;
      title: string;
      body: string;
      variables: string[];
    }) =>
      via(
        () => demo.templateSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/notify/template/save`, method: 'post', data: cmd })
      ),
    subscriptions: () =>
      via(
        () => demo.subscriptionList(),
        () => http<Subscription[]>({ url: `${BASE}/cfg/notify/subscription/list`, method: 'get' })
      ),
    subscriptionToggle: (id: string) =>
      via(
        () => demo.subscriptionToggle(id),
        () => http({ url: `${BASE}/cfg/notify/subscription/${id}/toggle`, method: 'post' })
      ),
    send: (id: string) =>
      via(
        () => demo.notifySend(id),
        () =>
          http<{ success: boolean; message: string }>({ url: `${BASE}/cfg/notify/template/${id}/send`, method: 'post' })
      )
  },
  job: {
    page: (params: { status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.jobPage(params),
        () => http<PageData<ScheduledJob>>({ url: `${BASE}/cfg/job/page`, method: 'get', params })
      ),
    toggle: (id: string) =>
      via(
        () => demo.jobToggle(id),
        () => http({ url: `${BASE}/cfg/job/${id}/toggle`, method: 'post' })
      ),
    trigger: (id: string) =>
      via(
        () => demo.jobTrigger(id),
        () => http<{ success: boolean; message: string }>({ url: `${BASE}/cfg/job/${id}/trigger`, method: 'post' })
      ),
    logs: (jobId?: string) =>
      via(
        () => demo.jobLogList(jobId),
        () => http<demo.JobLog[]>({ url: `${BASE}/cfg/job/logs`, method: 'get', params: { jobId } })
      )
  },
  integration: {
    apps: () =>
      via(
        () => demo.appList(),
        () => http<OpenApp[]>({ url: `${BASE}/cfg/integration/app/list`, method: 'get' })
      ),
    appCreate: (cmd: { appName: string; description: string }) =>
      via(
        () => demo.appCreate(cmd),
        () => http<string>({ url: `${BASE}/cfg/integration/app/create`, method: 'post', data: cmd })
      ),
    appToggle: (id: string) =>
      via(
        () => demo.appToggle(id),
        () => http({ url: `${BASE}/cfg/integration/app/${id}/toggle`, method: 'post' })
      ),
    webhooks: () =>
      via(
        () => demo.webhookList(),
        () => http<Webhook[]>({ url: `${BASE}/cfg/integration/webhook/list`, method: 'get' })
      ),
    webhookToggle: (id: string) =>
      via(
        () => demo.webhookToggle(id),
        () => http({ url: `${BASE}/cfg/integration/webhook/${id}/toggle`, method: 'post' })
      ),
    deliveryPage: (params: { status?: string; keyword?: string; pageNum?: number; pageSize?: number }) =>
      via(
        () => demo.deliveryPage(params),
        () => http<PageData<DeliveryLog>>({ url: `${BASE}/cfg/integration/delivery/page`, method: 'get', params })
      ),
    deliveryReplay: (id: string) =>
      via(
        () => demo.deliveryReplay(id),
        () =>
          http<{ success: boolean; message: string }>({
            url: `${BASE}/cfg/integration/delivery/${id}/replay`,
            method: 'post'
          })
      )
  }
};

export default cfgOpsApi;
