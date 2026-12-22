import React from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { Lab } from './Lab.tsx'
import { ShieldCheck } from 'lucide-react'
createRoot(document.getElementById('root')!).render(
  <>
    <header>
      <div className="wrap bar">
        <div className="brand" dir="ltr">
          <span>
            <ShieldCheck />
          </span>
          ControlPilot
        </div>
        <span>בדיקה מקומית · ללא חיבור לרשת</span>
      </div>
    </header>
    <main className="wrap">
      <Lab />
    </main>
  </>,
)
