/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/tslint */
// @ts-nocheck
/**
 * 自定义 ContextPad：把"Append task"改为"Append user task"
 *
 * 原理：
 * bpmn-js 内核的 ContextPadProvider（context-pad/ContextPadProvider.js 第 438-442 行）
 * 把 append.append-task 绑定到 bpmn:Task（自动任务）。
 * 这里通过 monkey-patch 劫持 contextPad.getEntries()，在返回前把该项替换为 UserTask。
 */

import { add as addTranslation } from './custom-translate';

// 翻译：把默认的 "Append task" 改为 "Append user task"
addTranslation({
  'Append task': 'Append user task'
});

// ============ Monkey-patch contextPad ============

/**
 * 劫持 contextPad.getEntries，替换 append.append-task
 */
function patchContextPad(contextPad, injector, autoPlace, translate) {
  // 防止重复 patch
  if ((contextPad as any).__patched) return;
  (contextPad as any).__patched = true;

  const baseGetEntries = contextPad.getEntries.bind(contextPad);
  const elementFactory = injector.get('elementFactory');

  contextPad.getEntries = function(element) {
    const entries = baseGetEntries(element);

    // 替换 append.append-task：用 UserTask 替换默认的 Task
    if (entries['append.append-task']) {
      entries['append.append-task'] = {
        group: 'model',
        className: 'bpmn-icon-user-task',
        title: translate('Append user task'),
        action: {
          click: function(event, target) {
            // 创建 UserTask 节点
            const shape = elementFactory.createShape({
              type: 'bpmn:UserTask'
            });
            // 用 autoPlace 定位并连线（内核自动创建 SequenceFlow）
            autoPlace.append(target, shape);
          },
          dragstart: function(event, target) {
            const shape = elementFactory.createShape({
              type: 'bpmn:UserTask'
            });
            // 传入 { source: target } 让 create 模块自动生成连线
            injector.get('create').start(event, shape, { source: target });
          }
        }
      };
    }

    return entries;
  };
}

// 自定义模块
export default {
  __init__: ['patchContextPadOnReady'],
  patchContextPadOnReady: [
    'type',
    function(contextPad, injector, autoPlace, translate) {
      // bpmn-js 初始化在 nextTick 后完成，延迟确保 providers 已注册
      setTimeout(() => {
        patchContextPad(contextPad, injector, autoPlace, translate);
      }, 100);
    }
  ]
};
