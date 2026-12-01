import fs from 'fs';
import path from 'path';
import { config } from '../config';

// Ensure data directory exists
function ensureDataDir(): void {
  if (!fs.existsSync(config.dataDir)) {
    fs.mkdirSync(config.dataDir, { recursive: true });
  }
}

function readJson<T>(filePath: string, defaultValue: T): T {
  ensureDataDir();
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2));
      return defaultValue;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

function writeJson<T>(filePath: string, data: T): void {
  ensureDataDir();
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

// ─── Alert types ──────────────────────────────────────────────────────────────

export interface Alert {
  id: string;
  userId: string;
  channelId: string;
  guildId: string;
  symbol: string;
  coinId: string;
  targetPrice: number;
  direction: 'above' | 'below';
  createdAt: number;
}

export function getAlerts(): Alert[] {
  return readJson<Alert[]>(config.alertsFile, []);
}

export function saveAlerts(alerts: Alert[]): void {
  writeJson(config.alertsFile, alerts);
}

export function addAlert(alert: Alert): void {
  const alerts = getAlerts();
  alerts.push(alert);
  saveAlerts(alerts);
}

export function removeAlert(id: string): boolean {
  const alerts = getAlerts();
  const idx = alerts.findIndex(a => a.id === id);
  if (idx === -1) return false;
  alerts.splice(idx, 1);
  saveAlerts(alerts);
  return true;
}

// ─── Portfolio types ───────────────────────────────────────────────────────────

export interface PortfolioEntry {
  coinId: string;
  symbol: string;
  amount: number;
  addedAt: number;
}

export type Portfolio = Record<string, PortfolioEntry[]>; // keyed by userId

export function getPortfolio(userId: string): PortfolioEntry[] {
  const all = readJson<Portfolio>(config.portfolioFile, {});
  return all[userId] || [];
}

export function savePortfolio(userId: string, entries: PortfolioEntry[]): void {
  const all = readJson<Portfolio>(config.portfolioFile, {});
  all[userId] = entries;
  writeJson(config.portfolioFile, all);
}

export function addPortfolioEntry(userId: string, entry: PortfolioEntry): void {
  const entries = getPortfolio(userId);
  const existing = entries.find(e => e.coinId === entry.coinId);
  if (existing) {
    existing.amount += entry.amount;
  } else {
    entries.push(entry);
  }
  savePortfolio(userId, entries);
}

// ─── AI Chat mode ─────────────────────────────────────────────────────────────

export type AiChatChannels = Record<string, boolean>; // channelId -> enabled

export function getAiChatChannels(): AiChatChannels {
  return readJson<AiChatChannels>(config.aiChatFile, {});
}

export function setAiChatChannel(channelId: string, enabled: boolean): void {
  const channels = getAiChatChannels();
  channels[channelId] = enabled;
  writeJson(config.aiChatFile, channels);
}

export function isAiChatChannel(channelId: string): boolean {
  const channels = getAiChatChannels();
  return channels[channelId] === true;
}

// ─── Conversation history ──────────────────────────────────────────────────────

export interface ConversationMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type ConversationHistory = Record<string, ConversationMessage[]>;

const MAX_HISTORY = 10;

export function getHistory(userId: string): ConversationMessage[] {
  const all = readJson<ConversationHistory>(config.conversationFile, {});
  return all[userId] || [];
}

export function addToHistory(userId: string, msg: ConversationMessage): void {
  const all = readJson<ConversationHistory>(config.conversationFile, {});
  if (!all[userId]) all[userId] = [];
  all[userId].push(msg);
  if (all[userId].length > MAX_HISTORY) {
    all[userId] = all[userId].slice(-MAX_HISTORY);
  }
  writeJson(config.conversationFile, all);
}

export function clearHistory(userId: string): void {
  const all = readJson<ConversationHistory>(config.conversationFile, {});
  delete all[userId];
  writeJson(config.conversationFile, all);
}
