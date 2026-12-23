// 把片單做成 LINE Flex Message 輪播卡片（使用者可以左右滑動）
const ACCENT_RED = '#E50914';

function truncate(text, max) {
  if (!text) return '暫無中文簡介';
  return text.length > max ? text.slice(0, max) + '…' : text;
}

function bubble(item, index, mode) {
  const typeLabel = item.type === 'movie' ? '電影' : '影集';
  const rating = item.rating ? `★ ${item.rating.toFixed(1)}` : '尚無評分';
  const tmdbUrl = `https://www.themoviedb.org/${item.type}/${item.id}?language=zh-TW`;
  const trailerUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(item.title + ' 預告')}`;
  const badge = mode === 'hot' ? `🔥 TOP ${index + 1}` : '🆕 NEW';

  return {
    type: 'bubble',
    size: 'kilo',
    hero: {
      type: 'image',
      url: item.poster,
      size: 'full',
      aspectRatio: '2:3',
      aspectMode: 'cover',
      action: { type: 'uri', label: '詳情', uri: tmdbUrl },
    },
    body: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      backgroundColor: '#141414',
      contents: [
        {
          type: 'box',
          layout: 'horizontal',
          contents: [
            { type: 'text', text: badge, size: 'xs', color: ACCENT_RED, weight: 'bold', flex: 0 },
            { type: 'text', text: typeLabel, size: 'xs', color: '#AAAAAA', align: 'end' },
          ],
        },
        { type: 'text', text: item.title, weight: 'bold', size: 'md', color: '#FFFFFF', wrap: true, maxLines: 2 },
        {
          type: 'box',
          layout: 'horizontal',
          contents: [
            { type: 'text', text: item.date || '日期未定', size: 'xs', color: '#AAAAAA' },
            { type: 'text', text: rating, size: 'xs', color: '#F5C518', align: 'end' },
          ],
        },
        { type: 'text', text: truncate(item.overview, 60), size: 'xs', color: '#CCCCCC', wrap: true, maxLines: 3 },
      ],
    },
    footer: {
      type: 'box',
      layout: 'vertical',
      spacing: 'sm',
      backgroundColor: '#141414',
      contents: [
        {
          type: 'button',
          style: 'primary',
          color: ACCENT_RED,
          height: 'sm',
          action: { type: 'uri', label: '看預告片', uri: trailerUrl },
        },
        {
          type: 'button',
          style: 'link',
          height: 'sm',
          color: '#AAAAAA',
          action: { type: 'uri', label: '查看詳細資料', uri: tmdbUrl },
        },
      ],
    },
    styles: { footer: { separator: false } },
  };
}

/**
 * @param {Array} items 片單
 * @param {'hot'|'new'} mode
 */
function buildCarousel(items, mode) {
  const title = mode === 'hot' ? '本週熱門電影' : '最新上映電影';
  return {
    type: 'flex',
    altText: `${title}（請在手機上查看）`, // 聊天列表和通知會顯示這段
    contents: {
      type: 'carousel',
      contents: items.slice(0, 12).map((item, i) => bubble(item, i, mode)), // 輪播最多 12 張
    },
  };
}

// ---------- 隨機推薦 ----------

/**
 * 類型選單：一格一格的按鈕，按了就抽那個類型
 * @param {Array} genres tmdb.js 的 GENRES
 */
function buildGenrePicker(genres) {
  const btn = (label, genre, text) => ({
    type: 'button',
    style: 'secondary',
    height: 'sm',
    flex: 1,
    action: { type: 'postback', label, data: `action=random&genre=${genre}`, displayText: text },
  });
  const rows = [];
  for (let i = 0; i < genres.length; i += 3) {
    rows.push({
      type: 'box',
      layout: 'horizontal',
      spacing: 'sm',
      contents: genres.slice(i, i + 3).map((g) => btn(`${g.emoji} ${g.name}`, g.id, `推薦${g.name}片`)),
    });
  }
  return {
    type: 'flex',
    altText: '想看哪一種類型？選一個，我幫你抽一部電影 🎲',
    contents: {
      type: 'bubble',
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#141414',
        contents: [
          { type: 'text', text: '🎲 隨機推薦電影', weight: 'bold', size: 'lg', color: '#FFFFFF' },
          { type: 'text', text: '想看哪一種？選一個類型，我幫你抽一部台灣串流平台上看得到的好片', size: 'xs', color: '#AAAAAA', wrap: true },
          { type: 'separator', margin: 'md', color: '#333333' },
          { type: 'box', layout: 'vertical', spacing: 'sm', margin: 'md', contents: rows },
          {
            type: 'button',
            style: 'primary',
            color: ACCENT_RED,
            height: 'sm',
            margin: 'md',
            action: { type: 'postback', label: '🎲 不限類型，直接抽！', data: 'action=random&genre=all', displayText: '隨便推薦一部' },
          },
        ],
      },
    },
  };
}

function formatRuntime(min) {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h ? `${h} 小時${m ? ` ${m} 分` : ''}` : `${m} 分鐘`;
}

/**
 * 隨機推薦的結果卡片：海報、資訊、串流平台
 * @param {object} movie       tmdb.js getRandomMovie() 的結果
 * @param {string} genre       使用者選的類型 ID 或 'all'（給「再抽一部」用）
 * @param {string} genreLabel  顯示用的類型名稱
 */
function buildRandomCard(movie, genre, genreLabel) {
  const tmdbUrl = `https://www.themoviedb.org/movie/${movie.id}?language=zh-TW`;
  const trailerUrl = movie.trailerUrl
    || `https://www.youtube.com/results?search_query=${encodeURIComponent(movie.title + ' 預告')}`;
  const meta = [
    movie.date ? movie.date.slice(0, 4) : null,
    formatRuntime(movie.runtime),
    movie.rating ? `★ ${movie.rating.toFixed(1)}` : null,
  ].filter(Boolean).join('  ·  ');

  // 串流平台：每個平台一行「logo + 名稱」
  const { stream, free, rentOrBuy, link } = movie.watch;
  const platformRows = stream.slice(0, 6).map((p) => ({
    type: 'box',
    layout: 'horizontal',
    spacing: 'md',
    alignItems: 'center',
    contents: [
      p.logo
        ? { type: 'image', url: p.logo, size: '28px', aspectRatio: '1:1', aspectMode: 'cover', flex: 0 }
        : { type: 'text', text: '📺', size: 'sm', flex: 0 },
      { type: 'text', text: p.name, size: 'sm', color: '#FFFFFF', wrap: true },
    ],
  }));
  if (platformRows.length === 0) {
    platformRows.push({ type: 'text', text: '台灣目前沒有訂閱制串流', size: 'sm', color: '#CCCCCC' });
  }
  const extra = [];
  if (free.length) extra.push({ type: 'text', text: `免費看：${free.join('、')}`, size: 'xs', color: '#AAAAAA', wrap: true });
  if (rentOrBuy.length) extra.push({ type: 'text', text: `租借／購買：${rentOrBuy.slice(0, 5).join('、')}`, size: 'xs', color: '#AAAAAA', wrap: true });

  return {
    type: 'flex',
    altText: `🎲 推薦你看《${movie.title}》`,
    contents: {
      type: 'bubble',
      size: 'mega',
      hero: {
        type: 'image',
        url: movie.poster,
        size: 'full',
        aspectRatio: '3:4',
        aspectMode: 'cover',
        action: { type: 'uri', label: '詳情', uri: tmdbUrl },
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#141414',
        contents: [
          {
            type: 'box',
            layout: 'horizontal',
            contents: [
              { type: 'text', text: '🎲 隨機推薦', size: 'xs', color: ACCENT_RED, weight: 'bold', flex: 0 },
              { type: 'text', text: genreLabel, size: 'xs', color: '#AAAAAA', align: 'end' },
            ],
          },
          { type: 'text', text: movie.title, weight: 'bold', size: 'xl', color: '#FFFFFF', wrap: true, maxLines: 2 },
          { type: 'text', text: meta || ' ', size: 'xs', color: '#F5C518' },
          ...(movie.genres.length ? [{ type: 'text', text: movie.genres.join(' / '), size: 'xs', color: '#AAAAAA', wrap: true }] : []),
          { type: 'text', text: truncate(movie.overview, 110), size: 'xs', color: '#CCCCCC', wrap: true, margin: 'md' },
          { type: 'separator', margin: 'lg', color: '#333333' },
          { type: 'text', text: '📺 可以在這些平台看', weight: 'bold', size: 'sm', color: '#FFFFFF', margin: 'lg' },
          { type: 'box', layout: 'vertical', spacing: 'sm', margin: 'sm', contents: platformRows },
          ...extra,
          { type: 'text', text: '串流資訊：JustWatch（台灣）', size: 'xxs', color: '#666666', margin: 'md' },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        backgroundColor: '#141414',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: ACCENT_RED,
            height: 'sm',
            action: { type: 'postback', label: '🎲 再抽一部', data: `action=random&genre=${genre}`, displayText: '再抽一部' },
          },
          {
            type: 'box',
            layout: 'horizontal',
            spacing: 'sm',
            contents: [
              { type: 'button', style: 'secondary', height: 'sm', action: { type: 'uri', label: '▶ 預告片', uri: trailerUrl } },
              { type: 'button', style: 'secondary', height: 'sm', action: { type: 'uri', label: '去哪裡看', uri: link } },
            ],
          },
          {
            type: 'button',
            style: 'link',
            height: 'sm',
            color: '#AAAAAA',
            action: { type: 'postback', label: '換個類型', data: 'action=random', displayText: '換個類型' },
          },
        ],
      },
      styles: { footer: { separator: false } },
    },
  };
}

module.exports = { buildCarousel, buildGenrePicker, buildRandomCard };
