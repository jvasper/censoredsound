<template>
  <div class="track-item" :class="{ active: isActive }" @click="$emit('play', track)">
    <img :src="track.cover || '/placeholder.png'" class="track-cover" />
    <div class="track-info">
      <router-link v-if="trackLink" :to="trackLink" class="track-title" @click.stop>{{ track.title }}</router-link>
      <div v-else class="track-title">{{ track.title }}</div>
      <div class="track-artists">
        <template v-for="(a, i) in track.artists" :key="a.id">
          <router-link :to="`/artist/${a.id}`" @click.stop>{{ a.name }}</router-link>
          <span v-if="i < track.artists.length - 1">, </span>
        </template>
      </div>
    </div>
    <div class="track-plays">{{ track.plays }} ▶</div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { usePlayerStore } from '../stores/player';
const props = defineProps({ track: Object });
defineEmits(['play']);
const player = usePlayerStore();
const isActive = computed(() => player.currentTrack?.id === props.track.id);
const trackLink = computed(() => {
  const t = props.track;
  if (!t.album_id) return null;
  if (t.release_type === 'single') return `/single/${t.id}`;
  return `/album/${t.album_id}`;
});
</script>
