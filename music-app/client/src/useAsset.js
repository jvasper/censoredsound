// Resolves /uploads/... paths to absolute URL in Electron builds
const uploadsBase = import.meta.env.VITE_UPLOADS_BASE || '';

export function assetUrl(path) {
  if (!path) return null;
  if (path.startsWith('http')) return path;
  return uploadsBase + path;
}
