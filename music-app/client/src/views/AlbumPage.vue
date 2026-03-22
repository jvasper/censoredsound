<template>
  <div class="album-page" v-if="album">
    <div class="album-header">
      <img :src="album.cover || '/placeholder.png'" class="album-big-cover" />
      <div class="album-header-info">
        <div class="album-type-label">{{ typeLabel }}</div>
        <h1>{{ album.title }}</h1>
        <div class="album-meta">
          <span>{{ album.tracks?.length || 0 }} треков</span>
          <span class="stat-sep">·</span>
          <span>{{ formatPlays(album.total_plays) }} прослушиваний</span>
        </div>
        <button class="play-all-btn" @click="playAll" v-if="album.tracks?.length">▶ Слушать</button>
      </div>
    </div>

    <div class="album-tracks">
      <TrackItem
        v-for="t in album.tracks"
        :key="t.id"
        :track="t"
        @play="player.play(t, album.tracks)"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import api from '../api';
import { usePlayerStore } from '../stores/player';
import TrackItem from '../components/TrackItem.vue';

const route = useRoute();
const player = usePlayerStore();
const album = ref(null);

const typeLabel = computed(() => {
  const map = { album: 'Альбом', ep: 'EP', single: 'Сингл' };
  return map[album.value?.type] || '';
});

async function load(id) {
  album.value = null;
  const { data } = await api.get(`/albums/${id}`);
  album.value = data;
}

onMounted(() => load(route.params.id));
watch(() => route.params.id, id => { if (id) load(id); });

function playAll() {
  if (album.value?.tracks?.length) player.play(album.value.tracks[0], album.value.tracks);
}

function formatPlays(n) {
  if (!n) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + ' млн';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + ' тыс';
  return n.toString();
}
</script>
