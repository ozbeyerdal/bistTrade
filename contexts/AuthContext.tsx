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

import {
  onAuthStateChanged,
  User,
} from "firebase/auth";

import { auth } from "../firebaseConfig";

import {
  checkCurrentUserStatus,
} from "../services/authService";

type AuthContextType = {
  user: User | null;
  loading: boolean;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
});

type AuthProviderProps = {
  children: ReactNode;
};

export function AuthProvider({
  children,
}: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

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

        setUser(isActive ? firebaseUser : null);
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
        const isActive =
          await checkCurrentUserStatus(
            auth.currentUser
          );

        if (!isActive) {
          setUser(null);
        }
      }
    };

    const subscription = AppState.addEventListener(
      "change",
      handleAppStateChange
    );

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}