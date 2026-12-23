// Service worker di Radar: installabilità PWA + Web Push. Un solo service
// worker per tutto il progetto — non crearne un secondo, estendere questo.
// Ancora nessuna cache/offline: install/activate immediati, fetch
// pass-through (richiesto da Chrome per considerare l'app installabile),
// più i handler push/notificationclick per le notifiche (lib/push/send.ts
// lato server, /impostazioni lato client).

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Pass-through: nessuna strategia di cache in questa fase.
});

// Su iOS ogni push DEVE mostrare una notifica visibile: un push "silenzioso"
// (nessuna showNotification) porta il sistema a revocare la subscription.
// Per questo qui non si valuta mai se mostrarla o no, solo cosa mostrare.
self.addEventListener("push", (event) => {
  // Mai "Radar" come titolo: iOS aggiunge già da solo la riga "from Radar"
  // sotto il titolo (non si può togliere) e il nome si leggerebbe due volte.
  let data = { title: "Nuovo avviso", body: "" };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }

  const { title, body, tag, url } = data;

  event.waitUntil(
    self.registration
      .showNotification(title || "Nuovo avviso", {
        body: body || "",
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        tag,
        data: { url },
      })
      .then(aggiornaBadge)
  );
});

// Numero sull'icona in Home (Badging API, iOS 16.4+): quante notifiche di
// Radar sono ancora in attesa. Dove l'API non esiste non succede nulla, e un
// errore qui non deve mai impedire la notifica (già mostrata).
async function aggiornaBadge() {
  try {
    if (!("setAppBadge" in self.navigator)) return;
    const pendenti = await self.registration.getNotifications();
    await self.navigator.setAppBadge(Math.max(pendenti.length, 1));
  } catch {
    // Badge non disponibile o negato: ignorato.
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  // Solo URL same-origin: un payload push arbitrario non deve poter aprire
  // l'app su un dominio esterno. /oggi (la home) resta il fallback. Il segno
  // #da-notifica dice ad AvvioSullaHome di restare sulla pagina della notifica.
  let target = "/oggi";
  const requested = event.notification.data?.url;
  if (requested) {
    try {
      const resolved = new URL(requested, self.location.origin);
      if (resolved.origin === self.location.origin) {
        target = resolved.pathname + resolved.search + (resolved.hash || "#da-notifica");
      }
    } catch {
      // URL non valido: resta il fallback.
    }
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async (clientList) => {
      const client = clientList.find((c) => "focus" in c);
      if (!client) return self.clients.openWindow?.(target);
      // L'app è già aperta: le si chiede di cambiare pagina da sola (AvvioSullaHome),
      // senza ricaricarsi. Ricaricando, iPhone richiederebbe il permesso del
      // microfono. Se non risponde (pagina pubblica o versione vecchia) si naviga.
      const presa = chiediPagina(client, target);
      await client.focus().catch(() => {});
      if (await presa) return;
      try {
        await client.navigate(target);
      } catch {
        await self.clients.openWindow?.(target);
      }
    })
  );
});

function chiediPagina(client, url) {
  return new Promise((resolve) => {
    const canale = new MessageChannel();
    canale.port1.onmessage = () => resolve(true);
    setTimeout(() => resolve(false), 2000);
    client.postMessage({ tipo: "apri-pagina", url }, [canale.port2]);
  });
}
