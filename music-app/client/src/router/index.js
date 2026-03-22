import { createRouter, createWebHistory, createWebHashHistory } from 'vue-router';

// В Electron (file://) нужен hash history, в браузере — web history
const isElectron = typeof window !== 'undefined' && window.navigator.userAgent.includes('Electron');
const history = isElectron ? createWebHashHistory() : createWebHistory();
import Home from '../views/Home.vue';
import ArtistPage from '../views/ArtistPage.vue';
import ArtistTracks from '../views/ArtistTracks.vue';
import Login from '../views/Login.vue';
import Admin from '../views/admin/Admin.vue';
import AdminArtists from '../views/admin/AdminArtists.vue';
import AdminArtistTracks from '../views/admin/AdminArtistTracks.vue';
import AdminAlbums from '../views/admin/AdminAlbums.vue';
import Register from '../views/Register.vue';
import AlbumPage from '../views/AlbumPage.vue';
import Search from '../views/Search.vue';
import SinglePage from '../views/SinglePage.vue';

const routes = [
  { path: '/', component: Home },
  { path: '/search', component: Search },
  { path: '/artist/:id', component: ArtistPage },
  { path: '/artist/:id/tracks', component: ArtistTracks },
  { path: '/album/:id', component: AlbumPage },
  { path: '/single/:id', component: SinglePage },
  { path: '/login', component: Login },
  { path: '/register', component: Register },
  {
    path: '/admin',
    component: Admin,
    meta: { requiresAdmin: true },
    children: [
      { path: '', redirect: '/admin/artists' },
      { path: 'artists', component: AdminArtists },
      { path: 'artists/:id', component: AdminArtistTracks },
      { path: 'albums', component: AdminAlbums }
    ]
  }
];

const router = createRouter({ history, routes });

router.beforeEach((to) => {
  if (to.meta.requiresAdmin) {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (!user || user.role !== 'admin') return '/login';
  }
});

export default router;
