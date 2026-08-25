"use client";

import { useEffect } from "react";

/** 仅在生产环境注册 Service Worker，避免开发期缓存干扰。 */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* 注册失败不影响主流程 */
      });
    }
  }, []);

  return null;
}
