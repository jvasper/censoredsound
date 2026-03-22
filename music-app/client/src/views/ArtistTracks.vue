<template>
  <div class="artist-tracks-page">
    <div class="page-header">
      <router-link :to="`/artist/${route.params.id}`">← Назад</router-link>
      <h2>Все треки{{ artist ? ` — ${artist.name}` : '' }}</h2>
      <select v-model="sort" @change="load">
        <option value="plays">По популярности</option>
        <option value="date">По дате релиза</option>
      </select>
    </div>
    <TrackItem v-for="t in tracks" :key="t.id" :track="t" @play="playTrack(t)" />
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
const tracks = ref([]);
const artist = ref(null);
const sort = ref('plays');

async function load() {
  const { data } = await api.get(`/artists/${route.params.id}/tracks`, { params: { sort: sort.value } });
  tracks.value = data;
}

async function init(id) {
  const { data } = await api.get(`/artists/${id}`);
  artist.value = data;
  await load();
}

onMounted(() => init(route.params.id));
watch(() => route.params.id, id => { if (id) init(id); });

function playTrack(track) {
  player.play(track, tracks.value);
}
</script>
