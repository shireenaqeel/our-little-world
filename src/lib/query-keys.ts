// Query keys shared across features, kept here so features can refresh each
// other's data without importing each other.
export const profileKeys = {
  all: ['profiles'] as const,
  me: (id: string | null) => ['profiles', 'me', id] as const,
};

export const workspaceKeys = {
  all: ['workspace'] as const,
  mine: (userId: string | null) => ['workspace', 'mine', userId] as const,
  invitation: (coupleId: string | undefined) => ['workspace', 'invitation', coupleId] as const,
};
