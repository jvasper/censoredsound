<template>
  <div class="admin-layout">
    <nav class="admin-nav">
      <router-link to="/admin/artists">Артисты</router-link>
      <router-link to="/admin/albums">Альбомы</router-link>
      <router-link to="/">← На сайт</router-link>
    </nav>
    <div class="admin-content">
      <router-view />
    </div>
  </div>
</template>
