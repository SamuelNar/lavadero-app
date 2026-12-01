import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HashRouter } from 'react-router-dom'
import { APIProvider } from '@vis.gl/react-google-maps'
import App from './App'
import { GOOGLE_KEY } from './lib/supabase'
import './index.css'

const qc = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } })

const app = (
  <QueryClientProvider client={qc}>
    <HashRouter>
      <App />
    </HashRouter>
  </QueryClientProvider>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {GOOGLE_KEY ? (
      <APIProvider apiKey={GOOGLE_KEY} language="es" region="AR" libraries={['places', 'geometry', 'marker']}>
        {app}
      </APIProvider>
    ) : (
      app
    )}
  </StrictMode>,
)
