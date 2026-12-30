// Profile photo and banner helpers. Files live in the public "avatars" bucket:
// <user id>/avatar-<uuid>.(webp|jpg) and <user id>/banner-<uuid>.(webp|jpg)
const PATH_RE = /^[0-9a-f-]{36}\/(avatar|banner)-[0-9a-f-]{36}\.(webp|jpg)$/i

export function isProfileImagePath(path) {
  return typeof path === 'string' && PATH_RE.test(path)
}

export function profileImageUrl(path) {
  if (!isProfileImagePath(path)) return null
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  return `${base}/storage/v1/object/public/avatars/${path}`
}

export const PROFILE_IMAGE_SPECS = {
  avatar: { width: 512, height: 512, aspect: 1 },
  banner: { width: 1500, height: 500, aspect: 3 },
}
