<template>
  <div class="album-page" v-if="track">
    <div class="album-header">
      <img :src="track.cover || '/placeholder.png'" class="album-big-cover" />
      <div class="album-header-info">
        <div class="album-type-label">Сингл</div>
        <h1>{{ track.title }}</h1>
        <div class="album-meta">
          <template v-for="(a, i) in track.artists" :key="a.id">
            <router-link :to="`/artist/${a.id}`">{{ a.name }}</router-link>
            <span v-if="i < track.artists.length - 1">, </span>
          </template>
        </div>
        <div class="album-meta">
          <span>{{ formatPlays(track.plays) }} прослушиваний</span>
        </div>
        <button class="play-all-btn" @click="player.play(track, [track])">▶ Слушать</button>
      </div>
    </div>

    <div class="album-tracks">
      <TrackItem :track="track" @play="player.play(track, [track])" />
    </div>

    <div v-if="track.lyrics" class="single-lyrics">
      <h3>Текст песни</h3>
      <pre class="lyrics-body">{{ track.lyrics }}</pre>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import api from '../api';
import { usePlayerStore } from '../stores/player';
import TrackItem from '../components/TrackItem.vue';

const route = useRoute();
const player = usePlayerStore();
const track = ref(null);

async function load(id) {
  track.value = null;
  const { data } = await api.get(`/tracks/${id}`);
  track.value = data;
}

onMounted(() => load(route.params.id));
watch(() => route.params.id, id => { if (id) load(id); });

function formatPlays(n) {
  if (!n) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + ' млн';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + ' тыс';
  return n.toString();
}
</script>
