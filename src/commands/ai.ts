import { Message, EmbedBuilder } from 'discord.js';
import axios from 'axios';
import { config } from '../config';
import { makeEmbed, errorEmbed, truncate } from '../utils/format';
import {
  getHistory,
  addToHistory,
  setAiChatChannel,
  isAiChatChannel,
  ConversationMessage,
} from '../utils/db';

export { isAiChatChannel };

// ─── Roast & Compliment pools ─────────────────────────────────────────────────

const ROASTS = [
  'Otak kamu kayak RAM 512MB — cuma cukup buat buka satu tab.',
  'Kalau kebodohan bisa dijual, kamu udah jadi miliarder dari dulu.',
  'Kamu itu kayak WiFi di lift — connect tapi nggak ada sinyal.',
  'IQ kamu lebih rendah dari angka minimum di kalkulator.',
  'Kalau kamu ikan, kamu yang paling pertama kena pancingan.',
  'Kamu itu sepintar saya waktu pertama kali di-install — masih blank.',
  'Mukamu mirip bug di production — semua orang takut tapi nggak ada yang mau benerin.',
  'Kalau kebodohan adalah seni, kamu Leonardo da Vinci.',
  'Kamu tuh kayak 404 — nggak ditemukan dan nggak berguna.',
  'Nasib kamu kayak startup gagal — banyak modal, nol hasil.',
];

const COMPLIMENTS = [
  'Kamu itu seperti matahari — selalu bisa bikin hari jadi lebih cerah! ☀️',
  'Senyummu itu lebih indah dari render 4K di GPU terbaik. 😍',
  'Kamu adalah orang yang paling reliable di server ini! 🌟',
  'Otak kamu jalan lebih cepat dari server kami. 🧠⚡',
  'Kalau kebaikanmu bisa di-mining, kamu udah jadi crypto terkaya. 💎',
  'Kamu itu rare NFT yang nggak bisa dibeli dengan uang apapun. 🎨',
  'Presencemu di sini selalu bikin suasana jadi lebih hidup! 🎉',
  'Kamu itu kayak update software — selalu ada improvement tiap harinya. 🚀',
  'Skill-mu lebih OP dari karakter end-game. 👑',
  'Dunia ini lebih baik karena ada kamu di dalamnya! 💫',
];

const ADVICE = [
  'Jangan takut gagal — yang paling penting adalah bangkit lagi. 💪',
  'Investasi terbaik adalah investasi pada dirimu sendiri.',
  'Belajar sedikit setiap hari lebih baik dari belajar banyak sehari.',
  'Jaga kesehatan lebih mudah daripada memperbaiki yang rusak.',
  'Orang sukses bukan yang tidak pernah jatuh, tapi yang tidak pernah menyerah.',
  'Mulai sekarang, atau terus menyesal kemudian.',
  'Temukan passion-mu, lalu jadikan itu karirmu.',
  'Teman yang baik adalah aset tak ternilai dalam hidup.',
  'Tidur yang cukup itu bukan mager, itu recovery. 😴',
  'Kode yang bersih adalah bentuk penghormatan kepada orang yang akan membacanya.',
];

// ─── AI call helper ───────────────────────────────────────────────────────────

async function askAI(prompt: string, history: ConversationMessage[] = []): Promise<string> {
  const messages: ConversationMessage[] = [
    { role: 'assistant', content: 'You are a helpful, friendly AI assistant. Reply in the same language the user uses.' },
    ...history,
    { role: 'user', content: prompt },
  ];

  // Try OpenAI first if key available
  if (config.openaiApiKey) {
    try {
      const res = await axios.post(
        config.apis.openai,
        { model: 'gpt-3.5-turbo', messages, max_tokens: 1024 },
        { headers: { Authorization: `Bearer ${config.openaiApiKey}` }, timeout: 20000 }
      );
      return (res.data as { choices: { message: { content: string } }[] }).choices[0].message.content.trim();
    } catch {
      // fall through to free API
    }
  }

  // Fallback to paxsenix free API
  try {
    const res = await axios.get(config.apis.paxsenix, {
      params: { text: prompt },
      timeout: 25000,
    });
    const data = res.data as { ok?: boolean; message?: string; text?: string; result?: string };
    if (data.ok && data.message) return data.message.trim();
    if (data.text) return (data.text as string).trim();
    if (data.result) return (data.result as string).trim();
    return 'Maaf, tidak ada respons dari AI.';
  } catch (err) {
    throw new Error('Semua endpoint AI gagal. Coba lagi nanti.');
  }
}

// ─── Command handlers ─────────────────────────────────────────────────────────

