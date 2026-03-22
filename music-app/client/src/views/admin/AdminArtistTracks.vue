<template>
  <div>
    <div class="admin-header">
      <router-link to="/admin/artists">← Назад</router-link>
      <h2>{{ artist?.name }}</h2>
      <button @click="openCreateTrack()">+ Добавить трек</button>
    </div>

    <!-- Вкладки -->
    <div class="admin-tabs">
      <button :class="{ active: tab === 'tracks' }" @click="tab = 'tracks'">Треки</button>
      <button :class="{ active: tab === 'albums' }" @click="tab = 'albums'">Альбомы</button>
      <button :class="{ active: tab === 'eps' }" @click="tab = 'eps'">EP</button>
      <button :class="{ active: tab === 'singles' }" @click="tab = 'singles'">Синглы</button>
    </div>

    <!-- Треки -->
    <div v-if="tab === 'tracks'">
      <div v-for="t in tracks" :key="t.id" class="admin-track-row">
        <img :src="t.cover || '/placeholder.png'" class="admin-cover" />
        <div class="track-meta">
          <div>{{ t.title }}</div>
          <div class="track-artists-small">{{ t.artists?.map(a => a.name).join(', ') }}</div>
          <div class="track-release-info">
            <span class="release-badge" :class="t.release_type">{{ releaseLabel(t.release_type) }}</span>
            <span v-if="t.album_title" class="album-ref">{{ t.album_title }}</span>
          </div>
        </div>
        <button @click="openEditTrack(t)">Редактировать</button>
        <button class="btn-danger" @click="deleteTrack(t)">Удалить</button>
      </div>
    </div>

    <!-- Альбомы -->
    <div v-if="tab === 'albums'">
      <button class="mb-12" @click="openCreateAlbum('album')">+ Новый альбом</button>
      <div v-for="al in albumsList" :key="al.id" class="admin-album-row">
        <img :src="al.cover || '/placeholder.png'" class="admin-cover" />
        <div class="track-meta">
          <div>{{ al.title }}</div>
          <div class="track-artists-small">
            {{ al.album_artists?.map(a => a.name).join(', ') || '—' }} · {{ al.trackCount }} треков
          </div>
        </div>
        <button @click="openBulkAdd(al)">+ Треки</button>
        <button @click="openAlbumTracks(al)">Треки</button>
        <button @click="openEditAlbum(al)">Редактировать</button>
        <button class="btn-danger" @click="deleteAlbum(al)">Удалить</button>
      </div>
    </div>

    <!-- EP -->
    <div v-if="tab === 'eps'">
      <button class="mb-12" @click="openCreateAlbum('ep')">+ Новый EP</button>
      <div v-for="ep in epsList" :key="ep.id" class="admin-album-row">
        <img :src="ep.cover || '/placeholder.png'" class="admin-cover" />
        <div class="track-meta">
          <div>{{ ep.title }}</div>
          <div class="track-artists-small">
            {{ ep.album_artists?.map(a => a.name).join(', ') || '—' }} · {{ ep.trackCount }} треков
          </div>
        </div>
        <button @click="openBulkAdd(ep)">+ Треки</button>
        <button @click="openAlbumTracks(ep)">Треки</button>
        <button @click="openEditAlbum(ep)">Редактировать</button>
        <button class="btn-danger" @click="deleteAlbum(ep)">Удалить</button>
      </div>
    </div>

    <!-- Синглы -->
    <div v-if="tab === 'singles'">
      <div v-for="t in singles" :key="t.id" class="admin-track-row">
        <img :src="t.cover || '/placeholder.png'" class="admin-cover" />
        <div class="track-meta">
          <div>{{ t.title }}</div>
          <div class="track-artists-small">{{ t.artists?.map(a => a.name).join(', ') }}</div>
        </div>
        <button @click="openEditTrack(t)">Редактировать</button>
        <button class="btn-danger" @click="deleteTrack(t)">Удалить</button>
      </div>
    </div>

    <!-- Треки альбома (раскрытый список) -->
    <div v-if="expandedAlbum" class="album-tracks-panel">
      <div class="album-tracks-header">
        <strong>{{ expandedAlbum.title }}</strong>
        <button @click="expandedAlbum = null">✕</button>
      </div>
      <div v-for="t in expandedAlbumTracks" :key="t.id" class="admin-track-row">
        <img :src="t.cover || '/placeholder.png'" class="admin-cover" />
        <div class="track-meta">
          <div>{{ t.title }}</div>
          <div class="track-artists-small">{{ t.artists?.map(a => a.name).join(', ') }}</div>
        </div>
        <button @click="openEditTrack(t)">Редактировать</button>
        <button class="btn-danger" @click="deleteTrack(t)">Удалить</button>
      </div>
    </div>

    <!-- Модалка трека -->
    <div v-if="trackModal" class="modal-overlay" @click.self="trackModal = false">
      <div class="modal modal-large">
        <h3>{{ editingTrack ? 'Редактировать трек' : 'Новый трек' }}</h3>
        <input v-model="trackForm.title" placeholder="Название трека" />
        <label>Аудио файл: <input type="file" accept="audio/*" @change="trackForm.audioFile = $event.target.files[0]" /></label>
        <label>Обложка: <input type="file" accept="image/*" @change="trackForm.coverFile = $event.target.files[0]" /></label>
        <textarea v-model="trackForm.lyrics" placeholder="Текст песни (необязательно)" rows="4"></textarea>
        <div style="display:flex;gap:8px;align-items:center;margin-top:-8px">
          <button
            type="button"
            class="btn-outline btn-sm"
            @click="fetchLyrics"
            :disabled="fetchingLyrics || !editingTrack"
          >{{ fetchingLyrics ? 'Поиск...' : '🎵 Найти текст на Genius' }}</button>
          <span v-if="lyricsMsg" style="font-size:12px;color:var(--text2)">{{ lyricsMsg }}</span>
        </div>
        <div class="form-group">
          <label>Тип релиза:</label>
          <select v-model="trackForm.release_type">
            <option value="single">Сингл</option>
            <option value="album">Альбом</option>
            <option value="ep">EP</option>
          </select>
        </div>
        <div v-if="trackForm.release_type !== 'single'" class="form-group">
          <label>Альбом / EP:</label>
          <select v-model="trackForm.album_id">
            <option value="">— Новый —</option>
            <option v-for="al in filteredAlbums" :key="al.id" :value="al.id">{{ al.title }}</option>
          </select>
          <div v-if="!trackForm.album_id" class="new-album-form">
            <input v-model="newAlbum.title" placeholder="Название альбома/EP" />
            <label>Обложка: <input type="file" accept="image/*" @change="newAlbum.coverFile = $event.target.files[0]" /></label>
          </div>
        </div>
        <div class="form-group">
          <label>Артисты:</label>
          <ArtistSearch v-model="trackForm.artist_ids" :artists="allArtists" />
        </div>
        <div class="modal-actions">
          <button @click="saveTrack">Сохранить</button>
          <button @click="trackModal = false">Отмена</button>
        </div>
      </div>
    </div>

    <!-- Модалка альбома -->
    <div v-if="albumModal" class="modal-overlay" @click.self="albumModal = false">
      <div class="modal">
        <h3>{{ editingAlbum ? 'Редактировать' : 'Новый' }} {{ albumForm.type === 'ep' ? 'EP' : 'Альбом' }}</h3>
        <input v-model="albumForm.title" placeholder="Название" />
        <label>Обложка: <input type="file" accept="image/*" @change="albumForm.coverFile = $event.target.files[0]" /></label>
        <div class="form-group">
          <label>Авторы:</label>
          <ArtistSearch v-model="albumForm.artist_ids" :artists="allArtists" />
        </div>
        <div v-if="editingAlbum?.cover" class="apply-cover-row">
          <img :src="editingAlbum.cover" class="apply-cover-thumb" />
          <div>
            <div style="font-size:13px;margin-bottom:6px;color:var(--text2)">Применить обложку альбома ко всем трекам</div>
            <button type="button" class="btn-outline btn-sm" @click="applyCoverToTracks" :disabled="applyingCover">
              {{ applyingCover ? 'Применяется...' : '🖼 Применить ко всем трекам' }}
            </button>
            <span v-if="applyCoverMsg" style="font-size:12px;color:var(--accent);margin-left:8px">{{ applyCoverMsg }}</span>
          </div>
        </div>
        <div class="modal-actions">
          <button @click="saveAlbum">Сохранить</button>
          <button @click="albumModal = false">Отмена</button>
        </div>
      </div>
    </div>

    <!-- Модалка массового добавления треков -->
    <div v-if="bulkModal" class="modal-overlay" @click.self="bulkModal = false">
      <div class="modal modal-bulk">
        <h3>Добавить треки в «{{ bulkAlbum?.title }}»</h3>

        <!-- Зона drag & drop -->
        <div
          class="bulk-dropzone"
          :class="{ 'bulk-dropzone--over': isDragging }"
          @dragover.prevent="isDragging = true"
          @dragleave.prevent="isDragging = false"
          @drop.prevent="onDrop"
          @click="$refs.bulkFileInput.click()"
        >
          <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor" style="opacity:.4"><path d="M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM14 13v4h-4v-4H7l5-5 5 5h-3z"/></svg>
          <span>Перетащите MP3 файлы сюда или нажмите для выбора</span>
          <input ref="bulkFileInput" type="file" accept="audio/*" multiple hidden @change="onFilePick" />
        </div>

        <div v-if="bulkRows.length" class="bulk-table-wrap">
          <table class="bulk-table">
            <thead>
              <tr>
                <th style="width:28px"></th>
                <th>#</th>
                <th>Файл</th>
                <th>Название *</th>
                <th>Обложка</th>
                <th>Артисты</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="(row, i) in bulkRows" :key="row._id"
                :draggable="dragIndex === i"
                :class="{ 'bulk-row--dragging': dragIndex === i, 'bulk-row--over': dropIndex === i && dragIndex !== i }"
                @dragstart.self="onRowDragStart(i)"
                @dragover.prevent="onRowDragOver(i)"
                @drop.prevent="onRowDrop(i)"
                @dragend="onRowDragEnd"
              >
                <td
                  class="bulk-drag-handle"
                  title="Перетащить"
                  @mousedown="dragIndex = i"
                  @mouseup="dragIndex === i && (dragIndex = -1)"
                >⠿</td>
                <td class="bulk-num">{{ i + 1 }}</td>
                <td class="bulk-filename" :title="row.audioFile.name">{{ row.audioFile.name }}</td>
                <td><input v-model="row.title" placeholder="Название" class="bulk-input" /></td>
                <td>
                  <label class="file-pick sm" :class="{ filled: row.coverFile }">
                    {{ row.coverFile ? '✓' : '+ Фото' }}
                    <input type="file" accept="image/*" @change="row.coverFile = $event.target.files[0]" hidden />
                  </label>
                </td>
                <td class="bulk-artists-cell">
                  <ArtistSearch v-model="row.artist_ids" :artists="allArtists" />
                </td>
                <td><button class="btn-danger btn-sm" @click="bulkRows.splice(i, 1)">✕</button></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="bulk-footer">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
            <span class="bulk-count">{{ bulkRows.length ? `${bulkRows.length} трек(ов)` : '' }}</span>
            <button v-if="bulkRows.length > 1" class="btn-outline btn-sm" @click="bulkRows.reverse()" title="Перевернуть порядок">⇅ Перевернуть</button>
            <label v-if="bulkAlbum?.cover" class="bulk-cover-check">
              <input type="checkbox" v-model="bulkApplyCover" />
              <img :src="bulkAlbum.cover" class="bulk-cover-mini" />
              Применить обложку альбома ко всем трекам
            </label>
          </div>
          <div class="modal-actions">
            <button @click="saveBulk" :disabled="bulkSaving || !bulkRows.length">
              {{ bulkSaving ? 'Сохранение...' : 'Сохранить все' }}
            </button>
            <button @click="bulkModal = false">Отмена</button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import ArtistSearch from '../../components/ArtistSearch.vue';
