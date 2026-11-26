import type { RouteMeta } from 'vue-router';
import ElegantVueRouter from '@elegant-router/vue/vite';
import type { RouteKey } from '@elegant-router/types';
// 20260903-陈伟华-@elegant-router/core ValidateGlob 输出 'contains uppercase letters' info 未被 log 包裹，patch stdout 屏蔽该子串。
{
  const origWrite = process.stdout.write.bind(process.stdout);
  process.stdout.write = function p(c: any, e?: any, cb?: any) {
    const s = typeof c === 'string' ? c : Buffer.isBuffer(c) ? c.toString('utf8') : '';
    if (s && s.includes('contains uppercase letters')) {
      if (typeof e === 'function') e();
      else if (typeof cb === 'function') cb();
      return true;
    }
    return origWrite(c, e, cb);
  } as typeof process.stdout.write;
}

export function setupElegantRouter() {
  return ElegantVueRouter({
    layouts: {
      base: 'src/layouts/base-layout/index.vue',
      blank: 'src/layouts/blank-layout/index.vue'
    },
    // 20260327-陈伟华-排除 design/views 目录，设计器使用独立的 customRoutes 机制
    pageExcludePatterns: ['**/components/**', '**/design/**', '**/design-entry/**'],
    log: false,
    customRoutes: {
      /**
       * 20261022-mavis：补齐「src/views 扫不到、只能手工登记」的自定义路由。
       *
       * 背景：生成器只把这里的 names 写进 elegant-router.d.ts 的 CustomRouteKey 联合，
       * 之前只注册了 3 个名字，于是 routes/index.ts 与 builtin.ts 里手工登记的 300+ 条路由
       * 全部报 TS2322「不在联合类型内」。生成器会对已被扫描到的路由自行去重
       * （filter(!scanned.has(name))），所以这里只列扫不到的那批，多列无益、不会删路由。
       *
       * 注意：名字每段会被 toLocaleLowerCase() 处理，含大写的条目
       * （project_ByTheNews 等）匹配不上，属生成器既有行为，未在此处特殊处理。
       */
      names: [
        'exception_403',
        'exception_404',
        'exception_500',
        'address_book',
        'answer_admin',
        'answer_ask',
        'answer_detail',
        'answer_my',
        'attendance',
        'attendance_checkin',
        'attendance_group',
        'attendance_location',
        'attendance_records',
        'attendance_rule',
        'avue-config-editor',
        'business_portfolio',
        'business_special',
        'community_contract',
        'community_index',
        'community_notes',
        'community_notes_index',
        'community_vote',
        'community_vote_create',
        'community_vote_data',
        'community_vote_detail',
        'community_vote_edit',
        'community_vote_participation',
        'community_vote_preview',
        'community_weibo',
        'community_weibo_index',
        'design',
        'design-editor',
        'design-editor-project',
        'design-preview',
        'design-preview-id',
        'design_401',
        'design_404',
        'design_editor',
        'design_editor_project',
        'design_favorites',
        'design_github',
        'design_home',
        'design_preview',
        'design_search',
        'design_template',
        'design_template_detail',
        'design_user_template',
        'form-create',
        'form-create-designer',
        'grid_design',
        'icon_management',
        'info_article_editor_id',
        'legacy-dangzheng',
        'legacy-info-special-detail',
        'legacy-twoinfo-special-detail',
        'library_add',
        'library_detail',
        'library_ebook',
        'library_ebook_reader',
        'library_index',
        'library_list',
        'library_search',
        'monitor_alert',
        'monitor_dashboard',
        'monitor_flowengine',
        'monitor_scheduler',
        'monitor_system_compare',
        'monitor_thread',
        'oa_contract',
        'oa_contract_add',
        'oa_contract_detail',
        'oa_contract_home',
        'oa_contract_list',
        'oa_contract_plan',
        'oa_task',
        'oa_task_detail',
        'oa_task_history',
        'oa_task_index',
        'oa_task_report',
        'oa_task_report_detail',
        'okr_checkin_calendar',
        'okr_key_result',
        'okr_key_result_detail',
        'okr_objective_detail',
        'onlineform_list',
        'personnel_archives',
        'personnel_contract',
        'personnel_index',
        'personnel_wages',
        'platform-management',
        'platform_add',
        'platform_detail',
        'platform_edit',
        'platform_list',
        'portal_carousel_blank',
        'price_detail',
        'price_index',
        'price_order',
        'price_trading',
        'product_index',
        'project-detail-v2',
        'project_ByTheNews',
        'project_ByTheNewsTwo',
        'project_MissionProfile',
        'project_account',
        'project_bi',
        'project_calendar',
        'project_carouse',
        'project_carouseApp',
        'project_chart',
        'project_checkingIn',
        'project_comment',
        'project_conference',
        'project_config',
        'project_dcHome',
        'project_detail',
        'project_dutyManagement',
        'project_dynamicState',
        'project_gantt',
        'project_index',
        'project_kanban',
        'project_learning',
        'project_list',
        'project_management',
        'project_management_detail',
        'project_management_task',
        'project_meal',
        'project_mealAllTable',
        'project_mealConfigure',
        'project_mealUserTable',
        'project_members',
        'project_personalDetails',
        'project_publishArticle',
        'project_quickApplications',
        'project_redisCache',
        'project_slideshow',
        'project_statistical',
        'project_stepForm',
        'project_steps',
        'project_suspension',
        'project_taskTime',
        'project_wages',
        'project_workspace',
        'recruit_apply',
        'recruit_detail',
        'recruit_index',
        'route_alias_app_classify',
        'route_alias_app_classify_detail',
        'route_alias_file_library_detail',
        'route_alias_meeting_add',
        'route_alias_meeting_detail',
        'route_alias_meeting_minutes',
        'route_alias_meeting_room',
        'route_alias_meeting_signup',
        'route_alias_monitor_flowengine_monitor',
        'route_alias_oa_taskdetail',
        'route_alias_oa_taskhistory',
        'route_alias_oa_taskreport',
        'route_alias_oa_taskreportdetail',
        'route_alias_project_detail',
        'route_alias_project_task',
        'route_alias_views_calendar',
        'route_alias_views_kanban',
        'route_alias_views_list',
        'service-management',
        'service_add',
        'service_detail',
        'service_edit',
        'service_list',
        'svc-app-admin',
        'svc-backup',
        'svc-basic',
        'svc-basic-copy',
        'svc-bidding',
        'svc-classify',
        'svc-config',
        'svc-dept',
        'svc-dict',
        'svc-formdesign',
        'svc-menu',
        'svc-monitor-heap',
        'svc-monitor-operlog',
        'svc-monitor-performance',
        'svc-monitor-redis-cache',
        'svc-monitor-redis-console',
        'svc-monitor-resource-leak',
        'svc-monitor-thread',
        'svc-monitor-websocket',
        'svc-post',
        'svc-role',
        'svc-user',
        'svc-workflow-definition',
        'system-role',
        'system-user',
        'system-user-level',
        'teable_embed',
        'teable_form',
        'teable_workspace',
        'theme_configuration',
        'tools_dictionary',
        'tools_watermark',
        'wecom-edit',
        'wecom-hall',
        'wecom-hall-id',
        'wecom-services',
        'wecom-training',
        'wecom-workbench',
        'wiki_add',
        'wiki_detail',
        'wiki_index',
        'workai',
        'workflow-form-detail',
        'workflow_approval',
        'workflow_approval_detail',
        'workflow_approval_record',
        'workflow_bpmn_editor',
        'workflow_category',
        'workflow_definition',
        'workflow_external',
        'workflow_freeflow',
        'workflow_freeflow_all_list',
        'workflow_freeflow_allocation',
        'workflow_freeflow_app_page',
        'workflow_freeflow_application_page',
        'workflow_freeflow_professional',
        'workflow_freeflow_quick',
        'workflow_guide_config',
        'workflow_ledger',
        'workflow_process_instance_start',
        'workflow_property_settings',
        'workflow_start',
        'workflow_task',
        'workflow_taskmini',
        'workflow_taskmini_configure'
      ]
    },
    routePathTransformer(routeName, routePath) {
      const key = routeName as RouteKey;

      if (key === 'login') {
        const modules: UnionKey.LoginModule[] = ['pwd-login', 'code-login', 'register', 'reset-pwd', 'bind-wechat'];

        const moduleReg = modules.join('|');

        return `/login/:module(${moduleReg})?`;
      }

      // 20240710-把流程表单详情路由改成 /workflow/form/:instanceId/:definitionId（兼容发起后的路径参数跳转）
      if (key === 'workflow_workflow_form') {
        return '/workflow/form/:instanceId/:definitionId';
      }

      return routePath;
    },
    onRouteMetaGen(routeName) {
      const key = routeName as RouteKey;

      const constantRoutes: RouteKey[] = ['login', '403', '404', '500'];

      const meta: any = {
        title: key,
        i18nKey: `route.${key}` as App.I18n.I18nKey
      };

      if (constantRoutes.includes(key as RouteKey)) {
        meta.constant = true;
      }

      return meta;
    }
  });
}
