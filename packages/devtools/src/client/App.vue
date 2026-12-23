<script setup lang="ts">
import { docsLink } from './macros.ts'
</script>

<template>
  <div class="h-screen w-screen flex flex-col items-center justify-center gap2">
    <img :src="`${docsLink}/logo.svg`" alt="Vue Macros" class="h-40" />
    <h1 class="text-2xl font-mono">Vue Macros is working!</h1>
    <a :href="docsLink" target="_blank">
      📜
      <span class="text-blue underline underline-offset-3">Documentation</span>
    </a>

    <span class="text-sm opacity-50">More features are coming soon!</span>
  </div>
</template>

<style>
html.dark {
  background: #000;
  color: #eee;
}
</style>
