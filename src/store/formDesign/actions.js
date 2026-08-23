export function setFormConfig({ commit, state }, formConfig) {
  if (formConfig && formConfig.content) {
    commit('setFormConfig', JSON.parse(formConfig.content));
  }
}
