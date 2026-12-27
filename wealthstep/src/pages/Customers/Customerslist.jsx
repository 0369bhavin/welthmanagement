import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

import { useAuth } from '../../context/AuthContext'
import BillingInbox from './BillingInbox'
import { AppHeader, AppSidebar } from '../SettingsLayout'
import { syncCustomerToFirestore } from '../../utils/customerSync'

// ============================================================
// LOCAL STORAGE
// ============================================================

function readAllLocalCustomers() {
  try {
    const data = JSON.parse(
      localStorage.getItem('wealthstep_customers') || '[]',
    )

    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}

function isCustomerForProfile(customer, profile) {
  const email = profile?.email?.trim().toLowerCase()
  return Boolean(
    profile?.uid &&
    (customer.uid === profile.uid ||
      (!customer.uid && email && customer.email?.trim().toLowerCase() === email)),
  )
}

function readLocalCustomers(profile) {
  return readAllLocalCustomers().filter((customer) =>
    isCustomerForProfile(customer, profile),
  )
}

// ============================================================
// MERGE LOCAL + FIRESTORE
// ============================================================

function mergeCustomers(...groups) {
  const map = new Map()

  groups.flat().forEach((customer) => {
    if (!customer) return

    const email =
      customer.email?.trim().toLowerCase() || ''

    const phone =
      customer.phoneNumber ||
      customer.phone ||
      ''

    const name =
      customer.name ||
      `${customer.firstName || ''} ${
        customer.lastName || ''
      }`.trim()

    const key =
      customer.uid ||
      email ||
      `${name}-${phone}`

    if (!key) return

    const previous = map.get(String(key))

    const pinCode =
      customer.pinCode ||
      customer.zipCode ||
      ''

    const city = customer.city || previous?.city || ''
    const state = customer.state || previous?.state || ''
    const address =
      customer.address ||
      previous?.address ||
      [customer.addressLine, city, state, pinCode]
        .filter(Boolean)
        .join(', ')

    map.set(String(key), {
      ...(previous || {}),
      ...customer,

      id: String(
        customer.id ||
          previous?.id ||
          key,
      ),

      firestoreId:
        customer.firestoreId ||
        previous?.firestoreId ||
        '',

      name:
        customer.name ||
        previous?.name ||
        name,

      email:
        customer.email ||
        previous?.email ||
        '',

      phoneNumber:
        customer.phoneNumber ||
        customer.phone ||
        previous?.phoneNumber ||
        '',

      address,

      city,

      state,

      pinCode,

      createdAt:
        customer.createdAt ||
        previous?.createdAt ||
        null,

      date:
        customer.date ||
        previous?.date ||
        '',
    })
  })

  return [...map.values()]
}

// ============================================================
// DATE HELPERS
// ============================================================

function getCustomerDate(customer) {
  if (customer?.createdAt?.toDate) {
    return customer.createdAt.toDate()
  }

  if (customer?.createdAt) {
    const date = new Date(customer.createdAt)

    if (!Number.isNaN(date.getTime())) {
      return date
    }
  }

  if (customer?.date) {
    const value = String(customer.date)

    const match = value.match(
      /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/,
    )

    if (match) {
      return new Date(
        Number(match[3]),
        Number(match[2]) - 1,
        Number(match[1]),
      )
    }

    const date = new Date(value)

    if (!Number.isNaN(date.getTime())) {
      return date
    }
  }

  return null
}

function formatDate(customer) {
  const date = getCustomerDate(customer)

  if (!date) return '-'

  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

const dashboardPlanDefinitions = [
  { key: 'healthPlan', label: 'HEALTH', color: '#10c6ad' },
  { key: 'familyPlan', label: 'FAMILY', color: '#526cff' },
  { key: 'retirementPlan', label: 'RETIREMENT', color: '#f05479' },
  { key: 'educationPlan', label: 'EDUCATION', color: '#ffad42' },
]

// ============================================================
// COMPONENT
// ============================================================

function Customerslist() {
  const navigate = useNavigate()
  const location = useLocation()
  const { profile } = useAuth()
  const isInbox = location.pathname === '/inbox'
  const isDashboard = location.pathname === '/dashboard'

  // ==========================================================
  // MOBILE SIDEBAR
  // ==========================================================

  const [mobileMenuState, setMobileMenuState] = useState({
    pathname: location.pathname,
    open: false,
  })
  const mobileMenuOpen =
    mobileMenuState.pathname === location.pathname && mobileMenuState.open
  const setMobileMenuOpen = (open) =>
    setMobileMenuState({ pathname: location.pathname, open })

  // ==========================================================
  // CUSTOMERS
  // ==========================================================

  const [customerState, setCustomerState] = useState(() => ({
    uid: profile?.uid,
    customers: readLocalCustomers(profile),
  }))
  const customers = customerState.uid === profile?.uid
    ? customerState.customers
    : readLocalCustomers(profile)
  const setCustomers = useCallback((update) => {
    setCustomerState((current) => ({
      uid: profile?.uid,
      customers: typeof update === 'function'
        ? update(
            current.uid === profile?.uid
              ? current.customers
              : readLocalCustomers(profile),
          )
        : update,
    }))
  }, [profile])
  const [loading, setLoading] = useState(() => readLocalCustomers(profile).length === 0)
  const [customerSyncError, setCustomerSyncError] = useState('')
  const isCustomerLoading = loading && Boolean(profile?.uid)
  const customerSyncMessage = profile?.uid
    ? customerSyncError
    : 'Your account profile is unavailable. Sign in again to load your customer data.'
  const customerStats = useMemo(() => customers.reduce((stats, customer) => ({
    active: stats.active + Number(customer.status?.toLowerCase() === 'active'),
    withAddress: stats.withAddress + Number(Boolean(customer.address || customer.addressLine)),
    completed: stats.completed + Number(Boolean(
      customer.firstName && customer.lastName && customer.phoneNumber && customer.email,
    )),
  }), { active: 0, withAddress: 0, completed: 0 }), [customers])
  const activeCustomerCount = customerStats.active
  const customersWithAddressCount = customerStats.withAddress
  const [dashboardMonths, setDashboardMonths] = useState(12)
  const [dashboardBreakdown, setDashboardBreakdown] = useState('income')

  const monthlyCustomerReport = useMemo(() => {
    if (!isDashboard) return []

    const now = new Date()
    const months = Array.from({ length: dashboardMonths }, (_, index) => {
      const monthDate = new Date(now.getFullYear(), now.getMonth() - dashboardMonths + 1 + index, 1)
      return {
        year: monthDate.getFullYear(),
        month: monthDate.getMonth(),
        label: monthDate.toLocaleDateString('en', { month: 'short' }),
        count: 0,
      }
    })

    const monthIndices = new Map(months.map((month, index) => [
      `${month.year}-${month.month}`,
      index,
    ]))

    customers.forEach((customer) => {
      const customerDate = getCustomerDate(customer)
      if (!customerDate) return
      const monthIndex = monthIndices.get(
        `${customerDate.getFullYear()}-${customerDate.getMonth()}`,
      )
      if (monthIndex !== undefined) months[monthIndex].count += 1
    })

    return months
  }, [customers, dashboardMonths, isDashboard])

  const newCustomerCount = monthlyCustomerReport.at(-1)?.count || 0
  const completedProfileCount = customerStats.completed
  const dashboardPlans = useMemo(() => {
    if (!isDashboard) return []

    const monthIndices = new Map(monthlyCustomerReport.map((month, index) => [
      `${month.year}-${month.month}`,
      index,
    ]))
    const plans = dashboardPlanDefinitions.map((plan) => ({
      ...plan,
      count: 0,
      monthlyCounts: Array(monthlyCustomerReport.length).fill(0),
    }))

    customers.forEach((customer) => {
      const customerDate = getCustomerDate(customer)
      const monthIndex = customerDate
        ? monthIndices.get(`${customerDate.getFullYear()}-${customerDate.getMonth()}`)
        : undefined

      plans.forEach((plan) => {
        if (!customer[plan.key]) return
        plan.count += 1
        if (monthIndex !== undefined) plan.monthlyCounts[monthIndex] += 1
      })
    })

    return plans
  }, [customers, isDashboard, monthlyCustomerReport])

  const demographicSegments = useMemo(() => {
    if (dashboardBreakdown === 'age') {
      const counts = [
        { label: 'Under 30', count: 0, color: '#00c6ad' },
        { label: '30–44', count: 0, color: '#ffae42' },
        { label: '45–59', count: 0, color: '#526cff' },
        { label: '60+', count: 0, color: '#f0549a' },
        { label: 'Not provided', count: 0, color: '#dce2f2' },
      ]
      const now = new Date()
      customers.forEach((customer) => {
        const birthDate = customer.dateOfBirth ? new Date(customer.dateOfBirth) : null
        if (!birthDate || Number.isNaN(birthDate.getTime())) {
          counts[4].count += 1
          return
        }
        let age = now.getFullYear() - birthDate.getFullYear()
        const birthdayPending =
          now.getMonth() < birthDate.getMonth() ||
          (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate())
        if (birthdayPending) age -= 1
        const bucket = age < 30 ? 0 : age < 45 ? 1 : age < 60 ? 2 : 3
        counts[bucket].count += 1
      })
      return counts
    }

    if (dashboardBreakdown === 'location') {
      const locations = new Map()
      customers.forEach((customer) => {
        const location = customer.city || customer.country || 'Not provided'
        locations.set(location, (locations.get(location) || 0) + 1)
      })
      const colors = ['#00c6ad', '#ffae42', '#526cff', '#f0549a']
      return [...locations.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([label, count], index) => ({ label, count, color: colors[index] }))
    }

    const withIncome = customers.filter((customer) =>
      customer.financialInformation?.income?.some((row) => Number(row.amount) > 0),
    ).length
    return [
      { label: 'Income recorded', count: withIncome, color: '#00c6ad' },
      { label: 'Not provided', count: customers.length - withIncome, color: '#526cff' },
    ]
  }, [customers, dashboardBreakdown])

  const demographicTotal = demographicSegments.reduce(
    (total, segment) => total + segment.count,
    0,
  )
  let demographicOffset = 0
  const demographicGradient = demographicSegments.length
    ? `conic-gradient(${demographicSegments.map((segment) => {
        const start = demographicTotal
          ? (demographicOffset / demographicTotal) * 100
          : 0
        demographicOffset += segment.count
        const end = demographicTotal
          ? (demographicOffset / demographicTotal) * 100
          : 0
        return `${segment.color} ${start}% ${end}%`
      }).join(', ')})`
    : 'conic-gradient(#e9edf5 0% 100%)'

  function exportDashboard() {
    const rows = [
      ['Metric', 'Value'],
      ['Total customers', customers.length],
      ['Active customers', activeCustomerCount],
      ['New customers this month', newCustomerCount],
      ['Completed profiles', completedProfileCount],
      ...dashboardPlans.map((plan) => [`${plan.label} plans`, plan.count]),
      [],
      ['Month', 'New customers'],
      ...monthlyCustomerReport.map((month) => [`${month.label} ${month.year}`, month.count]),
    ]
    const csv = rows
      .map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(','))
      .join('\r\n')
    const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const downloadUrl = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = 'wealthstep-dashboard.csv'
    link.click()
    URL.revokeObjectURL(downloadUrl)
  }

  // ==========================================================
  // SEARCH
  // ==========================================================

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] =
    useState('')

  // ==========================================================
  // FILTER
  // ==========================================================

  const [filterType, setFilterType] =
    useState('All')

  const [filterValue, setFilterValue] =
    useState('')

  const [dateFilter, setDateFilter] =
    useState('')

  // ==========================================================
  // SORT
  // ==========================================================

  const [sortNewest, setSortNewest] =
    useState(true)

  // ==========================================================
  // PAGINATION
  // ==========================================================

  const [currentPage, setCurrentPage] =
    useState(1)

  const customersPerPage = 10

  // ==========================================================
  // DELETE
  // ==========================================================

  const [selectionMode, setSelectionMode] =
    useState(false)

  const [selectedIds, setSelectedIds] =
    useState([])

  const [showDeletePopup, setShowDeletePopup] =
    useState(false)

  const [deleting, setDeleting] =
    useState(false)

  // ==========================================================
  // DEBOUNCE
  // ==========================================================

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(
        search.trim().toLowerCase(),
      )

      setCurrentPage(1)
    }, 400)

    return () => clearTimeout(timer)
  }, [search])

  // ==========================================================
  // FIRESTORE
  // ==========================================================

  useEffect(() => {
    if (isInbox) {
      return undefined
    }

    if (!profile?.uid) {
      return undefined
    }

    let active = true
    let unsubscribe
    async function subscribeToCustomers() {
      const [{ collection, doc, getDoc, onSnapshot, query, where }, { db }] = await Promise.all([
        import('firebase/firestore'),
        import('../../firestore'),
      ])
      if (!active) return

      const customersQuery = query(
        collection(db, 'customers'),
        where('uid', '==', profile.uid),
      )
      unsubscribe = onSnapshot(
      customersQuery,
      async (snapshot) => {
        if (!active) return
        const firestoreCustomers = snapshot.docs.map((document) => ({
          ...document.data(),
          id: document.id,
          firestoreId: document.id,
        }))
        if (!firestoreCustomers.some((customer) => customer.firestoreId === profile.uid)) {
          try {
            const canonicalSnapshot = await getDoc(doc(db, 'customers', profile.uid))
            if (canonicalSnapshot.exists()) {
              firestoreCustomers.push({
                ...canonicalSnapshot.data(),
                id: canonicalSnapshot.id,
                firestoreId: canonicalSnapshot.id,
              })
            }
          } catch (error) {
            console.error('Unable to load the canonical customer profile:', error)
            if (!active) return
            setCustomers(readLocalCustomers(profile))
            setCustomerSyncError('Cloud customer data is unavailable. Showing data saved in this browser.')
            setLoading(false)
            return
          }
        }
        if (!active) return
        const allLocalCustomers = readAllLocalCustomers()
        const localCustomers = allLocalCustomers.filter((customer) =>
          isCustomerForProfile(customer, profile),
        )
        const localProfileIndex = localCustomers.findIndex((customer) =>
          isCustomerForProfile(customer, profile),
        )
        let localProfile = localProfileIndex >= 0
          ? localCustomers[localProfileIndex]
          : null
        if (localProfile && !localProfile.uid) {
          localProfile = { ...localProfile, uid: profile.uid }
          localCustomers[localProfileIndex] = localProfile
        }
        const canonicalProfile = firestoreCustomers.find(
          (customer) => customer.firestoreId === profile.uid,
        )
        const existingCloudProfile = canonicalProfile || firestoreCustomers.find(
          (customer) => customer.uid === profile.uid,
        )
        const localUpdatedAt = Date.parse(localProfile?.updatedAt || '') || 0
        const cloudUpdatedAt = Date.parse(existingCloudProfile?.updatedAt || '') || 0
        const localIsNewer = Boolean(localProfile && localUpdatedAt > cloudUpdatedAt)

        try {
          if (
            (!canonicalProfile && (localProfile || existingCloudProfile)) ||
            (canonicalProfile && canonicalProfile.uid !== profile.uid) ||
            localIsNewer
          ) {
            const profileToSync = localIsNewer || !existingCloudProfile
              ? { ...(existingCloudProfile || {}), ...(localProfile || {}) }
              : existingCloudProfile
            const syncedProfile = await syncCustomerToFirestore(profile, profileToSync)
            const syncedIndex = firestoreCustomers.findIndex(
              (customer) => customer.uid === profile.uid,
            )
            const syncedDocument = {
              ...syncedProfile,
              id: profile.uid,
              firestoreId: profile.uid,
            }
            if (syncedIndex >= 0) firestoreCustomers[syncedIndex] = syncedDocument
            else firestoreCustomers.push(syncedDocument)
          }
          if (!active) return
          const mergedCustomers = mergeCustomers(localCustomers, firestoreCustomers)
          const otherCustomers = allLocalCustomers.filter((customer) =>
            !isCustomerForProfile(customer, profile),
          )
          localStorage.setItem(
            'wealthstep_customers',
            JSON.stringify(mergeCustomers(otherCustomers, mergedCustomers)),
          )
          setCustomers(mergedCustomers)
          setCustomerSyncError('')
          setLoading(false)
        } catch (error) {
          console.error('Unable to migrate the local customer profile:', error)
          if (!active) return
          setCustomers(mergeCustomers(localCustomers, firestoreCustomers))
          setCustomerSyncError('Your local profile is available, but cloud sync failed. Try again when online.')
          setLoading(false)
        }
      },
      (error) => {
        console.error('Error loading customers:', error)
        if (!active) return
        setCustomers(readLocalCustomers(profile))
        setCustomerSyncError('Cloud customer data is unavailable. Showing data saved in this browser.')
        setLoading(false)
      },
      )
    }

    subscribeToCustomers().catch((error) => {
      console.error('Unable to initialize customer sync:', error)
      if (!active) return
      setCustomers(readLocalCustomers(profile))
      setCustomerSyncError('Cloud customer data is unavailable. Showing data saved in this browser.')
      setLoading(false)
    })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [isInbox, profile, setCustomers])

  // ==========================================================
  // FILTER
  // ==========================================================

  const filteredCustomers = useMemo(() => {
    let result = [...customers]

    // NAME SEARCH
    if (debouncedSearch) {
      result = result.filter((customer) => {
        const name =
          customer.name ||
          `${customer.firstName || ''} ${
            customer.lastName || ''
          }`.trim()

        return name
          .toLowerCase()
          .includes(debouncedSearch)
      })
    }

    // PHONE FILTER
    if (
      filterType === 'Phone' &&
      filterValue.trim()
    ) {
      const value =
        filterValue
          .trim()
          .toLowerCase()

      result = result.filter((customer) => {
        const phone = String(
          customer.phoneNumber ||
            customer.phone ||
            '',
        ).toLowerCase()

        return phone.includes(value)
      })
    }

    // ADDRESS FILTER
    if (
      filterType === 'Address' &&
      filterValue.trim()
    ) {
      const value =
        filterValue
          .trim()
          .toLowerCase()

      result = result.filter((customer) => {
        const address =
          customer.address ||
          [
            customer.addressLine,
            customer.city,
            customer.state,
            customer.pinCode || customer.zipCode,
          ]
            .filter(Boolean)
            .join(', ')

        return address
          .toLowerCase()
          .includes(value)
      })
    }

    // DATE FILTER
    if (dateFilter) {
      result = result.filter((customer) => {
        const customerDate =
          getCustomerDate(customer)

        if (!customerDate) {
          return false
        }

        const selectedDate = new Date(
          `${dateFilter}T00:00:00`,
        )

        return (
          customerDate.getFullYear() ===
            selectedDate.getFullYear() &&
          customerDate.getMonth() ===
            selectedDate.getMonth() &&
          customerDate.getDate() ===
            selectedDate.getDate()
        )
      })
    }

    // SORT
    result.sort((a, b) => {
      const dateA =
        getCustomerDate(a)?.getTime() || 0

      const dateB =
        getCustomerDate(b)?.getTime() || 0

      return sortNewest
        ? dateB - dateA
        : dateA - dateB
    })

    return result
  }, [
    customers,
    debouncedSearch,
    filterType,
    filterValue,
    dateFilter,
    sortNewest,
  ])

  // ==========================================================
  // PAGINATION
  // ==========================================================

  const totalPages = Math.ceil(
    filteredCustomers.length /
      customersPerPage,
  )

  const startIndex =
    (currentPage - 1) *
    customersPerPage

  const currentCustomers =
    filteredCustomers.slice(
      startIndex,
      startIndex +
        customersPerPage,
    )

  // ==========================================================
  // SELECTION
  // ==========================================================

  const currentIds =
    currentCustomers.map((customer) =>
      String(customer.id),
    )

  const allCurrentSelected =
    currentIds.length > 0 &&
    currentIds.every((id) =>
      selectedIds.includes(id),
    )

  const someCurrentSelected =
    currentIds.some((id) =>
      selectedIds.includes(id),
    )

  function toggleSelectionMode() {
    setSelectionMode(
      (previous) => !previous,
    )

    setSelectedIds([])
  }

  function toggleCustomerSelection(id) {
    const customerId = String(id)

    setSelectedIds((previous) => {
      if (
        previous.includes(customerId)
      ) {
        return previous.filter(
          (item) =>
            item !== customerId,
        )
      }

      return [
        ...previous,
        customerId,
      ]
    })
  }

  function toggleSelectAll() {
    if (!currentIds.length) return

    if (allCurrentSelected) {
      setSelectedIds((previous) =>
        previous.filter(
          (id) =>
            !currentIds.includes(id),
        ),
      )
    } else {
      setSelectedIds((previous) => [
        ...new Set([
          ...previous,
          ...currentIds,
        ]),
      ])
    }
  }

  // ==========================================================
  // DELETE POPUP
  // ==========================================================

  function openDeletePopup() {
    if (!selectedIds.length) return

    setShowDeletePopup(true)
  }

  function closeDeletePopup() {
    if (deleting) return

    setShowDeletePopup(false)
  }

  // ==========================================================
  // DELETE CUSTOMERS
  // ==========================================================

  async function handleDeleteSelected() {
    if (!selectedIds.length) return

    try {
      setDeleting(true)

      const selectedCustomers =
        customers.filter((customer) =>
          selectedIds.includes(
            String(customer.id),
          ),
        )

      // ------------------------------------------
      // FIRESTORE
      // ------------------------------------------

      const firestoreCustomers =
        selectedCustomers.filter(
          (customer) =>
            customer.firestoreId,
        )

      if (firestoreCustomers.length > 0) {
        const [{ deleteDoc, doc }, { db }] = await Promise.all([
          import('firebase/firestore'),
          import('../../firestore'),
        ])
        await Promise.all(firestoreCustomers.map((customer) =>
          deleteDoc(doc(db, 'customers', customer.firestoreId)),
        ))
      }

      // ------------------------------------------
      // LOCAL STORAGE
      // ------------------------------------------

      const localCustomers =
        readAllLocalCustomers()

      const selectedEmails =
        new Set(
          selectedCustomers
            .map(
              (customer) =>
                customer.email
                  ?.trim()
                  .toLowerCase(),
            )
            .filter(Boolean),
        )

      const selectedUids =
        new Set(
          selectedCustomers
            .map((customer) => customer.uid)
            .filter(Boolean),
        )

      const selectedPhones =
        new Set(
          selectedCustomers
            .map(
              (customer) =>
                customer.phoneNumber ||
                customer.phone ||
                '',
            )
            .filter(Boolean),
        )

      const updatedLocal =
        localCustomers.filter(
          (customer) => {
            if (!isCustomerForProfile(customer, profile)) return true
            const id = String(
              customer.id || '',
            )

            const email =
              customer.email
                ?.trim()
                .toLowerCase() || ''

            const uid = customer.uid || ''

            const phone =
              customer.phoneNumber ||
              customer.phone ||
              ''

            const matchesId =
              selectedIds.includes(id)

            const matchesEmail =
              email &&
              selectedEmails.has(email)

            const matchesUid =
              uid &&
              selectedUids.has(uid)

            const matchesPhoneFallback =
              !email &&
              !uid &&
              phone &&
              selectedPhones.has(phone)

            return !(
              matchesId ||
              matchesEmail ||
              matchesUid ||
              matchesPhoneFallback
            )
          },
        )

      localStorage.setItem(
        'wealthstep_customers',
        JSON.stringify(updatedLocal),
      )

      // ------------------------------------------
      // UI
      // ------------------------------------------

      setCustomers((previous) =>
        previous.filter(
          (customer) =>
            !selectedIds.includes(
              String(customer.id),
            ),
        ),
      )

      setSelectedIds([])
      setSelectionMode(false)
      setShowDeletePopup(false)
      setCurrentPage(1)

    } catch (error) {
      console.error(
        'Delete error:',
        error,
      )

      alert(
        'Could not delete the selected customer(s). Please check your Firestore permissions.',
      )
    } finally {
      setDeleting(false)
    }
  }

  // ==========================================================
  // CLEAR FILTERS
  // ==========================================================

  function openProfileInformation() {
    navigate('/basic-information?section=personal')
  }

  function clearFilters() {
    setSearch('')
    setDebouncedSearch('')
    setFilterType('All')
    setFilterValue('')
    setDateFilter('')
    setCurrentPage(1)
  }

  return (
    <div className="min-h-screen bg-[#f7f8fc] text-[#252a4a]">
      <AppHeader onMenuClick={() => setMobileMenuOpen(true)} />

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <div className="relative h-full w-56 shadow-2xl">
            <AppSidebar
              activePath={location.pathname}
              onNavigate={() => setMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1440px]">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 lg:block">
          <AppSidebar activePath={location.pathname} />
        </aside>

        <main className="min-w-0 flex-1">
          {customerSyncMessage && !isInbox && (
            <p role="status" className="mx-4 mt-4 rounded-lg bg-amber-50 px-4 py-3 text-xs text-amber-800 sm:mx-6 lg:mx-8">
              {customerSyncMessage}
            </p>
          )}
          {/* ==================================================
              PAGE HEADER
          =================================================== */}

          <div className="flex min-h-[76px] items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:min-h-[88px] lg:px-8">

            <h1 className="text-base font-bold tracking-wide text-[#353b61] sm:text-lg">
              {isInbox ? 'INBOX' : isDashboard ? 'DASHBOARD' : 'CUSTOMERS'}
            </h1>

            <div className="flex shrink-0 items-center gap-2">

              {isDashboard && (
                <button
                  type="button"
                  onClick={exportDashboard}
                  className="inline-flex h-9 items-center rounded-full border border-[#e4e7f0] bg-white px-4 text-[10px] font-semibold text-[#596383] shadow-sm transition hover:border-[#526cff] hover:text-[#4059e8]"
                >
                  Export
                </button>
              )}

              {!isInbox && !isDashboard && (
                <button
                  type="button"
                  onClick={openProfileInformation}
                  className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-full bg-[#4059e8] px-4 text-xs font-semibold text-white shadow-[0_5px_13px_rgba(82,113,255,0.25)] transition hover:bg-[#354ecf] sm:px-5 sm:text-sm"
                >
                  {customers.length === 0 ? (
                    <span aria-hidden="true" className="mr-1 text-[13px]">+</span>
                  ) : (
                    <svg aria-hidden="true" className="mr-1 h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16z" />
                    </svg>
                  )}
                  {customers.length === 0 ? 'Add new' : 'Edit profile'}
                </button>
              )}

              {!isInbox && !isDashboard && selectionMode && selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={openDeletePopup}
                  title="Delete selected customers"
                  className="inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-[#fff0f3] px-3 text-xs font-semibold text-[#b4234a] transition hover:bg-[#ffe5eb]"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M10 11v5" />
                    <path d="M14 11v5" />
                  </svg>
                  Delete
                </button>
              )}

            </div>

          </div>

          {/* ==================================================
              CARD
          =================================================== */}

          {isInbox ? (
            <BillingInbox />
          ) : isDashboard ? (
            <section className="mx-3 mb-5 space-y-3 sm:mx-4 lg:mx-6">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Active customers', value: activeCustomerCount, change: 'Currently active' },
                  { label: 'New customers', value: newCustomerCount, change: 'This month' },
                  { label: 'Total customers', value: customers.length, change: 'All records' },
                  { label: 'Completed profiles', value: completedProfileCount, change: `${customersWithAddressCount} with address` },
                ].map((stat, index) => (
                  <article key={stat.label} className="flex min-h-[86px] items-center justify-between rounded-md bg-white px-4 py-3 shadow-[0_2px_12px_rgba(42,49,86,0.05)]">
                    <div>
                      <p className="text-[11px] text-[#596383]">{stat.label}</p>
                      <p className="mt-1 text-xl font-bold text-[#353b61]">{isCustomerLoading ? '...' : stat.value}</p>
                    </div>
                    <p className={`text-[10px] font-semibold ${index % 2 ? 'text-[#b4234a]' : 'text-[#08735f]'}`}>{stat.change}</p>
                  </article>
                ))}
              </div>

              <section className="rounded-md bg-white p-4 shadow-[0_2px_12px_rgba(42,49,86,0.05)] sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-xs font-bold text-[#353b61]">CUSTOMER REPORT</h2>
                  <div className="flex items-center gap-2">
                    {[3, 6, 12].map((months) => (
                      <button
                        key={months}
                        type="button"
                        aria-pressed={dashboardMonths === months}
                        onClick={() => setDashboardMonths(months)}
                        className={`h-8 rounded-sm border px-3 text-[10px] ${
                          dashboardMonths === months
                            ? 'border-[#526cff] text-[#4059e8]'
                            : 'border-[#edf0f6] text-[#68708f] hover:border-[#cbd3ff]'
                        }`}
                      >
                        {months} {months === 1 ? 'Month' : 'Months'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative h-48 w-full sm:h-56">
                  <svg
                    className="h-full w-full overflow-visible"
                    viewBox="0 0 800 220"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label={`New customers per month for the last ${dashboardMonths} months`}
                  >
                    {[0, 1, 2, 3, 4].map((tick) => {
                      const maxCount = Math.max(...monthlyCustomerReport.map((month) => month.count), 1)
                      const value = Math.ceil(maxCount * (4 - tick) / 4)
                      return (
                        <g key={tick}>
                          <text x="0" y={22 + tick * 42} fill="#596383" fontSize="10">{value}</text>
                          <line x1="48" x2="795" y1={18 + tick * 42} y2={18 + tick * 42} stroke="#edf0f6" strokeDasharray="2 4" />
                        </g>
                      )
                    })}
                    {(() => {
                      const maxCount = Math.max(...monthlyCustomerReport.map((month) => month.count), 1)
                      const points = monthlyCustomerReport.map((month, index) => {
                        const x = 52 + (index * 738) / Math.max(monthlyCustomerReport.length - 1, 1)
                        const y = 186 - (month.count / maxCount) * 150
                        return { ...month, x, y }
                      })
                      return (
                        <>
                          <polyline
                            points={points.map((point) => `${point.x},${point.y}`).join(' ')}
                            fill="none"
                            stroke="#526cff"
                            strokeWidth="2"
                            vectorEffect="non-scaling-stroke"
                          />
                          {points.map((point) => (
                            <g key={`${point.year}-${point.month}`}>
                              <circle cx={point.x} cy={point.y} r="3.5" fill="#fff" stroke="#526cff" strokeWidth="2">
                                <title>{point.label} {point.year}: {point.count} customers</title>
                              </circle>
                              <text x={point.x} y="214" textAnchor="middle" fill="#596383" fontSize="9">{point.label}</text>
                            </g>
                          ))}
                        </>
                      )
                    })()}
                  </svg>
                </div>
              </section>

              <div className="grid gap-3 xl:grid-cols-[minmax(0,1.05fr)_minmax(320px,1fr)]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {dashboardPlans.map((plan) => (
                    <button
                      key={plan.key}
                      type="button"
                      onClick={() => navigate('/customers-list')}
                      className="rounded-md bg-white p-4 text-left shadow-[0_2px_12px_rgba(42,49,86,0.05)] transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <div className="flex items-center justify-between">
                        <h3 className="text-[10px] font-bold text-[#353b61]">{plan.label} PLANS</h3>
                        <span className="text-xs font-bold text-[#353b61]">{isCustomerLoading ? '...' : plan.count}</span>
                      </div>
                      <div className="mt-4 flex h-12 items-end gap-1.5" aria-hidden="true">
                        {plan.monthlyCounts.slice(-6).map((count, index) => {
                          const peak = Math.max(...plan.monthlyCounts.slice(-6), 1)
                          const height = count ? Math.max(12, (count / peak) * 100) : 6
                          return (
                            <span
                              key={index}
                              className="flex-1 rounded-t-[2px]"
                              style={{
                                height: `${height}%`,
                                backgroundColor: plan.color,
                                opacity: index === 2 ? 1 : 0.2 + (index / 10),
                              }}
                            />
                          )
                        })}
                      </div>
                    </button>
                  ))}
                </div>

                <section className="rounded-md bg-white shadow-[0_2px_12px_rgba(42,49,86,0.05)]">
                  <div className="flex border-b border-[#edf0f6]" role="group" aria-label="Customer breakdown">
                    {[
                      ['income', 'Customer Income'],
                      ['age', 'Customer Age'],
                      ['location', 'Customer Location'],
                    ].map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        aria-pressed={dashboardBreakdown === value}
                        onClick={() => setDashboardBreakdown(value)}
                        className={`flex-1 border-b-2 px-2 py-3 text-[9px] sm:text-[10px] ${
                          dashboardBreakdown === value
                            ? 'border-[#526cff] font-semibold text-[#4059e8]'
                            : 'border-transparent text-[#68708f]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex min-h-[170px] items-center justify-center gap-5 p-4 sm:gap-8">
                    <div
                      className="relative h-28 w-28 shrink-0 rounded-full"
                      style={{ background: demographicTotal ? demographicGradient : 'conic-gradient(#e9edf5 0% 100%)' }}
                      role="img"
                      aria-label={`${dashboardBreakdown} breakdown for ${demographicTotal} customers`}
                    >
                      <div className="absolute inset-[22%] rounded-full bg-white" />
                    </div>
                    <ul className="min-w-0 space-y-2">
                      {demographicSegments.map((segment) => {
                        const percentage = demographicTotal
                          ? Math.round((segment.count / demographicTotal) * 100)
                          : 0
                        return (
                          <li key={segment.label} className="grid grid-cols-[8px_minmax(75px,1fr)_auto] items-center gap-2 text-[9px] text-[#68708f] sm:text-[10px]">
                            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: segment.color }} />
                            <span className="truncate">{segment.label}</span>
                            <span className="font-semibold text-[#353b61]">{percentage}%</span>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </section>
              </div>
            </section>
          ) : (
          <section className="mx-3 mb-5 overflow-hidden rounded-[8px] bg-white shadow-[0_2px_12px_rgba(42,49,86,0.05)] sm:mx-4 lg:mx-6">

            {/* =================================================
                TOOLBAR
            ================================================== */}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-[#f0f1f6] px-4 py-4 sm:px-5">

              {/* Search by name */}
              <div className="flex h-10 w-full min-w-0 items-center border-b border-[#f0f1f6] pb-2 sm:w-[220px] sm:border-b-0 sm:pb-0 sm:pr-2 lg:w-[250px] lg:border-r lg:pr-4">

                <svg
                  className="h-[13px] w-[13px] flex-shrink-0 text-[#596383]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                >
                  <circle
                    cx="11"
                    cy="11"
                    r="7"
                  />
                  <path d="m20 20-4-4" />
                </svg>

                <label htmlFor="customer-search" className="sr-only">Search customers by name, email, phone, or address</label>
                <input
                  id="customer-search"
                  type="text"
                  value={search}
                  onChange={(event) =>
                    setSearch(
                      event.target.value,
                    )
                  }
                  placeholder="Search any customer..."
                  className="ml-2 w-full border-0 bg-transparent text-sm text-[#4d5474] outline-none placeholder:text-[#596383]"
                />

              </div>

              {/* Filter */}
              <div className="flex h-10 items-center border-r border-[#f0f1f6] pr-3">

                <svg
                  className="h-[13px] w-[13px] text-[#596383]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M4 6h16" />
                  <path d="M7 12h10" />
                  <path d="M10 18h4" />
                </svg>

                <label htmlFor="customer-filter" className="sr-only">Filter customers by</label>
                <select
                  id="customer-filter"
                  value={filterType}
                  onChange={(event) => {
                    setFilterType(
                      event.target.value,
                    )
                    setFilterValue('')
                    setCurrentPage(1)
                  }}
                  className="ml-2 w-[100px] cursor-pointer border-0 bg-transparent text-sm text-[#596383] outline-none"
                >

                  <option value="All">
                    Filter
                  </option>

                  <option value="Phone">
                    Phone
                  </option>

                  <option value="Address">
                    Address
                  </option>

                </select>

              </div>

              {/* Phone / Address */}
              {filterType !== 'All' && (
                <div className="flex h-10 w-full items-center border-r border-[#f0f1f6] pr-3 sm:w-[165px]">

                  <label htmlFor="customer-filter-value" className="sr-only">
                    Search customer {filterType.toLowerCase()}
                  </label>
                  <input
                    id="customer-filter-value"
                    type={
                      filterType ===
                      'Phone'
                        ? 'tel'
                        : 'text'
                    }
                    value={
                      filterValue
                    }
                    onChange={(event) => {
                      const value =
                        filterType ===
                        'Phone'
                          ? event.target.value.replace(
                              /\D/g,
                              '',
                            )
                          : event.target.value

                      setFilterValue(
                        value,
                      )
                      setCurrentPage(
                        1,
                      )
                    }}
                    placeholder={
                      filterType ===
                      'Phone'
                        ? 'Search phone...'
                        : 'Search address...'
                    }
                    className="w-full border-0 bg-transparent text-sm text-[#4d5474] outline-none placeholder:text-[#596383]"
                  />

                </div>
              )}

              {/* Date */}
              <div className="flex h-10 items-center border-r border-[#f0f1f6] pr-3">

                <svg
                  className="h-[13px] w-[13px] text-[#596383]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <rect
                    x="3"
                    y="4"
                    width="18"
                    height="17"
                    rx="2"
                  />
                  <path d="M16 2v4" />
                  <path d="M8 2v4" />
                  <path d="M3 10h18" />
                </svg>

                <label htmlFor="customer-date-filter" className="sr-only">Filter customers by date</label>
                <input
                  id="customer-date-filter"
                  type="date"
                  value={dateFilter}
                  onChange={(event) => {
                    setDateFilter(
                      event.target.value,
                    )
                    setCurrentPage(1)
                  }}
                  className="ml-2 w-[138px] border-0 bg-transparent text-sm text-[#596383] outline-none"
                />

              </div>

              {/* Sort */}
              <button
                type="button"
                onClick={() =>
                  setSortNewest(
                    (previous) =>
                      !previous,
                  )
                }
                className="flex min-h-10 items-center gap-2 text-xs text-[#596383] transition hover:text-[#4059e8] sm:ml-auto"
              >

                <svg
                  className="h-[13px] w-[13px]"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                >
                  <path d="M8 6h13" />
                  <path d="M8 12h10" />
                  <path d="M8 18h7" />
                  <path d="M3 6h.01" />
                  <path d="M3 12h.01" />
                  <path d="M3 18h.01" />
                </svg>

                {sortNewest
                  ? 'New Added'
                  : 'Old Added'}

              </button>

              {/* Clear */}
              {(search ||
                filterType !== 'All' ||
                filterValue ||
                dateFilter) && (
                <button
                  type="button"
                  onClick={
                    clearFilters
                  }
                  className="min-h-10 px-1 text-xs font-medium text-[#4059e8] hover:underline"
                >
                  Clear
                </button>
              )}

              {/* Selection mode */}
              <button
                type="button"
                onClick={toggleSelectionMode}
                className={`flex h-10 w-10 items-center justify-center rounded-md transition ${
                  selectionMode
                    ? 'bg-[#eef1ff] text-[#4059e8]'
                    : 'text-[#596383] hover:bg-[#f3f4fb] hover:text-[#4059e8]'
                }`}
                title={selectionMode ? 'Close selection' : 'Select customers'}
                aria-label={selectionMode ? 'Close customer selection' : 'Select customers'}
              >
                {selectionMode ? (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                ) : (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M10 11v5" />
                    <path d="M14 11v5" />
                  </svg>
                )}
              </button>

            </div>

            {/* =================================================
                TABLE
            ================================================== */}

            <div className="space-y-3 p-3 lg:hidden">

              {isCustomerLoading ? (
                <div className="rounded-lg border border-[#f0f1f6] px-4 py-12 text-center text-sm text-[#596383]">
                  Loading customers...
                </div>
              ) : currentCustomers.length === 0 ? (
                <div className="rounded-lg border border-[#f0f1f6] px-4 py-12 text-center text-sm text-[#596383]">
                  No customers found
                </div>
              ) : (
                currentCustomers.map((customer) => {
                  const id = String(customer.id)
                  const displayName =
                    customer.name ||
                    `${customer.firstName || ''} ${customer.lastName || ''}`.trim() ||
                    'Unnamed Customer'
                  const address =
                    customer.address ||
                    [
                      customer.addressLine,
                      customer.city,
                      customer.state,
                      customer.pinCode || customer.zipCode,
                    ]
                      .filter(Boolean)
                      .join(', ') ||
                    '-'

                  return (
                    <article
                      key={id}
                      className="rounded-lg border border-[#edf0f7] bg-white p-4"
                    >
                      <div className="flex items-start gap-3">
                        {selectionMode && (
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(id)}
                            onChange={() => toggleCustomerSelection(id)}
                            aria-label={`Select ${displayName}`}
                            className="mt-1 h-4 w-4 shrink-0 accent-[#526cff]"
                          />
                        )}

                        {customer.photoURL ? (
                          <img
                            src={customer.photoURL}
                            alt=""
                            loading="lazy"
                            decoding="async"
                            className="h-10 w-10 shrink-0 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e8ebff] text-sm font-semibold text-[#5269df]">
                            {(customer.firstName?.[0] || displayName[0] || 'U').toUpperCase()}
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <h2 className="truncate text-sm font-semibold text-[#353b61]">
                            <button
                              type="button"
                              onClick={openProfileInformation}
                              aria-label={`Open ${displayName} in Basic Information`}
                              className="text-left hover:text-[#4059e8] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#526cff]"
                            >
                            {displayName}
                            </button>
                          </h2>
                          <p className="mt-1 break-all text-xs text-[#596383]">
                            {customer.email || '-'}
                          </p>
                        </div>
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[#f0f1f6] pt-3 text-xs">
                        <div className="col-span-2 min-w-0">
                          <dt className="text-[#596383]">Address</dt>
                          <dd className="mt-1 break-words leading-5 text-[#626a87]">
                            {address}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-[#596383]">Phone</dt>
                          <dd className="mt-1 break-words text-[#626a87]">
                            {customer.phoneNumber || customer.phone || '-'}
                          </dd>
                        </div>
                        <div className="min-w-0">
                          <dt className="text-[#596383]">Date added</dt>
                          <dd className="mt-1 text-[#626a87]">
                            {formatDate(customer)}
                          </dd>
                        </div>
                      </dl>
                    </article>
                  )
                })
              )}

            </div>

            <div className="hidden w-full overflow-x-auto lg:block">

              <table className="w-full min-w-[850px] table-fixed border-collapse">

                <thead>

                  <tr className="border-b border-[#f0f1f6]">

                    {/* Selection checkbox */}
                    {selectionMode && (
                      <th className="w-[45px] pl-5 text-left">

                        <input
                          type="checkbox"
                          checked={
                            allCurrentSelected
                          }
                          ref={(element) => {
                            if (
                              element
                            ) {
                              element.indeterminate =
                                !allCurrentSelected &&
                                someCurrentSelected
                            }
                          }}
                          onChange={
                            toggleSelectAll
                          }
                          className="h-3.5 w-3.5 accent-[#526cff]"
                        />

                      </th>
                    )}

                    <th
                      className={`h-11 text-left text-[8px] font-medium text-[#596383] ${
                        selectionMode
                          ? 'w-[18%]'
                          : 'w-[20%]'
                      }`}
                    >
                      Name
                    </th>

                    <th className="w-[30%] px-3 text-left text-[8px] font-medium text-[#596383]">
                      Address
                    </th>

                    <th className="w-[20%] text-left text-[8px] font-medium text-[#596383]">
                      Email
                    </th>

                    <th className="w-[16%] text-left text-[8px] font-medium text-[#596383]">
                      Phone
                    </th>

                    <th className="w-[14%] text-left text-[8px] font-medium text-[#596383]">
                      Date
                    </th>

                  </tr>

                </thead>

                <tbody>

                  {isCustomerLoading ? (
                    <tr>

                      <td
                        colSpan={
                          selectionMode
                            ? 6
                            : 5
                        }
                        className="h-[280px] text-center text-[10px] text-[#596383]"
                      >
                        Loading customers...
                      </td>

                    </tr>
                  ) : currentCustomers.length ===
                    0 ? (
                    <tr>

                      <td
                        colSpan={
                          selectionMode
                            ? 6
                            : 5
                        }
                        className="h-[280px] text-center text-[10px] text-[#596383]"
                      >
                        No customers found
                      </td>

                    </tr>
                  ) : (
                    currentCustomers.map(
                      (customer) => {
                        const id = String(
                          customer.id,
                        )

                        const selected =
                          selectedIds.includes(
                            id,
                          )

                        const displayName =
                          customer.name ||
                          `${customer.firstName || ''} ${
                            customer.lastName || ''
                          }`.trim() ||
                          'Unnamed Customer'

                        return (
                          <tr
                            key={id}
                            className={`border-b border-[#f2f3f7] transition hover:bg-[#fafbff] ${
                              selected
                                ? 'bg-[#f5f7ff]'
                                : ''
                            }`}
                          >

                            {/* Checkbox */}
                            {selectionMode && (
                              <td className="pl-5">

                                <input
                                  type="checkbox"
                                  checked={
                                    selected
                                  }
                                  onChange={() =>
                                    toggleCustomerSelection(
                                      id,
                                    )
                                  }
                                  className="h-3.5 w-3.5 accent-[#526cff]"
                                />

                              </td>
                            )}

                            {/* Name */}
                            <td className="h-[54px] text-[9px] text-[#626a87]">

                              <div className="flex items-center gap-2">

                                {customer.photoURL ? (
                                  <img
                                    src={
                                      customer.photoURL
                                    }
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    className="h-6 w-6 rounded-full object-cover"
                                  />
                                ) : (
                                  <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#e8ebff] text-[9px] font-semibold text-[#5269df]">
                                    {(
                                      customer.firstName?.[0] ||
                                      displayName?.[0] ||
                                      'U'
                                    ).toUpperCase()}
                                  </div>
                                )}

                                <button
                                  type="button"
                                  onClick={openProfileInformation}
                                  aria-label={`Open ${displayName} in Basic Information`}
                                  className="truncate text-left font-medium text-[#4c5475] hover:text-[#4059e8] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#526cff]"
                                >
                                  {displayName}
                                </button>

                              </div>

                            </td>

                            {/* Address */}
                            <td className="whitespace-normal break-words px-3 py-3 align-top text-[10px] leading-4 text-[#626a87]">

                              {customer.address ||
                                [
                                  customer.addressLine,
                                  customer.city,
                                  customer.state,
                                  customer.pinCode || customer.zipCode,
                                ]
                                  .filter(Boolean)
                                  .join(', ') || '-'}

                            </td>

                            {/* Email */}
                            <td className="truncate pr-4 text-[9px] text-[#626a87]">

                              {customer.email ||
                                '-'}

                            </td>

                            {/* Phone */}
                            <td className="text-[9px] text-[#626a87]">

                              {customer.phoneNumber ||
                                customer.phone ||
                                '-'}

                            </td>

                            {/* Date */}
                            <td className="text-[9px] text-[#626a87]">

                              {formatDate(
                                customer,
                              )}

                            </td>

                          </tr>
                        )
                      },
                    )
                  )}

                </tbody>

              </table>

            </div>

            {/* =================================================
                PAGINATION
            ================================================== */}

            <div className="flex h-[52px] items-center justify-between border-t border-[#f0f1f6] px-4 sm:px-5">

              <div className="flex items-center gap-1">

                <button
                  type="button"
                  disabled={
                    currentPage === 1
                  }
                  onClick={() =>
                    setCurrentPage(
                      (page) =>
                        Math.max(
                          page - 1,
                          1,
                        ),
                    )
                  }
                  className="flex h-7 w-7 items-center justify-center rounded text-[12px] text-[#596383] hover:bg-[#f0f3ff] disabled:text-[#c7cad5]"
                >
                  ‹
                </button>

                {Array.from(
                  {
                    length: Math.min(
                      totalPages,
                      5,
                    ),
                  },
                  (_, index) =>
                    index + 1,
                ).map((page) => (
                  <button
                    type="button"
                    key={page}
                    onClick={() =>
                      setCurrentPage(
                        page,
                      )
                    }
                    className={`flex h-7 w-7 items-center justify-center rounded text-[9px] ${
                      currentPage === page
                        ? 'bg-[#4059e8] text-white'
                        : 'text-[#596383] hover:bg-[#f0f3ff]'
                    }`}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={
                    currentPage ===
                      totalPages ||
                    totalPages === 0
                  }
                  onClick={() =>
                    setCurrentPage(
                      (page) =>
                        Math.min(
                          page + 1,
                          totalPages,
                        ),
                    )
                  }
                  className="flex h-7 w-7 items-center justify-center rounded text-[12px] text-[#596383] hover:bg-[#f0f3ff] disabled:text-[#c7cad5]"
                >
                  ›
                </button>

              </div>

              <span className="text-[9px] text-[#596383]">
                {filteredCustomers.length}{' '}
                Results
              </span>

            </div>

          </section>
          )}

        </main>

      </div>

      {/* ======================================================
          DELETE POPUP
      ======================================================= */}

      {showDeletePopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">

          <div className="relative w-full max-w-[390px] rounded-xl bg-white px-8 py-9 text-center shadow-2xl">

            {/* Close */}
            <button
              type="button"
              disabled={deleting}
              onClick={
                closeDeletePopup
              }
              className="absolute right-5 top-4 flex h-7 w-7 items-center justify-center text-[24px] leading-none text-[#596383] transition hover:text-[#4059e8] disabled:opacity-50"
            >
              ×
            </button>

            <h2 className="mt-3 text-[18px] font-extrabold text-[#3c456d]">
              Delete Customer
            </h2>

            <p className="mt-3 text-[12px] text-[#596383]">
              Are you sure you want to
              delete{' '}

              <span className="font-semibold">
                {selectedIds.length}
              </span>{' '}

              selected{' '}

              {selectedIds.length === 1
                ? 'customer'
                : 'customers'}
              ?
            </p>

            {/* Delete */}
            <button
              type="button"
              disabled={deleting}
              onClick={
                handleDeleteSelected
              }
              className="mt-7 min-w-[92px] rounded-full bg-[#4059e8] px-8 py-3 text-[11px] font-semibold text-white shadow-[0_7px_16px_rgba(82,111,255,0.25)] transition hover:bg-[#354ecf] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {deleting
                ? 'Deleting...'
                : 'Delete'}
            </button>

            {/* Cancel */}
            <button
              type="button"
              disabled={deleting}
              onClick={
                closeDeletePopup
              }
              className="mt-5 block w-full text-[11px] font-semibold text-[#4059e8] transition hover:underline disabled:opacity-50"
            >
              Cancel
            </button>

          </div>

        </div>
      )}

    </div>
  )
}

export default Customerslist
