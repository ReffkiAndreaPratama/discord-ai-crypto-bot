import { Message, EmbedBuilder, Client, TextChannel } from 'discord.js';
import axios from 'axios';
import { config } from '../config';
import { makeEmbed, errorEmbed, successEmbed, formatPrice, formatPct, formatNumber, generateId, truncate, progressBar } from '../utils/format';
import {
  getAlerts, addAlert, removeAlert, getPortfolio, addPortfolioEntry, Alert,
} from '../utils/db';

// ─── CoinGecko helpers ────────────────────────────────────────────────────────

interface CoinData {
  id: string;
  symbol: string;
  name: string;
  current_price: number;
  market_cap: number;
  total_volume: number;
  price_change_percentage_24h: number;
  market_cap_rank: number;
  high_24h: number;
  low_24h: number;
  circulating_supply: number;
  ath: number;
  ath_change_percentage: number;
}

interface SimpleCoin {
  id: string;
  symbol: string;
  name: string;
  market_cap_rank: number;
  thumb: string;
  large: string;
}

async function searchCoin(query: string): Promise<{ id: string; symbol: string; name: string } | null> {
  try {
    const res = await axios.get(`${config.apis.coingecko}/search`, {
      params: { query },
      timeout: 10000,
    });
    const data = res.data as { coins?: SimpleCoin[] };
    const coins = data.coins || [];
    // Prefer exact symbol match
    const exact = coins.find(c => c.symbol.toLowerCase() === query.toLowerCase());
    return exact || coins[0] || null;
  } catch {
    return null;
  }
}

async function getCoinData(coinId: string): Promise<CoinData | null> {
  try {
    const res = await axios.get(`${config.apis.coingecko}/coins/markets`, {
      params: {
        vs_currency: 'usd',
        ids: coinId,
        order: 'market_cap_desc',
        per_page: 1,
        page: 1,
        sparkline: false,
      },
      timeout: 10000,
    });
    const data = res.data as CoinData[];
    return data[0] || null;
  } catch {
    return null;
  }
}

async function resolveCoin(symbol: string): Promise<CoinData | null> {
  const found = await searchCoin(symbol);
  if (!found) return null;
  return getCoinData(found.id);
}

// ─── !crypto ──────────────────────────────────────────────────────────────────

