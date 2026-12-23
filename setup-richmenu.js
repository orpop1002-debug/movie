// 建立聊天室下方的圖文選單（只需要執行一次）
// 用法：npm run setup-richmenu
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const line = require('@line/bot-sdk');

const token = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const client = new line.messagingApi.MessagingApiClient({ channelAccessToken: token });
const blobClient = new line.messagingApi.MessagingApiBlobClient({ channelAccessToken: token });

async function main() {
  // 1. 建立選單：2500x843，三個按鈕（熱門／最新／隨機推薦）
  const { richMenuId } = await client.createRichMenu({
    size: { width: 2500, height: 843 },
    selected: true, // 預設展開
    name: '電影片單選單',
    chatBarText: '🎬 片單選單',
    areas: [
      {
        bounds: { x: 0, y: 0, width: 840, height: 843 },
        action: { type: 'postback', data: 'action=hot', displayText: '本週熱門' },
      },
      {
        bounds: { x: 840, y: 0, width: 820, height: 843 },
        action: { type: 'postback', data: 'action=new', displayText: '最新上映' },
      },
      {
        bounds: { x: 1660, y: 0, width: 840, height: 843 },
        action: { type: 'postback', data: 'action=random', displayText: '隨機推薦' },
      },
    ],
  });
  console.log('已建立圖文選單：', richMenuId);

  // 2. 上傳選單圖片
  const image = fs.readFileSync(path.join(__dirname, 'richmenu.png'));
  await blobClient.setRichMenuImage(richMenuId, new Blob([image], { type: 'image/png' }));
  console.log('已上傳選單圖片');

  // 3. 設為所有使用者的預設選單
  await client.setDefaultRichMenu(richMenuId);
  console.log('完成！重新打開 LINE 聊天室就會看到下方選單');
}

main().catch((err) => {
  console.error('建立失敗：', err.body || err);
  process.exit(1);
});
