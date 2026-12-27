export async function syncCustomerToFirestore(profile, customer) {
  if (!profile?.uid) {
    throw new Error('Your account session is unavailable. Please sign in again.')
  }

  const savedCustomer = {
    ...customer,
    uid: profile.uid,
    updatedAt: customer.updatedAt || new Date().toISOString(),
  }
  const [{ doc, setDoc }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('../firestore'),
  ])
  await setDoc(doc(db, 'customers', profile.uid), savedCustomer, { merge: true })
  return savedCustomer
}

export async function syncCustomerPlanToFirestore(profile, planField, planData, updatedAt) {
  if (!profile?.uid) {
    throw new Error('Your account session is unavailable. Please sign in again.')
  }
  if (!['familyPlan', 'educationPlan'].includes(planField)) {
    throw new Error('Unsupported planning section.')
  }

  const timestamp = updatedAt || new Date().toISOString()
  const [{ doc, setDoc }, { db }] = await Promise.all([
    import('firebase/firestore'),
    import('../firestore'),
  ])
  await setDoc(doc(db, 'customers', profile.uid), {
    uid: profile.uid,
    updatedAt: timestamp,
    [planField]: planData,
  }, { merge: true })
}
