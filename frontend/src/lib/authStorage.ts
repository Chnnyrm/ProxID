/**
 * IndexedDB token storage for ProxID background workers.
 * Pure ASCII only.
 *
 * Why IndexedDB instead of localStorage?
 * Service Workers execute in a ServiceWorkerGlobalScope off the main browser thread.
 * The W3C Web Storage specification (localStorage and sessionStorage) is entirely
 * synchronous and blocking, and is therefore strictly prohibited in Service Worker contexts.
 * IndexedDB is asynchronous, non-blocking, and accessible to both Window and ServiceWorker scopes.
 */

const DB_NAME = 'proxid_auth'
const DB_VERSION = 1
const STORE_NAME = 'auth'
const TOKEN_KEY = 'session_token'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported in this environment'))
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result)
    req.onerror = () => reject(req.error)
  })
}

export async function setStoredAuthToken(token: string): Promise<void> {
  if (!token) return
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.put(token, TOKEN_KEY)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch (err) {
    console.warn('Failed to store session token in IndexedDB:', err)
  }
}

export async function getStoredAuthToken(): Promise<string | null> {
  try {
    const db = await openDB()
    return await new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(TOKEN_KEY)
      req.onsuccess = () => resolve((req.result as string) || null)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

export async function clearStoredAuthToken(): Promise<void> {
  try {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const req = store.delete(TOKEN_KEY)
      req.onsuccess = () => resolve()
      req.onerror = () => reject(req.error)
    })
  } catch {
    // Ignore cleanup error
  }
}
