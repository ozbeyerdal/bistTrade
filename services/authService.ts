import {
  createUserWithEmailAndPassword,
  deleteUser,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  User,
  UserCredential,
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

function createAppError(
  code: string,
  message: string
): AppError {
  return {
    code,
    message,
  };
}

export async function registerUser(
  email: string,
  password: string
): Promise<UserCredential> {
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
        "Yarım kalan kullanıcı silinemedi:",
        deleteError
      );
    }

    throw error;
  }
}

export async function loginUser(
  email: string,
  password: string
): Promise<UserCredential> {
  const normalizedEmail = email.trim().toLowerCase();

  const userCredential =
    await signInWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );

  try {
    await reload(userCredential.user);

    const profileReference = doc(
      db,
      "users",
      userCredential.user.uid
    );

    const profileSnapshot = await getDoc(
      profileReference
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
        "Bu kullanıcı hesabı engellenmiştir."
      );
    }

    return userCredential;
  } catch (error: any) {
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch {}
    }

    throw error;
  }
}

export async function checkCurrentUserStatus(
  user: User
): Promise<boolean> {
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

console.log("UID:", auth.currentUser?.uid);
console.log("PROFILE:", profile);
console.log("isBlocked:", profile.isBlocked);

if (profile.isBlocked === true) {
  await signOut(auth);

  throw createAppError(
    "app/user-blocked",
    "Bu kullanıcı hesabı engellenmiştir."
  );
}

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
}

export async function resendVerificationEmail(): Promise<void> {
  const user = auth.currentUser;

  if (!user) {
    throw createAppError(
      "app/no-current-user",
      "Aktif kullanıcı bulunamadı."
    );
  }

  await reload(user);

  if (!user.emailVerified) {
    await sendEmailVerification(user);
  }
}

export async function refreshEmailVerification(): Promise<boolean> {
  const user = auth.currentUser;

  if (!user) {
    throw createAppError(
      "app/no-current-user",
      "Aktif kullanıcı bulunamadı."
    );
  }

  await reload(user);

  return user.emailVerified;
}

export async function resetUserPassword(
  email: string
): Promise<void> {
  await sendPasswordResetEmail(
    auth,
    email.trim().toLowerCase()
  );
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}