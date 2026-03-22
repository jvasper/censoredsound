<template>
  <div class="search-page">
    <h2 v-if="query" class="search-title">Результаты: «{{ query }}»</h2>

    <div v-if="loading" class="search-hint">Поиск...</div>
    <div v-else-if="query && empty" class="search-hint">Ничего не найдено</div>

    <template v-if="!empty">
      <!-- Артисты -->
      <section v-if="results.artists.length">
        <h2>Артисты</h2>
        <div class="artists-grid">
          <ArtistCard v-for="a in results.artists" :key="a.id" :artist="a" />
        </div>
      </section>

      <!-- Треки -->
      <section v-if="results.tracks.length">
        <h2>Треки</h2>
        <TrackItem
          v-for="t in results.tracks" :key="t.id" :track="t"
          @play="player.play(t, results.tracks)"
        />
      </section>

      <!-- Альбомы / EP / Синглы -->
      <section v-if="results.albums.length">
        <h2>Альбомы и релизы</h2>
        <div class="albums-grid">
          <router-link
            v-for="al in results.albums" :key="al.id"
            :to="`/album/${al.id}`" class="album-card"
          >
            <img :src="al.cover || '/placeholder.png'" />
            <div class="release-type-tag">{{ typeLabel(al.type) }}</div>
            <div class="album-card-title">{{ al.title }}</div>
            <div class="album-card-artist">{{ al.artist_name }}</div>
          </router-link>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import api from '../api';
import { usePlayerStore } from '../stores/player';
import TrackItem from '../components/TrackItem.vue';
import ArtistCard from '../components/ArtistCard.vue';

const route = useRoute();
const query = ref('');
const loading = ref(false);
const results = ref({ tracks: [], albums: [], artists: [] });

const empty = computed(() =>
  !results.value.tracks.length && !results.value.albums.length && !results.value.artists.length
);

const player = usePlayerStore();

async function doSearch(q) {
  if (!q?.trim()) { results.value = { tracks: [], albums: [], artists: [] }; return; }
  loading.value = true;
  const { data } = await api.get('/search', { params: { q } });
  results.value = data;
  loading.value = false;
}

onMounted(() => {
  query.value = route.query.q || '';
  doSearch(query.value);
});

watch(() => route.query.q, q => {
  query.value = q || '';
  doSearch(query.value);
});

function typeLabel(type) {
  return { album: 'Альбом', ep: 'EP', single: 'Сингл' }[type] || '';
}
</script>
