<template>
  <div class="artist-search">
    <!-- Выбранные артисты -->
    <div class="selected-artists" v-if="selected.length">
      <span v-for="a in selected" :key="a.id" class="artist-tag">
        {{ a.name }}
        <button @click="remove(a.id)">✕</button>
      </span>
    </div>

    <!-- Инпут поиска -->
    <div class="search-input-wrap">
      <input
        v-model="query"
        @input="onInput"
        @focus="onInput"
        @blur="onBlur"
        placeholder="Поиск артиста..."
        autocomplete="off"
      />
      <div v-if="showDropdown && filtered.length" class="artist-dropdown">
        <div
          v-for="a in filtered"
          :key="a.id"
          class="artist-option"
          @mousedown.prevent="add(a)"
        >
          <img :src="a.avatar || '/placeholder.png'" class="option-avatar" />
          {{ a.name }}
        </div>
      </div>
      <div v-else-if="showDropdown && query.length > 0 && !filtered.length" class="artist-dropdown">
        <div class="artist-option no-result">Не найдено</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue';

const props = defineProps({
  modelValue: { type: Array, default: () => [] }, // массив id
  artists: { type: Array, default: () => [] }      // все артисты
});
const emit = defineEmits(['update:modelValue']);

const query = ref('');
const showDropdown = ref(false);

const selected = computed(() =>
  props.modelValue.map(id => props.artists.find(a => a.id === parseInt(id))).filter(Boolean)
);

const filtered = computed(() => {
  const q = query.value.toLowerCase().trim();
  if (!q) return [];
  const selectedIds = props.modelValue.map(id => parseInt(id));
  return props.artists.filter(a =>
    a.name.toLowerCase().includes(q) && !selectedIds.includes(a.id)
  ).slice(0, 8);
});

function onInput() {
  showDropdown.value = true;
}

function onBlur() {
  setTimeout(() => { showDropdown.value = false; }, 150);
}

function add(artist) {
  const selectedIds = props.modelValue.map(id => parseInt(id));
  if (!selectedIds.includes(artist.id)) {
    emit('update:modelValue', [...props.modelValue, artist.id]);
  }
  query.value = '';
  showDropdown.value = false;
}

function remove(id) {
  emit('update:modelValue', props.modelValue.filter(v => parseInt(v) !== parseInt(id)));
}
</script>
