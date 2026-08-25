# 旅记 · AI 旅行日记

根据照片自动生成游记的 AI 旅行日记应用。当前为**阶段 0 + 1**：项目脚手架、PWA、账号系统、照片上传与相册展示。

## 技术栈

- **Next.js 16**（App Router + TypeScript + Tailwind CSS）
- **Supabase**（Auth 认证 + Postgres 数据库 + Storage 照片存储）
- **exifr**（客户端 EXIF 提取：拍摄时间 / GPS）

## 目录结构

```
src/
  app/
    manifest.ts            # PWA manifest
    proxy.ts（src/proxy.ts） # 会话刷新 + 路由保护
    page.tsx               # 首页（按登录状态跳转）
    login/ signup/         # 登录 / 注册
    gallery/               # 相册（照片上传 + 按日期分组展示）
  components/
    auth/ upload/ gallery/ # 认证、上传、相册组件
  lib/
    supabase/              # 浏览器端 / 服务端 Supabase 客户端
    image.ts               # EXIF 提取 + 图片压缩
supabase/schema.sql        # 数据库建表 + RLS 策略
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
```

### 3. 启动

```bash
npm install
npm run dev
```

打开 http://localhost:3000 ，注册账号后即可上传照片。

## 照片上传流程（阶段 1 已实现）

1. 选图 → 客户端用 `exifr` 读取 **拍摄时间 + GPS**；
2. 客户端用 canvas 把照片压缩到最长边 1600px（JPEG）；
3. 上传到 Supabase Storage（路径 `{user_id}/{uuid}.jpg`）；
4. 元数据写入 `photos` 表；
5. 相册页按拍摄日期分组展示。

## 多设备同步说明

- 数据全部存于 Supabase 云端，任何设备登录同一账号即可看到相同照片；
- 会话通过 cookie 持久化，`src/proxy.ts` 每次请求自动刷新会话；
- RLS 策略保证不同账号的数据互相隔离。

## 已知限制 / 待办（后续阶段）

- **HEIC 照片**：iPhone 的 HEIC 在部分浏览器无法用 canvas 压缩，会回退为原图上传（EXIF 仍可读取）。
- **EXIF 方向**：已按 `from-image` 处理，个别老旧相机可能仍存在旋转问题。
- **完整离线缓存**：当前 service worker 只做基础兜底，阶段 6 用 Serwist 细化。
- **图标**：当前用 SVG 图标，iOS 安装建议补 192/512 的 PNG。
- 后续阶段：AI 打标签 → 生成游记（阶段 2）、时间线/地图（阶段 3）、编辑润色（阶段 4）、分享导出（阶段 5）。
