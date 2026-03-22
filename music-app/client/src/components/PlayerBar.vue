<template>
  <div class="player-bar">
    <!-- Левая часть: обложка + инфо -->
    <div class="player-left">
      <div class="player-cover-wrap">
        <img :src="track.cover || '/placeholder.png'" class="player-cover" :class="{ spinning: player.isPlaying }" />
      </div>
      <div class="player-track-info">
        <router-link v-if="trackLink" :to="trackLink" class="player-title player-title-link">{{ track.title }}</router-link>
        <div v-else class="player-title">{{ track.title }}</div>
        <div class="player-artists">
          <template v-for="(a, i) in track.artists" :key="a.id">
            <router-link :to="`/artist/${a.id}`">{{ a.name }}</router-link>
            <span v-if="i < track.artists.length - 1">, </span>
          </template>
        </div>
      </div>
      <button class="icon-btn lyrics-btn" @click="player.showLyrics = !player.showLyrics" :class="{ active: player.showLyrics }" title="Текст песни">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H6l-2 2V4h16v12z"/></svg>
      </button>
    </div>

    <!-- Центр: контролы + прогресс -->
    <div class="player-center">
      <div class="player-controls">
        <button class="icon-btn" @click="player.prev()" title="Предыдущий">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>
        </button>
        <button class="play-pause-btn" @click="player.togglePlay()">
          <svg v-if="!player.isPlaying" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          <svg v-else width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
        </button>
        <button class="icon-btn" @click="player.next()" title="Следующий">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zm2-8.14 5.5 3.89L8 15.86V9.86zM16 6h2v12h-2z"/></svg>
        </button>
      </div>
      <div class="player-progress">
        <span class="time">{{ fmt(player.currentTime) }}</span>
        <input
          type="range"
          class="player-range"
          :min="0"
          :max="player.duration || 100"
          step="0.1"
          :value="player.currentTime"
          :style="progressStyle"
          @input="player.seek(+$event.target.value)"
        />
        <span class="time">{{ fmt(player.duration) }}</span>
      </div>
    </div>

    <!-- Правая часть: громкость -->
    <div class="player-right">
      <!-- Режим автопрослушивания -->
      <div class="autoplay-wrap">
        <button class="icon-btn autoplay-btn" @click="cycleAutoplay" :title="autoplayLabel">
          <!-- loop -->
          <svg v-if="player.autoplay === 'loop'" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>
          <!-- artist shuffle -->
          <svg v-else-if="player.autoplay === 'artist_shuffle'" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/></svg>
          <!-- popular shuffle -->
          <svg v-else-if="player.autoplay === 'popular_shuffle'" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/></svg>
          <!-- popular order -->
          <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 18h6v-2H3v2zM3 6v2h18V6H3zm0 7h12v-2H3v2z"/></svg>
        </button>
        <span class="autoplay-label">{{ autoplayLabel }}</span>
      </div>

      <button class="icon-btn vol-icon" @click="toggleMute">
        <svg v-if="player.volume === 0" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06A8.99 8.99 0 0 0 17.73 18l1.73 1.73L21 18.46 4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>
        <svg v-else-if="player.volume < 0.5" width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18.5 12A4.5 4.5 0 0 0 16 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/></svg>
        <svg v-else width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>
      </button>
      <input
        type="range"
        class="player-range volume-range"
        min="0"
        max="1"
        step="0.01"
        :value="player.volume"
        :style="volumeStyle"
        @input="player.setVolume(+$event.target.value)"
      />
    </div>

    <!-- Панель текста -->
    <transition name="lyrics-slide">
      <div v-if="player.showLyrics" class="lyrics-panel">
        <div class="lyrics-header">
          <span>{{ track.title }}</span>
          <button class="icon-btn" @click="player.showLyrics = false">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
          </button>
        </div>
        <pre class="lyrics-text">{{ track.lyrics || 'Текст недоступен' }}</pre>
      </div>
    </transition>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { usePlayerStore } from '../stores/player';

const player = usePlayerStore();
const track = computed(() => player.currentTrack);
const prevVolume = ref(1);

const trackLink = computed(() => {
  const t = track.value;
  if (!t?.album_id) return null;
  if (t.release_type === 'single') return `/single/${t.id}`;
  return `/album/${t.album_id}`;
});

// Градиент для прогресс-бара: заполненная часть — акцент, остаток — серый
const progressStyle = computed(() => {
  const pct = player.duration ? Math.min((player.currentTime / player.duration) * 100, 100) : 0;
  return { background: `linear-gradient(to right, #1db954 ${pct}%, rgba(255,255,255,0.15) ${pct}%)` };
});

const volumeStyle = computed(() => {
  const pct = player.volume * 100;
  return { background: `linear-gradient(to right, #1db954 ${pct}%, rgba(255,255,255,0.15) ${pct}%)` };
});

const AUTOPLAY_MODES = [
  { key: 'loop',            label: 'По порядку (повтор)' },
  { key: 'artist_shuffle',  label: 'Артист (рандом)' },
  { key: 'popular_shuffle', label: 'Популярные (рандом)' },
  { key: 'popular_order',   label: 'Популярные (по порядку)' },
];

const autoplayLabel = computed(() =>
  AUTOPLAY_MODES.find(m => m.key === player.autoplay)?.label || ''
);

function cycleAutoplay() {
  const idx = AUTOPLAY_MODES.findIndex(m => m.key === player.autoplay);
  const next = AUTOPLAY_MODES[(idx + 1) % AUTOPLAY_MODES.length];
  player.setAutoplay(next.key);
}

function toggleMute() {
  if (player.volume > 0) { prevVolume.value = player.volume; player.setVolume(0); }
  else player.setVolume(prevVolume.value || 1);
}

function fmt(s) {
  if (!s || isNaN(s)) return '0:00';
  const m = Math.floor(s / 60), sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}
</script>