import { useRoute } from 'vue-router';
import { ref, computed, onMounted } from 'vue';
import api from '../../api';

const route = useRoute();
const tab = ref('tracks');
const artist = ref(null);
const tracks = ref([]);
const singles = ref([]);
const albumsList = ref([]);
const epsList = ref([]);
const allArtists = ref([]);
const allAlbums = ref([]); // для селекта в форме трека

const trackModal = ref(false);
const editingTrack = ref(null);
const trackForm = ref({ title: '', lyrics: '', release_type: 'single', album_id: '', artist_ids: [], audioFile: null, coverFile: null });
const newAlbum = ref({ title: '', coverFile: null });

const albumModal = ref(false);
const editingAlbum = ref(null);
const albumForm = ref({ title: '', type: 'album', coverFile: null, artist_ids: [] });

const expandedAlbum = ref(null);
const expandedAlbumTracks = ref([]);

const filteredAlbums = computed(() =>
  allAlbums.value.filter(a => a.type === trackForm.value.release_type)
);

async function load() {
  const id = route.params.id;
  const [ar, tr, al, arts] = await Promise.all([
    api.get(`/artists/${id}`),
    api.get(`/artists/${id}/tracks`),
    api.get(`/artists/${id}/albums`),
    api.get('/artists')
  ]);
  artist.value = ar.data;
  tracks.value = tr.data;
  singles.value = al.data.singles || [];
  allArtists.value = arts.data;

  // Подсчёт треков для альбомов
  const countMap = {};
  tr.data.forEach(t => { if (t.album_id) countMap[t.album_id] = (countMap[t.album_id] || 0) + 1; });

  albumsList.value = (al.data.albums || []).map(a => ({ ...a, trackCount: countMap[a.id] || 0 }));
  epsList.value = (al.data.eps || []).map(a => ({ ...a, trackCount: countMap[a.id] || 0 }));
  allAlbums.value = [...(al.data.albums || []), ...(al.data.eps || [])];
}

