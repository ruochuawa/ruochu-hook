# 硬件遥测和长任务通知

自己用的推送台：脚本跑完可以发一条通知，实验板可以上报温度、电压这类数字，页面上画成曲线。可以跑在 Cloudflare Workers 上，也可以用 Node.js 内置的 SQLite 跑在自己的电脑或服务器上。

直接打开：<https://hook.ruochu.wiki/>

## 能做什么

- 每个设备或脚本有自己的推送令牌，数据库只保存摘要和前几位
- 可限制每分钟次数，可暂停，可轮换令牌
- 控制台能生成 PowerShell、curl、Python 和 ESP32 示例
- 支持结构化推送，也支持用网址直接发一条短通知
- 遥测数字可以叠在一张图上，越界会生成告警，也能导出表格

## 自己运行

需要 Node.js 26。在这个文件夹里：

```powershell
npm test
npm run preview
```

然后打开 <http://127.0.0.1:4182/>。本机预览默认主密码是 `ruochu-local-preview`，并带有示例通道。放到公网时必须自己设置强密码 `MASTER_PASSWORD`。

代码主要由 AI 助手协作完成。我负责提要求、试用、找问题和验收。