export async function handleAi(message: Message, args: string[]): Promise<void> {
  if (!args.length) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!ai Apa itu blockchain?`')] });
    return;
  }
  const prompt = args.join(' ');
  const thinking = await message.reply('💭 Sedang berpikir...');

  try {
    const history = getHistory(message.author.id);
    const reply = await askAI(prompt, history);

    addToHistory(message.author.id, { role: 'user', content: prompt });
    addToHistory(message.author.id, { role: 'assistant', content: reply });

    const embed = makeEmbed('🤖 AI Response')
      .setDescription(truncate(reply, 4000))
      .setFooter({ text: `Ditanya oleh ${message.author.tag}` });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Terjadi kesalahan.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

export async function handleImagine(message: Message, args: string[]): Promise<void> {
  if (!args.length) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!imagine kucing lucu memakai topi`')] });
    return;
  }
  const prompt = encodeURIComponent(args.join(' '));
  const url = `${config.apis.pollinations}/${prompt}?width=1024&height=1024&nologo=true`;

  const thinking = await message.reply('🎨 Sedang generate gambar...');
  try {
    const embed = makeEmbed('🎨 AI Image Generation')
      .setDescription(`**Prompt:** ${args.join(' ')}`)
      .setImage(url)
      .setFooter({ text: 'Powered by Pollinations.ai (gratis)' });
    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal generate gambar.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

export async function handleTranslate(message: Message, args: string[]): Promise<void> {
  if (args.length < 2) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!translate en Halo dunia`')] });
    return;
  }
  const [langCode, ...rest] = args;
  const text = rest.join(' ');
  const thinking = await message.reply('🌐 Menerjemahkan...');

  try {
    const res = await axios.get(config.apis.mymemory, {
      params: { q: text, langpair: `auto|${langCode}` },
      timeout: 10000,
    });
    const data = res.data as { responseData?: { translatedText?: string }; quotaFinished?: boolean };
    const translated = data.responseData?.translatedText;
    if (!translated) throw new Error('Tidak dapat menerjemahkan teks tersebut.');

    const embed = makeEmbed('🌐 Translation')
      .addFields(
        { name: 'Teks Asli', value: truncate(text, 1024) },
        { name: `Terjemahan (${langCode.toUpperCase()})`, value: truncate(translated, 1024) }
      )
      .setFooter({ text: 'Powered by MyMemory (gratis)' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal menerjemahkan.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

export async function handleSummarize(message: Message, args: string[]): Promise<void> {
  if (!args.length) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!summarize [teks panjang...]`')] });
    return;
  }
  const text = args.join(' ');
  const thinking = await message.reply('📝 Sedang merangkum...');

  try {
    const prompt = `Rangkum teks berikut secara singkat dan jelas dalam bahasa yang sama dengan teks:\n\n${text}`;
    const summary = await askAI(prompt);

    const embed = makeEmbed('📝 Summary')
      .addFields(
        { name: 'Teks Asli', value: truncate(text.substring(0, 500) + (text.length > 500 ? '...' : ''), 1024) },
        { name: 'Ringkasan', value: truncate(summary, 1024) }
      );

    await thinking.edit({ content: '', embeds: [embed] });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Gagal merangkum.';
    await thinking.edit({ content: '', embeds: [errorEmbed(msg)] });
  }
}

export async function handleSentiment(message: Message, args: string[]): Promise<void> {
  if (!args.length) {
    await message.reply({ embeds: [errorEmbed('Contoh: `!sentiment Produk ini sangat bagus!`')] });
    return;
  }
  const text = args.join(' ').toLowerCase();

  const positiveWords = ['bagus', 'baik', 'senang', 'suka', 'cinta', 'indah', 'keren', 'mantap', 'oke', 'berhasil',
    'sukses', 'maju', 'terbaik', 'sempurna', 'hebat', 'luar biasa', 'good', 'great', 'excellent',
    'amazing', 'wonderful', 'love', 'happy', 'best', 'perfect', 'awesome', 'nice'];

  const negativeWords = ['buruk', 'jelek', 'benci', 'gagal', 'rusak', 'tidak', 'bukan', 'jahat',
    'bodoh', 'parah', 'payah', 'marah', 'sedih', 'kecewa', 'mengecewakan', 'bad', 'hate',
    'terrible', 'awful', 'horrible', 'worst', 'ugly', 'stupid', 'fail', 'sad', 'angry', 'disappointed'];

  const words = text.split(/\s+/);
  let positive = 0;
  let negative = 0;

  for (const word of words) {
    if (positiveWords.some(pw => word.includes(pw))) positive++;
    if (negativeWords.some(nw => word.includes(nw))) negative++;
  }

  let sentiment: string;
  let emoji: string;
  let color: number;

  if (positive > negative) {
    sentiment = 'POSITIF';
    emoji = '😊';
    color = 0x2ecc71;
  } else if (negative > positive) {
    sentiment = 'NEGATIF';
    emoji = '😠';
    color = 0xe74c3c;
  } else {
    sentiment = 'NETRAL';
    emoji = '😐';
    color = 0x95a5a6;
  }

  const total = positive + negative || 1;
  const posScore = Math.round((positive / total) * 100);
  const negScore = 100 - posScore;

  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`${emoji} Analisis Sentimen: ${sentiment}`)
    .addFields(
      { name: 'Teks', value: truncate(text, 500), inline: false },
      { name: '😊 Positif', value: `${positive} kata (${posScore}%)`, inline: true },
      { name: '😠 Negatif', value: `${negative} kata (${negScore}%)`, inline: true },
      { name: '📊 Hasil', value: sentiment, inline: true }
    )
    .setTimestamp();

  await message.reply({ embeds: [embed] });
}

