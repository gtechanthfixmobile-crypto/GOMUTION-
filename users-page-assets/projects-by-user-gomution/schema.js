(function (global) {
  "use strict";

  const GomutionSchema = {
    version: "2026.12.1",
    brand: "GOMUTION",
    channelName: "gomution_dev_sync_v1",
    assets: {
      aiLogo: "../../assets/Gallery/gomution-ai-brand-logo.jpg",
      brandLogo: "../../assets/Gallery/gomution-logo.jpg"
    },
    createMessage(payload) {
      const p = payload && typeof payload === "object" ? payload : {};
      return {
        id: String(p.id || "msg_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7)),
        threadId: String(p.threadId || "ai"),
        role: p.role === "user" || p.role === "system" ? p.role : "assistant",
        sender: String(p.sender || "GOMUTION AI"),
        text: String(p.text || ""),
        createdAt: Number(p.createdAt || Date.now())
      };
    },
    createThread(payload) {
      const p = payload && typeof payload === "object" ? payload : {};
      return {
        id: String(p.id || "thread_" + Date.now()),
        title: String(p.title || "GOMUTION Thread"),
        type: p.type === "room" || p.type === "dm" ? p.type : "ai",
        updatedAt: Number(p.updatedAt || Date.now()),
        messages: Array.isArray(p.messages) ? p.messages.map((m) => this.createMessage(m)) : []
      };
    }
  };

  global.GomutionSchema = GomutionSchema;
})(window);
