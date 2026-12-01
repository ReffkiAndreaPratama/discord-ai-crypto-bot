import { EmbedBuilder } from 'discord.js';
import { config } from '../config';

export function makeEmbed(title: string, description?: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(config.embedColor)
    .setTitle(title)
    .setTimestamp();
  if (description) embed.setDescription(description);
  return embed;
}

export function errorEmbed(message: string): EmbedBuilder {
  return new EmbedBuilder()
    .setColor(config.errorColor)
    .setTitle('❌ Error')
    .setDescription(message)
    .setTimestamp();
}

export function successEmbed(title: string, description?: string): EmbedBuilder {
  const embed = new EmbedBuilder()
    .setColor(config.successColor)
    .setTitle(`✅ ${title}`)
    .setTimestamp();
  if (description) embed.setDescription(description);
  return embed;
}

export function formatNumber(n: number, decimals = 2): string {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(2) + 'B';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(2) + 'M';
  if (n >= 1_000) return (n / 1_000).toFixed(2) + 'K';
  return n.toFixed(decimals);
}

export function formatPrice(n: number): string {
  if (n >= 1) return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (n >= 0.01) return '$' + n.toFixed(4);
  return '$' + n.toFixed(8);
}

export function formatPct(n: number): string {
  const sign = n >= 0 ? '▲' : '▼';
  const emoji = n >= 0 ? '🟢' : '🔴';
  return `${emoji} ${sign} ${Math.abs(n).toFixed(2)}%`;
}

export function truncate(text: string, max = 2000): string {
  if (text.length <= max) return text;
  return text.slice(0, max - 3) + '...';
}

export function generateId(): string {
  return Math.random().toString(36).substring(2, 9).toUpperCase();
}

export function progressBar(value: number, max: number, length = 10): string {
  const filled = Math.round((value / max) * length);
  const empty = length - filled;
  return '█'.repeat(filled) + '░'.repeat(empty);
}
