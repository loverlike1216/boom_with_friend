# ACCEPT WITH LIMITATIONS

2026-12-30 · boom_with_friend v1。本地可玩联机版，Steam Windows x64 内容已准备，发布条件单独记录。产品代码基线为 592b001db06eabd25ff28c601ddeda854606bdad。后续提交只涉及测试、归档、交接文档。构建工具和操作见 [复现手册](v1/docs/build.md)。下列证据相对本地 v1/artifacts/reports，完整交付压缩包收录其中的脱敏子集。

## 规则与联网

|验收项|观察与判定|证据|
|---|---|---|
|固定 A → B → C|7 步 11 回合。首开、两人独立私旗、另一人引爆、只插旗超时、三次踩雷出局、透视隔离、最终 A 第一 C 第二 B 第三。截止清零。|regression.log、tests/rules.test.ts、tests/ui.mjs|
|随机与边界|种子 1～1050，2～8 人各 150 局，6 组断言全过，无跳过。每回合只推进一次，每局一名赢家，排名唯一。首击跨视窗展开，清空初始区域后继续且无额外首击保护。|regression.log|
|时间与并发|29,999 ms 接受，30,000 和 30,001 ms 超时。重复、失序、旧局、到期踩雷、迟到点击及刷新重连已覆盖。实际等待 30,050 ms，重建后 30,057 ms，追加回归 30,029 ms。|regression.log、repro-test.log、combined-regression.log|
|四档|同种子下地图一致。每淘汰一人下一回合扣初始时长的十分之一，五人后封底。四档分别 60→30、30→15、20→10、12→6 秒。困难档首轮缩至 10.8 秒。|tests/rules.test.ts、tests/party.mjs|
|匹配与权限|四档逐一验证三人队伍加四名单人和一名不限人数玩家。指定总人数满员开局，不拆队。另验两人、自由队列 8 秒、取消与断线、并发入房、房满、移交、跨房隔离、退赛、再次开局。|regression.log、combined-regression.log|
|账号|重名、权重、口令错误、旧会话失效和重启重登通过。公网拒绝未验证账号。模拟邮件传输验证正确注册、冷却、过期、尝试上限、一次性及发送失败。|accounts-check.log、mail.log|
|隐私|浏览器检查标旗没有发出网络指令，其他人可开同格。按真实消息检查存活者不含隐藏雷区。仅明确选择透视的出局者收到附近雷位，返回普通观战后清除。|ui-5.log、regression.log、tests/net.mjs、tests/network.mjs|
|八人连续运行|1800.436 秒，148 局，10597 次开格，132 次主动重连，854 次全员状态比对，未见意外断线或状态差异|levels-long.log|

长测采用本机 4 个回环会话和 4 个本机局域网地址会话。每次操作前随机等待 65～160 ms，每 83 次动作安排约 330 ms 主动断连，核对原截止时间，每 15 次动作和每局结束强制比较所有客户端的公开房间快照。使用同版规则的 TypeScript 服务，交付编译版另做下列安装端回归。此为单机多会话压力与恢复验证。

## 终端和交互

|组合|结果|证据|
|---|---|---|
|最小构建|Windows WebView2、Android WebView 分别完成双向真实消息|probe*.log|
|浏览器桌面及手机视口|三种主题、头像、键盘、缩放、拖动、长按、触控取消、个人笔记、重载恢复、上手高亮、结算和再开。宽 360、390、768、844 横向、1366、1920。|desktop-*.png、phone-*.png、view-*.png、ui-5.log|
|PC ↔ PC|同机六个独立桌面浏览器页面实玩至结算，另生成五张实玩、观战及结算画面|store-1.log、../steam/screens|
|六人混合|三桌面与三触控仿真，使用点击与触摸，终局第 49 回合。逐一对比六端玩家统计和名次。|six.log、six/|
|Windows 安装版 ↔ Android 安装版 ↔ 浏览器|进阶档，安装版两人加一名浏览器好友组成三人队，成功匹配另五人。最终按座次名次 6、2、8、5、4、3、1、7。Android 杀进程重启后 deadline 130378 不变。实际观察开格、受击、超时、出局、透视切换和结算。|final-mixed-native.log、final-mixed-web.log、final-win-results.log、final-android-results.png|
|手机 ↔ 手机|同机两台独立 Android 14 x86_64 模拟器安装同一 APK，困难双人局，双方显示胜者安全 7 次、踩雷 2 次，另一人安全 7 次、踩雷 3 次，无超时。|phones.log、droid-a-end.png、droid-b-end.png|
|Steam 目录进程 ↔ Android|直接运行内容目录 Windows EXE，与安装 APK 完成入门双人局，实测私旗和结算。未通过 Steam 客户端启动。|steam-duo.log、steam-final.log|
|安装和卸载|Windows 11 当前用户隔离路径安装，卸载后程序、快捷方式、注册表项均无残留。Android 安装、覆盖升级及冷启动通过。|uninstall.log、final-mixed-native.log|

## 独立复查与交付

从 Git 归档提取到新目录，复用经哈希核对的工具压缩包，从独立 npm 缓存按锁文件安装，再运行 setup、build、steam、test。Web 四项、服务程序和锁文件 SHA-256 一致。APK 的 DEX、清单、资源和内置网页一致，使用新测试签名。Windows 运行目录只有主程序 17 个字节不同，检查偏移确认分别位于 PE 编译时间戳与 .NET 模块标识字段。两种安装器不承诺逐字节重现。详见 repro-*.log。

Windows x64 NSIS 未签名，依赖 WebView2 Runtime 与 .NET Framework 4.8。Android 包名 io.boomwithfriend.game，最低 API 26，目标 35，纯 DEX，无 JNI 限制，v2、v3 测试签名核验通过。大小、绝对路径、代码来源及摘要见 SHA256.csv 和 verify-final.log。Steam 本地检查 x64 PE、十个客户端文件、摘要和 Preview 模板，不携带账号库和后端。检查正式源码未发现测试控制入口、跳过用例或硬编码开发机 IP。美术及依赖依据见 [来源](v1/docs/references.md)。

本次属于 ALTERNATIVE_VALIDATION。干净操作系统、物理设备互联、跨公网及外部 Steam、SMTP 仍为 NOT_VERIFIED / BLOCKED_BY_ENVIRONMENT。完整清单和后续验证见 [issue.md](issue.md)。

## 公网阶段增量

[公网接入测试和构建记录](v1/docs/public-validation.md) 单列。上文统计和签名属于初次交付，跨网与实际邮箱送达尚无证据。

国内单机预设和预算防护的本地结论为 ACCEPT WITH LIMITATIONS。见 [单机验证与计量范围](v1/docs/public-validation.md)。未发生购买或部署，不能按带宽样本承诺公网容量。

## 当前局域网审核版 · 9a039f6

ACCEPT WITH LIMITATIONS。新包、实际安装复验、八人长测和未验范围见 [局域网审核记录](v1/docs/lan-validation.md)。上方历次报告分别保留。用户审核结论尚未收到。
