export function createReference(prefix, sequence) {
  return `${prefix}-${sequence}`;
}

export function createTrackingId() {
  const characters = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let trackingId = "SM-";
  for (let index = 0; index < 6; index += 1) {
    trackingId += characters[Math.floor(Math.random() * characters.length)];
  }
  return trackingId;
}
