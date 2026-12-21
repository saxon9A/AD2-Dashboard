import '@fontsource-variable/inter'
import '@fontsource-variable/inter-tight'
import 'leaflet/dist/leaflet.css'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { FournisseurDonnees } from './lib/donnees'
import './styles.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <FournisseurDonnees>
        <App />
      </FournisseurDonnees>
    </BrowserRouter>
  </React.StrictMode>,
)
