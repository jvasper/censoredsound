<template>
  <div class="app">
    <nav class="sidebar">
      <div class="logo">censored</div>
      <div class="nav-history">
        <button class="nav-btn" @click="router.go(-1)" title="Назад">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
        </button>
        <button class="nav-btn" @click="router.go(1)" title="Вперёд">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4l-1.41 1.41L16.17 11H4v2h12.17l-5.58 5.59L12 20l8-8z"/></svg>
        </button>
      </div>
      <div class="sidebar-search">
        <input
          v-model="searchQuery"
          placeholder="🔍 Поиск..."
          @keydown.enter="goSearch"
        />
      </div>
      <router-link to="/">Главная</router-link>
      <router-link v-if="auth.isAdmin" to="/admin">Админка</router-link>
      <div class="spacer"></div>
      <template v-if="!auth.isLoggedIn">
        <router-link to="/login">Войти</router-link>
        <router-link to="/register" style="margin-bottom: 90px;">Регистрация</router-link>
      </template>
      <template v-else>
        <div class="sidebar-user">👤 {{ auth.user?.username }}</div>
        <button @click="auth.logout(); $router.push('/')" style="margin-bottom: 90px;">Выйти</button>
      </template>
    </nav>
    <main class="content">
      <router-view />
    </main>
    <PlayerBar v-if="player.currentTrack" />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue';

import { useRouter } from 'vue-router';
import { useAuthStore } from './stores/auth';
import { usePlayerStore } from './stores/player';
import PlayerBar from './components/PlayerBar.vue';

const auth = useAuthStore();
const player = usePlayerStore();
const router = useRouter();
const searchQuery = ref('');

onMounted(() => {
  player.restore();
});

function goSearch() {
  const q = searchQuery.value.trim();
  if (!q) return;
  router.push({ path: '/search', query: { q } });
  searchQuery.value = '';
}
</script>
