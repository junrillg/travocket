export type Surface = 'app' | 'landing';

/** Width decides (spec goal 9); the Home Screen app and touch-first phones (even landscape) are always the app. */
export function chooseSurface({ width, standalone, coarse }: { width: number; standalone: boolean; coarse: boolean }): Surface {
  return standalone || coarse || width <= 768 ? 'app' : 'landing';
}
