import { createContext, useContext, useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '../firebase'

const AuthContext = createContext(null)

function readStoredProfile() {
  try {
    return JSON.parse(localStorage.getItem('wealthstep_user') || 'null')
  } catch {
    return null
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfileState] = useState(readStoredProfile)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    let unsubscribe = () => {}

    try {
      unsubscribe = onAuthStateChanged(auth, (nextUser) => {
        if (!active) return
        setUser(nextUser)

        if (nextUser) {
          const storedProfile = readStoredProfile() || {}
          const storedName = storedProfile.name?.trim()
          const emailName = nextUser.email?.split('@')[0]?.trim()
          const savedName =
            storedName && storedName.toLowerCase() !== emailName?.toLowerCase()
              ? storedName
              : ''
          const nextProfile = {
            ...storedProfile,
            uid: nextUser.uid,
            email: nextUser.email,
            name: savedName || nextUser.displayName || '',
            photoURL: nextUser.photoURL || storedProfile.photoURL || '',
          }

          localStorage.setItem('wealthstep_user', JSON.stringify(nextProfile))
          setProfileState(nextProfile)
        } else {
          localStorage.removeItem('wealthstep_user')
          setProfileState(null)
        }

        setLoading(false)
      })
    } catch (error) {
      console.error('Unable to initialize Firebase authentication:', error)
      setLoading(false)
    }

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  function setProfile(updates) {
    setProfileState((currentProfile) => {
      const nextProfile = { ...(currentProfile || {}), ...updates }
      localStorage.setItem('wealthstep_user', JSON.stringify(nextProfile))
      return nextProfile
    })
  }

  return (
    <AuthContext.Provider value={{ user, profile, loading, setProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }

  return context
}
