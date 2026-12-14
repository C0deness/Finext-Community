const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("finext", {
  pickAttachment() {
    return ipcRenderer.invoke("files:pick");
  },
  notify(title, body) {
    ipcRenderer.send("notify", { title, body });
  },
  openWindow(channelId) {
    ipcRenderer.send("window:open", channelId);
  },
  platform: process.platform,
  staff() {
    return ipcRenderer.invoke("finext:staff");
  },
  login(email, password) {
    return ipcRenderer.invoke("finext:login", { email, password });
  },
  embed: {
    show(payload) { return ipcRenderer.invoke("embed:show", payload); },
    bounds(payload) { return ipcRenderer.invoke("embed:bounds", payload); },
    hide(name) { return ipcRenderer.invoke("embed:hide", { name }); },
    back(name) { return ipcRenderer.invoke("embed:back", { name }); },
    forward(name) { return ipcRenderer.invoke("embed:forward", { name }); },
    reload(name) { return ipcRenderer.invoke("embed:reload", { name }); },
    load(url, name) { return ipcRenderer.invoke("embed:load", { url, name }); },
    state(name) { return ipcRenderer.invoke("embed:state", { name }); },
    onNav(callback) {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on("embed:nav", listener);
      return () => ipcRenderer.removeListener("embed:nav", listener);
    },
  },
  google: {
    status(profileId) { return ipcRenderer.invoke("google:status", profileId); },
    connect(profileId) { return ipcRenderer.invoke("google:connect", profileId); },
    disconnect(profileId) { return ipcRenderer.invoke("google:disconnect", profileId); },
    setClient(clientId, clientSecret) { return ipcRenderer.invoke("google:setClient", { clientId, clientSecret }); },
    importClient() { return ipcRenderer.invoke("google:importClient"); },
    call(profileId, action, payload) { return ipcRenderer.invoke("google:call", { profileId, action, ...payload }); },
    openChromeLogin(continueUrl) { return ipcRenderer.invoke("google:openChromeLogin", continueUrl); },
    importChromeSession() { return ipcRenderer.invoke("google:importChromeSession"); },
    waitChromeSession() { return ipcRenderer.invoke("google:waitChromeSession"); },
    onChromeSession(callback) {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on("google:chrome-session", listener);
      return () => ipcRenderer.removeListener("google:chrome-session", listener);
    },
    onChromeStatus(callback) {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on("google:chrome-status", listener);
      return () => ipcRenderer.removeListener("google:chrome-status", listener);
    },
    onCookieMismatch(callback) {
      const listener = (_event, data) => callback(data);
      ipcRenderer.on("google:cookie-mismatch", listener);
      return () => ipcRenderer.removeListener("google:cookie-mismatch", listener);
    },
  },
});
