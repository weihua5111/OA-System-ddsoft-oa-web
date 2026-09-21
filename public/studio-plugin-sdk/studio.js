/**
 * Studio 插件 RPC。在沙箱 iframe 里执行，只能 postMessage。
 * 20260919-chenweihua
 */
(function (global) {
  var seq = 1;
  var pending = new Map();
  var listeners = {
    selectionchange: new Set(),
    documentchange: new Set(),
    pagechange: new Set()
  };

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.kind === 'res') {
      var slot = pending.get(data.id);
      if (!slot) return;
      pending.delete(data.id);
      if (data.ok) slot.resolve(data.result);
      else slot.reject(new Error(data.error || '调用失败'));
      return;
    }
    if (data.kind === 'event' && listeners[data.name]) {
      listeners[data.name].forEach(function (fn) {
        fn(data.payload);
      });
    }
  });

  function call(method, params) {
    var id = seq;
    seq += 1;
    return new Promise(function (resolve, reject) {
      pending.set(id, { resolve: resolve, reject: reject });
      parent.postMessage({ kind: 'req', id: id, method: method, params: params }, '*');
    });
  }

  global.studio = {
    getSelection: function () {
      return call('getSelection', null);
    },
    getNodeById: function (id) {
      return call('getNodeById', id);
    },
    getPageNodes: function () {
      return call('getPageNodes', null);
    },
    getDocumentMeta: function () {
      return call('getDocumentMeta', null);
    },
    createNode: function (schema) {
      return call('createNode', schema);
    },
    updateNode: function (id, patch) {
      return call('updateNode', { id: id, patch: patch });
    },
    deleteNode: function (id) {
      return call('deleteNode', id);
    },
    setSelection: function (ids) {
      return call('setSelection', ids);
    },
    notify: function (message) {
      return call('notify', message);
    },
    commit: function () {
      return call('commit', null);
    },
    on: function (name, fn) {
      var set = listeners[name];
      if (!set) throw new Error('未知事件');
      set.add(fn);
      return function () {
        set.delete(fn);
      };
    }
  };
})(window);
