import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import appletFirebaseConfig from '../../firebase-applet-config.json';
import {
  CharacterConfig,
  ChatMessage,
  CoupleEvent,
  CoupleEventType,
  CoupleRoomState,
  MemberState,
  VehicleTier,
} from '../types/game';

/**
 * ============================================================================
 * PANDUAN KONFIGURASI FIREBASE MANUAL (GRATIS)
 * ============================================================================
 * Secara default game ini membaca konfigurasi otomatis dari `firebase-applet-config.json`.
 * Jika Anda ingin memindahkan proyek ke Firebase milik pribadi:
 * 1. Buka https://console.firebase.google.com/ -> Buat Proyek -> Tambah Aplikasi Web
 * 2. Aktifkan Authentication (Google Sign-In) & Cloud Firestore
 * 3. Tempelkan isi `firebaseConfig` Anda di bawah ini dan ubah `USE_MANUAL_CONFIG = true`:
 */
const USE_MANUAL_CONFIG = false;
const MANUAL_FIREBASE_CONFIG = {
  apiKey: 'TEMPEL_API_KEY_DI_SINI',
  authDomain: 'TEMPEL_AUTH_DOMAIN_DI_SINI',
  projectId: 'TEMPEL_PROJECT_ID_DI_SINI',
  storageBucket: 'TEMPEL_STORAGE_BUCKET_DI_SINI',
  messagingSenderId: 'TEMPEL_MESSAGING_SENDER_ID_DI_SINI',
  appId: 'TEMPEL_APP_ID_DI_SINI',
  firestoreDatabaseId: '(default)',
};

const activeConfig = USE_MANUAL_CONFIG ? MANUAL_FIREBASE_CONFIG : appletFirebaseConfig;

const app = initializeApp(activeConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, activeConfig.firestoreDatabaseId);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Koneksi Firestore offline. Cek konfigurasi Firebase Anda.');
      return false;
    }
    return true;
  }
}

export function subscribeAuth(cb: (user: User | null) => void) {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export function generatePermanentPairCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const prefix = clean.slice(0, 4).padEnd(4, 'X');
  const suffix = Math.random().toString(36).substring(2, 6).toUpperCase().replace(/[^A-Z0-9]/g, '7');
  return `${prefix}${suffix}`;
}

export interface StoredUserRecord extends CharacterConfig {
  uid: string;
  pairCode: string;
  coupleId: string;
  partnerUid: string;
  personalMoney: number;
  totalEarned: number;
  vehicleTier: VehicleTier;
}