onMounted(load);

// --- Треки ---
function openCreateTrack() {
  editingTrack.value = null;
  trackForm.value = { title: '', lyrics: '', release_type: 'single', album_id: '', artist_ids: [parseInt(route.params.id)], audioFile: null, coverFile: null };
  newAlbum.value = { title: '', coverFile: null };
  trackModal.value = true;
}

function openEditTrack(t) {
  editingTrack.value = t;
  trackForm.value = {
    title: t.title, lyrics: t.lyrics || '', release_type: t.release_type || 'single',
    album_id: t.album_id || '', artist_ids: t.artists?.map(a => a.id) || [],
    audioFile: null, coverFile: null
  };
  newAlbum.value = { title: '', coverFile: null };
  trackModal.value = true;
}

async function saveTrack() {
  let albumId = trackForm.value.album_id;
  if (trackForm.value.release_type !== 'single' && !albumId && newAlbum.value.title) {
    const fd = new FormData();
    fd.append('title', newAlbum.value.title);
    fd.append('type', trackForm.value.release_type);
    fd.append('artist_id', route.params.id);
    if (newAlbum.value.coverFile) fd.append('cover', newAlbum.value.coverFile);
    const { data } = await api.post('/albums', fd);
    albumId = data.id;
  }
  const fd = new FormData();
  fd.append('title', trackForm.value.title);
  fd.append('lyrics', trackForm.value.lyrics);
  fd.append('release_type', trackForm.value.release_type);
  if (albumId) fd.append('album_id', albumId);
  trackForm.value.artist_ids.forEach(id => fd.append('artist_ids', id));
  if (trackForm.value.audioFile) fd.append('file', trackForm.value.audioFile);
  if (trackForm.value.coverFile) fd.append('cover', trackForm.value.coverFile);

  if (editingTrack.value) await api.put(`/tracks/${editingTrack.value.id}`, fd);
  else await api.post('/tracks', fd);

  trackModal.value = false;
  await load();
  if (expandedAlbum.value) await openAlbumTracks(expandedAlbum.value);
}

