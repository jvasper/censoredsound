<template>
  <div class="artist-page" v-if="artist">
    <div class="artist-header">
      <img :src="artist.avatar || '/placeholder.png'" class="artist-big-avatar" />
      <div class="artist-header-info">
        <h1>
          {{ artist.name }}
          <span v-if="artist.verified" class="verified-badge" title="Верифицированный артист">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
          </span>
        </h1>
        <div class="artist-stats">
          <span>{{ formatPlays(artist.total_plays) }} прослушиваний</span>
          <span class="stat-sep">·</span>
          <span>{{ formatPlays(artist.monthly_plays) }} за месяц</span>
        </div>
      </div>
    </div>

    <section>
      <div class="section-header">
        <h2>Топ треки</h2>
        <router-link :to="`/artist/${artist.id}/tracks`">Посмотреть все</router-link>
      </div>
      <TrackItem v-for="t in topTracks" :key="t.id" :track="t" @play="playTrack(t)" />
    </section>

    <section v-if="albums.length">
      <h2>Альбомы</h2>
      <div class="albums-grid">
        <router-link v-for="al in albums" :key="al.id" :to="`/album/${al.id}`" class="album-card">
          <img :src="al.cover || '/placeholder.png'" />
          <div class="album-card-title">{{ al.title }}</div>
          <div v-if="al.album_artists?.length" class="album-card-artist">
            <template v-for="(a, i) in al.album_artists" :key="a.id">
              <router-link :to="`/artist/${a.id}`" @click.stop>{{ a.name }}</router-link>
              <span v-if="i < al.album_artists.length - 1">, </span>
            </template>
          </div>
        </router-link>
      </div>
    </section>

    <section v-if="eps.length">
      <h2>EP</h2>
      <div class="albums-grid">
        <router-link v-for="ep in eps" :key="ep.id" :to="`/album/${ep.id}`" class="album-card">
          <img :src="ep.cover || '/placeholder.png'" />
          <div class="album-card-title">{{ ep.title }}</div>
          <div v-if="ep.album_artists?.length" class="album-card-artist">
            <template v-for="(a, i) in ep.album_artists" :key="a.id">
              <router-link :to="`/artist/${a.id}`" @click.stop>{{ a.name }}</router-link>
              <span v-if="i < ep.album_artists.length - 1">, </span>
            </template>
          </div>
        </router-link>
      </div>
    </section>

    <section v-if="singles.length">
      <h2>Синглы</h2>
      <div class="albums-grid">
        <router-link v-for="s in singles" :key="s.id" :to="`/single/${s.id}`" class="album-card">
          <img :src="s.cover || '/placeholder.png'" />
          <div class="album-card-title">{{ s.title }}</div>
        </router-link>
      </div>
    </section>

    <!-- Участие в альбомах -->
    <section v-if="featAlbums.length || featEps.length">
      <h2>Участие в альбомах</h2>
      <div class="albums-grid">
        <router-link
          v-for="al in [...featAlbums, ...featEps]" :key="al.id"
          :to="`/album/${al.id}`" class="album-card"
        >
          <img :src="al.cover || '/placeholder.png'" />
          <div class="album-card-title">{{ al.title }}</div>
          <div class="release-type-tag">{{ al.type === 'ep' ? 'EP' : 'Альбом' }}</div>
          <div v-if="al.album_artists?.length" class="album-card-artist">
            <template v-for="(a, i) in al.album_artists" :key="a.id">
              <router-link :to="`/artist/${a.id}`" @click.stop>{{ a.name }}</router-link>
              <span v-if="i < al.album_artists.length - 1">, </span>
            </template>
          </div>
        </router-link>
      </div>
    </section>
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
const artist = ref(null);
const topTracks = ref([]);      // топ 10 для отображения
const allTracks = ref([]);      // все треки артиста для очереди
const albums = ref([]);
const eps = ref([]);
const singles = ref([]);
const featAlbums = ref([]);
const featEps = ref([]);

async function load(id) {
  artist.value = null;
  const [a, t, tAll, al] = await Promise.all([
    api.get(`/artists/${id}`),
    api.get(`/artists/${id}/tracks`, { params: { limit: 10 } }),
    api.get(`/artists/${id}/tracks`, { params: { sort: 'plays' } }),
    api.get(`/artists/${id}/albums`)
  ]);
  artist.value = a.data;
  topTracks.value = t.data;
  allTracks.value = tAll.data;
  albums.value = al.data.albums;
  eps.value = al.data.eps;
  singles.value = al.data.singles;
  featAlbums.value = al.data.feat_albums || [];
  featEps.value = al.data.feat_eps || [];
}

onMounted(() => load(route.params.id));
watch(() => route.params.id, id => { if (id) load(id); });

function playTrack(track) {
  player.play(track, allTracks.value);
}

function formatPlays(n) {
  if (!n) return '0';
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + ' млн';
  if (n >= 1_000) return (n / 1_000).toFixed(1) + ' тыс';
  return n.toString();
}
</script>

<style scoped>
h1 {
  display: flex;
  align-items: center;
  gap: 8px;
}
.verified-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: #1db954;
  color: #fff;
  border-radius: 50%;
  flex-shrink: 0;
}
</style>