export async function fetchUserProfile(uid: string): Promise<StoredUserRecord | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      uid: String(d.uid),
      nickname: String(d.nickname),
      role: d.role,
      activityPath: d.activityPath,
      favoriteFood: String(d.favoriteFood),
      favoriteDrink: String(d.favoriteDrink),
      personality: d.personality,
      hairColor: String(d.hairColor || '#2D201B'),
      accessory: d.accessory || 'none',
      jealousyLevel: Number(d.jealousyLevel),
      possessiveLevel: Number(d.possessiveLevel),
      noOppositeSexFriends: Boolean(d.noOppositeSexFriends),
      protectiveLevel: Number(d.protectiveLevel),
      pairCode: String(d.pairCode),
      coupleId: String(d.coupleId || ''),
      partnerUid: String(d.partnerUid || ''),
      personalMoney: Number(d.personalMoney || 150000),
      totalEarned: Number(d.totalEarned || 0),
      vehicleTier: d.vehicleTier || 'ojek',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveUserProfile(
  uid: string,
  config: CharacterConfig,
  existingRecord?: StoredUserRecord | null,
): Promise<StoredUserRecord> {
  const pairCode = existingRecord?.pairCode || generatePermanentPairCode(uid);
  const coupleId = existingRecord?.coupleId || '';
  const partnerUid = existingRecord?.partnerUid || '';
  const personalMoney = existingRecord?.personalMoney ?? 180000;
  const totalEarned = existingRecord?.totalEarned ?? 0;
  const vehicleTier: VehicleTier = existingRecord?.vehicleTier ?? 'ojek';

  const userPayload = {
    uid,
    nickname: config.nickname.trim().slice(0, 32),
    role: config.role,
    activityPath: config.activityPath,
    favoriteFood: config.favoriteFood.trim().slice(0, 40),
    favoriteDrink: config.favoriteDrink.trim().slice(0, 40),
    personality: config.personality,
    hairColor: (config.hairColor || '#2D201B').slice(0, 16),
    accessory: config.accessory || 'none',
    jealousyLevel: Math.round(config.jealousyLevel),
    possessiveLevel: Math.round(config.possessiveLevel),
    noOppositeSexFriends: Boolean(config.noOppositeSexFriends),
    protectiveLevel: Math.round(config.protectiveLevel),
    pairCode,
    coupleId,
    partnerUid,
    personalMoney,
    totalEarned,
    vehicleTier,
    updatedAt: serverTimestamp(),
  };

  try {
    if (!existingRecord) {
      await setDoc(doc(db, 'users', uid), {
        ...userPayload,
        createdAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'pairCodes', pairCode), {
        code: pairCode,
        ownerUid: uid,
        nickname: userPayload.nickname,
        role: userPayload.role,
        isPaired: false,
        coupleId: '',
        partnerUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'users', uid), userPayload);
      if (!coupleId) {
        await updateDoc(doc(db, 'pairCodes', pairCode), {
          nickname: userPayload.nickname,
          role: userPayload.role,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }

  return {
    ...config,
    uid,
    pairCode,
    coupleId,
    partnerUid,
    personalMoney,
    totalEarned,
    vehicleTier,
  };
}

export async function linkCoupleWithCode(
  myRecord: StoredUserRecord,
  targetCodeRaw: string,
): Promise<{ coupleId: string; partnerUid: string }> {
  const targetCode = targetCodeRaw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!targetCode || targetCode.length < 6) {
    throw new Error('Kode pasangan tidak valid.');
  }
  if (targetCode === myRecord.pairCode) {
    throw new Error('Tidak bisa memasukkan kode milik sendiri.');
  }
  if (myRecord.coupleId) {
    throw new Error('Akun kamu sudah terikat permanen dengan pasangan.');
  }

  const targetCodeRef = doc(db, 'pairCodes', targetCode);
  const myCodeRef = doc(db, 'pairCodes', myRecord.pairCode);
  const myUserRef = doc(db, 'users', myRecord.uid);

  let createdCoupleId = '';
  let partnerUid = '';

  try {
    await runTransaction(db, async (tx) => {
      const targetSnap = await tx.get(targetCodeRef);
      if (!targetSnap.exists()) {
        throw new Error('Kode pasangan tidak ditemukan.');
      }
      const td = targetSnap.data();
      if (td.isPaired) {
        throw new Error('Kode ini sudah terikat pasangan lain (ikatan eksklusif aktif).');
      }
      if (td.ownerUid === myRecord.uid) {
        throw new Error('Tidak bisa berpasangan dengan akun sendiri.');
      }

      partnerUid = String(td.ownerUid);
      const sorted = [myRecord.uid, partnerUid].sort();
      createdCoupleId = `cpl_${sorted[0].slice(0, 10)}_${sorted[1].slice(0, 10)}_${Date.now()}`;
      const coupleRef = doc(db, 'couples', createdCoupleId);

      tx.set(coupleRef, {
        userA: partnerUid,
        userB: myRecord.uid,
        status: 'active',
        romanticLevel: 35,
        communicationLevel: 55,
        sharedSavings: 200000,
        housingTier: 'kost',
        livingTogether: false,
        timePriority: 'pasangan',
        dayCount: 1,
        gameHour: 7.5,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(targetCodeRef, {
        isPaired: true,
        coupleId: createdCoupleId,
        partnerUid: myRecord.uid,
        updatedAt: serverTimestamp(),
      });

      tx.update(myCodeRef, {
        isPaired: true,
        coupleId: createdCoupleId,
        partnerUid,
        updatedAt: serverTimestamp(),
      });

      tx.update(myUserRef, {
        coupleId: createdCoupleId,
        partnerUid,
        updatedAt: serverTimestamp(),
      });

      const myMemberRef = doc(db, 'couples', createdCoupleId, 'members', myRecord.uid);
      tx.set(myMemberRef, {
        uid: myRecord.uid,
        nickname: myRecord.nickname,
        role: myRecord.role,
        activityPath: myRecord.activityPath,
        favoriteFood: myRecord.favoriteFood,
        favoriteDrink: myRecord.favoriteDrink,
        personality: myRecord.personality,
        hairColor: myRecord.hairColor || '#2D201B',
        accessory: myRecord.accessory || 'none',
        jealousyLevel: myRecord.jealousyLevel,
        possessiveLevel: myRecord.possessiveLevel,
        noOppositeSexFriends: myRecord.noOppositeSexFriends,
        protectiveLevel: myRecord.protectiveLevel,
        vehicleTier: myRecord.vehicleTier,
        personalMoney: myRecord.personalMoney,
        energy: 92,
        mood: 85,
        location: 'rumah',
        activityLabel: 'Baru bangun pagi di kamar',
        isNgambek: false,
        ngambekReason: '',
        forgotItem: '',
        updatedAt: serverTimestamp(),
      });

      // Placeholder for partner until their client syncs full profile
      const partnerMemberRef = doc(db, 'couples', createdCoupleId, 'members', partnerUid);
      tx.set(partnerMemberRef, {
        uid: partnerUid,
        nickname: String(td.nickname || 'Pasangan'),
        role: td.role === 'cewek' ? 'cewek' : 'cowok',
        activityPath: 'kerja',
        favoriteFood: 'Nasi Goreng Spesial',
        favoriteDrink: 'Es Kopi Susu Gula Aren',
        personality: 'bucin',
        hairColor: '#2D201B',
        accessory: 'none',
        jealousyLevel: 50,
        possessiveLevel: 40,
        noOppositeSexFriends: false,
        protectiveLevel: 65,
        vehicleTier: 'ojek',
        personalMoney: 180000,
        energy: 92,
        mood: 85,
        location: 'rumah',
        activityLabel: 'Menunggu kamu masuk',
        isNgambek: false,
        ngambekReason: '',
        forgotItem: '',
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `pairCodes/${targetCode}`);
  }

  return { coupleId: createdCoupleId, partnerUid };
}

export function subscribePairCodeStatus(
  code: string,
  onPaired: (coupleId: string, partnerUid: string) => void,
) {
  return onSnapshot(
    doc(db, 'pairCodes', code),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      if (d.isPaired && d.coupleId && d.partnerUid) {
        onPaired(String(d.coupleId), String(d.partnerUid));
      }
    },
    (err) => handleFirestoreError(err, OperationType.GET, `pairCodes/${code}`),
  );
}

export async function finalizePartnerMemberSync(myRecord: StoredUserRecord, coupleId: string, partnerUid: string) {
  try {
    await updateDoc(doc(db, 'users', myRecord.uid), {
      coupleId,
      partnerUid,
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'couples', coupleId, 'members', myRecord.uid), {
      uid: myRecord.uid,
      nickname: myRecord.nickname,
      role: myRecord.role,
      activityPath: myRecord.activityPath,
      favoriteFood: myRecord.favoriteFood,
      favoriteDrink: myRecord.favoriteDrink,
      personality: myRecord.personality,
      hairColor: myRecord.hairColor || '#2D201B',
      accessory: myRecord.accessory || 'none',
      jealousyLevel: myRecord.jealousyLevel,
      possessiveLevel: myRecord.possessiveLevel,
      noOppositeSexFriends: myRecord.noOppositeSexFriends,
      protectiveLevel: myRecord.protectiveLevel,
      vehicleTier: myRecord.vehicleTier,
      personalMoney: myRecord.personalMoney,
      energy: 92,
      mood: 85,
      location: 'rumah',
      activityLabel: 'Siap memulai hari',
      isNgambek: false,
      ngambekReason: '',
      forgotItem: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `couples/${coupleId}/members/${myRecord.uid}`);
  }
}

export function subscribeCoupleRoom(
  coupleId: string,
  onUpdate: (room: CoupleRoomState) => void,
) {
  return onSnapshot(
    doc(db, 'couples', coupleId),
    (snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      onUpdate({
        coupleId,
        userA: String(d.userA),
        userB: String(d.userB),
        status: d.status === 'broken' ? 'broken' : 'active',
        romanticLevel: Number(d.romanticLevel),
        communicationLevel: Number(d.communicationLevel),
        sharedSavings: Number(d.sharedSavings),
        housingTier: d.housingTier,
        livingTogether: Boolean(d.livingTogether),
        timePriority: d.timePriority,
        dayCount: Number(d.dayCount),
        gameHour: Number(d.gameHour),
      });
    },
    (err) => handleFirestoreError(err, OperationType.GET, `couples/${coupleId}`),
  );
}

export function subscribeCoupleMembers(
  coupleId: string,
  onUpdate: (members: Record<string, MemberState>) => void,
) {
  return onSnapshot(
    collection(db, 'couples', coupleId, 'members'),
    (snap) => {
      const map: Record<string, MemberState> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        map[docSnap.id] = {
          uid: String(d.uid),
          nickname: String(d.nickname),
          role: d.role,
          activityPath: d.activityPath,
          favoriteFood: String(d.favoriteFood),
          favoriteDrink: String(d.favoriteDrink),
          personality: d.personality,
          hairColor: String(d.hairColor || '#2D201B'),
          accessory: d.accessory || 'none',
          jealousyLevel: Number(d.jealousyLevel),
          possessiveLevel: Number(d.possessiveLevel),
          noOppositeSexFriends: Boolean(d.noOppositeSexFriends),
          protectiveLevel: Number(d.protectiveLevel),
          vehicleTier: d.vehicleTier,
          personalMoney: Number(d.personalMoney),
          totalEarned: 0,
          energy: Number(d.energy),
          mood: Number(d.mood),
          location: d.location,
          activityLabel: String(d.activityLabel),
          isNgambek: Boolean(d.isNgambek),
          ngambekReason: String(d.ngambekReason || ''),
          forgotItem: String(d.forgotItem || ''),
          companionType: 'none',
        };
      });
      onUpdate(map);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `couples/${coupleId}/members`),
  );
}

export function subscribeCoupleMessages(
  coupleId: string,
  onUpdate: (msgs: ChatMessage[]) => void,
) {
  const q = query(
    collection(db, 'couples', coupleId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ChatMessage[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          senderUid: String(d.senderUid),
          senderName: String(d.senderName),
          text: String(d.text),
          kind: d.kind,
          createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
        });
      });
      onUpdate(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `couples/${coupleId}/messages`),
  );
}

export function subscribeCoupleEvents(
  coupleId: string,
  onUpdate: (events: CoupleEvent[]) => void,
) {
  const q = query(
    collection(db, 'couples', coupleId, 'events'),
    orderBy('createdAt', 'desc'),
    limit(20),
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CoupleEvent[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          id: docSnap.id,
          fromUid: String(d.fromUid),
          toUid: String(d.toUid),
          type: d.type,
          title: String(d.title),
          detail: String(d.detail),
          amount: Number(d.amount || 0),
          itemName: String(d.itemName || ''),
          isFavoriteMatch: Boolean(d.isFavoriteMatch),
          status: d.status,
          createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
        });
      });
      onUpdate(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `couples/${coupleId}/events`),
  );
}

export async function pushCoupleRoomPatch(
  coupleId: string,
  patch: Partial<Omit<CoupleRoomState, 'coupleId' | 'userA' | 'userB'>>,
) {
  try {
    await updateDoc(doc(db, 'couples', coupleId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `couples/${coupleId}`);
  }
}

export async function pushMemberStatePatch(
  coupleId: string,
  memberUid: string,
  patch: Partial<
    Pick<
      MemberState,
      | 'personalMoney'
      | 'energy'
      | 'mood'
      | 'location'
      | 'activityLabel'
      | 'isNgambek'
      | 'ngambekReason'
      | 'forgotItem'
      | 'vehicleTier'
    >
  >,
) {
  try {
    await updateDoc(doc(db, 'couples', coupleId, 'members', memberUid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `couples/${coupleId}/members/${memberUid}`);
  }
}

export async function sendCoupleMessage(
  coupleId: string,
  senderUid: string,
  senderName: string,
  text: string,
  kind: ChatMessage['kind'] = 'chat',
) {
  try {
    await addDoc(collection(db, 'couples', coupleId, 'messages'), {
      senderUid,
      senderName: senderName.slice(0, 32),
      text: text.slice(0, 300),
      kind,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `couples/${coupleId}/messages`);
  }
}

export async function createCoupleEvent(
  coupleId: string,
  payload: {
    fromUid: string;
    toUid: string;
    type: CoupleEventType;
    title: string;
    detail: string;
    amount?: number;
    itemName?: string;
    isFavoriteMatch?: boolean;
  },
) {
  try {
    await addDoc(collection(db, 'couples', coupleId, 'events'), {
      fromUid: payload.fromUid,
      toUid: payload.toUid,
      type: payload.type,
      title: payload.title.slice(0, 80),
      detail: payload.detail.slice(0, 180),
      amount: Math.max(0, Math.round(payload.amount || 0)),
      itemName: (payload.itemName || '').slice(0, 60),
      isFavoriteMatch: Boolean(payload.isFavoriteMatch),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `couples/${coupleId}/events`);
  }
}

export async function resolveCoupleEvent(
  coupleId: string,
  eventId: string,
  status: CoupleEvent['status'],
) {
  try {
    await updateDoc(doc(db, 'couples', coupleId, 'events', eventId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `couples/${coupleId}/events/${eventId}`);
  }
}

export async function resetBrokenCoupleUser(uid: string, pairCode: string) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      coupleId: '',
      partnerUid: '',
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'pairCodes', pairCode), {
      isPaired: false,
      coupleId: '',
      partnerUid: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}
