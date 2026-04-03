export const initGlobalCallListener = (socket) => {
  socket.on('call:incoming', (data) => {
    window.dispatchEvent(new CustomEvent('incoming_call', { detail: data }));
  });

  socket.on('call:end', (data) => {
    window.dispatchEvent(new CustomEvent('call_end', { detail: data }));
  });
};