# 🤖 AI + Crypto/Saham Discord Bot

Bot Discord lengkap dengan fitur AI, Crypto, Saham, dan Info menggunakan TypeScript + discord.js v14.

> **Semua API yang digunakan GRATIS dan tidak wajib key!**

---

## 🚀 Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Konfigurasi .env
```bash
cp .env.example .env
```
Edit file `.env` dan isi token Discord kamu:
```env
DISCORD_TOKEN=your_bot_token_here
OWNER_ID=929300913137549363
PREFIX=!
OPENAI_API_KEY=        # Opsional - jika kosong pakai API gratis
NEWS_API_KEY=          # Opsional - jika kosong pakai HackerNews
```

### 3. Jalankan bot
```bash
# Development (dengan ts-node)
npm run dev

# Production (compile dulu)
npm run build
npm start
```

---

## 🤖 AI Commands

| Command | Deskripsi |
|---------|-----------|
| `!ai [pertanyaan]` | Chat dengan AI (GPT-4 gratis via paxsenix) |
| `!imagine [deskripsi]` | Generate gambar AI via Pollinations.ai |
| `!translate [lang] [teks]` | Translate teks (contoh: `!translate en Halo`) |
| `!summarize [teks]` | Rangkum teks panjang |
| `!sentiment [teks]` | Analisis sentimen positif/negatif/netral |
| `!roast [@user]` | Roast user secara lucu 🔥 |
| `!compliment [@user]` | Puji user 💝 |
| `!advice` | Saran hidup random |
| `!quote` | Kutipan inspiratif |
| `!aichat on/off` | Aktifkan AI auto-reply di channel ini |

### Per-Channel AI Chat Mode
Gunakan `!aichat on` untuk membuat bot membalas **semua pesan** di channel tersebut sebagai AI.
Bot menyimpan history conversation per user (max 10 pesan terakhir).

---

## 💰 Crypto Commands

| Command | Deskripsi |
|---------|-----------|
| `!crypto [symbol]` | Harga real-time + 24h change, market cap |
| `!top` | Top 10 crypto by market cap |
| `!trending` | Trending coins hari ini |
| `!compare [coin1] [coin2]` | Bandingkan 2 crypto |
| `!convert [jumlah] [dari] [ke]` | Konversi crypto/fiat |
| `!portfolio add [symbol] [jumlah]` | Tambah ke portfolio |
| `!portfolio show` | Lihat portfolio + nilai saat ini |
| `!alert set [symbol] [harga]` | Set price alert |
| `!alert list` | Lihat semua alert aktif |
| `!alert remove [id]` | Hapus alert |
| `!dominance` | Bitcoin dominance + market overview |

### Contoh
```
!crypto BTC
!convert 1 ETH USD
!portfolio add SOL 10
!alert set BTC 100000
```

---

## 📰 Info Commands

| Command | Deskripsi |
|---------|-----------|
| `!news [topik]` | Berita terbaru tentang topik |
| `!kurs [mata_uang]` | Kurs mata uang ke IDR |
| `!saham [kode]` | Harga saham (Yahoo Finance) |
| `!gempa` | Info gempa terbaru Indonesia (BMKG) |
| `!covid` | Statistik COVID-19 global |
| `!cuaca [kota]` | Cuaca + 3-day forecast |

### Contoh
```
!kurs USD
!saham BBCA.JK
!cuaca Surabaya
!news bitcoin
```

---

## ⏰ Alert System

- Alert disimpan di `data/alerts.json`
- Bot cek harga setiap **5 menit**
- Notifikasi dikirim ke channel tempat alert dibuat, atau via DM jika gagal

---

## 🔑 API yang Digunakan (Semua Gratis)

| API | Digunakan untuk | Key required? |
|-----|----------------|---------------|
| [CoinGecko](https://www.coingecko.com/en/api) | Harga crypto, trending, market data | ❌ Tidak |
| [Pollinations.ai](https://pollinations.ai) | Generate gambar AI | ❌ Tidak |
| [MyMemory](https://mymemory.translated.net) | Translate teks | ❌ Tidak |
| [wttr.in](https://wttr.in) | Data cuaca | ❌ Tidak |
| [BMKG](https://data.bmkg.go.id) | Data gempa Indonesia | ❌ Tidak |
| [disease.sh](https://disease.sh) | Statistik COVID | ❌ Tidak |
| [open.er-api.com](https://www.exchangerate-api.com) | Kurs mata uang | ❌ Tidak |
| [Quotable.io](https://quotable.io) | Kutipan inspiratif | ❌ Tidak |
| [Yahoo Finance](https://finance.yahoo.com) | Harga saham | ❌ Tidak (tidak resmi) |
| [paxsenix.biz.id](https://api.paxsenix.biz.id) | AI fallback (GPT-4 gratis) | ❌ Tidak |
| [OpenAI](https://platform.openai.com) | AI primary | ✅ Opsional |
| [NewsAPI](https://newsapi.org) | Berita | ✅ Opsional |

---

## 📁 Struktur File

```
ai-crypto-bot/
├── src/
│   ├── index.ts           # Entry point, command router
│   ├── config.ts          # Konfigurasi & konstanta
│   ├── commands/
│   │   ├── ai.ts          # AI commands
│   │   ├── crypto.ts      # Crypto commands + alert checker
│   │   └── info.ts        # Info commands
│   └── utils/
│       ├── db.ts          # JSON file storage
│       └── format.ts      # Helper formatting
├── data/                  # Auto-created, menyimpan alerts/portfolio
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

---

## ⚙️ Bot Permissions yang Dibutuhkan

- Read Messages / View Channels
- Send Messages
- Embed Links
- Attach Files
- Read Message History
- Send Messages in Threads
- Use Application Commands

---

## 📝 Notes

- Bot menggunakan `!` sebagai prefix default (bisa diubah di `.env`)
- Data portfolio dan alert tersimpan di folder `data/` sebagai JSON
- Tanpa OPENAI_API_KEY, bot menggunakan [paxsenix.biz.id](https://api.paxsenix.biz.id) sebagai fallback AI gratis
- Conversation history per user tersimpan (max 10 pesan)
