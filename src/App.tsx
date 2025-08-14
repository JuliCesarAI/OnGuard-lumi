
import React from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Especialistas from './pages/Especialistas'
import Residentes from './pages/Residentes'
import Indisponibilidades from './pages/Indisponibilidades'
import AsignacionesEspecificas from './pages/AsignacionesEspecificas'
import GenerarGuardias from './pages/GenerarGuardias'

function App() {
  return (
    <>
      <Toaster 
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: { 
            background: '#1f2937', 
            color: '#f9fafb',
            border: '1px solid #374151'
          },
          success: { 
            style: { 
              background: '#065f46',
              color: '#ecfdf5' 
            } 
          },
          error: { 
            style: { 
              background: '#991b1b',
              color: '#fef2f2' 
            } 
          }
        }}
      />
      
      <Router>
        <Layout>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/especialistas" element={<Especialistas />} />
            <Route path="/residentes" element={<Residentes />} />
            <Route path="/indisponibilidades" element={<Indisponibilidades />} />
            <Route path="/asignaciones" element={<AsignacionesEspecificas />} />
            <Route path="/generar-guardias" element={<GenerarGuardias />} />
          </Routes>
        </Layout>
      </Router>
    </>
  )
}

export default App
