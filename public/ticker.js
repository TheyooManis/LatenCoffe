// Steady timer for the order alerts, see order-alerts.tsx.
self.onmessage = (event) => {
  setInterval(() => self.postMessage(null), event.data);
};
