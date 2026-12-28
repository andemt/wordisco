// Demons rum. Ser ut som en WebSocket för room.js, men inget rum finns på servern: läget ligger i sessionStorage
// och skickas med när spelaren gör något. Svaret innehåller också allt som händer sedan, med tider, och det
// spelas upp här. Se src/demo-state.ts.

import { api, demoStore } from "/ui.js";

export function demoSocket(lang, settings) {
  let state = demoStore.get("room");
  let updates = [];            // det som inte har hänt än, i tidsordning
  let offset = 0;              // serverns klocka minus min
  let timer;
  let work = Promise.resolve();
  const now = () => Date.now() + offset;
  const tell = (message) => socket.onmessage({ data: JSON.stringify(message) });

  /** Visar det som har hänt, och väntar på nästa */
  function play() {
    clearTimeout(timer);
    while (updates.length && updates[0].now <= now()) tell({ ...updates.shift(), now: now() });
    if (updates.length) timer = setTimeout(play, updates[0].now - now());
  }

  async function ask(message) {
    if (socket.readyState !== WebSocket.OPEN) return;
    clearTimeout(timer);       // svaret börjar om från nu, så inget får hinna visas emellan
    try {
      const answer = await api("/api/demo", { state, lang, settings, message });
      if (socket.readyState !== WebSocket.OPEN) return;
      ({ state, updates } = answer);
      offset = answer.now - Date.now();
      demoStore.set("room", state);
    } catch (error) {
      if (socket.readyState !== WebSocket.OPEN) return;
      const joining = message.type === "join";
      // Ingen kontakt, eller en ny version av spelet. room.js går med igen, och är läget för gammalt börjar det om nedan.
      if (!error.code || (error.code === "old_state" && !joining)) {
        socket.close();
        return socket.onclose({});
      }
      if (state && joining && error.code !== "bad_name") {   // läget går inte att använda, så börja om
        state = null;
        return ask(message);
      }
      tell({ type: "error", code: error.code });
    }
    play();
  }

  const socket = {
    readyState: WebSocket.CONNECTING,
    send(data) {
      if (data === "ping") return socket.onmessage({ data: "pong" });
      const message = JSON.parse(data);
      if (message.type === "leave") {
        demoStore.set("room", null);
        return socket.close();
      }
      // Ett i taget, för varje svar bygger på läget från det förra
      work = work.then(() => ask(message));
    },
    close() {
      socket.readyState = WebSocket.CLOSED;
      clearTimeout(timer);
    },
    /** Rundans ord per språk, till knappen med ögat */
    words: () => state?.room.words ?? {},
  };
  setTimeout(() => {
    if (socket.readyState !== WebSocket.CONNECTING) return;
    socket.readyState = WebSocket.OPEN;
    socket.onopen();
  });
  return socket;
}
