import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  useAuth as useClerkAuth,
  useUser,
} from "@clerk/tanstack-react-start";
import { useSignIn, useSignUp } from "@clerk/tanstack-react-start/legacy";
import type { SessionUser } from "../domain/types";
import { clerkRoleToDomainRole, type DomainRole } from "../domain/role-mapping";
import { configureSupabaseAccessToken } from "../supabase/auth-token";

type AuthContextValue = {
  user: SessionUser | null;
  loading: boolean;
  isSignedIn: boolean;
  role: DomainRole | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
    role: DomainRole;
    phone?: string;
    idType?: "sa-id" | "passport";
    idNumber?: string;
  }) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: SessionUser | null) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Maps a Clerk User object to the domain SessionUser shape.
 * Reads role/phone from publicMetadata (set by the webhook sync layer).
 */
function clerkToSessionUser(clerkUser: {
  id: string;
  firstName: string | null;
  lastName: string | null;
  emailAddresses: Array<{ email: string }>;
  publicMetadata: Record<string, unknown>;
  unsafeMetadata?: Record<string, unknown>;
}): SessionUser {
  const meta = {
    ...(clerkUser.unsafeMetadata ?? {}),
    ...(clerkUser.publicMetadata ?? {}),
  } as Record<string, unknown>;
  const role = clerkRoleToDomainRole(meta.role as DomainRole | undefined);
  const phone = (meta.phone as string) ?? "";
  const status = (meta.status as SessionUser["status"]) ?? "active";
  const createdAt = Date.parse((clerkUser as { createdAt?: string }).createdAt ?? "") || Date.now();

  return {
    id: clerkUser.id,
    firstName: clerkUser.firstName ?? "",
    lastName: clerkUser.lastName ?? "",
    email: clerkUser.emailAddresses[0]?.email ?? "",
    phone,
    role,
    status,
    twoFactorEnabled: false,
    kyc: {
      identityStatus: "unverified",
      faceStatus: "unverified",
      phoneStatus: "unverified",
      driverStatus: "unverified",
      vehicleStatus: "unverified",
      idType: "sa-id",
      idNumber: "",
      licenceNumber: "",
      documents: [],
    },
    emergencyContact: "",
    emergencyNumber: "",
    preferences: { push: true, sms: true, email: true, marketing: false },
    createdAt,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, signOut: clerkSignOut, getToken } = useClerkAuth();
  const { user: clerkUser } = useUser();
  const signInState = useSignIn();
  const signUpState = useSignUp();
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    configureSupabaseAccessToken(getToken);
    return () => configureSupabaseAccessToken(null);
  }, [getToken]);

  useEffect(() => {
    if (!isLoaded) return;
    setUser(clerkUser ? clerkToSessionUser(clerkUser as never) : null);
  }, [isLoaded, clerkUser]);

  const handleSignIn = useCallback(
    async (email: string, password: string) => {
      if (!signInState.isLoaded) throw new Error("Sign-in is not ready yet.");
      const result = await signInState.signIn.create({
        identifier: email,
        password,
        strategy: "password",
      });
      if (result.status === "complete" && result.createdSessionId) {
        await signInState.setActive({ session: result.createdSessionId });
      } else if (result.status === "needs_first_factor") {
        throw new Error("Additional verification required. Please try again.");
      } else {
        throw new Error("Could not sign you in. Check your credentials.");
      }
    },
    [signInState],
  );

  const handleSignUp = useCallback(
    async (params: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      role: DomainRole;
      phone?: string;
      idType?: "sa-id" | "passport";
      idNumber?: string;
    }) => {
      if (!signUpState.isLoaded) throw new Error("Sign-up is not ready yet.");
      const result = await signUpState.signUp.create({
        emailAddress: params.email,
        password: params.password,
        firstName: params.firstName,
        lastName: params.lastName,
        unsafeMetadata: {
          role: params.role,
          phone: params.phone ?? "",
          idType: params.idType,
          idNumber: params.idNumber,
          status: "active",
        },
      });
      if (result.status === "complete" && result.createdSessionId) {
        await signUpState.setActive({ session: result.createdSessionId });
      } else {
        throw new Error("Account created. Please verify your email to continue.");
      }
    },
    [signUpState],
  );

  const handleSignOut = useCallback(async () => {
    await clerkSignOut();
    setUser(null);
  }, [clerkSignOut]);

  const refresh = useCallback(async () => {
    // Clerk sessions auto-refresh; nothing to do beyond re-reading the hook.
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading: !isLoaded,
      isSignedIn: isSignedIn ?? false,
      role: user?.role ?? null,
      signIn: handleSignIn,
      signUp: handleSignUp,
      signOut: handleSignOut,
      refresh,
      setUser,
    }),
    [user, isLoaded, isSignedIn, handleSignIn, handleSignUp, handleSignOut, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

export function useRequireUser(): SessionUser {
  const { user, loading } = useAuth();
  if (loading) throw new Error("loading");
  if (!user) throw new Error("unauthenticated");
  return user;
}