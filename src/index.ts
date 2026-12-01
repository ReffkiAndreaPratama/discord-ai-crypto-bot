import { Client, GatewayIntentBits, Partials, Message, EmbedBuilder } from 'discord.js';
import { config } from './config';
import { isAiChatChannel, handleAiChatMessage } from './commands/ai';
import { makeEmbed, errorEmbed, truncate } from './utils/format';

// ─── Import AI commands ───────────────────────────────────────────────────────
import {
  handleAi,
  handleImagine,
  handleTranslate,
  handleSummarize,
  handleSentiment,
  handleRoast,
  handleCompliment,
  handleAdvice,
  handleQuote,
  handleAiChat,
} from './commands/ai';

// ─── Import Crypto commands ───────────────────────────────────────────────────
import {
  handleCrypto,
  handleTop,
  handleTrending,
  handleCompare,
  handleConvert,
  handlePortfolio,
  handleAlert,
  handleDominance,
  startAlertChecker,
} from './commands/crypto';

// ─── Import Info commands ─────────────────────────────────────────────────────
import {
  handleNews,
  handleKurs,
  handleSaham,
  handleGempa,
  handleCovid,
  handleCuaca,
} from './commands/info';

// ─── Bot Client ───────────────────────────────────────────────────────────────

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Channel, Partials.Message],
});

// ─── Help text ────────────────────────────────────────────────────────────────

const HELP_TEXT = `
**🤖 AI Commands**
\`~ai [pertanyaan]\` — Chat dengan AI
\`~imagine [deskripsi]\` — Generate gambar AI
\`~translate [lang] [teks]\` — Terjemahkan teks (contoh: ~translate en Halo)
\`~summarize [teks]\` — Rangkum teks panjang
\`~sentiment [teks]\` — Analisis sentimen teks
\`~roast [@user]\` — Roast seseorang 🔥
\`~compliment [@user]\` — Puji seseorang 💝
\`~advice\` — Saran hidup random
\`~quote\` — Kutipan inspiratif
\`~aichat on/off\` — Aktifkan AI chat mode di channel ini

**💰 Crypto Commands**
\`~crypto [symbol]\` — Harga real-time crypto (contoh: ~crypto BTC)
\`~top\` — Top 10 crypto by market cap
\`~trending\` — Trending coins hari ini
\`~compare [coin1] [coin2]\` — Bandingkan 2 crypto
\`~convert [jumlah] [dari] [ke]\` — Konversi crypto/fiat
\`~portfolio add [symbol] [jumlah]\` — Tambah ke portfolio
\`~portfolio show\` — Lihat portfolio
\`~alert set [symbol] [harga]\` — Set price alert
\`~alert list\` — Lihat semua alert
\`~alert remove [id]\` — Hapus alert
\`~dominance\` — Bitcoin dominance chart

**📰 Info Commands**
\`~news [topik]\` — Berita terbaru
\`~kurs [mata_uang]\` — Kurs ke IDR (contoh: ~kurs USD)
\`~saham [kode]\` — Harga saham (contoh: ~saham BBCA.JK)
\`~gempa\` — Gempa terbaru Indonesia
\`~covid\` — Statistik COVID global
\`~cuaca [kota]\` — Cuaca kota (contoh: ~cuaca Jakarta)

**ℹ️ General**
\`~help\` — Tampilkan bantuan ini
\`~ping\` — Cek latency bot
`.trim();

// ─── Message handler ──────────────────────────────────────────────────────────

