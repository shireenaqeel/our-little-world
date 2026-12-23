import { Baloo2_700Bold } from '@expo-google-fonts/baloo-2';
import { Caveat_500Medium } from '@expo-google-fonts/caveat';
import {
  Figtree_400Regular,
  Figtree_600SemiBold,
  Figtree_700Bold,
} from '@expo-google-fonts/figtree';

// Open-licence (OFL) fonts bundled with the app. Keys are the family names
// referenced by theme definitions.
export const bundledFonts = {
  Baloo2_700Bold,
  Figtree_400Regular,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Caveat_500Medium,
};

export const FONT = {
  display: 'Baloo2_700Bold',
  body: 'Figtree_400Regular',
  bodyStrong: 'Figtree_600SemiBold',
  label: 'Figtree_700Bold',
  hand: 'Caveat_500Medium',
} as const;
