import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

export const config = {
  token: process.env.DISCORD_TOKEN || '',
  ownerId: process.env.OWNER_ID || '929300913137549363',
  prefix: process.env.PREFIX || '~',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  newsApiKey: process.env.NEWS_API_KEY || '',

  embedColor: 0xf1c40f as number,
  errorColor: 0xe74c3c as number,
  successColor: 0x2ecc71 as number,

  dataDir:          path.join(__dirname, '..', '..', 'data'),
  alertsFile:       path.join(__dirname, '..', '..', 'data', 'alerts.json'),
  portfolioFile:    path.join(__dirname, '..', '..', 'data', 'portfolio.json'),
  aiChatFile:       path.join(__dirname, '..', '..', 'data', 'aichat.json'),
  conversationFile: path.join(__dirname, '..', '..', 'data', 'conversations.json'),

  apis: {
    coingecko:    'https://api.coingecko.com/api/v3',
    paxsenix:     'https://api.paxsenix.biz.id/ai/gpt4',
    openai:       'https://api.openai.com/v1/chat/completions',
    pollinations: 'https://image.pollinations.ai/prompt',
    mymemory:     'https://api.mymemory.translated.net/get',
    bmkg:         'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json',
    covid:        'https://disease.sh/v3/covid-19/all',
    exchangeRate: 'https://open.er-api.com/v6/latest',
    wttr:         'https://wttr.in',
    quotable:     'https://api.quotable.io/random',
    gnews:        'https://gnews.io/api/v4/search',
    newsapi:      'https://newsapi.org/v2/everything',
  },
};
