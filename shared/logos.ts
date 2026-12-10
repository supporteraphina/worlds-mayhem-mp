import { LogoIconId, TeamLogo } from './types.js';

export interface LogoPalette {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
}

export const LOGO_ICONS: Array<{ id: LogoIconId; label: string }> = [
  { id: 'dragon', label: 'Elder Dragon' },
  { id: 'phoenix', label: 'Phoenix' },
  { id: 'crown', label: 'Monarch' },
  { id: 'wolf', label: 'Direwolf' },
  { id: 'lion', label: 'Lionheart' },
  { id: 'blade', label: 'Hextech Blade' },
  { id: 'shield', label: 'Aegis' },
  { id: 'viper', label: 'Viper' },
  { id: 'raven', label: 'Night Raven' },
  { id: 'titan', label: 'Colossus' },
  { id: 'star', label: 'Nova Star' },
  { id: 'lightning', label: 'Stormborn' },
  { id: 'skull', label: 'Reaper' },
  { id: 'fox', label: 'Nine-Tails' },
  { id: 'bear', label: 'Volibear' },
  { id: 'trident', label: 'Tidecaller' },
];

export const LOGO_PALETTES: LogoPalette[] = [
  { id: 'hextech', name: 'Hextech Gold', primaryColor: '#1e293b', accentColor: '#c8aa6e' },
  { id: 'crimson', name: 'T1 Crimson', primaryColor: '#991b1b', accentColor: '#f87171' },
  { id: 'cyan', name: 'Damwon Cyan', primaryColor: '#0e7490', accentColor: '#38bdf8' },
  { id: 'flame', name: 'Fnatic Flame', primaryColor: '#c2410c', accentColor: '#fb923c' },
  { id: 'tiger', name: 'Gen.G Tiger', primaryColor: '#18181b', accentColor: '#facc15' },
  { id: 'emerald', name: 'Royal Jade', primaryColor: '#065f46', accentColor: '#34d399' },
  { id: 'void', name: 'Void Amethyst', primaryColor: '#581c87', accentColor: '#c084fc' },
  { id: 'cobalt', name: 'Celestial Blue', primaryColor: '#1d4ed8', accentColor: '#60a5fa' },
  { id: 'rose', name: 'Rose Quartz', primaryColor: '#9d174d', accentColor: '#f472b6' },
  { id: 'obsidian', name: 'Samurai Silver', primaryColor: '#1f2937', accentColor: '#e2e8f0' },
];

export const DEFAULT_HUMAN_LOGOS: TeamLogo[] = [
  { icon: 'dragon', primaryColor: '#0e7490', accentColor: '#38bdf8' },
  { icon: 'phoenix', primaryColor: '#991b1b', accentColor: '#f87171' },
  { icon: 'crown', primaryColor: '#18181b', accentColor: '#facc15' },
  { icon: 'wolf', primaryColor: '#581c87', accentColor: '#c084fc' },
];
