import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const root = createRoot(document.getElementById('root'))
const requiredFirebaseSettings = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
]
const missingSettings = requiredFirebaseSettings.filter((key) => {
  const value = import.meta.env[key]
  return !value || value.startsWith('your-')
})

function StartupMessage({ title, children }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fc] px-5 py-10 text-[#252a4a]">
      <section role="alert" className="w-full max-w-xl rounded-2xl border border-[#e3e7f2] bg-white p-7 shadow-[0_12px_40px_rgba(42,49,86,0.1)] sm:p-9">
        <p className="text-sm font-extrabold tracking-tight"><span className="text-[#263261]">wealth</span><span className="text-[#526cff]">step</span></p>
        <h1 className="mt-8 text-xl font-bold">{title}</h1>
        <div className="mt-3 text-sm leading-6 text-[#596383]">{children}</div>
      </section>
    </main>
  )
}

if (missingSettings.length) {
  root.render(
    <StartupMessage title="The app needs its Firebase settings">
      <p>Netlify did not provide these build environment variables:</p>
      <ul className="mt-3 list-inside list-disc font-mono text-xs">
        {missingSettings.map((setting) => <li key={setting}>{setting}</li>)}
      </ul>
      <p className="mt-4">Add them in Netlify under <strong>Site configuration → Environment variables</strong>, then trigger a new deploy.</p>
    </StartupMessage>,
  )
} else {
  import('./App.jsx')
    .then(({ default: App }) => {
      root.render(<StrictMode><App /></StrictMode>)
    })
    .catch((error) => {
      console.error('Unable to start Wealthstep:', error)
      root.render(
        <StartupMessage title="Wealthstep could not start">
          <p>Refresh the page and try again. If it still does not load, check the Netlify deploy logs and browser console.</p>
        </StartupMessage>,
      )
    })
}
