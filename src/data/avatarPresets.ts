/** Built-in profile pictures. Users pick one of these; custom uploads are not allowed. */
export const AVATAR_PRESETS = Array.from({ length: 9 }, (_, i) => ({
  id: `av${i + 1}`,
  url: `/avatars/av${i + 1}.svg`,
}));

export const avatarUrlFor = (id?: string | null): string | undefined =>
  id && AVATAR_PRESETS.some((a) => a.id === id) ? `/avatars/${id}.svg` : undefined;

export const avatarIdFromUrl = (url?: string): string | undefined =>
  AVATAR_PRESETS.find((a) => a.url === url)?.id;
