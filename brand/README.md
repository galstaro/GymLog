# GymLog brand

The mark is a dumbbell whose bar is a check mark: "lift logged".

| File | Use |
|---|---|
| `gymlog-mark.svg` | The mark alone, `currentColor`. Use on any background. |
| `gymlog-icon.svg` / `.png` | App icon: green `#2EDB72`, mark `#0D100F` at 70% width. Full-bleed square, no transparency (App Store). Also fits the PWA maskable safe zone. |
| `gymlog-icon-foreground.svg` / `.png` | Android adaptive-icon foreground (transparent). Background is solid `#2EDB72`. |
| `splash.png` | 2732×2732 splash source: icon + wordmark on `#0D100F`. |

Wordmark: "GymLog" in Barlow Condensed Bold Italic (`src/components/Logo.jsx`).

## Regenerating native icons and splash
```bash
mkdir -p assets
cp brand/gymlog-icon.png assets/icon-only.png
cp brand/gymlog-icon-foreground.png assets/icon-foreground.png
cp brand/splash.png assets/splash.png && cp brand/splash.png assets/splash-dark.png
# icon-background.png: a solid #2EDB72 1024×1024 square
npx capacitor-assets generate --iconBackgroundColor '#2edb72' --splashBackgroundColor '#0d100f'
```
