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
      emailVerified: false,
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

  const profileReference = doc(
    db,
    "users",
    userCredential.user.uid
  );

  const profileSnapshot = await getDoc(profileReference);

  if (!profileSnapshot.exists()) {
    await signOut(auth);

    throw {
      code: "app/profile-not-found",
      message: "Kullanıcı profili bulunamadı.",
    };
  }

  const profile = profileSnapshot.data();

  if (profile.isBlocked === true) {
    await signOut(auth);

    throw {
      code: "app/user-blocked",
      message: "Kullanıcı hesabı engellenmiş.",
    };
  }

  await reload(userCredential.user);

  return userCredential;
};

export const checkCurrentUserStatus = async (
  user: User
) => {
  try {
    await reload(user);

    const profileReference = doc(
      db,
      "users",
      user.uid
    );

    const profileSnapshot = await getDoc(profileReference);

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

    await signOut(auth);
    return false;
  }
};

export const resetUserPassword = async (
  email: string
) => {
  return sendPasswordResetEmail(
    auth,
    email.trim().toLowerCase()
  );
};

export const logoutUser = async () => {
  return signOut(auth);
};