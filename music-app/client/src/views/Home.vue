<template>
  <div class="home">

    <section>
      <h2>Топ 10 треков</h2>
      <TrackItem v-for="t in popularTracks" :key="t.id" :track="t" @play="player.play(t, allPopularTracks)" />
    </section>

    <section>
      <h2>Топ альбомы</h2>
      <div class="albums-grid">
        <router-link v-for="al in topAlbums" :key="al.id" :to="`/album/${al.id}`" class="album-card">
          <img :src="al.cover || '/placeholder.png'" />
          <div class="album-card-title">{{ al.title }}</div>
          <div class="album-card-artist">
            <router-link v-if="al.artist_id_ref" :to="`/artist/${al.artist_id_ref}`" @click.stop>
              {{ al.artist_name }}
            </router-link>
          </div>
        </router-link>
      </div>
    </section>

    <section>
      <h2>Новые релизы</h2>
      <div class="albums-grid">
        <component
          v-for="al in newReleases" :key="al.type + al.id"
          :is="al.type === 'single' ? 'router-link' : 'router-link'"
          :to="al.type === 'single' ? `/single/${al.id}` : `/album/${al.id}`"
          class="album-card"
        >
          <img :src="al.cover || '/placeholder.png'" />
          <div class="release-type-tag">{{ typeLabel(al.type) }}</div>
          <div class="album-card-title">{{ al.title }}</div>
          <div class="album-card-artist">
            <router-link v-if="al.artist_id_ref" :to="`/artist/${al.artist_id_ref}`" @click.stop>
              {{ al.artist_name }}
            </router-link>
          </div>
        </component>
      </div>
    </section>

    <section>
      <h2>Популярные артисты</h2>
      <div class="artists-grid">
        <ArtistCard v-for="a in popularArtists" :key="a.id" :artist="a" />
      </div>
    </section>

  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import api from '../api';
import { usePlayerStore } from '../stores/player';
import TrackItem from '../components/TrackItem.vue';
import ArtistCard from '../components/ArtistCard.vue';

const popularTracks = ref([]);   // топ 10 для отображения
const allPopularTracks = ref([]); // все популярные для очереди
const popularArtists = ref([]);
const topAlbums = ref([]);
const newReleases = ref([]);
const player = usePlayerStore();

onMounted(async () => {
  const [t, tAll, a, al, nr] = await Promise.all([
    api.get('/tracks/popular'),
    api.get('/tracks', { params: { sort: 'plays' } }),
    api.get('/artists/popular'),
    api.get('/albums/popular'),
    api.get('/albums/new')
  ]);
  popularTracks.value = t.data;
  allPopularTracks.value = tAll.data;
  popularArtists.value = a.data;
  topAlbums.value = al.data;
  newReleases.value = nr.data;
});

function typeLabel(type) {
  return { album: 'Альбом', ep: 'EP', single: 'Сингл' }[type] || '';
}
</script>
