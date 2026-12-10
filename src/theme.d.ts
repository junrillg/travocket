// Set by public/theme.js (loaded in <head> before the app).
export type ThemeChoice = 'system' | 'light' | 'dark';
declare global {
  interface Window {
    travocketTheme?: { get(): ThemeChoice; set(choice: ThemeChoice): void };
  }
}
