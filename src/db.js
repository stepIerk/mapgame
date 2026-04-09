import Dexie from 'dexie';

export const db = new Dexie('MapGameDB');

db.version(1).stores({
  game: 'id'
});