import {
  createUserWithEmailAndPassword,
  deleteUser,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User,
} from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";

import { auth, db } from "../firebaseConfig";

export type AppError = {
  code: string;
  message: string;
};

const createAppError = (
  code: string,
  message: string
): AppError => {
  return { code, message };
};

export const registerUser = async (
  email: string,
  password: string
) => {
  const normalizedEmail = email.trim().toLowerCase();

  const userCredential =
    await createUserWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );

  const user = userCredential.user;

  try {
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      email: normalizedEmail,
      displayName: "",
      role: "user",
      isBlocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await sendEmailVerification(user);

    return userCredential;
  } catch (error) {
    try {
      await deleteUser(user);
    } catch (deleteError) {
      console.log(
        "Yarım kalan hesap silinemedi:",
        deleteError
      );
    }

    throw error;
  }
};

export const loginUser = async (
  email: string,
  password: string
) => {
  const userCredential =
    await signInWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );

  const user = userCredential.user;

  try {
    await reload(user);

    const profileSnapshot = await getDoc(
      doc(db, "users", user.uid)
    );

    if (!profileSnapshot.exists()) {
      await signOut(auth);

      throw createAppError(
        "app/profile-not-found",
        "Kullanıcı profili bulunamadı."
      );
    }

    const profile = profileSnapshot.data();

    if (profile.isBlocked === true) {
      await signOut(auth);

      throw createAppError(
        "app/user-blocked",
        "Bu kullanıcı hesabı engellenmiş."
      );
    }

    return userCredential;
  } catch (error: any) {
    if (
      error?.code !== "app/profile-not-found" &&
      error?.code !== "app/user-blocked"
    ) {
      try {
        await signOut(auth);
      } catch {}
    }

    throw error;
  }
};

export const resendVerificationEmail = async () => {
  const user = auth.currentUser;

  if (!user) {
    throw createAppError(
      "app/no-current-user",
      "Aktif kullanıcı bulunamadı."
    );
  }

  await reload(user);

  if (user.emailVerified) {
    return;
  }

  await sendEmailVerification(user);
};

export const refreshEmailVerification = async () => {
  const user = auth.currentUser;

  if (!user) {
    throw createAppError(
      "app/no-current-user",
      "Aktif kullanıcı bulunamadı."
    );
  }

  await reload(user);

  return user.emailVerified;
};

export const checkCurrentUserStatus = async (
  user: User
): Promise<boolean> => {
  try {
    await reload(user);

    const profileSnapshot = await getDoc(
      doc(db, "users", user.uid)
    );

    if (!profileSnapshot.exists()) {
      await signOut(auth);
      return false;
    }

    const profile = profileSnapshot.data();

    if (profile.isBlocked === true) {
      await signOut(auth);
      return false;
    }

    return true;
  } catch (error: any) {
    console.log(
      "Kullanıcı durum kontrolü:",
      error?.code,
      error?.message
    );

    try {
      await signOut(auth);
    } catch {}

    return false;
  }
};

export const resetUserPassword = async (
  email: string
) => {
  await sendPasswordResetEmail(
    auth,
    email.trim().toLowerCase()
  );
};

export const logoutUser = async () => {
  await signOut(auth);
};