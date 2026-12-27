const admin = require('firebase-admin')
const functions = require('firebase-functions/v1')

admin.initializeApp()

exports.deleteInboxOnAuthUserDeleted = functions.auth.user().onDelete(async (user) => {
  const inbox = admin.firestore()
    .collection('users')
    .doc(user.uid)
    .collection('inbox')

  while (true) {
    const messages = await inbox.limit(400).get()
    if (messages.empty) return

    const batch = admin.firestore().batch()
    messages.docs.forEach((message) => batch.delete(message.ref))
    await batch.commit()
  }
})
