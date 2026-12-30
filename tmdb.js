// 從 TMDB 取得目前最熱門／最新上映的電影（不限串流平台，不含影集）
const axios = require('axios');

const REGION = 'TW';      // 台灣（「最新上映」用台灣的院線資料）
const LANG = 'zh-TW';     // 繁體中文片名與簡介
const CACHE_MS = 30 * 60 * 1000; // 結果快取 30 分鐘，避免一直打 API

const cache = new Map();

async function tmdb(path, params) {
  try {
    const res = await axios.get(`https://api.themoviedb.org/3${path}`, {
      params,
      headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}` },
    });
    return res.data;
  } catch (err) {
    // 只留錯誤訊息，避免把含有金鑰的請求內容印到 log
    throw new Error('TMDB 請求失敗：' + err.message);
  }
}

function normalize(item) {
  return {
    id: item.id,
    type: 'movie',
    title: item.title,
    date: item.release_date || '',
    rating: item.vote_average || 0,
    overview: item.overview || '',
    popularity: item.popularity || 0,
    poster: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : null,
  };
}

async function fetchMovies(mode) {
  if (mode === 'hot') {
    // 本週全球熱門電影（TMDB 依瀏覽、評分等計算的趨勢榜）
    const data = await tmdb('/trending/movie/week', { language: LANG });
    return data.results.map(normalize);
  }
  // 台灣目前院線上映中的電影，依上映日由新到舊
  const data = await tmdb('/movie/now_playing', { language: LANG, region: REGION, page: '1' });
  return data.results
    .map(normalize)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * 取得片單
 * @param {'hot'|'new'} mode  hot = 本週熱門，new = 最新上映
 * @param {number} limit      最多幾張卡片（LINE 輪播上限 12）
 */
async function getList(mode, limit = 10) {
  const hit = cache.get(mode);
  if (hit && Date.now() - hit.time < CACHE_MS) return hit.items;

  const movies = await fetchMovies(mode);
  const items = movies.filter((x) => x.poster).slice(0, limit); // 沒海報的不放

  cache.set(mode, { time: Date.now(), items });
  return items;
}

// ---------- 隨機推薦 ----------

// 給使用者選的類型（TMDB 電影類型 ID）。LINE 選單按鈕最多放 13 個，這裡 12 個 + 「不限類型」
const GENRES = [
  { id: 28, name: '動作', emoji: '💥' },
  { id: 35, name: '喜劇', emoji: '😂' },
  { id: 18, name: '劇情', emoji: '🎭' },
  { id: 10749, name: '愛情', emoji: '💕' },
  { id: 27, name: '恐怖', emoji: '👻' },
  { id: 53, name: '驚悚', emoji: '😱' },
  { id: 878, name: '科幻', emoji: '🚀' },
  { id: 14, name: '奇幻', emoji: '🧙' },
  { id: 16, name: '動畫', emoji: '🧸' },
  { id: 80, name: '犯罪', emoji: '🕵️' },
  { id: 9648, name: '懸疑', emoji: '🔍' },
  { id: 12, name: '冒險', emoji: '🗺️' },
];

// 台灣主流串流平台（TMDB provider ID）：Netflix、Amazon Prime Video、Apple TV、Disney+、
// Catchplay、HBO Max、LINE TV。用 | 分隔代表「任一個平台有就算」
const MAIN_PROVIDERS = '8|119|350|337|159|1899|625';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const providerNames = (list = []) =>
  [...new Set(list.map((p) => p.provider_name).filter((n) => !/with ads/i.test(n)))];

/**
 * 隨機抽一部「台灣有訂閱制串流可以看」的好評電影
 * @param {number|null} genreId  TMDB 類型 ID；null = 不限類型
 */
async function getRandomMovie(genreId) {
  const params = {
    language: LANG,
    watch_region: REGION,
    with_watch_monetization_types: 'flatrate', // 只抽台灣串流平台上有的
    with_watch_providers: MAIN_PROVIDERS,       // 而且是主流平台（不抽冷門小平台才有的片）
    include_adult: 'false',
    sort_by: 'popularity.desc',
    'vote_count.gte': '100',   // 至少 100 人評分，避免冷門怪片
    'vote_average.gte': '6',   // 評分 6 分以上
  };
  if (genreId) params.with_genres = String(genreId);

  // 從前 10 頁（約 200 部）裡隨機挑一頁，再從那頁隨機挑一部
  const first = await tmdb('/discover/movie', { ...params, page: '1' });
  const pages = Math.min(first.total_pages, 10);
  if (!pages) return null;
  const page = 1 + Math.floor(Math.random() * pages);
  const data = page === 1 ? first : await tmdb('/discover/movie', { ...params, page: String(page) });
  const pool = data.results.filter((x) => x.poster_path);
  if (pool.length === 0) return null;

  // 取詳細資料，順便拿串流平台和預告片
  const d = await tmdb(`/movie/${pick(pool).id}`, {
    language: LANG,
    append_to_response: 'watch/providers,videos',
    include_video_language: 'zh,en',
  });

  const tw = d['watch/providers']?.results?.[REGION] || {};
  const trailer = (d.videos?.results || []).find((v) => v.site === 'YouTube' && v.type === 'Trailer');

  return {
    ...normalize(d),
    runtime: d.runtime || 0,
    genres: (d.genres || []).map((g) => g.name),
    trailerUrl: trailer ? `https://www.youtube.com/watch?v=${trailer.key}` : null,
    watch: {
      link: tw.link || `https://www.themoviedb.org/movie/${d.id}/watch?locale=${REGION}`,
      stream: (tw.flatrate || [])
        .filter((p) => !/with ads/i.test(p.provider_name))
        .map((p) => ({ name: p.provider_name, logo: p.logo_path ? `https://image.tmdb.org/t/p/w92${p.logo_path}` : null })),
      free: providerNames([...(tw.free || []), ...(tw.ads || [])]),
      rentOrBuy: providerNames([...(tw.rent || []), ...(tw.buy || [])]),
    },
  };
}

module.exports = { getList, getRandomMovie, GENRES };
