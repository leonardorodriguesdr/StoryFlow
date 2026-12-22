self.addEventListener('push', (event) => {
  if (!event.data) {
    console.error('StoryFlow push event arrived without a payload.')
    return
  }

  let payload
  try {
    payload = event.data.json()
  } catch (error) {
    console.error('StoryFlow push payload could not be parsed.', error)
    return
  }

  if (typeof payload.title !== 'string' || typeof payload.body !== 'string') {
    console.error('StoryFlow push payload is missing its notification text.')
    return
  }

  event.waitUntil(self.registration.showNotification(payload.title, {
    body: payload.body,
    icon: '/storyflow-icon-192.png',
    badge: '/storyflow-icon-192.png',
    tag: typeof payload.reminderId === 'string' ? `storyflow-${payload.reminderId}` : undefined,
    data: { url: typeof payload.url === 'string' ? payload.url : '/' },
  }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(
    typeof event.notification.data?.url === 'string' ? event.notification.data.url : '/',
    self.location.origin,
  ).href

  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of clients) {
      if (client.url === target && 'focus' in client) return client.focus()
    }
    return self.clients.openWindow(target)
  })())
})