async function deleteTrack(t) {
  if (!confirm(`Удалить трек "${t.title}"?`)) return;
  await api.delete(`/tracks/${t.id}`);
  await load();
  if (expandedAlbum.value) await openAlbumTracks(expandedAlbum.value);
}

// --- Альбомы ---
function openCreateAlbum(type) {
  editingAlbum.value = null;
  albumForm.value = { title: '', type, coverFile: null, artist_ids: [parseInt(route.params.id)] };
  albumModal.value = true;
}

function openEditAlbum(al) {
  editingAlbum.value = al;
  albumForm.value = { title: al.title, type: al.type, coverFile: null, artist_ids: al.album_artists?.map(a => a.id) || [parseInt(route.params.id)] };
  albumModal.value = true;
}

const applyingCover = ref(false);
const applyCoverMsg = ref('');

async function applyCoverToTracks() {
  if (!editingAlbum.value) return;
  applyingCover.value = true;
  applyCoverMsg.value = '';
  try {
    const { data } = await api.post(`/albums/${editingAlbum.value.id}/apply-cover`);
    applyCoverMsg.value = `✓ Обновлено ${data.updated} треков`;
    await load();
    if (expandedAlbum.value?.id === editingAlbum.value.id) await openAlbumTracks(expandedAlbum.value);
  } catch (e) {
    applyCoverMsg.value = e.response?.data?.error || 'Ошибка';
  } finally {
    applyingCover.value = false;
  }
}

async function saveAlbum() {
  const fd = new FormData();
  fd.append('title', albumForm.value.title);
  fd.append('type', albumForm.value.type);
  fd.append('artist_id', route.params.id);
  albumForm.value.artist_ids.forEach(id => fd.append('artist_ids', id));
  if (albumForm.value.coverFile) fd.append('cover', albumForm.value.coverFile);
  if (editingAlbum.value) await api.put(`/albums/${editingAlbum.value.id}`, fd);
  else await api.post('/albums', fd);
  albumModal.value = false;
  await load();
}

async function deleteAlbum(al) {
  if (!confirm(`Удалить "${al.title}" и все его треки?`)) return;
  await api.delete(`/albums/${al.id}`);
  if (expandedAlbum.value?.id === al.id) expandedAlbum.value = null;
  await load();
}

