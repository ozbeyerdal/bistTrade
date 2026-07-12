import {
  onAuthStateChanged,
  User,
} from "firebase/auth";
import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  AppState,
  AppStateStatus,
} from "react-native";

import { auth } from "../firebaseConfig";
import {
  checkCurrentUserStatus,
  refreshEmailVerification,
} from "../services/authService";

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
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const currentUser = auth.currentUser;

    if (!currentUser) {
      setUser(null);
      return null;
    }

    const isActive =
      await checkCurrentUserStatus(currentUser);

    if (!isActive) {
      setUser(null);
      return null;
    }

    await refreshEmailVerification();

    setUser(auth.currentUser);

    return auth.currentUser;
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (firebaseUser) => {
        if (!firebaseUser) {
          setUser(null);
          setLoading(false);
          return;
        }

        const isActive =
          await checkCurrentUserStatus(firebaseUser);

        setUser(isActive ? auth.currentUser : null);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, []);

  useEffect(() => {
    const handleAppStateChange = async (
      nextState: AppStateStatus
    ) => {
      if (
        nextState === "active" &&
        auth.currentUser
      ) {
        await refreshUser();
      }
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange
    );

    return () => subscription.remove();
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

export function useAuth() {
  return useContext(AuthContext);
}