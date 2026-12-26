/** The global namespace for the app */
declare namespace App {
  /** Theme namespace */
  namespace Theme {
    type ColorPaletteNumber = import('@sa/color').ColorPaletteNumber;

    /** NaiveUI theme overrides that can be specified in preset */
    type NaiveUIThemeOverride = import('naive-ui').GlobalThemeOverrides;

    /** Theme setting */
    interface ThemeSetting {
      /** Theme scheme */
      themeScheme: UnionKey.ThemeScheme;
      /** grayscale mode */
      grayscale: boolean;
      /** colour weakness mode */
      colourWeakness: boolean;
      /** Whether to recommend color */
      recommendColor: boolean;
      /** Theme color */
      themeColor: string;
      /** Theme radius */
      themeRadius: number;
      /** Other color */
      otherColor: OtherColor;
      /** Whether info color is followed by the primary color */
      isInfoFollowPrimary: boolean;
      /** Layout */
      layout: {
        /** Layout mode */
        mode: UnionKey.ThemeLayoutMode;
        /** Scroll mode */
        scrollMode: UnionKey.ThemeScrollMode;
      };
      /** Page */
      page: {
        /** Whether to show the page transition */
        animate: boolean;
        /** Page animate mode */
        animateMode: UnionKey.ThemePageAnimateMode;
      };
      /** 20261120-chenweihua：顶页浮空间隙（开启后工作台整页四周内边距，默认关闭） */
      homeFloat: {
        /** Whether to enable */
        visible: boolean;
        /** Gap size (px) */
        size: number;
      };
      /** Header */
      header: {
        /** Header height */
        height: number;
        /** Header breadcrumb */
        breadcrumb: {
          /** Whether to show the breadcrumb */
          visible: boolean;
          /** Whether to show the breadcrumb icon */
          showIcon: boolean;
        };
        /** Multilingual */
        multilingual: {
          /** Whether to show the multilingual */
          visible: boolean;
        };
        globalSearch: {
          /** Whether to show the GlobalSearch */
          visible: boolean;
        };
      };
      /** Tab */
      tab: {
        /** Whether to show the tab */
        visible: boolean;
        /**
         * Whether to cache the tab
         *
         * If cache, the tabs will get from the local storage when the page is refreshed
         */
        cache: boolean;
        /** Tab height */
        height: number;
        /** Tab mode */
        mode: UnionKey.ThemeTabMode;
        /** Whether to close tab by middle click */
        closeTabByMiddleClick: boolean;
      };
      /** Fixed header and tab */
      fixedHeaderAndTab: boolean;
      /** Sider */
      sider: {
        /** Inverted sider */
        inverted: boolean;
        /** Sider width */
        width: number;
        /** Collapsed sider width */
        collapsedWidth: number;
        /** Sider width when the layout is 'vertical-mix', 'top-hybrid-sidebar-first', or 'top-hybrid-header-first' */
        mixWidth: number;
        /**
         * Collapsed sider width when the layout is 'vertical-mix', 'top-hybrid-sidebar-first', or
         * 'top-hybrid-header-first'
         */
        mixCollapsedWidth: number;
        /** Child menu width when the layout is 'vertical-mix', 'top-hybrid-sidebar-first', or 'top-hybrid-header-first' */
        mixChildMenuWidth: number;
        /** Whether to auto select the first submenu */
        autoSelectFirstMenu: boolean;
      };
      /** Footer */
      footer: {
        /** Whether to show the footer */
        visible: boolean;
        /** Whether fixed the footer */
        fixed: boolean;
        /** Footer height */
        height: number;
        /**
         * Whether float the footer to the right when the layout is 'top-hybrid-sidebar-first' or
         * 'top-hybrid-header-first'
         */
        right: boolean;
      };
      /** Font size settings for different areas */
      fontSize: {
        /** Base font size (px) */
        base: number;
        /** Header area font size (px) */
        header: number;
        /** Sider/menu area font size (px) */
        sider: number;
        /** Tab area font size (px) */
        tab: number;
        /** Content area font size (px) */
        content: number;
      };
      /** Global background settings */
      background: {
        /** Background type */
        type: 'color' | 'gradient' | 'image' | 'none';
        /** Background color (when type is 'color') */
        color?: string;
        /** Background gradient (when type is 'gradient') */
        gradient?: string;
        /** Background image URL (when type is 'image') */
        image?: string;
        /** Background repeat */
        repeat?: 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
        /** Background size */
        size?: 'cover' | 'contain' | 'auto';
        /** Background position */
        position?: string;
      };
      /** Menu (sider) background settings */
      menuBackground: {
        /** Background type */
        type: 'color' | 'gradient' | 'image' | 'none';
        /** Background color */
        color?: string;
        /** Background gradient */
        gradient?: string;
        /** Background image URL */
        image?: string;
        /** Background repeat */
        repeat?: 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
        /** Background size */
        size?: 'cover' | 'contain' | 'auto';
        /** Background position */
        position?: string;
      };
      /** Menu icon size (px) */
      menuIconSize: number;
      /** Menu item height (px) */
      menuItemHeight: number;
      /** Menu (sider) text color: empty means keep the system default color */
      menuTextColor: string;
      /** Menu active text color: empty falls back to menuTextColor */
      activeTextColor: string;
      /** Menu active background color: empty means keep the system default active background */
      activeBgColor: string;
      /** Watermark */
      watermark: {
        /** Whether to show the watermark */
        visible: boolean;
        /** Watermark text */
        text: string;
        /** Whether to use user name as watermark text */
        enableUserName: boolean;
        /** Whether to use current time as watermark text */
        enableTime: boolean;
        /** Time format for watermark text */
        timeFormat: string;
      };
      table: {
        /** Whether to show the table border */
        bordered: boolean;
        /** Whether to show the table bottom border */
        bottomBordered: boolean;
        /** Whether to show the table single column */
        singleColumn: boolean;
        /** Whether to show the table single line */
        singleLine: boolean;
        /** Whether to show the table size */
        size: UnionKey.ThemeTableSize;
        /** Whether to show the table striped */
        striped: boolean;
      };
      /** define some theme settings tokens, will transform to css variables */
      tokens: {
        light: ThemeSettingToken;
        dark?: {
          [K in keyof ThemeSettingToken]?: Partial<ThemeSettingToken[K]>;
        };
      };
    }

    interface OtherColor {
      info: string;
      success: string;
      warning: string;
      error: string;
    }

    interface ThemeColor extends OtherColor {
      primary: string;
    }

    type ThemeColorKey = keyof ThemeColor;

    type ThemePaletteColor = {
      [key in ThemeColorKey | `${ThemeColorKey}-${ColorPaletteNumber}`]: string;
    };

    type BaseToken = Record<string, Record<string, string>>;

    interface ThemeSettingTokenColor {
      /** the progress bar color, if not set, will use the primary color */
      nprogress?: string;
      container: string;
      layout: string;
      inverted: string;
      'base-text': string;
    }

