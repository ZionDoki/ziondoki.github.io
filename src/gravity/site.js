import { start } from './home.js';
import { archive } from './archive.js';
import { effects, readPreferences, savePreferences } from './effects.js';
import { wireTheme } from './theme.js';
import { listen, leavePage } from './lifecycle.js';
import { bindSound } from './sound-ui.js';
import { score } from './score.js';

let selected = 0;

function mount() {
  const home = document.getElementById('gravity-home');
  let changeScene;
  if (home) {
    const landing = start(home, {
      state: { ...readPreferences(), index: selected },
      onChange(state) {
        savePreferences(state);
        if (selected === state.index) return;
        selected = state.index;
        changeScene?.(selected);
      },
    });
    effects();
    listen(window, 'pageshow', (e) => {
      if (e.persisted) landing.restore(readPreferences());
    });
  } else {
    archive();
  }
  wireTheme();
  changeScene = bindSound(home, selected);
}

// Carry the existing language, paper color and motion settings into the new
// document before the view transition takes its second snapshot.
document.addEventListener('astro:before-swap', (event) => {
  const next = event.newDocument.documentElement;
  const current = document.documentElement;
  const requested = event.to.searchParams.get('theme');
  const theme = ['light', 'dark'].includes(requested) ? requested : current.dataset.theme;
  next.dataset.theme = theme;
  next.lang = current.lang;
  next.toggleAttribute('data-still', current.hasAttribute('data-still'));
  event.newDocument.querySelector('meta[name="theme-color"]').content =
    theme === 'light' ? '#ffffff' : '#000000';
  if (requested === theme) {
    try {
      localStorage.setItem('ziang-theme', theme);
    } catch {}
  }
  score.cue('route');
  leavePage();
});
document.addEventListener('astro:after-swap', mount);
mount();
