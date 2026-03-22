import { defineStore } from 'pinia';
import api from '../api';

// autoplay modes:
// 'loop'            — повтор текущего плейлиста по кругу
// 'artist_shuffle'  — после конца очереди: треки артиста в рандоме
// 'popular_shuffle' — после конца очереди: популярные площадки в рандоме
// 'popular_order'   — после конца очереди: популярные площадки по порядку

function loadState() {
  try { return JSON.parse(localStorage.getItem('playerState') || 'null'); }
  catch { return null; }
}

function saveState(track, queue, currentTime) {
  localStorage.setItem('playerState', JSON.stringify({ track, queue, currentTime }));
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const saved = loadState();

export const usePlayerStore = defineStore('player', {
  state: () => ({
    currentTrack: saved?.track || null,
    queue: saved?.queue || [],
    isPlaying: false,
    currentTime: saved?.currentTime || 0,
    duration: 0,
    showLyrics: false,
    volume: parseFloat(localStorage.getItem('volume') ?? '1'),
    audio: null,
    restored: false,
    autoplay: localStorage.getItem('autoplay') || 'loop', // режим автопрослушивания
  }),

  actions: {
    setAutoplay(mode) {
      this.autoplay = mode;
      localStorage.setItem('autoplay', mode);
    },

    // Общая логика перехода вперёд с учётом режима автопрослушивания
    async _goNext(isAuto = false) {
      const store = this;
      const idx = store.queue.findIndex(t => t.id === store.currentTrack?.id);
      const isLast = idx >= store.queue.length - 1;
      const mode = store.autoplay;

      if (!isLast) {
        store.play(store.queue[idx + 1], store.queue);
        return;
      }

      // Конец очереди — применяем режим
      if (mode === 'loop') {
        store.play(store.queue[0], store.queue);
        return;
      }

      if (mode === 'artist_shuffle') {
        const artistId = store.currentTrack?.artists?.[0]?.id;
        if (artistId) {
          try {
            const { data } = await api.get(`/artists/${artistId}/tracks`);
            if (data.length) { const s = shuffle(data); store.play(s[0], s); return; }
          } catch (_) {}
        }
        store.play(store.queue[0], store.queue);
        return;
      }

      if (mode === 'popular_shuffle') {
        try {
          const { data } = await api.get('/tracks', { params: { sort: 'plays' } });
          if (data.length) { const s = shuffle(data); store.play(s[0], s); return; }
        } catch (_) {}
        store.play(store.queue[0], store.queue);
        return;
      }

      if (mode === 'popular_order') {
        try {
          const { data } = await api.get('/tracks', { params: { sort: 'plays' } });
          if (data.length) { store.play(data[0], data); return; }
        } catch (_) {}
        store.play(store.queue[0], store.queue);
        return;
      }

      store.play(store.queue[0], store.queue);
    },

    _attachListeners() {
      this.audio.addEventListener('timeupdate', () => {
        this.currentTime = this.audio?.currentTime || 0;
        this.duration = this.audio?.duration || 0;
        saveState(this.currentTrack, this.queue, this.currentTime);
      });
      const store = this;
      this.audio.addEventListener('ended', function() {
        store._goNext(true);
      }, { once: true });
    },

    restore() {
      if (this.restored || !this.currentTrack) return;
      this.restored = true;
      const track = this.currentTrack;
      const savedTime = this.currentTime;
      this.audio = new Audio(track.file_path);
      this.audio.volume = this.volume;
      this.audio.addEventListener('loadedmetadata', () => {
        this.audio.currentTime = savedTime;
        this.currentTime = savedTime;
        this.duration = this.audio.duration || 0;
      }, { once: true });
      this._attachListeners();
    },

    play(track, queue = []) {
      if (this.audio) {
        this.audio.pause();
        this.audio.src = '';
        this.audio = null;
      }
      this.currentTrack = track;
      this.queue = queue.length ? queue : [track];
      this.isPlaying = false;
      this.showLyrics = false;
      this.currentTime = 0;
      this.duration = 0;
      this.restored = true;
      this.audio = new Audio(track.file_path);
      this.audio.volume = this.volume;
      this.audio.addEventListener('canplay', () => {
        this.audio.play().then(() => { this.isPlaying = true; }).catch(() => {});
      }, { once: true });
      api.post(`/tracks/${track.id}/play`).catch(() => {});
      this._attachListeners();
    },

    togglePlay() {
      if (!this.audio) {
        this.restore();
        if (!this.audio) return;
        this.audio.addEventListener('canplay', () => {
          this.audio.play().then(() => { this.isPlaying = true; }).catch(() => {});
        }, { once: true });
        return;
      }
      if (this.isPlaying) { this.audio.pause(); this.isPlaying = false; }
      else { this.audio.play().then(() => { this.isPlaying = true; }).catch(() => {}); }
    },

    setVolume(val) {
      this.volume = val;
      if (this.audio) this.audio.volume = val;
      localStorage.setItem('volume', val);
    },

    seek(time) {
      if (this.audio) { this.audio.currentTime = time; this.currentTime = time; }
    },

    async next() {
      await this._goNext(false);
    },

    prev() {
      const idx = this.queue.findIndex(t => t.id === this.currentTrack?.id);
      const prevIdx = idx > 0 ? idx - 1 : this.queue.length - 1;
      this.play(this.queue[prevIdx], this.queue);
    }
  }
});