    interface ThemeSettingTokenBoxShadow {
      header: string;
      sider: string;
      tab: string;
    }

    interface ThemeSettingToken {
      colors: ThemeSettingTokenColor;
      boxShadow: ThemeSettingTokenBoxShadow;
    }

    type ThemeTokenColor = ThemePaletteColor & ThemeSettingTokenColor;

    /** Theme token CSS variables */
    type ThemeTokenCSSVars = {
      colors: ThemeTokenColor & { [key: string]: string };
      boxShadow: ThemeSettingTokenBoxShadow & { [key: string]: string };
    };
  }

  /** Global namespace */
  namespace Global {
    type VNode = import('vue').VNode;
    type RouteLocationNormalizedLoaded = import('vue-router').RouteLocationNormalizedLoaded;
    type RouteKey = import('@elegant-router/types').RouteKey;
    type RouteMap = import('@elegant-router/types').RouteMap;
    type RoutePath = import('@elegant-router/types').RoutePath;
    type LastLevelRouteKey = import('@elegant-router/types').LastLevelRouteKey;

    /** The router push options */
    type RouterPushOptions = {
      query?: Record<string, string>;
      params?: Record<string, string>;
    };

    /** The global header props */
    interface HeaderProps {
      /** Whether to show the logo */
      showLogo?: boolean;
      /** Whether to show the menu toggler */
      showMenuToggler?: boolean;
      /** Whether to show the menu */
      showMenu?: boolean;
    }

    /** The global menu */
    type Menu = {
      /**
       * The menu key
       *
       * Equal to the route key
       */
      key: string;
      /** The menu label */
      label: string;
      /** The menu i18n key */
      i18nKey?: I18n.I18nKey | null;
      /** The route key */
      routeKey: RouteKey;
      /** The route path */
      routePath: RoutePath;
      /** The menu icon */
      icon?: () => VNode;
      /** The menu children */
      children?: Menu[];
    };

    type Breadcrumb = Omit<Menu, 'children'> & {
      options?: Breadcrumb[];
    };

    /** Tab route */
    type TabRoute = Pick<RouteLocationNormalizedLoaded, 'name' | 'path' | 'meta'> &
      Partial<Pick<RouteLocationNormalizedLoaded, 'fullPath' | 'query' | 'matched'>>;

    /** The global tab */
    type Tab = {
      /** The tab id */
      id: string;
      /** The tab label */
      label: string;
      /**
       * The new tab label
       *
       * If set, the tab label will be replaced by this value
       */
      newLabel?: string;
      /**
       * The old tab label
       *
       * when reset the tab label, the tab label will be replaced by this value
       */
      oldLabel?: string;
      /** The tab route key */
      routeKey: LastLevelRouteKey;
      /** The tab route path */
      routePath: RouteMap[LastLevelRouteKey];
      /** The tab route full path */
      fullPath: string;
      /** The tab fixed index */
      fixedIndex?: number | null;
      /**
       * Tab icon
       *
       * Iconify icon
       */
      icon?: string;
      /**
       * Tab local icon
       *
       * Local icon
       */
      localIcon?: string;
      /** I18n key */
      i18nKey?: I18n.I18nKey | null;
    };

    /** Form rule */
    type FormRule = import('naive-ui').FormItemRule;

    /** The global dropdown key */
    type DropdownKey =
      'closeCurrent' | 'closeOther' | 'closeLeft' | 'closeRight' | 'closeAll' | 'pin' | 'unpin' | 'openInNewWindow';
  }

  /**
   * I18n namespace
   *
   * Locales type
   */
  namespace I18n {
    type RouteKey = import('@elegant-router/types').RouteKey;

    type LangType = 'en-US' | 'zh-CN';

    type LangOption = {
      label: string;
      key: LangType;
    };

    type I18nRouteKey = Exclude<RouteKey, 'root' | 'not-found'>;

    type FormMsg = {
      required: string;
      invalid: string;
      tooltip?: string;
    };

