import { Message } from 'discord.js';
import axios from 'axios';
import { config } from '../config';
import { makeEmbed, errorEmbed, truncate, formatNumber } from '../utils/format';

// ─── !news ────────────────────────────────────────────────────────────────────

interface GNewsArticle {
  title: string;
  description: string;
  url: string;
  source: { name: string };
  publishedAt: string;
}

interface NewsAPIArticle {
  title: string;
  description: string;
  url: string;
  source: { name: string };
  publishedAt: string;
}

export async function handleNews(message: Message, args: string[]): Promise<void> {
  const topic = args.join(' ') || 'crypto';
  const thinking = await message.reply('📰 Mengambil berita...');

  try {
    let articles: { title: string; description: string; url: string; source: string }[] = [];

    // Try GNews (no key needed for public endpoint, but limited)
    if (config.newsApiKey) {
      try {
        const res = await axios.get(config.apis.newsapi, {
          params: { q: topic, apiKey: config.newsApiKey, pageSize: 5, sortBy: 'publishedAt', language: 'en' },
          timeout: 10000,
        });
        const data = res.data as { articles?: NewsAPIArticle[] };
        articles = (data.articles || []).map(a => ({
          title: a.title,
          description: a.description || '',
          url: a.url,
          source: a.source?.name || 'Unknown',
        }));
      } catch { /* fall through */ }
    }

    // Fallback: GNews free API
    if (!articles.length) {
      try {
        const res = await axios.get('https://gnews.io/api/v4/search', {
          params: { q: topic, lang: 'en', max: 5, apikey: 'free' },
          timeout: 10000,
        });
        const data = res.data as { articles?: GNewsArticle[] };
        articles = (data.articles || []).map(a => ({
          title: a.title,
          description: a.description || '',
          url: a.url,
          source: a.source?.name || 'Unknown',
        }));
      } catch { /* fall through */ }
    }

    // Second fallback: RSS-like from hackernews algolia
    if (!articles.length) {
      const res = await axios.get('https://hn.algolia.com/api/v1/search', {
        params: { query: topic, tags: 'story', hitsPerPage: 5 },
        timeout: 10000,
      });
      const data = res.data as { hits?: { title: string; url?: string; objectID: string; points: number }[] };
      articles = (data.hits || []).map(h => ({
        title: h.title,
        description: `${h.points} points`,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: 'Hacker News',
      }));
    }

    if (!articles.length) throw new Error('Tidak ada berita ditemukan.');

    const embed = makeEmbed(`📰 Berita: "${topic}"`)
      .setDescription(
        articles.slice(0, 5).map((a, i) =>
          `**${i + 1}.** [${truncate(a.title, 80)}](${a.url})\n*${a.source}* — ${truncate(a.description || '', 100)}`
        ).join('\n\n')
      )
      .setFooter({ text: 'Berita dari sumber publik' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil berita.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !kurs ────────────────────────────────────────────────────────────────────

export async function handleKurs(message: Message, args: string[]): Promise<void> {
  const currency = (args[0] || 'USD').toUpperCase();
  const thinking = await message.reply('💱 Mengambil kurs...');

  try {
    const res = await axios.get(`${config.apis.exchangeRate}/IDR`, { timeout: 10000 });
    const data = res.data as { rates?: Record<string, number>; base_code?: string };
    const rates = data.rates;
    if (!rates) throw new Error('Data kurs tidak tersedia.');

    if (currency === 'ALL' || currency === 'LIST') {
      // Show top currencies
      const topCurrencies = ['USD', 'EUR', 'SGD', 'MYR', 'JPY', 'GBP', 'AUD', 'CNY', 'KRW', 'THB', 'SAR', 'AED'];
      const idrRate = rates['IDR'] || 1; // rates are relative to base IDR

      const lines = topCurrencies
        .filter(c => rates[c])
        .map(c => {
          const rateToIdr = idrRate / rates[c];
          return `**${c}** = Rp ${rateToIdr.toLocaleString('id-ID', { maximumFractionDigits: 0 })}`;
        });

      const embed = makeEmbed('💱 Kurs Mata Uang ke IDR')
        .setDescription(lines.join('\n'))
        .setFooter({ text: 'Data: open.er-api.com (gratis)' });

      await thinking.edit({ content: '', embeds: [embed] });
    } else {
      if (!rates[currency]) throw new Error(`Mata uang "${currency}" tidak ditemukan.`);
      const idrRate = rates['IDR'] || 1;
      const rateToIdr = idrRate / rates[currency];

      const embed = makeEmbed(`💱 Kurs ${currency} ke IDR`)
        .addFields(
          { name: `1 ${currency}`, value: `Rp ${rateToIdr.toLocaleString('id-ID', { maximumFractionDigits: 2 })}`, inline: true },
          { name: `1 IDR`, value: `${(1 / rateToIdr).toFixed(6)} ${currency}`, inline: true },
        )
        .setFooter({ text: 'Data: open.er-api.com (gratis)' });

      await thinking.edit({ content: '', embeds: [embed] });
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil kurs.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !saham ───────────────────────────────────────────────────────────────────

interface YahooFinanceResult {
  quoteSummary?: {
    result?: Array<{
      price?: {
        regularMarketPrice?: { raw?: number };
        regularMarketChange?: { raw?: number };
        regularMarketChangePercent?: { raw?: number };
        regularMarketOpen?: { raw?: number };
        regularMarketDayHigh?: { raw?: number };
        regularMarketDayLow?: { raw?: number };
        regularMarketVolume?: { raw?: number };
        marketCap?: { raw?: number };
        longName?: string;
        symbol?: string;
        currency?: string;
        regularMarketPreviousClose?: { raw?: number };
      };
    }>;
    error?: unknown;
  };
}

export async function handleSaham(message: Message, args: string[]): Promise<void> {
  if (!args.length) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!saham BBCA.JK` atau `!saham AAPL`')] });
    return;
  }
  const symbol = args[0].toUpperCase();
  const thinking = await message.reply('📈 Mengambil data saham...');

  try {
    const res = await axios.get(
      `https://query1.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}`,
      {
        params: { modules: 'price' },
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: 12000,
      }
    );
    const data = res.data as YahooFinanceResult;
    const priceData = data.quoteSummary?.result?.[0]?.price;
    if (!priceData) throw new Error(`Saham "${symbol}" tidak ditemukan.`);

    const price = priceData.regularMarketPrice?.raw || 0;
    const change = priceData.regularMarketChange?.raw || 0;
    const changePct = (priceData.regularMarketChangePercent?.raw || 0) * 100;
    const open = priceData.regularMarketOpen?.raw || 0;
    const high = priceData.regularMarketDayHigh?.raw || 0;
    const low = priceData.regularMarketDayLow?.raw || 0;
    const volume = priceData.regularMarketVolume?.raw || 0;
    const mcap = priceData.marketCap?.raw || 0;
    const currency = priceData.currency || 'USD';
    const name = priceData.longName || symbol;
    const prevClose = priceData.regularMarketPreviousClose?.raw || 0;

    const changeIcon = change >= 0 ? '🟢▲' : '🔴▼';

    const embed = makeEmbed(`📈 ${name} (${symbol})`)
      .addFields(
        { name: '💰 Harga', value: `${currency} ${price.toLocaleString()}`, inline: true },
        { name: '📊 Perubahan', value: `${changeIcon} ${Math.abs(change).toFixed(2)} (${Math.abs(changePct).toFixed(2)}%)`, inline: true },
        { name: '⬅️ Prev Close', value: `${currency} ${prevClose.toLocaleString()}`, inline: true },
        { name: '🔼 High', value: `${currency} ${high.toLocaleString()}`, inline: true },
        { name: '🔽 Low', value: `${currency} ${low.toLocaleString()}`, inline: true },
        { name: '🚪 Open', value: `${currency} ${open.toLocaleString()}`, inline: true },
        { name: '📦 Volume', value: formatNumber(volume, 0), inline: true },
        { name: '💎 Market Cap', value: mcap ? `${currency} ${formatNumber(mcap)}` : 'N/A', inline: true },
      )
      .setFooter({ text: 'Data: Yahoo Finance (tidak resmi)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data saham.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !gempa ───────────────────────────────────────────────────────────────────

interface BMKGGempa {
  Tanggal: string;
  Jam: string;
  Lintang: string;
  Bujur: string;
  Magnitude: string;
  Kedalaman: string;
  Wilayah: string;
  Potensi: string;
  Shakemap: string;
}

export async function handleGempa(message: Message): Promise<void> {
  const thinking = await message.reply('🌍 Mengambil data gempa...');
  try {
    const res = await axios.get(config.apis.bmkg, { timeout: 10000 });
    const data = res.data as { Infogempa?: { gempa?: BMKGGempa } };
    const gempa = data.Infogempa?.gempa;
    if (!gempa) throw new Error('Data gempa tidak tersedia.');

    const mag = parseFloat(gempa.Magnitude || '0');
    const magEmoji = mag >= 7 ? '🚨' : mag >= 5 ? '⚠️' : '📢';

    const embed = makeEmbed(`${magEmoji} Gempa Terkini - BMKG`)
      .addFields(
        { name: '📅 Tanggal & Waktu', value: `${gempa.Tanggal} ${gempa.Jam}`, inline: true },
        { name: '💥 Magnitude', value: `${gempa.Magnitude} SR`, inline: true },
        { name: '🌊 Kedalaman', value: gempa.Kedalaman, inline: true },
        { name: '📍 Lokasi', value: `${gempa.Lintang}, ${gempa.Bujur}`, inline: true },
        { name: '🏙️ Wilayah', value: gempa.Wilayah, inline: false },
        { name: '⚠️ Potensi', value: gempa.Potensi, inline: false },
      )
      .setFooter({ text: 'Data: BMKG (data.bmkg.go.id)' });

    if (gempa.Shakemap) {
      embed.setImage(`https://data.bmkg.go.id/DataMKG/TEWS/${gempa.Shakemap}`);
    }

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data gempa.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !covid ───────────────────────────────────────────────────────────────────

interface CovidData {
  cases: number;
  deaths: number;
  recovered: number;
  active: number;
  critical: number;
  casesPerOneMillion: number;
  deathsPerOneMillion: number;
  tests: number;
  population: number;
  updated: number;
}

export async function handleCovid(message: Message): Promise<void> {
  const thinking = await message.reply('🦠 Mengambil statistik COVID...');
  try {
    const res = await axios.get(config.apis.covid, { timeout: 10000 });
    const data = res.data as CovidData;

    const updated = new Date(data.updated).toLocaleString('id-ID');

    const embed = makeEmbed('🦠 Statistik COVID-19 Global')
      .addFields(
        { name: '😷 Total Kasus', value: data.cases.toLocaleString(), inline: true },
        { name: '💀 Meninggal', value: data.deaths.toLocaleString(), inline: true },
        { name: '✅ Sembuh', value: data.recovered.toLocaleString(), inline: true },
        { name: '🏥 Aktif', value: data.active.toLocaleString(), inline: true },
        { name: '😰 Kritis', value: data.critical.toLocaleString(), inline: true },
        { name: '🧪 Total Tes', value: data.tests.toLocaleString(), inline: true },
        { name: '📊 Kasus/1M Orang', value: data.casesPerOneMillion.toLocaleString(), inline: true },
        { name: '💔 Kematian/1M', value: data.deathsPerOneMillion.toLocaleString(), inline: true },
        { name: '👥 Populasi', value: data.population.toLocaleString(), inline: true },
      )
      .setFooter({ text: `Data diperbarui: ${updated} | disease.sh (gratis)` });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data COVID.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !cuaca ───────────────────────────────────────────────────────────────────

interface WttrData {
  current_condition?: Array<{
    temp_C: string;
    temp_F: string;
    humidity: string;
    windspeedKmph: string;
    weatherDesc: Array<{ value: string }>;
    FeelsLikeC: string;
    uvIndex: string;
    visibility: string;
  }>;
  nearest_area?: Array<{
    areaName: Array<{ value: string }>;
    country: Array<{ value: string }>;
  }>;
  weather?: Array<{
    date: string;
    maxtempC: string;
    mintempC: string;
    hourly?: Array<{
      weatherDesc: Array<{ value: string }>;
      tempC: string;
    }>;
  }>;
}

export async function handleCuaca(message: Message, args: string[]): Promise<void> {
  const city = args.join('+') || 'Jakarta';
  const thinking = await message.reply('🌤️ Mengambil data cuaca...');

  try {
    const res = await axios.get(`${config.apis.wttr}/${encodeURIComponent(args.join(' ') || 'Jakarta')}`, {
      params: { format: 'j1' },
      timeout: 12000,
    });
    const data = res.data as WttrData;

    const current = data.current_condition?.[0];
    const area = data.nearest_area?.[0];
    const forecast = data.weather;

    if (!current) throw new Error('Data cuaca tidak tersedia.');

    const cityName = area
      ? `${area.areaName?.[0]?.value || city}, ${area.country?.[0]?.value || ''}`
      : city;
    const desc = current.weatherDesc?.[0]?.value || 'Unknown';

    const weatherEmojis: Record<string, string> = {
      Sunny: '☀️', Clear: '🌙', 'Partly cloudy': '⛅', Cloudy: '☁️', Overcast: '☁️',
      Mist: '🌫️', Fog: '🌫️', Rain: '🌧️', 'Light rain': '🌦️', 'Heavy rain': '🌧️',
      Thunderstorm: '⛈️', Snow: '❄️', Blizzard: '🌨️', Sleet: '🌨️',
    };
    const emoji = Object.entries(weatherEmojis).find(([k]) => desc.toLowerCase().includes(k.toLowerCase()))?.[1] || '🌡️';

    const embed = makeEmbed(`${emoji} Cuaca di ${cityName}`)
      .addFields(
        { name: '🌡️ Suhu', value: `${current.temp_C}°C (${current.temp_F}°F)`, inline: true },
        { name: '🤔 Terasa', value: `${current.FeelsLikeC}°C`, inline: true },
        { name: '💧 Kelembaban', value: `${current.humidity}%`, inline: true },
        { name: '💨 Angin', value: `${current.windspeedKmph} km/h`, inline: true },
        { name: '👁️ Visibilitas', value: `${current.visibility} km`, inline: true },
        { name: '☀️ UV Index', value: current.uvIndex, inline: true },
        { name: '📋 Kondisi', value: desc, inline: false },
      );

    if (forecast && forecast.length > 0) {
      const forecastLines = forecast.slice(0, 3).map(day => {
        return `**${day.date}**: ${day.mintempC}°C ~ ${day.maxtempC}°C`;
      });
      embed.addFields({ name: '📅 3-Day Forecast', value: forecastLines.join('\n'), inline: false });
    }

    embed.setFooter({ text: 'Data: wttr.in (gratis)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data cuaca.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}
