type AccessTokenProvider = () => Promise<string | null>;

let accessTokenProvider: AccessTokenProvider | null = null;

export function configureSupabaseAccessToken(provider: AccessTokenProvider | null): void {
  accessTokenProvider = provider;
}

export async function getSupabaseAccessToken(): Promise<string | null> {
  return accessTokenProvider ? accessTokenProvider() : null;
}
