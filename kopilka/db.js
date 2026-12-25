// Shared by the page and the service worker, so both create the same database.
// The name is prefixed because every app on an-mish.github.io shares one origin.
const KDB = {
  _db: null,
  open() {
    return this._db ||= new Promise((ok, fail) => {
      const r = indexedDB.open('kopilka', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        for (const s of ['boards', 'items', 'images', 'thumbs']) d.createObjectStore(s, { keyPath: 'id' });
        d.createObjectStore('pending', { autoIncrement: true });
      };
      r.onsuccess = () => {
        r.result.onclose = () => { this._db = null; };
        ok(r.result);
      };
      r.onerror = () => { this._db = null; fail(r.error); };
    });
  },
  // fn receives a getter for object stores; resolves once the transaction is committed.
  async run(stores, mode, fn) {
    const d = await this.open();
    return new Promise((ok, fail) => {
      const t = d.transaction(stores, mode);
      const req = fn(s => t.objectStore(s));
      t.oncomplete = () => ok(req?.result);
      t.onerror = t.onabort = () => fail(t.error || new Error('Transaction aborted'));
    });
  },
  all(s) { return this.run([s], 'readonly', g => g(s).getAll()); },
  get(s, id) { return this.run([s], 'readonly', g => g(s).get(id)); },
  put(s, v) { return this.run([s], 'readwrite', g => { g(s).put(v); }); },
};