    type Schema = {
      workflow: Record<string, any>; // both
      contract: Record<string, any>; // both
      paneltable: Record<string, any>; // both
      appClassify: Record<string, any>; // both
      agenda: Record<string, any>; // both
      ai: Record<string, any>; // both
      basics: Record<string, any>; // both
      chart: Record<string, any>; // both
      computed: Record<string, any>; // both
      crm: Record<string, any>; // both
      default: Record<string, any>; // both
      designer: Record<string, any>; // both
      event: Record<string, any>; // both
      fc: Record<string, any>; // both
      fetch: Record<string, any>; // both
      gpt: Record<string, any>; // both
      language: Record<string, any>; // both
      message: Record<string, any>; // both
      personalSetting: Record<string, any>; // both
      props: Record<string, any>; // both
      recruit: Record<string, any>; // both
      struct: Record<string, any>; // both
      style: Record<string, any>; // both
      tableOptions: Record<string, any>; // both
      validate: Record<string, any>; // both
      warning: Record<string, any>; // both
      waterMark: Record<string, any>; // both
      websocket: Record<string, any>; // both
      selector: Record<string, any>; // both
      wecom: Record<string, any>; // both
      calendar: Record<string, any>; // both
      oa: Record<string, any>; // both
      portal: Record<string, any>; // both
      price?: Record<string, any>; // en-only
      system: {
        title: string;
        updateTitle: string;
        updateContent: string;
        updateConfirm: string;
        updateCancel: string;
      };
      common: {
        addError?: string; // zh-only
        all: string; // both
        back?: string; // zh-only
        company: string; // both
        confirmRemove?: string; // zh-only
        contact: string; // both
        copyError?: string; // zh-only
        createTime?: string; // zh-only
        deleteError?: string; // zh-only
        disable?: string; // zh-only
        editSuccess?: string; // zh-only
        enable?: string; // zh-only
        expand?: string; // zh-only
        getDataError?: string; // zh-only
        getError?: string; // zh-only
        inputPlaceholder?: string; // zh-only
        items?: string; // zh-only
        keyword?: string; // zh-only
        loadFailed?: string; // zh-only
        loadingError?: string; // zh-only
        loginFailed?: string; // zh-only
        loginSuccess?: string; // zh-only
        manage?: string; // zh-only
        moveDown?: string; // zh-only
        moveToBottom?: string; // zh-only
        moveToTop?: string; // zh-only
        moveUp?: string; // zh-only
        operateSuccess?: string; // zh-only
        operationError?: string; // zh-only
        operationSuccess?: string; // zh-only
        paramError?: string; // zh-only
        position_info: string; // both
        print?: string; // zh-only
        remove?: string; // zh-only
        resetSuccess?: string; // zh-only
        saveError?: string; // zh-only
        selectDepartment: string; // both
        selectPlaceholder?: string; // zh-only
        sort?: string; // zh-only
        updateError?: string; // zh-only
        upload: string; // both
        uploadFail?: string; // zh-only
        uploadFailed?: string; // zh-only
        uploadSuccess?: string; // zh-only
        userDetail: string; // both
        user_role: string; // both
        view?: string; // zh-only
        success?: string; // zh-only
        total?: string; // zh-only
        unknown: string; // both
        fail?: string; // zh-only
        invalid?: string; // zh-only
        pending?: string; // zh-only
        approved?: string; // zh-only
        rejected?: string; // zh-only
        ok?: string; // zh-only
        year?: string; // zh-only
        loading: string; // both
        submit: string; // both
        select: string; // both
        copy: string; // both
        clearSelection: string; // both
        copySuccess: string; // both
        saveFailed: string; // both
        deleteFailed: string; // both
        operateError: string; // both
        operationFailed: string; // both
        action: string;
        add: string;
        addSuccess: string;
        backToHome: string;
        accessSystem: string;
        batchDelete: string;
        import: string;
        export: string;
        importSuccess: string;
        importFail: string;
        importTemplate: string;
        downloadTemplate: string;
        importResult: string;
        importEnd: string;
        importFormat: string;
        importSize: string;
        importTip: string;
        exportSuccess: string;
        exportFail: string;
        updateExisting: string;
        cancel: string;
        close: string;
        check: string;
        expandColumn: string;
        columnSetting: string;
        config: string;
        login: string;
        confirm: string;
        save: string;
        delete: string;
        deleteSuccess: string;
        confirmDelete: string;
        edit: string;
        download: string;
        warning: string;
        error: string;
        index: string;
        keywordSearch: string;
        logout: string;
        logoutConfirm: string;
        lookForward: string;
        modify: string;
        modifySuccess: string;
        noData: string;
        operate: string;
        pleaseCheckValue: string;
        refresh: string;
        reset: string;
        search: string;
        switch: string;
        tip: string;
        trigger: string;
        update: string;
        updateSuccess: string;
        saveSuccess: string;
        noChange: string;
        userCenter: string;
        yesOrNo: {
          yes: string;
          no: string;
        };
        second: string;
        selected: string;
        anyRecords: string;
        clear: string;
        noSelectRecord: string;
        /** 图标按钮无障碍标签 */
        ariaLabel: {
          close: string;
          delete: string;
          edit: string;
          save: string;
          refresh: string;
          search: string;
          add: string;
          upload: string;
          download: string;
          export: string;
          import: string;
          copy: string;
          settings: string;
          more: string;
          expand: string;
          collapse: string;
          prev: string;
          next: string;
          confirm: string;
          cancel: string;
          back: string;
          filter: string;
          fullscreen: string;
          help: string;
          menu: string;
          notification: string;
          star: string;
          share: string;
          print: string;
          reset: string;
        };
        selectAll: string;
      };
      request: {
        logout: string;
        logoutMsg: string;
        logoutWithModal: string;
        logoutWithModalMsg: string;
        refreshToken: string;
        tokenExpired: string;
      };
      theme: {
        themeDrawerTitle: string;
        tabs: {
          appearance: string;
          layout: string;
          general: string;
          preset: string;
        };
        appearance: {
          themeSchema: { title: string } & Record<UnionKey.ThemeScheme, string>;
          grayscale: string;
          colourWeakness: string;
          themeColor: {
            title: string;
            followPrimary: string;
          } & Record<Theme.ThemeColorKey, string>;
          recommendColor: string;
          recommendColorDesc: string;
          themeRadius: {
            title: string;
          };
          preset: {
            title: string;
            apply: string;
            applySuccess: string;
            [key: string]:
              | {
                  name: string;
                  desc: string;
                }
              | string;
          };
        };
        layout: {
          layoutMode: { title: string } & Record<UnionKey.ThemeLayoutMode, string> & {
              [K in `${UnionKey.ThemeLayoutMode}_detail`]: string;
            };
          tab: {
            title: string;
            visible: string;
            cache: string;
            cacheTip: string;
            height: string;
            mode: { title: string } & Record<UnionKey.ThemeTabMode, string>;
            closeByMiddleClick: string;
            closeByMiddleClickTip: string;
          };
          header: {
            title: string;
            height: string;
            breadcrumb: {
              visible: string;
              showIcon: string;
            };
          };
          sider: {
            title: string;
            inverted: string;
            width: string;
            collapsedWidth: string;
            mixWidth: string;
            mixCollapsedWidth: string;
            mixChildMenuWidth: string;
            autoSelectFirstMenu: string;
            autoSelectFirstMenuTip: string;
          };
          footer: {
            title: string;
            visible: string;
            fixed: string;
            height: string;
            right: string;
          };
          content: {
            title: string;
            scrollMode: { title: string; tip: string } & Record<UnionKey.ThemeScrollMode, string>;
            page: {
              animate: string;
              mode: { title: string } & Record<UnionKey.ThemePageAnimateMode, string>;
            };
            fixedHeaderAndTab: string;
          };
        };
        general: {
          fontSize: Record<string, any>; // both
          menuHeight: Record<string, any>; // both
          gradientEditor: Record<string, any>; // both
          background: Record<string, any>; // both
          menuBackground: Record<string, any>; // both
          menuSettings: Record<string, any>; // both
          title: string;
          watermark: {
            title: string;
            visible: string;
            text: string;
            enableUserName: string;
            enableTime: string;
            timeFormat: string;
          };
          multilingual: {
            title: string;
            visible: string;
          };
          globalSearch: {
            title: string;
            visible: string;
          };
          // 20261120-chenweihua：顶页浮空间隙设置文案（通用面板开关+间隙值）
          homeFloat: {
            title: string;
            size: string;
          };
        };
        configOperation: {
          copyConfig: string;
          copySuccessMsg: string;
          resetConfig: string;
          resetSuccessMsg: string;
        };
        tablePropsTitle: string;
        table: {
          size: { title: string } & Record<UnionKey.ThemeTableSize, string>;
          bordered: string;
          bottomBordered: string;
          singleColumn: string;
          singleLine: string;
          striped: string;
        };
      };
      route: Record<string, string>;
      menu: Record<string, string>;
      dict: Record<string, Record<string, string>>;
      page: {
        price: Record<string, any>; // both
        product: Record<string, any>; // both
        tools: Record<string, any>; // both
        session: Record<string, any>; // both
        spotCheck: Record<string, any>; // both
        notification: Record<string, any>; // both
        appAdmin: Record<string, any>; // both
        appClassify: Record<string, any>; // both
        cms: Record<string, any>; // both
        contextMenu: Record<string, any>; // both
        menuAdmin: Record<string, any>; // both
        module: Record<string, any>; // both
        paneltable: Record<string, any>; // both
        personalSetting?: Record<string, any>; // zh-only
        common: {
          remarkPlaceholder: string; // both
          id: string;
          createBy: string;
          createTime: string;
          updateBy: string;
          updateTime: string;
          remark: string;
          form: {
            remark: FormMsg;
          };
        };
        login: {
          ssoPwdLogin: Record<string, any>; // both
          common: {
            forgetPassword: string; // both
            loginBtn: string; // both
            rememberMe: string; // both
            title: string;
            subTitle: string;
            loginOrRegister: string;
            register: string;
            userNamePlaceholder: string;
            phonePlaceholder: string;
            codePlaceholder: string;
            passwordPlaceholder: string;
            confirmPasswordPlaceholder: string;
            codeLogin: string;
            confirm: string;
            back: string;
            validateSuccess: string;
            loginSuccess: string;
            welcomeBack: string;
          };
          pwdLogin: {
            wechatLogin: string; // both
            qqLogin: string; // both
            weiboLogin: string; // both
            title: string;
            rememberMe: string;
            forgetPassword: string;
            register: string;
            otherAccountLogin: string;
            otherLoginMode: string;
            superAdmin: string;
            admin: string;
            user: string;
          };
          codeLogin: {
            title: string;
            getCode: string;
            reGetCode: string;
            sendCodeSuccess: string;
            imageCodePlaceholder: string;
          };
          register: {
            title: string;
            agreement: string;
            protocol: string;
            policy: string;
          };
          resetPwd: {
            title: string;
          };
          bindWeChat: {
            title: string;
          };
        };
        home: {
          allMeetings: string; // both
          meetingRoom: string; // both
          meetingStatus: string; // both
          meetingTopic: string; // both
          moreDetails: string; // both
          myFiles: string; // both
          noFiles: string; // both
          noSchedule: string; // both
          rankingList: string; // both
          recentFiles: string; // both
          refreshData: string; // both
          sharedFiles: string; // both
          shrinkPool: string; // both
          startTime: string; // both
          systemMonitor: string; // both
          todaySchedule: string; // both
          messageReadAllConfirm: string; // both
          branchDesc: string;
          greeting: string;
          weatherDesc: string;
          projectCount: string;
          todo: string;
          message: string;
          downloadCount: string;
          registerCount: string;
          schedule: string;
          study: string;
          work: string;
          rest: string;
          entertainment: string;
          visitCount: string;
          turnover: string;
          dealCount: string;
          projectNews: {
            title: string;
            moreNews: string;
            desc1: string;
            desc2: string;
            desc3: string;
            desc4: string;
            desc5: string;
          };
          creativity: string;
        };
        system: {
          menuBadge: Record<string, any>; // both
          menuType: Record<string, any>; // both
          client: {
            title: string;
            clientId: string;
            clientKey: string;
            clientSecret: string;
            grantTypeList: string;
            deviceType: string;
            activeTimeout: string;
            timeout: string;
            status: string;
            form: {
              clientId: FormMsg;
              clientKey: FormMsg;
              clientSecret: FormMsg;
              grantTypeList: FormMsg;
              deviceType: FormMsg;
              activeTimeout: FormMsg;
              timeout: FormMsg;
              status: FormMsg;
            };
            addClient: string;
            editClient: string;
          };
          config: {
            title: string;
            configName: string;
            configKey: string;
            configValue: string;
            configType: string;
            remark: string;
            createTime: string;
            refreshCache: string;
            refreshCacheSuccess: string;
            form: {
              configId: FormMsg;
              configName: FormMsg;
              configKey: FormMsg;
              configValue: FormMsg;
              configType: FormMsg;
              remark: FormMsg;
            };
            addConfig: string;
            editConfig: string;
          };
          dept: {
            empty: string;
            title: string;
            parentId: string;
            deptName: string;
            orderNum: string;
            deptCategory: string;
            leader: string;
            phone: string;
            email: string;
            status: string;
            sort: string;
            createTime: string;
            expandAll: string;
            collapseAll: string;
            form: {
              parentId: FormMsg;
              deptName: FormMsg;
              orderNum: FormMsg;
              deptCategory: FormMsg;
              leader: FormMsg;
              phone: FormMsg;
              email: FormMsg;
              status: FormMsg;
              sort: FormMsg;
              deptId: FormMsg;
            };
            error: {
              getDeptDataFail: string;
              getDeptUserDataFail: string;
            };
            placeholder: {
              defaultLeaderPlaceHolder: string;
              addDataLeaderPlaceHolder: string;
              deptUserIsEmptyLeaderPlaceHolder: string;
            };
            addDept: string;
            editDept: string;
          };
          dict: {
            title: string;
            dictTypeTitle: string;
            dictName: string;
            dictType: string;
            status: string;
            remark: string;
            createTime: string;
            refreshCacheSuccess: string;
            refreshCache: string;
            confirmDeleteDictType: string;
            data: {
              title: string;
              label: string;
              value: string;
              dictSort: string;
              isDefault: string;
              listClass: string;
              cssClass: string;
              status: string;
              remark: string;
              createTime: string;
            };
            form: {
              dictId: FormMsg;
              dictCode: FormMsg;
              dictName: FormMsg;
              dictType: FormMsg;
              status: FormMsg;
              remark: FormMsg;
              dictLabel: FormMsg;
              dictValue: FormMsg;
              dictSort: FormMsg;
              isDefault: FormMsg;
              listClass: FormMsg;
              cssClass: FormMsg;
            };
            addDict: string;
            editDict: string;
            addDictData: string;
            editDictData: string;
            addDictType: string;
            newDictType: string;
            editDictType: string;
            exportDictType: string;
            refreshDictType: string;
            dictTypeIsEmpty: string;
          };
          menu: {
            copyMenu?: string; // zh-only
            copyNewName?: string; // zh-only
            copyNewNamePlaceholder?: string; // zh-only
            extend: Record<string, any>; // both
            style: Record<string, any>; // both
            verify: Record<string, any>; // both
            title: string;
            parentId: string;
            iconType: string;
            menuName: string;
            icon: string;
            orderNum: string;
            perms: string;
            component: string;
            path: string;
            layout: string;
            externalPath: string;
            query: string;
            iframeQuery: string;
            isFrame: string;
            isCache: string;
            menuType: string;
            visible: string;
            status: string;
            createTime: string;
            cache: string;
            noCache: string;
            rootName: string;
            buttonPermissionList: string;
            emptyMenu: string;
            menuDetail: string;
            cascadeDeleteContent: string;
            iconifyTip: string;
            isFrameTip: string;
            isCacheTip: string;
            visibleTip: string;
            statusTip: string;
            permsTip: string;
            componentTip: string;
            pathTip: string;
            layoutTip: string;
            form: {
              parentId: FormMsg;
              menuType: FormMsg;
              menuIds: FormMsg;
              icon: FormMsg;
              menuName: FormMsg;
              orderNum: FormMsg;
              perms: FormMsg;
              isFrame: FormMsg;
              path: FormMsg;
              component: FormMsg;
              query: FormMsg;
              isCache: FormMsg;
              visible: FormMsg;
              status: FormMsg;
              permission: FormMsg;
            };
            placeholder: {
              iconifyIconPlaceholder: string;
              localIconPlaceholder: string;
              queryKey: string;
              queryValue: string;
              queryIframe: string;
            };
            directory: string;
            menu: string;
            button: string;
            addMenu: string;
            addChildMenu: string;
            editMenu: string;
            cascadeDelete: string;
          };
          notice: {
            title: string;
            noticeTitle: string;
            noticeType: string;
            noticeContent: string;
            status: string;
            createTime: string;
            form: {
              noticeTitle: FormMsg;
              noticeType: FormMsg;
              noticeContent: FormMsg;
              status: FormMsg;
            };
            addNotice: string;
            editNotice: string;
          };
          oss: {
            title: string;
            fileName: string;
            originalName: string;
            fileSuffix: string;
            url: string;
            createTime: string;
            service: string;
            form: {
              file: FormMsg;
            };
            upload: string;
            preview: string;
            download: string;
            copy: string;
            copySuccess: string;
          };
          ossConfig: {
            title: string;
            configKey: string;
            accessKey: string;
            secretKey: string;
            bucketName: string;
            prefix: string;
            endpoint: string;
            domain: string;
            isHttps: string;
            region: string;
            status: string;
            remark: string;
            createTime: string;
            form: {
              configKey: FormMsg;
              accessKey: FormMsg;
              secretKey: FormMsg;
              bucketName: FormMsg;
              prefix: FormMsg;
              endpoint: FormMsg;
              domain: FormMsg;
              isHttps: FormMsg;
              region: FormMsg;
              status: FormMsg;
              remark: FormMsg;
            };
            addOssConfig: string;
            editOssConfig: string;
          };
          post: {
            title: string;
            postCode: string;
            postName: string;
            postSort: string;
            status: string;
            remark: string;
            createTime: string;
            form: {
              postCode: FormMsg;
              postName: FormMsg;
              postSort: FormMsg;
              status: FormMsg;
              remark: FormMsg;
            };
            addPost: string;
            editPost: string;
          };
          role: {
            title: string;
            roleName: string;
            roleKey: string;
            roleSort: string;
            status: string;
            remark: string;
            menuPermission: string;
            dataScope: string;
            createTime: string;
            form: {
              roleName: FormMsg;
              roleKey: FormMsg;
              roleSort: FormMsg;
              status: FormMsg;
              remark: FormMsg;
              menuIds: FormMsg;
              deptIds: FormMsg;
            };
            addRole: string;
            editRole: string;
            configPermission: string;
            authorizedUsers: string;
            selectMenuPermission: string;
            selectDataScope: string;
            selectDeptPermission: string;
          };
          tenant: {
            title: string;
            tenantName: string;
            tenantId: string;
            contactUserName: string;
            contactPhone: string;
            companyName: string;
            licenseNumber: string;
            address: string;
            intro: string;
            domain: string;
            packageId: string;
            expireTime: string;
            accountCount: string;
            status: string;
            createTime: string;
            form: {
              tenantName: FormMsg;
              contactUserName: FormMsg;
              contactPhone: FormMsg;
              companyName: FormMsg;
              licenseNumber: FormMsg;
              address: FormMsg;
              intro: FormMsg;
              domain: FormMsg;
              packageId: FormMsg;
              expireTime: FormMsg;
              accountCount: FormMsg;
              status: FormMsg;
            };
            addTenant: string;
            editTenant: string;
          };
          tenantPackage: {
            title: string;
            packageName: string;
            menuIds: string;
            remark: string;
            status: string;
            createTime: string;
            form: {
              packageName: FormMsg;
              menuIds: FormMsg;
              status: FormMsg;
              remark: FormMsg;
            };
            addTenantPackage: string;
            editTenantPackage: string;
            statusChangeSuccess: string;
          };
          user: {
            loginName: string; // both
            selectLower: string; // both
            selectSuperior: string; // both
            title: string;
            userName: string;
            nickName: string;
            deptName: string;
            phonenumber: string;
            status: string;
            createTime: string;
            password: string;
            confirmPassword: string;
            sex: string;
            roleIds: string;
            postIds: string;
            email: string;
            avatar: string;
            remark: string;
            form: {
              userName: FormMsg;
              nickName: FormMsg;
              deptId: FormMsg;
              phonenumber: FormMsg;
              status: FormMsg;
              password: FormMsg;
              confirmPassword: FormMsg;
              sex: FormMsg;
              roleIds: FormMsg;
              postIds: FormMsg;
              email: FormMsg;
              remark: FormMsg;
            };
            addUser: string;
            editUser: string;
            resetPassword: string;
            importUsers: string;
            exportTemplate: string;
            importSuccess: string;
            statusChangeSuccess: string;
          };
        };
        about: {
          title: string;
          introduction: string;
          projectInfo: {
            title: string;
            version: string;
            latestBuildTime: string;
            documentLink: string;
            previewLink: string;
            repositoryLink: string;
          };
          prdDep: string;
          devDep: string;
        };
      };
      form: {
        appendChild: string; // both
        componentMode: string; // both
        document: string; // both
        formMode: string; // both
        htmlMode: string; // both
        required: string;
        userName: FormMsg;
        phone: FormMsg;
        pwd: FormMsg;
        confirmPwd: FormMsg;
        code: FormMsg;
        email: FormMsg;
      };
      dropdown: Record<Global.DropdownKey, string>;
      icon: {
        themeConfig: string;
        themeSchema: string;
        lang: string;
        fullscreen: string;
        fullscreenExit: string;
        reload: string;
        collapse: string;
        expand: string;
        pin: string;
        unpin: string;
      };
      datatable?: {
        itemCount: string;
      };
      fileLibrary: {
        authority: {
          addUser: string;
          admin: string;
          confirmRemoveContent: string;
          confirmRemoveTitle: string;
          loadUsersFailed: string;
          noPermissionSettings: string;
          normalUser: string;
          permission: string;
          remove: string;
          role: string;
          saveFailed: string;
          saveSettings: string;
          saveSuccess: string;
          title: string;
          userName: string;
          userPickerInDevelopment: string;
          userRemoved: string;
          username: string;
        };
        contextMenu: {
          addCommonUse: string;
          addFavorite: string;
          copy: string;
          copyFolderUrl: string;
          cut: string;
          enterFolder: string;
          favorite: string;
          folderLog: string;
          newExcelSheet: string;
          newFolder: string;
          newPptPresentation: string;
          newWordDoc: string;
          open: string;
          openFile: string;
          paste: string;
          permanentDelete: string;
          property: string;
          rename: string;
          restore: string;
          reupload: string;
          share: string;
          shareToOthers: string;
          unfavorite: string;
          viewRealPath: string;
        };
        deleteProgress: {
          completed: string;
          completedPartial: string;
          countUnit: string;
          deletedCount: string;
          deleting: string;
          failedCount: string;
          summary: string;
          summaryWithFailure: string;
          title: string;
          totalCount: string;
        };
        favorite: {
          favoriteTime: string;
          goToLibrary: string;
          loadFailed: string;
          noFiles: string;
          removeFailed: string;
          removed: string;
        };
        fileInfo: {
          createTime: string;
          creator: string;
          fileName: string;
          filePath: string;
          fileSize: string;
          fileType: string;
          folder: string;
          title: string;
          typeFallback: string;
          typeGif: string;
          typeJpeg: string;
          typeJpg: string;
          typePng: string;
          typeRar: string;
          typeTxt: string;
          typeZip: string;
          updateTime: string;
        };
        fileList: {
          clickToCopyFileNum: string;
          copyFailed: string;
          copyUnsupported: string;
          creator: string;
          fileNum: string;
          fileNumCopied: string;
          name: string;
          noFiles: string;
          size: string;
          type: string;
          updateTime: string;
        };
        fileType: {
          file: string;
          folder: string;
          image: string;
          text: string;
          zip: string;
        };
        header: {
          ascend: string;
          clicked: string;
          deleteSelected: string;
          descend: string;
          downloadSelected: string;
          newShare: string;
          searchPlaceholder: string;
          selectAll: string;
          selectAllInDevelopment: string;
          sortByDate: string;
          sortByName: string;
          sortBySize: string;
        };
        log: {
          action: {
            delete: string;
            download: string;
            edit: string;
            rename: string;
            share: string;
            upload: string;
            view: string;
          };
          export: string;
          exportInDevelopment: string;
          invalidFileId: string;
          ipAddress: string;
          loadFailed: string;
          noLogs: string;
          noOperationLogs: string;
          operationTime: string;
          operationType: string;
          operator: string;
          remark: string;
          title: string;
          viewLog: string;
        };
        nav: {
          allFiles: string;
          clearRecycleBin: string;
          common: string;
          myFavorites: string;
          myShares: string;
          newFolder: string;
          recent: string;
          recycleBin: string;
          sharedWithMe: string;
        };
        recent: {
          accessTime: string;
          loadFailed: string;
          noRecords: string;
        };
        recycle: {
          alreadyEmpty: string;
          confirmClear: string;
          confirmClearContent: string;
          confirmClearTitle: string;
          confirmDelete: string;
          confirmDeleteContent: string;
          confirmDeleteTitle: string;
          deleteTime: string;
          empty: string;
          loadFailed: string;
          permanentlyDeleted: string;
          restoreFailed: string;
          restored: string;
          selectFilesToDelete: string;
          selectFilesToRestore: string;
        };
        search: {
          enterKeyword: string;
          failed: string;
          mockFileName: string;
          mockFolderName: string;
          noResult: string;
          placeholder: string;
        };
        sort: {
          byCreateTime: string;
          byCreateTimeDesc: string;
          byName: string;
          byNameDesc: string;
          byUpdateTime: string;
          byUpdateTimeDesc: string;
        };
        uploader: {
          dropHint: string;
          fileTooLarge: string;
          requestFailed: string;
          sizeLimit: string;
          unexpectedError: string;
          uploadFailed: string;
          uploadFile: string;
          uploadSuccess: string;
        };
        virtualList: {
          folderIconAlt: string;
        };
      };
      filemanager: {
        version: Record<string, any>; // both
        comment: Record<string, any>; // both
        admin: Record<string, any>; // both
        mindmap: Record<string, any>; // both
        shareLink: Record<string, any>; // both
        filter: Record<string, any>; // both
        inherit: Record<string, any>; // both
        tags: Record<string, any>; // both
        auth: {
          accessPermission: string;
          batchSetFailed: string;
          batchSetSuccess: string;
          batchSetting: string;
          companyGrade: string;
          createPermission: string;
          deletePermission: string;
          deptGrade: string;
          dialogTitle: string;
          downloadPermission: string;
          editPermission: string;
          enterLevelValue: string;
          enterLevelValuePlaceholder: string;
          filterNotImplemented: string;
          filterView: string;
          gradeName: string;
          loadFailed: string;
          loadRolesFailed: string;
          notAdded: string;
          owner: string;
          ownerPermission: string;
          scopeDept: string;
          scopePersonnel: string;
          scopeRole: string;
          selectAtLeastOnePermission: string;
          selectCompanyGrade: string;
          selectDeptGrade: string;
          selectRole: string;
          selectRolePlaceholder: string;
          selectUserGrade: string;
          setFailed: string;
          setSuccess: string;
          userGrade: string;
        };
        clipboard: {
          copied: string;
          cut: string;
          moveSuccess: string;
        };
        column: {
          fileName: string;
          fileSize: string;
          fileType: string;
          updateTime: string;
        };
        commandBar: {
          clearRecycleBin: string;
          create: string;
          displayColumns: string;
          excelSheet: string;
          newFolder: string;
          pptPresentation: string;
          scanPhysicalFiles: string;
          searchPlaceholder: string;
          sortAsc: string;
          sortBy: string;
          sortDesc: string;
          uploadFile: string;
          uploadFolder: string;
          viewContent: string;
          viewDetails: string;
          viewGallery: string;
          viewGrid: string;
          viewLargeIcons: string;
          viewList: string;
          viewMediumIcons: string;
          views: string;
          viewSmallIcons: string;
          viewTiles: string;
          wordDoc: string;
        };
        commonUse: {
          added: string;
          removed: string;
        };
        contextMenu: {
          edit: string; // both
          log: string; // both
          version: string; // both
          inspector: string; // both
          comment: string; // both
          inherit: string; // both
          cut: string;
          moveTo: string;
          open: string;
          paste: string;
          rename: string;
          restorePosition: string;
          setPermission: string;
          share: string;
          shareTo: string;
          viewLog: string;
        };
        copy: {
          copiedItems: string;
          copyTo: string;
          failed: string;
        };
        density: {
          compact: string;
          spacious: string;
          standard: string;
        };
        dialog: {
          clearRecycleContent: string; // both
          cancelShareContent: string;
          clearRecycleTitle: string;
          deleteFileTitle: string;
          permanentDeleteContent: string;
          scanCompleted: string;
          scanFailed: string;
          scanFilesContent: string;
          scanFilesTitle: string;
          scanning: string;
          startScan: string;
        };
        download: {
          batchFailed: string; // both
          batchCompleted: string;
          batchStarted: string;
          selectFirst: string;
          started: string;
        };
        drag: {
          moveFailed: string;
          movedToFolder: string;
          noMoveIntoFolderPermission: string;
          noMovePartialPermission: string;
          noMovePermission: string;
          positionAdjusted: string;
          positionRestored: string;
          restoreFailed: string;
          updateSortFailed: string;
        };
        empty: {
          createFolder: string;
          hint: string;
          shortcut: string;
          title: string;
          titleReadOnly: string;
          upload: string;
        };
        excel: {
          currentSheet: string;
          dataRange: string;
          dataSelector: string;
          deleteNotImplemented: string;
          exportData: string;
          exportFailed: string;
          exportFailedWithReason: string;
          exportSuccess: string;
          fileName: string;
          filePath: string;
          getListFailed: string;
          getListFailedWithReason: string;
          load: string;
          loadSelector: string;
          loadSuccess: string;
          noExportableData: string;
          promptSelectorName: string;
          readFailed: string;
          readFailedWithReason: string;
          saveFailed: string;
          saveFailedWithReason: string;
          saveSelector: string;
          saveSuccess: string;
          selectDataAndColumns: string;
          selectExcelFile: string;
          selectExcelFileHint: string;
          selectedColumns: string;
          selectorName: string;
          sheet: string;
          sheetCount: string;
          uploadFailed: string;
          uploadSuccess: string;
        };
        favorite: {
          added: string;
          removed: string;
        };
        fileType: {
          audio: string;
          excel: string;
          file: string;
          folder: string;
          image: string;
          other: string;
          pdf: string;
          ppt: string;
          text: string;
          video: string;
          word: string;
          zip: string;
        };
        folder: {
          createFailed: string;
          createSuccess: string;
          namePlaceholder: string;
        };
        inspector: {
          authority: string;
          currentDir: string;
          fileCount: string;
          fileDetail: string;
          log: string;
          noFileSelected: string;
          open: string;
          path: string;
          share: string;
          totalSize: string;
        };
        integrity: {
          actionCompleted: string;
          batchDeleteContent: string;
          batchDeleteRecords: string;
          batchDeleteSuccess: string;
          batchDeleteTitle: string;
          batchForceRebuildHistorical: string;
          batchRebuildContent: string;
          batchRebuildHistorical: string;
          batchRebuildTitle: string;
          batchRegenerate: string;
          batchRegenerateContent: string;
          batchRegenerateTitle: string;
          canRegenerate: string;
          checkAllFiles: string;
          checkCompleted: string;
          checkFailed: string;
          checkFailedWithReason: string;
          checkPathSummary: string;
          checking: string;
          cleanOrphaned: string;
          clearSelection: string;
          columnCountLabel: string;
          confirmDeleteContent: string;
          confirmDeleteTitle: string;
          confirmForceRebuild: string;
          confirmRegenerateContent: string;
          confirmRegenerateTitle: string;
          createTime: string;
          currentCheckPath: string;
          currentProcessing: string;
          existingFiles: string;
          existingFilesTitle: string;
          fail: string;
          failTag: string;
          fileCountLabel: string;
          fileIdLabel: string;
          fileIdMissing: string;
          fileSize: string;
          fileStatus: string;
          finishAndRefresh: string;
          forceBatchRebuild: string;
          forceRebuildContent: string;
          forceRebuildExistingContent: string;
          forceRebuildExistingTitle: string;
          forceRebuildTitle: string;
          lastModified: string;
          missingFiles: string;
          missingFilesList: string;
          missingFilesTitle: string;
          noResult: string;
          notExcelSkipped: string;
          parentPath: string;
          pending: string;
          processCompleted: string;
          processCompletedTitle: string;
          processCompletedWithSkipped: string;
          processNameUnrecognized: string;
          processRebuilt: string;
          processing: string;
          processingTag: string;
          progress: string;
          rebuildDone: string;
          rebuildFailed: string;
          regenerate: string;
          regenerateFailed: string;
          regenerateSuccess: string;
          selectExcelFile: string;
          selectFilesToDelete: string;
          selectFilesToForceRebuild: string;
          selectFilesToRebuild: string;
          selectFilesToRegenerate: string;
          selectFolder: string;
          selectFolderPlaceholder: string;
          selectOneFile: string;
          selectedFiles: string;
          startCheck: string;
          startDownload: string;
          success: string;
          successTag: string;
          title: string;
          totalFileCount: string;
          totalFiles: string;
          unselectAll: string;
          viewExcel: string;
        };
        library: {
          addPermission: string;
          authListFailed: string;
          authListFailedWithReason: string;
          authRemoveFailed: string;
          authRemoveFailedWithReason: string;
          authRemoveSuccess: string;
          authSetFailed: string;
          authSetFailedWithReason: string;
          authSetSuccess: string;
          authTarget: string;
          authType: string;
          authTypeDept: string;
          authTypeRole: string;
          authTypeUser: string;
          cleanFailed: string;
          cleanFailedWithReason: string;
          cleanedOrphaned: string;
          clickToUpload: string;
          columnCount: string;
          columnCreateSuccess: string;
          columnListFailed: string;
          columnListFailedWithReason: string;
          columnName: string;
          columnNamePlaceholder: string;
          columns: string;
          createColumn: string;
          createLibrary: string;
          createSuccess: string;
          deleteColumnConfirm: string;
          deleteConfirm: string;
          deleteFailedWithReason: string;
          deleteFileConfirm: string;
          deleteMissingConfirm: string;
          deletedRecords: string;
          description: string;
          descriptionPlaceholder: string;
          detailFailed: string;
          detailFailedWithReason: string;
          downloading: string;
          dropFileHere: string;
          editColumn: string;
          editLibrary: string;
          enterColumnName: string;
          enterLibraryName: string;
          enterSearchKeyword: string;
          enterTargetId: string;
          fileCount: string;
          fileList: string;
          fileUpload: string;
          libraryName: string;
          libraryNamePlaceholder: string;
          libraryPermissionSetting: string;
          listFailed: string;
          listFailedWithReason: string;
          manageColumns: string;
          noDescription: string;
          noFiles: string;
          noMatch: string;
          operateFailed: string;
          permDelete: string;
          permRead: string;
          permShare: string;
          permWrite: string;
          permission: string;
          permissionSetting: string;
          preview: string;
          remove: string;
          removeAuthConfirm: string;
          searchFailed: string;
          searchFailedWithReason: string;
          searchFileNamePlaceholder: string;
          searchResults: string;
          selectAtLeastOnePermission: string;
          selectColumnPlaceholder: string;
          selectLibraryFirst: string;
          targetId: string;
          targetIdPlaceholder: string;
          uploadFailed: string;
          uploadFailedWithReason: string;
          uploadSuccess: string;
        };
        list: {
          loadFailed: string;
        };
        log: {
          accessCount: string;
          description: string;
          downloadCount: string;
          editCount: string;
          fileLogTitle: string;
          fileName: string;
          folderLogTitle: string;
          ipAddress: string;
          loadFailed: string;
          noRecords: string;
          operationTime: string;
          operationType: string;
          operator: string;
          targetFile: string;
          title: string;
          totalCount: string;
          unknownOperation: string;
        };
        logType: {
          copy: string;
          create: string;
          delete: string;
          download: string;
          edit: string;
          favorite: string;
          move: string;
          paste: string;
          permissionUpdate: string;
          preview: string;
          read: string;
          rename: string;
          share: string;
          unfavorite: string;
        };
        move: {
          failed: string;
          movedItems: string;
          success: string;
        };
        office: {
          create: string;
          createFailed: string;
          createFailedNoId: string;
          createSuccess: string;
          enterFileName: string;
          fileName: string;
          fileNamePlaceholder: string;
          fileType: string;
          newDocument: string;
          newExcelSheet: string;
          newPptPresentation: string;
          newWordDoc: string;
        };
        page: {
          dropToUpload: string;
          loadingFiles: string;
          title: string;
        };
        preview: {
          excelFailed: string;
          legacyXlsUnsupported: string;
          loadFailed: string;
          noWorksheet: string;
          pdfAlt: string;
          pdfFailed: string;
          pptxFailed: string;
          pptxNotImplemented: string;
          wordFailed: string;
        };
        recycle: {
          clearFailed: string;
          cleared: string;
          movedToBin: string;
          movedToBinSingle: string;
          permanentlyDeleted: string;
          restoreFailed: string;
          restored: string;
        };
        rename: {
          failed: string;
          placeholder: string;
          success: string;
        };
        selectionBar: {
          move: string;
          selectedItems: string;
          share: string;
        };
        selector: {
          confirmSelection: string;
          demoFolder: string;
          demoMultiple: string;
          demoSelected: string;
          demoSingle: string;
          demoTitle: string;
          dialogTitle: string;
          fileTypePlaceholder: string;
          filterDoc: string;
          filterImage: string;
          filterVideo: string;
          filterZip: string;
          loadFailed: string;
          searchPlaceholder: string;
          selectFileFirst: string;
          selectedFiles: string;
        };
        share: {
          cancelFailed: string;
          cancelled: string;
          confirmShare: string;
          createFailed: string;
          createSuccess: string;
          downloadPermission: string;
          editPermission: string;
          expiry: string;
          expiryPlaceholder: string;
          external: string;
          fileName: string;
          internal: string;
          password: string;
          passwordPlaceholder: string;
          selectUser: string;
          selectUserLabel: string;
          selectUserPlaceholder: string;
          shareFile: string;
          shareToUser: string;
          shareType: string;
          toUserFailed: string;
          toUserSuccess: string;
        };
        sideNav: {
          adminConsole: string; // both
          shortCommon: string; // both
          shortFavorite: string; // both
          shortMyShares: string; // both
          shortRecent: string; // both
          shortSharedToMe: string; // both
          quotaUsed: string; // both
          quotaUnlimited: string; // both
          allFiles: string;
          commonFiles: string;
          group: {
            tags: string; // both
            files: string;
            quickAccess: string;
            share: string;
            tools: string;
          };
          integrityCheck: string;
          myFavorites: string;
          myShares: string;
          recent: string;
          recycleBin: string;
          sharedWithMe: string;
          summary: string;
        };
        sort: {
          byCreateTime: string;
          byName: string;
          byUpdateTime: string;
        };
        statusBar: {
          noFiles: string;
          selectedItems: string;
          totalItems: string;
        };
        table: {
          cancelShare: string;
          deleted: string;
          favorite: string;
          fileNotExist: string;
          markRead: string;
          move: string;
          permanentDelete: string;
          rename: string;
          restore: string;
          setCommon: string;
          share: string;
          unfavorite: string;
          unsetCommon: string;
        };
        transfer: {
          chunks: string;
          clearCompleted: string;
          completed: string;
          error: {
            fileTooLarge: string;
            hashCalc: string;
            network: string;
            permission: string;
            server: string;
            timeout: string;
            unknown: string;
          };
          instantUpload: string;
          instantUploadDone: string;
          pause: string;
          paused: string;
          queuing: string;
          resume: string;
          retry: string;
          taskCount: string;
          title: string;
        };
        upload: {
          enqueueFailed: string;
          error: {
            fileTooLarge: string;
            hashCalc: string;
            network: string;
            permission: string;
            server: string;
            timeout: string;
            unknown: string;
          };
          failedWithReason: string;
          filePickerNotReady: string;
          fileTooLarge: string;
          folderPickerNotReady: string;
          instantSuccess: string;
          retryFailed: string;
          success: string;
          unknownError: string;
        };
      };
    };