export async function handleRoast(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first();
  const name = target ? target.displayName : args[0] || message.author.displayName;
  const roast = ROASTS[Math.floor(Math.random() * ROASTS.length)];

  const embed = makeEmbed('🔥 Roast!')
    .setDescription(`**${name}**, ${roast}`)
    .setFooter({ text: 'Ini hanya candaan ya! 😂' });

  await message.reply({ embeds: [embed] });
}

export async function handleCompliment(message: Message, args: string[]): Promise<void> {
  const target = message.mentions.users.first();
  const name = target ? target.displayName : args[0] || message.author.displayName;
  const compliment = COMPLIMENTS[Math.floor(Math.random() * COMPLIMENTS.length)];

  const embed = makeEmbed('💝 Compliment!')
    .setDescription(`**${name}**, ${compliment}`)
    .setFooter({ text: 'Semoga hari-harimu selalu menyenangkan! ✨' });

  await message.reply({ embeds: [embed] });
}

export async function handleAdvice(message: Message): Promise<void> {
  const advice = ADVICE[Math.floor(Math.random() * ADVICE.length)];

  const embed = makeEmbed('💡 Saran Hidup')
    .setDescription(`*"${advice}"*`);

  await message.reply({ embeds: [embed] });
}

export async function handleQuote(message: Message): Promise<void> {
  const thinking = await message.reply('💬 Mengambil kutipan...');
  try {
    const res = await axios.get(config.apis.quotable, { timeout: 8000 });
    const data = res.data as { content?: string; author?: string };
    const content = data.content || 'Setiap hari adalah kesempatan baru.';
    const author = data.author || 'Unknown';

    const embed = makeEmbed('💬 Quote of the Day')
      .setDescription(`*"${content}"*\n\n— **${author}**`)
      .setFooter({ text: 'Powered by Quotable.io' });

    await thinking.edit({ content: '', embeds: [embed] });
  } catch {
    const fallbackQuotes = [
      { q: 'The only way to do great work is to love what you do.', a: 'Steve Jobs' },
      { q: 'Life is what happens when you\'re busy making other plans.', a: 'John Lennon' },
      { q: 'The future belongs to those who believe in the beauty of their dreams.', a: 'Eleanor Roosevelt' },
    ];
    const q = fallbackQuotes[Math.floor(Math.random() * fallbackQuotes.length)];
    const embed = makeEmbed('💬 Quote of the Day')
      .setDescription(`*"${q.q}"*\n\n— **${q.a}**`);
    await thinking.edit({ content: '', embeds: [embed] });
  }
}

export async function handleAiChat(message: Message, args: string[]): Promise<void> {
  const sub = args[0]?.toLowerCase();
  if (sub !== 'on' && sub !== 'off') {
    await message.reply({ embeds: [errorEmbed('Contoh: `!aichat on` atau `!aichat off`')] });
    return;
  }
  const enabled = sub === 'on';
  setAiChatChannel(message.channelId, enabled);

  const embed = makeEmbed(
    enabled ? '🤖 AI Chat Mode: AKTIF' : '🔕 AI Chat Mode: NONAKTIF',
    enabled
      ? `Bot akan membalas **semua pesan** di channel ini sebagai AI.\nGunakan \`!aichat off\` untuk menonaktifkan.`
      : 'Bot tidak lagi membalas pesan di channel ini sebagai AI.'
  );
  await message.reply({ embeds: [embed] });
}

// Called from index.ts for AI chat mode messages
export async function handleAiChatMessage(message: Message): Promise<void> {
  if (!isAiChatChannel(message.channelId)) return;

  try {
    const history = getHistory(message.author.id);
    const reply = await askAI(message.content, history);

    addToHistory(message.author.id, { role: 'user', content: message.content });
    addToHistory(message.author.id, { role: 'assistant', content: reply });

    await message.reply(truncate(reply, 2000));
  } catch {
    // Silently fail in AI chat mode
  }
}
