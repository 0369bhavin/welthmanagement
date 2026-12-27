import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { readBillingDemo, readBillingMessages } from '../../utils/billingDemo'
import useDialogAccessibility from '../../hooks/useDialogAccessibility'

const pageSize = 10
const inboxTabs = ['All', 'News', 'Promotions', 'New']

export default function BillingInbox() {
  const { profile } = useAuth()
  const localInbox = useMemo(() => readLocalInbox(profile), [profile])
  const [syncedInbox, setSyncedInbox] = useState(null)
  const [activeTab, setActiveTab] = useState('All')
  const [query, setQuery] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const [openMessageId, setOpenMessageId] = useState('')
  const [mailboxState, setMailboxState] = useState(() => readMailboxState(profile))
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [pendingDeleteIds, setPendingDeleteIds] = useState([])
  const deleteDialogRef = useRef(null)
  const closeDeleteDialog = () => setPendingDeleteIds([])
  useDialogAccessibility(pendingDeleteIds.length > 0, closeDeleteDialog, deleteDialogRef)

  useEffect(() => {
    setMailboxState(readMailboxState(profile))
    setOpenMessageId('')
  }, [profile?.uid])

  useEffect(() => {
    let active = true
    if (!profile?.uid) return undefined

    readBillingMessages(profile)
      .then((messages) => {
        if (active) setSyncedInbox({ profileUid: profile.uid, messages, error: '', syncError: '' })
      })
      .catch((error) => {
        console.error('Unable to sync billing inbox:', error)
        if (active) {
          setSyncedInbox({
            profileUid: profile.uid,
            error: localInbox.messages.length ? '' : error.message || 'Unable to load inbox messages.',
            syncError: localInbox.messages.length ? 'Showing saved inbox messages; Firebase sync is unavailable.' : '',
          })
        }
      })

    return () => { active = false }
  }, [profile, localInbox])

  const inboxData = syncedInbox?.profileUid === profile?.uid
    ? { ...syncedInbox, messages: syncedInbox.messages || localInbox.messages }
    : localInbox
  const messages = useMemo(() => [...inboxData.messages].sort(
    (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  ), [inboxData.messages])
  const visibleMessages = useMemo(() => messages.filter((message) => {
    const id = message.id
    const isArchived = mailboxState.archived.includes(id)
    if (isArchived || mailboxState.deleted.includes(id)) return false
    const isPromotion = /promotion|offer|discount|newsletter/i.test(`${message.title} ${message.body}`)
    if (activeTab === 'New' && mailboxState.read.includes(id)) return false
    if (activeTab === 'Promotions' && !isPromotion) return false
    if (activeTab === 'News' && isPromotion) return false
    const haystack = `${message.title} ${message.body} ${message.channel} ${message.status || ''}`.toLowerCase()
    return haystack.includes(query.trim().toLowerCase())
  }), [messages, mailboxState, activeTab, query])
  const totalPages = Math.max(1, Math.ceil(visibleMessages.length / pageSize))
  const displayPage = Math.min(currentPage, totalPages)
  const pageMessages = visibleMessages.slice((displayPage - 1) * pageSize, displayPage * pageSize)

  function updateMailboxState(nextState) {
    setMailboxState(nextState)
    try {
      localStorage.setItem(getMailboxKey(profile), JSON.stringify(nextState))
    } catch (error) {
      console.error('Unable to save inbox preferences:', error)
    }
  }

  function toggleStar(id) {
    const starred = mailboxState.starred.includes(id)
      ? mailboxState.starred.filter((item) => item !== id)
      : [...mailboxState.starred, id]
    updateMailboxState({ ...mailboxState, starred })
  }

  function archiveMessages(ids) {
    updateMailboxState({ ...mailboxState, archived: [...new Set([...mailboxState.archived, ...ids])] })
    if (ids.includes(openMessageId)) setOpenMessageId('')
  }

  function deleteMessages(ids) {
    if (!ids.length) return

    updateMailboxState({
      ...mailboxState,
      deleted: [...new Set([...mailboxState.deleted, ...ids])],
    })
    if (ids.includes(openMessageId)) setOpenMessageId('')
    closeDeleteDialog()
  }

  function markMessagesRead(ids, isRead) {
    const read = new Set(mailboxState.read)
    ids.forEach((id) => isRead ? read.add(id) : read.delete(id))
    updateMailboxState({ ...mailboxState, read: [...read] })
  }

  async function refreshInbox() {
    if (!profile?.uid) return
    setIsRefreshing(true)
    try {
      const refreshedMessages = await readBillingMessages(profile)
      setSyncedInbox({ profileUid: profile.uid, messages: refreshedMessages, error: '', syncError: '' })
    } catch (error) {
      setSyncedInbox({
        profileUid: profile.uid,
        messages: localInbox.messages,
        error: localInbox.messages.length ? '' : error.message || 'Unable to load inbox messages.',
        syncError: localInbox.messages.length ? 'Showing saved inbox messages; Firebase sync is unavailable.' : '',
      })
    } finally {
      setIsRefreshing(false)
    }
  }

  function openMessage(message) {
    const nextId = openMessageId === message.id ? '' : message.id
    setOpenMessageId(nextId)
    if (nextId && !mailboxState.read.includes(message.id)) {
      updateMailboxState({ ...mailboxState, read: [...mailboxState.read, message.id] })
    }
  }

  const unreadCount = messages.filter((message) =>
    !mailboxState.archived.includes(message.id) &&
    !mailboxState.deleted.includes(message.id) &&
    !mailboxState.read.includes(message.id),
  ).length

  function exportInbox() {
    const csvRows = [
      ['Sender', 'Title', 'Message', 'Date', 'Channel', 'Status'],
      ...visibleMessages.map((message) => [
        'Wealthstep',
        message.title,
        message.body,
        message.createdAt,
        message.channel,
        message.status || '',
      ]),
    ]
    const csv = csvRows.map((row) =>
      row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(','),
    ).join('\r\n')
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    link.download = 'wealthstep-inbox.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  return (
    <section className="mx-3 mb-5 overflow-hidden rounded-xl border border-[#e7eaf2] bg-white shadow-[0_2px_14px_rgba(42,49,86,0.05)] sm:mx-4 lg:mx-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf0f6] px-4 py-3 sm:px-6">
        <nav aria-label="Inbox categories" className="flex items-center gap-5">
          {inboxTabs.map((tab) => {
            const active = activeTab === tab
            const count = tab === 'New' ? unreadCount : tab === 'Promotions'
              ? messages.filter((message) => /promotion|offer|discount|newsletter/i.test(`${message.title} ${message.body}`)).length
              : null
            return (
              <button key={tab} type="button" onClick={() => { setActiveTab(tab); setCurrentPage(1); setSelected([]); setOpenMessageId('') }}
                aria-current={active ? 'page' : undefined}
                className={`relative py-2 text-xs transition ${active ? 'font-semibold text-[#4059e8]' : 'text-[#68708f] hover:text-[#4059e8]'}`}>
                {tab}
                {count > 0 && <span className="ml-1 rounded-full bg-[#fce8eb] px-1.5 py-0.5 text-[9px] text-[#d54458]">{count}</span>}
                {active && <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#526cff]" />}
              </button>
            )
          })}
        </nav>
        <button type="button" onClick={exportInbox} disabled={!visibleMessages.length}
          className="h-8 rounded-full border border-[#e4e7f0] px-4 text-[10px] font-semibold text-[#526cff] hover:bg-[#f7f8ff] disabled:cursor-not-allowed disabled:opacity-50">
          Export
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-[#edf0f6] px-4 py-3 sm:px-6">
        <label className="flex h-9 min-w-[180px] flex-1 items-center gap-2 rounded-md border border-[#e9edf5] px-3 focus-within:border-[#9aaaff] sm:max-w-sm">
          <span aria-hidden="true" className="text-sm text-[#8991ad]">⌕</span>
          <span className="sr-only">Search inbox</span>
          <input value={query} onChange={(event) => { setQuery(event.target.value); setCurrentPage(1) }} placeholder="Search" className="min-w-0 flex-1 text-xs text-[#343b63] outline-none placeholder:text-[#a3a9bc]" />
          {query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="text-base text-[#8991ad]">×</button>}
        </label>
        <span className="hidden flex-1 sm:block" />
        <button type="button" onClick={refreshInbox} disabled={isRefreshing} title="Refresh inbox" aria-label="Refresh inbox" className="h-9 w-9 rounded-md border border-[#e9edf5] text-sm text-[#68708f] hover:bg-[#f7f8fc] disabled:opacity-50">{isRefreshing ? '…' : '↻'}</button>
      </div>

      {inboxData.error ? (
        <p role="alert" className="m-4 rounded-lg bg-red-50 px-4 py-3 text-xs text-red-700">{inboxData.error}</p>
      ) : (
        <>
          {inboxData.syncError && <p role="status" className="mx-4 mt-3 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-800">{inboxData.syncError}</p>}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] table-fixed border-collapse text-left">
              <thead>
                <tr className="h-9 border-b border-[#edf0f6] text-[10px] font-medium text-[#8991ad]">
                  <th className="w-[22%] px-2">Sender</th>
                  <th className="px-2">Message</th>
                  <th className="w-28 px-3">Date</th>
                  <th className="w-28 px-3">Category</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#edf0f6]">
                {pageMessages.map((message) => {
                  const isRead = mailboxState.read.includes(message.id)
                  const isStarred = mailboxState.starred.includes(message.id)
                  const isOpen = openMessageId === message.id
                  const isPromotion = /promotion|offer|discount|newsletter/i.test(`${message.title} ${message.body}`)
                  const created = new Date(message.createdAt)
                  const category = isPromotion ? 'Promotions' : 'News'
                  return (
                    <tr key={message.id} className={`${isOpen ? 'bg-[#f8f9ff]' : isRead ? 'bg-white' : 'bg-[#fbfcff]'} text-xs text-[#343b63]`}>
                      <td colSpan={4} className="p-0">
                        <div className="grid min-h-10 grid-cols-[22%_minmax(180px,1fr)_112px_112px] items-center">
                          <button type="button" onClick={() => openMessage(message)} aria-expanded={isOpen} className={`truncate px-2 text-left ${isRead ? 'font-normal' : 'font-semibold'}`}>Wealthstep</button>
                          <button type="button" onClick={() => openMessage(message)} aria-expanded={isOpen} className="min-w-0 truncate px-2 text-left">
                            <span className={isRead ? 'font-normal' : 'font-semibold'}>{message.title}</span>
                            <span className="text-[#7a819a]"> — {message.body}</span>
                          </button>
                          <time dateTime={message.createdAt} className="px-3 text-[10px] text-[#596383]">{created.toLocaleDateString('en-GB')}</time>
                          <span className="px-3">
                            <span className="inline-flex rounded-full bg-[#f5f7fc] px-2.5 py-1 text-[9px] text-[#596383]">{category}</span>
                            <button type="button" onClick={() => toggleStar(message.id)} aria-label={isStarred ? 'Unstar message' : 'Star message'} aria-pressed={isStarred} className={`ml-1 ${isStarred ? 'text-amber-500' : 'text-[#a3a9bc]'}`}>{isStarred ? '★' : '☆'}</button>
                          </span>
                        </div>
                        {isOpen && (
                          <div className="border-t border-[#edf0f6] bg-white px-5 py-4 sm:ml-10">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-[#343b63]">{message.title}</p>
                              <p className="text-[10px] text-[#8991ad]">Wealthstep · {message.channel} · {created.toLocaleString()}</p>
                            </div>
                            <p className="mt-3 whitespace-pre-line text-xs leading-5 text-[#596383]">{message.body}</p>
                            <div className="mt-3 flex gap-2">
                              <button type="button" onClick={() => markMessagesRead([message.id], !isRead)} className="rounded-md border border-[#e9edf5] px-3 py-1.5 text-[10px] text-[#596383]">Mark as {isRead ? 'unread' : 'read'}</button>
                              <button type="button" onClick={() => archiveMessages([message.id])} className="rounded-md border border-[#e9edf5] px-3 py-1.5 text-[10px] text-[#596383]">Archive</button>
                              <button type="button" onClick={() => setPendingDeleteIds([message.id])} className="rounded-md border border-red-200 px-3 py-1.5 text-[10px] text-red-600 hover:bg-red-50">Delete</button>
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {pageMessages.length === 0 && (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold text-[#353b61]">{query ? 'No matching messages' : activeTab === 'New' ? 'No new messages' : activeTab === 'Promotions' ? 'No promotions' : 'Your inbox is empty'}</p>
              <p className="mt-2 text-xs text-[#68708f]">{query ? 'Try a different search.' : 'Account notices and billing previews will appear here.'}</p>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#edf0f6] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-1">
              <button type="button" disabled={displayPage === 1} onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} aria-label="Previous page" className="h-7 w-7 rounded border border-[#e9edf5] text-xs text-[#68708f] disabled:opacity-40">‹</button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                <button key={page} type="button" onClick={() => setCurrentPage(page)} aria-current={displayPage === page ? 'page' : undefined} className={`h-7 min-w-7 rounded px-2 text-[10px] ${displayPage === page ? 'bg-[#526cff] font-semibold text-white' : 'text-[#68708f] hover:bg-[#f0f2f8]'}`}>{page}</button>
              ))}
              <button type="button" disabled={displayPage >= totalPages} onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} aria-label="Next page" className="h-7 w-7 rounded border border-[#e9edf5] text-xs text-[#68708f] disabled:opacity-40">›</button>
            </div>
            <span className="text-[10px] text-[#68708f]">{visibleMessages.length} {visibleMessages.length === 1 ? 'result' : 'results'}</span>
          </div>
          <p className="px-4 pb-3 text-center text-[9px] text-[#8991ad] sm:px-6">Email and SMS shown here are saved previews; they are not sent.</p>
        </>
      )}
      {pendingDeleteIds.length > 0 && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#151a35]/55 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeDeleteDialog()
        }}>
          <section ref={deleteDialogRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="delete-message-title" aria-describedby="delete-message-description" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl focus:outline-none sm:p-7">
            <div className="flex items-start gap-4">
              <div aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-red-50 text-lg text-red-600">!</div>
              <div className="min-w-0 flex-1">
                <h2 id="delete-message-title" className="text-base font-bold text-[#252a4a]">Delete {pendingDeleteIds.length === 1 ? 'message' : `${pendingDeleteIds.length} messages`}?</h2>
                <p id="delete-message-description" className="mt-2 text-xs leading-5 text-[#68708f]">This removes {pendingDeleteIds.length === 1 ? 'the message' : 'these messages'} from your inbox on this device. You can cancel and keep {pendingDeleteIds.length === 1 ? 'it' : 'them'}.</p>
              </div>
            </div>
            <div className="mt-7 flex justify-end gap-2">
              <button type="button" onClick={closeDeleteDialog} className="min-h-10 rounded-full border border-[#e1e5ef] px-5 text-xs font-semibold text-[#596383] hover:bg-[#f7f8fc]">Cancel</button>
              <button type="button" onClick={() => deleteMessages(pendingDeleteIds)} className="min-h-10 rounded-full bg-[#c53c50] px-5 text-xs font-semibold text-white hover:bg-[#a92d41] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c53c50]">Delete</button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}

function getMailboxKey(profile) {
  const id = profile?.uid || profile?.email?.trim().toLowerCase() || 'anonymous'
  return `wealthstep_mailbox_${encodeURIComponent(id)}`
}

function readMailboxState(profile) {
  const empty = { starred: [], archived: [], deleted: [], read: [] }
  try {
    const value = JSON.parse(localStorage.getItem(getMailboxKey(profile)) || 'null')
    return {
      starred: Array.isArray(value?.starred) ? value.starred : [],
      archived: Array.isArray(value?.archived) ? value.archived : [],
      deleted: Array.isArray(value?.deleted) ? value.deleted : [],
      read: Array.isArray(value?.read) ? value.read : [],
    }
  } catch {
    return empty
  }
}

function readLocalInbox(profile) {
  try {
    return { profileUid: profile?.uid, messages: readBillingDemo(profile).messages, error: '', syncError: '' }
  } catch (error) {
    console.error('Unable to read saved billing inbox:', error)
    return { profileUid: profile?.uid, messages: [], error: error.message || 'Unable to read saved inbox messages.', syncError: '' }
  }
}
