import { Client } from '../types';

export interface GradientPreset {
  id: string;
  name: string;
  classes: string; // Tailwind class string for background gradient
  text: string;    // Tailwind class for text color
}

export const PRESET_GRADIENTS: GradientPreset[] = [
  { id: 'sunset', name: 'Sunset Glow', classes: 'from-amber-500 to-rose-500', text: 'text-white' },
  { id: 'ocean', name: 'Ocean Wave', classes: 'from-blue-600 to-cyan-500', text: 'text-white' },
  { id: 'forest', name: 'Neon Forest', classes: 'from-emerald-500 to-teal-700', text: 'text-white' },
  { id: 'plum', name: 'Royal Plum', classes: 'from-purple-600 to-pink-500', text: 'text-white' },
  { id: 'indigo', name: 'Electric Indigo', classes: 'from-indigo-600 to-violet-500', text: 'text-white' },
  { id: 'coral', name: 'Coral Sand', classes: 'from-orange-400 to-red-500', text: 'text-white' },
  { id: 'cosmic', name: 'Cosmic Dust', classes: 'from-fuchsia-600 to-purple-800', text: 'text-white' },
  { id: 'mint', name: 'Fresh Mint', classes: 'from-green-400 to-emerald-600', text: 'text-white font-semibold' },
];

/**
 * Returns a GradientPreset for a given client.
 * If client.gradient matches one of our preset IDs or classes, use it.
 * Otherwise, fall back to a deterministic hash of the client's ID and initials.
 */
export function getClientGradient(client: Client | { id: string; initials: string; gradient?: string }): GradientPreset {
  if (client.gradient) {
    const foundById = PRESET_GRADIENTS.find(g => g.id === client.gradient);
    if (foundById) return foundById;
    
    const foundByClasses = PRESET_GRADIENTS.find(g => g.classes === client.gradient);
    if (foundByClasses) return foundByClasses;
    
    // If it's a raw class string, construct a custom preset on the fly
    return {
      id: 'custom',
      name: 'Custom Gradient',
      classes: client.gradient,
      text: 'text-white',
    };
  }

  // Deterministic fallback hash based on client fields
  const hashString = client.id + client.initials;
  let hash = 0;
  for (let i = 0; i < hashString.length; i++) {
    hash = hashString.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % PRESET_GRADIENTS.length;
  return PRESET_GRADIENTS[index];
}
