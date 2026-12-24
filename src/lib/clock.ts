/** Keeps the browser clock aligned with the server so countdowns agree on every screen. */
export const clock = {
  offset: 0,
  sync(serverTime: number) {
    clock.offset = serverTime - Date.now();
  },
  now() {
    return Date.now() + clock.offset;
  },
};
