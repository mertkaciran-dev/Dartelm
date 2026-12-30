import { profileImageUrl } from '@/lib/profile-media'

// Drop-in content for the round/square letter avatars used across the site.
// The parent must be `relative overflow-hidden`; when the profile has a photo,
// it covers the letter.
export default function AvatarFill({ path, letter, alt = '' }) {
  const src = profileImageUrl(path)
  return (
    <>
      <span aria-hidden={src ? 'true' : undefined}>{letter}</span>
      {src ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          draggable="false"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : null}
    </>
  )
}
