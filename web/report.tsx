import React from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { Planner } from './Planner.tsx'
const archive = JSON.parse(document.getElementById('report-data')!.textContent!)
createRoot(document.getElementById('root')!).render(
  <main className="wrap">
    <Planner archive={archive} />
  </main>,
)
