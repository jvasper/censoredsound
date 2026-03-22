<template>
  <div class="login-page">
    <div class="login-card">
      <h2>Вход</h2>
      <input v-model="username" placeholder="Логин" />
      <input v-model="password" type="password" placeholder="Пароль" />
      <p v-if="error" class="error">{{ error }}</p>
      <button @click="submit">Войти</button>
      <p class="auth-switch">Нет аккаунта? <router-link to="/register">Зарегистрироваться</router-link></p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const username = ref('');
const password = ref('');
const error = ref('');
const router = useRouter();
const auth = useAuthStore();

async function submit() {
  try {
    await auth.login(username.value, password.value);
    router.push('/admin');
  } catch {
    error.value = 'Неверный логин или пароль';
  }
}
</script>
