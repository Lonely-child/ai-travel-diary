# 旅记 · AI 旅行日记

根据照片自动生成游记的 AI 旅行日记应用。当前为**阶段 0～6**：账号、相册、AI 游记、足迹、编辑润色、分享导出、HEIC 上传、PWA 图标与离线缓存。

## 技术栈

- **Next.js 16**（App Router + TypeScript + Tailwind CSS）
- **Supabase**（Auth 认证 + Postgres 数据库 + Storage 照片存储）
- **exifr**（客户端 EXIF 提取：拍摄时间 / GPS）
- **Leaflet + OpenStreetMap**（足迹地图，无需地图 API Key）
- **heic-to**（浏览器端把 iPhone HEIC 转成 JPEG 再压缩上传）
- **PWA**（192/512 PNG 图标 + Service Worker 离线回看）

## 目录结构

```
src/
  app/
    manifest.ts            # PWA manifest
    proxy.ts（src/proxy.ts） # 会话刷新 + 路由保护
    page.tsx               # 首页（按登录状态跳转）
    login/ signup/         # 登录 / 注册
    gallery/               # 相册（照片上传 + 按日期分组展示）
    entries/               # 游记列表与编辑 / 润色 / 分享
    journey/               # 时间线 + 地图
    s/[token]              # 公开分享页（无需登录）
  components/
    auth/ upload/ gallery/ # 认证、上传、相册组件
  lib/
    supabase/              # 浏览器端 / 服务端 Supabase 客户端
    image.ts               # EXIF 提取 + 图片压缩
supabase/schema.sql        # 数据库建表 + RLS 策略
supabase/migrate-stage3.sql # 已有库升级（分享链接）
```

## 快速开始

### 0. 环境要求

> ⚠️ 当前 Supabase SDK 要求 **Node.js ≥ 22**。若你仍在使用 Node 21，请先升级到 Node 22 LTS，否则服务端 Supabase 调用可能报错。

### 1. 创建 Supabase 项目

1. 前往 [supabase.com](https://supabase.com) 注册并创建项目。
2. 在 **SQL Editor** 中，把 `supabase/schema.sql` 的**整段内容**粘贴执行。这一步会创建：
   - 四张表：`profiles`、`trips`、`photos`、`entries`
   - `photos` 存储桶
   - 行级安全（RLS）策略（用户只能访问自己的数据）
   - 注册时自动创建 `profile` 的触发器
3. 在 **Project Settings → API** 中，复制 `Project URL` 和 `anon public` key。

### 2. 配置环境变量

```bash
cp .env.local.example .env.local
```

编辑 `.env.local`：

```env
NEXT_PUBLIC_SUPABASE_URL=https://你的项目-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=你的-anon-key

# 游记生成：推荐硅基流动（国内注册即可，不必买 Anthropic 官方 key）
AI_API_KEY=你的硅基流动密钥
AI_BASE_URL=https://api.siliconflow.cn/v1
AI_MODEL=Qwen/Qwen3-VL-8B-Instruct
```

硅基流动：打开 [cloud.siliconflow.cn](https://cloud.siliconflow.cn) 注册 → 控制台创建 API Key。看图模型必须带 VL（如 `Qwen/Qwen3-VL-8B-Instruct`），纯文本模型写不了游记。

### 3. 启动

```bash
npm install
npm run dev
```

打开 http://localhost:3000 ，注册账号后即可上传照片。

本地开发建议关掉邮箱验证，否则注册后无法立刻登录：Supabase 控制台 → **Authentication → Providers → Email** → 关闭 **Confirm email**。

若你的库是阶段 2 之前建的，还需要再执行一次 `supabase/migrate-stage3.sql`（给游记表加上分享 token）。新项目只需执行 `schema.sql`。

## 照片上传流程（阶段 1 已实现）

1. 选图 → 客户端用 `exifr` 读取 **拍摄时间 + GPS**；
2. 客户端把照片压缩到最长边 1600px（JPEG）；iPhone **HEIC** 会先转码再压缩；
3. 上传到 Supabase Storage（路径 `{user_id}/{uuid}.jpg`）；
4. 元数据写入 `photos` 表；
5. 相册页按拍摄日期分组展示。

## 足迹 / 编辑 / 分享 / 安装

- **足迹**：导航「足迹」按拍摄日期排时间线；带 GPS 的照片会画在 OpenStreetMap 上。
- **编辑润色**：打开一篇游记可改标题正文、用 AI 换文风，或重新根据照片生成。
- **分享导出**：点「发布分享」得到公开链接（`/s/…`，不用登录也能看）；也可导出 Markdown，或用浏览器打印成 PDF。
- **加到主屏幕**：生产环境会注册 Service Worker。iOS 用 Safari「添加到主屏幕」即可，已提供 180/192/512 PNG 图标。

## 多设备同步说明

- 数据全部存于 Supabase 云端，任何设备登录同一账号即可看到相同照片；
- 会话通过 cookie 持久化，`src/proxy.ts` 每次请求自动刷新会话；
- RLS 策略保证不同账号的数据互相隔离。

## 部署上线

把项目从本地 `npm run dev` 部署成公网可访问的线上产品（GitHub + Vercel + 复用现有 Supabase），见 [`DEPLOY.md`](DEPLOY.md)。

## 已知限制

- **EXIF 方向**：已按 `from-image` 处理，个别老旧相机可能仍存在旋转问题。
- 离线可打开应用壳、看过的相册图和地图瓦片；上传照片、AI 生成游记仍需联网。
