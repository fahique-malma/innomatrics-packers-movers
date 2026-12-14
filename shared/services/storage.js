export function parseStoredCollection(value, key) {
  const parsed = JSON.parse(value);
  if (!Array.isArray(parsed)) {
    throw new TypeError(`Stored ${key} data must be an array.`);
  }
  return parsed;
}

export function parseStoredObject(value, key) {
  const parsed = JSON.parse(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new TypeError(`Stored ${key} data must be an object.`);
  }
  return parsed;
}

export function loadStoredCollection(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? parseStoredCollection(stored, key) : fallback;
  } catch (error) {
    console.error(`Unable to load ${key} from local storage.`, error);
    return fallback;
  }
}

export function loadStoredObject(key, fallback) {
  try {
    const stored = window.localStorage.getItem(key);
    return stored ? parseStoredObject(stored, key) : fallback;
  } catch (error) {
    console.error(`Unable to load ${key} from local storage.`, error);
    return fallback;
  }
}

export function saveStoredValue(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error(`Unable to save ${key} to local storage.`, error);
    return false;
  }
}
