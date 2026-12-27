const maxCancellationEvidenceBytes = 5 * 1024 * 1024
const allowedCancellationEvidenceTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
])

function getStorageKey(profile) {
  const accountId = profile?.uid || profile?.email?.trim().toLowerCase()
  if (!accountId) throw new Error('Your account could not be identified for the demo purchase.')
  return `wealthstep_billing_demo_${encodeURIComponent(accountId)}`
}

async function getInboxCollection(profile) {
  if (!profile?.uid) throw new Error('Your signed-in account could not be identified for the inbox.')
  const [{ collection }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('../firestore'),
  ])
  return { inbox: collection(db, 'users', profile.uid, 'inbox'), db }
}

function clearLocalMessages(profile) {
  const state = readState(profile)
  if (state.messages.length > 0) writeState(profile, { ...state, messages: [] })
}

export async function saveBillingMessages(profile, messages) {
  const { inbox, db } = await getInboxCollection(profile)
  const { doc, writeBatch } = await import('firebase/firestore')
  const batchSize = 450

  for (let start = 0; start < messages.length; start += batchSize) {
    const batch = writeBatch(db)
    messages.slice(start, start + batchSize).forEach((message) => {
      if (!message?.id) throw new Error('A billing inbox message is missing its ID.')
      batch.set(doc(inbox, message.id), message)
    })
    await batch.commit()
  }
}

export async function readBillingMessages(profile) {
  const { inbox } = await getInboxCollection(profile)
  const { getDocs } = await import('firebase/firestore')
  const snapshot = await getDocs(inbox)
  const savedMessages = snapshot.docs.map((messageDoc) => ({
    id: messageDoc.id,
    ...messageDoc.data(),
  }))
  const savedIds = new Set(savedMessages.map((message) => message.id))
  const legacyMessages = readState(profile).messages
  const messagesToMigrate = legacyMessages.filter((message) => !savedIds.has(message.id))

  if (messagesToMigrate.length > 0) {
    await saveBillingMessages(profile, messagesToMigrate)
    savedMessages.push(...messagesToMigrate)
  }

  clearLocalMessages(profile)
  return savedMessages
}

async function syncDemoInbox(profile, previousSubscription) {
  const messages = await readBillingMessages(profile)
  if (!previousSubscription) return

  const updatedMessages = messages.map((message) =>
    message.subscriptionId === previousSubscription.id &&
    message.status === 'scheduled'
      ? { ...message, status: 'cancelled' }
      : message,
  )
  await saveBillingMessages(profile, updatedMessages)
}

function readState(profile) {
  const rawState = localStorage.getItem(getStorageKey(profile))
  if (!rawState) return { subscription: null, transactions: [], messages: [] }

  try {
    const state = JSON.parse(rawState)
    if (
      !state ||
      !Array.isArray(state.transactions) ||
      !Array.isArray(state.messages)
    ) {
      throw new Error('The saved billing record has an invalid format.')
    }
    return state
  } catch (error) {
    console.error('Unable to read demo billing data:', error)
    throw new Error('Saved billing data could not be read. Please contact support before retrying.')
  }
}

function writeState(profile, state) {
  localStorage.setItem(getStorageKey(profile), JSON.stringify(state))
}

function addMonths(date, months) {
  const nextDate = new Date(date)
  const day = nextDate.getDate()
  nextDate.setDate(1)
  nextDate.setMonth(nextDate.getMonth() + months)
  const lastDay = new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate()
  nextDate.setDate(Math.min(day, lastDay))
  return nextDate
}

