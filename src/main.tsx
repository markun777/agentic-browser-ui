import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import ComponentShowcase from './App.tsx'
import BookmarkOrganizerDemo from './components/BookmarkOrganizerDemo.tsx'

// 默认打开书签整理交互 Demo；通过 ?showcase=1 仍可查看原组件展示页。
const View = new URLSearchParams(window.location.search).has('showcase')
  ? ComponentShowcase
  : BookmarkOrganizerDemo

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <View />
  </StrictMode>,
)
