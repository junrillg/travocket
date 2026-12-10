export type Surface = 'app' | 'landing';

/** Width alone decides (spec goal 9); the Home Screen app is always the app. */
export function chooseSurface({ width, standalone }: { width: number; standalone: boolean }): Surface {
  return standalone || width <= 768 ? 'app' : 'landing';
}
