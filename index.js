require('dotenv').config();
const express = require('express');
const line = require('@line/bot-sdk');
const { getList, getRandomMovie, GENRES } = require('./tmdb');
const { buildCarousel, buildGenrePicker, buildRandomCard } = require('./flex');

const config = {
  channelSecret: process.env.LINE_CHANNEL_SECRET,
  channelAccessToken: process.env.LINE_CHANNEL_ACCESS_TOKEN,
};
const client = new line.messagingApi.MessagingApiClient({
  channelAccessToken: config.channelAccessToken,
});

const app = express();

app.get('/', (req, res) => res.send('Movie LINE Bot is running'));

// LINE 的 Webhook 入口（middleware 會自動驗證簽章）
app.post('/webhook', line.middleware(config), async (req, res) => {
  res.sendStatus(200); // 先回 200 給 LINE，避免逾時
  for (const event of req.body.events) {
    try {
      await handleEvent(event);
    } catch (err) {
      console.error('處理事件失敗：', err);
    }
  }
});

// 把使用者的動作轉成 { action: 'hot' | 'new' | 'random', genre }
function parseAction(event) {
  if (event.type === 'postback') {
    // 按鈕送來的 action=hot / action=new / action=random&genre=28
    const data = new URLSearchParams(event.postback.data);
    return { action: data.get('action'), genre: data.get('genre') };
  }
  if (event.type === 'message' && event.message.type === 'text') {
    const text = event.message.text.trim();
    if (/隨機|推薦|抽|random/i.test(text)) {
      // 「推薦恐怖片」這種有講類型的，直接抽；只說「推薦」就先問類型
      const g = GENRES.find((x) => text.includes(x.name));
      return { action: 'random', genre: g ? String(g.id) : null };
    }
    if (/熱門|hot/i.test(text)) return { action: 'hot' };
    if (/最新|上映|new/i.test(text)) return { action: 'new' };
  }
  return null;
}

// 隨機推薦：沒選類型 → 顯示類型選單；有選 → 抽一部
async function handleRandom(replyToken, genre) {
  if (!genre) return reply(replyToken, [buildGenrePicker(GENRES)]);

  const g = GENRES.find((x) => String(x.id) === genre);
  const label = g ? `${g.emoji} ${g.name}` : '🎲 不限類型';
  try {
    const movie = await getRandomMovie(g ? g.id : null);
    if (!movie) {
      return reply(replyToken, [textWithMenu('這個類型暫時抽不到片，換一個類型試試看 🙏')]);
    }
    return reply(replyToken, [buildRandomCard(movie, genre, label)]);
  } catch (err) {
    console.error(err);
    return reply(replyToken, [textWithMenu('抽片時出了點問題，請稍後再試 😢')]);
  }
}

async function handleEvent(event) {
  // 加好友時的歡迎訊息
  if (event.type === 'follow') {
    return reply(event.replyToken, [textWithMenu('嗨！我是電影片單小幫手 🎬\n點下方選單的按鈕，就能看本週熱門、最新上映的電影，或讓我隨機推薦一部給你喔！')]);
  }

  const act = parseAction(event);
  if (!act || !['hot', 'new', 'random'].includes(act.action)) {
    if (event.type === 'message') {
      return reply(event.replyToken, [textWithMenu('想看什麼呢？點下方選單，或直接輸入「熱門」、「最新」、「推薦」 👇')]);
    }
    return;
  }
  if (act.action === 'random') return handleRandom(event.replyToken, act.genre);
  const mode = act.action;

  try {
    const items = await getList(mode, 10);
    if (items.length === 0) {
      return reply(event.replyToken, [textWithMenu('目前找不到片單，晚點再試試看 🙏')]);
    }
    const intro = mode === 'hot'
      ? '🔥 本週全球熱門電影，往左滑看更多 👉'
      : '🆕 台灣院線最新上映電影，往左滑看更多 👉';
    return reply(event.replyToken, [
      { type: 'text', text: intro },
      buildCarousel(items, mode),
    ]);
  } catch (err) {
    console.error(err);
    return reply(event.replyToken, [textWithMenu('抓取片單時出了點問題，請稍後再試 😢')]);
  }
}

// 文字訊息 + Quick Reply（沒有圖文選單時也能點）
function textWithMenu(text) {
  return {
    type: 'text',
    text,
    quickReply: {
      items: [
        { type: 'action', action: { type: 'postback', label: '🔥 本週熱門', data: 'action=hot', displayText: '本週熱門' } },
        { type: 'action', action: { type: 'postback', label: '🆕 最新上映', data: 'action=new', displayText: '最新上映' } },
        { type: 'action', action: { type: 'postback', label: '🎲 隨機推薦', data: 'action=random', displayText: '隨機推薦' } },
      ],
    },
  };
}

function reply(replyToken, messages) {
  return client.replyMessage({ replyToken, messages });
}

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Bot 已啟動：http://localhost:${port}/webhook`));

// Render 免費方案 15 分鐘沒人連就會休眠，醒來要將近 1 分鐘，LINE 會等不到回覆。
// 在 Render 上時（它會提供 RENDER_EXTERNAL_URL），每 10 分鐘連自己一次保持清醒。
if (process.env.RENDER_EXTERNAL_URL) {
  setInterval(() => {
    fetch(process.env.RENDER_EXTERNAL_URL).catch((err) => console.error('保持清醒失敗：', err.message));
  }, 10 * 60 * 1000);
}