    type GetI18nKey<T extends Record<string, unknown>, K extends keyof T = keyof T> = K extends string
      ? T[K] extends Record<string, unknown>
        ? `${K}.${GetI18nKey<T[K]>}`
        : K
      : never;

    type I18nKey = GetI18nKey<Schema>;

    type TranslateOptions<Locales extends string> = import('vue-i18n').TranslateOptions<Locales>;

    interface $T {
      (key: I18nKey): string;
      (key: I18nKey, plural: number, options?: TranslateOptions<LangType>): string;
      (key: I18nKey, defaultMsg: string, options?: TranslateOptions<I18nKey>): string;
      (key: I18nKey, list: unknown[], options?: TranslateOptions<I18nKey>): string;
      (key: I18nKey, list: unknown[], plural: number): string;
      (key: I18nKey, list: unknown[], defaultMsg: string): string;
      (key: I18nKey, named: Record<string, unknown>, options?: TranslateOptions<LangType>): string;
      (key: I18nKey, named: Record<string, unknown>, plural: number): string;
      (key: I18nKey, named: Record<string, unknown>, defaultMsg: string): string;
    }
  }

  /** Service namespace */
  namespace Service {
    /**
     * Other baseURL key
     * @description demo 为脚手架示例服务；sso 为统一登录中心代理（见 utils/service.ts SSO 配置）
     */
    type OtherBaseURLKey = 'demo' | 'sso';

    interface ServiceConfigItem {
      /** The backend service base url */
      baseURL: string;
      /** The proxy pattern of the backend service base url */
      proxyPattern: string;
      ws?: boolean;
    }

    interface OtherServiceConfigItem extends ServiceConfigItem {
      key: OtherBaseURLKey;
    }

    /** The backend service config */
    interface ServiceConfig extends ServiceConfigItem {
      /** Other backend service config */
      other: OtherServiceConfigItem[];
    }

    interface SimpleServiceConfig extends Pick<ServiceConfigItem, 'baseURL'> {
      other: Record<OtherBaseURLKey, string>;
    }

    /** The backend service response data */
    type Response<T = unknown> = {
      /** The backend service response code */
      code: string;
      /** The backend service response message */
      msg: string;
      /** The backend service response data */
      data: T;
      rows?: any[];
      total?: number;
    };

    /** The demo backend service response data */
    type DemoResponse<T = unknown> = {
      /** The backend service response code */
      status: string;
      /** The backend service response message */
      message: string;
      /** The backend service response data */
      result: T;
    };
  }
}
