<template>
  <div class="login-page">
    <div class="login-card">
      <h2>Регистрация</h2>
      <input v-model="username" placeholder="Придумайте логин" />
      <input v-model="password" type="password" placeholder="Пароль (мин. 6 символов)" />
      <input v-model="confirm" type="password" placeholder="Повторите пароль" />
      <p v-if="error" class="error">{{ error }}</p>
      <button @click="submit">Зарегистрироваться</button>
      <p class="auth-switch">Уже есть аккаунт? <router-link to="/login">Войти</router-link></p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const username = ref('');
const password = ref('');
const confirm = ref('');
const error = ref('');
const router = useRouter();
const auth = useAuthStore();

async function submit() {
  error.value = '';
  if (!username.value || !password.value) return (error.value = 'Заполните все поля');
  if (password.value !== confirm.value) return (error.value = 'Пароли не совпадают');
  try {
    await auth.register(username.value, password.value);
    router.push('/');
  } catch (e) {
    error.value = e.response?.data?.error || 'Ошибка регистрации';
  }
}
</script>
