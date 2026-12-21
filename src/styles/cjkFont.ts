// The Chinese font's stylesheet has ~100 @font-face rules (one per subset of
// characters). Loaded after first paint instead of blocking it; until it
// arrives, Chinese text uses the system's own Chinese font.
import '@fontsource/noto-serif-sc/500.css';
