# 部署上线（GitHub + Vercel + Supabase）

把「旅记」从本地 `npm run dev` 变成公网可访问的线上产品。全程约 15 分钟。

> 前置：本地 `npm run build` 已通过，说明代码可直接上生产，无需改动。

## 需要准备

- 一个 **GitHub** 账号（放源码）
- 一个 **Vercel** 账号（直接用 GitHub 登录最快）
- 已就绪的 **Supabase** 项目（复用现有，数据都在）

---

## 一、把代码推到 GitHub

1. 浏览器打开 github.com → 右上角 `+` → **New repository**
   - 名字填 `ai-travel-diary`（或任意）
   - 选 **Public**（简历要公开源码才看得到）
   - **不要**勾选 README / .gitignore / license（仓库里已经有了，勾了会冲突）
   - 点 Create

2. 回到本机，在项目目录执行（把 `你的用户名` 换成你的 GitHub 用户名）：

   ```bash
   git remote add origin https://github.com/你的用户名/ai-travel-diary.git
   git push -u origin master
   ```

   > 本项目当前分支是 `master`，GitHub 和 Vercel 都支持，不用改。

---

## 二、Vercel 导入并部署

1. 打开 vercel.com → **Log in**（选 Continue with GitHub）
2. **Add New → Project → Import**，授权后选中 `ai-travel-diary`
3. Vercel 会自动识别 **Next.js**，Build Command 默认 `npm run build`，直接点 **Deploy**
4. 第一次部署会成功（此时 AI 接口还没配 key，属正常，下一步补）

---

## 三、配置 Vercel 环境变量

Project Settings → **Environment Variables**，把本地 `.env.local` 里的 **5 个键**原样复制进来（值也从 `.env.local` 里取）：

| 变量名 | 说明 |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 项目地址 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon 公钥 |
| `AI_API_KEY` | 硅基流动（或其它）API 密钥 |
| `AI_BASE_URL` | 默认 `https://api.siliconflow.cn/v1` |
| `AI_MODEL` | 默认 `Qwen/Qwen3-VL-8B-Instruct` |

保存后点 **Redeploy**（`NEXT_PUBLIC_*` 是在构建期内联的，改环境变量必须重新部署才生效）。

> `AI_API_KEY` 是服务端变量，**不会**暴露给访客。

---

## 四、Supabase 授权线上域名

Supabase 控制台 → **Authentication → URL Configuration**：

1. **Site URL** 改成 `https://你的项目名.vercel.app`
2. **Redirect URLs** 增加 `https://你的项目名.vercel.app/**` 和 `https://你的项目名.vercel.app/login` 等
3. 回到 **Authentication → Providers → Email**，确认 **Confirm email** 是**关闭**状态（否则访客注册后收不到确认邮件、登录不了）

> 复用现有项目 = 数据库已经建好、数据都在，这一步只需授权域名，不用重跑 schema。

---

## 五、验证

打开线上地址走一遍完整链路：

1. 注册 / 登录（确认能进相册）
2. 上传一张照片（含 iPhone HEIC 更好）→ 看是否转码成功
3. 生成游记 / AI 润色（确认 AI key 已生效）
4. 发布分享 → 用无痕窗口打开 `/s/…` 确认公开可看
5. 手机打开 → Safari「添加到主屏幕」看 PWA 图标

---

## 之后

- 每次 `git push`，Vercel **自动重新部署**。
- 建议在 README 顶部放线上链接 + 两张截图，简历直接引用。
