<template>
  <div>
    <div class="admin-header">
      <h2>Альбомы и EP</h2>
    </div>

    <!-- Фильтр -->
    <div style="display:flex;gap:8px;margin-bottom:16px;align-items:center">
      <input v-model="search" placeholder="Поиск по названию..." style="max-width:260px" />
      <select v-model="typeFilter" style="width:auto">
        <option value="">Все типы</option>
        <option value="album">Альбомы</option>
        <option value="ep">EP</option>
      </select>
    </div>

    <div v-for="al in filtered" :key="al.id" class="admin-album-row">
      <img :src="al.cover || '/placeholder.png'" class="admin-cover" />
      <div class="track-meta">
        <div>{{ al.title }}</div>
        <div class="track-artists-small">
          <span class="release-badge" :class="al.type">{{ al.type === 'ep' ? 'EP' : 'Альбом' }}</span>
          &nbsp;{{ al.album_artists?.map(a => a.name).join(', ') || 'Без авторов' }}
        </div>
      </div>
      <button @click="openEdit(al)">Редактировать авторов</button>
    </div>

    <div v-if="!filtered.length" style="color:var(--text2);margin-top:20px">Ничего не найдено</div>

    <!-- Модалка редактирования авторов -->
    <div v-if="modal" class="modal-overlay" @click.self="modal = false">
      <div class="modal modal-large">
        <h3>{{ editing?.title }}</h3>
        <div class="form-group">
          <label>Название:</label>
          <input v-model="form.title" />
        </div>
        <div class="form-group">
          <label>Обложка: <input type="file" accept="image/*" @change="form.coverFile = $event.target.files[0]" /></label>
        </div>
        <div class="form-group">
          <label>Авторы альбома:</label>
          <ArtistSearch v-model="form.artist_ids" :artists="allArtists" />
        </div>
        <div class="modal-actions">
          <button @click="save">Сохранить</button>
          <button @click="modal = false">Отмена</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import api from '../../api';
import ArtistSearch from '../../components/ArtistSearch.vue';

const albums = ref([]);
const allArtists = ref([]);
const search = ref('');
const typeFilter = ref('');
const modal = ref(false);
const editing = ref(null);
const form = ref({ title: '', coverFile: null, artist_ids: [] });

const filtered = computed(() =>
  albums.value.filter(al => {
    const matchType = !typeFilter.value || al.type === typeFilter.value;
    const matchSearch = !search.value || al.title.toLowerCase().includes(search.value.toLowerCase());
    return matchType && matchSearch;
  })
);

async function load() {
  const [alRes, artRes] = await Promise.all([
    api.get('/albums/all'),
    api.get('/artists')
  ]);
  albums.value = alRes.data;
  allArtists.value = artRes.data;
}

onMounted(load);

function openEdit(al) {
  editing.value = al;
  form.value = {
    title: al.title,
    coverFile: null,
    artist_ids: al.album_artists?.map(a => a.id) || []
  };
  modal.value = true;
}

async function save() {
  const fd = new FormData();
  fd.append('title', form.value.title);
  form.value.artist_ids.forEach(id => fd.append('artist_ids', id));
  if (form.value.coverFile) fd.append('cover', form.value.coverFile);
  await api.put(`/albums/${editing.value.id}`, fd);
  modal.value = false;
  await load();
}
</script>
