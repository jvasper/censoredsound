<template>
  <div>
    <div class="admin-header">
      <h2>Артисты</h2>
      <button @click="openCreate">+ Добавить артиста</button>
    </div>

    <div class="artists-list">
      <div v-for="a in artists" :key="a.id" class="admin-artist-row">
        <img :src="a.avatar || '/placeholder.png'" class="admin-avatar" />
        <span class="artist-name-cell">
          {{ a.name }}
          <span v-if="a.verified" class="verified-badge" title="Верифицирован">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
          </span>
        </span>
        <div class="row-actions">
          <button @click="openEdit(a)">Редактировать</button>
          <router-link :to="`/admin/artists/${a.id}`">Треки</router-link>
        </div>
      </div>
    </div>

    <!-- Модалка создания/редактирования артиста -->
    <div v-if="modal" class="modal-overlay" @click.self="modal = false">
      <div class="modal">
        <h3>{{ editing ? 'Редактировать' : 'Новый артист' }}</h3>
        <input v-model="form.name" placeholder="Имя артиста" />
        <label>Аватарка: <input type="file" accept="image/*" @change="form.avatarFile = $event.target.files[0]" /></label>

        <div v-if="editing" class="verified-toggle" @click="form.verified = !form.verified" :class="{ active: form.verified }">
          <div class="verified-toggle-icon">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>
          </div>
          <span>{{ form.verified ? 'Верифицированный артист' : 'Дать галочку верификации' }}</span>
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
import { ref, onMounted } from 'vue';
import api from '../../api';

const artists = ref([]);
const modal = ref(false);
const editing = ref(null);
const form = ref({ name: '', avatarFile: null, verified: false });

onMounted(load);

async function load() {
  const { data } = await api.get('/artists');
  artists.value = data;
}

function openCreate() {
  editing.value = null;
  form.value = { name: '', avatarFile: null, verified: false };
  modal.value = true;
}

function openEdit(a) {
  editing.value = a;
  form.value = { name: a.name, avatarFile: null, verified: !!a.verified };
  modal.value = true;
}

async function save() {
  const fd = new FormData();
  fd.append('name', form.value.name);
  if (form.value.avatarFile) fd.append('avatar', form.value.avatarFile);
  if (editing.value) {
    await api.put(`/artists/${editing.value.id}`, fd);
    // verified отдельным запросом если изменилось
    if (!!form.value.verified !== !!editing.value.verified) {
      await api.patch(`/artists/${editing.value.id}/verified`, { value: form.value.verified ? 1 : 0 });
    }
  } else {
    await api.post('/artists', fd);
  }
  modal.value = false;
  await load();
}
</script>

<style scoped>
.artist-name-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
}
.verified-badge {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  width: 17px;
  height: 17px;
  color: #fff;
  border-radius: 50%;
  flex-shrink: 0;
}
.verified-toggle {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.15);
  cursor: pointer;
  color: rgba(255,255,255,0.5);
  transition: all 0.2s;
  user-select: none;
}
.verified-toggle.active {
  border-color: #1db954;
  color: #1db954;
}
.verified-toggle-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid currentColor;
  flex-shrink: 0;
  transition: background 0.2s;
}
.verified-toggle.active .verified-toggle-icon {
  background: #1db954;
  border-color: #1db954;
  color: #fff;
}
</style>
