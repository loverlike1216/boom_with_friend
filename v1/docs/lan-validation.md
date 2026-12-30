# 局域网审核版 · 2026-12-30

**ACCEPT WITH LIMITATIONS**。代码及本地 ZIP 来源为 9a039f6ed881591bf4686f938211c4cccb55f4f2。下载或运行时以带 9a039f6 后缀的 LAN 目录为准。早期 1519bc4 用于发现 Android 标题问题。操作见 [先看这里](lan.txt)。按用户要求暂停公网申请及联机。

## 本地交付

- v1/artifacts/lan/BoomWithFriend-v1-LAN-9a039f6.zip 共 48,843,730 字节，SHA-256 为 D7C752E608BC728CA6FB72F572647A278BF50490A0DAE4A335E543CC5A419A15。同名目录是解压版。对应 .files.csv 包含安装包、服务和 ZIP 绝对路径、字节数、来源与校验值。
- Windows 11 x64 当前用户 NSIS 安装，未使用 Authenticode 签名。要求 WebView2、.NET Framework 4.8。Android 8.0 以上，包名 io.boomwithfriend.game，API 26 至目标 35，无 JNI 限制，测试签名 v2/v3 已验证，与之前 LAN 包签名相同。
- 局域网和同机入口默认使用 3210。启动器只绑定选中的内网 IPv4 或本机回环，保留系统防火墙设置。仅用可信测试网络和专用测试密码。账号数据保留于 server/data。请分发原始 ZIP，不要分发已运行的服务目录。

## 本轮本地证据

相对 v1/artifacts/reports/lan-120404。原始日志和图片仅在本机保留。

|范围|实测|证据|
|---|---|---|
|归档与安装|锁文件独立重建。解压至中文带空格目录，核对 6227 个文件哈希，Python 独立复算 ZIP 摘要。Windows 安装后 JS、APK 内置前端与服务一致。旧测试签名覆盖安装成功。隔离安装目录、快捷方式及卸载项清理完成。|kit2.log、installed.log|
|规则及交互|8 项单元测试通过，含固定三人、1050 局、边界时刻与淘汰缩时。房间隔离、同档 3+4+1 组队、真实 30 秒超时、重连、缩放和三主题视口通过。|regression.log|
|八人持续运行|本轮修改客户端和启动器前，以相同服务规则、回环和 8 个独立 Socket.IO 会话跑 1804.394 秒。150 局，10579 步，132 次主动重连，855 次一致性核对，意外断线 0。服务入口后续导出了 HTTP 实例供启动器监听，规则、房间和认证未改变。|soak.log|
|同机和局域网入口|两次从全新解压目录启动打包服务。两个同浏览器席位和一个模拟原生来源的移动视口分别注册。验证刷新不串号、邀请带码、观战和结算、重开、断服提示。回环 28 步，开发机 WLAN 地址 17 步。独立解码大厅和房间二维码均符合实际目标。|solo-final.log、wifi-final.log、solo-1366.png、lan-360.png（私有地址和二维码遮盖）|
|六人混合|3 个桌面与 3 个触控视口经相同内网服务对局，46 回合结算，一致排名。|six.log、six/|
|安装后真实程序|Windows 安装版建房，Android 14 API 34 x86_64 模拟器安装 APK，Chrome 独立账号加入，接入同一 WLAN 地址。右键与长按私旗隔离，Windows 刷新恢复且截止不变，实际超时扣命，出局观战透视，三端最后排名一致。模拟器玩家第一，Windows 第二，Chrome 第三。|native1.log、win-playing.png、android-playing.png、win-end.png、android-end.png、spectate.png|

## 可复验范围

PowerShell 7.6.9、Node 24.21.0，工具准备见 [构建指南](build.md)。从干净代码在 v1 执行 pwsh -File scripts/lan-kit.ps1。依赖既有测试签名及项目工具缓存，脚本不会覆盖同一提交已有的包。新机器先进行常规构建初始化本地签名，不会得到开发机相同的私钥。

- 在隔离源码目录执行 pwsh -File scripts/test.ps1 -Port 39782。重跑持续性测试追加 -Soak。
- 将 ZIP 解压至两份不同的空目录，分别执行 node tests/lan.mjs 解压目录一 --solo 和 node tests/lan.mjs 解压目录二。后者需在可信内网运行。测试需要空闲端口 39774 / 39775。测试时可将环境变量 QR_READER 指向 tests/qr.py 完整路径，并提供 Pillow、zxing-cpp。实际扫码目标通过内存比对，避免记录地址。Windows 原生程序另使用独立 WebView2 测试资料目录，Android 使用项目隔离 AVD，按上表操作复核。没有在游戏中内置测试控制。
- 初次浏览器模拟用例把 HTTP 页响应头带入原生资源，且无头浏览器未给予本地网络访问权限。改用本地资源并仅在临时测试上下文给模拟来源授予该权限。未关闭正式产品的权限或证书检查。Windows 安装版实际健康检测成功。Android 老版 WebView 标题描边遮字已改用底层描边，安装后查看 android-title.png。
- 首次 NSIS 测试路径使用斜线导致目标异常，核对安装身份与哈希后用其卸载器清理，规范化成本机绝对路径后通过。测试期间长时间空闲的会话重新登录后重新开房。启动脚本已验证中文路径和公网环境拒绝，实际对局使用 --no-open 指定浏览器。默认浏览器自动弹窗和用户系统的权限弹窗需现场核对。

**NOT_VERIFIED**。本轮没有第二台物理设备、独立全新 Windows 系统或 ARM64 安卓真机。手机间测试仅有历史两模拟器记录。本机网卡、模拟器及浏览器视口结果不能替代真实 Wi-Fi 互访。公网、真实邮件投递、Steam 提交与正式发布暂停。