export async function handleCrypto(message: Message, args: string[]): Promise<void> {
  if (!args.length) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!crypto BTC` atau `!crypto ethereum`')] });
    return;
  }
  const thinking = await message.reply('📊 Mengambil data...');
  try {
    const coin = await resolveCoin(args[0]);
    if (!coin) throw new Error(`Coin "${args[0]}" tidak ditemukan.`);

    const change = coin.price_change_percentage_24h || 0;
    const athPct = coin.ath_change_percentage || 0;

    const embed = makeEmbed(`${coin.name} (${coin.symbol.toUpperCase()})`)
      .setDescription(`**Rank #${coin.market_cap_rank}**`)
      .addFields(
        { name: '💰 Harga', value: formatPrice(coin.current_price), inline: true },
        { name: '📈 24h Change', value: formatPct(change), inline: true },
        { name: '📊 Market Cap', value: `$${formatNumber(coin.market_cap)}`, inline: true },
        { name: '🔼 High 24h', value: formatPrice(coin.high_24h), inline: true },
        { name: '🔽 Low 24h', value: formatPrice(coin.low_24h), inline: true },
        { name: '📦 Volume 24h', value: `$${formatNumber(coin.total_volume)}`, inline: true },
        { name: '🌊 Circulating Supply', value: formatNumber(coin.circulating_supply, 0) + ` ${coin.symbol.toUpperCase()}`, inline: true },
        { name: '🏆 ATH', value: `${formatPrice(coin.ath)} (${athPct.toFixed(1)}%)`, inline: true },
      )
      .setFooter({ text: 'Data: CoinGecko (gratis)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data crypto.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !top ─────────────────────────────────────────────────────────────────────

export async function handleTop(message: Message): Promise<void> {
  const thinking = await message.reply('📊 Mengambil top 10 crypto...');
  try {
    const res = await axios.get(`${config.apis.coingecko}/coins/markets`, {
      params: {
        vs_currency: 'usd',
        order: 'market_cap_desc',
        per_page: 10,
        page: 1,
        sparkline: false,
      },
      timeout: 12000,
    });
    const coins = res.data as CoinData[];

    const embed = makeEmbed('🏆 Top 10 Crypto by Market Cap');
    const lines = coins.map((c, i) => {
      const change = c.price_change_percentage_24h || 0;
      const icon = change >= 0 ? '🟢' : '🔴';
      return `**${i + 1}.** ${c.name} (${c.symbol.toUpperCase()}) — ${formatPrice(c.current_price)} ${icon} ${change.toFixed(2)}%`;
    });
    embed.setDescription(lines.join('\n'));
    embed.setFooter({ text: 'Data: CoinGecko (gratis)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !trending ────────────────────────────────────────────────────────────────

interface TrendingCoin {
  item: {
    id: string;
    name: string;
    symbol: string;
    market_cap_rank: number;
    thumb: string;
    score: number;
  };
}

export async function handleTrending(message: Message): Promise<void> {
  const thinking = await message.reply('🔥 Mengambil data trending...');
  try {
    const res = await axios.get(`${config.apis.coingecko}/search/trending`, { timeout: 10000 });
    const data = res.data as { coins?: TrendingCoin[] };
    const coins = data.coins || [];

    const embed = makeEmbed('🔥 Trending Coins Hari Ini');
    const lines = coins.slice(0, 7).map((tc, i) => {
      const c = tc.item;
      return `**${i + 1}.** ${c.name} (${c.symbol}) — Rank #${c.market_cap_rank || 'N/A'}`;
    });
    embed.setDescription(lines.join('\n'));
    embed.setFooter({ text: 'Data: CoinGecko (gratis)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data trending.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !compare ─────────────────────────────────────────────────────────────────

export async function handleCompare(message: Message, args: string[]): Promise<void> {
  if (args.length < 2) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!compare BTC ETH`')] });
    return;
  }
  const thinking = await message.reply('⚖️ Membandingkan...');
  try {
    const [coin1Data, coin2Data] = await Promise.all([
      resolveCoin(args[0]),
      resolveCoin(args[1]),
    ]);
    if (!coin1Data) throw new Error(`Coin "${args[0]}" tidak ditemukan.`);
    if (!coin2Data) throw new Error(`Coin "${args[1]}" tidak ditemukan.`);

    const embed = makeEmbed(`⚖️ ${coin1Data.name} vs ${coin2Data.name}`)
      .addFields(
        { name: 'Metric', value: '💰 Harga\n📊 Market Cap\n📈 24h Change\n🏆 ATH\n📦 Volume 24h\n🔢 Rank', inline: true },
        {
          name: coin1Data.symbol.toUpperCase(),
          value: [
            formatPrice(coin1Data.current_price),
            `$${formatNumber(coin1Data.market_cap)}`,
            `${(coin1Data.price_change_percentage_24h || 0).toFixed(2)}%`,
            formatPrice(coin1Data.ath),
            `$${formatNumber(coin1Data.total_volume)}`,
            `#${coin1Data.market_cap_rank}`,
          ].join('\n'),
          inline: true,
        },
        {
          name: coin2Data.symbol.toUpperCase(),
          value: [
            formatPrice(coin2Data.current_price),
            `$${formatNumber(coin2Data.market_cap)}`,
            `${(coin2Data.price_change_percentage_24h || 0).toFixed(2)}%`,
            formatPrice(coin2Data.ath),
            `$${formatNumber(coin2Data.total_volume)}`,
            `#${coin2Data.market_cap_rank}`,
          ].join('\n'),
          inline: true,
        }
      )
      .setFooter({ text: 'Data: CoinGecko (gratis)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal membandingkan.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !convert ─────────────────────────────────────────────────────────────────

export async function handleConvert(message: Message, args: string[]): Promise<void> {
  if (args.length < 3) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!convert 1 BTC USD` atau `!convert 1000 USD ETH`')] });
    return;
  }
  const amount = parseFloat(args[0]);
  if (isNaN(amount) || amount <= 0) {
    await message.reply({ embeds: [errorEmbed('Jumlah tidak valid.')] });
    return;
  }

  const thinking = await message.reply('🔄 Mengonversi...');
  try {
    const fromSymbol = args[1].toLowerCase();
    const toSymbol = args[2].toLowerCase();

    const fiatList = ['usd', 'eur', 'idr', 'jpy', 'gbp', 'sgd', 'aud', 'cad', 'cny', 'krw'];
    const isFromFiat = fiatList.includes(fromSymbol);
    const isToFiat = fiatList.includes(toSymbol);

    let resultText: string;

    if (isFromFiat && !isToFiat) {
      // fiat -> crypto
      const coin = await resolveCoin(toSymbol);
      if (!coin) throw new Error(`Coin "${toSymbol}" tidak ditemukan.`);

      // Get price in target fiat
      const res = await axios.get(`${config.apis.coingecko}/simple/price`, {
        params: { ids: coin.id, vs_currencies: fromSymbol },
        timeout: 10000,
      });
      const priceData = res.data as Record<string, Record<string, number>>;
      const priceInFiat = priceData[coin.id]?.[fromSymbol];
      if (!priceInFiat) throw new Error('Harga tidak tersedia.');
      const result = amount / priceInFiat;
      resultText = `${amount} ${fromSymbol.toUpperCase()} = **${result.toFixed(8)} ${coin.symbol.toUpperCase()}**`;

    } else if (!isFromFiat && isToFiat) {
      // crypto -> fiat
      const coin = await resolveCoin(fromSymbol);
      if (!coin) throw new Error(`Coin "${fromSymbol}" tidak ditemukan.`);

      const res = await axios.get(`${config.apis.coingecko}/simple/price`, {
        params: { ids: coin.id, vs_currencies: toSymbol },
        timeout: 10000,
      });
      const priceData = res.data as Record<string, Record<string, number>>;
      const priceInFiat = priceData[coin.id]?.[toSymbol];
      if (!priceInFiat) throw new Error('Harga tidak tersedia.');
      const result = amount * priceInFiat;
      resultText = `${amount} ${coin.symbol.toUpperCase()} = **${result.toLocaleString()} ${toSymbol.toUpperCase()}**`;

    } else if (!isFromFiat && !isToFiat) {
      // crypto -> crypto
      const [coinFrom, coinTo] = await Promise.all([resolveCoin(fromSymbol), resolveCoin(toSymbol)]);
      if (!coinFrom) throw new Error(`Coin "${fromSymbol}" tidak ditemukan.`);
      if (!coinTo) throw new Error(`Coin "${toSymbol}" tidak ditemukan.`);
      const ratio = coinFrom.current_price / coinTo.current_price;
      const result = amount * ratio;
      resultText = `${amount} ${coinFrom.symbol.toUpperCase()} = **${result.toFixed(8)} ${coinTo.symbol.toUpperCase()}**`;

    } else {
      throw new Error('Konversi fiat-ke-fiat belum didukung. Gunakan `!kurs` untuk kurs mata uang.');
    }

    const embed = makeEmbed('🔄 Konversi Crypto').setDescription(resultText);
    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengonversi.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── !portfolio ───────────────────────────────────────────────────────────────

export async function handlePortfolio(message: Message, args: string[]): Promise<void> {
  const sub = args[0]?.toLowerCase();

  if (sub === 'add') {
    if (args.length < 3) {
      await message.reply({ embeds: [errorEmbed('Contoh: `!portfolio add BTC 0.5`')] });
      return;
    }
    const symbol = args[1];
    const amount = parseFloat(args[2]);
    if (isNaN(amount) || amount <= 0) {
      await message.reply({ embeds: [errorEmbed('Jumlah tidak valid.')] });
      return;
    }

    const thinking = await message.reply('💼 Menambahkan ke portfolio...');
    try {
      const coin = await searchCoin(symbol);
      if (!coin) throw new Error(`Coin "${symbol}" tidak ditemukan.`);

      addPortfolioEntry(message.author.id, {
        coinId: coin.id,
        symbol: coin.symbol.toUpperCase(),
        amount,
        addedAt: Date.now(),
      });

      await thinking.edit({
        content: '',
        embeds: [successEmbed('Portfolio Updated', `Berhasil menambahkan **${amount} ${coin.symbol.toUpperCase()}** ke portfolio.`)],
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal menambah.';
      await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
    }

  } else if (sub === 'show' || !sub) {
    const entries = getPortfolio(message.author.id);
    if (!entries.length) {
      await message.reply({ embeds: [makeEmbed('💼 Portfolio Kosong', 'Tambahkan dengan `!portfolio add BTC 0.5`')] });
      return;
    }

    const thinking = await message.reply('💼 Mengambil data portfolio...');
    try {
      const ids = entries.map(e => e.coinId).join(',');
      const res = await axios.get(`${config.apis.coingecko}/simple/price`, {
        params: { ids, vs_currencies: 'usd', include_24hr_change: true },
        timeout: 12000,
      });
      const prices = res.data as Record<string, { usd: number; usd_24h_change: number }>;

      let totalValue = 0;
      const lines: string[] = [];

      for (const entry of entries) {
        const priceData = prices[entry.coinId];
        const price = priceData?.usd || 0;
        const change = priceData?.usd_24h_change || 0;
        const value = price * entry.amount;
        totalValue += value;
        const icon = change >= 0 ? '🟢' : '🔴';
        lines.push(`${icon} **${entry.symbol}**: ${entry.amount} × ${formatPrice(price)} = **$${value.toFixed(2)}** (${change.toFixed(2)}%)`);
      }

      const embed = makeEmbed(`💼 Portfolio ${message.author.displayName}`)
        .setDescription(lines.join('\n'))
        .addFields({ name: '💵 Total Nilai', value: `**$${totalValue.toFixed(2)}**`, inline: false })
        .setFooter({ text: 'Data: CoinGecko (gratis)' });

      await thinking.edit({ content: '', embeds: [embed] });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal mengambil data.';
      await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
    }
  } else {
    await message.reply({ embeds: [errorEmbed('Contoh: `!portfolio add BTC 0.5` atau `!portfolio show`')] });
  }
}

// ─── !alert ───────────────────────────────────────────────────────────────────

export async function handleAlert(message: Message, args: string[]): Promise<void> {
  const sub = args[0]?.toLowerCase();

  if (sub === 'set') {
    if (args.length < 3) {
      await message.reply({ embeds: [errorEmbed('Contoh: `!alert set BTC 50000`')] });
      return;
    }
    const symbol = args[1];
    const targetPrice = parseFloat(args[2]);
    if (isNaN(targetPrice) || targetPrice <= 0) {
      await message.reply({ embeds: [errorEmbed('Harga target tidak valid.')] });
      return;
    }

    const thinking = await message.reply('⏰ Menyiapkan alert...');
    try {
      const coin = await searchCoin(symbol);
      if (!coin) throw new Error(`Coin "${symbol}" tidak ditemukan.`);
      const coinData = await getCoinData(coin.id);
      if (!coinData) throw new Error('Tidak dapat mengambil harga saat ini.');

      const direction: 'above' | 'below' = targetPrice > coinData.current_price ? 'above' : 'below';
      const id = generateId();

      addAlert({
        id,
        userId: message.author.id,
        channelId: message.channelId,
        guildId: message.guildId || '',
        symbol: coin.symbol.toUpperCase(),
        coinId: coin.id,
        targetPrice,
        direction,
        createdAt: Date.now(),
      });

      const dirText = direction === 'above' ? '📈 Naik ke' : '📉 Turun ke';
      await thinking.edit({
        content: '',
        embeds: [successEmbed('Alert Set!', `ID: \`${id}\`\n${dirText} **${formatPrice(targetPrice)}** untuk **${coin.symbol.toUpperCase()}**\n\nHarga saat ini: ${formatPrice(coinData.current_price)}`)],
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal set alert.';
      await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
    }

  } else if (sub === 'list') {
    const userAlerts = getAlerts().filter(a => a.userId === message.author.id);
    if (!userAlerts.length) {
      await message.reply({ embeds: [makeEmbed('⏰ Alerts', 'Belum ada alert aktif. Buat dengan `!alert set BTC 50000`')] });
      return;
    }

    const lines = userAlerts.map(a => {
      const dir = a.direction === 'above' ? '📈' : '📉';
      return `${dir} \`${a.id}\` — **${a.symbol}** ${formatPrice(a.targetPrice)} (${a.direction})`;
    });

    const embed = makeEmbed(`⏰ Alert Aktif (${userAlerts.length})`).setDescription(lines.join('\n'));
    await message.reply({ embeds: [embed] });

  } else if (sub === 'remove') {
    const id = args[1]?.toUpperCase();
    if (!id) {
      await message.reply({ embeds: [errorEmbed('Contoh: `!alert remove ABC1234`')] });
      return;
    }
    const alert = getAlerts().find(a => a.id === id && a.userId === message.author.id);
    if (!alert) {
      await message.reply({ embeds: [errorEmbed(`Alert \`${id}\` tidak ditemukan.`)] });
      return;
    }
    removeAlert(id);
    await message.reply({ embeds: [successEmbed('Alert Dihapus', `Alert \`${id}\` untuk **${alert.symbol}** berhasil dihapus.`)] });

  } else {
    await message.reply({ embeds: [errorEmbed('Contoh: `!alert set BTC 50000`, `!alert list`, `!alert remove ID`')] });
  }
}

// ─── !dominance ───────────────────────────────────────────────────────────────

export async function handleDominance(message: Message): Promise<void> {
  const thinking = await message.reply('📊 Mengambil data dominance...');
  try {
    const res = await axios.get(`${config.apis.coingecko}/global`, { timeout: 10000 });
    const data = res.data as {
      data: {
        market_cap_percentage: Record<string, number>;
        total_market_cap: { usd: number };
        total_volume: { usd: number };
        active_cryptocurrencies: number;
      };
    };

    const pct = data.data.market_cap_percentage;
    const totalMcap = data.data.total_market_cap.usd;
    const volume = data.data.total_volume.usd;
    const activeCrypto = data.data.active_cryptocurrencies;

    const topCoins = Object.entries(pct)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    const lines = topCoins.map(([coin, share]) => {
      const bar = progressBar(share, 100, 12);
      return `**${coin.toUpperCase()}** ${bar} ${share.toFixed(1)}%`;
    });

    const embed = makeEmbed('📊 Crypto Market Dominance')
      .setDescription(lines.join('\n'))
      .addFields(
        { name: '💰 Total Market Cap', value: `$${formatNumber(totalMcap)}`, inline: true },
        { name: '📦 Volume 24h', value: `$${formatNumber(volume)}`, inline: true },
        { name: '🪙 Active Cryptos', value: activeCrypto.toLocaleString(), inline: true },
      )
      .setFooter({ text: 'Data: CoinGecko (gratis)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal mengambil data dominance.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

// ─── Alert checker (background job) ──────────────────────────────────────────

export function startAlertChecker(client: Client): void {
  const CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes

  const check = async () => {
    const alerts = getAlerts();
    if (!alerts.length) return;

    // Group by coinId to minimize API calls
    const coinIds = [...new Set(alerts.map(a => a.coinId))];
    if (!coinIds.length) return;

    try {
      const res = await axios.get(`${config.apis.coingecko}/simple/price`, {
        params: { ids: coinIds.join(','), vs_currencies: 'usd' },
        timeout: 15000,
      });
      const prices = res.data as Record<string, { usd: number }>;

      const toRemove: string[] = [];

      for (const alert of alerts) {
        const price = prices[alert.coinId]?.usd;
        if (!price) continue;

        const triggered =
          (alert.direction === 'above' && price >= alert.targetPrice) ||
          (alert.direction === 'below' && price <= alert.targetPrice);

        if (!triggered) continue;

        // Try to notify
        try {
          const dirEmoji = alert.direction === 'above' ? '📈' : '📉';
          const embed = new EmbedBuilder()
            .setColor(0xf1c40f)
            .setTitle(`${dirEmoji} Price Alert Triggered!`)
            .setDescription(`**${alert.symbol}** telah mencapai target harga!`)
            .addFields(
              { name: 'Harga Target', value: formatPrice(alert.targetPrice), inline: true },
              { name: 'Harga Saat Ini', value: formatPrice(price), inline: true },
              { name: 'Arah', value: alert.direction === 'above' ? 'Naik ke atas' : 'Turun ke bawah', inline: true },
            )
            .setTimestamp();

          // Try channel first, fallback to DM
          try {
            const ch = await client.channels.fetch(alert.channelId);
            if (ch && ch.isTextBased()) {
              const textCh = ch as TextChannel;
              await textCh.send({ content: `<@${alert.userId}>`, embeds: [embed] });
            }
          } catch {
            const user = await client.users.fetch(alert.userId);
            await user.send({ embeds: [embed] }).catch(() => {});
          }

          toRemove.push(alert.id);
        } catch {
          // Couldn't notify, leave alert for next check
        }
      }

      for (const id of toRemove) removeAlert(id);
    } catch {
      // Network error, skip this check
    }
  };

  setInterval(check, CHECK_INTERVAL);
  // Run once after 30 seconds
  setTimeout(check, 30000);
}
