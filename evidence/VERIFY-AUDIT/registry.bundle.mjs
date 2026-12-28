// src/views/_business/ai-native-shell/modules/appAdmin.ts
var appAdminAiNativeConfig = {
  moduleId: "app-admin",
  uiSchemaId: "app-admin",
  featureId: "APP-ADMIN",
  title: "\u5E94\u7528\u7BA1\u7406",
  classicRoute: "/app-admin",
  classicComponent: "src/views/_business/app-admin/index.vue",
  routePrefixes: ["/app-admin", "/svc/app-admin", "/wecom/apps-standalone", "/wecom/apps"],
  intents: [
    {
      id: "app-list",
      label: "\u67E5\u8BE2\u5E94\u7528\u5217\u8868",
      utterance: "\u67E5\u8BE2\u5E94\u7528\u76EE\u5F55",
      keywords: ["\u5E94\u7528\u5217\u8868", "\u5E94\u7528\u76EE\u5F55", "\u67E5\u8BE2\u5E94\u7528", "\u5E94\u7528\u67E5\u8BE2"],
      action: "app.list",
      description: "\u6309\u5E94\u7528\u540D\u79F0/\u5206\u7C7B/\u6392\u5E8F\u6761\u4EF6\u53EA\u8BFB\u67E5\u8BE2\u5168\u5C40\u5E94\u7528\u76EE\u5F55\uFF08\u4E0E\u7ECF\u5178\u5E94\u7528\u5217\u8868\u540C\u6E90\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "appName", label: "\u5E94\u7528\u540D\u79F0", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u5BA1\u6279" },
        { name: "appGroup", label: "\u5E94\u7528\u5206\u7C7B", placeholder: "\u53EF\u7A7A\uFF0C\u5E94\u7528\u5206\u7C7B ID" },
        { name: "order", label: "\u6392\u5E8F\u5B57\u6BB5", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1Asort_no" }
      ],
      resultHint: "list"
    },
    {
      id: "app-classify-list",
      label: "\u67E5\u770B\u5E94\u7528\u5206\u7C7B",
      utterance: "\u67E5\u770B\u5E94\u7528\u5206\u7C7B\u5217\u8868",
      keywords: ["\u5E94\u7528\u5206\u7C7B", "\u5E94\u7528\u5206\u7C7B\u5217\u8868", "\u5206\u7C7B\u67E5\u8BE2"],
      action: "app.classify.list",
      description: "\u53EA\u8BFB\u67E5\u8BE2\u5E94\u7528\u5206\u7C7B\u76EE\u5F55\uFF0C\u53EF\u9009\u62E9\u8FD4\u56DE\u6811\u5F62\u7ED3\u6784\u3002",
      riskLevel: 0,
      inputs: [{ name: "tree", label: "\u662F\u5426\u8FD4\u56DE\u6811\u5F62", boolean: true }],
      resultHint: "list"
    },
    {
      id: "app-detail",
      label: "\u67E5\u770B\u5E94\u7528\u8BE6\u60C5",
      utterance: "\u67E5\u770B\u6307\u5B9A\u5E94\u7528\u8BE6\u60C5",
      keywords: ["\u5E94\u7528\u8BE6\u60C5", "\u5E94\u7528\u8BE6\u7EC6\u4FE1\u606F"],
      action: "app.detail",
      description: "\u6309\u5E94\u7528 ID \u53EA\u8BFB\u67E5\u770B\u5E94\u7528\u8BE6\u60C5\uFF08\u6CBF\u7528\u7ECF\u5178\u8BE6\u60C5\u8BFB\u6743\u9650\u6821\u9A8C\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "id", label: "\u5E94\u7528 ID", required: true, placeholder: "\u5E94\u7528 ID" }],
      resultHint: "detail"
    },
    {
      id: "app-create",
      label: "\u65B0\u589E\u5E94\u7528",
      utterance: "\u65B0\u589E\u4E00\u4E2A\u5E94\u7528",
      keywords: ["\u65B0\u589E\u5E94\u7528", "\u521B\u5EFA\u5E94\u7528", "\u6DFB\u52A0\u5E94\u7528"],
      action: "app.create",
      description: "\u65B0\u589E\u5E94\u7528\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u6D89\u53CA\u56FE\u6807\u3001\u94FE\u63A5\u3001\u83DC\u5355\u7B49\u591A\u5B57\u6BB5\u7ED3\u6784\u5316\u8868\u5355\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u65B0\u589E\u5E94\u7528\u5305\u542B\u56FE\u6807\u3001\u94FE\u63A5\u3001\u83DC\u5355\u3001\u6A21\u578B\u7B49\u591A\u5B57\u6BB5\u7ED3\u6784\u5316\u914D\u7F6E\uFF0C\u62BD\u5C49\u4E0D\u4EE3\u586B\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u586B\u5199\u5E76\u63D0\u4EA4\u3002"
    },
    {
      id: "app-update",
      label: "\u7F16\u8F91\u5E94\u7528",
      utterance: "\u7F16\u8F91\u5E94\u7528\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u5E94\u7528", "\u4FEE\u6539\u5E94\u7528", "\u66F4\u65B0\u5E94\u7528"],
      action: "app.update",
      description: "\u7F16\u8F91\u5E94\u7528\u4FE1\u606F\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u591A\u5B57\u6BB5\u7ED3\u6784\u5316\u8868\u5355\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u5E94\u7528\u6D89\u53CA\u5B8C\u6574\u5E94\u7528\u914D\u7F6E\u5B57\u6BB5\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u5E76\u4FDD\u5B58\uFF1BAI \u5165\u53E3\u4E0D\u4EE3\u586B\u4EE5\u514D\u8BEF\u6539\u3002"
    },
    {
      id: "app-status",
      label: "\u4E0A\u4E0B\u67B6\u5E94\u7528",
      utterance: "\u8BBE\u7F6E\u5E94\u7528\u4E0A\u4E0B\u67B6\u72B6\u6001",
      keywords: ["\u4E0A\u4E0B\u67B6\u5E94\u7528", "\u5E94\u7528\u4E0A\u67B6", "\u5E94\u7528\u4E0B\u67B6", "\u5E94\u7528\u542F\u505C"],
      action: "app.status",
      description: "\u8BBE\u7F6E\u5E94\u7528\u663E\u793A/\u4E0A\u4E0B\u67B6\u72B6\u6001\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u4E0A\u4E0B\u67B6\u5F71\u54CD\u5E94\u7528\u53EF\u89C1\u8303\u56F4\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u9009\u62E9\u5E94\u7528\u5E76\u786E\u8BA4\u72B6\u6001\u53D8\u66F4\u3002"
    },
    {
      id: "app-delete",
      label: "\u5220\u9664\u5E94\u7528",
      utterance: "\u5220\u9664\u6307\u5B9A\u5E94\u7528",
      keywords: ["\u5220\u9664\u5E94\u7528", "\u79FB\u9664\u5E94\u7528"],
      action: "app.delete",
      description: "\u5220\u9664\u5E94\u7528\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u5E94\u7528\u5C5E L4 \u9AD8\u98CE\u9669\u4E14\u4E0D\u53EF\u9006\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u5E94\u7528\u6E05\u5355\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    },
    {
      id: "app-classify-save",
      label: "\u4FDD\u5B58\u5E94\u7528\u5206\u7C7B",
      utterance: "\u65B0\u589E\u6216\u4FEE\u6539\u5E94\u7528\u5206\u7C7B",
      keywords: ["\u4FDD\u5B58\u5E94\u7528\u5206\u7C7B", "\u65B0\u589E\u5E94\u7528\u5206\u7C7B", "\u4FEE\u6539\u5E94\u7528\u5206\u7C7B"],
      action: "app.classify.save",
      description: "\u65B0\u589E\u6216\u4FEE\u6539\u5E94\u7528\u5206\u7C7B\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u5305\u542B\u5C55\u793A\u6837\u5F0F\u4E0E\u5927\u5BF9\u8C61\u53C2\u6570\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u5E94\u7528\u5206\u7C7B\u5305\u542B\u5206\u7EC4\u53C2\u6570\u4E0E\u6837\u5F0F\u914D\u7F6E\u7B49\u590D\u6742\u5B57\u6BB5\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u7F16\u8F91\u5E76\u4FDD\u5B58\u3002"
    },
    {
      id: "app-classify-delete",
      label: "\u5220\u9664\u5E94\u7528\u5206\u7C7B",
      utterance: "\u5220\u9664\u6307\u5B9A\u5E94\u7528\u5206\u7C7B",
      keywords: ["\u5220\u9664\u5E94\u7528\u5206\u7C7B", "\u79FB\u9664\u5E94\u7528\u5206\u7C7B"],
      action: "app.classify.delete",
      description: "\u5220\u9664\u5E94\u7528\u5206\u7C7B\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u5E94\u7528\u5206\u7C7B\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u786E\u8BA4\u5206\u7C7B\u4E0B\u65E0\u5E94\u7528\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/basicSettings.ts
var basicSettingsAiNativeConfig = {
  moduleId: "basic-settings",
  uiSchemaId: "basic-settings",
  featureId: "BASIC-SETTINGS",
  title: "\u57FA\u7840\u8BBE\u7F6E",
  classicRoute: "/svc/basic",
  classicComponent: "src/views/_common/basic-settings/index.vue",
  routePrefixes: ["/svc/basic"],
  intents: [
    {
      id: "settings-config-list",
      label: "\u67E5\u770B\u6211\u7684\u5168\u90E8\u8BBE\u7F6E",
      utterance: "\u67E5\u770B\u5168\u90E8\u57FA\u7840\u8BBE\u7F6E",
      keywords: ["\u5168\u90E8\u8BBE\u7F6E", "\u6211\u7684\u8BBE\u7F6E", "\u57FA\u7840\u8BBE\u7F6E", "\u67E5\u770B\u8BBE\u7F6E"],
      action: "settings.config.list",
      description: "\u53EA\u8BFB\u67E5\u770B\u5F53\u524D\u7528\u6237\u7684\u5168\u90E8\u57FA\u7840\u8BBE\u7F6E\u9879\u3002",
      riskLevel: 0,
      resultHint: "list"
    },
    {
      id: "settings-config-get",
      label: "\u67E5\u770B\u67D0\u9879\u8BBE\u7F6E",
      utterance: "\u67E5\u770B\u67D0\u9879\u57FA\u7840\u8BBE\u7F6E",
      keywords: ["\u67D0\u9879\u8BBE\u7F6E", "\u8BBE\u7F6E\u8BE6\u60C5", "\u5355\u9879\u8BBE\u7F6E"],
      action: "settings.config.get",
      description: "\u53EA\u8BFB\u67E5\u770B\u5F53\u524D\u767B\u5F55\u7528\u6237\u7684\u67D0\u9879\u57FA\u7840\u8BBE\u7F6E\uFF08configType \u5FC5\u987B\u5728\u540E\u7AEF\u767D\u540D\u5355\u679A\u4E3E\u5185\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        {
          name: "configType",
          label: "\u914D\u7F6E\u7C7B\u578B",
          required: true,
          placeholder: "\u8BF7\u9009\u62E9\u914D\u7F6E\u7C7B\u578B",
          options: [
            { label: "\u8D26\u53F7\u8BBE\u7F6E", value: "account" },
            { label: "\u53F3\u952E\u83DC\u5355", value: "contextmenu" },
            { label: "\u60AC\u6D6E\u7A97", value: "float" },
            { label: "IM \u8BBE\u7F6E", value: "im" },
            { label: "\u901A\u77E5\u8BBE\u7F6E", value: "notification" },
            { label: "\u7AD9\u70B9\u8BBE\u7F6E", value: "site" },
            { label: "\u5DE5\u4F5C\u53F0", value: "workbench" },
            { label: "\u4E3B\u9898\u504F\u597D", value: "theme-preference" },
            { label: "\u9875\u7B7E\u4F1A\u8BDD", value: "tab-session" },
            { label: "\u5206\u5C4F\u8BBE\u7F6E", value: "split-screen" },
            { label: "\u5FEB\u6377\u65B9\u5F0F", value: "shortcut" },
            { label: "\u5B89\u5168\u8BBE\u7F6E", value: "security-config" },
            { label: "\u6D4F\u89C8\u5668\u57FA\u7840", value: "browser-basic" },
            { label: "\u6D4F\u89C8\u5668\u6807\u7B7E\u680F", value: "browser-tabbar" },
            { label: "\u6D4F\u89C8\u5668\u53F3\u952E\u83DC\u5355", value: "browser-contextmenu" },
            { label: "\u6D4F\u89C8\u5668\u60AC\u6D6E\u7A97", value: "browser-float" },
            { label: "\u9ED1\u767D\u540D\u5355", value: "browser-blacklist-whitelist" },
            { label: "\u8BBF\u95EE\u76D1\u63A7", value: "browser-access-monitoring" },
            { label: "\u5E94\u7528\u754C\u9762\u72B6\u6001", value: "app-ui-state" },
            { label: "\u534F\u8BAE\u540C\u610F", value: "eula" }
          ]
        }
      ],
      resultHint: "detail"
    },
    {
      id: "settings-config-save",
      label: "\u4FDD\u5B58\u57FA\u7840\u8BBE\u7F6E",
      utterance: "\u4FDD\u5B58\u6211\u7684\u57FA\u7840\u8BBE\u7F6E",
      keywords: ["\u4FDD\u5B58\u8BBE\u7F6E", "\u4FDD\u5B58\u57FA\u7840\u8BBE\u7F6E", "\u4FEE\u6539\u57FA\u7840\u8BBE\u7F6E"],
      action: "settings.config.save",
      description: "\u4FDD\u5B58\u57FA\u7840\u8BBE\u7F6E\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u6574\u4EFD\u7ED3\u6784\u5316\u5927\u5BF9\u8C61\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u57FA\u7840\u8BBE\u7F6E\u4E3A\u6574\u4EFD\u7ED3\u6784\u5316\u914D\u7F6E\u5BF9\u8C61\uFF0C\u62BD\u5C49\u4E0D\u91C7\u96C6\u5927\u5BF9\u8C61\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u7F16\u8F91\u5E76\u4FDD\u5B58\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/calendar.ts
var calendarAiNativeConfig = {
  moduleId: "rili-calendar",
  uiSchemaId: "rili-calendar",
  featureId: "CALENDAR-RILI",
  title: "\u65E5\u5386",
  classicRoute: "/rili-calendar",
  classicComponent: "src/views/_business/rili-calendar/index.vue",
  routePrefixes: ["/rili-calendar"],
  intents: [
    {
      id: "calendar-event-list",
      label: "\u67E5\u8BE2\u6211\u7684\u65E5\u7A0B",
      utterance: "\u67E5\u8BE2\u6211\u7684\u65E5\u7A0B\u5B89\u6392",
      keywords: ["\u6211\u7684\u65E5\u7A0B", "\u65E5\u5386\u4E8B\u4EF6", "\u65E5\u7A0B\u5217\u8868", "\u67E5\u65E5\u7A0B"],
      action: "calendar.event.list",
      description: "\u6309\u65E5\u671F\u7A97\u53E3\u67E5\u8BE2\u5F53\u524D\u7528\u6237\u65E5\u7A0B\uFF08\u542B\u534F\u540C\u4EBA\u65E5\u7A0B\u4E0E\u91CD\u590D\u4E8B\u4EF6\u5C55\u5F00\uFF0C\u4E0E\u7ECF\u5178\u65E5\u5386\u540C\u53E3\u5F84\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "startDate", label: "\u8D77\u59CB\u65E5\u671F", placeholder: "yyyy-MM-dd\uFF0C\u53EF\u7A7A\uFF08\u9ED8\u8BA4\u672C\u6708\uFF09" },
        { name: "endDate", label: "\u7ED3\u675F\u65E5\u671F", placeholder: "yyyy-MM-dd\uFF0C\u53EF\u7A7A" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list",
      resultColumns: ["title", "startTime", "endTime", "location"]
    },
    {
      id: "calendar-event-create",
      label: "\u65B0\u5EFA\u65E5\u7A0B",
      utterance: "\u65B0\u5EFA\u4E00\u4E2A\u65E5\u7A0B",
      keywords: ["\u65B0\u5EFA\u65E5\u7A0B", "\u521B\u5EFA\u65E5\u7A0B", "\u6DFB\u52A0\u65E5\u7A0B", "\u5B89\u6392\u4F1A\u8BAE"],
      action: "calendar.event.create",
      description: "\u521B\u5EFA\u4E2A\u4EBA\u65E5\u7A0B\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u63D0\u4EA4\u540E\u7531\u7F51\u5173\u751F\u6210\u786E\u8BA4\u5355\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "title", label: "\u65E5\u7A0B\u6807\u9898", required: true, placeholder: "\u4E0D\u8D85\u8FC7 200 \u5B57" },
        { name: "startTime", label: "\u5F00\u59CB\u65F6\u95F4", required: true, placeholder: "yyyy-MM-dd HH:mm" },
        { name: "endTime", label: "\u7ED3\u675F\u65F6\u95F4", placeholder: "yyyy-MM-dd HH:mm\uFF0C\u53EF\u7A7A" },
        { name: "location", label: "\u5730\u70B9", placeholder: "\u53EF\u7A7A" },
        { name: "content", label: "\u65E5\u7A0B\u5185\u5BB9", placeholder: "\u53EF\u7A7A" }
      ],
      resultHint: "detail"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/dataquery.ts
var dataqueryAiNativeConfig = {
  moduleId: "dataquery",
  uiSchemaId: "dataquery",
  featureId: "DATAQUERY",
  title: "\u6570\u636E\u67E5\u8BE2",
  classicRoute: "/data-query/list",
  classicComponent: "src/views/dataquery/list.vue",
  routePrefixes: ["/data-query"],
  intents: [
    {
      id: "dataquery-config-list",
      label: "\u67E5\u8BE2\u914D\u7F6E\u5217\u8868",
      utterance: "\u67E5\u770B\u6570\u636E\u67E5\u8BE2\u7CFB\u7EDF\u914D\u7F6E",
      keywords: ["\u6570\u636E\u67E5\u8BE2\u914D\u7F6E", "\u67E5\u8BE2\u7CFB\u7EDF\u5217\u8868", "\u6570\u636E\u67E5\u8BE2\u7CFB\u7EDF"],
      action: "dataquery.config.list",
      description: "\u5206\u9875\u67E5\u8BE2\u6570\u636E\u67E5\u8BE2\u7CFB\u7EDF\u914D\u7F6E\uFF08\u6309\u7CFB\u7EDF\u540D\u5173\u952E\u8BCD\u8FC7\u6EE4\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u7CFB\u7EDF\u540D\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u8BA2\u5355" },
        { name: "pageNum", label: "\u9875\u7801", numeric: true, placeholder: "\u9ED8\u8BA4 1" },
        { name: "pageSize", label: "\u6BCF\u9875\u6761\u6570", numeric: true, placeholder: "\u9ED8\u8BA4 20\uFF0C\u4E0A\u9650 100" }
      ],
      resultHint: "list"
    },
    {
      id: "dataquery-config-detail",
      label: "\u67E5\u770B\u914D\u7F6E\u8BE6\u60C5",
      utterance: "\u67E5\u770B\u6570\u636E\u67E5\u8BE2\u914D\u7F6E\u8BE6\u60C5",
      keywords: ["\u67E5\u8BE2\u914D\u7F6E\u8BE6\u60C5", "\u6570\u636E\u67E5\u8BE2\u8BE6\u60C5"],
      action: "dataquery.config.detail",
      description: "\u6309\u914D\u7F6E ID \u67E5\u770B\u6570\u636E\u67E5\u8BE2\u914D\u7F6E\u8BE6\u60C5\u3002",
      riskLevel: 0,
      inputs: [{ name: "id", label: "\u914D\u7F6E ID", required: true, placeholder: "\u914D\u7F6E ID \u5B57\u7B26\u4E32" }],
      resultHint: "detail"
    },
    {
      id: "dataquery-query-run",
      label: "\u6267\u884C\u6570\u636E\u67E5\u8BE2",
      utterance: "\u6309\u8BBF\u95EE\u7801\u6267\u884C\u6570\u636E\u67E5\u8BE2",
      keywords: ["\u6267\u884C\u67E5\u8BE2", "\u8FD0\u884C\u67E5\u8BE2", "\u6570\u636E\u67E5\u8BE2"],
      action: "dataquery.query.run",
      description: "\u6309\u8BBF\u95EE\u7801\u4E0E\u6761\u4EF6\u6570\u7EC4\u6267\u884C\u516C\u5F00\u6570\u636E\u67E5\u8BE2\uFF0C\u9650\u6D41/\u8FC7\u671F/\u6B21\u6570/\u505C\u7528\u89C4\u5219\u7531\u9886\u57DF\u670D\u52A1\u5224\u5B9A\u3002",
      riskLevel: 0,
      inputs: [
        { name: "code", label: "\u67E5\u8BE2\u8BBF\u95EE\u7801", required: true, placeholder: "\u7CFB\u7EDF\u7684\u67E5\u8BE2\u8BBF\u95EE\u7801" },
        {
          name: "conditions",
          label: "\u67E5\u8BE2\u6761\u4EF6",
          json: true,
          placeholder: 'JSON \u6570\u7EC4\uFF0C\u5982 [{"idx":0,"value":"x"}]\uFF0C\u53EF\u7A7A'
        }
      ],
      resultHint: "queryResult"
    },
    {
      id: "dataquery-config-status",
      label: "\u542F\u505C\u914D\u7F6E",
      utterance: "\u542F\u7528\u6216\u505C\u7528\u6570\u636E\u67E5\u8BE2\u914D\u7F6E",
      keywords: ["\u542F\u7528\u914D\u7F6E", "\u505C\u7528\u914D\u7F6E", "\u914D\u7F6E\u542F\u505C"],
      action: "dataquery.config.status",
      description: "\u542F\u7528\u6216\u505C\u7528\u6570\u636E\u67E5\u8BE2\u914D\u7F6E\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u63D0\u4EA4\u540E\u7531\u7F51\u5173\u751F\u6210\u786E\u8BA4\u5355\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "id", label: "\u914D\u7F6E ID", required: true, placeholder: "\u914D\u7F6E ID \u5B57\u7B26\u4E32" },
        {
          name: "status",
          label: "\u76EE\u6807\u72B6\u6001",
          required: true,
          options: [
            { label: "\u8BF7\u9009\u62E9\u72B6\u6001\u2026", value: "" },
            { label: "\u542F\u7528", value: "1" },
            { label: "\u505C\u7528", value: "0" }
          ]
        }
      ],
      resultHint: "detail"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/filemanager.ts
var filemanagerAiNativeConfig = {
  moduleId: "filemanager",
  uiSchemaId: "filemanager",
  featureId: "FILEMANAGER",
  title: "\u6587\u4EF6\u7BA1\u7406",
  classicRoute: "/filemanager/filemanager",
  classicComponent: "src/views/_business/filemanager/filemanager/index.vue",
  routePrefixes: ["/filemanager/filemanager", "/filemanager"],
  intents: [
    {
      id: "file-list",
      label: "\u67E5\u8BE2\u6587\u4EF6\u5217\u8868",
      utterance: "\u67E5\u8BE2\u6211\u7684\u6587\u4EF6",
      keywords: ["\u6587\u4EF6\u5217\u8868", "\u6211\u7684\u6587\u4EF6", "\u67E5\u6587\u4EF6", "\u641C\u7D22\u6587\u4EF6"],
      action: "file.list",
      description: "\u67E5\u8BE2\u5F53\u524D\u7528\u6237\u53EF\u89C1\u7684\u6587\u4EF6\uFF08\u672C\u4EBA\u521B\u5EFA\u3001\u516C\u5F00\u6216\u5DF2\u6388\u6743\uFF09\uFF0C\u8FD4\u56DE\u6587\u4EF6\u6458\u8981\u5217\u8868\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u6587\u4EF6\u540D\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u5408\u540C" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list",
      resultColumns: ["fileName", "fileType", "fileSize", "updateTime"]
    },
    {
      id: "file-detail",
      label: "\u67E5\u770B\u6587\u4EF6\u8BE6\u60C5",
      utterance: "\u67E5\u770B\u6587\u4EF6\u8BE6\u60C5",
      keywords: ["\u6587\u4EF6\u8BE6\u60C5", "\u6587\u4EF6\u4FE1\u606F", "\u6587\u4EF6\u5143\u6570\u636E"],
      action: "file.detail",
      description: "\u6309\u6587\u4EF6 ID \u67E5\u770B\u5355\u4E2A\u53EF\u89C1\u6587\u4EF6\u7684\u5143\u6570\u636E\uFF08\u6CBF\u7528\u7ECF\u5178\u8BE6\u60C5\u63A5\u53E3\u7684\u8BFB\u6743\u9650\u6821\u9A8C\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "id", label: "\u6587\u4EF6 ID", required: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" }],
      resultHint: "detail"
    },
    {
      id: "file-folder-create",
      label: "\u65B0\u5EFA\u6587\u4EF6\u5939",
      utterance: "\u65B0\u5EFA\u6587\u4EF6\u5939",
      keywords: ["\u521B\u5EFA\u6587\u4EF6\u5939", "\u65B0\u5EFA\u76EE\u5F55"],
      action: "file.folder.create",
      description: "\u4EE5\u5F53\u524D\u7528\u6237\u8EAB\u4EFD\u521B\u5EFA\u6587\u4EF6\u5939\uFF0C\u7559\u7A7A\u7236\u76EE\u5F55 ID \u8868\u793A\u6839\u76EE\u5F55\u3002",
      riskLevel: 1,
      inputs: [
        { name: "folderName", label: "\u6587\u4EF6\u5939\u540D\u79F0", required: true, placeholder: "\u4E0D\u8D85\u8FC7 200 \u5B57" },
        { name: "parentId", label: "\u7236\u76EE\u5F55 ID", placeholder: "\u53EF\u7A7A\uFF0C\u8868\u793A\u6839\u76EE\u5F55" }
      ],
      resultHint: "detail"
    },
    {
      id: "file-rename",
      label: "\u91CD\u547D\u540D\u6587\u4EF6",
      utterance: "\u91CD\u547D\u540D\u6587\u4EF6",
      keywords: ["\u6539\u540D", "\u6587\u4EF6\u91CD\u547D\u540D"],
      action: "file.rename",
      description: "\u4FEE\u6539\u6587\u4EF6\u540D\u79F0\uFF08\u5199\u64CD\u4F5C\uFF0C\u63D0\u4EA4\u540E\u7531\u7F51\u5173\u786E\u8BA4\u95F8\u95E8\u751F\u6210\u786E\u8BA4\u5355\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "id", label: "\u6587\u4EF6 ID", required: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" },
        { name: "fileName", label: "\u65B0\u6587\u4EF6\u540D", required: true, placeholder: "\u4E0D\u8D85\u8FC7 200 \u5B57" }
      ],
      resultHint: "detail"
    },
    {
      id: "file-move",
      label: "\u79FB\u52A8\u6587\u4EF6",
      utterance: "\u79FB\u52A8\u6587\u4EF6\u5230\u76EE\u5F55",
      keywords: ["\u79FB\u52A8\u6587\u4EF6", "\u79FB\u52A8\u5230", "\u8C03\u6574\u76EE\u5F55"],
      action: "file.move",
      description: "\u628A\u6587\u4EF6\u79FB\u52A8\u5230\u76EE\u6807\u76EE\u5F55\uFF1B\u76EE\u6807\u76EE\u5F55 ID \u7559\u7A7A\u8868\u793A\u79FB\u52A8\u5230\u6839\u76EE\u5F55\uFF08\u5199\u64CD\u4F5C\uFF0C\u9700\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "id", label: "\u6587\u4EF6 ID", required: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" },
        { name: "parentId", label: "\u76EE\u6807\u76EE\u5F55 ID", required: true, allowEmpty: true, placeholder: "\u7559\u7A7A=\u6839\u76EE\u5F55" }
      ],
      resultHint: "detail"
    },
    {
      id: "file-delete",
      label: "\u5220\u9664\u6587\u4EF6",
      utterance: "\u5220\u9664\u6587\u4EF6",
      keywords: ["\u5220\u9664\u6587\u4EF6", "\u79FB\u9664\u6587\u4EF6"],
      action: "file.delete",
      description: "\u5220\u9664\u6587\u4EF6\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF1A\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF0C\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      inputs: [{ name: "id", label: "\u6587\u4EF6 ID", required: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" }],
      resultHint: "detail"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/helpDocs.ts
var helpDocsAiNativeConfig = {
  moduleId: "help-docs",
  uiSchemaId: "help-docs",
  featureId: "HELP-DOCS",
  title: "\u5E2E\u6587\u5E93",
  classicRoute: "/help-docs",
  classicComponent: "src/views/help-docs/index.vue",
  routePrefixes: ["/help-docs"],
  intents: [
    {
      id: "helpdocs-doc-list",
      label: "\u68C0\u7D22\u5E2E\u6587\u5E93\u6587\u6863",
      utterance: "\u641C\u7D22\u5E2E\u6587\u5E93\u6587\u6863",
      keywords: ["\u5E2E\u6587\u5E93\u6587\u6863", "\u5E2E\u6587\u5E93\u641C\u7D22", "\u67E5\u627E\u6587\u6863", "\u6587\u6863\u5217\u8868"],
      action: "helpdocs.doc.list",
      description: "\u6309\u5173\u952E\u8BCD/\u6587\u4EF6\u7C7B\u578B\u5168\u5C40\u641C\u7D22\uFF0C\u6216\u6307\u5B9A\u6587\u4EF6\u5939\u9012\u5F52\u3001\u6839\u76EE\u5F55\u5206\u9875\u67E5\u8BE2\u53EF\u89C1\u6587\u6863\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u6587\u6863\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u5165\u804C" },
        { name: "folderId", label: "\u6587\u4EF6\u5939 ID", numeric: true, placeholder: "\u53EF\u7A7A\uFF0C\u4F20\u5165\u5219\u9012\u5F52\u67E5\u8BE2" },
        { name: "pageNo", label: "\u9875\u7801", numeric: true, placeholder: "\u9ED8\u8BA4 1" },
        { name: "pageSize", label: "\u6BCF\u9875\u6761\u6570", numeric: true, placeholder: "\u9ED8\u8BA4 20\uFF0C\u4E0A\u9650 100" }
      ],
      resultHint: "list",
      resultColumns: ["fileName", "fileType", "updateTime"]
    },
    {
      id: "helpdocs-config-get",
      label: "\u67E5\u770B\u5E2E\u6587\u5E93\u914D\u7F6E",
      utterance: "\u67E5\u770B\u5E2E\u6587\u5E93\u9996\u9875\u914D\u7F6E",
      keywords: ["\u5E2E\u6587\u5E93\u914D\u7F6E", "\u9996\u9875\u914D\u7F6E"],
      action: "helpdocs.config.get",
      description: "\u8BFB\u53D6\u5E2E\u6587\u5E93\u9996\u9875\u914D\u7F6E\uFF08KV help_docs_config\uFF0C\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      resultHint: "detail"
    },
    {
      id: "helpdocs-config-save",
      label: "\u4FDD\u5B58\u5E2E\u6587\u5E93\u914D\u7F6E",
      utterance: "\u4FEE\u6539\u5E2E\u6587\u5E93\u9996\u9875\u914D\u7F6E",
      keywords: ["\u4FDD\u5B58\u5E2E\u6587\u5E93\u914D\u7F6E", "\u4FEE\u6539\u5E2E\u6587\u5E93\u914D\u7F6E"],
      action: "helpdocs.config.save",
      description: "\u6574\u4EFD\u8986\u76D6\u4FDD\u5B58\u5E2E\u6587\u5E93\u9996\u9875\u914D\u7F6E\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u5E2E\u6587\u5E93\u9996\u9875\u914D\u7F6E\u662F\u6574\u4EFD\u7ED3\u6784\u5316\u914D\u7F6E\uFF0C\u62BD\u5C49\u4E0D\u91C7\u96C6\u5927\u5BF9\u8C61\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u7F16\u8F91\u5E76\u4FDD\u5B58\uFF1BAI \u5165\u53E3\u4E0D\u4EE3\u586B\u4EE5\u514D\u8BEF\u8986\u76D6\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/im.ts
var SESSION_TYPE_OPTIONS = [
  { label: "\u8BF7\u9009\u62E9\u4F1A\u8BDD\u7C7B\u578B\u2026", value: "" },
  { label: "\u597D\u53CB", value: "friend" },
  { label: "\u7FA4\u804A", value: "group" }
];
var imAiNativeConfig = {
  moduleId: "im",
  uiSchemaId: "d2-im-ai-workspace",
  featureId: "D2-IM-AI-WORKSPACE",
  title: "IM",
  classicRoute: "/wecom",
  classicComponent: "src/views/wecom/components/wecom-chat.vue",
  routePrefixes: ["/wecom"],
  intents: [
    {
      id: "im-unread-aggregate",
      label: "\u672A\u8BFB\u805A\u5408",
      utterance: "\u805A\u5408\u6211\u7684\u672A\u8BFB\u6D88\u606F",
      keywords: ["\u672A\u8BFB\u805A\u5408", "\u672A\u8BFB\u6D88\u606F\u805A\u5408", "\u672A\u8BFB\u4F1A\u8BDD\u805A\u5408", "\u805A\u5408\u672A\u8BFB"],
      action: "im.unread.aggregate",
      description: "\u805A\u5408\u5F53\u524D\u7528\u6237\u7684\u672A\u8BFB\u4F1A\u8BDD\u3001@\u6211\u4E0E\u6211\u672A\u56DE\u590D\u4F1A\u8BDD\u6982\u89C8\uFF08\u53EA\u8BFB\uFF0C\u4E0D\u6539\u53D8\u6D88\u606F\u72B6\u6001\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~50\uFF0C\u9ED8\u8BA4 10" }],
      resultHint: "auto"
    },
    {
      id: "im-todo-list",
      label: "\u5F85\u529E\u5217\u8868",
      utterance: "\u67E5\u770B\u5F85\u529E\u5217\u8868",
      keywords: ["\u5F85\u529E\u5217\u8868", "\u5F85\u529E\u6E05\u5355", "\u67E5\u8BE2\u5F85\u529E", "\u6211\u7684\u5F85\u529E", "\u67E5\u770B\u5F85\u529E"],
      action: "im.todo.list",
      description: "\u67E5\u8BE2\u5F53\u524D\u7528\u6237\u7684 IM AI \u5F85\u529E\uFF08\u53EF\u6309\u4F1A\u8BDD\u4E0E\u72B6\u6001\u8FC7\u6EE4\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "sessionId", label: "\u4F1A\u8BDD ID", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 128 \u5B57" },
        {
          name: "status",
          label: "\u5F85\u529E\u72B6\u6001",
          options: [
            { label: "\u8BF7\u9009\u62E9\u72B6\u6001\u2026", value: "" },
            { label: "\u5F85\u5904\u7406", value: "PENDING" },
            { label: "\u5DF2\u6392\u7A0B", value: "SCHEDULED" },
            { label: "\u5DF2\u5B8C\u6210", value: "DONE" }
          ]
        },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~200\uFF0C\u9ED8\u8BA4 20" }
      ],
      resultHint: "list",
      resultColumns: ["content", "status", "sessionName", "createdAt"]
    },
    {
      id: "im-todo-persist",
      label: "\u843D\u5E93\u5F85\u529E",
      utterance: "\u628A\u6D88\u606F\u5F85\u529E\u843D\u5E93",
      keywords: ["\u843D\u5E93\u5F85\u529E", "\u4FDD\u5B58\u5F85\u529E", "\u5F85\u529E\u843D\u5E93", "\u65B0\u589E\u5F85\u529E", "\u521B\u5EFA\u5F85\u529E"],
      action: "im.todo.persist",
      description: "\u5C06\u6307\u5B9A\u4F1A\u8BDD\u4E2D\u7684\u5F85\u529E\u5185\u5BB9\u843D\u5E93\u4E3A IM AI \u5F85\u529E\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "sessionId", label: "\u4F1A\u8BDD ID", required: true, placeholder: "\u4E0D\u8D85\u8FC7 128 \u5B57\uFF0C\u5982\uFF1As-1001" },
        { name: "content", label: "\u5F85\u529E\u5185\u5BB9", required: true, placeholder: "\u4E0D\u8D85\u8FC7 1000 \u5B57" },
        { name: "sessionName", label: "\u4F1A\u8BDD\u540D\u79F0", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 200 \u5B57" },
        { name: "sessionType", label: "\u4F1A\u8BDD\u7C7B\u578B", options: SESSION_TYPE_OPTIONS }
      ],
      resultHint: "detail"
    },
    {
      id: "im-todo-complete",
      label: "\u5B8C\u6210\u5F85\u529E",
      utterance: "\u6807\u8BB0\u5F85\u529E\u4E3A\u5DF2\u5B8C\u6210",
      keywords: ["\u5B8C\u6210\u5F85\u529E", "\u5F85\u529E\u5B8C\u6210", "\u6807\u8BB0\u5F85\u529E\u5B8C\u6210", "\u529E\u7ED3\u5F85\u529E"],
      action: "im.todo.complete",
      description: "\u628A\u6307\u5B9A IM AI \u5F85\u529E\u6807\u8BB0\u4E3A\u5DF2\u5B8C\u6210\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [{ name: "id", label: "\u5F85\u529E ID", required: true, numeric: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" }],
      resultHint: "detail"
    },
    {
      id: "im-todo-remove",
      label: "\u5220\u9664\u5F85\u529E",
      utterance: "\u79FB\u9664 IM \u5F85\u529E",
      keywords: ["\u5220\u9664\u5F85\u529E", "\u79FB\u9664\u5F85\u529E", "\u6E05\u7406\u5F85\u529E"],
      action: "im.todo.remove",
      description: "\u5220\u9664\u6307\u5B9A IM AI \u5F85\u529E\u8BB0\u5F55\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [{ name: "id", label: "\u5F85\u529E ID", required: true, numeric: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" }],
      resultHint: "detail"
    },
    {
      id: "im-todo-schedule",
      label: "\u5F85\u529E\u8F6C\u65E5\u7A0B",
      utterance: "\u628A\u5F85\u529E\u8F6C\u4E3A\u65E5\u7A0B",
      keywords: ["\u5F85\u529E\u8F6C\u65E5\u7A0B", "\u8F6C\u65E5\u7A0B", "\u5F85\u529E\u6392\u671F", "\u5F85\u529E\u5B89\u6392\u65E5\u7A0B"],
      action: "im.todo.schedule",
      description: "\u5C06\u6307\u5B9A IM AI \u5F85\u529E\u8F6C\u4E3A\u65E5\u7A0B\u6392\u671F\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "id", label: "\u5F85\u529E ID", required: true, numeric: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" },
        { name: "startAt", label: "\u5F00\u59CB\u65F6\u95F4", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A2026-12-28 09:00" },
        { name: "endAt", label: "\u7ED3\u675F\u65F6\u95F4", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A2026-12-28 10:00" }
      ],
      resultHint: "detail"
    },
    {
      id: "im-digest-generate",
      label: "\u751F\u6210\u672A\u8BFB\u6458\u8981",
      utterance: "\u751F\u6210\u6211\u7684\u672A\u8BFB\u6458\u8981",
      keywords: ["\u751F\u6210\u672A\u8BFB\u6458\u8981", "\u751F\u6210\u6458\u8981", "\u672A\u8BFB\u6458\u8981", "\u4ECA\u65E5\u6458\u8981"],
      action: "im.digest.generate",
      description: "\u57FA\u4E8E\u672A\u8BFB\u805A\u5408\u751F\u6210\u6458\u8981\u6587\u672C\uFF08\u6A21\u578B\u4E0D\u53EF\u7528\u65F6\u56DE\u843D\u89C4\u5219\u6458\u8981\uFF0C\u53EA\u8BFB\u4E0D\u5199\u5165\u4E1A\u52A1\u8868\uFF09\u3002",
      riskLevel: 0,
      args: { useModel: true },
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~50\uFF0C\u9ED8\u8BA4 20" }],
      resultHint: "auto"
    },
    {
      id: "im-digest-sub-get",
      label: "\u67E5\u770B\u5B9A\u65F6\u6458\u8981\u8BBE\u7F6E",
      utterance: "\u67E5\u770B\u6211\u7684\u5B9A\u65F6\u6458\u8981\u8BA2\u9605",
      keywords: ["\u5B9A\u65F6\u6458\u8981\u8BBE\u7F6E", "\u5B9A\u65F6\u6458\u8981\u8BA2\u9605", "\u67E5\u770B\u5B9A\u65F6\u6458\u8981", "\u6458\u8981\u8BA2\u9605\u67E5\u8BE2"],
      action: "im.digest.sub.get",
      description: "\u67E5\u770B\u5F53\u524D\u7528\u6237\u7684\u5B9A\u65F6\u6458\u8981\u8BA2\u9605\u5F00\u5173\u4E0E\u6267\u884C\u65F6\u95F4\uFF08\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      resultHint: "detail"
    },
    {
      id: "im-digest-sub-save",
      label: "\u4FDD\u5B58\u5B9A\u65F6\u6458\u8981\u8BBE\u7F6E",
      utterance: "\u8BBE\u7F6E\u5B9A\u65F6\u6458\u8981\u8BA2\u9605",
      keywords: ["\u4FDD\u5B58\u5B9A\u65F6\u6458\u8981", "\u8BBE\u7F6E\u5B9A\u65F6\u6458\u8981", "\u5F00\u542F\u5B9A\u65F6\u6458\u8981", "\u5173\u95ED\u5B9A\u65F6\u6458\u8981", "\u4FDD\u5B58\u6458\u8981\u8BA2\u9605"],
      action: "im.digest.sub.save",
      description: "\u4FDD\u5B58\u5F53\u524D\u7528\u6237\u7684\u5B9A\u65F6\u6458\u8981\u5F00\u5173\u4E0E\u6267\u884C\u5C0F\u65F6\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "runHour", label: "\u6267\u884C\u5C0F\u65F6", numeric: true, placeholder: "0~23\uFF0C\u9ED8\u8BA4 9" },
        { name: "enabled", label: "\u662F\u5426\u542F\u7528", required: true, boolean: true }
      ],
      resultHint: "detail"
    },
    {
      id: "im-takeover-rule-list",
      label: "\u6258\u7BA1\u89C4\u5219\u5217\u8868",
      utterance: "\u67E5\u770B AI \u6258\u7BA1\u89C4\u5219",
      keywords: ["\u6258\u7BA1\u89C4\u5219\u5217\u8868", "\u67E5\u770B\u6258\u7BA1\u89C4\u5219", "AI\u6258\u7BA1\u89C4\u5219", "\u67E5\u8BE2\u6258\u7BA1\u89C4\u5219"],
      action: "im.takeover.rule.list",
      description: "\u67E5\u8BE2\u5F53\u524D\u7528\u6237\u7684 IM AI \u6258\u7BA1\u5173\u952E\u8BCD\u89C4\u5219\uFF08\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      resultHint: "list"
    },
    {
      id: "im-takeover-rule-save",
      label: "\u4FDD\u5B58\u6258\u7BA1\u89C4\u5219",
      utterance: "\u8BBE\u7F6E AI \u6258\u7BA1\u89C4\u5219",
      keywords: ["\u4FDD\u5B58\u6258\u7BA1\u89C4\u5219", "\u8BBE\u7F6E\u6258\u7BA1\u89C4\u5219", "\u65B0\u589E\u6258\u7BA1\u89C4\u5219", "\u5F00\u542F\u6258\u7BA1\u63D0\u9192"],
      action: "im.takeover.rule.save",
      description: "\u65B0\u589E\u6216\u66F4\u65B0 IM AI \u6258\u7BA1\u5173\u952E\u8BCD\u89C4\u5219\uFF0C\u4EC5\u652F\u6301\u672C\u673A\u63D0\u9192\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "keyword", label: "\u89E6\u53D1\u5173\u952E\u8BCD", required: true, placeholder: "\u4E0D\u8D85\u8FC7 200 \u5B57" },
        {
          name: "action",
          label: "\u6258\u7BA1\u52A8\u4F5C",
          options: [
            { label: "\u8BF7\u9009\u62E9\u52A8\u4F5C\u2026", value: "" },
            { label: "\u672C\u673A\u63D0\u9192\uFF08REMIND\uFF09", value: "REMIND" }
          ]
        },
        { name: "enabled", label: "\u662F\u5426\u542F\u7528", boolean: true }
      ],
      resultHint: "detail"
    },
    {
      id: "im-faq-list",
      label: "FAQ \u5217\u8868",
      utterance: "\u67E5\u770B\u63A8\u8350\u56DE\u590D\u77E5\u8BC6\u5E93",
      keywords: ["FAQ\u5217\u8868", "\u63A8\u8350\u56DE\u590D\u77E5\u8BC6\u5E93", "\u77E5\u8BC6\u5E93\u5217\u8868", "\u67E5\u8BE2FAQ"],
      action: "im.faq.list",
      description: "\u6309\u5173\u952E\u8BCD\u68C0\u7D22\u63A8\u8350\u56DE\u590D\u77E5\u8BC6\u5E93 FAQ\uFF08\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "keyword", label: "FAQ \u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 200 \u5B57" }],
      resultHint: "list",
      resultColumns: ["question", "category", "hitCount", "enabled"]
    },
    {
      id: "im-faq-draft",
      label: "\u8D77\u8349 FAQ",
      utterance: "\u7528 AI \u8D77\u8349 FAQ \u8349\u7A3F",
      keywords: ["\u8D77\u8349FAQ", "FAQ\u8349\u7A3F", "\u751F\u6210FAQ\u8349\u7A3F", "AI\u8D77\u8349FAQ"],
      action: "im.faq.draft",
      description: "\u6839\u636E\u95EE\u9898\u4E0E\u4E0A\u4E0B\u6587\u751F\u6210 FAQ \u8349\u7A3F\u6587\u672C\uFF0C\u4E0D\u76F4\u63A5\u5199\u5165\u77E5\u8BC6\u5E93\uFF08\u9700\u4EBA\u5DE5\u4FDD\u5B58\u751F\u6548\uFF09\u3002",
      riskLevel: 1,
      inputs: [
        { name: "question", label: "\u95EE\u9898", required: true, placeholder: "\u4E0D\u8D85\u8FC7 500 \u5B57" },
        { name: "context", label: "\u8865\u5145\u4E0A\u4E0B\u6587", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 2000 \u5B57" }
      ],
      resultHint: "detail"
    },
    {
      id: "im-reply-recommend",
      label: "\u63A8\u8350\u56DE\u590D",
      utterance: "\u751F\u6210\u56DE\u590D\u63A8\u8350\u8BDD\u672F",
      keywords: ["\u63A8\u8350\u56DE\u590D", "\u56DE\u590D\u63A8\u8350", "\u8BDD\u672F\u63A8\u8350", "\u667A\u80FD\u63A8\u8350\u56DE\u590D"],
      action: "im.reply.recommend",
      description: "\u7ED3\u5408\u5F53\u524D\u4F1A\u8BDD\u4E0E\u95EE\u9898\u751F\u6210\u56DE\u590D\u63A8\u8350\uFF08\u8FD4\u56DE FAQ/\u77E5\u8BC6\u5E93\u5019\u9009\u4E0E\u5206\u6570\uFF0C\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "sessionId", label: "\u4F1A\u8BDD ID", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 128 \u5B57" },
        { name: "sessionType", label: "\u4F1A\u8BDD\u7C7B\u578B", options: SESSION_TYPE_OPTIONS },
        { name: "query", label: "\u7528\u6237\u95EE\u9898", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 500 \u5B57" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~6\uFF0C\u9ED8\u8BA4 3" }
      ],
      resultHint: "list",
      resultColumns: ["type", "title", "answer", "score"]
    },
    {
      id: "im-digest-history",
      label: "\u6458\u8981\u5386\u53F2",
      utterance: "\u67E5\u770B\u5386\u53F2\u6458\u8981\u8BB0\u5F55",
      keywords: ["\u6458\u8981\u5386\u53F2", "\u5386\u53F2\u6458\u8981", "\u6458\u8981\u8BB0\u5F55", "\u67E5\u770B\u6458\u8981\u5386\u53F2"],
      action: "im.digest.history",
      description: "\u67E5\u770B\u6700\u8FD1\u751F\u6210\u7684\u672A\u8BFB\u6458\u8981\u5386\u53F2\uFF08\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }],
      resultHint: "list",
      resultColumns: ["digestDate", "content", "createdAt"]
    },
    {
      id: "im-digest-check",
      label: "\u6458\u8981\u68C0\u67E5",
      utterance: "\u68C0\u67E5\u4ECA\u65E5\u6458\u8981\u662F\u5426\u751F\u6210",
      keywords: ["\u6458\u8981\u68C0\u67E5", "\u68C0\u67E5\u6458\u8981", "\u8865\u751F\u6210\u6458\u8981", "\u6458\u8981\u751F\u6210\u68C0\u67E5"],
      action: "im.digest.check",
      description: "\u6309\u5B9A\u65F6\u6458\u8981\u8BA2\u9605\u68C0\u67E5\u662F\u5426\u5230\u671F\u5E76\u89E6\u53D1\u5F53\u65E5\u6458\u8981\uFF08L1 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 1,
      resultHint: "detail"
    },
    {
      id: "im-ai-audit-list",
      label: "AI \u5BA1\u8BA1\u65E5\u5FD7",
      utterance: "\u67E5\u770B AI \u5BA1\u8BA1\u8BB0\u5F55",
      keywords: ["AI\u5BA1\u8BA1\u65E5\u5FD7", "AI\u5BA1\u8BA1", "\u5BA1\u8BA1\u65E5\u5FD7", "AI\u8C03\u7528\u5BA1\u8BA1"],
      action: "im.ai.audit.list",
      description: "\u67E5\u770B\u5F53\u524D\u7528\u6237\u7684 IM AI \u5DE5\u4F5C\u53F0\u8C03\u7528\u5BA1\u8BA1\u8BB0\u5F55\uFF08\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~100\uFF0C\u9ED8\u8BA4 20" }],
      resultHint: "list",
      resultColumns: ["action", "sessionId", "sessionType", "blocked", "durationMs", "createdAt"]
    },
    {
      id: "im-faq-save",
      label: "\u4FDD\u5B58 FAQ",
      utterance: "\u65B0\u589E\u6216\u4FEE\u6539 FAQ \u77E5\u8BC6",
      keywords: ["\u4FDD\u5B58FAQ", "\u65B0\u589EFAQ", "\u4FEE\u6539FAQ", "\u66F4\u65B0FAQ"],
      action: "im.faq.save",
      description: "\u65B0\u589E\u6216\u4FEE\u6539 FAQ \u77E5\u8BC6\u6761\u76EE\uFF0C\u672A\u586B id \u8868\u793A\u65B0\u589E\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "id", label: "FAQ ID", numeric: true, placeholder: "\u53EF\u7A7A\uFF0C\u4FEE\u6539\u65F6\u586B\u5199" },
        { name: "question", label: "\u95EE\u9898", required: true, placeholder: "\u4E0D\u8D85\u8FC7 500 \u5B57" },
        { name: "answer", label: "\u7B54\u6848", required: true, placeholder: "\u4E0D\u8D85\u8FC7 4000 \u5B57" },
        { name: "keywords", label: "\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 500 \u5B57" },
        { name: "category", label: "\u5206\u7C7B", placeholder: "\u53EF\u7A7A\uFF0C\u4E0D\u8D85\u8FC7 64 \u5B57" },
        { name: "enabled", label: "\u662F\u5426\u542F\u7528", boolean: true }
      ],
      resultHint: "detail"
    },
    {
      id: "im-faq-delete",
      label: "\u5220\u9664 FAQ",
      utterance: "\u79FB\u9664 FAQ \u6761\u76EE",
      keywords: ["\u5220\u9664FAQ", "\u79FB\u9664FAQ", "\u5220\u9664\u77E5\u8BC6\u6761\u76EE"],
      action: "im.faq.delete",
      description: "\u5220\u9664\u6307\u5B9A FAQ \u77E5\u8BC6\u6761\u76EE\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [{ name: "id", label: "FAQ ID", required: true, numeric: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" }],
      resultHint: "detail"
    },
    {
      id: "im-takeover-rule-delete",
      label: "\u5220\u9664\u6258\u7BA1\u89C4\u5219",
      utterance: "\u79FB\u9664 AI \u6258\u7BA1\u89C4\u5219",
      keywords: ["\u5220\u9664\u6258\u7BA1\u89C4\u5219", "\u79FB\u9664\u6258\u7BA1\u89C4\u5219"],
      action: "im.takeover.rule.delete",
      description: "\u5220\u9664\u6307\u5B9A IM AI \u6258\u7BA1\u5173\u952E\u8BCD\u89C4\u5219\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      inputs: [{ name: "id", label: "\u89C4\u5219 ID", required: true, numeric: true, placeholder: "\u6570\u5B57\u8BB0\u5F55 ID" }],
      resultHint: "detail"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/infoPortal.ts
var infoPortalAiNativeConfig = {
  moduleId: "info-portal",
  uiSchemaId: "info-portal",
  featureId: "INFO-PORTAL",
  title: "\u4FE1\u606F\u95E8\u6237",
  classicRoute: "/info/portal",
  classicComponent: "src/views/info/portal/index.vue",
  routePrefixes: ["/info/portal"],
  intents: [
    {
      id: "infoportal-article-list",
      label: "\u6D4F\u89C8\u95E8\u6237\u6587\u7AE0",
      utterance: "\u67E5\u770B\u4FE1\u606F\u95E8\u6237\u6587\u7AE0",
      keywords: ["\u95E8\u6237\u6587\u7AE0", "\u4FE1\u606F\u95E8\u6237", "\u6587\u7AE0\u5217\u8868", "\u516C\u544A\u5217\u8868"],
      action: "infoportal.article.list",
      description: "\u6309\u5173\u952E\u8BCD\u3001\u680F\u76EE\u7B49\u6761\u4EF6\u5206\u9875\u67E5\u8BE2\u4FE1\u606F\u95E8\u6237\u6587\u7AE0\uFF08queryType=portal\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u6807\u9898\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u901A\u77E5" },
        { name: "columnId", label: "\u680F\u76EE ID", placeholder: "\u53EF\u7A7A" },
        { name: "pageNo", label: "\u9875\u7801", numeric: true, placeholder: "\u9ED8\u8BA4 1" },
        { name: "pageSize", label: "\u6BCF\u9875\u6761\u6570", numeric: true, placeholder: "\u9ED8\u8BA4 20\uFF0C\u4E0A\u9650 100" }
      ],
      resultHint: "list"
    },
    {
      id: "infoportal-article-detail",
      label: "\u67E5\u770B\u6587\u7AE0\u8BE6\u60C5",
      utterance: "\u67E5\u770B\u95E8\u6237\u6587\u7AE0\u8BE6\u60C5",
      keywords: ["\u6587\u7AE0\u8BE6\u60C5", "\u67E5\u770B\u6587\u7AE0"],
      action: "infoportal.article.detail",
      description: "\u6309\u6587\u7AE0 ID \u67E5\u770B\u95E8\u6237\u6587\u7AE0\u8BE6\u60C5\uFF08\u6309\u5F53\u524D\u7528\u6237\u53EF\u89C1\u8303\u56F4\u8FD4\u56DE\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "id", label: "\u6587\u7AE0 ID", required: true, numeric: true, placeholder: "\u6570\u5B57\u6587\u7AE0 ID" }],
      resultHint: "detail"
    },
    {
      id: "infoportal-article-publish",
      label: "\u53D1\u5E03\u95E8\u6237\u6587\u7AE0",
      utterance: "\u53D1\u5E03\u4E00\u7BC7\u95E8\u6237\u6587\u7AE0",
      keywords: ["\u53D1\u5E03\u6587\u7AE0", "\u53D1\u5E03\u95E8\u6237\u6587\u7AE0", "\u6295\u7A3F"],
      action: "infoportal.article.publish",
      description: "\u4EE5\u5F53\u524D\u7528\u6237\u8EAB\u4EFD\u53D1\u5E03\u4FE1\u606F\u95E8\u6237\u6587\u7AE0\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u63D0\u4EA4\u540E\u7531\u7F51\u5173\u751F\u6210\u786E\u8BA4\u5355\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "articleTitle", label: "\u6587\u7AE0\u6807\u9898", required: true, placeholder: "\u4E0D\u8D85\u8FC7 200 \u5B57" },
        { name: "articleContent", label: "\u6587\u7AE0\u6B63\u6587", required: true, placeholder: "\u6B63\u6587\u5185\u5BB9\uFF08\u670D\u52A1\u7AEF\u5B89\u5168\u6E05\u6D17\uFF09" },
        { name: "columnId", label: "\u680F\u76EE ID", placeholder: "\u53EF\u7A7A" },
        {
          name: "needAudit",
          label: "\u53D1\u5E03\u65B9\u5F0F",
          options: [
            { label: "\u6309\u9886\u57DF\u9ED8\u8BA4", value: "" },
            { label: "\u76F4\u63A5\u53D1\u5E03", value: "0" },
            { label: "\u63D0\u4EA4\u5BA1\u6838", value: "1" }
          ]
        }
      ],
      resultHint: "detail"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/menuAdmin.ts
var menuAdminAiNativeConfig = {
  moduleId: "menu-admin",
  uiSchemaId: "menu-admin",
  featureId: "MENU-ADMIN",
  title: "\u83DC\u5355\u7BA1\u7406",
  classicRoute: "/menu-admin/home",
  classicComponent: "src/views/_common/menu-admin/Home/index.vue",
  routePrefixes: ["/menu-admin/home", "/svc/menu"],
  intents: [
    {
      id: "menu-type-list",
      label: "\u67E5\u8BE2\u83DC\u5355\u7C7B\u578B",
      utterance: "\u67E5\u8BE2\u83DC\u5355\u7C7B\u578B\u5217\u8868",
      keywords: ["\u83DC\u5355\u7C7B\u578B", "\u83DC\u5355\u7C7B\u578B\u5217\u8868", "\u83DC\u5355\u5206\u7C7B"],
      action: "menu.type.list",
      description: "\u53EA\u8BFB\u67E5\u8BE2\u83DC\u5355\u7C7B\u578B\u5217\u8868\uFF08\u53EF\u6309\u7C7B\u578B ID \u4E0E\u542F\u7528\u72B6\u6001\u8FC7\u6EE4\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "typeId", label: "\u83DC\u5355\u7C7B\u578B ID", placeholder: "\u53EF\u7A7A\uFF0C\u83DC\u5355\u7C7B\u578B ID" },
        { name: "enabledOnly", label: "\u4EC5\u542F\u7528\u7C7B\u578B", boolean: true }
      ],
      resultHint: "list"
    },
    {
      id: "menu-node-list",
      label: "\u67E5\u8BE2\u83DC\u5355\u8282\u70B9",
      utterance: "\u67E5\u8BE2\u83DC\u5355\u8282\u70B9\u5217\u8868",
      keywords: ["\u83DC\u5355\u8282\u70B9", "\u83DC\u5355\u8282\u70B9\u5217\u8868", "\u83DC\u5355\u6811"],
      action: "menu.node.list",
      description: "\u6309\u83DC\u5355\u7C7B\u578B/\u7236\u8282\u70B9/\u663E\u793A\u72B6\u6001\u53EA\u8BFB\u67E5\u8BE2\u83DC\u5355\u8282\u70B9\uFF08\u8FD4\u56DE\u6269\u5C55\u5B57\u6BB5\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "type", label: "\u83DC\u5355\u7C7B\u578B ID", placeholder: "\u53EF\u7A7A\uFF0C\u83DC\u5355\u7C7B\u578B ID" },
        { name: "parentId", label: "\u7236\u8282\u70B9 ID", placeholder: "\u53EF\u7A7A\uFF0C\u7236\u8282\u70B9 ID" },
        { name: "isShow", label: "\u662F\u5426\u663E\u793A", placeholder: "\u53EF\u7A7A\uFF0C\u4EC5\u6570\u5B57\u751F\u6548" }
      ],
      resultHint: "list"
    },
    {
      id: "menu-type-save",
      label: "\u4FDD\u5B58\u83DC\u5355\u7C7B\u578B",
      utterance: "\u65B0\u589E\u6216\u4FEE\u6539\u83DC\u5355\u7C7B\u578B",
      keywords: ["\u4FDD\u5B58\u83DC\u5355\u7C7B\u578B", "\u65B0\u589E\u83DC\u5355\u7C7B\u578B", "\u4FEE\u6539\u83DC\u5355\u7C7B\u578B"],
      action: "menu.type.save",
      description: "\u65B0\u589E\u6216\u4FEE\u6539\u83DC\u5355\u7C7B\u578B\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u5E03\u5C40\u4E0E\u6837\u5F0F\u5927\u5BF9\u8C61\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u83DC\u5355\u7C7B\u578B\u5305\u542B\u5E03\u5C40\u3001\u6837\u5F0F\u4E0E\u914D\u7F6E\u5927\u5BF9\u8C61\uFF0C\u62BD\u5C49\u4E0D\u4EE3\u586B\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u7F16\u8F91\u5E76\u4FDD\u5B58\u3002"
    },
    {
      id: "menu-type-delete",
      label: "\u5220\u9664\u83DC\u5355\u7C7B\u578B",
      utterance: "\u5220\u9664\u6307\u5B9A\u83DC\u5355\u7C7B\u578B",
      keywords: ["\u5220\u9664\u83DC\u5355\u7C7B\u578B", "\u79FB\u9664\u83DC\u5355\u7C7B\u578B"],
      action: "menu.type.delete",
      description: "\u5220\u9664\u83DC\u5355\u7C7B\u578B\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u83DC\u5355\u7C7B\u578B\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u83DC\u5355\u8282\u70B9\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    },
    {
      id: "menu-type-set-default",
      label: "\u8BBE\u4E3A\u9ED8\u8BA4\u83DC\u5355\u7C7B\u578B",
      utterance: "\u628A\u83DC\u5355\u7C7B\u578B\u8BBE\u4E3A\u9ED8\u8BA4",
      keywords: ["\u8BBE\u4E3A\u9ED8\u8BA4", "\u9ED8\u8BA4\u83DC\u5355\u7C7B\u578B", "\u8BBE\u7F6E\u9ED8\u8BA4\u83DC\u5355\u7C7B\u578B"],
      action: "menu.type.set-default",
      description: "\u628A\u6307\u5B9A\u83DC\u5355\u7C7B\u578B\u8BBE\u4E3A\u9ED8\u8BA4\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u8BBE\u4E3A\u9ED8\u8BA4\u5F71\u54CD\u5168\u5C40\u83DC\u5355\u5C55\u793A\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u786E\u8BA4\u76EE\u6807\u7C7B\u578B\u540E\u529E\u7406\u3002"
    },
    {
      id: "menu-type-copy",
      label: "\u590D\u5236\u83DC\u5355\u7C7B\u578B",
      utterance: "\u590D\u5236\u73B0\u6709\u83DC\u5355\u7C7B\u578B",
      keywords: ["\u590D\u5236\u83DC\u5355\u7C7B\u578B", "\u62F7\u8D1D\u83DC\u5355\u7C7B\u578B"],
      action: "menu.type.copy",
      description: "\u590D\u5236\u83DC\u5355\u7C7B\u578B\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u586B\u5199\u65B0\u540D\u79F0\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u590D\u5236\u83DC\u5355\u7C7B\u578B\u6D89\u53CA\u5E03\u5C40\u914D\u7F6E\u590D\u5236\u4E0E\u65B0\u540D\u79F0\u786E\u8BA4\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u529E\u7406\u3002"
    },
    {
      id: "menu-node-save",
      label: "\u4FDD\u5B58\u83DC\u5355\u8282\u70B9",
      utterance: "\u65B0\u589E\u6216\u4FEE\u6539\u83DC\u5355\u8282\u70B9",
      keywords: ["\u4FDD\u5B58\u83DC\u5355\u8282\u70B9", "\u65B0\u589E\u83DC\u5355\u8282\u70B9", "\u4FEE\u6539\u83DC\u5355\u8282\u70B9"],
      action: "menu.node.save",
      description: "\u65B0\u589E\u6216\u4FEE\u6539\u83DC\u5355\u8282\u70B9\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u8DEF\u7531\u4E0E\u6837\u5F0F\u7B49\u5927\u91CF\u5B57\u6BB5\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u83DC\u5355\u8282\u70B9\u5305\u542B\u8DEF\u7531\u3001\u6743\u9650\u6807\u8BC6\u4E0E\u6837\u5F0F\u7B49\u5927\u91CF\u914D\u7F6E\uFF0C\u62BD\u5C49\u4E0D\u4EE3\u586B\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u7F16\u8F91\u4FDD\u5B58\u3002"
    },
    {
      id: "menu-node-delete",
      label: "\u5220\u9664\u83DC\u5355\u8282\u70B9",
      utterance: "\u5220\u9664\u6307\u5B9A\u83DC\u5355\u8282\u70B9",
      keywords: ["\u5220\u9664\u83DC\u5355\u8282\u70B9", "\u79FB\u9664\u83DC\u5355\u8282\u70B9"],
      action: "menu.node.delete",
      description: "\u5220\u9664\u83DC\u5355\u8282\u70B9\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u83DC\u5355\u8282\u70B9\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u5B50\u8282\u70B9\u4E0E\u6743\u9650\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    },
    {
      id: "menu-node-sort",
      label: "\u8C03\u6574\u83DC\u5355\u8282\u70B9\u6392\u5E8F",
      utterance: "\u8C03\u6574\u83DC\u5355\u8282\u70B9\u987A\u5E8F",
      keywords: ["\u83DC\u5355\u8282\u70B9\u6392\u5E8F", "\u8C03\u6574\u6392\u5E8F", "\u8282\u70B9\u6392\u5E8F"],
      action: "menu.node.sort",
      description: "\u8C03\u6574\u83DC\u5355\u8282\u70B9\u6392\u5E8F\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u6392\u5E8F\u8C03\u6574\u9700\u7ED3\u5408\u83DC\u5355\u6811\u6574\u4F53\u987A\u5E8F\u6838\u5BF9\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u62D6\u62FD\u6216\u586B\u5199\u6392\u5E8F\u540E\u4FDD\u5B58\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/okr.ts
var okrAiNativeConfig = {
  moduleId: "okr-dashboard",
  uiSchemaId: "d5-okr-dashboard",
  featureId: "OKR-DASHBOARDS",
  title: "OKR \u770B\u677F",
  classicRoute: "/okr/dashboards/dashboard",
  classicComponent: "src/views/okr/dashboard/index.vue",
  routePrefixes: ["/okr/dashboards", "/okr/dashboard"],
  intents: [
    {
      id: "okr-summary",
      label: "\u67E5\u770B OKR \u770B\u677F\u6982\u89C8",
      utterance: "\u67E5\u770B OKR \u76EE\u6807\u8FDB\u5EA6\u6982\u89C8",
      keywords: ["OKR \u770B\u677F", "OKR \u6982\u89C8", "\u76EE\u6807\u8FDB\u5EA6", "OKR \u67E5\u8BE2"],
      action: "d50301.okr.query",
      description: "\u6309\u5468\u671F/\u72B6\u6001/\u5173\u952E\u8BCD\u67E5\u8BE2 OKR \u76EE\u6807\u4E0E\u5173\u952E\u7ED3\u679C\uFF08\u542B\u5BF9\u9F50\u5173\u7CFB\uFF09\uFF0C\u7528\u4E8E\u770B\u677F\u53EA\u8BFB\u6458\u8981\u3002",
      riskLevel: 0,
      inputs: [
        { name: "cycleId", label: "\u5468\u671F ID", numeric: true, placeholder: "\u53EF\u7A7A\uFF0C\u6570\u5B57\u5468\u671F ID" },
        { name: "status", label: "\u76EE\u6807\u72B6\u6001", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1Aactive" },
        { name: "keyword", label: "\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u589E\u957F" }
      ],
      resultHint: "list"
    },
    {
      id: "okr-objectives",
      label: "\u67E5\u770B OKR \u76EE\u6807\u5217\u8868",
      utterance: "\u67E5\u770B OKR \u76EE\u6807\u5217\u8868",
      keywords: ["\u76EE\u6807\u5217\u8868", "OKR \u76EE\u6807", "\u6211\u7684\u76EE\u6807"],
      action: "okr.objective.list",
      description: "\u67E5\u8BE2\u5F53\u524D\u53EF\u89C1\u7684 OKR \u76EE\u6807\u5217\u8868\u3002",
      riskLevel: 0,
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "\u53EF\u7A7A" }],
      resultHint: "list"
    },
    {
      id: "okr-cycles",
      label: "\u67E5\u770B OKR \u5468\u671F",
      utterance: "\u67E5\u770B OKR \u5468\u671F\u5217\u8868",
      keywords: ["OKR \u5468\u671F", "\u5468\u671F\u5217\u8868"],
      action: "okr.cycle.list",
      description: "\u67E5\u8BE2\u79DF\u6237 OKR \u5468\u671F\u53CA\u5F53\u524D\u5468\u671F\u3002",
      riskLevel: 0,
      resultHint: "list"
    },
    {
      id: "okr-reviews",
      label: "\u67E5\u770B OKR \u590D\u76D8",
      utterance: "\u67E5\u770B OKR \u590D\u76D8\u8BB0\u5F55",
      keywords: ["OKR \u590D\u76D8", "\u590D\u76D8\u8BB0\u5F55", "\u590D\u76D8\u67E5\u8BE2"],
      action: "d50302.okr.review.query",
      description: "\u6309\u76EE\u6807\u4E0E\u590D\u76D8\u7C7B\u578B\u67E5\u8BE2 OKR \u590D\u76D8\u8BB0\u5F55\u3002",
      riskLevel: 0,
      inputs: [
        { name: "objectiveId", label: "\u76EE\u6807 ID", numeric: true, placeholder: "\u53EF\u7A7A\uFF0C\u6570\u5B57\u76EE\u6807 ID" },
        { name: "reviewType", label: "\u590D\u76D8\u7C7B\u578B", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1Amid" }
      ],
      resultHint: "list"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/portalCarousel.ts
var portalCarouselAiNativeConfig = {
  moduleId: "portal-carousel",
  uiSchemaId: "portal-carousel",
  featureId: "PORTAL-CAROUSEL",
  title: "\u8F6E\u64AD\u56FE\u7BA1\u7406",
  classicRoute: "/portal/portal/carousel",
  classicComponent: "src/views/_business/portal/portal/carousel/index.vue",
  routePrefixes: ["/portal/portal/carousel"],
  intents: [
    {
      id: "carousel-list",
      label: "\u67E5\u8BE2\u8F6E\u64AD\u56FE",
      utterance: "\u67E5\u8BE2\u8F6E\u64AD\u56FE\u5217\u8868",
      keywords: ["\u8F6E\u64AD\u56FE\u5217\u8868", "\u67E5\u8BE2\u8F6E\u64AD\u56FE", "\u8F6E\u64AD\u56FE\u67E5\u8BE2", "\u8F6E\u64AD\u56FE"],
      action: "carousel.list",
      description: "\u6309\u540D\u79F0/\u72B6\u6001\u53EA\u8BFB\u67E5\u8BE2\u5F53\u524D\u79DF\u6237\u8F6E\u64AD\u56FE\u5217\u8868\uFF08\u542B\u56FE\u7247\u6570\u91CF\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "name", label: "\u8F6E\u64AD\u56FE\u540D\u79F0", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u9996\u9875\u5BA3\u4F20" },
        { name: "status", label: "\u8F6E\u64AD\u56FE\u72B6\u6001", placeholder: "\u53EF\u7A7A\uFF0C0 \u7981\u7528 / 1 \u542F\u7528" }
      ],
      resultHint: "list"
    },
    {
      id: "carousel-detail",
      label: "\u67E5\u770B\u8F6E\u64AD\u56FE\u8BE6\u60C5",
      utterance: "\u67E5\u770B\u6307\u5B9A\u8F6E\u64AD\u56FE\u8BE6\u60C5",
      keywords: ["\u8F6E\u64AD\u56FE\u8BE6\u60C5", "\u8F6E\u64AD\u8BE6\u60C5"],
      action: "carousel.detail",
      description: "\u6309\u8F6E\u64AD\u56FE ID \u53EA\u8BFB\u67E5\u770B\u8F6E\u64AD\u56FE\u8BE6\u60C5\u3002",
      riskLevel: 0,
      inputs: [{ name: "id", label: "\u8F6E\u64AD\u56FE ID", required: true, placeholder: "\u8F6E\u64AD\u56FE ID" }],
      resultHint: "detail"
    },
    {
      id: "carousel-create",
      label: "\u65B0\u589E\u8F6E\u64AD\u56FE",
      utterance: "\u65B0\u589E\u4E00\u4E2A\u8F6E\u64AD\u56FE",
      keywords: ["\u65B0\u589E\u8F6E\u64AD\u56FE", "\u521B\u5EFA\u8F6E\u64AD\u56FE", "\u6DFB\u52A0\u8F6E\u64AD\u56FE"],
      action: "carousel.create",
      description: "\u65B0\u589E\u8F6E\u64AD\u56FE\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u65B0\u589E\u8F6E\u64AD\u56FE\u6D89\u53CA\u6837\u5F0F\u3001\u81EA\u52A8\u64AD\u653E\u4E0E\u5C55\u793A\u53C2\u6570\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u586B\u5199\u5E76\u63D0\u4EA4\u3002"
    },
    {
      id: "carousel-update",
      label: "\u7F16\u8F91\u8F6E\u64AD\u56FE",
      utterance: "\u7F16\u8F91\u8F6E\u64AD\u56FE\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u8F6E\u64AD\u56FE", "\u4FEE\u6539\u8F6E\u64AD\u56FE", "\u66F4\u65B0\u8F6E\u64AD\u56FE"],
      action: "carousel.update",
      description: "\u7F16\u8F91\u8F6E\u64AD\u56FE\u4FE1\u606F\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u8F6E\u64AD\u56FE\u6D89\u53CA\u6837\u5F0F\u4E0E\u5C55\u793A\u53C2\u6570\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "carousel-delete",
      label: "\u5220\u9664\u8F6E\u64AD\u56FE",
      utterance: "\u5220\u9664\u6307\u5B9A\u8F6E\u64AD\u56FE",
      keywords: ["\u5220\u9664\u8F6E\u64AD\u56FE", "\u79FB\u9664\u8F6E\u64AD\u56FE"],
      action: "carousel.delete",
      description: "\u5220\u9664\u8F6E\u64AD\u56FE\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u8F6E\u64AD\u56FE\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u5173\u8054\u56FE\u7247\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    },
    {
      id: "carousel-image-add",
      label: "\u6DFB\u52A0\u8F6E\u64AD\u56FE\u7247",
      utterance: "\u7ED9\u8F6E\u64AD\u56FE\u6DFB\u52A0\u56FE\u7247",
      keywords: ["\u6DFB\u52A0\u8F6E\u64AD\u56FE\u7247", "\u65B0\u589E\u8F6E\u64AD\u56FE\u7247"],
      action: "carousel.image.add",
      description: "\u7ED9\u8F6E\u64AD\u56FE\u6DFB\u52A0\u56FE\u7247\u53CA\u8DF3\u8F6C\u94FE\u63A5\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u6DFB\u52A0\u8F6E\u64AD\u56FE\u7247\u9700\u4E0A\u4F20\u56FE\u7247\u5E76\u586B\u5199\u8DF3\u8F6C\u94FE\u63A5\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u529E\u7406\u3002"
    },
    {
      id: "carousel-image-update",
      label: "\u7F16\u8F91\u8F6E\u64AD\u56FE\u7247",
      utterance: "\u7F16\u8F91\u8F6E\u64AD\u56FE\u7247\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u8F6E\u64AD\u56FE\u7247", "\u4FEE\u6539\u8F6E\u64AD\u56FE\u7247"],
      action: "carousel.image.update",
      description: "\u7F16\u8F91\u8F6E\u64AD\u56FE\u7247\u4FE1\u606F\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u8F6E\u64AD\u56FE\u7247\u6D89\u53CA\u56FE\u7247\u5730\u5740\u4E0E\u8DF3\u8F6C\u914D\u7F6E\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "carousel-image-delete",
      label: "\u5220\u9664\u8F6E\u64AD\u56FE\u7247",
      utterance: "\u5220\u9664\u6307\u5B9A\u8F6E\u64AD\u56FE\u7247",
      keywords: ["\u5220\u9664\u8F6E\u64AD\u56FE\u7247", "\u79FB\u9664\u8F6E\u64AD\u56FE\u7247"],
      action: "carousel.image.delete",
      description: "\u5220\u9664\u8F6E\u64AD\u56FE\u7247\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u8F6E\u64AD\u56FE\u7247\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u56FE\u7247\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    },
    {
      id: "carousel-image-sort",
      label: "\u8C03\u6574\u8F6E\u64AD\u56FE\u7247\u6392\u5E8F",
      utterance: "\u8C03\u6574\u8F6E\u64AD\u56FE\u7247\u987A\u5E8F",
      keywords: ["\u8F6E\u64AD\u56FE\u7247\u6392\u5E8F", "\u56FE\u7247\u6392\u5E8F", "\u8F6E\u64AD\u6392\u5E8F"],
      action: "carousel.image.sort",
      description: "\u8C03\u6574\u8F6E\u64AD\u56FE\u7247\u5C55\u793A\u987A\u5E8F\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u6392\u5E8F\u9700\u7ED3\u5408\u8F6E\u64AD\u56FE\u5168\u90E8\u56FE\u7247\u987A\u5E8F\u6838\u5BF9\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u62D6\u62FD\u6392\u5E8F\u540E\u4FDD\u5B58\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/role.ts
var roleAiNativeConfig = {
  moduleId: "role",
  uiSchemaId: "org-governance",
  featureId: "ORG-GOVERNANCE",
  title: "\u89D2\u8272\u7BA1\u7406",
  classicRoute: "/role/role",
  classicComponent: "src/views/_business/role/role/index.vue",
  routePrefixes: ["/role/role", "/svc/role"],
  intents: [
    {
      id: "org-role-query",
      label: "\u67E5\u8BE2\u89D2\u8272",
      utterance: "\u67E5\u8BE2\u89D2\u8272\u5217\u8868",
      keywords: ["\u89D2\u8272\u5217\u8868", "\u67E5\u8BE2\u89D2\u8272", "\u89D2\u8272\u67E5\u8BE2", "\u89D2\u8272"],
      action: "org.role.query",
      description: "\u6309\u5173\u952E\u8BCD/\u89D2\u8272 ID/\u89D2\u8272\u6807\u8BC6/\u72B6\u6001\u53EA\u8BFB\u67E5\u8BE2\u5F53\u524D\u79DF\u6237\u89D2\u8272\u5217\u8868\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u89D2\u8272\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u7BA1\u7406\u5458" },
        { name: "roleId", label: "\u89D2\u8272 ID", placeholder: "\u53EF\u7A7A\uFF0C\u89D2\u8272 ID" },
        { name: "roleKey", label: "\u89D2\u8272\u6807\u8BC6", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1Aadmin" },
        { name: "status", label: "\u89D2\u8272\u72B6\u6001", placeholder: "\u53EF\u7A7A\uFF0C0 \u6216 1" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list"
    },
    {
      id: "org-role-create",
      label: "\u65B0\u589E\u89D2\u8272",
      utterance: "\u65B0\u589E\u4E00\u4E2A\u89D2\u8272",
      keywords: ["\u65B0\u589E\u89D2\u8272", "\u521B\u5EFA\u89D2\u8272", "\u6DFB\u52A0\u89D2\u8272"],
      action: "org.role.create",
      description: "\u65B0\u589E\u89D2\u8272\u53CA\u83DC\u5355\u6388\u6743\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u83DC\u5355\u6811\u5927\u6570\u7EC4\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u65B0\u589E\u89D2\u8272\u6D89\u53CA\u6743\u9650\u6807\u8BC6\u3001\u6570\u636E\u8303\u56F4\u4E0E\u83DC\u5355\u6811\u6388\u6743\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u586B\u5199\u5E76\u63D0\u4EA4\u3002"
    },
    {
      id: "org-role-update",
      label: "\u7F16\u8F91\u89D2\u8272",
      utterance: "\u7F16\u8F91\u89D2\u8272\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u89D2\u8272", "\u4FEE\u6539\u89D2\u8272", "\u66F4\u65B0\u89D2\u8272"],
      action: "org.role.update",
      description: "\u7F16\u8F91\u89D2\u8272\u4FE1\u606F\u53CA\u83DC\u5355\u6388\u6743\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u89D2\u8272\u6D89\u53CA\u83DC\u5355\u6811\u6388\u6743\u4E0E\u6570\u636E\u8303\u56F4\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "org-role-status",
      label: "\u542F\u505C\u89D2\u8272",
      utterance: "\u8BBE\u7F6E\u89D2\u8272\u542F\u7528\u6216\u505C\u7528\u72B6\u6001",
      keywords: ["\u542F\u505C\u89D2\u8272", "\u542F\u7528\u89D2\u8272", "\u505C\u7528\u89D2\u8272", "\u89D2\u8272\u72B6\u6001"],
      action: "org.role.status",
      description: "\u8BBE\u7F6E\u89D2\u8272\u542F\u7528/\u505C\u7528\u72B6\u6001\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u542F\u505C\u89D2\u8272\u5F71\u54CD\u5DF2\u6388\u6743\u7528\u6237\u6743\u9650\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u9009\u62E9\u89D2\u8272\u5E76\u786E\u8BA4\u72B6\u6001\u53D8\u66F4\u3002"
    },
    {
      id: "org-role-data-scope",
      label: "\u8BBE\u7F6E\u89D2\u8272\u6570\u636E\u6743\u9650",
      utterance: "\u914D\u7F6E\u89D2\u8272\u6570\u636E\u6743\u9650\u8303\u56F4",
      keywords: ["\u89D2\u8272\u6570\u636E\u6743\u9650", "\u6570\u636E\u6743\u9650", "\u6570\u636E\u8303\u56F4"],
      action: "org.role.data-scope",
      description: "\u8BBE\u7F6E\u89D2\u8272\u6570\u636E\u6743\u9650\u8303\u56F4\u4E0E\u90E8\u95E8\u6388\u6743\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u6570\u636E\u6743\u9650\u914D\u7F6E\u6D89\u53CA\u90E8\u95E8\u6811\u4E0E\u6570\u636E\u8303\u56F4\u9009\u62E9\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "org-role-auth-user-grant",
      label: "\u6388\u6743\u89D2\u8272\u7528\u6237",
      utterance: "\u7ED9\u89D2\u8272\u6388\u6743\u7528\u6237",
      keywords: ["\u6388\u6743\u89D2\u8272\u7528\u6237", "\u89D2\u8272\u6388\u6743\u7528\u6237", "\u89D2\u8272\u5206\u914D\u7528\u6237"],
      action: "org.role.auth-user.grant",
      description: "\u7ED9\u89D2\u8272\u6388\u4E88\u7528\u6237\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u89D2\u8272\u7528\u6237\u6388\u6743\u5F71\u54CD\u7528\u6237\u6743\u9650\u8FB9\u754C\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u9009\u62E9\u7528\u6237\u540E\u4EBA\u5DE5\u6388\u6743\u3002"
    },
    {
      id: "org-role-auth-user-revoke",
      label: "\u53D6\u6D88\u89D2\u8272\u7528\u6237\u6388\u6743",
      utterance: "\u53D6\u6D88\u89D2\u8272\u7684\u7528\u6237\u6388\u6743",
      keywords: ["\u53D6\u6D88\u89D2\u8272\u6388\u6743", "\u53D6\u6D88\u7528\u6237\u6388\u6743", "\u79FB\u9664\u89D2\u8272\u7528\u6237"],
      action: "org.role.auth-user.revoke",
      description: "\u53D6\u6D88\u89D2\u8272\u7684\u7528\u6237\u6388\u6743\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u53D6\u6D88\u7528\u6237\u6388\u6743\u4F1A\u5F71\u54CD\u5DF2\u5206\u914D\u6743\u9650\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u76EE\u6807\u7528\u6237\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    },
    {
      id: "org-role-delete",
      label: "\u5220\u9664\u89D2\u8272",
      utterance: "\u5220\u9664\u6307\u5B9A\u89D2\u8272",
      keywords: ["\u5220\u9664\u89D2\u8272", "\u79FB\u9664\u89D2\u8272"],
      action: "org.role.delete",
      description: "\u5220\u9664\u89D2\u8272\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u89D2\u8272\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u786E\u8BA4\u89D2\u8272\u65E0\u5173\u8054\u7528\u6237\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/studio.ts
var STUDIO_AI_UI_SCHEMA_ID = "studio-ai-assistant";
var STUDIO_AI_FEATURE_ID = "STUDIO-AI-ASSISTANT";
var STUDIO_AI_SCHEMA_VERSION = "2.0.0";
var STUDIO_AI_FALLBACK_ROUTE = "/studio/editor/:projectId";
var STUDIO_AI_FALLBACK_COMPONENT = "src/views/studio/editor/index.vue";
var STUDIO_AI_CARD_SCHEMA = {
  uiSchemaId: STUDIO_AI_UI_SCHEMA_ID,
  version: STUDIO_AI_SCHEMA_VERSION,
  featureId: STUDIO_AI_FEATURE_ID,
  mode: "hybrid",
  semanticRefs: {
    objectType: "StudioAiDraft",
    metrics: [
      "studio.ai.draft.pending_count",
      "studio.project.count",
      "studio.page.count",
      "studio.page.recycled_count",
      "studio.release.count",
      "studio.release.active_count"
    ],
    terms: ["studio_ai_draft", "studio_project", "studio_page", "studio_release"]
  },
  fallback: {
    classicRoute: STUDIO_AI_FALLBACK_ROUTE,
    component: STUDIO_AI_FALLBACK_COMPONENT
  },
  components: [
    {
      type: "TaskCard",
      source: "studio.ai.draft.detail",
      fields: ["draftId", "pageId", "status", "baseRevision", "appliedRevision", "rollbackVersionId"],
      actions: ["studio.ai.draft.detail"]
    },
    {
      type: "PlanCard",
      source: "studio.ai.draft.detail",
      fields: ["archetype", "sections", "components", "dataNeeds", "assumptions", "questions"],
      actions: ["studio.ai.draft.detail", "studio.ai.draft.apply"]
    },
    {
      type: "ProgressCard",
      source: "studio.ai.draft.detail",
      fields: ["stage", "steps", "status"],
      actions: ["studio.ai.draft.detail"]
    },
    {
      type: "DiffCard",
      source: "studio.ai.draft.detail",
      fields: ["added", "updated", "removed", "summary"],
      actions: ["studio.ai.draft.detail", "studio.ai.draft.apply", "studio.ai.draft.rollback"]
    },
    {
      type: "DiffPreview",
      source: "studio.ai.draft.detail",
      fields: ["preview"],
      actions: ["studio.ai.draft.detail"]
    },
    {
      type: "MetricCards",
      source: "studio.ai.draft.list",
      bindings: ["pendingCount"],
      metrics: ["studio.ai.draft.pending_count"],
      actions: ["studio.ai.draft.list"]
    },
    {
      type: "ActionBar",
      actions: [
        "studio.ai.draft.list",
        "studio.ai.draft.detail",
        "studio.ai.draft.apply",
        "studio.ai.draft.rollback",
        "studio.page.patch",
        "studio.page.create",
        "studio.page.update"
      ]
    },
    {
      type: "ConfirmCard",
      actions: [
        "studio.ai.draft.apply",
        "studio.ai.draft.rollback",
        "studio.page.patch",
        "studio.page.create",
        "studio.page.update",
        "studio.version.create",
        "studio.release.create"
      ]
    },
    {
      type: "StatusChip",
      source: "studio.ai.draft.detail",
      field: "status",
      values: ["DRAFT", "APPLIED", "REVERTED"],
      actions: ["studio.ai.draft.detail"]
    },
    {
      type: "ErrorCard",
      source: "studio.ai.draft.detail",
      fields: ["code", "message", "retryable", "manualPath", "retryAction"],
      actions: ["studio.ai.draft.list", "studio.ai.draft.detail"],
      fallbackRoute: STUDIO_AI_FALLBACK_ROUTE
    },
    {
      type: "HistoryList",
      source: "studio.ai.draft.list",
      fields: ["items", "status", "durationMs", "tokens", "failureReason", "retryable", "retryAction"],
      actions: ["studio.ai.draft.list", "studio.ai.draft.detail", "studio.ai.draft.apply"]
    }
  ],
  bindings: {
    listDrafts: "studio.ai.draft.list",
    detailDraft: "studio.ai.draft.detail",
    apply: "studio.ai.draft.apply",
    rollback: "studio.ai.draft.rollback",
    updateCopy: "studio.page.patch",
    createPage: "studio.page.create",
    savePage: "studio.page.update",
    createVersion: "studio.version.create",
    restoreVersion: "studio.version.restore",
    createRelease: "studio.release.create",
    rollbackRelease: "studio.release.rollback",
    addComment: "studio.comment.add",
    updateComment: "studio.comment.update",
    deleteComment: "studio.comment.delete",
    saveEvent: "studio.event.save",
    saveView: "studio.view.save",
    saveVariable: "studio.variable.save",
    saveUserPreference: "studio.preference.user.save",
    saveProjectPreference: "studio.preference.project.save",
    listProjects: "studio.project.list",
    listPages: "studio.page.list",
    listReleases: "studio.release.list",
    fallback: STUDIO_AI_FALLBACK_ROUTE
  }
};
var STUDIO_AI_BINDINGS = STUDIO_AI_CARD_SCHEMA.bindings;
var STUDIO_AI_ACTIONS = Object.entries(STUDIO_AI_BINDINGS).filter(([key]) => key !== "fallback").map(([, action]) => action);
var STUDIO_COMPONENT_FIELD_WHITELIST = Object.freeze(
  Object.fromEntries(
    STUDIO_AI_CARD_SCHEMA.components.filter((component) => Array.isArray(component.fields)).map((component) => [component.type, [...component.fields ?? []]])
  )
);
var STUDIO_CARD_ACTION_WHITELIST = Array.from(
  new Set(STUDIO_AI_CARD_SCHEMA.components.flatMap((component) => [...component.actions ?? []]))
);
var studioAiNativeConfig = {
  moduleId: "studio",
  uiSchemaId: STUDIO_AI_UI_SCHEMA_ID,
  featureId: STUDIO_AI_FEATURE_ID,
  title: "Studio \u8BBE\u8BA1\u5DE5\u5177",
  classicRoute: STUDIO_AI_FALLBACK_ROUTE,
  classicComponent: STUDIO_AI_FALLBACK_COMPONENT,
  routePrefixes: ["/studio"],
  intents: [
    {
      id: "studio-ai-draft-list",
      label: "\u67E5\u770B AI \u751F\u6210\u8349\u7A3F",
      utterance: "\u67E5\u770B AI \u751F\u6210\u8349\u7A3F\u5217\u8868",
      keywords: ["AI \u8349\u7A3F", "\u8349\u7A3F\u5217\u8868", "AI \u751F\u6210\u8BB0\u5F55", "\u751F\u6210\u8349\u7A3F"],
      action: "studio.ai.draft.list",
      description: "\u6309\u9875\u9762 ID \u67E5\u8BE2 Studio AI \u751F\u6210\u8349\u7A3F\u5217\u8868\uFF08\u53EA\u8BFB\uFF0C\u52A8\u4F5C\u4E0E\u5B57\u6BB5\u4EE5 Studio AI \u52A9\u624B\u6307\u4EE4\u5951\u7EA6\u4E0E\u540E\u7AEF\u7B56\u7565\u4E3A\u51C6\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "pageId", label: "\u9875\u9762 ID", required: true, placeholder: "\u8BBE\u8BA1\u9875\u9762 ID" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~50\uFF0C\u53EF\u7A7A" }
      ],
      resultHint: "list"
    },
    {
      id: "studio-ai-draft-detail",
      label: "\u67E5\u770B\u8349\u7A3F\u8BE6\u60C5",
      utterance: "\u67E5\u770B AI \u8349\u7A3F\u8BE6\u60C5\u4E0E\u5DEE\u5F02\u9884\u89C8",
      keywords: ["\u8349\u7A3F\u8BE6\u60C5", "\u5DEE\u5F02\u9884\u89C8", "AI \u8349\u7A3F\u8BE6\u60C5"],
      action: "studio.ai.draft.detail",
      description: "\u67E5\u770B\u8349\u7A3F\u7ED3\u6784\u5316\u7ED3\u679C\u4E0E\u5DEE\u5F02\u9884\u89C8\uFF08\u53EA\u8BFB\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "draftId", label: "\u8349\u7A3F ID", required: true, placeholder: "\u8349\u7A3F ID \u5B57\u7B26\u4E32" }],
      resultHint: "detail"
    },
    {
      id: "studio-ai-draft-apply",
      label: "\u5E94\u7528 AI \u8349\u7A3F",
      utterance: "\u5E94\u7528 AI \u751F\u6210\u8349\u7A3F\u5230\u9875\u9762",
      keywords: ["\u5E94\u7528\u8349\u7A3F", "\u5E94\u7528 AI \u8349\u7A3F", "\u91C7\u7EB3\u8349\u7A3F"],
      action: "studio.ai.draft.apply",
      description: "\u4EBA\u5DE5\u786E\u8BA4\u540E\u628A\u8349\u7A3F\u8865\u4E01\u5E94\u7528\u5230\u9875\u9762\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u63D0\u4EA4\u540E\u7531\u7F51\u5173\u751F\u6210\u786E\u8BA4\u5355\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "draftId", label: "\u8349\u7A3F ID", required: true, placeholder: "\u8349\u7A3F ID \u5B57\u7B26\u4E32" },
        { name: "revision", label: "\u9875\u9762\u4FEE\u8BA2\u53F7", numeric: true, placeholder: "\u53EF\u7A7A\uFF0C\u6574\u6570" },
        { name: "versionLabel", label: "\u7248\u672C\u8BF4\u660E", placeholder: "\u53EF\u7A7A" }
      ],
      resultHint: "detail"
    },
    {
      id: "studio-ai-draft-rollback",
      label: "\u56DE\u9000 AI \u8349\u7A3F",
      utterance: "\u56DE\u9000\u5DF2\u5E94\u7528\u7684 AI \u751F\u6210\u8349\u7A3F",
      keywords: ["\u56DE\u9000\u8349\u7A3F", "\u56DE\u9000 AI \u8349\u7A3F", "\u64A4\u9500\u5E94\u7528"],
      action: "studio.ai.draft.rollback",
      description: "\u56DE\u9000\u5DF2\u5E94\u7528\u7684\u8349\u7A3F\u5E76\u4FDD\u7559\u7248\u672C\u5FEB\u7167\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u63D0\u4EA4\u540E\u7531\u7F51\u5173\u751F\u6210\u786E\u8BA4\u5355\uFF09\u3002",
      riskLevel: 2,
      inputs: [{ name: "draftId", label: "\u8349\u7A3F ID", required: true, placeholder: "\u8349\u7A3F ID \u5B57\u7B26\u4E32" }],
      resultHint: "detail"
    },
    {
      id: "studio-page-patch",
      label: "\u5DEE\u91CF\u4FDD\u5B58\u8BBE\u8BA1\u9875\u9762",
      utterance: "\u4FDD\u5B58\u9875\u9762\u5DEE\u91CF\u8865\u4E01",
      keywords: ["\u5DEE\u91CF\u4FDD\u5B58", "\u9875\u9762\u8865\u4E01", "\u4FDD\u5B58\u8BBE\u8BA1\u9875\u9762"],
      action: "studio.page.patch",
      description: "\u5DEE\u91CF\u4FDD\u5B58\u9875\u9762\u589E\u5220\u6539\u8865\u4E01\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u9700\u786E\u8BA4\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u5DEE\u91CF\u8865\u4E01\u5305\u542B\u5B8C\u6574\u8282\u70B9\u589E\u5220\u6539\u6570\u7EC4\u4E0E\u4E50\u89C2\u9501\u4FEE\u8BA2\u53F7\uFF0C\u62BD\u5C49\u4E0D\u91C7\u96C6\u590D\u6742\u7ED3\u6784\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u7F16\u8F91\u5668\u529E\u7406\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/systemDept.ts
var systemDeptAiNativeConfig = {
  moduleId: "system-dept",
  uiSchemaId: "org-governance",
  featureId: "ORG-GOVERNANCE",
  title: "\u90E8\u95E8\u7BA1\u7406",
  classicRoute: "/system/system/temp/migrate/dept",
  classicComponent: "src/views/_common/system/system_temp_migrate/dept/index.vue",
  routePrefixes: ["/system/system/temp/migrate/dept", "/svc/dept"],
  intents: [
    {
      id: "org-dept-query",
      label: "\u67E5\u8BE2\u90E8\u95E8",
      utterance: "\u67E5\u8BE2\u90E8\u95E8\u5217\u8868",
      keywords: ["\u90E8\u95E8\u5217\u8868", "\u67E5\u8BE2\u90E8\u95E8", "\u90E8\u95E8\u67E5\u8BE2"],
      action: "org.dept.query",
      description: "\u6309\u5173\u952E\u8BCD/\u4E0A\u7EA7\u90E8\u95E8/\u72B6\u6001\u53EA\u8BFB\u67E5\u8BE2\u5F53\u524D\u79DF\u6237\u90E8\u95E8\u5217\u8868\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u90E8\u95E8\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u7814\u53D1" },
        { name: "parentId", label: "\u4E0A\u7EA7\u90E8\u95E8 ID", placeholder: "\u53EF\u7A7A\uFF0C\u4E0A\u7EA7\u90E8\u95E8 ID" },
        { name: "status", label: "\u90E8\u95E8\u72B6\u6001", placeholder: "\u53EF\u7A7A\uFF0C0 \u6216 1" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list"
    },
    {
      id: "org-tree-query",
      label: "\u67E5\u8BE2\u90E8\u95E8\u6811",
      utterance: "\u67E5\u770B\u7EC4\u7EC7\u90E8\u95E8\u6811",
      keywords: ["\u90E8\u95E8\u6811", "\u7EC4\u7EC7\u6811", "\u7EC4\u7EC7\u67B6\u6784\u6811", "\u90E8\u95E8\u6811\u67E5\u8BE2"],
      action: "org.tree.query",
      description: "\u53EA\u8BFB\u67E5\u8BE2\u5F53\u524D\u79DF\u6237\u7EC4\u7EC7\u90E8\u95E8\u6811\uFF08\u53EF\u6309\u6839\u8282\u70B9/\u5173\u952E\u8BCD\u7B5B\u9009\uFF0Climit \u4E0A\u9650 30\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "rootId", label: "\u6839\u90E8\u95E8 ID", placeholder: "\u53EF\u7A7A\uFF0C\u6839\u90E8\u95E8 ID" },
        { name: "keyword", label: "\u90E8\u95E8\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u7814\u53D1" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list"
    },
    {
      id: "org-dept-create",
      label: "\u65B0\u589E\u90E8\u95E8",
      utterance: "\u65B0\u589E\u4E00\u4E2A\u90E8\u95E8",
      keywords: ["\u65B0\u589E\u90E8\u95E8", "\u521B\u5EFA\u90E8\u95E8", "\u6DFB\u52A0\u90E8\u95E8"],
      action: "org.dept.create",
      description: "\u65B0\u589E\u90E8\u95E8\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u4E0A\u7EA7\u90E8\u95E8\u3001\u7F16\u7801\u3001\u8D1F\u8D23\u4EBA\u7B49\u591A\u5B57\u6BB5\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u65B0\u589E\u90E8\u95E8\u6D89\u53CA\u5C42\u7EA7\u3001\u7F16\u7801\u3001\u8D1F\u8D23\u4EBA\u7B49\u5B8C\u6574\u5B57\u6BB5\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u586B\u5199\u5E76\u63D0\u4EA4\u3002"
    },
    {
      id: "org-dept-update",
      label: "\u7F16\u8F91\u90E8\u95E8",
      utterance: "\u7F16\u8F91\u90E8\u95E8\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u90E8\u95E8", "\u4FEE\u6539\u90E8\u95E8", "\u66F4\u65B0\u90E8\u95E8"],
      action: "org.dept.update",
      description: "\u7F16\u8F91\u90E8\u95E8\u4FE1\u606F\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u90E8\u95E8\u6D89\u53CA\u5C42\u7EA7\u4E0E\u8D1F\u8D23\u4EBA\u7B49\u7EC4\u7EC7\u5B57\u6BB5\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "org-dept-delete",
      label: "\u5220\u9664\u90E8\u95E8",
      utterance: "\u5220\u9664\u6307\u5B9A\u90E8\u95E8",
      keywords: ["\u5220\u9664\u90E8\u95E8", "\u79FB\u9664\u90E8\u95E8"],
      action: "org.dept.delete",
      description: "\u5220\u9664\u90E8\u95E8\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u90E8\u95E8\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u786E\u8BA4\u90E8\u95E8\u4E0B\u65E0\u4EBA\u5458\u4E0E\u5B50\u90E8\u95E8\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/systemPost.ts
var systemPostAiNativeConfig = {
  moduleId: "system-post",
  uiSchemaId: "org-governance",
  featureId: "ORG-GOVERNANCE",
  title: "\u5C97\u4F4D\u7BA1\u7406",
  classicRoute: "/system/system/temp/migrate/post",
  classicComponent: "src/views/_common/system/system_temp_migrate/post/index.vue",
  routePrefixes: ["/system/system/temp/migrate/post", "/svc/post"],
  intents: [
    {
      id: "org-position-query",
      label: "\u67E5\u8BE2\u5C97\u4F4D",
      utterance: "\u6309\u6761\u4EF6\u67E5\u8BE2\u5C97\u4F4D",
      keywords: ["\u67E5\u8BE2\u5C97\u4F4D", "\u5C97\u4F4D\u67E5\u8BE2", "\u6761\u4EF6\u67E5\u8BE2\u5C97\u4F4D"],
      action: "org.position.query",
      description: "\u6309\u5173\u952E\u8BCD/\u5C97\u4F4D/\u90E8\u95E8/\u72B6\u6001\u53EA\u8BFB\u67E5\u8BE2\u5F53\u524D\u79DF\u6237\u5C97\u4F4D\u5217\u8868\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u5C97\u4F4D\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u540E\u7AEF" },
        { name: "postId", label: "\u5C97\u4F4D ID", placeholder: "\u53EF\u7A7A\uFF0C\u5C97\u4F4D ID" },
        { name: "deptId", label: "\u90E8\u95E8 ID", placeholder: "\u53EF\u7A7A\uFF0C\u90E8\u95E8 ID" },
        { name: "status", label: "\u5C97\u4F4D\u72B6\u6001", placeholder: "\u53EF\u7A7A\uFF0C0 \u6216 1" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list"
    },
    {
      id: "org-post-list",
      label: "\u67E5\u770B\u5C97\u4F4D\u5217\u8868",
      utterance: "\u67E5\u770B\u5168\u90E8\u5C97\u4F4D\u5217\u8868",
      keywords: ["\u5C97\u4F4D\u5217\u8868", "\u5168\u90E8\u5C97\u4F4D", "\u5C97\u4F4D\u76EE\u5F55", "\u5C97\u4F4D\u6E05\u5355"],
      action: "org.post.list",
      description: "\u53EA\u8BFB\u67E5\u770B\u5C97\u4F4D\u76EE\u5F55\uFF08\u53EF\u6309\u5173\u952E\u8BCD\u8FC7\u6EE4\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u5C97\u4F4D\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u540E\u7AEF" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list"
    },
    {
      id: "org-position-create",
      label: "\u65B0\u589E\u5C97\u4F4D",
      utterance: "\u65B0\u589E\u4E00\u4E2A\u5C97\u4F4D",
      keywords: ["\u65B0\u589E\u5C97\u4F4D", "\u521B\u5EFA\u5C97\u4F4D", "\u6DFB\u52A0\u5C97\u4F4D"],
      action: "org.position.create",
      description: "\u65B0\u589E\u5C97\u4F4D\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u65B0\u589E\u5C97\u4F4D\u6D89\u53CA\u7F16\u7801\u3001\u5F52\u5C5E\u90E8\u95E8\u4E0E\u5206\u7C7B\u7B49\u5B57\u6BB5\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u586B\u5199\u5E76\u63D0\u4EA4\u3002"
    },
    {
      id: "org-position-update",
      label: "\u7F16\u8F91\u5C97\u4F4D",
      utterance: "\u7F16\u8F91\u5C97\u4F4D\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u5C97\u4F4D", "\u4FEE\u6539\u5C97\u4F4D", "\u66F4\u65B0\u5C97\u4F4D"],
      action: "org.position.update",
      description: "\u7F16\u8F91\u5C97\u4F4D\u4FE1\u606F\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u5C97\u4F4D\u6D89\u53CA\u7F16\u7801\u4E0E\u5F52\u5C5E\u90E8\u95E8\u7B49\u5B57\u6BB5\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "org-position-delete",
      label: "\u5220\u9664\u5C97\u4F4D",
      utterance: "\u5220\u9664\u6307\u5B9A\u5C97\u4F4D",
      keywords: ["\u5220\u9664\u5C97\u4F4D", "\u79FB\u9664\u5C97\u4F4D"],
      action: "org.position.delete",
      description: "\u5220\u9664\u5C97\u4F4D\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u5C97\u4F4D\u5C5E L4 \u9AD8\u98CE\u9669\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u786E\u8BA4\u5C97\u4F4D\u65E0\u5173\u8054\u4EBA\u5458\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/systemTenant.ts
var systemTenantAiNativeConfig = {
  moduleId: "system-tenant",
  uiSchemaId: "platform-tenant-governance",
  featureId: "PLATFORM-TENANT-GOVERNANCE",
  title: "\u79DF\u6237\u7BA1\u7406",
  classicRoute: "/system/system/temp/migrate/tenant",
  classicComponent: "src/views/_common/system/system_temp_migrate/tenant/index.vue",
  routePrefixes: ["/system/system/temp/migrate/tenant"],
  intents: [
    {
      id: "platform-tenant-query",
      label: "\u67E5\u8BE2\u79DF\u6237",
      utterance: "\u67E5\u8BE2\u79DF\u6237\u5217\u8868",
      keywords: ["\u79DF\u6237\u5217\u8868", "\u67E5\u8BE2\u79DF\u6237", "\u79DF\u6237\u67E5\u8BE2", "\u79DF\u6237"],
      action: "platform.tenant.query",
      description: "\u5E73\u53F0\u7EA7\u53EA\u8BFB\u67E5\u8BE2\u79DF\u6237\u6863\u6848\uFF08\u6309\u5173\u952E\u8BCD/\u5957\u9910/\u72B6\u6001\u7B5B\u9009\uFF0CPII \u5B57\u6BB5\u7531\u540E\u7AEF\u8131\u654F\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u79DF\u6237\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u4F01\u4E1A\u540D\u79F0" },
        { name: "packageId", label: "\u5957\u9910 ID", placeholder: "\u53EF\u7A7A\uFF0C\u5957\u9910 ID" },
        { name: "status", label: "\u79DF\u6237\u72B6\u6001", placeholder: "\u53EF\u7A7A\uFF0C0 \u6216 1" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 20" }
      ],
      resultHint: "list"
    },
    {
      id: "platform-quota-get",
      label: "\u67E5\u8BE2\u79DF\u6237\u914D\u989D",
      utterance: "\u67E5\u770B\u79DF\u6237\u914D\u989D",
      keywords: ["\u79DF\u6237\u914D\u989D", "\u914D\u989D\u67E5\u8BE2", "\u67E5\u770B\u914D\u989D"],
      action: "platform.quota.get",
      description: "\u53EA\u8BFB\u67E5\u770B\u79DF\u6237\u7684\u914D\u989D\u914D\u7F6E\u3002",
      riskLevel: 0,
      inputs: [{ name: "tenantId", label: "\u79DF\u6237 ID", placeholder: "\u53EF\u7A7A\uFF0C\u79DF\u6237 ID" }],
      resultHint: "detail"
    },
    {
      id: "platform-tenant-create",
      label: "\u65B0\u589E\u79DF\u6237",
      utterance: "\u65B0\u589E\u4E00\u4E2A\u79DF\u6237",
      keywords: ["\u65B0\u589E\u79DF\u6237", "\u521B\u5EFA\u79DF\u6237", "\u6DFB\u52A0\u79DF\u6237"],
      action: "platform.tenant.create",
      description: "\u65B0\u589E\u79DF\u6237\u53CA\u521D\u59CB\u7BA1\u7406\u5458\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u4F01\u4E1A\u8D44\u6599\u4E0E\u8D26\u53F7\u51ED\u636E\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u65B0\u589E\u79DF\u6237\u5305\u542B\u4F01\u4E1A\u8D44\u6599\u3001\u5957\u9910\u4E0E\u521D\u59CB\u7BA1\u7406\u5458\u8D26\u53F7\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u586B\u5199\u5E76\u63D0\u4EA4\u3002"
    },
    {
      id: "platform-tenant-update",
      label: "\u7F16\u8F91\u79DF\u6237",
      utterance: "\u7F16\u8F91\u79DF\u6237\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u79DF\u6237", "\u4FEE\u6539\u79DF\u6237", "\u66F4\u65B0\u79DF\u6237"],
      action: "platform.tenant.update",
      description: "\u7F16\u8F91\u79DF\u6237\u4FE1\u606F\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u79DF\u6237\u6D89\u53CA\u4F01\u4E1A\u8D44\u6599\u4E0E\u6388\u6743\u671F\u9650\u7B49\u5B57\u6BB5\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "platform-tenant-status",
      label: "\u542F\u505C\u79DF\u6237",
      utterance: "\u8BBE\u7F6E\u79DF\u6237\u542F\u7528\u6216\u505C\u7528\u72B6\u6001",
      keywords: ["\u542F\u505C\u79DF\u6237", "\u542F\u7528\u79DF\u6237", "\u505C\u7528\u79DF\u6237", "\u79DF\u6237\u72B6\u6001"],
      action: "platform.tenant.status",
      description: "\u8BBE\u7F6E\u79DF\u6237\u542F\u7528/\u505C\u7528\u72B6\u6001\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u542F\u505C\u79DF\u6237\u5F71\u54CD\u6574\u79DF\u6237\u8BBF\u95EE\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u9009\u62E9\u79DF\u6237\u5E76\u786E\u8BA4\u72B6\u6001\u53D8\u66F4\u3002"
    },
    {
      id: "platform-package-save",
      label: "\u4FDD\u5B58\u79DF\u6237\u5957\u9910",
      utterance: "\u65B0\u589E\u6216\u4FEE\u6539\u5E73\u53F0\u5957\u9910",
      keywords: ["\u4FDD\u5B58\u5957\u9910", "\u4FDD\u5B58\u79DF\u6237\u5957\u9910", "\u65B0\u589E\u5957\u9910", "\u4FEE\u6539\u5957\u9910"],
      action: "platform.package.save",
      description: "\u65B0\u589E\u6216\u4FEE\u6539\u5E73\u53F0\u5957\u9910\u53CA\u83DC\u5355\u6388\u6743\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u83DC\u5355\u6811\u5927\u6570\u7EC4\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u5957\u9910\u914D\u7F6E\u5305\u542B\u83DC\u5355\u6811\u5927\u6570\u7EC4\u6388\u6743\uFF0C\u62BD\u5C49\u4E0D\u4EE3\u586B\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u7F16\u8F91\u4FDD\u5B58\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/systemUser.ts
var systemUserAiNativeConfig = {
  moduleId: "system-user",
  uiSchemaId: "org-governance",
  featureId: "ORG-GOVERNANCE",
  title: "\u7528\u6237\u7BA1\u7406",
  classicRoute: "/system/system/temp/migrate/user",
  classicComponent: "src/views/_common/system/system_temp_migrate/user/index.vue",
  routePrefixes: ["/system/system/temp/migrate/user", "/svc/user"],
  intents: [
    {
      id: "org-user-query",
      label: "\u67E5\u8BE2\u7528\u6237",
      utterance: "\u67E5\u8BE2\u7528\u6237\u5217\u8868",
      keywords: ["\u7528\u6237\u5217\u8868", "\u67E5\u8BE2\u7528\u6237", "\u7528\u6237\u67E5\u8BE2", "\u7528\u6237\u4FE1\u606F\u67E5\u8BE2"],
      action: "org.user.query",
      description: "\u6309\u5173\u952E\u8BCD/\u90E8\u95E8/\u7528\u6237 ID/\u72B6\u6001\u53EA\u8BFB\u67E5\u8BE2\u5F53\u524D\u79DF\u6237\u7528\u6237\u5217\u8868\uFF08PII \u5B57\u6BB5\u7531\u540E\u7AEF\u8131\u654F\uFF09\u3002",
      riskLevel: 0,
      inputs: [
        { name: "keyword", label: "\u7528\u6237\u5173\u952E\u8BCD", placeholder: "\u53EF\u7A7A\uFF0C\u5982\uFF1A\u5F20\u4E09 / \u624B\u673A\u53F7" },
        { name: "deptId", label: "\u90E8\u95E8 ID", placeholder: "\u53EF\u7A7A\uFF0C\u90E8\u95E8 ID" },
        { name: "userId", label: "\u7528\u6237 ID", placeholder: "\u53EF\u7A7A\uFF0C\u7528\u6237 ID" },
        { name: "status", label: "\u8D26\u53F7\u72B6\u6001", placeholder: "\u53EF\u7A7A\uFF0C0 \u6216 1" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list"
    },
    {
      id: "org-user-detail",
      label: "\u67E5\u770B\u5458\u5DE5\u8BE6\u60C5",
      utterance: "\u67E5\u770B\u6307\u5B9A\u5458\u5DE5\u8BE6\u60C5",
      keywords: ["\u5458\u5DE5\u8BE6\u60C5", "\u7528\u6237\u8BE6\u60C5", "\u5458\u5DE5\u4FE1\u606F"],
      action: "org.user.detail",
      description: "\u6309\u7528\u6237 ID \u53EA\u8BFB\u67E5\u770B\u5458\u5DE5\u8BE6\u60C5\uFF08\u59D3\u540D\u3001\u90E8\u95E8\u3001\u72B6\u6001\u7B49\uFF0CPII \u7531\u540E\u7AEF\u8131\u654F\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "userId", label: "\u7528\u6237 ID", required: true, placeholder: "\u7528\u6237 ID" }],
      resultHint: "detail"
    },
    {
      id: "org-user-role-query",
      label: "\u67E5\u770B\u7528\u6237\u89D2\u8272",
      utterance: "\u67E5\u770B\u7528\u6237\u89D2\u8272\u5217\u8868",
      keywords: ["\u7528\u6237\u89D2\u8272", "\u7528\u6237\u89D2\u8272\u5217\u8868", "\u7528\u6237\u89D2\u8272\u67E5\u8BE2"],
      action: "org.user.role.query",
      description: "\u6309\u7528\u6237 ID \u53EA\u8BFB\u67E5\u8BE2\u8BE5\u7528\u6237\u5DF2\u5206\u914D\u7684\u89D2\u8272\u5217\u8868\u3002",
      riskLevel: 0,
      inputs: [
        { name: "userId", label: "\u7528\u6237 ID", placeholder: "\u53EF\u7A7A\uFF0C\u7528\u6237 ID" },
        { name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }
      ],
      resultHint: "list"
    },
    {
      id: "org-user-create",
      label: "\u65B0\u589E\u7528\u6237",
      utterance: "\u65B0\u589E\u4E00\u4E2A\u7528\u6237",
      keywords: ["\u65B0\u589E\u7528\u6237", "\u521B\u5EFA\u7528\u6237", "\u6DFB\u52A0\u7528\u6237"],
      action: "org.user.create",
      description: "\u65B0\u589E\u7528\u6237\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u8D26\u53F7\u3001\u90E8\u95E8\u3001\u89D2\u8272\u3001\u5C97\u4F4D\u7B49\u7ED3\u6784\u5316\u5B57\u6BB5\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u65B0\u589E\u7528\u6237\u6D89\u53CA\u8D26\u53F7\u3001\u90E8\u95E8\u3001\u89D2\u8272\u3001\u5C97\u4F4D\u7B49\u5B8C\u6574\u8D44\u6599\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u586B\u5199\u5E76\u63D0\u4EA4\u3002"
    },
    {
      id: "org-user-update",
      label: "\u7F16\u8F91\u7528\u6237",
      utterance: "\u7F16\u8F91\u7528\u6237\u4FE1\u606F",
      keywords: ["\u7F16\u8F91\u7528\u6237", "\u4FEE\u6539\u7528\u6237", "\u66F4\u65B0\u7528\u6237"],
      action: "org.user.update",
      description: "\u7F16\u8F91\u7528\u6237\u8D44\u6599\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7F16\u8F91\u7528\u6237\u6D89\u53CA\u5B8C\u6574\u5458\u5DE5\u8D44\u6599\u4E0E\u7EC4\u7EC7\u5F52\u5C5E\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u540E\u4FDD\u5B58\u3002"
    },
    {
      id: "org-user-status",
      label: "\u542F\u505C\u7528\u6237",
      utterance: "\u8BBE\u7F6E\u7528\u6237\u542F\u7528\u6216\u505C\u7528\u72B6\u6001",
      keywords: ["\u542F\u505C\u7528\u6237", "\u542F\u7528\u7528\u6237", "\u505C\u7528\u7528\u6237", "\u7528\u6237\u72B6\u6001"],
      action: "org.user.status",
      description: "\u8BBE\u7F6E\u7528\u6237\u8D26\u53F7\u542F\u7528/\u505C\u7528\u72B6\u6001\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u542F\u505C\u7528\u6237\u5F71\u54CD\u8D26\u53F7\u767B\u5F55\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u9009\u62E9\u7528\u6237\u5E76\u786E\u8BA4\u72B6\u6001\u53D8\u66F4\u3002"
    },
    {
      id: "org-user-role-grant",
      label: "\u6388\u6743\u7528\u6237\u89D2\u8272",
      utterance: "\u7ED9\u7528\u6237\u5206\u914D\u89D2\u8272",
      keywords: ["\u6388\u6743\u7528\u6237\u89D2\u8272", "\u7528\u6237\u6388\u6743\u89D2\u8272", "\u5206\u914D\u7528\u6237\u89D2\u8272"],
      action: "org.user.role.grant",
      description: "\u7ED9\u7528\u6237\u6388\u4E88\u89D2\u8272\uFF08L2 \u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u7528\u6237\u89D2\u8272\u6388\u6743\u6D89\u53CA\u6743\u9650\u8FB9\u754C\uFF0C\u8BF7\u5728\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u89D2\u8272\u6E05\u5355\u540E\u4EBA\u5DE5\u6388\u6743\u3002"
    },
    {
      id: "org-user-reset-password",
      label: "\u91CD\u7F6E\u7528\u6237\u5BC6\u7801",
      utterance: "\u91CD\u7F6E\u7528\u6237\u767B\u5F55\u5BC6\u7801",
      keywords: ["\u91CD\u7F6E\u5BC6\u7801", "\u91CD\u7F6E\u7528\u6237\u5BC6\u7801", "\u7528\u6237\u5BC6\u7801\u91CD\u7F6E"],
      action: "org.user.reset-password",
      description: "\u91CD\u7F6E\u6307\u5B9A\u7528\u6237\u767B\u5F55\u5BC6\u7801\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u542B\u654F\u611F\u51ED\u636E\uFF09\u3002",
      riskLevel: 2,
      handoffOnly: true,
      handoffReason: "\u91CD\u7F6E\u5BC6\u7801\u6D89\u53CA\u654F\u611F\u51ED\u636E\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u7531\u7BA1\u7406\u5458\u4EBA\u5DE5\u786E\u8BA4\u540E\u529E\u7406\u3002"
    },
    {
      id: "org-user-delete",
      label: "\u5220\u9664\u7528\u6237",
      utterance: "\u5220\u9664\u6307\u5B9A\u7528\u6237",
      keywords: ["\u5220\u9664\u7528\u6237", "\u79FB\u9664\u7528\u6237"],
      action: "org.user.delete",
      description: "\u5220\u9664\u7528\u6237\uFF08L4 \u9AD8\u98CE\u9669\u5199\u64CD\u4F5C\uFF0C\u9700\u4EBA\u5DE5\u786E\u8BA4\u4E14\u7981\u6B62 Agent \u81EA\u52A8\u6267\u884C\uFF09\u3002",
      riskLevel: 4,
      handoffOnly: true,
      handoffReason: "\u5220\u9664\u7528\u6237\u5C5E L4 \u9AD8\u98CE\u9669\u4E14\u4E0D\u53EF\u9006\uFF0C\u8BF7\u524D\u5F80\u7ECF\u5178\u9875\u9762\u6838\u5BF9\u7528\u6237\u540E\u4EBA\u5DE5\u529E\u7406\u3002"
    }
  ]
};

// src/views/_business/ai-native-shell/modules/workflow.ts
var WORKFLOW_AI_UI_SCHEMA_ID = "workflow";
var WORKFLOW_AI_FEATURE_ID = "WORKFLOW";
var WORKFLOW_AI_FALLBACK_ROUTE = "/workflow/workflow/task";
var WORKFLOW_AI_FALLBACK_COMPONENT = "src/views/_business/workflow/workflow/task/index.vue";
var workflowAiNativeConfig = {
  moduleId: "workflow",
  uiSchemaId: WORKFLOW_AI_UI_SCHEMA_ID,
  featureId: WORKFLOW_AI_FEATURE_ID,
  title: "\u6D41\u7A0B\u7BA1\u7406",
  classicRoute: WORKFLOW_AI_FALLBACK_ROUTE,
  classicComponent: WORKFLOW_AI_FALLBACK_COMPONENT,
  // 统一按 /workflow 命中：覆盖 /workflow/workflow/task|mine|approval|definition|start
  // 以及独立外壳 /workflow/workflow/starts/*（starts-shell 内同样挂载入口组件）。
  routePrefixes: ["/workflow"],
  intents: [
    {
      id: "workflow-todo-list",
      label: "\u67E5\u770B\u6211\u7684\u5F85\u529E",
      utterance: "\u67E5\u770B\u6211\u7684\u5F85\u529E",
      keywords: ["\u6211\u7684\u5F85\u529E", "\u5F85\u529E\u5217\u8868", "\u5F85\u529E\u4EFB\u52A1", "\u5F85\u6211\u529E\u7406"],
      action: "workflow.todo.list",
      description: "\u67E5\u8BE2\u5F53\u524D\u5458\u5DE5\u5C1A\u672A\u529E\u7406\u7684\u6D41\u7A0B\u5F85\u529E\u4EFB\u52A1\uFF08\u53EA\u8BFB\uFF0C\u8FD4\u56DE\u4EFB\u52A1\u540D\u3001\u6D41\u7A0B\u5B9E\u4F8B\u3001\u4E1A\u52A1\u7C7B\u578B\u4E0E\u5230\u8FBE\u65F6\u95F4\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }],
      resultHint: "list",
      resultColumns: ["taskId", "taskName", "processInstanceId", "businessType", "businessKey", "createTime"]
    },
    {
      id: "workflow-done-list",
      label: "\u67E5\u770B\u6211\u5DF2\u529E\u6D41\u7A0B",
      utterance: "\u67E5\u770B\u6211\u5DF2\u529E\u6D41\u7A0B",
      keywords: ["\u6211\u5DF2\u529E", "\u5DF2\u529E\u6D41\u7A0B", "\u5DF2\u529E\u4EFB\u52A1", "\u6211\u7684\u5DF2\u529E"],
      action: "workflow.done.list",
      description: "\u67E5\u8BE2\u5F53\u524D\u5458\u5DE5\u6700\u8FD1\u5DF2\u5904\u7406\u7684\u6D41\u7A0B\u4EFB\u52A1\uFF08\u53EA\u8BFB\uFF0C\u542B\u5DF2\u529E\u7ED3\u4E0E\u5DF2\u9A73\u56DE\u4EFB\u52A1\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }],
      resultHint: "list",
      resultColumns: ["taskId", "taskName", "processInstanceId", "status", "endTime"]
    },
    {
      id: "workflow-initiated-list",
      label: "\u67E5\u770B\u6211\u53D1\u8D77\u7684\u6D41\u7A0B",
      utterance: "\u67E5\u770B\u6211\u53D1\u8D77\u7684\u6D41\u7A0B",
      keywords: ["\u6211\u53D1\u8D77\u7684", "\u53D1\u8D77\u8BB0\u5F55", "\u6211\u7684\u7533\u8BF7\u6D41\u7A0B", "\u6211\u53D1\u8D77\u7684\u6D41\u7A0B"],
      action: "workflow.initiated.list",
      description: "\u67E5\u8BE2\u5F53\u524D\u5458\u5DE5\u53D1\u8D77\u7684\u6D41\u7A0B\u5B9E\u4F8B\u5217\u8868\uFF08\u53EA\u8BFB\uFF0C\u542B\u6D41\u7A0B\u540D\u79F0\u3001\u72B6\u6001\u3001\u5F53\u524D\u6B65\u9AA4\u4E0E\u53D1\u8D77\u65F6\u95F4\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "limit", label: "\u6700\u591A\u8FD4\u56DE\u6761\u6570", numeric: true, placeholder: "1~30\uFF0C\u9ED8\u8BA4 10" }],
      resultHint: "list",
      resultColumns: ["instId", "name", "processName", "sn", "status", "currentStepName", "businessType", "startTime"]
    },
    {
      id: "workflow-inst-detail",
      label: "\u67E5\u770B\u6D41\u7A0B\u8BE6\u60C5",
      utterance: "\u67E5\u770B\u6D41\u7A0B\u8BE6\u60C5",
      keywords: ["\u6D41\u7A0B\u8BE6\u60C5", "\u5B9E\u4F8B\u8BE6\u60C5", "\u5BA1\u6279\u8BB0\u5F55", "\u6D41\u7A0B\u8FDB\u5EA6"],
      action: "workflow.inst.detail",
      description: "\u6309\u6D41\u7A0B\u5B9E\u4F8B ID \u67E5\u770B\u6D41\u7A0B\u57FA\u672C\u4FE1\u606F\u3001\u6B65\u9AA4\u8FDB\u5EA6\u4E0E\u5BA1\u6279\u610F\u89C1\uFF08\u53EA\u8BFB\uFF0C\u4EC5\u9650\u672C\u4EBA\u53D1\u8D77\u6216\u53C2\u4E0E\u7684\u6D41\u7A0B\uFF09\u3002",
      riskLevel: 0,
      inputs: [{ name: "instId", label: "\u6D41\u7A0B\u5B9E\u4F8B ID", required: true, placeholder: "\u6D41\u7A0B\u5B9E\u4F8B ID" }],
      resultHint: "detail",
      resultColumns: [
        "instId",
        "name",
        "processName",
        "sn",
        "starter",
        "status",
        "currentStepName",
        "businessType",
        "startTime"
      ]
    },
    {
      id: "workflow-instance-start",
      label: "\u53D1\u8D77\u6D41\u7A0B",
      utterance: "\u53D1\u8D77\u6D41\u7A0B",
      keywords: ["\u53D1\u8D77\u6D41\u7A0B", "\u65B0\u5EFA\u6D41\u7A0B", "\u63D0\u4EA4\u7533\u8BF7", "\u53D1\u8D77\u7533\u8BF7"],
      action: "workflow.instance.start",
      description: "\u4EE5\u5F53\u524D\u5458\u5DE5\u8EAB\u4EFD\u53D1\u8D77\u4E00\u4E2A\u5DF2\u53D1\u5E03\u6D41\u7A0B\uFF08L2 \u5199\u64CD\u4F5C\uFF0C\u63D0\u4EA4\u540E\u7531\u7F51\u5173\u751F\u6210\u786E\u8BA4\u5355\uFF1BprocId \u4E0E procKey \u81F3\u5C11\u586B\u5199\u4E00\u4E2A\uFF0C\u590D\u6742\u8868\u5355\u5B57\u6BB5\u8BF7\u56DE\u7ECF\u5178\u9875\u586B\u5199\uFF09\u3002",
      riskLevel: 2,
      inputs: [
        { name: "title", label: "\u7533\u8BF7\u6807\u9898", required: true, placeholder: "\u4E0D\u8D85\u8FC7 200 \u5B57" },
        { name: "procId", label: "\u6D41\u7A0B\u5B9A\u4E49 ID", placeholder: "\u6D41\u7A0B\u5B9A\u4E49 ID \u6216\u6A21\u578B ID\uFF0C\u4E0E procKey \u4E8C\u9009\u4E00" },
        { name: "procKey", label: "\u6D41\u7A0B\u5B9A\u4E49 Key", placeholder: "\u6D41\u7A0B\u5B9A\u4E49 Key\uFF0C\u4E0E procId \u4E8C\u9009\u4E00" },
        { name: "businessType", label: "\u4E1A\u52A1\u7C7B\u578B", placeholder: "\u53EF\u7A7A" },
        { name: "variables", label: "\u6D41\u7A0B\u53D8\u91CF", json: true, placeholder: 'JSON \u5BF9\u8C61\uFF0C\u5982 {"days":3}\uFF0C\u53EF\u7A7A' }
      ],
      resultHint: "detail"
    },
    {
      id: "workflow-ai-step",
      label: "AI \u6B65\u9AA4\u59D4\u6D3E",
      utterance: "\u628A\u6D41\u7A0B AI \u6B65\u9AA4\u59D4\u6D3E\u4E3A\u4EFB\u52A1",
      keywords: ["AI \u6B65\u9AA4\u59D4\u6D3E", "\u6D41\u7A0B AI \u6B65\u9AA4", "\u59D4\u6D3E Agent \u4EFB\u52A1", "\u5DE5\u4F5C\u6D41 AI \u6B65\u9AA4"],
      action: "workflow.ai.step",
      description: "\u628A\u65E7 AI \u5DE5\u4F5C\u6D41\u7684\u4E00\u4E2A AI \u6B65\u9AA4\u59D4\u6D3E\u4E3A Agent OS \u4EFB\u52A1\uFF08L1\uFF0C\u53EA\u5EFA\u4EFB\u52A1\uFF0C\u4E0D\u9690\u5F0F\u6267\u884C\u4E1A\u52A1\u5199\u64CD\u4F5C\uFF09\u3002",
      riskLevel: 1,
      inputs: [
        { name: "goal", label: "\u6B65\u9AA4\u76EE\u6807", required: true, placeholder: "\u6B65\u9AA4\u76EE\u6807\uFF0C\u4E0D\u8D85\u8FC7 200 \u5B57" },
        { name: "taskType", label: "\u4EFB\u52A1\u7C7B\u578B", placeholder: "\u53EF\u7A7A\uFF0C\u7F3A\u7701 workflow" },
        { name: "inputs", label: "\u6B65\u9AA4\u8F93\u5165", json: true, placeholder: "JSON \u5BF9\u8C61\uFF0C\u53EF\u7A7A" },
        { name: "budgets", label: "\u9884\u7B97\u7EA6\u675F", json: true, placeholder: "JSON \u5BF9\u8C61\uFF0C\u53EF\u7A7A" }
      ],
      resultHint: "detail"
    },
    {
      id: "workflow-task-approve",
      label: "\u5BA1\u6279\u901A\u8FC7",
      utterance: "\u5BA1\u6279\u901A\u8FC7\u5F85\u529E\u4EFB\u52A1",
      keywords: ["\u5BA1\u6279\u901A\u8FC7", "\u540C\u610F\u5BA1\u6279", "\u901A\u8FC7\u6D41\u7A0B", "\u540C\u610F"],
      action: "workflow.task.approve",
      description: "\u5BA1\u6279\u901A\u8FC7\u6307\u5B9A\u5F85\u529E\u4EFB\u52A1\uFF08L3 \u5199\u64CD\u4F5C\uFF0C\u540E\u7AEF agent_allowed=false\uFF0C\u9700\u4EBA\u5DE5\u5230\u7ECF\u5178\u9875\u6838\u5BF9\u8868\u5355\u4E0E\u610F\u89C1\u540E\u786E\u8BA4\u529E\u7406\uFF09\u3002",
      riskLevel: 3,
      handoffOnly: true,
      handoffReason: "\u540E\u7AEF\u5951\u7EA6\u4E3A L3 \u4E14 agent_allowed=false\uFF0C\u5BA1\u6279\u610F\u89C1\u4E0E\u52A8\u6001\u8868\u5355\u9700\u5728\u7ECF\u5178\u9875\u9762\u4EBA\u5DE5\u6838\u5BF9\u786E\u8BA4\uFF0C\u4E0D\u901A\u8FC7\u62BD\u5C49\u76F4\u63A5\u6267\u884C\u3002",
      inputs: [
        { name: "taskId", label: "\u5F85\u529E\u4EFB\u52A1 ID", required: true, placeholder: "\u5F85\u529E\u4EFB\u52A1 ID" },
        { name: "opinion", label: "\u5BA1\u6279\u610F\u89C1", placeholder: "\u4E0D\u8D85\u8FC7 500 \u5B57\uFF0C\u53EF\u7A7A" },
        { name: "variables", label: "\u6D41\u7A0B\u53D8\u91CF", json: true, placeholder: "JSON \u5BF9\u8C61\uFF0C\u53EF\u7A7A" }
      ],
      resultHint: "detail"
    },
    {
      id: "workflow-task-reject",
      label: "\u9A73\u56DE",
      utterance: "\u9A73\u56DE\u5F85\u529E\u4EFB\u52A1",
      keywords: ["\u9A73\u56DE", "\u62D2\u7EDD\u5BA1\u6279", "\u9000\u56DE", "\u5BA1\u6279\u9A73\u56DE"],
      action: "workflow.task.reject",
      description: "\u9A73\u56DE\u6307\u5B9A\u5F85\u529E\u4EFB\u52A1\uFF08L3 \u5199\u64CD\u4F5C\uFF0C\u540E\u7AEF agent_allowed=false\uFF0C\u9700\u4EBA\u5DE5\u5230\u7ECF\u5178\u9875\u786E\u8BA4\u529E\u7406\uFF09\u3002",
      riskLevel: 3,
      handoffOnly: true,
      handoffReason: "\u540E\u7AEF\u5951\u7EA6\u4E3A L3 \u4E14 agent_allowed=false\uFF0C\u9A73\u56DE\u539F\u56E0\u4E0E\u4E1A\u52A1\u8868\u5355\u9700\u5728\u7ECF\u5178\u9875\u9762\u4EBA\u5DE5\u6838\u5BF9\u786E\u8BA4\uFF0C\u4E0D\u901A\u8FC7\u62BD\u5C49\u76F4\u63A5\u6267\u884C\u3002",
      inputs: [
        { name: "taskId", label: "\u5F85\u529E\u4EFB\u52A1 ID", required: true, placeholder: "\u5F85\u529E\u4EFB\u52A1 ID" },
        { name: "opinion", label: "\u9A73\u56DE\u610F\u89C1", placeholder: "\u4E0D\u8D85\u8FC7 500 \u5B57\uFF0C\u53EF\u7A7A" }
      ],
      resultHint: "detail"
    },
    {
      id: "workflow-task-transfer",
      label: "\u8F6C\u529E",
      utterance: "\u8F6C\u529E\u5F85\u529E\u4EFB\u52A1",
      keywords: ["\u8F6C\u529E", "\u8F6C\u4EA4", "\u8F6C\u7ED9\u4ED6\u4EBA", "\u4EFB\u52A1\u8F6C\u529E"],
      action: "workflow.task.transfer",
      description: "\u628A\u5F85\u529E\u4EFB\u52A1\u8F6C\u529E\u7ED9\u5176\u4ED6\u5458\u5DE5\uFF08L3 \u5199\u64CD\u4F5C\uFF0C\u540E\u7AEF agent_allowed=false\uFF0C\u9700\u4EBA\u5DE5\u5230\u7ECF\u5178\u9875\u786E\u8BA4\u529E\u7406\uFF09\u3002",
      riskLevel: 3,
      handoffOnly: true,
      handoffReason: "\u540E\u7AEF\u5951\u7EA6\u4E3A L3 \u4E14 agent_allowed=false\uFF0C\u9700\u5728\u7ECF\u5178\u9875\u9762\u9009\u62E9\u76EE\u6807\u529E\u7406\u4EBA\u5E76\u786E\u8BA4\u8F6C\u529E\uFF0C\u4E0D\u901A\u8FC7\u62BD\u5C49\u76F4\u63A5\u6267\u884C\u3002",
      inputs: [
        { name: "taskId", label: "\u5F85\u529E\u4EFB\u52A1 ID", required: true, placeholder: "\u5F85\u529E\u4EFB\u52A1 ID" },
        { name: "targetUserId", label: "\u76EE\u6807\u5458\u5DE5 ID", required: true, placeholder: "\u8F6C\u529E\u76EE\u6807\u5458\u5DE5 ID" }
      ],
      resultHint: "detail"
    },
    {
      id: "workflow-instance-withdraw",
      label: "\u64A4\u56DE",
      utterance: "\u64A4\u56DE\u5DF2\u53D1\u8D77\u6D41\u7A0B",
      keywords: ["\u64A4\u56DE\u6D41\u7A0B", "\u64A4\u9500\u6D41\u7A0B", "\u64A4\u56DE\u7533\u8BF7", "\u64A4\u56DE"],
      action: "workflow.instance.withdraw",
      description: "\u64A4\u56DE\u672C\u4EBA\u53D1\u8D77\u7684\u6D41\u7A0B\u5B9E\u4F8B\uFF08L3 \u5199\u64CD\u4F5C\uFF0C\u540E\u7AEF agent_allowed=false\uFF0C\u9700\u4EBA\u5DE5\u5230\u7ECF\u5178\u9875\u786E\u8BA4\u529E\u7406\uFF09\u3002",
      riskLevel: 3,
      handoffOnly: true,
      handoffReason: "\u540E\u7AEF\u5951\u7EA6\u4E3A L3 \u4E14 agent_allowed=false\uFF0C\u64A4\u56DE\u5F71\u54CD\u6D41\u7A0B\u72B6\u6001\uFF0C\u9700\u5728\u7ECF\u5178\u9875\u9762\u4EBA\u5DE5\u786E\u8BA4\u540E\u529E\u7406\uFF0C\u4E0D\u901A\u8FC7\u62BD\u5C49\u76F4\u63A5\u6267\u884C\u3002",
      inputs: [
        { name: "instId", label: "\u6D41\u7A0B\u5B9E\u4F8B ID", required: true, placeholder: "\u6D41\u7A0B\u5B9E\u4F8B ID" },
        { name: "opinion", label: "\u64A4\u56DE\u539F\u56E0", placeholder: "\u4E0D\u8D85\u8FC7 500 \u5B57\uFF0C\u53EF\u7A7A" }
      ],
      resultHint: "detail"
    }
  ]
};

// src/views/_business/ai-native-shell/moduleRegistry.ts
var MODULE_AI_NATIVE_CONFIGS = [
  filemanagerAiNativeConfig,
  helpDocsAiNativeConfig,
  infoPortalAiNativeConfig,
  calendarAiNativeConfig,
  dataqueryAiNativeConfig,
  okrAiNativeConfig,
  studioAiNativeConfig,
  workflowAiNativeConfig,
  appAdminAiNativeConfig,
  systemUserAiNativeConfig,
  systemDeptAiNativeConfig,
  systemTenantAiNativeConfig,
  systemPostAiNativeConfig,
  menuAdminAiNativeConfig,
  roleAiNativeConfig,
  portalCarouselAiNativeConfig,
  basicSettingsAiNativeConfig,
  imAiNativeConfig
];
function getModuleAiNativeConfig(moduleId) {
  return MODULE_AI_NATIVE_CONFIGS.find((config) => config.moduleId === moduleId) ?? null;
}
function findModuleConfigByRoute(path) {
  const clean = (path || "").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  let matched = null;
  let matchedLength = 0;
  for (const config of MODULE_AI_NATIVE_CONFIGS) {
    for (const rawPrefix of config.routePrefixes) {
      const prefix = rawPrefix.replace(/\/+$/, "");
      const hit = Boolean(prefix) && (clean === prefix || clean.startsWith(`${prefix}/`));
      if (hit && prefix.length > matchedLength) {
        matched = config;
        matchedLength = prefix.length;
      }
    }
  }
  return matched;
}
export {
  MODULE_AI_NATIVE_CONFIGS,
  findModuleConfigByRoute,
  getModuleAiNativeConfig
};