async function openAlbumTracks(al) {
  expandedAlbum.value = al;
  const { data } = await api.get(`/albums/${al.id}`);
  expandedAlbumTracks.value = data.tracks || [];
}

function releaseLabel(type) {
  return { single: 'Сингл', album: 'Альбом', ep: 'EP' }[type] || type;
}

const fetchingLyrics = ref(false);
const lyricsMsg = ref('');

async function fetchLyrics() {
  if (!editingTrack.value) return;
  fetchingLyrics.value = true;
  lyricsMsg.value = '';
  try {
    const { data } = await api.get(`/tracks/${editingTrack.value.id}/fetch-lyrics`);
    trackForm.value.lyrics = data.lyrics;
    lyricsMsg.value = '✓ Текст найден';
  } catch (e) {
    lyricsMsg.value = e.response?.data?.error || 'Ошибка';
  } finally {
    fetchingLyrics.value = false;
  }
}
const bulkModal = ref(false);
const bulkAlbum = ref(null);
const bulkRows = ref([]);
const bulkSaving = ref(false);
const bulkApplyCover = ref(false);
const isDragging = ref(false);

// drag-to-reorder
const dragIndex = ref(-1);
const dropIndex = ref(-1);
let _rowId = 0;

function makeBulkRow(file) {
  return {
    _id: ++_rowId,
    audioFile: file,
    title: file.name.replace(/\.[^.]+$/, ''),
    coverFile: null,
    artist_ids: [parseInt(route.params.id)]
  };
}

function onRowDragStart(i) { dragIndex.value = i; }
function onRowDragOver(i) { dropIndex.value = i; }
function onRowDrop(i) {
  if (dragIndex.value === -1 || dragIndex.value === i) return;
  const rows = [...bulkRows.value];
  const [moved] = rows.splice(dragIndex.value, 1);
  rows.splice(i, 0, moved);
  bulkRows.value = rows;
  dragIndex.value = -1;
  dropIndex.value = -1;
}
function onRowDragEnd() { dragIndex.value = -1; dropIndex.value = -1; }

function addFilesToBulk(files) {
  const audioFiles = Array.from(files).filter(f => f.type.startsWith('audio') || f.name.match(/\.(mp3|flac|wav|ogg|aac|m4a)$/i));
  audioFiles.forEach(f => bulkRows.value.push(makeBulkRow(f)));
}

function onDrop(e) {
  isDragging.value = false;
  addFilesToBulk(e.dataTransfer.files);
}

function onFilePick(e) {
  addFilesToBulk(e.target.files);
  e.target.value = '';
}

function openBulkAdd(al) {
  bulkAlbum.value = al;
  bulkRows.value = [];
  bulkApplyCover.value = !!al.cover; // по умолчанию включено если обложка есть
  bulkModal.value = true;
}

async function saveBulk() {
  const validRows = bulkRows.value.filter(r => r.audioFile && r.title.trim());
  if (!validRows.length) return alert('Нет треков для сохранения');
  bulkSaving.value = true;
  try {
    for (const row of validRows) {
      const fd = new FormData();
      fd.append('title', row.title.trim());
      fd.append('release_type', bulkAlbum.value.type === 'ep' ? 'ep' : 'album');
      fd.append('album_id', bulkAlbum.value.id);
      fd.append('file', row.audioFile);
      if (row.coverFile) fd.append('cover', row.coverFile);
      row.artist_ids.forEach(id => fd.append('artist_ids', id));
      await api.post('/tracks', fd);
    }
    // Применяем обложку альбома ко всем трекам если выбрано
    if (bulkApplyCover.value && bulkAlbum.value.cover) {
      await api.post(`/albums/${bulkAlbum.value.id}/apply-cover`);
    }
    bulkModal.value = false;
    await load();
  } finally {
    bulkSaving.value = false;
  }
}
</script>

<style scoped>
.apply-cover-row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px;
  background: var(--bg3);
  border-radius: 8px;
}
.apply-cover-thumb {
  width: 56px;
  height: 56px;
  border-radius: 6px;
  object-fit: cover;
  flex-shrink: 0;
}
.bulk-cover-check {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text2);
  cursor: pointer;
  user-select: none;
}
.bulk-cover-check input[type="checkbox"] {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  accent-color: var(--accent);
  cursor: pointer;
}
.bulk-cover-mini {
  width: 28px;
  height: 28px;
  border-radius: 4px;
  object-fit: cover;
  flex-shrink: 0;
}
</style>
