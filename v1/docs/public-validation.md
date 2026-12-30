# 公网接入阶段验收

ACCEPT WITH LIMITATIONS · 2026-12-30。当前已完成托管准备，未上线。验收仅适用于本地工程，外网可玩性为 NOT_VERIFIED。公网入口代码 04bee4e，独立构建及校验脚本 8da3e23。用户原有局域网安装包仍属于此前交付。

## 本地证据

相对 v1/artifacts/public。日志仅本地保存，公网准备包附截图和复现方法。

|核对内容|结果|证据|
|---|---|---|
|单元与规则|7 组通过，含 1,050 局和反代来源限制，拒绝非法公网模式|edge-unit.log|
|局域网兼容性|三主题、触控、四档组队、账号、队列、重连、观战、普通开格和结算通过，真实超时 30,037 ms|lan-regression.log|
|TLS 流程|实际 Caddy 反代与编译版 Node 服务，临时受信任证书。HTTPS、WSS、SMTP TLS 认证和本地邮件接收器、注册、重登、链接加入、双方开格同步、双人匹配通过|tls-3.log、public-register.png、public-invite.png|
|部署配置|Caddy 2.11.9 校验通过，Docker Compose 5.8.1 config 通过|caddy-validate.log、compose.log|
|出包|示例域名被正式脚本拒绝。独立工作区构建 Windows、Android 及 Steam 内容，核对测试域名已绑定，APK v2/v3 验签、Steam Preview 及解压哈希通过。演练产物不分发。|reject-example.log、rehearsal-2.log|
|商店视频|同一台电脑六个独立浏览器参与真实一局，第 39 回合结束。截取开局后的实玩画面，合成原创配乐。MP4 全片解码通过，30.23 秒，H.264 1920×1080 30 fps，AAC 48 kHz 双声道。|trailer-1.log、film-review.log、film-review.jpg|

## 复现与边界

依 docs/build.md 安装工具链。从 v1 分别执行 npm test、pwsh -File scripts/test.ps1 -Port 39344 和 pwsh -File scripts/test-public.ps1 -Caddy 本机Caddy程序完整路径。最后一项使用 39443 和 39444 两个回环端口及随机本机 SMTP 端口。临时证书仅在测试进程中使用，不修改系统信任库。Playwright 将原生壳来源与手机网页的请求交给 Node 测试中继，由中继通过受验证的 TLS 访问真实代理。没有在浏览器或安装包里关闭证书校验。SMTP 接收器只在进程内验证测试邮件，不向外发送，不记录验证码。首次加入口检查时测试域名解析未传给底层 WSS，改为显式使用 HTTPS Agent 后通过。

使用干净 Git 工作树运行 pwsh -File scripts/public-client.ps1 -Rehearsal。仅使用保留的测试域名。首轮清单读取正在写入的自身，现已先固定明细再归档并逐项复验。对正式地址用法见 public.md。为避免上传错误内容，准备包的 steam 仅放商店素材与配置生成器。必须在正式客户端构建后使用新生成的 steam/content。

需重新生成预告片时，在全新的隔离局域网测试数据库上启动服务。设置 URL 为回环服务地址、TRAILER=1、FFMPEG 为本机支持 libx264 和 AAC 的 FFmpeg 路径，运行 node tests/store.mjs。输出将使用相同的视频文件名，复跑前请保留原件。录制仅在所有账号进入棋盘后开始。

## 未完成的外部验收

BLOCKED_BY_ENVIRONMENT。未获得正式托管环境、发信渠道、Steamworks 应用信息或相应发布授权。Docker 容器实际运行、外网 DNS 与自动签证、真实邮箱送达、宽带与移动数据的安装版互联、Steam 首装审核均未验证。此前局域网 30 分钟长测属于上一候选版本，不能代替公网长测。上线前需要备份恢复和限流容量复核。

## 国内小规模接入准备 · 2026-12-30

在 v1 运行以下测试。证据在本地 artifacts/public/cost-105900。

|复现|结果|
|---|---|
|pwsh -File scripts/test.ps1 -Port 39541|regression-final.log，8 项单元测试全通过含 1050 局。新增北京时间跨日、跨月、并发连接共享计数、重开库后持久、零额度和非法设置。模拟 SMTP 发送失败计入预算，额度用完仍能登录。另有四档整队、移动界面、倒计时和排名回归。|
|pwsh -File scripts/test-public.ps1 -Port 39543|edge-final.log，本机 Caddy、HTTPS、WSS、测试收件、邀请、匹配和网页备案号展示及跳转目标均通过。|
|npm run build 后 node tests/small-host.mjs|usage.log，8 个回环连接，80 步打到排名。约 28.87 秒内接收 688 个 state 事件，共 2498393 字节。均值 0.692 Mbps，固定一秒区间最高 1.439 Mbps。|
|node tests/guide.mjs|guide.log，价格计算、域名联动及非法输入、清单恢复、四档屏幕宽度通过。产出 5 页 PDF，经渲染查看和文本核对。|
|bash deploy/aliyun-init.sh --preview 及 docker compose config --quiet|config.log，预览变量、错误域名拒绝、HTTPS 源、杭州 SMTP、预算和仅网关发布端口通过。|

带宽只算 JSON 有效载荷，随机棋盘、约 350 毫秒的操作间隔、单局单桌，未含静态文件、握手或传输开销。它仅用于选择第一台测试机。实际并发、跨运营商和晚高峰稳定性须在获准的实机上测量。Linux 写入权限、Docker 容器运行和真实发信仍待验证。
