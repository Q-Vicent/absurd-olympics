# 你会按吗

每天一个两难处境，看完只有两个选择：按，或者不按。选完立刻揭晓百分之多少的人和你选了同一边，排行榜可以翻看全部题目并补投。

## 在自己电脑上试玩

1. 打开文件资源管理器，进入 `olympics` 文件夹，在地址栏输入 `powershell` 回车。
2. 运行 `python -m http.server 8000 --bind 127.0.0.1`。如果电脑用 `py`，就运行 `py -m http.server 8000 --bind 127.0.0.1`。
3. 浏览器打开 `http://127.0.0.1:8000/`。不要直接双击 `index.html`，题库读不到。

结束试玩按 `Ctrl+C`。

## 玩法和数据口径

- 每天只有一道题，按日期轮换；同一天所有人题目相同。
- 不登录、不计时，只有「按」和「不按」两个按钮。
- 选完立刻看到：和你一样的人占百分之多少、两条百分比对比条。
- 排行榜列出全部 12 道题，可按「最多人投」或「最想按」排序；点标题展开题目，可以直接补投。
- 每题的选择各自独立保存，同一题可以改选；刷新后仍在。
- 可以复制分享文案或链接发给朋友。
- **本版本没有后端**：票数 = 题库里的示例票数 + 你自己这一票，只存在当前浏览器里。路演请如实说明这是本地演示版，不要说成全网实时数据。

## 接后端时改哪里

只改 `js/store.js` 里的 `getTally()`：把题库的示例票数换成数据库返回的真实票数，其他代码都不用动。

## 文件分工

| 文件 | 用途 |
| --- | --- |
| `index.html` | 页面外壳 |
| `css/site.css` | 手机优先的样式 |
| `data/questions.json` | 12 道两难题，每题带示例票数 |
| `js/questions.js` | 按日期选题 |
| `js/store.js` | 唯一读写本地数据的文件：投票、计票、点击统计 |
| `js/board.js` | HTML 转义工具 |
| `js/certificate.js` | 分享地址常量 `SHARE_URL` |
| `js/app.js` | 页面流程 |
| `vendor/` | 本地二维码库，不联网（当前页面没用到） |

以下文件是上一版「答题 + AI 评分 + 榜单」留下的，现在没有任何页面调用，需要时可以删：`data/seed-answers.json`、`data/banned-words.json`、`js/judge.js`、`js/moderate.js`。

## 发布到 GitHub Pages

仓库已经建好并连着 GitHub Pages，地址是 `https://wangvincent0369-cloud.github.io/absurd-olympics/`。

1. 在 `olympics` 文件夹里提交并推送：`git commit -am "更新说明"`，然后 `git push origin main`。
2. 等 30 到 60 秒，打开上面的地址，重新选一次，确认能看到今日一题和百分比。
3. 用手机微信打开，检查投票、复制文案是否正常。
4. 如果浏览器看到旧内容，在地址后面加 `?v=新日期` 再打开，这是缓存不是没上线。

要绑定自己的域名：到仓库 **Settings → Pages → Custom domain** 填域名，再到域名服务商添加 **CNAME** 记录指向 `wangvincent0369-cloud.github.io`，最后勾选 **Enforce HTTPS**。上线后如果想让分享链接固定指向正式域名，改 `js/certificate.js` 里 `SHARE_URL` 那一行即可。
