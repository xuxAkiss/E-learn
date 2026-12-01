# 研词译境 · 考研英语语境闭环背词工具

专精**考研英语长难句翻译**的个人向语境闭环背词工具（移动端优先 PWA）：
- **Stage 0 · 选词定靶**：AI 生成或粘贴考研语段 → 手机单击陌生词（自动词形还原去重）→ 凑满 50 词锁定。
- **Stage 1 · 隔离速记**：10 词一组翻卡速记，带音标发音与“展开昨日来源原句”。
- **Stage 2 · 原文翻译验收**：T+1 回译昨日原语段，点查目标词即判忘，DeepSeek 按考研评分标准逐句批改。
- **Stage 3 · FSRS-5 新境复习**：到期词在 DeepSeek 生成的全新语段中浅黄高亮提醒，点击查义立即变红降级 `Again`。

---

## 5 分钟上线部署指南（Vercel + 免费云 PostgreSQL + 专属域名）

### 第 1 步：创建免费云端 PostgreSQL 数据库（选其一）
- **推荐 [Neon](https://neon.tech)**（或 Supabase）：注册后新建一个 Project，复制得到的连接串 `DATABASE_URL`（形如 `postgresql://user:pass@ep-xxx.aws.neon.tech/neondb?sslmode=require`）。

### 第 2 步：推代码到你的 GitHub 仓库
```bash
git init
git add .
git commit -m "init kaoyan context vocab"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<仓库名>.git
git push -u origin main
```

### 第 3 步：导入 Vercel 并配置环境变量
1. 打开 [Vercel](https://vercel.com) → **Add New Project** → 选择你的 GitHub 仓库。
2. 在 **Environment Variables** 中添加以下变量：
   - `DATABASE_URL`：粘贴第 1 步获取的 PostgreSQL 连接串
   - `APP_PASSCODE`：设置一个你的私人访问密码（防止别人访问你的域名并消耗 API）
   - `DEEPSEEK_API_KEY`：可选（也可以部署后直接在网页【设置】页面里填写）
3. 点击 **Deploy** 部署完成。

### 第 4 步：同步数据库表结构 & 导入 6000 词库
- 在本地把 `.env` 中的 `DATABASE_URL` 改为你的云端连接串，执行一次建表：
  ```bash
  npx prisma db push
  ```
- 然后直接打开你的网站，首页会弹出 **“一键初始化 6000 考研词库”** 按钮（或者本地执行 `npm run db:seed`），几秒钟即可完成全部 6000 词导入！

### 第 5 步：绑定你的专属域名（让手机/国内顺畅访问）
1. 在 Vercel 项目 **Settings → Domains** 中输入你的专属域名（如 `vocab.yourdomain.com`）。
2. 前往你的域名解析控制台（阿里云 / 腾讯云 / Cloudflare），按 Vercel 提示添加一条 `CNAME` 记录即可（国内网络若需更佳直连，可在 Vercel 提示下使用 `cname-china.vercel-dns.com`）。
3. 手机浏览器打开你的专属域名，输入一次 `APP_PASSCODE`，在浏览器菜单点击 **“添加到主屏幕”** 即可全屏当 App 使用！
