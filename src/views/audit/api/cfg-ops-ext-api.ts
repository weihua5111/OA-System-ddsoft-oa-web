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
    holidayRemove: (id: string) =>
      via(
        () => demo.holidayRemove(id),
        () => http({ url: `${BASE}/cfg/calendar/holiday/${id}`, method: 'delete' })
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
      ),
    milestoneSave: (cmd: { id?: string; name: string; date: string; description: string; enabled?: boolean }) =>
      via(
        () => demo.milestoneSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/calendar/milestone/save`, method: 'post', data: cmd })
      ),
    milestoneRemove: (id: string) =>
      via(
        () => demo.milestoneRemove(id),
        () => http({ url: `${BASE}/cfg/calendar/milestone/${id}`, method: 'delete' })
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
    templateRemove: (id: string) =>
      via(
        () => demo.templateRemove(id),
        () => http({ url: `${BASE}/cfg/notify/template/${id}`, method: 'delete' })
      ),
    templateToggle: (id: string) =>
      via(
        () => demo.templateToggle(id),
        () => http({ url: `${BASE}/cfg/notify/template/${id}/toggle`, method: 'post' })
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
    subscriptionSave: (cmd: {
      id?: string;
      eventType: string;
      roleName: string;
      channel: NotifyChannel;
      enabled?: boolean;
    }) =>
      via(
        () => demo.subscriptionSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/notify/subscription/save`, method: 'post', data: cmd })
      ),
    subscriptionRemove: (id: string) =>
      via(
        () => demo.subscriptionRemove(id),
        () => http({ url: `${BASE}/cfg/notify/subscription/${id}`, method: 'delete' })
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
    save: (cmd: { id?: string; name: string; cron: string; description: string; ownerName?: string }) =>
      via(
        () => demo.jobSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/job/save`, method: 'post', data: cmd })
      ),
    remove: (id: string) =>
      via(
        () => demo.jobRemove(id),
        () => http({ url: `${BASE}/cfg/job/${id}`, method: 'delete' })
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
    appUpdate: (cmd: { id: string; appName: string; description: string }) =>
      via(
        () => demo.appUpdate(cmd),
        () => http({ url: `${BASE}/cfg/integration/app/update`, method: 'post', data: cmd })
      ),
    appRemove: (id: string) =>
      via(
        () => demo.appRemove(id),
        () => http({ url: `${BASE}/cfg/integration/app/${id}`, method: 'delete' })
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
    webhookSave: (cmd: {
      id?: string;
      name: string;
      appId: string;
      eventType: string;
      url: string;
      enabled?: boolean;
    }) =>
      via(
        () => demo.webhookSave(cmd),
        () => http<string>({ url: `${BASE}/cfg/integration/webhook/save`, method: 'post', data: cmd })
      ),
    webhookRemove: (id: string) =>
      via(
        () => demo.webhookRemove(id),
        () => http({ url: `${BASE}/cfg/integration/webhook/${id}`, method: 'delete' })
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
