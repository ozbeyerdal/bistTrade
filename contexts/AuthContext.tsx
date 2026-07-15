import {
  onAuthStateChanged,
  signOut,
  User,
} from "firebase/auth";
import {
  doc,
  onSnapshot,
} from "firebase/firestore";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";

import { auth, db } from "../firebaseConfig";

type AuthContextType = {
  user: User | null;
  loading: boolean;
  refreshUser: () => Promise<User | null>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  refreshUser: async () => null,
});

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(
    null
  );

  const [loading, setLoading] = useState(true);

  const refreshUser = async (): Promise<User | null> => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setUser(null);
      return null;
    }

    try {
      await currentUser.reload();

      const refreshedUser = auth.currentUser;

      setUser(refreshedUser);

      return refreshedUser;
    } catch {
      await signOut(auth);
      setUser(null);

      return null;
    }
  };

  useEffect(() => {
    let unsubscribeProfile:
      | (() => void)
      | undefined;

    const unsubscribeAuth = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        if (unsubscribeProfile) {
          unsubscribeProfile();
          unsubscribeProfile = undefined;
        }

        if (!firebaseUser) {
          setUser(null);
          setLoading(false);
          return;
        }

        const profileReference = doc(
          db,
          "users",
          firebaseUser.uid
        );

        unsubscribeProfile = onSnapshot(
          profileReference,
          async (profileSnapshot) => {
            if (!profileSnapshot.exists()) {
              try {
                await signOut(auth);
              } finally {
                setUser(null);
                setLoading(false);
              }

              return;
            }

            const profile = profileSnapshot.data();

            if (profile.isBlocked === true) {
              try {
                await signOut(auth);
              } finally {
                setUser(null);
                setLoading(false);
              }

              return;
            }

            setUser(auth.currentUser);
            setLoading(false);
          },
          async (error) => {
            console.log(
              "Kullanıcı profili dinleme hatası:",
              error
            );

            try {
              await signOut(auth);
            } finally {
              setUser(null);
              setLoading(false);
            }
          }
        );
      }
    );

    return () => {
      unsubscribeAuth();

      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  return useContext(AuthContext);
}