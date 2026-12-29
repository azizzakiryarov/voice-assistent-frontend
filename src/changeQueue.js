// Saves changes to the same task one at a time and in the order they were made. The backend writes the
// whole task each time, so two changes at once could undo each other.
export function createChangeQueue() {
  const latest = new Map(); // task id -> a promise that settles when its latest change is saved
  let count = 0;
  const allSaved = () => Promise.all(latest.values());

  return {
    allSaved,

    // One task id, or a list of ids for a change that touches several tasks.
    save(ids, request) {
      count += 1;
      const changed = [ids].flat();
      const result = Promise.all(changed.map(id => latest.get(id))).then(() => request());
      const settled = result.catch(() => {});
      changed.forEach(id => latest.set(id, settled));
      return result;
    },

    // What was read before the latest change was saved would undo that change on the screen, so it is read again.
    async read(request) {
      let countBefore;
      let value;
      do {
        countBefore = count;
        await allSaved();
        value = await request();
      } while (countBefore !== count);
      return value;
    },
  };
}
