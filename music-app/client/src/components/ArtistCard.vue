<template>
  <router-link :to="`/artist/${artist.id}`" class="artist-card">
    <img :src="artist.avatar || '/placeholder.png'" class="artist-avatar" />
    <div class="artist-name">
      {{ artist.name }}
      <span v-if="artist.verified" class="verified-badge" title="Верифицированный артист">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
      </span>
    </div>
  </router-link>
</template>

<script setup>
defineProps({ artist: Object });
</script>

<style scoped>
.verified-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  background: #1db954;
  color: #fff;
  border-radius: 50%;
  margin-left: 4px;
  vertical-align: middle;
  flex-shrink: 0;
}
.artist-name {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
}
</style>