client.on('messageCreate', async (message: Message) => {
  // Ignore bots
  if (message.author.bot) return;

  // Handle AI chat mode (auto-reply all messages in enabled channels)
  if (!message.content.startsWith(config.prefix) && isAiChatChannel(message.channelId)) {
    await handleAiChatMessage(message);
    return;
  }

  if (!message.content.startsWith(config.prefix)) return;

  const raw = message.content.slice(config.prefix.length).trim();
  if (!raw) return;

  const [command, ...args] = raw.split(/\s+/);
  const cmd = command.toLowerCase();

  try {
    // ─── AI ────────────────────────────────────────────────────────────
    if (cmd === 'ai') return void handleAi(message, args);
    if (cmd === 'imagine') return void handleImagine(message, args);
    if (cmd === 'translate') return void handleTranslate(message, args);
    if (cmd === 'summarize') return void handleSummarize(message, args);
    if (cmd === 'sentiment') return void handleSentiment(message, args);
    if (cmd === 'roast') return void handleRoast(message, args);
    if (cmd === 'compliment') return void handleCompliment(message, args);
    if (cmd === 'advice') return void handleAdvice(message);
    if (cmd === 'quote') return void handleQuote(message);
    if (cmd === 'aichat') return void handleAiChat(message, args);

    // ─── Crypto ────────────────────────────────────────────────────────
    if (cmd === 'crypto') return void handleCrypto(message, args);
    if (cmd === 'top') return void handleTop(message);
    if (cmd === 'trending') return void handleTrending(message);
    if (cmd === 'compare') return void handleCompare(message, args);
    if (cmd === 'convert') return void handleConvert(message, args);
    if (cmd === 'portfolio') return void handlePortfolio(message, args);
    if (cmd === 'alert') return void handleAlert(message, args);
    if (cmd === 'dominance') return void handleDominance(message);

    // ─── Info ───────────────────────────────────────────────────────────
    if (cmd === 'news') return void handleNews(message, args);
    if (cmd === 'kurs') return void handleKurs(message, args);
    if (cmd === 'saham') return void handleSaham(message, args);
    if (cmd === 'gempa') return void handleGempa(message);
    if (cmd === 'covid') return void handleCovid(message);
    if (cmd === 'cuaca') return void handleCuaca(message, args);

    // ─── Utility ────────────────────────────────────────────────────────
    if (cmd === 'ping') {
      const sent = await message.reply('🏓 Pinging...');
      const latency = sent.createdTimestamp - message.createdTimestamp;
      const wsLatency = client.ws.ping;
      await sent.edit({
        content: '',
        embeds: [
          makeEmbed('🏓 Pong!')
            .addFields(
              { name: '📡 Bot Latency', value: `${latency}ms`, inline: true },
              { name: '💓 WebSocket', value: `${wsLatency}ms`, inline: true }
            )
        ],
      });
      return;
    }

    if (cmd === 'help' || cmd === 'h') {
      const embed = new EmbedBuilder()
        .setColor(config.embedColor)
        .setTitle('📚 AI Crypto Bot — Command List')
        .setDescription(truncate(HELP_TEXT, 4000))
        .setFooter({ text: `Prefix: ${config.prefix} | Semua API gratis, no key required` })
        .setTimestamp();
      await message.reply({ embeds: [embed] });
      return;
    }

    if (cmd === 'owner' && message.author.id === config.ownerId) {
      await message.reply({
        embeds: [makeEmbed('👑 Owner Panel', `Selamat datang, owner!\n\n**Bot Stats:**\n• Servers: ${client.guilds.cache.size}\n• Channels: ${client.channels.cache.size}\n• Users: ${client.users.cache.size}`)],
      });
      return;
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan tidak terduga.';
    try {
      await message.reply({ embeds: [errorEmbed(msg)] });
    } catch {
      // Message might have been deleted or no permissions
    }
  }
});

// ─── Ready ────────────────────────────────────────────────────────────────────

client.once('ready', () => {
  console.log(`✅ Logged in as ${client.user?.tag}`);
  console.log(`📡 Serving ${client.guilds.cache.size} servers`);
  console.log(`🔑 Prefix: ${config.prefix}`);
  console.log(`💰 OpenAI Key: ${config.openaiApiKey ? 'Set ✅' : 'Not set (using free fallback)'}`);
  console.log(`📰 NewsAPI Key: ${config.newsApiKey ? 'Set ✅' : 'Not set (using fallback)'}`);

  if (client.user) {
    client.user.setActivity(`${config.prefix}help | AI + Crypto Bot`, { type: 3 }); // WATCHING
  }

  // Start alert background checker
  startAlertChecker(client);
});

// ─── Error handling ───────────────────────────────────────────────────────────

client.on('error', (err) => {
  console.error('[Discord Error]', err.message);
});

process.on('unhandledRejection', (reason) => {
  console.error('[Unhandled Rejection]', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]', err.message);
});

// ─── Login ────────────────────────────────────────────────────────────────────

if (!config.token) {
  console.error('❌ DISCORD_TOKEN is not set in .env file!');
  console.error('Copy .env.example to .env and fill in your token.');
  process.exit(1);
}

client.login(config.token).catch((err: Error) => {
  console.error('❌ Failed to login:', err.message);
  process.exit(1);
});
