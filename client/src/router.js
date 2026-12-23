import { createRouter, createWebHistory } from 'vue-router'
import BlankSheet from './components/BlankSheet.vue'
import NoteSheet from './components/NoteSheet.vue'

// The open note is part of the address, so refresh, back and shared links all work.
export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: BlankSheet },
    { path: '/new', name: 'new', component: NoteSheet },
    { path: '/notes/:id', name: 'note', component: NoteSheet, props: true },
    { path: '/:anything(.*)*', redirect: '/' },
  ],
})
