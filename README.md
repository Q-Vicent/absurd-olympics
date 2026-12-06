# 离谱奥运会

这个文件说明怎么在本地开赛、改题，以及把网站发布到 GitHub Pages。

## 在自己的电脑上试玩

1. 在 Windows 文件资源管理器里进入这个项目的 `olympics` 文件夹。在地址栏输入 `powershell` 并按回车。
2. 运行 `python -m http.server 8000 --bind 127.0.0.1`。如果电脑用 `py` 启动 Python，运行 `py -m http.server 8000 --bind 127.0.0.1`。
3. 用浏览器打开 [本地赛场](http://127.0.0.1:8000/)，点「开始比赛」。关闭终端或按 `Ctrl+C` 就能停止服务。

如果这台电脑认不出 `python` 和 `py`，也可以在 PowerShell 里用这台电脑的 Codex 自带 Python 启动。

```powershell
$previewPython = Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe'
& $previewPython -m http.server 8000 --bind 127.0.0.1
```

本地服务负责把文件送给浏览器。游戏逻辑都在网页里运行。题库是单独的 JSON 文件，浏览器通常会拦截从双击打开的页面读取它，所以本地试玩请走上面的地址。

## 改题和评分

| 文件 | 用途 |
| --- | --- |
| `index.html` | 首页和玩法规则 |
| `css/site.css` | 颜色、字体和页面布局 |
| `data/questions.json` | 10 道题的题库。每道题包含编号、标题、题目和奖项名 |
| `js/questions.js` | 读取题库并随机抽题 |
| `js/judge.js` | 答案检查、本地模拟裁判和奖牌公式 |
| `js/app.js` | 界面切换、倒计时和分享按钮 |
| `js/certificate.js` | 绘制竖版奖状和二维码 |
| `vendor/` | 本地二维码库 `qrcode-generator` 2.0.4 和许可证 |

题目的 `id` 保持互不相同。总分取有效答案分数的平均值，弃权题显示在奖状里，不参与计算。每题的分数按离谱度 40%、体面度 30%、求生欲 30% 加权。最高分题的奖项作为本轮奖项，同分时取先作答的一题。

## 发布到 GitHub Pages

1. 登录 GitHub，点右上角 **+ → New repository**。仓库名可填 `absurd-olympics`。选择 **Public**，勾选初始化 README，点 **Create repository**。公开仓库里的代码和文件会公开可见。
2. 在仓库页点 **Add file → Upload files**。上传 `olympics` 文件夹里面的 `index.html`、`assets`、`css`、`js`、`data` 和 `vendor`。保留文件夹结构，让 `index.html` 和这些文件夹并排出现在仓库首页。填写简短说明后点 **Commit changes**。也可以从 **Add file → Create new file** 新建空的 `.nojekyll` 并提交。
3. 在仓库顶栏点 **Settings**，再在左侧点 **Pages**。在 **Build and deployment** 下把 **Source** 设为 **Deploy from a branch**，选择 **main** 和 **/(root)**，点 **Save**。
4. 等发布完成后回到 **Settings → Pages**，点 **Visit site**。默认地址形如 `https://你的用户名.github.io/absurd-olympics/`。在这个地址重新答题生成一张奖状，用手机扫码验证。之前在 `127.0.0.1` 上生成的奖状会继续指向那台电脑的本地地址。 [创建 GitHub Pages 站点](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) · [选择发布来源](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

### 绑定自己的域名

1. 建议先选一个子域名，例如 `play.example.com`。在 GitHub 头像 → **Settings → Pages → Add a domain** 中按提示验证你拥有的域名。到域名服务商的 DNS 页面添加 GitHub 给出的 **TXT** 记录，回 GitHub 完成验证并保留这条记录。 [验证自定义域名](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/verifying-your-custom-domain-for-github-pages)
2. 回到项目仓库的 **Settings → Pages**，在 **Custom domain** 中填 `play.example.com`，点 **Save**。再去域名服务商的 DNS 页面添加 **CNAME** 记录，名称是 `play`，目标是 `你的用户名.github.io`，目标里只填主机名。如果要用 `example.com` 这样的根域名，请按 GitHub 的说明配置 **A**、**ALIAS** 或 **ANAME** 记录。 [配置自定义域名](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
3. 等 DNS 检查通过后，回仓库的 **Settings → Pages** 勾选 **Enforce HTTPS**。用手机进入 `https://play.example.com`，重新生成奖状。扫码应打开这个地址，再用微信检查答题、长按保存和文案复制。 [启用 HTTPS](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https)
