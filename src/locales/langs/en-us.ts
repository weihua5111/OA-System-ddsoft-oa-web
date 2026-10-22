const local: App.I18n.Schema = {
  system: {
    title: 'ComprehensiveSystem',
    updateTitle: 'System Version Update Notification',
    updateContent: 'A new version of the system has been detected. Do you want to refresh the page immediately?',
    updateConfirm: 'Refresh immediately',
    updateCancel: 'Later'
  },
  common: {
    action: 'Action',
    add: 'Add',
    addSuccess: 'Add Success',
    backToHome: 'Back to home',
    accessSystem: 'Access System',
    batchDelete: 'Batch Delete',
    import: 'Import',
    export: 'Export',
    importSuccess: 'Import Success',
    importFail: 'Import Fail',
    importTemplate: 'Import Template',
    importResult: 'Import Result',
    downloadTemplate: 'Download Template',
    importEnd: '',
    importFormat: 'and the format is',
    importTip: 'Please upload a file no larger than',
    importSize: 'Please upload a file no larger than',
    exportSuccess: 'Export Success',
    exportFail: 'Export Fail',
    updateExisting: 'Whether to update the existing user data',
    cancel: 'Cancel',
    close: 'Close',
    check: 'Check',
    expandColumn: 'Expand Column',
    columnSetting: 'Column Setting',
    config: 'Config',
    login: 'Login',
    confirm: 'Confirm',
    save: 'Save',
    delete: 'Delete',
    deleteSuccess: 'Delete Success',
    confirmDelete: 'Are you sure you want to delete?',
    edit: 'Edit',
    download: 'Download',
    warning: 'Warning',
    error: 'Error',
    index: 'Index',
    keywordSearch: 'Please enter keyword',
    logout: 'Logout',
    logoutConfirm: 'Are you sure you want to log out?',
    lookForward: 'Coming soon',
    modify: 'Modify',
    modifySuccess: 'Modify Success',
    noData: 'No Data',
    operate: 'Operate',
    pleaseCheckValue: 'Please check whether the value is valid',
    refresh: 'Refresh',
    reset: 'Reset',
    search: 'Search',
    switch: 'Switch',
    tip: 'Tip',
    trigger: 'Trigger',
    update: 'Update',
    saveSuccess: 'Save Success',
    updateSuccess: 'Update Success',
    noChange: 'No actions were taken',
    userCenter: 'User Center',
    yesOrNo: {
      yes: 'Yes',
      no: 'No'
    },
    second: 'Second',
    selected: 'selected',
    anyRecords: 'records',
    clear: 'Clear',
    noSelectRecord: 'No Records Selected',
    selectDepartment: 'Department List',
    add: 'Add',
    edit: 'Edit',
    contact: 'Contact',
    position_info: 'Position Info',
    user_role: 'User Role',
    company: 'Company',
    userDetail: 'User Detail',
    /** Icon button aria labels */
    ariaLabel: {
      close: 'Close',
      delete: 'Delete',
      edit: 'Edit',
      save: 'Save',
      refresh: 'Refresh',
      search: 'Search',
      add: 'Add',
      upload: 'Upload',
      download: 'Download',
      export: 'Export',
      import: 'Import',
      copy: 'Copy',
      settings: 'Settings',
      more: 'More',
      expand: 'Expand',
      collapse: 'Collapse',
      prev: 'Previous',
      next: 'Next',
      confirm: 'Confirm',
      cancel: 'Cancel',
      back: 'Back',
      filter: 'Filter',
      fullscreen: 'Fullscreen',
      help: 'Help',
      menu: 'Menu',
      notification: 'Notification',
      star: 'Favorite',
      share: 'Share',
      print: 'Print',
      reset: 'Reset'
    }
  },
  request: {
    logout: 'Logout user after request failed',
    logoutMsg: 'User status is invalid, please log in again',
    logoutWithModal: 'Pop up modal after request failed and then log out user',
    logoutWithModalMsg: 'User status is invalid, please log in again',
    refreshToken: 'The requested token has expired, refresh the token',
    tokenExpired: 'The requested token has expired'
  },
  theme: {
    themeDrawerTitle: 'Theme Configuration',
    tabs: {
      appearance: 'Appearance',
      layout: 'Layout',
      general: 'General',
      preset: 'Preset'
    },
    appearance: {
      themeSchema: {
        title: 'Theme Schema',
        light: 'Light',
        dark: 'Dark',
        auto: 'Follow System'
      },
      grayscale: 'Grayscale',
      colourWeakness: 'Colour Weakness',
      themeColor: {
        title: 'Theme Color',
        primary: 'Primary',
        info: 'Info',
        success: 'Success',
        warning: 'Warning',
        error: 'Error',
        followPrimary: 'Follow Primary'
      },
      themeRadius: {
        title: 'Theme Radius'
      },
      recommendColor: 'Apply Recommended Color Algorithm',
      recommendColorDesc: 'The recommended color algorithm refers to',
      preset: {
        title: 'Theme Presets',
        apply: 'Apply',
        applySuccess: 'Preset applied successfully',
        default: {
          name: 'Default Preset',
          desc: 'Default theme preset with balanced settings'
        },
        soybean: {
          name: 'Soybean',
          desc: 'Default theme preset of SoybeanAdmin'
        },
        dark: {
          name: 'Dark Preset',
          desc: 'Dark theme preset for night time usage'
        },
        compact: {
          name: 'Compact Preset',
          desc: 'Compact layout preset for small screens'
        },
        azir: {
          name: "Azir's Preset",
          desc: 'It is a cold and elegant preset that Azir likes'
        },
        refactoringui: {
          name: 'Refactoring UI',
          desc: "Modern theme based on Adam Wathan's design system — balanced typography, intentional color, functional shadows, and deliberate hierarchy"
        },
        glassmorphism: {
          name: 'Glassmorphism',
          desc: 'Glassmorphism UI — frosted glass blur, translucent surfaces, gradient backgrounds, light/dark themes with auto fallback'
        },
        editorial: {
          name: 'Editorial',
          desc: 'A warm editorial-magazine theme — ivory canvas, terracotta accent, refined typography and soft layered shadows, evoking a print-like atmosphere'
        },
        verdant: {
          name: 'Verdant Forest',
          desc: 'An immersive dark forest theme — deep evergreen surfaces, warm amber accents and organic mossy shadows, a calm grounded atmosphere for focused nighttime work'
        }
      }
    },
    layout: {
      layoutMode: {
        title: 'Layout Mode',
        vertical: 'Vertical Mode',
        horizontal: 'Horizontal Mode',
        'vertical-mix': 'Vertical Mix Mode',
        'vertical-hybrid-header-first': 'Left Hybrid Header-First',
        'top-hybrid-sidebar-first': 'Top-Hybrid Sidebar-First',
        'top-hybrid-header-first': 'Top-Hybrid Header-First',
        vertical_detail: 'Vertical menu layout, with the menu on the left and content on the right.',
        'vertical-mix_detail':
          'Vertical mix-menu layout, with the primary menu on the dark left side and the secondary menu on the lighter left side.',
        'vertical-hybrid-header-first_detail':
          'Left hybrid layout, with the primary menu at the top, the secondary menu on the dark left side, and the tertiary menu on the lighter left side.',
        horizontal_detail: 'Horizontal menu layout, with the menu at the top and content below.',
        'top-hybrid-sidebar-first_detail':
          'Top hybrid layout, with the primary menu on the left and the secondary menu at the top.',
        'top-hybrid-header-first_detail':
          'Top hybrid layout, with the primary menu at the top and the secondary menu on the left.'
      },
      tab: {
        title: 'Tab Settings',
        visible: 'Tab Visible',
        cache: 'Tag Bar Info Cache',
        cacheTip: 'One-click to open/close global keepalive',
        height: 'Tab Height',
        mode: {
          title: 'Tab Mode',
          slider: 'Slider',
          chrome: 'Chrome',
          button: 'Button'
        },
        closeByMiddleClick: 'Close Tab by Middle Click',
        closeByMiddleClickTip: 'Enable closing tabs by clicking with the middle mouse button'
      },
      header: {
        title: 'Header Settings',
        height: 'Header Height',
        breadcrumb: {
          visible: 'Breadcrumb Visible',
          showIcon: 'Breadcrumb Icon Visible'
        }
      },
      sider: {
        title: 'Sider Settings',
        inverted: 'Dark Sider',
        width: 'Sider Width',
        collapsedWidth: 'Sider Collapsed Width',
        mixWidth: 'Mix Sider Width',
        mixCollapsedWidth: 'Mix Sider Collapse Width',
        mixChildMenuWidth: 'Mix Child Menu Width',
        autoSelectFirstMenu: 'Auto Select First Submenu',
        autoSelectFirstMenuTip:
          'When a first-level menu is clicked, the first submenu is automatically selected and navigated to the deepest level'
      },
      footer: {
        title: 'Footer Settings',
        visible: 'Footer Visible',
        fixed: 'Fixed Footer',
        height: 'Footer Height',
        right: 'Right Footer'
      },
      content: {
        title: 'Content Area Settings',
        scrollMode: {
          title: 'Scroll Mode',
          tip: 'The theme scroll only scrolls the main part, the outer scroll can carry the header and footer together',
          wrapper: 'Wrapper',
          content: 'Content'
        },
        page: {
          animate: 'Page Animate',
          mode: {
            title: 'Page Animate Mode',
            fade: 'Fade',
            'fade-slide': 'Slide',
            'fade-bottom': 'Fade Zoom',
            'fade-scale': 'Fade Scale',
            'zoom-fade': 'Zoom Fade',
            'zoom-out': 'Zoom Out',
            none: 'None'
          }
        },
        fixedHeaderAndTab: 'Fixed Header And Tab'
      }
    },
    general: {
      title: 'General Settings',
      fontSize: {
        title: 'Font Size Settings',
        base: 'Base Font Size',
        header: 'Header Font Size',
        sider: 'Menu Font Size',
        tab: 'Tab Font Size',
        content: 'Content Font Size',
        menuTextColor: 'Menu Text Color',
        activeTextColor: 'Menu Active Text Color',
        activeBgColor: 'Menu Active Background Color'
      },
      menuHeight: {
        title: 'Menu Height',
        item: 'Menu Item Height'
      },
      gradientEditor: {
        startColor: 'Start Color',
        endColor: 'End Color',
        direction: 'Gradient Direction',
        angle: 'Gradient Angle (°)',
        custom: 'Custom',
        dirOptions: {
          bottom: 'To Bottom',
          top: 'To Top',
          right: 'To Right',
          left: 'To Left',
          bottomRight: 'To Bottom Right',
          bottomLeft: 'To Bottom Left',
          topRight: 'To Top Right',
          topLeft: 'To Top Left'
        }
      },
      background: {
        title: 'Global Background',
        type: 'Background Type',
        color: 'Background Color',
        gradient: 'Background Gradient',
        imageUrl: 'Image URL',
        repeat: 'Image Repeat',
        size: 'Image Size',
        upload: 'Upload Image',
        uploadBtn: 'Upload Background',
        typeNone: 'None',
        typeColor: 'Solid Color',
        typeGradient: 'Gradient',
        typeImage: 'Image',
        repeatNo: 'No Repeat',
        repeatYes: 'Repeat',
        repeatX: 'Repeat X',
        repeatY: 'Repeat Y',
        sizeCover: 'Cover',
        sizeContain: 'Contain',
        sizeAuto: 'Auto'
      },
      menuBackground: {
        title: 'Menu Background',
        type: 'Background Type',
        color: 'Background Color',
        gradient: 'Background Gradient',
        imageUrl: 'Image URL',
        repeat: 'Image Repeat',
        size: 'Image Size',
        upload: 'Upload Image',
        uploadBtn: 'Upload Menu Background',
        typeNone: 'None',
        typeColor: 'Solid Color',
        typeGradient: 'Gradient',
        typeImage: 'Image',
        repeatNo: 'No Repeat',
        repeatYes: 'Repeat',
        repeatX: 'Repeat X',
        repeatY: 'Repeat Y',
        sizeCover: 'Cover',
        sizeContain: 'Contain',
        sizeAuto: 'Auto'
      },
      menuSettings: {
        title: 'Menu Settings',
        siderWidth: 'Menu Width',
        collapsedWidth: 'Collapsed Menu Width',
        iconSize: 'Menu Icon Size'
      },
      watermark: {
        title: 'Watermark Settings',
        visible: 'Watermark Full Screen Visible',
        text: 'Custom Watermark Text',
        enableUserName: 'Enable User Name Watermark',
        enableTime: 'Show Current Time',
        timeFormat: 'Time Format'
      },
      multilingual: {
        title: 'Multilingual Settings',
        visible: 'Display multilingual button'
      },
      globalSearch: {
        title: 'Global Search Settings',
        visible: 'Display GlobalSearch button'
      }
    },
    configOperation: {
      copyConfig: 'Copy Config',
      copySuccessMsg: 'Copy Success, Please replace the variable "themeSettings" in "src/theme/settings.ts"',
      resetConfig: 'Reset Config',
      resetSuccessMsg: 'Reset Success'
    },
    tablePropsTitle: 'Table Props',
    table: {
      size: {
        title: 'Table Size',
        small: 'Small',
        medium: 'Medium',
        large: 'Large'
      },
      bordered: 'Bordered',
      bottomBordered: 'Bottom Bordered',
      singleColumn: 'Single Column',
      singleLine: 'Single Line',
      striped: 'Striped'
    }
  },
  route: {
    login: 'Login',
    403: 'No Permission',
    404: 'Page Not Found',
    500: 'Server Error',
    'iframe-page': 'Iframe',
    home: 'Home',
    system: 'System Management',
    system_user: 'User Management',
    system_role: 'Role Management',
    system_menu: 'Menu Management',
    system_dept: 'Dept Management',
    system_post: 'Post Management',
    system_dict: 'Dict Management',
    system_config: 'Config Management',
    system_notice: 'Notice Management',
    system_oss: 'File Management',
    'system_oss-config': 'OSS Config',
    system_client: 'Client Management',
    system_tenant: 'Tenant Management',
    'system_tenant-package': 'Tenant Package Management',
    monitor: 'Monitor',
    monitor_logininfor: 'Login Log',
    monitor_operlog: 'Operate Log',
    monitor_cache: 'Cache Monitor',
    monitor_online: 'Online User',
    'user-center': 'User Center',
    'social-callback': 'Social Callback',
    demo: 'Demo',
    demo_demo: 'Demo Table',
    'demo_glassmorphism-demo': 'Glassmorphism Demo',
    demo_tree: 'Demo Tree',
    exception: 'Exception',
    exception_403: '403',
    exception_404: '404',
    exception_500: '500',
    tool: 'System Tools',
    tool_gen: 'Code Generation',
    about: 'About',
    reservation: 'Reservation',
    reservation_book: 'Book',
    reservation_registration: 'Registration',
    reservation_recurring: 'Recurring',
    reservation_my: 'My Bookings',
    reservation_detail: 'Booking Detail',
    'reservation_order-detail': 'Order Detail',
    reservation_review: 'Review',
    reservation_knowledge: 'Knowledge Base',
    'reservation_visitor-pass': 'Visitor Pass',
    'reservation_external-login': 'External Login',
    reservation_provider: 'Provider Desk',
    reservation_execute: 'Execute',
    reservation_workbench: 'Dispatch Desk',
    'reservation_grab-pool': 'Grab Pool',
    'reservation_access-verify': 'Access Verify',
    'reservation_queue-screen': 'Queue Screen',
    'reservation_bi-screen': 'Reservation BI',
    reservation_admin: 'Reservation Admin',
    reservation_admin_sla: 'SLA Rules',
    'reservation_admin_prio-rule': 'Priority Rules',
    reservation_admin_asset: 'Assets',
    'reservation_admin_fault-code': 'Fault Codes',
    reservation_admin_form: 'Form Config',
    reservation_admin_service: 'Service Catalog',
    'reservation_admin_service-area': 'Service Areas',
    reservation_admin_slot: 'Slot Schedule',
    reservation_admin_portal: 'Portal Config',
    'reservation_admin_portal-copy': 'Portal Copy',
    reservation_admin_ledger: 'Ledgers',
    reservation_admin_stat: 'Statistics',
    'reservation_admin_bi-panel': 'BI Panels',
    reservation_admin_scene: 'Scenes',
    reservation_admin_resource: 'Resources',
    reservation_admin_part: 'Parts',
    reservation_admin_catalog: 'Catalog',
    'reservation_admin_maint-plan': 'Maint Plans',
    'reservation_admin_dispatch-rule': 'Dispatch Rules',
    'reservation_admin_pay-channel': 'Payment Channels',
    portal_rsvp: 'Service Portal',

    // 20260424-Added missing route translations
    project: 'Project Management',
    project_project_list: 'Project List',
    project_project_projectmanagement: 'Project Management',
    project_project_config: 'Project Config',
    project_project_workspace: 'Workspace',
    project_panel_table: 'Home Template List',
    question: 'Questionnaire',
    question_question: 'Questionnaire Management',
    questionnaire: 'Questionnaire',
    questionnaire_questionnaire: 'Questionnaire Management',
    recruit: 'Recruitment',
    recruit_recruit: 'Recruitment Management',
    role: 'Role Management',
    role_role: 'Role Management',
    session: 'Session Management',
    session_session: 'Session Management',
    specialsystem: 'Special System',
    specialsystem_specialsystem: 'Special System',
    'system-compare': 'System Compare',
    tools: 'System Tools',
    tools_tools: 'System Tools',
    tools_tools_dictionary: 'Dictionary Management',
    wiki: 'Knowledge Base',
    wiki_wiki: 'Knowledge Base',
    // 20260425-Added CRM route translations
    crm: 'CRM Management',
    crm_advanced: 'Advanced',
    crm_contact: 'Contacts',
    crm_contract: 'Contracts',
    crm_dashboard: 'CRM Dashboard',
    crm_detail: 'Customer Detail',
    crm_followup: 'Follow-ups',
    crm_invoice: 'Invoices',
    crm_lead: 'Leads',
    crm_list: 'Customers',
    crm_marketing: 'Marketing',
    crm_opportunity: 'Opportunities',
    crm_order: 'Orders',
    crm_payment: 'Payments',
    crm_product: 'Products',
    crm_project: 'Projects',
    crm_public_pool: 'Public Pool',
    crm_purchase: 'Purchases',
    crm_quote: 'Quotes',
    crm_receive: 'Receivables',
    crm_service: 'Service',
    crm_statistics: 'Statistics',
    crm_task: 'Tasks',
    crm_work_order: 'Work Orders',
    // 20260425-Added other missing route translations
    'app-admin': 'App Management',
    'app-classify-business-type': 'Business Type Management',
    'system-design': 'System Design',
    onlineform: 'Online Form',
    onlineform_list: 'Form List',
    onlineform_edit: 'Edit Form',
    onlineform_shared: 'Shared Form',
    'user-center': 'User Center',
    'service-management': 'Service Management',
    service_list: 'Service List',
    service_add: 'Add Service',
    'platform-management': 'Platform Management',
    platform_list: 'Platform List',
    // Workflow
    workflow: 'Workflow',
    workflow_task: 'Tasks',
    workflow_start: 'Start Process',
    workflow_definition: 'Process Definition',
    workflow_category: 'Process Category',
    workflow_monitor: 'Process Monitor',
    workflow_ledger: 'Ledger',
    workflow_property_settings: 'Property Settings',
    workflow_guide_config: 'Guide Config',
    workflow_bpmn_editor: 'BPMN Editor',
    workflow_form: 'Form Management',
    workflow_external: 'External Process',
    workflow_freeflow: 'Free Flow',
    workflow_freeflow_app_page: 'App Page',
    workflow_freeflow_application_page: 'Application Page',
    workflow_freeflow_all_list: 'All List',
    workflow_freeflow_professional: 'Professional',
    workflow_freeflow_quick: 'Quick',
    workflow_freeflow_allocation: 'Allocation',
    workflow_taskmini: 'Task Widget',
    workflow_taskmini_configure: 'Configure',
    workflow_form_designer: 'Form Designer',
    workflow_form_designer_list: 'Form List',
    workflow_form_designer_edit: 'Edit Form',
    workflow_form_designer_preview: 'Preview',
    workflow_approval: 'Approval',
    workflow_approval_detail: 'Approval Detail',
    workflow_approval_record: 'Approval Record',
    // OA Task
    oa_task: 'OA Task',
    oa_task_index: 'Task Center',
    oa_task_detail: 'Task Detail',
    oa_task_report: 'Task Report',
    oa_task_report_detail: 'Report Detail',
    oa_task_history: 'Task History',
    // Community Contract
    community_contract: 'Community Contract',
    community_contract_home: 'Home',
    community_contract_index: 'Contract List',
    community_contract_detail: 'Contract Detail',
    community_contract_add: 'Add Contract',
    community_contract_edit: 'Edit Contract',
    community_weibo: 'Weibo',
    community_weibo_index: 'Weibo List',
    community_notes: 'Notes',
    community_notes_index: 'Notes List',
    // Project
    project: 'Project',
    project_index: 'Overview',
    project_kanban: 'Kanban',
    project_project_kanban: 'Kanban',
    project_gantt: 'Gantt',
    project_calendar: 'Calendar',
    project_workspace: 'Workspace',
    project_list: 'Project List',
    project_config: 'Project Config',
    project_management: 'Project Mgmt',
    project_management_detail: 'Project Detail',
    project_management_task: 'Project Tasks',
    project_detail: 'Project Detail',
    project_bi: 'Project BI',
    project_members: 'Members',
    project_account: 'Account',
    project_conference: 'Conference',
    project_stepForm: 'Step Form',
    project_personalDetails: 'Personal Details',
    project_dynamicState: 'Activity',
    project_publishArticle: 'Publish',
    project_taskTime: 'Task Time',
    project_chart: 'Chart',
    project_statistical: 'Statistics',
    project_redisCache: 'Cache',
    project_meal: 'Meal',
    project_mealConfigure: 'Meal Config',
    project_mealAllTable: 'All Tables',
    project_mealUserTable: 'User Tables',
    project_wages: 'Wages',
    project_dataBacklog: 'Backlog',
    project_ByTheNews: 'News',
    project_ByTheNewsTwo: 'News 2',
    project_quickApplications: 'Quick Apps',
    project_suspension: 'Leave',
    project_steps: 'Steps',
    project_MissionProfile: 'Mission Profile',
    project_dcHome: 'Data Center',
    project_slideshow: 'Slideshow',
    project_backlog: 'Backlog',
    project_learning: 'Learning',
    project_comment: 'Comments',
    project_checkingIn: 'Check-in',
    project_dutyManagement: 'Duty Mgmt',
    project_carouse: 'Carousel',
    project_carouseApp: 'App Carousel',
    // Grid Design
    grid_design: 'Grid Design',
    // OA Contract
    oa_contract: 'OA Contract',
    oa_contract_home: 'Contract Home',
    oa_contract_list: 'Contract List',
    oa_contract_detail: 'Contract Detail',
    oa_contract_add: 'Add Contract',
    oa_contract_plan: 'Contract Plan',
    // Product & Price
    product: 'Product',
    product_index: 'Product Home',
    price: 'Price',
    price_index: 'Price Home',
    price_order: 'Price Order',
    price_trading: 'Trading',
    price_detail: 'Price Detail',
    // Recruit
    recruit: 'Recruit',
    recruit_index: 'Recruit Home',
    recruit_detail: 'Recruit Detail',
    recruit_apply: 'Applications',
    // Library
    library: 'Library',
    library_index: 'Library Home',
    library_list: 'Library List',
    library_search: 'Search',
    library_detail: 'Library Detail',
    library_add: 'Add',
    library_ebook: 'E-book',
    library_ebook_reader: 'Reader',
    // Wiki
    wiki_index: 'Wiki Home',
    wiki_add: 'Add',
    wiki_detail: 'Wiki Detail',
    // Monitor
    monitor: 'Monitor',
    monitor_dashboard: 'Dashboard',
    monitor_system_compare: 'System Compare',
    monitor_scheduler: 'Scheduler',
    monitor_alert: 'Alert',
    monitor_thread: 'Thread',
    monitor_flowengine: 'FlowEngine Monitor',
    // Tools
    tools_dictionary: 'Dictionary',
    tools_watermark: 'Watermark',
    // Personal Settings
    'personal-setting': 'Personal Settings',
    'menu-admin': 'Menu Admin',
    // Attendance
    attendance: 'Attendance',
    attendance_checkin: 'Check-in',
    attendance_records: 'Records',
    attendance_location: 'Location',
    attendance_group: 'Group',
    attendance_rule: 'Rule',
    // Market
    market: 'Market',
    market_market: 'Market',
    market_market_forum: 'Forum',
    market_market_hhy: 'Hua Hua Yu',
    market_market_hhy_bazaar: 'Bazaar',
    market_market_hhy_formmarket: 'Form Market',
    market_market_hhy_processmarket: 'Process Market',
    market_market_module: 'Module',
    market_market_module_forum: 'Forum',
    market_market_tender: 'Tender',
    // WeCom Workspace
    wecom: 'WeCom',
    wecom_workbench: 'Workbench',
    wecom_edit: 'Edit',
    wecom_hall: 'Service Hall',
    wecom_services: 'Services',
    wecom_training: 'Training',
    'wecom_wecom-training': 'Training',
    // Portal
    portal: 'Portal',
    portal_portal: 'Portal',
    portal_portal_carousel: 'Carousel',
    portal_portal_desktop: 'Desktop',
    portal_portal_notes: 'Notes',
    portal_portal_panel_settings: 'Panel Settings',
    portal_portal_portal_home: 'Portal Home',
    portal_portal_project_bi: 'Project Analysis',
    portal_portal_project_list: 'Project List',
    portal_portal_project_workspace: 'Project Workspace',
    portal_portal_search: 'Search',
    'portal_portal_panel-settings': 'Panel Settings',
    'portal_portal_portal-home': 'Portal Home',
    'portal_portal_project-bi': 'Project Analysis',
    'portal_portal_project-list': 'Project List',
    'portal_portal_project-workspace': 'Project Workspace',
    // Customer Portal & Service
    'customer-portal': 'Customer Service Portal',
    'service-hall': 'Online Service Hall',
    'service-center': 'Service Center',
    'service-items': 'Service Items',
    'affair-progress': 'Affair Progress',
    calendar: 'Calendar',
    workai: 'Work AI',
    'collab-task': 'Collaboration Task',
    'icon-generator': 'Icon Generator',
    // 20260916-chenweihua: Studio all-in-one design tool (fullscreen standalone page).
    // The list page (studio_home) reuses the `studio` copy — its path is empty, so the
    // generator does not emit it into RouteMap and a dedicated key would be an unknown
    // property. Only these two keys are registered.
    studio: 'Studio',
    studio_editor: 'Studio Editor',
    'form-market': 'Form Market',
    'form-template': 'Form Template',
    'file-library': 'File Library',
    'file-library_file-library': 'File Library',
    'file-library_file-library_detail': 'File Detail',
    'file-library_file-library_integrity-check': 'Integrity Check',
    'file-library_file-library_preview': 'File Preview',
    'address-book': 'Address Book',
    'address-book_address-book': 'Address Book',
    'app-admin': 'App Admin',
    'app-classify': 'App Category',
    'app-special': 'Special App',
    'personal-setting': 'Personal Settings',
    'personal-setting_personal-setting': 'Personal Settings',
    'personal-setting_personal-setting_temp': 'Temp Migration',
    'personal-setting_personal-setting_temp_migrate': 'Migration',
    'menu-admin': 'Menu Admin',
    'menu-admin_home': 'Menu Management',
    'menu-admin_group-app-center2': 'App Center',
    'form-market_form-market': 'Form Market',
    'form-template_form-template': 'Form Template',
    // 20260901-补齐 avue 路由的英文文案，避免英文下面包屑显示原始 key
    'avue-config': 'Avue Config',
    'avue-config-list': 'Avue Config List',
    'avue-config-preview': 'Avue Config Preview',
    'avue-demo': 'Avue Demo',
    // 20260901-补齐文件管理路由英文文案
    filemanager: 'File Manager',
    filemanager_filemanager: 'File Manager',
    // 20261010-chenweihua：OKR 目标管理系统（仅补本模块 14 条，存量缺失项不擅自补）
    okr: 'OKR Management',
    'okr-dashboard': 'OKR Dashboard',
    'okr-cycle': 'Cycles',
    'okr-objective': 'Objectives',
    'okr-objective-detail': 'Objective Detail',
    'okr-key-result': 'Key Results',
    'okr-key-result-detail': 'KR Detail',
    'okr-checkin': 'Progress Tracking',
    'okr-checkin-calendar': 'Check-in Calendar',
    'okr-review': 'Retrospectives',
    'okr-score': 'Scoring',
    'okr-change': 'Change Log',
    'okr-risk': 'Risk Board',
    'okr-stat': 'Analytics'
  },
  menu: {
    system_tenant: 'Tenant Management',
    system_log: 'Log Management',
    'monitor_snail-job': 'Job Management',
    monitor_admin: 'Admin Monitor'
  },
  dict: {
    sys_user_sex: {
      male: 'Male',
      female: 'Female',
      unknown: 'Unknown'
    },
    sys_show_hide: {
      show: 'Show',
      hide: 'Hide'
    },
    sys_normal_disable: {
      normal: 'Normal',
      disable: 'Disable'
    },
    sys_yes_no: {
      yes: 'Yes',
      no: 'No'
    },
    sys_notice_type: {
      notice: 'Notice',
      announcement: 'Announcement'
    },
    sys_notice_status: {
      normal: 'Normal',
      close: 'Close'
    },
    sys_oper_type: {
      insert: 'Insert',
      update: 'Update',
      delete: 'Delete',
      grant: 'Grant',
      export: 'Export',
      import: 'Import',
      force: 'Force',
      gencode: 'Generate Code',
      clean: 'Clean Data',
      other: 'Other'
    },
    sys_common_status: {
      success: 'Success',
      fail: 'Fail'
    },
    sys_grant_type: {
      password: 'Password Auth',
      sms: 'SMS Auth',
      email: 'Email Auth',
      miniapp: 'Mini App Auth',
      social: 'Social Auth'
    },
    sys_device_type: {
      pc: 'PC',
      android: 'Android',
      ios: 'iOS',
      miniapp: 'Mini App'
    },
    wf_business_status: {
      revoked: 'Revoked',
      draft: 'Draft',
      pending: 'Pending',
      completed: 'Completed',
      cancelled: 'Cancelled',
      returned: 'Returned',
      terminated: 'Terminated'
    },
    wf_form_type: {
      custom_form: 'Custom Form',
      dynamic_form: 'Dynamic Form'
    },
    wf_task_status: {
      revoke: 'Revoke',
      pass: 'Pass',
      pending_review: 'Pending Review',
      cancel: 'Cancel',
      return: 'Return',
      terminate: 'Terminate',
      transfer: 'Transfer',
      delegate: 'Delegate',
      copy: 'Copy',
      add_sign: 'Add Sign',
      minus_sign: 'Minus Sign',
      timeout: 'Timeout'
    }
  },
  page: {
    login: {
      common: {
        title: 'Comprehensive Smart Work Management System',
        subTitle: 'Provide open-source, free, and comprehensive enterprise management solutions for all businesses',
        loginOrRegister: 'Login / Register',
        register: 'Register',
        userNamePlaceholder: 'Please enter user name',
        phonePlaceholder: 'Please enter phone number',
        codePlaceholder: 'Please enter verification code',
        passwordPlaceholder: 'Please enter password',
        confirmPasswordPlaceholder: 'Please enter password again',
        codeLogin: 'Verification code login',
        confirm: 'Confirm',
        back: 'Back',
        validateSuccess: 'Verification passed',
        loginSuccess: 'Login successfully',
        welcomeBack: 'Welcome back, {userName} !'
      },
      pwdLogin: {
        title: 'Password Login',
        rememberMe: 'Remember password',
        forgetPassword: 'Forget password?',
        register: 'Register',
        otherAccountLogin: 'Other Account Login',
        otherLoginMode: 'Other Login Mode',
        superAdmin: 'Super Admin',
        admin: 'Admin',
        user: 'User',
        wechatLogin: 'WeChat Login',
        qqLogin: 'QQ Login',
        weiboLogin: 'Weibo Login'
      },
      codeLogin: {
        title: 'Verification Code Login',
        getCode: 'Get verification code',
        reGetCode: 'Reacquire after {time}s',
        sendCodeSuccess: 'Verification code sent successfully',
        imageCodePlaceholder: 'Please enter image verification code'
      },
      register: {
        title: 'Register',
        agreement: 'I have read and agree to',
        protocol: '《User Agreement》',
        policy: '《Privacy Policy》'
      },
      resetPwd: {
        title: 'Reset Password'
      },
      bindWeChat: {
        title: 'Bind WeChat'
      },
      // 20260324-SSO Login Module
      ssoPwdLogin: {
        title: 'SSO Login'
      }
    },
    home: {
      branchDesc:
        'For the convenience of everyone in developing and updating the merge, we have streamlined the code of the main branch, only retaining the homepage menu, and the rest of the content has been moved to the example branch for maintenance. The preview address displays the content of the example branch.',
      greeting: 'Good morning, {userName}, today is another day full of vitality!',
      weatherDesc: 'Today is cloudy to clear, 20℃ - 25℃!',
      projectCount: 'Project Count',
      todo: 'Todo',
      message: 'Message',
      messageReadAllConfirm: 'Mark all as read?',
      downloadCount: 'Download Count',
      registerCount: 'Register Count',
      schedule: 'Work and rest Schedule',
      study: 'Study',
      work: 'Work',
      rest: 'Rest',
      entertainment: 'Entertainment',
      visitCount: 'Visit Count',
      turnover: 'Turnover',
      dealCount: 'Deal Count',
      projectNews: {
        title: 'Project News',
        moreNews: 'More News',
        desc1: 'Soybean created the open source project soybean-admin on May 28, 2021!',
        desc2: 'Yanbowe submitted a bug to soybean-admin, the multi-tab bar will not adapt.',
        desc3: 'Soybean is ready to do sufficient preparation for the release of soybean-admin!',
        desc4: 'Soybean is busy writing project documentation for soybean-admin!',
        desc5: 'Soybean just wrote some of the workbench pages casually, and it was enough to see!'
      },
      creativity: 'Creativity'
    },
    common: {
      id: 'ID',
      createBy: 'Creator',
      createTime: 'Create Time',
      updateBy: 'Updater',
      updateTime: 'Update Time',
      remark: 'Remark',
      form: {
        remark: {
          required: 'Please enter remark',
          invalid: 'Remark cannot be empty'
        }
      }
    },
    system: {
      client: {
        title: 'Client List',
        clientId: 'Client ID',
        clientKey: 'Client Key',
        clientSecret: 'Client Secret',
        grantTypeList: 'Grant Type',
        deviceType: 'Device Type',
        activeTimeout: 'Token Active Timeout',
        timeout: 'Token Timeout',
        status: 'Status',
        form: {
          clientId: {
            required: 'Please enter Client ID',
            invalid: 'Client ID cannot be empty'
          },
          clientKey: {
            required: 'Please enter Client Key',
            invalid: 'Client Key cannot be empty'
          },
          clientSecret: {
            required: 'Please enter Client Secret',
            invalid: 'Client Secret cannot be empty'
          },
          grantTypeList: {
            required: 'Please select Grant Type',
            invalid: 'Grant Type cannot be empty'
          },
          deviceType: {
            required: 'Please select Device Type',
            invalid: 'Device Type cannot be empty'
          },
          activeTimeout: {
            required: 'Please enter Active Timeout',
            invalid: 'Active Timeout cannot be empty',
            tooltip: 'Specify time without operation will expire (unit: second), default 30 minutes (1800 seconds)'
          },
          timeout: {
            required: 'Please enter Timeout',
            invalid: 'Timeout cannot be empty',
            tooltip: 'Specify time will expire (unit: second), default 7 days (604800 seconds)'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          }
        },
        addClient: 'Add Client',
        editClient: 'Edit Client'
      },
      config: {
        title: 'Config List',
        configName: 'Config Name',
        configKey: 'Config Key',
        configValue: 'Config Value',
        configType: 'Built-in',
        remark: 'Remark',
        createTime: 'Create Time',
        refreshCache: 'Refresh Cache',
        refreshCacheSuccess: 'Refresh cache successfully',
        form: {
          configId: {
            required: 'Please enter Config ID',
            invalid: 'Config ID cannot be empty'
          },
          configName: {
            required: 'Please enter Config Name',
            invalid: 'Config Name cannot be empty'
          },
          configKey: {
            required: 'Please enter Config Key',
            invalid: 'Config Key cannot be empty'
          },
          configValue: {
            required: 'Please enter Config Value',
            invalid: 'Config Value cannot be empty'
          },
          configType: {
            required: 'Please select Built-in status',
            invalid: 'Built-in status cannot be empty'
          },
          remark: {
            required: 'Please enter Remark',
            invalid: 'Remark cannot be empty'
          }
        },
        addConfig: 'Add Config',
        editConfig: 'Edit Config'
      },
      dept: {
        empty: 'No department information',
        title: 'Department List',
        parentId: 'Parent Department',
        deptName: 'Department Name',
        orderNum: 'Order Num',
        deptCategory: 'Department Category',
        leader: 'Leader',
        phone: 'Phone',
        email: 'Email',
        status: 'Status',
        sort: 'Sort',
        createTime: 'Create Time',
        expandAll: 'Expand All',
        collapseAll: 'Collapse All',
        form: {
          parentId: {
            required: 'Please select Parent Department',
            invalid: 'Parent Department cannot be empty'
          },
          deptName: {
            required: 'Please enter Department Name',
            invalid: 'Department Name cannot be empty'
          },
          orderNum: {
            required: 'Please enter Order Num',
            invalid: 'Order num cannot be empty'
          },
          deptCategory: {
            required: 'Please enter Department Category',
            invalid: 'Department category cannot be empty'
          },
          leader: {
            required: 'Please enter Leader',
            invalid: 'Leader cannot be empty'
          },
          phone: {
            required: 'Please enter Phone',
            invalid: 'Phone cannot be empty'
          },
          email: {
            required: 'Please enter Email',
            invalid: 'Email cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          sort: {
            required: 'Please enter Sort',
            invalid: 'Sort cannot be empty'
          },
          deptId: {
            required: 'Please enter deptId',
            invalid: 'Dept Id cannot be empty'
          }
        },
        error: {
          getDeptDataFail: 'Get dept data fail',
          getDeptUserDataFail: 'Get dept user data fail'
        },
        placeholder: {
          defaultLeaderPlaceHolder: 'Please select leader',
          addDataLeaderPlaceHolder: 'Department leader can be selected only when updating',
          deptUserIsEmptyLeaderPlaceHolder: 'Current dept has no leader'
        },
        addDept: 'Add Department',
        editDept: 'Edit Department'
      },
      dict: {
        title: 'Dictionary List',
        dictTypeTitle: 'Dictionary Type List',
        dictName: 'Dictionary Name',
        dictType: 'Dictionary Type',
        status: 'Status',
        remark: 'Remark',
        createTime: 'Create Time',
        refreshCacheSuccess: 'Refresh cache successfully',
        refreshCache: 'Refresh Cache',
        confirmDeleteDictType: 'Are you sure you want to delete dic type',
        data: {
          title: 'Dictionary Data List',
          label: 'Dictionary Label',
          value: 'Dictionary Value',
          dictSort: 'Sort',
          isDefault: 'Default',
          listClass: 'Display Style',
          cssClass: 'CSS Class',
          status: 'Status',
          remark: 'Remark',
          createTime: 'Create Time'
        },
        form: {
          dictId: {
            required: 'Please enter Dictionary Id',
            invalid: 'Dictionary Id cannot be empty'
          },
          dictCode: {
            required: 'Please enter Dictionary Code',
            invalid: 'Dictionary Code cannot be empty'
          },
          dictName: {
            required: 'Please enter Dictionary Name',
            invalid: 'Dictionary Name cannot be empty'
          },
          dictType: {
            required: 'Please enter Dictionary Type',
            invalid: 'Dictionary Type cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          remark: {
            required: 'Please enter Remark',
            invalid: 'Remark cannot be empty'
          },
          dictLabel: {
            required: 'Please enter Dictionary Label',
            invalid: 'Dictionary Label cannot be empty'
          },
          dictValue: {
            required: 'Please enter Dictionary Value',
            invalid: 'Dictionary Value cannot be empty'
          },
          dictSort: {
            required: 'Please enter Sort',
            invalid: 'Sort cannot be empty'
          },
          isDefault: {
            required: 'Please select Default',
            invalid: 'Default cannot be empty'
          },
          listClass: {
            required: 'Please select Display Style',
            invalid: 'Display Style cannot be empty'
          },
          cssClass: {
            required: 'Please enter CSS Class',
            invalid: 'CSS Class cannot be empty'
          }
        },
        addDict: 'Add Dictionary',
        editDict: 'Edit Dictionary',
        addDictData: 'Add Dictionary Data',
        editDictData: 'Edit Dictionary Data',
        addDictType: 'Add Dictionary Type',
        newDictType: 'New',
        editDictType: 'Edit Dictionary Type',
        exportDictType: 'Export Dictionary Type',
        refreshDictType: 'Refresh Dictionary Type',
        dictTypeIsEmpty: 'Dictionary type is empty'
      },
      menu: {
        title: 'Menu List',
        parentId: 'Parent Menu',
        iconType: 'Icon Type',
        menuName: 'Menu Name',
        icon: 'Menu Icon',
        orderNum: 'Sort',
        perms: 'Permission Code',
        component: 'Component Path',
        path: 'Route Path',
        layout: 'Layout',
        externalPath: 'External Path',
        query: 'Route Parameters',
        iframeQuery: 'Iframe Address',
        isFrame: 'External Link',
        isCache: 'Cache',
        menuType: 'Menu Type',
        visible: 'Visible',
        status: 'Status',
        createTime: 'Create Time',
        cache: 'cache',
        noCache: 'No Cache',
        rootName: 'Root',
        buttonPermissionList: 'Button Permission List',
        emptyMenu: 'Empty Menu',
        menuDetail: 'Menu Detail',
        cascadeDeleteContent: 'Cascade delete menu will delete the selected menu and all its sub-menus, are you sure?',
        iconifyTip: 'iconify address：`https://icones.js.org`',
        isFrameTip: 'If you choose External Link, the routing address needs to start with `http(s)://`',
        isCacheTip:
          'If you select yes, it will be cached by `keep-alive`, and the `name` and address of the matching component must be consistent',
        visibleTip: 'If you choose Hide, the route will not appear in the sidebar, but it can still be accessed.',
        statusTip: 'If you choose to disable, the route will not appear in the sidebar and cannot be accessed.',
        permsTip: "Permission string defined in the controller, such as: {'@'}SaCheckPermission('system:user:list')",
        componentTip:
          'The component path to access, such as: `system/user/index`, which is in the `views` directory by default',
        pathTip:
          'Router path，Example：`user`，If the external network address needs to be accessed in the internal link,then  `http(s)://` beginning',
        layoutTip:
          'Default Layout: A layout that includes common sections such as the global header, sidebar, footer, etc;\nBlank Layout: A layout without any common sections, typically used for pages like the login page',
        form: {
          parentId: {
            required: 'Please select Parent Menu',
            invalid: 'Parent Menu cannot be empty'
          },
          menuType: {
            required: 'Please select Menu Type',
            invalid: 'Menu Type cannot be empty'
          },
          icon: {
            required: 'Please select Menu Icon',
            invalid: 'Menu Icon cannot be empty'
          },
          menuIds: {
            required: 'Please select Menu',
            invalid: 'Menu cannot be empty'
          },
          menuName: {
            required: 'Please enter Menu Name',
            invalid: 'Menu Name cannot be empty'
          },
          perms: {
            required: 'Please enter permission code',
            invalid: 'Permission code cannot be empty'
          },
          orderNum: {
            required: 'Please enter order num',
            invalid: 'Order num cannot be empty'
          },
          isFrame: {
            required: 'Please select External Link',
            invalid: 'External Link cannot be empty'
          },
          path: {
            required: 'Please enter Route Path',
            invalid: 'Route Path cannot be empty'
          },
          component: {
            required: 'Please enter Component Path',
            invalid: 'Component Path cannot be empty'
          },
          query: {
            required: 'Please enter Route Parameters',
            invalid: 'Route Parameters cannot be empty'
          },
          isCache: {
            required: 'Please select Cache',
            invalid: 'Cache cannot be empty'
          },
          visible: {
            required: 'Please select Visible',
            invalid: 'Visible cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          permission: {
            required: 'Please enter Permission',
            invalid: 'Permission cannot be empty'
          }
        },
        placeholder: {
          iconifyIconPlaceholder: 'Please enter an icon',
          localIconPlaceholder: 'Please select the local icon',
          queryKey: 'Please enter a key',
          queryValue: 'Please enter a value',
          queryIframe: 'Please enter a iframe address'
        },
        directory: 'Directory',
        menu: 'Menu',
        button: 'Button',
        addMenu: 'Add Menu',
        addChildMenu: 'Add Child Menu',
        editMenu: 'Edit Menu',
        cascadeDelete: 'Cascade Delete Menu',
        extend: {
          seconds: 'seconds',
          alertDesc: 'Menu extend config description',
          alertTitle: 'Extend Config',
          badgeConfig: 'Badge Config',
          badgeEnabled: 'Badge Enabled',
          badgeFormat: 'Badge Format',
          badgeFormatPlaceholder: 'Enter badge format',
          badgeRefreshInterval: 'Badge Refresh Interval (s)',
          badgeRefreshIntervalPlaceholder: 'Enter refresh interval',
          badgeUrl: 'Badge URL',
          badgeUrlPlaceholder: 'Enter badge url',
          contextMenuConfig: 'Context Menu Config',
          contextMenuId: 'Context Menu ID',
          contextMenuIdPlaceholder: 'Select context menu',
          editOnlyTip: 'Only available in edit mode',
          moreEnabled: 'More Enabled',
          moreMenuConfig: 'More Menu Config',
          moreStyle: 'More Menu Style'
        },
        style: {
          selectedColor: 'selected color',
          backgroundColor: 'Background Color',
          customStyle: 'Custom Style',
          customStylePlaceholder: 'Enter CSS style',
          editOnlyTip: 'Only available in edit mode',
          fontColor: 'Font Color',
          fontSize: 'Font Size',
          fontWeight: 'Font Weight',
          fontWeightPlaceholder: 'Enter font weight',
          preview: 'Preview',
          previewText: 'Preview Text'
        },
        verify: {
          type: {
            none: 'none',
            password: 'password',
            user: 'user',
            dept: 'dept',
            role: 'role'
          },
          alertDesc: 'The current menu requires verification, please verify before operation.',
          alertTitle: 'Verify Alert',
          cacheManagement: 'Cache Management',
          cacheMinutes: 'Cache Minutes',
          cacheMinutesPlaceholder: 'Enter cache minutes',
          clearAllCache: 'Clear All Cache',
          clearAllCacheSuccess: 'Clear All Cache Success',
          clearCache: 'Clear Cache',
          clearCacheSuccess: 'Clear Cache Success',
          configTitle: 'Verify Config',
          currentStatus: 'Current Status',
          depts: 'Depts',
          deptsPlaceholder: 'Select depts',
          editOnlyTip: 'Only available in edit mode',
          expiredAt: 'Expired At',
          minutes: 'minutes',
          password: 'Password',
          passwordPlaceholder: 'Enter verify password',
          roles: 'Roles',
          rolesPlaceholder: 'Select roles',
          selectDepts: 'Select depts',
          selectRoles: 'Select roles',
          selectUsers: 'Select users',
          selectVerifyType: 'Select verify type',
          unverified: 'Unverified',
          users: 'Users',
          usersPlaceholder: 'Select users',
          verified: 'Verified',
          verifiedAt: 'Verified At',
          verifyType: 'Verify Type'
        }
      },
      notice: {
        title: 'Notice List',
        noticeTitle: 'Notice Title',
        noticeType: 'Notice Type',
        noticeContent: 'Notice Content',
        status: 'Status',
        createTime: 'Create Time',
        form: {
          noticeTitle: {
            required: 'Please enter Notice Title',
            invalid: 'Notice Title cannot be empty'
          },
          noticeType: {
            required: 'Please select Notice Type',
            invalid: 'Notice Type cannot be empty'
          },
          noticeContent: {
            required: 'Please enter Notice Content',
            invalid: 'Notice Content cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          }
        },
        addNotice: 'Add Notice',
        editNotice: 'Edit Notice'
      },
      oss: {
        title: 'File List',
        fileName: 'File Name',
        originalName: 'Original Name',
        fileSuffix: 'File Extension',
        url: 'File URL',
        createTime: 'Create Time',
        service: 'Service Provider',
        form: {
          file: {
            required: 'Please select a file',
            invalid: 'File cannot be empty'
          }
        },
        upload: 'Upload File',
        preview: 'Preview',
        download: 'Download',
        copy: 'Copy Link',
        copySuccess: 'Copy Success'
      },
      ossConfig: {
        title: 'OSS Config List',
        configKey: 'Config Key',
        accessKey: 'Access Key',
        secretKey: 'Secret Key',
        bucketName: 'Bucket Name',
        prefix: 'Prefix',
        endpoint: 'Endpoint',
        domain: 'Custom Domain',
        isHttps: 'HTTPS',
        region: 'Region',
        status: 'Status',
        remark: 'Remark',
        createTime: 'Create Time',
        form: {
          configKey: {
            required: 'Please enter Config Key',
            invalid: 'Config Key cannot be empty'
          },
          accessKey: {
            required: 'Please enter Access Key',
            invalid: 'Access Key cannot be empty'
          },
          secretKey: {
            required: 'Please enter Secret Key',
            invalid: 'Secret Key cannot be empty'
          },
          bucketName: {
            required: 'Please enter Bucket Name',
            invalid: 'Bucket Name cannot be empty'
          },
          prefix: {
            required: 'Please enter Prefix',
            invalid: 'Prefix cannot be empty'
          },
          endpoint: {
            required: 'Please enter Endpoint',
            invalid: 'Endpoint cannot be empty'
          },
          domain: {
            required: 'Please enter Custom Domain',
            invalid: 'Custom Domain cannot be empty'
          },
          isHttps: {
            required: 'Please select HTTPS',
            invalid: 'HTTPS cannot be empty'
          },
          region: {
            required: 'Please enter Region',
            invalid: 'Region cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          remark: {
            required: 'Please enter Remark',
            invalid: 'Remark cannot be empty'
          }
        },
        addOssConfig: 'Add OSS Config',
        editOssConfig: 'Edit OSS Config'
      },
      post: {
        title: 'Post List',
        postCode: 'Post Code',
        postName: 'Post Name',
        postSort: 'Post Sort',
        status: 'Status',
        remark: 'Remark',
        createTime: 'Create Time',
        form: {
          postCode: {
            required: 'Please enter Post Code',
            invalid: 'Post Code cannot be empty'
          },
          postName: {
            required: 'Please enter Post Name',
            invalid: 'Post Name cannot be empty'
          },
          postSort: {
            required: 'Please enter Post Sort',
            invalid: 'Post Sort cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          remark: {
            required: 'Please enter Remark',
            invalid: 'Remark cannot be empty'
          }
        },
        addPost: 'Add Post',
        editPost: 'Edit Post'
      },
      role: {
        title: 'Role List',
        roleName: 'Role Name',
        roleKey: 'Role Key',
        roleSort: 'Role Sort',
        status: 'Status',
        remark: 'Remark',
        menuPermission: 'Menu Permission',
        dataScope: 'Data Scope',
        createTime: 'Create Time',
        form: {
          roleName: {
            required: 'Please enter Role Name',
            invalid: 'Role Name cannot be empty'
          },
          roleKey: {
            required: 'Please enter Role Key',
            invalid: 'Role Key cannot be empty'
          },
          roleSort: {
            required: 'Please enter Role Sort',
            invalid: 'Role Sort cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          remark: {
            required: 'Please enter Remark',
            invalid: 'Remark cannot be empty'
          },
          menuIds: {
            required: 'Please select Menu Permission',
            invalid: 'Menu Permission cannot be empty'
          },
          deptIds: {
            required: 'Please select Dept Permission',
            invalid: 'Dept Permission cannot be empty'
          }
        },
        addRole: 'Add Role',
        editRole: 'Edit Role',
        configPermission: 'Assign Permissions',
        authorizedUsers: 'Assign Users',
        selectMenuPermission: 'Select Menu Permission',
        selectDataScope: 'Select Data Scope',
        selectDeptPermission: 'Select Dept Permission'
      },
      tenant: {
        title: 'Tenant List',
        tenantName: 'Tenant Name',
        tenantId: 'Tenant ID',
        contactUserName: 'Contact Person',
        contactPhone: 'Contact Phone',
        companyName: 'Company Name',
        licenseNumber: 'License Number',
        address: 'Address',
        intro: 'Introduction',
        domain: 'Domain',
        packageId: 'Tenant Package',
        expireTime: 'Expiration Time',
        accountCount: 'Account Count',
        status: 'Status',
        createTime: 'Create Time',
        form: {
          tenantName: {
            required: 'Please enter Tenant Name',
            invalid: 'Tenant Name cannot be empty'
          },
          contactUserName: {
            required: 'Please enter Contact Person',
            invalid: 'Contact Person cannot be empty'
          },
          contactPhone: {
            required: 'Please enter Contact Phone',
            invalid: 'Contact Phone cannot be empty'
          },
          companyName: {
            required: 'Please enter Company Name',
            invalid: 'Company Name cannot be empty'
          },
          licenseNumber: {
            required: 'Please enter License Number',
            invalid: 'License Number cannot be empty'
          },
          address: {
            required: 'Please enter Address',
            invalid: 'Address cannot be empty'
          },
          intro: {
            required: 'Please enter Introduction',
            invalid: 'Introduction cannot be empty'
          },
          domain: {
            required: 'Please enter Domain',
            invalid: 'Domain cannot be empty'
          },
          packageId: {
            required: 'Please select Tenant Package',
            invalid: 'Tenant Package cannot be empty'
          },
          expireTime: {
            required: 'Please select Expiration Time',
            invalid: 'Expiration Time cannot be empty'
          },
          accountCount: {
            required: 'Please enter Account Count',
            invalid: 'Account Count cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          }
        },
        addTenant: 'Add Tenant',
        editTenant: 'Edit Tenant'
      },
      tenantPackage: {
        title: 'Tenant Package List',
        packageName: 'Package Name',
        menuIds: 'Menu Permission',
        remark: 'Remark',
        status: 'Status',
        createTime: 'Create Time',
        form: {
          packageName: {
            required: 'Please enter Package Name',
            invalid: 'Package Name cannot be empty'
          },
          menuIds: {
            required: 'Please select Menu Permission',
            invalid: 'Menu Permission cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          remark: {
            required: 'Please enter Remark',
            invalid: 'Remark cannot be empty'
          }
        },
        addTenantPackage: 'Add Tenant Package',
        editTenantPackage: 'Edit Tenant Package',
        statusChangeSuccess: 'Status modified successfully'
      },
      user: {
        title: 'Address Book',
        userName: 'Username',
        nickName: 'Nickname',
        deptName: 'Department',
        phonenumber: 'Phone Number',
        status: 'Status',
        createTime: 'Create Time',
        password: 'Password',
        confirmPassword: 'Confirm Password',
        sex: 'Gender',
        roleIds: 'Roles',
        postIds: 'Posts',
        email: 'Email',
        avatar: 'Avatar',
        remark: 'Remark',
        form: {
          userName: {
            required: 'Please enter Username',
            invalid: 'Username cannot be empty'
          },
          nickName: {
            required: 'Please enter Nickname',
            invalid: 'Nickname cannot be empty'
          },
          deptId: {
            required: 'Please select Department',
            invalid: 'Department cannot be empty'
          },
          phonenumber: {
            required: 'Please enter Phone Number',
            invalid: 'Phone Number cannot be empty'
          },
          status: {
            required: 'Please select Status',
            invalid: 'Status cannot be empty'
          },
          password: {
            required: 'Please enter Password',
            invalid: 'Password cannot be empty'
          },
          confirmPassword: {
            required: 'Please enter Confirm Password',
            invalid: 'Confirm Password cannot be empty'
          },
          sex: {
            required: 'Please select Gender',
            invalid: 'Gender cannot be empty'
          },
          roleIds: {
            required: 'Please select Roles',
            invalid: 'Roles cannot be empty'
          },
          postIds: {
            required: 'Please select Posts',
            invalid: 'Posts cannot be empty'
          },
          email: {
            required: 'Please enter Email',
            invalid: 'Email cannot be empty'
          },
          remark: {
            required: 'Please enter Remark',
            invalid: 'Remark cannot be empty'
          }
        },
        addUser: 'Add User',
        editUser: 'Edit User',
        resetPassword: 'Reset Password',
        importUsers: 'Import Users',
        exportTemplate: 'Export Template',
        importSuccess: 'Import successful',
        statusChangeSuccess: 'Status modified successfully',
        loginName: 'Login Name',
        selectLower: 'Select Lower',
        selectSuperior: 'Select Superior'
      },
      menuBadge: {
        title: 'Menu Badge',
        configTitle: 'Badge Config',
        enabled: 'Enabled',
        customText: 'Custom Text',
        customTextPlaceholder: 'Please enter badge text',
        badgeFormat: 'Badge Format',
        badgeUrl: 'Data API',
        badgeUrlPlaceholder: 'Please enter API URL',
        refreshInterval: 'Refresh Interval (seconds)',
        maxCount: 'Max Count',
        batchRefresh: 'Batch Refresh',
        clearAllCache: 'Clear All Cache'
      },
      menuType: {
        name: 'Menu Type Name',
        namePlaceholder: 'Please enter menu type name',
        copy: 'Copy',
        isDefault: 'Is Default',
        setDefault: 'Set as Default'
      }
    },
    notification: {
      title: 'Notifications',
      searchPlaceholder: 'Search by keyword',
      selectModule: 'Select Module',
      personalizationSettings: 'Personalization',
      markAsRead: 'Mark as Read',
      markAllRead: 'Mark All Read',
      delete: 'Delete',
      totalCount: 'Total {count}',
      noData: 'No Data',
      deleteNotSupported: 'Delete not supported',
      cannotViewDeleted: 'Message deleted, cannot view',
      message: 'Message',
      flowTodo: 'Flow Todo',
      carbonCopy: 'CC',
      viewAll: 'View All',
      youHaveNewMessages: 'You have new messages',
      allUnread: 'All Unread',
      messageManagement: 'Message Management',
      settingsTip: 'Configure message types you receive. Disabled messages will not show in notification list.',
      noSettings: 'No configurable notifications',
      addModule: 'Add Module',
      // 20260804-refactor: tab list
      tabAll: 'All',
      tabUnread: 'Unread',
      tabRead: 'Read',
      tabSystem: 'System',
      tabWorkflow: 'Workflow',
      tabMeeting: 'Meeting',
      tabTask: 'Task',
      // 20260804-refactor: read filter
      allRead: 'All',
      unreadOnly: 'Unread',
      readOnly: 'Read',
      // 20260804-refactor: misc
      selectDateRange: ['Start Date', 'End Date'],
      refresh: 'Refresh',
      search: 'Search',
      noCarbonCopy: 'No CC messages',
      noFlowTodo: 'No flow todo messages',
      noSystemMessage: 'No system messages',
      youHaveUnread: 'You have {count} unread messages',
      markAllReadInPopup: 'Mark all read'
    },
    appAdmin: {
      account: 'Account',
      accountLogin: 'Account Login',
      accountPlaceholder: 'Please enter account',
      addSystem: 'Add System',
      backgroundColor: 'Background Color',
      batchDeleteConfirm: 'Confirm batch delete selected systems?',
      captcha: 'Captcha',
      captchaPlaceholder: 'Please enter captcha',
      chargeMoney: 'Charge',
      column: 'Column',
      columnPlaceholder: 'Please enter column',
      createTime: 'Create Time',
      css1: 'Style 1',
      css2: 'Style 2',
      css3: 'Style 3',
      cssStyle: 'CSS Style',
      editSystem: 'Edit System',
      forgotPassword: 'Forgot Password',
      free: 'Free',
      getCaptcha: 'Get Captcha',
      gradient: 'Gradient',
      icon: 'Icon',
      identification: 'Identification',
      identificationPlaceholder: 'Please enter identification',
      images: 'Images',
      intro: 'Introduction',
      introPlaceholder: 'Please enter introduction',
      isCharge: 'Chargeable',
      layout: 'Layout',
      layout1: 'Layout 1',
      layout2: 'Layout 2',
      layout3: 'Layout 3',
      layout4: 'Layout 4',
      layout5: 'Layout 5',
      loginLogo: 'Login Logo',
      loginLogoPlaceholder: 'Please upload login logo',
      loginPage: 'Login Page',
      loginPageSettings: 'Login Page Settings',
      loginStyle: 'Login Style',
      loginTitle: 'Login Title',
      loginTitlePlaceholder: 'Please enter login title',
      logo: 'Logo',
      logoManagement: 'Logo Management',
      logoName: 'Logo Name',
      logoNamePlaceholder: 'Please enter logo name',
      logoType: 'Logo Type',
      menu: 'Menu',
      menuPlaceholder: 'Please enter menu',
      menuSelect: 'Select Menu',
      menuType: 'Menu Type',
      paid: 'Paid',
      password: 'Password',
      passwordPlaceholder: 'Please enter password',
      phone: 'Phone',
      phoneLogin: 'Phone Login',
      phonePlaceholder: 'Please enter phone',
      pleaseEnterAccountAndPassword: 'Please enter account and password',
      pleaseEnterPhone: 'Please enter phone',
      pleaseSelectLogo: 'Please select logo',
      preview: 'Preview',
      previewInNewTab: 'Preview in new tab',
      rememberPassword: 'Remember Password',
      selectIcon: 'Select Icon',
      selectImages: 'Select Images',
      selectToDelete: 'Please select systems to delete',
      selectedCount: 'Selected {count} items',
      style1: 'Style 1',
      style2: 'Style 2',
      style3: 'Style 3',
      style4: 'Style 4',
      style5: 'Style 5',
      systemDetail: 'System Detail',
      systemList: 'System List',
      systemLogin: 'System Login',
      systemName: 'System Name',
      systemNamePlaceholder: 'Please enter system name',
      systemNameRequired: 'Please enter system name',
      systemType: 'System Type',
      tags: 'Tags',
      type: 'Type',
      typePlaceholder: 'Please select type',
      uploadLogo: 'Upload Logo',
      url: 'URL',
      urlPlaceholder: 'Please enter URL',
      urlType: 'URL Type',
      wechatLogin: 'WeChat Login',
      willDeleteSystems: 'Will delete the following systems'
    },
    appClassify: {
      appIcon: 'App Icon',
      appName: 'App Name',
      batchLink: 'Batch Link',
      linkApp: 'Link App',
      linkTime: 'Link Time',
      linkedApps: 'Linked Apps',
      linkedAppsTitle: 'Linked Apps List',
      moveDown: 'Move Down',
      moveUp: 'Move Up',
      noLinkedApps: 'No Linked Apps',
      searchPlaceholder: 'Search by app name',
      selectApps: 'Select Apps',
      selectedCount: 'Selected {count} apps',
      unlinkApp: 'Unlink App',
      unlinkConfirm: 'Confirm unlink this app?'
    },
    cms: {
      article: { title: 'Article Management' },
      beian: { title: 'Beian Management' },
      carousel: { title: 'Carousel Management' },
      category: { title: 'Category Management', detail: 'Category Detail' },
      domain: { title: 'Domain Management' },
      friendshipLink: { title: 'Friendship Link' },
      guestbook: { title: 'Guestbook' },
      link: { title: 'Friend Link' },
      message: { title: 'Message Management' },
      partner: { title: 'Partner' },
      seo: { title: 'SEO Management' },
      site: { title: 'Site Management' }
    },
    common: {
      remarkPlaceholder: 'Please enter remark'
    },
    contextMenu: {
      form: {
        code: { required: 'Please enter code' },
        name: { required: 'Please enter name' },
        status: { required: 'Please select status' }
      }
    },
    home: {
      allMeetings: 'All Meetings',
      meetingRoom: 'Meeting Room',
      meetingStatus: 'Meeting Status',
      meetingTopic: 'Meeting Topic',
      moreDetails: 'More Details',
      myFiles: 'My Files',
      noFiles: 'No Files',
      noSchedule: 'No Schedule',
      rankingList: 'Ranking List',
      recentFiles: 'Recent Files',
      refreshData: 'Refresh Data',
      sharedFiles: 'Shared Files',
      shrinkPool: 'Shrink',
      startTime: 'Start Time',
      systemMonitor: 'System Monitor',
      todaySchedule: 'Today Schedule'
    },
    login: {
      common: {
        forgetPassword: 'Forgot Password?',
        loginBtn: 'Login',
        rememberMe: 'Remember Me'
      }
    },
    menuAdmin: {
      title: 'Menu Admin'
    },
    module: {
      addVideo: 'Add Video',
      attachments: 'Attachments',
      catalogue: 'Catalogue',
      cataloguePlaceholder: 'Please select catalogue',
      classType: 'Class Type',
      classTypePlaceholder: 'Please select class type',
      column: 'Column',
      columnPlaceholder: 'Please select column',
      columnRequired: 'Please select column',
      content: 'Content',
      contentPlaceholder: 'Please enter content',
      cover: 'Cover',
      dept: 'Department',
      editVideo: 'Edit Video',
      localVideo: 'Local Video',
      menuDirectory: 'Menu Directory',
      menuDirectoryPlaceholder: 'Please select menu directory',
      onlineVideo: 'Online Video',
      onlineVideoRequired: 'Please enter online video URL',
      permission: 'Permission',
      role: 'Role',
      selectFile: 'Select File',
      selectVideo: 'Select Video',
      special: 'Special',
      specialPlaceholder: 'Please select special',
      subtitle: 'Subtitle',
      subtitlePlaceholder: 'Please enter subtitle',
      tags: 'Tags',
      title: 'Title',
      titlePlaceholder: 'Please enter title',
      titleRequired: 'Please enter title',
      uploadVideo: 'Upload Video',
      user: 'User',
      videoRequired: 'Please upload video',
      videoType: 'Video Type',
      videoUrl: 'Video URL',
      videoUrlPlaceholder: 'Please enter video URL'
    },
    paneltable: {
      actions: 'Actions',
      backlog: 'Backlog',
      business: 'Business',
      cancel: 'Cancel',
      cannotDeleteDefault: 'Cannot delete default panel',
      checkIn: 'Check In',
      comments: 'Comments',
      confirmDelete: 'Confirm delete this panel?',
      createTime: 'Create Time',
      delete: 'Delete',
      deleteFailed: 'Delete Failed',
      deleteSuccess: 'Delete Success',
      enterRemark: 'Please enter remark',
      files: 'Files',
      id: 'ID',
      isDefault: 'Is Default',
      meeting: 'Meeting',
      newPanel: 'New Panel',
      news: 'News',
      no: 'No',
      panelCode: 'Panel Code',
      panelName: 'Panel Name',
      panelNameRequired: 'Please enter panel name',
      quickApp: 'Quick App',
      ranking: 'Ranking',
      refresh: 'Refresh',
      remark: 'Remark',
      save: 'Save',
      saveFailed: 'Save Failed',
      savedSuccess: 'Save Success',
      setAsDefault: 'Set as Default',
      slideshow: 'Slideshow',
      tasks: 'Tasks',
      view: 'View',
      yes: 'Yes'
    },
    price: {
      action: 'Action',
      addPrice: 'Add Price',
      alipay: 'Alipay',
      amount: 'Amount',
      batchDelete: 'Batch Delete',
      batchDeleteConfirm: 'Confirm batch delete selected prices?',
      batchDeleteSuccess: 'Batch Delete Success',
      batchDeleteTitle: 'Batch Delete',
      batchOffline: 'Batch Offline',
      batchOfflineSuccess: 'Batch Offline Success',
      batchOnline: 'Batch Online',
      batchOnlineSuccess: 'Batch Online Success',
      content: 'Content',
      copy: 'Copy',
      copyConfirm: 'Confirm copy this price?',
      copyTitle: 'Copy Price',
      createBy: 'Create By',
      createByPlaceholder: 'Please enter create by',
      createDate: 'Create Date',
      deleteConfirm: 'Confirm delete this price?',
      description: 'Description',
      detailTitle: 'Price Detail',
      editPrice: 'Edit Price',
      endDate: 'End Date',
      keywordSearchPlaceholder: 'Search by keyword',
      listTitle: 'Price List',
      name: 'Name',
      namePlaceholder: 'Please enter name',
      offline: 'Offline',
      offlineSuccess: 'Offline Success',
      online: 'Online',
      onlineSuccess: 'Online Success',
      priceCode: 'Price Code',
      priceType: 'Price Type',
      product: 'Product',
      productCode: 'Product Code',
      productPlaceholder: 'Please select product',
      publishStatus: 'Publish Status',
      remark: 'Remark',
      remarkPlaceholder: 'Please enter remark',
      searchTitle: 'Price Search',
      selectPrice: 'Select Price',
      startDate: 'Start Date',
      status: 'Status',
      unit: 'Unit',
      updateBy: 'Update By',
      updateDate: 'Update Date'
    },
    product: {
      addItem: 'Add Product',
      addProduct: 'Add Product',
      category: 'Category',
      category1: 'Category 1',
      category2: 'Category 2',
      category3: 'Category 3',
      categoryForm: 'Category Form',
      categoryList: 'Category List',
      categoryManage: 'Category Manage',
      categoryManagement: 'Category Management',
      categoryName: 'Category Name',
      categoryNamePlaceholder: 'Please enter category name',
      categoryPlaceholder: 'Please select category',
      company: 'Company',
      confirmCopy: 'Confirm copy this product?',
      createBy: 'Create By',
      createTime: 'Create Time',
      description: 'Description',
      editItem: 'Edit Product',
      introPage: 'Intro Page',
      listTitle: 'Product List',
      name: 'Product Name',
      namePlaceholder: 'Please enter product name',
      price: 'Price',
      productCode: 'Product Code',
      productDetail: 'Product Detail',
      productImage: 'Product Image',
      publishStatus: 'Publish Status',
      remark: 'Remark',
      selectCategory: 'Select Category',
      selectCompany: 'Select Company',
      selectProduct: 'Select Product',
      sort: 'Sort',
      spec: 'Spec',
      status: 'Status',
      stock: 'Stock',
      tag: 'Tag',
      title: 'Product',
      updateBy: 'Update By',
      updateTime: 'Update Time'
    },
    tools: {
      dictionary: {
        title: 'Dictionary Management',
        addDict: 'Add Dict',
        editDict: 'Edit Dict',
        name: 'Name',
        type: 'Type',
        description: 'Description',
        sort: 'Sort',
        picture: 'Icon',
        value: 'Value',
        form: {
          name: { required: 'Please enter name' },
          type: { required: 'Please enter type' },
          value: { required: 'Please enter value' },
          description: { placeholder: 'Please enter description' },
          picture: { placeholder: 'Please upload icon' }
        }
      },
      watermark: {
        title: 'Watermark Extract',
        extract: 'Extract',
        extractMethod: 'Extract Method',
        brightness: 'Brightness',
        brightnessTip: 'Adjust brightness to enhance watermark',
        contrast: 'Contrast',
        contrastTip: 'Adjust contrast for clearer watermark',
        download: 'Download',
        originalImage: 'Original Image',
        resultImage: 'Result Image',
        threshold: 'Threshold',
        thresholdTip: 'Adjust threshold to distinguish watermark from background'
      }
    },
    session: {
      title: 'Session Management',
      sessionConfig: 'Session Config',
      sessionList: 'Session List',
      enableExpireTip: 'Enable Expire Tip',
      enableKickout: 'Enable Kickout',
      expireTipTime: 'Expire Tip Time (minutes)',
      maxDevices: 'Max Online Devices',
      timeout: 'Session Timeout (minutes)'
    },
    spotCheck: {
      list: 'Spot Check List'
    },
    about: {
      title: 'About',
      introduction: `RuoYi-Plus-Soybean is a modern, enterprise-level multi-tenant management system. It combines the powerful backend capabilities of RuoYi-Vue-Plus with the modern frontend features of Soybean Admin, providing developers with a complete enterprise management solution.`,
      projectInfo: {
        title: 'Project Info',
        version: 'Version',
        latestBuildTime: 'Latest Build Time',
        documentLink: 'Document Link',
        previewLink: 'Preview Link',
        repositoryLink: 'Repository Link'
      },
      prdDep: 'Production Dependency',
      devDep: 'Development Dependency'
    }
  },
  form: {
    required: 'Cannot be empty',
    userName: {
      required: 'Please enter user name',
      invalid: 'User name format is incorrect'
    },
    phone: {
      required: 'Please enter phone number',
      invalid: 'Phone number format is incorrect'
    },
    pwd: {
      required: 'Please enter password',
      invalid: '6-18 characters, including letters, numbers, and underscores'
    },
    confirmPwd: {
      required: 'Please enter password again',
      invalid: 'The two passwords are inconsistent'
    },
    code: {
      required: 'Please enter verification code',
      invalid: 'Verification code format is incorrect'
    },
    email: {
      required: 'Please enter email',
      invalid: 'Email format is incorrect'
    }
  },
  dropdown: {
    closeCurrent: 'Close Current',
    closeOther: 'Close Other',
    closeLeft: 'Close Left',
    closeRight: 'Close Right',
    closeAll: 'Close All',
    pin: 'Pin Tab',
    unpin: 'Unpin Tab'
  },
  icon: {
    themeConfig: 'Theme Configuration',
    themeSchema: 'Theme Schema',
    lang: 'Switch Language',
    fullscreen: 'Fullscreen',
    fullscreenExit: 'Exit Fullscreen',
    reload: 'Reload Page',
    collapse: 'Collapse Menu',
    expand: 'Expand Menu',
    pin: 'Pin',
    unpin: 'Unpin'
  },
  workflow: {
    definition: 'Process Definition',
    processCategory: 'Process Category',
    category: 'Process Category',
    noCategoryData: 'No process categories',
    serialNumber: 'Serial Number',
    dateRangePlaceholder: 'Start Time to End Time',
    processName: 'Process Name',
    searchPlaceholder: 'Please enter process name / keyword',
    startProcess: 'Start Process',
    processVersion: 'Process Version',
    noProcesses: 'No available processes',
    processDiagram: 'Process Diagram',
    processStatus: 'Process Status',
    starter: 'Starter',
    myProcesses: 'My Processes',
    monitor: 'Process Monitor',
    selectUser: 'Please select a user',
    suspend: 'Suspend',
    reject: 'Reject',
    complete: 'Complete',
    handle: 'Handle',
    view: 'View',
    withdraw: 'Withdraw',
    confirmWithdraw: 'Are you sure to withdraw this process?',
    noData: 'No data',
    fail: 'Operation failed',
    todo: 'To Do',
    done: 'Done',
    myApply: 'My Applications',
    ccSent: 'CC Sent',
    ccReceived: 'CC Received',
    urgency: {
      level: 'Urgency',
      general: 'General',
      urgent: 'Urgent',
      veryUrgent: 'Very Urgent'
    },
    status: {
      running: 'Running',
      pending: 'Pending',
      completed: 'Completed',
      cancelled: 'Cancelled',
      terminated: 'Terminated'
    },
    step: {
      name: 'Step Name'
    },
    form: {
      title: 'Form Title',
      saveSuccess: 'Saved successfully',
      submitSuccess: 'Submitted successfully',
      urgeSuccess: 'Urge sent successfully',
      withdrawSuccess: 'Withdrawn successfully',
      ccSuccess: 'CC sent successfully',
      opinion: 'Opinion',
      opinionPlaceholder: 'Please enter your opinion',
      efficiencyRating: 'Efficiency Rating',
      attachment: 'Attachment'
    },
    flowModal: {
      title: 'Select Process',
      name: 'Process Name',
      version: 'Version',
      category: 'Category',
      searchPlaceholder: 'Please enter process name',
      selectWarning: 'Please select a process'
    },
    appSelector: {
      title: 'Select Application',
      select: 'Select',
      appName: 'Application Name',
      category: 'Category',
      searchPlaceholder: 'Please enter application name',
      selectedApps: 'Selected Applications'
    },
    iconSelector: {
      title: 'Select Icon',
      selectWarning: 'Please select an icon',
      systemIcons: 'System Icons',
      myIcons: 'My Icons',
      favoriteIcons: 'Favorite Icons',
      preview: 'Preview'
    },
    transferSelector: {
      title: 'Transfer Process',
      sponsor: 'Sponsor',
      participant: 'Participant',
      message: 'Notification Message',
      messagePlaceholder: 'Please enter notification message',
      selectSponsor: 'Select Sponsor',
      clearSponsor: 'Clear Sponsor',
      selectParticipant: 'Select Participant',
      clearParticipant: 'Clear Participant',
      selectWarning: 'Please select participant',
      confirmTransfer: 'Are you sure you want to transfer?',
      transferSuccess: 'Transferred successfully',
      transferFailed: 'Transfer failed'
    },
    entrust: {
      title: 'Entrust Task',
      selectWarning: 'Please select an entrust user',
      success: 'Entrusted successfully',
      failed: 'Entrust failed',
      notSelected: 'Not selected',
      selectUser: 'Select Entrust User',
      clearUser: 'Clear Entrust User',
      messagePlaceholder: 'Please enter notification message'
    },
    bpmn: {
      fitView: 'Fit View',
      downloadBpmn: 'Download BPMN',
      downloadSvg: 'Download SVG'
    },
    userSelector: {
      title: 'Select User',
      searchPlaceholder: 'Search by user name or department',
      selected: 'Selected Users',
      clearAll: 'Clear All',
      selectHint: 'Selected {current}/{limit} users',
      limitWarning: 'You can select up to {limit} users'
    },
    external: {
      apply: 'External Apply',
      query: 'External Query'
    },
    freeflow: {
      targetUser: 'Target User',
      applicationList: 'Free Flow Applications',
      newApplication: 'New Application',
      application: 'Application',
      selectProcess: 'Select Process'
    },
    ledger: {
      dataView: 'Data View',
      export: 'Export'
    },
    relatedData: 'Related Data',
    step: {
      normal: 'Normal',
      type: 'Type'
    },
    stop: 'Stop',
    transfer: 'Transfer',
    back: 'Back',
    delegate: 'Delegate',
    favorite: {
      title: 'Title'
    },
    form: {
      agree: 'Agree',
      disagree: 'Disagree',
      quickOpinion: 'Quick Opinion',
      reason: 'Reason',
      relatedData: 'Related Data',
      title: 'Title',
      saveSuccess: 'Save Success',
      submitSuccess: 'Submit Success',
      urgeSuccess: 'Urge Success',
      withdrawSuccess: 'Withdraw Success',
      ccSuccess: 'CC Success',
      opinion: 'Opinion',
      opinionPlaceholder: 'Please input opinion',
      efficiencyRating: 'Efficiency Rating',
      attachment: 'Attachment'
    }
  },
  // 20260425-Contract Module i18n
  contract: {
    // Tab names
    tabs: {
      basic: 'Basic Info',
      payment: 'Payment',
      invoice: 'Invoice Management',
      task: 'Contract Tasks',
      workorder: 'Contract Work Orders',
      change: 'Contract Changes',
      settlement: 'Contract Settlement',
      performance: 'Contract Performance',
      risk: 'Contract Risk',
      archive: 'Contract Archive',
      presign: 'Pre-sign Management',
      executing: 'In Execution',
      postfulfill: 'Post-fulfillment',
      report: 'Contract Report',
      supply: 'Contract Supply',
      purchase: 'Contract Purchase',
      owner: 'Contract Owner',
      permission: 'Contract Permission',
      template: 'Contract Templates',
      counterparty: 'Counterparty Management',
      lifecycle: 'Full Lifecycle',
      sign: 'Contract Signing',
      dispute: 'Dispute Cases',
      stamp: 'Stamp Management',
      signEntry: 'Signing Entry',
      ai: 'AI Assistant'
    },
    // Invoice module
    invoice: {
      title: 'Invoice Management',
      type: {
        issue: 'Issue Invoice',
        receive: 'Receive Invoice'
      },
      invoiceType: {
        special: 'VAT Special Invoice',
        normal: 'VAT Normal Invoice'
      },
      certifyStatus: {
        pending: 'Pending',
        certified: 'Certified',
        rejected: 'Rejected'
      },
      addInvoice: 'Add Invoice',
      editInvoice: 'Edit Invoice',
      deleteInvoice: 'Delete Invoice',
      viewInvoice: 'View Invoice',
      invoiceNo: 'Invoice No',
      invoiceCode: 'Invoice Code',
      invoiceDate: 'Invoice Date',
      invoiceAmount: 'Invoice Amount',
      taxAmount: 'Tax Amount',
      totalAmount: 'Total Amount',
      remark: 'Remark'
    },
    // Task module
    task: {
      title: 'Contract Tasks',
      status: {
        pending: 'Pending',
        processing: 'Processing',
        completed: 'Completed',
        cancelled: 'Cancelled'
      },
      priority: {
        low: 'Low',
        medium: 'Medium',
        high: 'High',
        urgent: 'Urgent'
      },
      addTask: 'Add Task',
      editTask: 'Edit Task',
      deleteTask: 'Delete Task',
      taskName: 'Task Name',
      taskContent: 'Task Content',
      assignee: 'Assignee',
      dueDate: 'Due Date'
    },
    // Work order module
    workorder: {
      title: 'Contract Work Orders',
      status: {
        pending: 'Pending',
        processing: 'Processing',
        completed: 'Completed',
        closed: 'Closed'
      },
      addWorkorder: 'Add Work Order',
      editWorkorder: 'Edit Work Order',
      workorderNo: 'Work Order No',
      workorderTitle: 'Title',
      workorderType: 'Type'
    },
    // Change module
    change: {
      title: 'Contract Changes',
      status: {
        draft: 'Draft',
        pending: 'Pending Approval',
        approved: 'Approved',
        rejected: 'Rejected'
      },
      addChange: 'Add Change',
      editChange: 'Edit Change',
      changeNo: 'Change No',
      changeReason: 'Change Reason',
      changeAmount: 'Change Amount'
    },
    // Settlement module
    settlement: {
      title: 'Contract Settlement',
      status: {
        pending: 'Pending',
        processing: 'Processing',
        completed: 'Completed'
      },
      addSettlement: 'Add Settlement',
      settlementNo: 'Settlement No',
      settlementAmount: 'Settlement Amount'
    },
    // Performance module
    performance: {
      title: 'Contract Performance',
      status: {
        onTrack: 'On Track',
        delayed: 'Delayed',
        completed: 'Completed'
      },
      addPerformance: 'Add Record',
      performanceRate: 'Performance Rate'
    },
    // Risk module
    risk: {
      title: 'Contract Risk',
      level: {
        low: 'Low',
        medium: 'Medium',
        high: 'High',
        critical: 'Critical'
      },
      addRisk: 'Add Risk',
      riskDescription: 'Risk Description',
      riskLevel: 'Risk Level'
    },
    // Archive module
    archive: {
      title: 'Contract Archive',
      status: {
        archived: 'Archived',
        unarchived: 'Unarchived'
      },
      archiveContract: 'Archive Contract',
      restoreContract: 'Restore Contract'
    },
    // Sign module
    sign: {
      title: 'Contract Signing',
      status: {
        unsigned: 'Unsigned',
        signed: 'Signed',
        rejected: 'Rejected'
      },
      signContract: 'Sign Contract',
      viewSignature: 'View Signature'
    },
    // Dispute module
    dispute: {
      title: 'Dispute Cases',
      status: {
        pending: 'Pending',
        processing: 'Processing',
        resolved: 'Resolved',
        closed: 'Closed'
      },
      addDispute: 'Add Dispute',
      disputeNo: 'Dispute No',
      disputeType: 'Dispute Type'
    },
    // Stamp module
    stamp: {
      title: 'Stamp Management',
      addStamp: 'Add Stamp',
      stampName: 'Stamp Name',
      stampType: 'Stamp Type',
      stampNo: 'Stamp No'
    },
    // Common
    list: 'Contract List',
    add: 'Add Contract',
    edit: 'Edit Contract',
    delete: 'Delete Contract',
    detail: 'Contract Detail',
    dashboard: 'Contract Dashboard',
    plan: 'Contract Plan',
    name: 'Contract Name',
    no: 'Contract No',
    amount: 'Contract Amount',
    status: 'Status',
    startDate: 'Start Date',
    endDate: 'End Date',
    partyA: 'Party A',
    partyB: 'Party B',
    signDate: 'Sign Date',
    createTime: 'Create Time',
    updateTime: 'Update Time'
  },
  workflow: {
    fail: 'Operation failed',
    category: 'Category',
    processCategory: 'Workflow Category',
    addCategory: 'Add Category',
    addSubCategory: 'Add Subcategory',
    editCategory: 'Edit Category',
    categoryName: 'Category Name',
    categoryNameRequired: 'Please enter category name',
    parentCategory: 'Parent Category',
    selectParentCategory: 'Please select parent category',
    topCategory: 'Top Level',
    sortOrder: 'Sort Order',
    description: 'Description',
    searchPlaceholder: 'Please enter category name',
    fail: 'Operation failed'
  },
  datatable: {
    itemCount: 'Total {total} items'
  },
  price: {
    namePlaceholder: 'Please enter price name',
    productNamePlaceholder: 'Please enter product name',
    createByPlaceholder: 'Please enter creator',
    addPrice: 'Add Price',
    total: 'Total Prices',
    onlineTotal: 'Online Count',
    offlineTotal: 'Offline Count',
    selected: 'Selected',
    items: 'items',
    batchOnline: 'Batch Online',
    batchOffline: 'Batch Offline',
    batchDelete: 'Batch Delete',
    online: 'Online',
    offline: 'Offline',
    copy: 'Copy',
    deleteConfirm: 'Confirm delete this price?',
    name: 'Price Name',
    productName: 'Product Name',
    version: 'Version',
    createBy: 'Creator',
    createDate: 'Create Date',
    state: 'Status',
    action: 'Actions',
    copyTitle: 'Copy Price',
    copyConfirm: 'Confirm copy this price?',
    onlineSuccess: 'Online success',
    offlineSuccess: 'Offline success',
    batchOnlineSuccess: 'Batch online success',
    batchOfflineSuccess: 'Batch offline success',
    batchDeleteTitle: 'Batch Delete',
    batchDeleteConfirm: 'Confirm delete selected prices?',
    batchDeleteSuccess: 'Batch delete success',
    exportFileName: 'Price Data'
  },
  paneltable: {
    title: 'Home Panel List',
    id: 'ID',
    panelCode: 'Panel Code',
    panelName: 'Panel Name',
    isDefault: 'Default',
    createTime: 'Create Time',
    actions: 'Actions',
    yes: 'Yes',
    no: 'No',
    view: 'View',
    delete: 'Delete',
    confirmDelete: 'Confirm Delete?',
    cannotDeleteDefault: 'Cannot delete default panel',
    deleteSuccess: 'Deleted successfully',
    deleteFailed: 'Delete failed',
    newPanel: 'New Panel',
    refresh: 'Refresh',
    setAsDefault: 'Set as Default',
    panelNameRequired: 'Please enter panel name',
    remark: 'Remark',
    enterRemark: 'Enter remark',
    save: 'Save',
    cancel: 'Cancel',
    savedSuccess: 'Saved successfully',
    saveFailed: 'Save failed',
    backlog: 'Backlog',
    checkIn: 'Check In',
    business: 'Business',
    tasks: 'Tasks',
    comments: 'Comments',
    news: 'News',
    ranking: 'Ranking',
    meeting: 'Meeting',
    slideshow: 'Slideshow',
    files: 'Files',
    quickApp: 'Quick App'
  },
  appClassify: {
    title: 'App Classify',
    name: 'Name',
    code: 'Code',
    icon: 'Icon',
    sort: 'Sort',
    status: 'Status',
    addChild: 'Add Child',
    moveUp: 'Move Up',
    moveDown: 'Move Down',
    linkedApps: 'Linked Apps',
    linkApp: 'Link App',
    linkedAppsTitle: 'Linked Applications',
    unlinkApp: 'Unlink',
    unlinkConfirm: 'Confirm to unlink this application?',
    appIcon: 'App Icon',
    appName: 'App Name',
    linkTime: 'Link Time',
    noLinkedApps: 'No linked applications',
    batchLink: 'Batch Link',
    selectedCount: '{count} selected',
    treeTitle: 'App Classify Tree',
    tableTitle: 'App Classify List',
    searchPlaceholder: 'Please enter classify name',
    emptyTree: 'No classify data',
    batchDelete: 'Batch Delete',
    exportClassify: 'Export Classify',
    tipsTitle: 'Tips',
    tipsContent: 'Please select a classify on the left to view its children, or click Add to create a new one.',
    deleteConfirm: 'Are you sure to delete the selected classifies? This action cannot be undone.',
    exportSuccess: 'Export Success',
    selectApps: 'Please select apps first',
    addClassify: 'Add Classify',
    editClassify: 'Edit Classify',
    parentId: 'Parent Classify',
    parentIdPlaceholder: 'Please select parent classify',
    namePlaceholder: 'Please enter classify name',
    codePlaceholder: 'Please enter classify code',
    iconPlaceholder: 'Please select an icon',
    color: 'Color',
    backgroundColor: 'Background Color',
    preview: 'Preview',
    previewTitle: 'Style Preview',
    previewText: 'Classify Name',
    styleConfig: 'Style Config',
    styleType: 'Style Type',
    iconSize: 'Icon Size',
    showIcon: 'Show Icon',
    showName: 'Show Name',
    showBackground: 'Show Background',
    borderRadius: 'Border Radius',
    padding: 'Padding',
    addSubClassify: 'Add Sub Classify',
    noSubClassify: 'No sub classify',
    subClassifyCount: 'Sub Classify Count',
    noId: 'Classify ID is required',
    detailTitle: 'Classify Detail',
    basicInfo: 'Basic Info',
    rootClassify: 'Top Classify',
    notFound: 'Classify not found'
  },
  agenda: {
    reportDept: 'report dept'
  },
  ai: {
    change: 'change',
    error: 'error',
    info: 'info',
    name: 'name',
    placeholder: 'placeholder',
    try: 'try',
    welcome: 'welcome'
  },
  basics: {
    basic_info: 'basic_info',
    birthday: 'birthday',
    company: 'company',
    contact: 'contact',
    current_address: 'current_address',
    department: 'department',
    email: 'email',
    job_no: 'job_no',
    landline: 'landline',
    native_place: 'native_place',
    phone: 'phone',
    position_info: 'position_info',
    sex: 'sex',
    user_role: 'user_role',
    we_chat: 'we_chat'
  },
  chart: {
    js: 'js'
  },
  computed: {
    fieldChar: 'field char',
    fieldEmpty: 'field empty',
    fieldExist: 'field exist'
  },
  crm: {
    menu: {
      advancedCapability: 'advanced capability',
      collectionManagement: 'collection management',
      contactManagement: 'contact management',
      contractManagement: 'contract management',
      customerManagement: 'customer management',
      customerMarketing: 'customer marketing',
      customerOrder: 'customer order',
      customerProduct: 'customer product',
      customerProject: 'customer project',
      customerPurchase: 'customer purchase',
      customerService: 'customer service',
      customerTask: 'customer task',
      dashboard: 'dashboard',
      dataAnalysis: 'data analysis',
      followupRecord: 'followup record',
      invoiceManagement: 'invoice management',
      leadManagement: 'lead management',
      opportunityBoard: 'opportunity board',
      paymentManagement: 'payment management',
      publicPool: 'public pool',
      quoteManagement: 'quote management',
      workOrder: 'work order'
    },
    moduleName: 'module name',
    personalSetting: {
      title: 'Personal Setting'
    }
  },
  default: {
    cancel: 'cancel',
    cleanUp: 'clean up',
    direction: 'direction',
    ok: 'ok'
  },
  designer: {
    childEmpty: 'child empty',
    clearWarn: 'clear warn',
    comList: 'com list',
    component: 'component',
    customProps: 'custom props',
    dragEmpty: 'drag empty',
    event: 'event',
    form: 'form',
    json: 'json',
    name: 'name',
    props: 'props',
    rule: 'rule',
    search: 'search',
    style: 'style',
    type: 'type',
    unload: 'unload',
    validate: 'validate'
  },
  event: {
    create: 'create',
    info: 'info',
    list: 'list',
    placeholder: 'placeholder',
    saveMsg: 'save msg',
    title: 'title',
    type: 'type'
  },
  fc: {
    el: 'el'
  },
  fetch: {
    action: 'action',
    actionRequired: 'action required',
    beforeFetch: 'before fetch',
    config: 'config',
    data: 'data',
    dataType: 'data type',
    headers: 'headers',
    method: 'method',
    onError: 'on error',
    optionsType: {
      fetch: 'fetch'
    },
    parse: 'parse',
    preview: 'preview',
    previewEmpty: 'preview empty',
    query: 'query',
    requestFailed: 'request failed',
    response: 'response',
    test: 'test'
  },
  form: {
    appendChild: 'append child',
    componentMode: 'component mode',
    document: 'document',
    formMode: 'form mode',
    htmlMode: 'html mode',
    code: { required: 'Please input code' },
    pwd: { required: 'Please input password' },
    confirmPwd: { required: 'Please input password again' }
  },
  gpt: {
    gptIntro: 'gpt intro',
    gptTitle: 'gpt title',
    openGPTIntro: 'open g p t intro',
    openGPTTitle: 'open g p t title'
  },
  language: {
    add: 'add',
    batchRemove: 'batch remove',
    name: 'name',
    select: 'select'
  },
  menu: {
    component: 'component',
    tree: 'tree'
  },
  message: {
    AICutoutImage: 'a i cutout image',
    AICutoutImageTips: 'a i cutout image tips',
    BeginnerGuide: 'beginner guide',
    ColorFillImage: 'color fill image',
    ColorFillImageTips: 'color fill image tips',
    OnlineSupport: 'online support',
    QRCode: 'q r code',
    QRCodeTips: 'q r code tips',
    Shortcuts: 'shortcuts',
    Suggestions: 'suggestions',
    TeamTemplate: 'team template',
    UserGuide: 'user guide',
    addBodyText: 'add body text',
    addSubtitle: 'add subtitle',
    addTitle: 'add title',
    all: 'all',
    allPages: 'all pages',
    barCode: 'bar code',
    barCodeTips: 'bar code tips',
    blankEdges: 'blank edges',
    circularText: 'circular text',
    clear: 'clear',
    close: 'close',
    codeContent: 'code content',
    codeMargin: 'code margin',
    codeStyle: 'code style',
    completeImageCutout: 'complete image cutout',
    createDesign: 'create design',
    currentPage: 'current page',
    difference: 'difference',
    direction: 'direction',
    download: 'download',
    dragAndDropFiles: 'drag and drop files',
    draggingCanvas: 'dragging canvas',
    edit: 'edit',
    endOfContent: 'end of content',
    errorRate: 'error rate',
    exportFormat: 'export format',
    exportImages: 'export images',
    exportPDF: 'export p d f',
    exportPSD: 'export p s d',
    exportRange: 'export range',
    files: 'files',
    group: 'group',
    help: 'help',
    hideBloodsLine: 'hide bloods line',
    hideSafeLine: 'hide safe line',
    hollowOut: 'hollow out',
    hollowOutText: 'hollow out text',
    horizontalText: 'horizontal text',
    ignoreBloods: 'ignore bloods',
    image: 'image',
    imageLimit2MTips: 'image limit2 m tips',
    imageQuality: 'image quality',
    imageResolution: 'image resolution',
    intersection: 'intersection',
    layer: 'layer',
    material: 'material',
    model: 'model',
    module: 'module',
    myBookmarks: 'my bookmarks',
    myBookmarksMat: 'my bookmarks mat',
    myBookmarksText: 'my bookmarks text',
    myPurchasesMat: 'my purchases mat',
    myPurchasesText: 'my purchases text',
    myTemplate: 'my template',
    nonMargin: 'non margin',
    pages: 'pages',
    quantityPerPage: 'quantity per page',
    rawImage: 'raw image',
    recommendImages: 'recommend images',
    recommendMat: 'recommend mat',
    recommendText: 'recommend text',
    redo: 'redo',
    referenceLine: 'reference line',
    resultImage: 'result image',
    ruler: 'ruler',
    searchImages: 'search images',
    searchLayer: 'search layer',
    searchMat: 'search mat',
    searchText: 'search text',
    searchTools: 'search tools',
    selectFileUpload: 'select file upload',
    selfRange: 'self range',
    shape: 'shape',
    showBloodsLine: 'show bloods line',
    showSafeLine: 'show safe line',
    standardMargin: 'standard margin',
    subtitle: 'subtitle',
    teamTemplates: 'team templates',
    template: 'template',
    text: 'text',
    title: 'title',
    tool: 'tool',
    transverse: 'transverse',
    undo: 'undo',
    ungroup: 'ungroup',
    union: 'union',
    uploadFiles: 'upload files',
    uploadImages: 'upload images',
    uploading: 'uploading',
    verticalText: 'vertical text',
    xor: 'xor'
  },
  personalSetting: {
    title: 'Personal Setting',
    appClassifySetting: {
      appHome: {
        app: 'app',
        name: 'name',
        permission: 'permission'
      },
      appImage: {
        image: 'image',
        link: 'link',
        permission: 'permission',
        platform: 'platform'
      },
      appPage: {
        app: 'app',
        name: 'name',
        permission: 'permission',
        style: 'style',
        url: 'url'
      },
      feature: {
        app: 'app',
        image: 'image',
        name: 'name',
        permission: 'permission'
      },
      featureTopic: {
        app: 'app',
        image: 'image',
        name: 'name',
        permission: 'permission'
      },
      floating: {
        app: 'app',
        name: 'name',
        pages: 'pages',
        permission: 'permission',
        style: 'style'
      },
      home: {
        carouselSource: 'carousel source',
        newsSource: 'news source',
        panelApps: 'panel apps'
      },
      im: {
        apps: 'apps',
        permission: 'permission',
        position: 'position'
      },
      party: {
        app: 'app',
        name: 'name',
        permission: 'permission'
      },
      personal: {
        bottomApps: 'bottom apps',
        topApps: 'top apps'
      },
      tabs: {
        appHome: 'app home',
        appImage: 'app image',
        appPage: 'app page',
        feature: 'feature',
        featureTopic: 'feature topic',
        floating: 'floating',
        home: 'home',
        im: 'im',
        party: 'party',
        personal: 'personal',
        topic: 'topic'
      },
      title: 'title',
      topic: {
        app: 'app',
        category: 'category',
        intro: 'intro',
        permission: 'permission',
        style: 'style',
        title: 'title',
        url: 'url'
      }
    }
  },
  props: {
    cancel: 'cancel',
    clear: 'clear',
    copy: 'copy',
    custom: 'custom',
    delete: 'delete',
    error: 'error',
    export: 'export',
    field: 'field',
    hide: 'hide',
    import: 'import',
    key: 'key',
    ok: 'ok',
    preview: 'preview',
    reset: 'reset',
    save: 'save',
    size: 'size',
    style: 'style',
    submit: 'submit',
    success: 'success',
    value: 'value'
  },
  recruit: {
    age: 'age',
    agePlaceholder: 'age placeholder',
    applyNow: 'apply now',
    applyNum: 'apply num',
    applyResume: 'apply resume',
    basicInfo: 'basic info',
    benefits: 'benefits',
    contact: 'contact',
    contactEmail: 'contact email',
    contactInfo: 'contact info',
    contactPhone: 'contact phone',
    currentCompany: 'current company',
    currentCompanyPlaceholder: 'current company placeholder',
    currentPosition: 'current position',
    currentPositionPlaceholder: 'current position placeholder',
    education: 'education',
    educationPlaceholder: 'education placeholder',
    email: 'email',
    emailPlaceholder: 'email placeholder',
    expectedInfo: 'expected info',
    expectedLocation: 'expected location',
    expectedLocationPlaceholder: 'expected location placeholder',
    expectedPosition: 'expected position',
    expectedPositionPlaceholder: 'expected position placeholder',
    major: 'major',
    majorPlaceholder: 'major placeholder',
    name: 'name',
    namePlaceholder: 'name placeholder',
    noResume: 'no resume',
    notFound: 'not found',
    phone: 'phone',
    phonePlaceholder: 'phone placeholder',
    postDescription: 'post description',
    postType: 'post type',
    publishTime: 'publish time',
    recruitNum: 'recruit num',
    requirements: 'requirements',
    school: 'school',
    schoolPlaceholder: 'school placeholder',
    searchPlaceholder: 'search placeholder',
    selfEvaluation: 'self evaluation',
    selfEvaluationPlaceholder: 'self evaluation placeholder',
    sex: 'sex',
    sexPlaceholder: 'sex placeholder',
    submitResume: 'submit resume',
    targetPosition: 'target position',
    totalPositions: 'total positions',
    viewCount: 'view count',
    workAddress: 'work address',
    workYears: 'work years',
    workYearsPlaceholder: 'work years placeholder'
  },
  struct: {
    configured: 'configured',
    editText: 'edit text',
    errorMsg: 'error msg',
    only: 'only',
    title: 'title'
  },
  style: {
    applyCanvasToAll: 'apply canvas to all',
    autoScaleDisplay: 'auto scale display',
    average: 'average',
    axis: 'axis',
    background: {
      image: 'image',
      name: 'name',
      placeholder: 'placeholder',
      position: 'position',
      repeat: 'repeat',
      size: 'size'
    },
    bevel: 'bevel',
    bgColor: 'bg color',
    blackAndWhite: 'black and white',
    bleedingLine: 'bleeding line',
    blendMode: 'blend mode',
    bold: 'bold',
    border: 'border',
    borderColor: 'border color',
    borderRadius: 'border radius',
    borderStyle: 'border style',
    borderThickness: 'border thickness',
    bottom: 'bottom',
    bottomAlign: 'bottom align',
    bright: 'bright',
    brightness: 'brightness',
    brownie: 'brownie',
    byShape: 'by shape',
    canvas: 'canvas',
    canvasFill: 'canvas fill',
    canvasMask: 'canvas mask',
    canvasSize: 'canvas size',
    center: 'center',
    centerHorizontal: 'center horizontal',
    clearFormat: 'clear format',
    code: 'code',
    codeColor: 'code color',
    codeValue: 'code value',
    collage: 'collage',
    color: 'color',
    colorNumber: 'color number',
    colorSelect: 'color select',
    colorful: 'colorful',
    concaveConvex: 'concave convex',
    contrast: 'contrast',
    cornerStyle: 'corner style',
    cropImage: 'crop image',
    customize: 'customize',
    cut: 'cut',
    dashedBorder: 'dashed border',
    decoration: {
      '': '',
      name: 'name'
    },
    decreaseFontSize: 'decrease font size',
    decreaseIndent: 'decrease indent',
    down: 'down',
    enableBorder: 'enable border',
    enableFilters: 'enable filters',
    enableGradient: 'enable gradient',
    enableMask: 'enable mask',
    enableShading: 'enable shading',
    enableShadow: 'enable shadow',
    enableStroke: 'enable stroke',
    family: {
      '': ''
    },
    fillet: 'fillet',
    flipHorizontal: 'flip horizontal',
    flipVertical: 'flip vertical',
    font: {
      align: 'align',
      family: 'family',
      height: 'height',
      name: 'name',
      preview: 'preview',
      size: 'size',
      spacing: 'spacing'
    },
    formatPainter: 'format painter',
    fuzzyDistance: 'fuzzy distance',
    gradientAngle: 'gradient angle',
    graphScale: 'graph scale',
    grayscale: 'grayscale',
    h: 'h',
    height: 'height',
    highlight: 'highlight',
    horizontal: 'horizontal',
    horizontalPosition: 'horizontal position',
    horizontalShadow: 'horizontal shadow',
    horizontalSpace: 'horizontal space',
    hue: 'hue',
    increaseFontSize: 'increase font size',
    increaseIndent: 'increase indent',
    inversion: 'inversion',
    italic: 'italic',
    kodachrome: 'kodachrome',
    layer: 'layer',
    leftAlign: 'left align',
    lineThickness: 'line thickness',
    lockAspectRatio: 'lock aspect ratio',
    luminosity: 'luminosity',
    margin: 'margin',
    maskColor: 'mask color',
    matrix: 'matrix',
    maximumSizeLimit: 'maximum size limit',
    minimumSizeLimit: 'minimum size limit',
    miter: 'miter',
    mode: 'mode',
    noise: 'noise',
    opacity: 'opacity',
    originalSizeDisplay: 'original size display',
    overflow: {
      '': '',
      name: 'name'
    },
    padding: 'padding',
    pixel: 'pixel',
    polaroid: 'polaroid',
    position: 'position',
    previewDisplay: 'preview display',
    randomGeneration: 'random generation',
    randomShape: 'random shape',
    replaceimage: 'replaceimage',
    resetStyle: 'reset style',
    rightAlign: 'right align',
    rightAngle: 'right angle',
    rotationAngle: 'rotation angle',
    round: 'round',
    safetyLine: 'safety line',
    saturation: 'saturation',
    scale: 'scale',
    sepia: 'sepia',
    setAsBg: 'set as bg',
    shadingImage: 'shading image',
    shadingMode: 'shading mode',
    shadow: {
      '': '',
      classic: 'classic',
      extend: 'extend',
      flat: 'flat',
      mode: 'mode',
      name: 'name',
      solid: 'solid',
      vague: 'vague',
      x: 'x',
      y: 'y'
    },
    shadowColor: 'shadow color',
    sharpening: 'sharpening',
    size: 'size',
    solidBorder: 'solid border',
    specialEffects: 'special effects',
    strength: 'strength',
    strikethrough: 'strikethrough',
    strokeColor: 'stroke color',
    strokeWidth: 'stroke width',
    style: 'style',
    technicolor: 'technicolor',
    template: 'template',
    top: 'top',
    topAlign: 'top align',
    underline: 'underline',
    unit: 'unit',
    unlockAspectRatio: 'unlock aspect ratio',
    up: 'up',
    vague: 'vague',
    variance: 'variance',
    vertical: 'vertical',
    verticalCenter: 'vertical center',
    verticalPosition: 'vertical position',
    verticalShadow: 'vertical shadow',
    verticalSpace: 'vertical space',
    vintageColor: 'vintage color',
    w: 'w',
    weight: {
      '': '',
      name: 'name'
    },
    width: 'width'
  },
  tableOptions: {
    add: 'add',
    addBottom: 'add bottom',
    addLeft: 'add left',
    addRight: 'add right',
    addTop: 'add top',
    batchMerge: 'batch merge',
    batchRmCol: 'batch rm col',
    batchRmRow: 'batch rm row',
    batchSplit: 'batch split',
    handle: 'handle'
  },
  validate: {
    autoRequired: 'auto required',
    message: 'message',
    mode: 'mode',
    modes: {
      email: 'email',
      integer: 'integer',
      ip: 'ip',
      len: 'len',
      lowercase: 'lowercase',
      max: 'max',
      maxLen: 'max len',
      min: 'min',
      minLen: 'min len',
      negative: 'negative',
      number: 'number',
      pattern: 'pattern',
      phone: 'phone',
      positive: 'positive',
      uppercase: 'uppercase',
      url: 'url',
      validator: 'validator'
    },
    requiredPlaceholder: 'required placeholder',
    rule: 'rule',
    types: {
      boolean: 'boolean',
      number: 'number',
      string: 'string'
    }
  },
  warning: {
    beforeFetch: 'before fetch',
    fetch: 'fetch',
    fetchData: 'fetch data',
    fetchDataType: 'fetch data type',
    fetchParse: 'fetch parse',
    fetchQuery: 'fetch query',
    language: 'language',
    name: 'name'
  },
  waterMark: {
    setting: {
      angle: 'angle',
      name: 'name',
      position: {
        full: 'full',
        label: 'label',
        lb: 'lb',
        lt: 'lt',
        rb: 'rb',
        rt: 'rt'
      },
      size: 'size'
    },
    text: 'text'
  },
  websocket: {
    max_connections_per_minute: 'max_connections_per_minute',
    max_global_connections: 'max_global_connections',
    max_ip_connections: 'max_ip_connections',
    max_user_connections: 'max_user_connections'
  },
  workflow: {
    back: 'back',
    delegate: 'delegate',
    favorite: {
      title: 'title'
    },
    form: {
      agree: 'agree',
      disagree: 'disagree',
      quickOpinion: 'quick opinion',
      reason: 'reason',
      relatedData: 'related data'
    },
    freeflow: {
      application: 'application',
      selectProcess: 'select process'
    },
    ledger: {
      dataView: 'data view',
      export: 'export'
    },
    relatedData: 'related data',
    step: {
      normal: 'normal',
      type: 'type'
    },
    stop: 'stop',
    transfer: 'transfer'
  }
};

export default local;