function dateLabel(date) {
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

function formatCurrency(amount, currency) {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(amount)
}

function makeMessage(id, channel, title, body, createdAt, extra = {}) {
  return {
    id,
    channel,
    title,
    body,
    createdAt: createdAt.toISOString(),
    ...extra,
  }
}

export function readBillingDemo(profile) {
  return readState(profile)
}

export function getDemoRefundEstimate(subscription, now = new Date()) {
  const purchasedAt = new Date(subscription?.purchasedAt || '')
  const ageInDays = Number.isFinite(purchasedAt.getTime())
    ? Math.max(0, Math.floor((now.getTime() - purchasedAt.getTime()) / (24 * 60 * 60 * 1000)))
    : null
  const refundPercent = ageInDays === null
    ? 0
    : ageInDays <= 30
      ? 100
      : ageInDays <= 60
        ? 50
        : 0
  const paidAmount = subscription?.status === 'trialing'
    ? 0
    : Number(subscription?.amount) || 0

  return {
    ageInDays,
    refundPercent,
    paidAmount,
    estimatedRefundAmount: Math.round(paidAmount * refundPercent) / 100,
    currency: subscription?.currency || 'INR',
  }
}

export async function uploadCancellationEvidence(profile, subscriptionId, file) {
  if (!profile?.uid) throw new Error('Sign in again before uploading cancellation evidence.')
  if (!file) throw new Error('Upload a purchase receipt or payment screenshot to continue.')
  if (!allowedCancellationEvidenceTypes.has(file.type)) {
    throw new Error('Upload a JPG, PNG, or WebP purchase screenshot. Other file types are not accepted.')
  }
  if (file.size > maxCancellationEvidenceBytes) {
    throw new Error('The evidence file must be 5 MB or smaller.')
  }

  let screenshot
  try {
    screenshot = await createImageBitmap(file)
  } catch {
    throw new Error('This file is not a readable image. Upload a clear purchase screenshot.')
  }
  const hasReadableScreenshot = screenshot.width >= 320 && screenshot.height >= 200
  screenshot.close()
  if (!hasReadableScreenshot) {
    throw new Error('The screenshot is too small to review. Upload a clear screenshot at least 320 × 200 pixels.')
  }

  const safeFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'receipt'
  const evidencePath = `users/${profile.uid}/billing-evidence/${subscriptionId}/${Date.now()}-${safeFileName}`
  try {
    const [{ getStorage, ref, uploadBytes }, { firebaseApp }] = await Promise.all([
      import('firebase/storage'),
      import('../firebaseApp'),
    ])
    await uploadBytes(ref(getStorage(firebaseApp), evidencePath), file, {
      contentType: file.type,
      customMetadata: {
        accountUid: profile.uid,
        subscriptionId,
      },
    })
  } catch (error) {
    const code = error?.code || 'storage/unknown'
    const help = code === 'storage/unauthorized'
      ? 'Deploy the owner-only Storage rules from storage.rules.'
      : code === 'storage/bucket-not-found' || code === 'storage/no-default-bucket'
        ? 'Create a Cloud Storage bucket in Firebase Console and match its name in VITE_FIREBASE_STORAGE_BUCKET.'
        : code === 'storage/quota-exceeded'
          ? 'Check the Firebase project billing plan and Storage quota.'
          : code === 'storage/unknown'
            ? 'Check that Cloud Storage is enabled, its bucket exists, the project billing plan supports Storage, and the Storage rules are deployed.'
            : 'Check the Firebase Storage setup and try again.'
    const serverMessage = error?.customData?.serverResponse
    throw new Error(`${help} (${code})${serverMessage ? ` ${serverMessage}` : ''}`)
  }
  return {
    path: evidencePath,
    fileName: safeFileName,
    contentType: file.type,
    size: file.size,
    uploadedAt: new Date().toISOString(),
  }
}

export async function createDemoPurchase(profile, purchase) {
  const state = readState(profile)
  const purchasedAt = new Date()
  const trialEndsAt = purchase.trialDays
    ? new Date(purchasedAt.getTime() + purchase.trialDays * 24 * 60 * 60 * 1000)
    : null
  const renewalAt = trialEndsAt || addMonths(purchasedAt, purchase.billingCycle === 'annual' ? 12 : 1)
  const transactionId = `WS-DEMO-${purchasedAt.getTime().toString(36).toUpperCase()}`
  const amount = purchase.trialDays ? 0 : purchase.amount
  const renewalAmount = purchase.amount
  const formattedAmount = formatCurrency(amount, purchase.currency)
  const billingDescription = purchase.trialDays
    ? `${purchase.trialDays}-day free trial, then ${formatCurrency(renewalAmount, purchase.currency)} billed ${purchase.billingCycle}`
    : purchase.billingCycle === 'annual'
      ? `${formattedAmount} billed annually`
      : `${formattedAmount} billed monthly`
  const status = purchase.trialDays ? 'trialing' : 'active'
  const subscription = {
    id: transactionId,
    planId: purchase.planId,
    planName: purchase.planName,
    currency: purchase.currency,
    amount,
    renewalAmount,
    monthlyAmount: purchase.monthlyAmount,
    billingCycle: purchase.billingCycle,
    status,
    trialEndsAt: trialEndsAt?.toISOString() || null,
    purchasedAt: purchasedAt.toISOString(),
    renewalAt: renewalAt.toISOString(),
    cancelAtRenewal: false,
  }
  const details = [
    `Plan: ${purchase.planName}`,
    `Billing: ${billingDescription}`,
    `Activation date: ${dateLabel(purchasedAt)}`,
    `${purchase.trialDays ? 'Trial ends' : 'Next renewal'}: ${dateLabel(renewalAt)}`,
    `Order reference: ${transactionId}`,
    'Demo only: no money was charged, no payment method was used, and no automatic renewal will occur.',
  ].join('\n')
  const emailRecipient = profile?.email || 'No account email is saved'
  const smsRecipient = purchase.phoneNumber || 'No phone number is saved in your profile'
  const messages = [
    makeMessage(
      `${transactionId}-in-app`,
      'In-app',
      purchase.trialDays ? 'Your demo trial has started' : 'Demo checkout completed — no payment taken',
      details,
      purchasedAt,
      { subscriptionId: transactionId, status: 'new' },
    ),
    makeMessage(
      `${transactionId}-email`,
      'Email preview',
      'Your Wealthstep plan details',
      `DEMO EMAIL PREVIEW — NOT SENT\nTo: ${emailRecipient}\n\n${details}`,
      purchasedAt,
      { subscriptionId: transactionId, status: 'preview' },
    ),
    makeMessage(
      `${transactionId}-sms`,
      'SMS preview',
      'Plan confirmation SMS',
      `DEMO SMS PREVIEW — NOT SENT\nTo: ${smsRecipient}\n\n${details}`,
      purchasedAt,
      { subscriptionId: transactionId, status: 'preview' },
    ),
  ]
  const renewalReminderAt = new Date(renewalAt.getTime() - 7 * 24 * 60 * 60 * 1000)
  messages.push(
    makeMessage(
      `${transactionId}-renewal-email`,
      'Email reminder preview',
      'Renewal reminder scheduled',
      `Demo reminder date: ${dateLabel(renewalAt)} for the ${purchase.planName} plan. ${purchase.trialDays ? `The simulated trial ends; the example price is ${formatCurrency(renewalAmount, purchase.currency)} (${purchase.billingCycle}).` : `The example renewal price is ${formattedAmount} (${purchase.billingCycle}).`} This is only a preview: no payment is scheduled, no money will be charged, and no email is sent.`,
      purchasedAt,
      {
        subscriptionId: transactionId,
        status: 'scheduled',
        scheduledFor: renewalReminderAt.toISOString(),
      },
    ),
    makeMessage(
      `${transactionId}-due-sms`,
      'SMS reminder preview',
      'Demo renewal reminder preview',
      `Example reminder date: ${dateLabel(renewalAt)} for ${purchase.planName}. Example price: ${formatCurrency(renewalAmount, purchase.currency)} (${purchase.billingCycle}). This is only a preview: no renewal, payment, charge, or SMS is scheduled.`,
      purchasedAt,
      {
        subscriptionId: transactionId,
        status: 'scheduled',
        scheduledFor: renewalAt.toISOString(),
      },
    ),
  )

  const transaction = {
    ...subscription,
  }
  const previousSubscription = state.subscription
  const previousMessages = state.messages.map((message) =>
    previousSubscription &&
    message.subscriptionId === previousSubscription.id &&
    message.status === 'scheduled'
      ? { ...message, status: 'cancelled' }
      : message,
  )
  const previousTransactions = state.transactions.map((item) =>
    previousSubscription && item.id === previousSubscription.id
      ? { ...item, status: 'replaced', replacedAt: purchasedAt.toISOString() }
      : item,
  )
  const nextState = {
    subscription,
    transactions: [...previousTransactions, transaction],
    messages: [...messages, ...previousMessages],
  }
  writeState(profile, nextState)
  void syncDemoInbox(profile, previousSubscription).catch((error) => {
    console.error('Unable to sync demo inbox messages:', error)
  })
  return nextState
}

export function cancelDemoRenewal(profile, cancellationRequest) {
  const state = readState(profile)
  if (!state.subscription) throw new Error('There is no active demo plan to cancel.')
  if (state.subscription.cancelAtRenewal) {
    return { state, syncPromise: Promise.resolve({ syncError: '' }) }
  }
  if (
    !cancellationRequest?.reason ||
    !cancellationRequest?.purchaseReference?.trim() ||
    cancellationRequest.purchaseReference.trim().toUpperCase() !== state.subscription.id.toUpperCase() ||
    !Number.isFinite(Number(cancellationRequest?.purchaseAmount)) ||
    !cancellationRequest?.evidence?.path
  ) {
    throw new Error('Choose a reason and provide the purchase reference, amount, and screenshot before submitting.')
  }
  const expectedPaidAmount = getDemoRefundEstimate(state.subscription).paidAmount
  if (Math.abs(Number(cancellationRequest.purchaseAmount) - expectedPaidAmount) > 0.01) {
    throw new Error('The purchase amount does not match this saved plan record.')
  }

  const cancelledAt = new Date()
  const subscription = {
    ...state.subscription,
    cancelAtRenewal: true,
    cancellationRequestedAt: cancelledAt.toISOString(),
    cancellationRequest: {
      reason: cancellationRequest.reason,
      details: cancellationRequest.details || '',
      purchaseReference: cancellationRequest.purchaseReference.trim(),
      purchaseAmount: Number(cancellationRequest.purchaseAmount),
      purchaseDate: state.subscription.purchasedAt,
      expiryDate: state.subscription.renewalAt,
      refundEstimate: cancellationRequest.refundEstimate,
      evidence: cancellationRequest.evidence,
      status: 'review_requested',
      evidenceStatus: 'pending_manual_review',
      requestedAt: cancelledAt.toISOString(),
    },
  }
  const localMessages = [
    makeMessage(
      `${subscription.id}-cancel-${cancelledAt.getTime()}`,
      'In-app',
      'Plan cancellation scheduled',
      [
        `The ${subscription.planName} demo is scheduled to end on ${dateLabel(new Date(subscription.renewalAt))}.`,
        `Reason: ${cancellationRequest.reason}.`,
        `Purchase reference: ${cancellationRequest.purchaseReference.trim()}.`,
        `Purchase amount shown: ${formatCurrency(Number(cancellationRequest.purchaseAmount), state.subscription.currency)}.`,
        `Demo refund estimate: ${cancellationRequest.refundEstimate.refundPercent}% (${formatCurrency(cancellationRequest.refundEstimate.estimatedRefundAmount, cancellationRequest.refundEstimate.currency)}).`,
        `Evidence uploaded: ${cancellationRequest.evidence.fileName} (${cancellationRequest.evidence.path}).`,
        'Demo checkout only: no real payment was taken and no refund will be issued.',
      ].join('\n'),
      cancelledAt,
      {
        subscriptionId: subscription.id,
        status: 'new',
        cancellationReason: cancellationRequest.reason,
        purchaseReference: cancellationRequest.purchaseReference.trim(),
        purchaseAmount: Number(cancellationRequest.purchaseAmount),
        purchaseDate: subscription.purchasedAt,
        expiryDate: subscription.renewalAt,
        refundEstimate: cancellationRequest.refundEstimate,
        evidence: cancellationRequest.evidence,
      },
    ),
    ...state.messages.map((message) =>
      message.subscriptionId === subscription.id && message.status === 'scheduled'
        ? { ...message, status: 'cancelled' }
        : message,
    ),
  ]
  const locallySavedState = { ...state, subscription, messages: localMessages }
  writeState(profile, locallySavedState)

  const syncPromise = (async () => {
    try {
      const cloudMessages = await readBillingMessages(profile)
      const messages = cloudMessages.map((message) =>
        message.subscriptionId === subscription.id && message.status === 'scheduled'
          ? { ...message, status: 'cancelled' }
          : message,
      )
      await saveBillingMessages(profile, messages)
      const nextState = { ...locallySavedState, messages }
      writeState(profile, { ...nextState, messages: [] })
      return { syncError: '' }
    } catch (error) {
      console.error('Unable to sync demo cancellation to the inbox:', error)
      writeState(profile, locallySavedState)
      return {
        syncError: error.message || 'Cancellation is saved on this device, but inbox sync failed.',
      }
    }
  })()

  return { state: locallySavedState, syncPromise }
}
