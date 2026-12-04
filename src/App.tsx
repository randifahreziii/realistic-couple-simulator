import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioSettings, soundEngine } from './audio/soundEngine';
import { AuthScreen } from './components/AuthScreen';
import { BreakupRecapModal } from './components/BreakupRecapModal';
import { CharacterCreator } from './components/CharacterCreator';
import { CityMapModal } from './components/CityMapModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GraphicsAudioModal } from './components/GraphicsAudioModal';
import { ActivePromptCard, HudOverlay } from './components/HudOverlay';
import { PhoneCallOverlay } from './components/PhoneCallOverlay';
import { PhoneModal, PhoneTab } from './components/PhoneModal';
import { SleepAlarmModal } from './components/SleepAlarmModal';
import {
  StoredUserRecord,
  createCoupleEvent,
  fetchUserProfile,
  finalizePartnerMemberSync,
  linkCoupleWithCode,
  pushCoupleRoomPatch,
  pushMemberStatePatch,
  resetBrokenCoupleUser,
  resolveCoupleEvent,
  saveUserProfile,
  sendCoupleMessage,
  signInWithGoogle,
  signOutAccount,
  subscribeAuth,
  subscribeCoupleEvents,
  subscribeCoupleMembers,
  subscribeCoupleMessages,
  subscribeCoupleRoom,
  subscribePairCodeStatus,
  testFirestoreConnection,
} from './services/firebaseClient';
import {
  FORGOTTEN_ITEMS,
  createAiPartnerProfile,
  filterProfanity,
  generateAiPartnerReply,
  generateCallReplyText,
  generateDrivingBanter,
} from './services/partnerAI';
import {
  ClayWorldScene,
  loadSavedGraphicsQuality,
  saveGraphicsQuality,
} from './three/ClayWorldScene';
import {
  CharacterConfig,
  CharacterPose,
  ChatMessage,
  CoupleEvent,
  CoupleRoomState,
  DateDestinationOption,
  DrivingSession,
  FurnitureBumpEvent,
  GraphicsQuality,
  HOUSING_CATALOG,
  HousingTier,
  LOCATION_LABELS,
  MemberState,
  NearbyInteractable,
  SceneLocationId,
  ThoughtBubble,
  TimePriority,
  VEHICLE_CATALOG,
  VIRAL_SPOTS,
  VehicleTier,
  ViralSpot,
} from './types/game';

const INITIAL_DRIVING: DrivingSession = {
  active: false,
  purpose: 'antar',
  origin: 'rumah',
  destination: 'kafe',
  destinationLabel: 'Kafe Nongkrong',
  progress: 0,
  speed: 0,
  fuel: 85,
  laneOffset: 0,
  pitStopTriggered: 'none',
  pitStopResolved: false,
  together: true,
  dialogueIndex: 0,
  dateChoiceMade: false,
};

function makeInitialPlayer(uid: string, cfg: CharacterConfig): MemberState {
  return {
    ...cfg,
    uid,
    personalMoney: 200000,
    totalEarned: 0,
    vehicleTier: cfg.role === 'cowok' ? 'ojek' : 'ojek',
    energy: 92,
    mood: 85,
    location: 'rumah',
    activityLabel: 'Baru bangun pagi di kamar',
    isNgambek: false,
    ngambekReason: '',
    forgotItem: '',
    companionType: 'none',
  };
}

export default function App() {
  const [screen, setScreen] = useState<'auth' | 'creator' | 'game'>('auth');
  const [mode, setMode] = useState<'solo' | 'online'>('solo');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [onlineUid, setOnlineUid] = useState<string | null>(null);
  const [storedUser, setStoredUser] = useState<StoredUserRecord | null>(null);
  const [pairLoading, setPairLoading] = useState(false);
  const [pairError, setPairError] = useState<string | null>(null);

  // Active Game State
  const [player, setPlayer] = useState<MemberState>(() =>
    makeInitialPlayer('solo_player', {
      nickname: 'Kamu',
      role: 'cowok',
      activityPath: 'kerja',
      favoriteFood: 'Nasi Goreng Spesial',
      favoriteDrink: 'Es Kopi Susu Gula Aren',
      personality: 'bucin',
      hairColor: '#2D201B',
      accessory: 'none',
      jealousyLevel: 50,
      possessiveLevel: 45,
      noOppositeSexFriends: false,
      protectiveLevel: 75,
    }),
  );
  const [partner, setPartner] = useState<MemberState | null>(null);
  const [room, setRoom] = useState<CoupleRoomState>({
    coupleId: 'solo_room',
    userA: 'solo_player',
    userB: 'ai_partner',
    status: 'active',
    romanticLevel: 35,
    communicationLevel: 55,
    sharedSavings: 250000,
    housingTier: 'kost',
    livingTogether: false,
    timePriority: 'pasangan',
    dayCount: 1,
    gameHour: 7.5,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [events, setEvents] = useState<CoupleEvent[]>([]);
  const [bubbles, setBubbles] = useState<ThoughtBubble[]>([]);
  const [driving, setDriving] = useState<DrivingSession>(INITIAL_DRIVING);
  const [activePrompt, setActivePrompt] = useState<ActivePromptCard | null>(null);
  const [nearbyInteractable, setNearbyInteractable] = useState<NearbyInteractable | null>(null);
  const [cityMapOpen, setCityMapOpen] = useState(false);
  const [navTarget, setNavTarget] = useState<SceneLocationId | null>(null);

  const [phoneModalTab, setPhoneModalTab] = useState<PhoneTab | null>(null);
  const [activePhoneCall, setActivePhoneCall] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() =>
    loadSavedGraphicsQuality(),
  );
  const [audioSettings, setAudioSettings] = useState<AudioSettings>(() =>
    soundEngine.getSettings(),
  );
  const [timeSpeed, setTimeSpeed] = useState<1 | 2>(1);
  const [characterPose, setCharacterPose] = useState<CharacterPose>('idle');
  const [bumpEvent, setBumpEvent] = useState<FurnitureBumpEvent | null>(null);
  const [sleepAlarmOpen, setSleepAlarmOpen] = useState(false);
  const [viralSpot, setViralSpot] = useState<ViralSpot | null>(null);

  const eveningPromptedDayRef = useRef(0);
  const viralPromptedDayRef = useRef(0);
  const interactedTodayRef = useRef(false);
  const bumpTimeoutRef = useRef<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);
  const driveControlsRef = useRef({
    gas: false,
    brake: false,
    left: false,
    right: false,
  });
  const joystickMoveRef = useRef({ x: 0, y: 0 });
  const wasdKeysRef = useRef({ w: false, a: false, s: false, d: false });

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ClayWorldScene | null>(null);

  // Latest state refs for clean interval ticks
  const playerRef = useRef(player);
  const partnerRef = useRef(partner);
  const roomRef = useRef(room);
  const drivingRef = useRef(driving);
  playerRef.current = player;
  partnerRef.current = partner;
  roomRef.current = room;
  drivingRef.current = driving;

  const addBubble = useCallback(
    (speaker: 'player' | 'partner', name: string, text: string, tone: ThoughtBubble['tone'] = 'normal') => {
      soundEngine.playPop();
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setBubbles((prev) => [...prev.slice(-3), { id, speaker, name, text, tone }]);
      window.setTimeout(() => {
        setBubbles((prev) => prev.filter((b) => b.id !== id));
      }, 4800);
    },
    [],
  );

  const pushChatMsg = useCallback(
    async (senderUid: string, senderName: string, rawText: string, kind: ChatMessage['kind'] = 'chat') => {
      const clean = filterProfanity(rawText);
      if (mode === 'online' && roomRef.current.coupleId && roomRef.current.coupleId !== 'solo_room') {
        await sendCoupleMessage(roomRef.current.coupleId, senderUid, senderName, clean, kind);
      } else {
        setMessages((prev) => [
          ...prev.slice(-50),
          {
            id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderUid,
            senderName,
            text: clean,
            kind,
            createdAtMs: Date.now(),
          },
        ]);
      }
    },
    [mode],
  );

  // Boot Firebase check
  useEffect(() => {
    testFirestoreConnection().catch(() => {});
    const unsub = subscribeAuth(async (user) => {
      if (!user) {
        setOnlineUid(null);
        return;
      }
      setOnlineUid(user.uid);
      setMode('online');
      setAuthLoading(true);
      try {
        const rec = await fetchUserProfile(user.uid);
        setStoredUser(rec);
        if (rec) {
          setPlayer(makeInitialPlayer(rec.uid, rec));
          if (rec.coupleId) {
            setRoom((r) => ({ ...r, coupleId: rec.coupleId }));
            setScreen('game');
          } else {
            setScreen('creator');
          }
        } else {
          setScreen('creator');
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Gagal memuat profil.');
      } finally {
        setAuthLoading(false);
      }
    });
    return () => unsub();
  }, []);

  // Listen to pairCode in creator while unpaired (so partner pairing auto-enters game!)
  useEffect(() => {
    if (mode !== 'online' || !storedUser || storedUser.coupleId) return;
    const unsub = subscribePairCodeStatus(storedUser.pairCode, async (coupleId, partnerUid) => {
      await finalizePartnerMemberSync(storedUser, coupleId, partnerUid);
      setStoredUser((prev) => (prev ? { ...prev, coupleId, partnerUid } : prev));
      setRoom((r) => ({ ...r, coupleId }));
      soundEngine.playRomanticChime();
      setScreen('game');
    });
    return () => unsub();
  }, [mode, storedUser]);

  // Real-time couple sync listeners in Online Mode
  useEffect(() => {
    if (mode !== 'online' || screen !== 'game' || !storedUser?.coupleId || !onlineUid) {
      return;
    }
    const cId = storedUser.coupleId;
    const unsubRoom = subscribeCoupleRoom(cId, (nextRoom) => {
      setRoom(nextRoom);
    });
    const unsubMembers = subscribeCoupleMembers(cId, (membersMap) => {
      const me = membersMap[onlineUid];
      if (me) {
        setPlayer((prev) => ({
          ...prev,
          ...me,
          companionType: prev.companionType,
        }));
      }
      const otherEntry = Object.values(membersMap).find((m) => m.uid !== onlineUid);
      if (otherEntry) {
        setPartner(otherEntry);
      }
    });
    const unsubMsgs = subscribeCoupleMessages(cId, (nextMsgs) => {
      setMessages(nextMsgs);
    });
    const unsubEvents = subscribeCoupleEvents(cId, (nextEvents) => {
      setEvents(nextEvents);
    });

    return () => {
      unsubRoom();
      unsubMembers();
      unsubMsgs();
      unsubEvents();
    };
  }, [mode, screen, storedUser?.coupleId, onlineUid]);

  const pushCombinedWalkInput = useCallback(() => {
    const k = wasdKeysRef.current;
    const kx = (k.d ? 1 : 0) - (k.a ? 1 : 0);
    const ky = (k.w ? 1 : 0) - (k.s ? 1 : 0);
    const jx = joystickMoveRef.current.x;
    const jy = joystickMoveRef.current.y;
    const x = Math.abs(jx) > 0.05 ? jx : kx;
    const y = Math.abs(jy) > 0.05 ? jy : ky;
    sceneRef.current?.setMoveInput(x, y);
  }, []);

  // Initialize Three.js ClayWorldScene once when entering game
  useEffect(() => {
    if (screen !== 'game') return;
    const mount = canvasMountRef.current;
    if (!mount) return;
    const world = new ClayWorldScene(mount, graphicsQuality, {
      onProximityChange: (nearby) => {
        setNearbyInteractable(nearby);
      },
      onFurnitureBump: (hit) => {
        soundEngine.playPop();
        const evt: FurnitureBumpEvent = {
          id: `bump_${Date.now()}`,
          objectId: hit.id,
          objectLabel: hit.label,
          reportText: `Ayangg aku barusan nabrak ${hit.label.toLowerCase()} sakit banget 😭`,
        };
        setBumpEvent(evt);
        if (bumpTimeoutRef.current) window.clearTimeout(bumpTimeoutRef.current);
        bumpTimeoutRef.current = window.setTimeout(() => {
          setBumpEvent(null);
        }, 5500);
      },
      onCancelPose: () => {
        setCharacterPose('idle');
      },
    });
    sceneRef.current = world;
    return () => {
      if (bumpTimeoutRef.current) window.clearTimeout(bumpTimeoutRef.current);
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
      world.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Push React state to 3D scene without re-creating canvas
  useEffect(() => {
    if (screen !== 'game' || !sceneRef.current) return;
    const partnerTogether =
      Boolean(partner) &&
      !driving.active &&
      ((room.livingTogether &&
        player.location === 'rumah' &&
        partner?.location === 'rumah') ||
        (player.location === 'rumah_pasangan' &&
          (partner?.location === 'rumah' || partner?.location === 'rumah_pasangan')) ||
        (player.location !== 'rumah' &&
          player.location !== 'rumah_pasangan' &&
          partner?.location === player.location));

    sceneRef.current.syncState({
      location: player.location,
      housingTier: room.housingTier,
      gameHour: room.gameHour,
      player,
      partner,
      partnerTogetherHere: partnerTogether,
      pose: characterPose,
      driving,
      quality: graphicsQuality,
    });
  }, [
    screen,
    player,
    partner,
    room.housingTier,
    room.gameHour,
    room.livingTogether,
    characterPose,
    driving,
    graphicsQuality,
  ]);

  // Keyboard controls for BOTH Free-Roam Walking (WASD/Arrows) & 3D Driving
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const lower = e.key.toLowerCase();
      if (drivingRef.current.active) {
        if (e.key === 'ArrowUp' || lower === 'w') driveControlsRef.current.gas = true;
        if (e.key === 'ArrowDown' || lower === 's') driveControlsRef.current.brake = true;
        if (e.key === 'ArrowLeft' || lower === 'a') driveControlsRef.current.left = true;
        if (e.key === 'ArrowRight' || lower === 'd') driveControlsRef.current.right = true;
        if (e.key === ' ') {
          e.preventDefault();
          soundEngine.playHorn(playerRef.current.vehicleTier === 'mobil');
        }
        return;
      }

      if (e.key === 'ArrowUp' || lower === 'w') {
        wasdKeysRef.current.w = true;
        pushCombinedWalkInput();
      }
      if (e.key === 'ArrowDown' || lower === 's') {
        wasdKeysRef.current.s = true;
        pushCombinedWalkInput();
      }
      if (e.key === 'ArrowLeft' || lower === 'a') {
        wasdKeysRef.current.a = true;
        pushCombinedWalkInput();
      }
      if (e.key === 'ArrowRight' || lower === 'd') {
        wasdKeysRef.current.d = true;
        pushCombinedWalkInput();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const lower = e.key.toLowerCase();
      if (e.key === 'ArrowUp' || lower === 'w') {
        driveControlsRef.current.gas = false;
        wasdKeysRef.current.w = false;
      }
      if (e.key === 'ArrowDown' || lower === 's') {
        driveControlsRef.current.brake = false;
        wasdKeysRef.current.s = false;
      }
      if (e.key === 'ArrowLeft' || lower === 'a') {
        driveControlsRef.current.left = false;
        wasdKeysRef.current.a = false;
      }
      if (e.key === 'ArrowRight' || lower === 'd') {
        driveControlsRef.current.right = false;
        wasdKeysRef.current.d = false;
      }
      pushCombinedWalkInput();
    };

    const onBlur = () => {
      driveControlsRef.current = { gas: false, brake: false, left: false, right: false };
      wasdKeysRef.current = { w: false, a: false, s: false, d: false };
      joystickMoveRef.current = { x: 0, y: 0 };
      sceneRef.current?.setMoveInput(0, 0);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [pushCombinedWalkInput]);

  // Main Simulation Tick (4 minutes per in-game day = ~0.0708 gameHour/sec at 1x)
  useEffect(() => {
    if (screen !== 'game' || room.status === 'broken') return;

    const timer = window.setInterval(() => {
      // 1. Advance game clock
      setRoom((prev) => {
        if (prev.status === 'broken') return prev;
        const deltaHour = (17 / 240) * 0.25 * timeSpeed; // tick every 250ms
        let nextHour = prev.gameHour + deltaHour;
        let nextDay = prev.dayCount;
        let nextComm = prev.communicationLevel;
        let nextRom = prev.romanticLevel;
        let nextStatus: CoupleRoomState['status'] = prev.status;

        // Notifikasi Tempat Viral setiap 3 hari sekali (Hari 1, Hari 4, Hari 7, ...)
        const isViralCycleDay = (prev.dayCount - 1) % 3 === 0;
        if (
          isViralCycleDay &&
          nextHour >= 10.2 &&
          nextHour < 18.0 &&
          viralPromptedDayRef.current !== prev.dayCount
        ) {
          viralPromptedDayRef.current = prev.dayCount;
          const idx = Math.floor((prev.dayCount - 1) / 3) % VIRAL_SPOTS.length;
          setViralSpot(VIRAL_SPOTS[idx]);
          soundEngine.playChatNotif();
        }

        // Evening date prompt at 17:00
        if (nextHour >= 17 && eveningPromptedDayRef.current !== prev.dayCount) {
          eveningPromptedDayRef.current = prev.dayCount;
          soundEngine.playChatNotif();
          setActivePrompt({
            id: `ev_${prev.dayCount}`,
            kind: 'evening',
            title: 'Jam Pulang Kerja Tiba!',
            detail: 'Udah sore nih, mau janjian ketemu nge-date malam ini atau pulang istirahat masing-masing?',
          });
        }

        // End of day reset at 23:00
        if (nextHour >= 23) {
          nextHour = 7.0;
          nextDay += 1;
          if (!interactedTodayRef.current) {
            nextComm = Math.max(0, nextComm - 12);
            nextRom = Math.max(0, nextRom - 10);
            addBubble(
              'partner',
              partnerRef.current?.nickname || 'Ayang',
              'Hari ini kita jarang banget ngobrol ya... aku agak sedih.',
              'ngambek',
            );
          }
          interactedTodayRef.current = false;
          setPlayer((p) => ({ ...p, energy: 95, location: 'rumah', activityLabel: 'Pagi baru di rumah' }));
        }

        if (nextComm <= 0 || nextRom <= 0) {
          nextComm = 0;
          nextRom = 0;
          nextStatus = 'broken';
        }

        if (mode === 'online' && prev.coupleId !== 'solo_room' && Math.random() < 0.08) {
          pushCoupleRoomPatch(prev.coupleId, {
            gameHour: Number(nextHour.toFixed(2)),
            dayCount: nextDay,
            communicationLevel: Math.round(nextComm),
            romanticLevel: Math.round(nextRom),
            status: nextStatus,
          }).catch(() => {});
        }

        return {
          ...prev,
          gameHour: nextHour,
          dayCount: nextDay,
          communicationLevel: nextComm,
          romanticLevel: nextRom,
          status: nextStatus,
        };
      });

      // 2. Driving physics update (250ms step -> smooth visual)
      const d = drivingRef.current;
      if (d.active) {
        const waitingPitStop = d.pitStopTriggered !== 'none' && !d.pitStopResolved;
        if (waitingPitStop) {
          soundEngine.setEngineSpeed(true, 0.05);
          return;
        }

        const ctrl = driveControlsRef.current;
        const maxSpd = VEHICLE_CATALOG[playerRef.current.vehicleTier].maxSpeed;
        let nextSpeed = d.speed;

        if (ctrl.gas) {
          nextSpeed = Math.min(maxSpd, nextSpeed + 12);
        } else if (ctrl.brake) {
          nextSpeed = Math.max(0, nextSpeed - 18);
        } else {
          // Gentle cruise so players can still enjoy steering on mobile without holding gas constantly
          nextSpeed = Math.max(maxSpd * 0.48, nextSpeed - 3);
        }

        let nextLane = d.laneOffset;
        if (ctrl.left) nextLane = Math.max(-1, nextLane - 0.14);
        if (ctrl.right) nextLane = Math.min(1, nextLane + 0.14);

        const nextFuel = Math.max(5, d.fuel - (nextSpeed / 120) * 0.45);
        const nextProgress = Math.min(100, d.progress + (nextSpeed / maxSpd) * 3.8);

        soundEngine.setEngineSpeed(true, nextSpeed / maxSpd);

        // Spontaneous banter
        const banterSlot = Math.floor(nextProgress / 24);
        let nextDlg = d.dialogueIndex;
        if (banterSlot > d.dialogueIndex && nextProgress < 92) {
          nextDlg = banterSlot;
          const line = generateDrivingBanter(playerRef.current, partnerRef.current, banterSlot);
          const spkName =
            line.speaker === 'player'
              ? playerRef.current.nickname
              : partnerRef.current?.nickname || 'Ayang';
          addBubble(line.speaker, spkName, line.text, 'love');
        }

        // Spontaneous Pit-Stop around 46%
        let nextPit = d.pitStopTriggered;
        if (nextPit === 'none' && nextProgress >= 46 && !d.pitStopResolved) {
          nextPit = nextFuel < 55 ? 'spbu' : 'warung';
          soundEngine.playChatNotif();
        }

        if (nextProgress >= 100) {
          soundEngine.setEngineSpeed(false, 0);
          soundEngine.playRomanticChime();
          const arrivedLoc = d.destination;
          const arrivedLabel =
            d.purpose === 'ngedate'
              ? 'Nge-date bareng pasangan'
              : `Sampai di ${d.destinationLabel}`;
          setPlayer((p) => ({
            ...p,
            location: arrivedLoc,
            activityLabel: arrivedLabel,
          }));
          if (d.together && partnerRef.current) {
            setPartner((pt) =>
              pt ? { ...pt, location: arrivedLoc, activityLabel: arrivedLabel } : pt,
            );
          }
          addBubble(
            'player',
            playerRef.current.nickname,
            `Akhirnya sampai di ${d.destinationLabel}!`,
            'love',
          );
          setDriving({ ...INITIAL_DRIVING, fuel: nextFuel });
        } else {
          setDriving({
            ...d,
            speed: nextSpeed,
            laneOffset: nextLane,
            fuel: nextFuel,
            progress: nextProgress,
            pitStopTriggered: nextPit,
            dialogueIndex: nextDlg,
          });
        }
      } else {
        soundEngine.setEngineSpeed(false, 0);
      }
    }, 250);

    return () => {
      clearInterval(timer);
      soundEngine.setEngineSpeed(false, 0);
    };
  }, [screen, room.status, timeSpeed, mode, addBubble]);

  // Handlers
  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Login Google dibatalkan atau gagal. Kamu bisa coba mode Simulasi Sendiri!',
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleStartSoloDemo = () => {
    setMode('solo');
    setScreen('creator');
  };

  const handleSaveCharacter = async (cfg: CharacterConfig) => {
    interactedTodayRef.current = true;
    if (mode === 'online' && onlineUid) {
      setAuthLoading(true);
      try {
        const saved = await saveUserProfile(onlineUid, cfg, storedUser);
        setStoredUser(saved);
        const me = makeInitialPlayer(onlineUid, cfg);
        setPlayer({
          ...me,
          personalMoney: saved.personalMoney,
          totalEarned: saved.totalEarned,
          vehicleTier: saved.vehicleTier,
        });
        if (saved.coupleId) {
          await pushMemberStatePatch(saved.coupleId, onlineUid, {
            vehicleTier: saved.vehicleTier,
          });
          setRoom((r) => ({ ...r, coupleId: saved.coupleId }));
          setScreen('game');
        } else {
          setPairError(
            'Profil tersimpan! Masukkan Kode Pasangan pacarmu atau bagikan kodemu biar langsung masuk bareng.',
          );
        }
      } catch (err) {
        setPairError(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
      } finally {
        setAuthLoading(false);
      }
    } else {
      const me = makeInitialPlayer('solo_player', cfg);
      const ai = createAiPartnerProfile(me);
      setPlayer(me);
      setPartner(ai);
      setRoom({
        coupleId: 'solo_room',
        userA: 'solo_player',
        userB: 'ai_partner',
        status: 'active',
        romanticLevel: 35,
        communicationLevel: 55,
        sharedSavings: 250000,
        housingTier: 'kost',
        livingTogether: false,
        timePriority: 'pasangan',
        dayCount: 1,
        gameHour: 7.5,
      });
      setMessages([
        {
          id: 'welcome_1',
          senderUid: ai.uid,
          senderName: ai.nickname,
          text: `Pagiii ${me.nickname}! Baru bangun nihh, nanti kabarin ya kalo mau jalan 💕`,
          kind: 'chat',
          createdAtMs: Date.now(),
        },
      ]);
      setScreen('game');
      soundEngine.playRomanticChime();
    }
  };

  const handlePairWithCode = async (code: string) => {
    if (!storedUser) {
      setPairError('Klik "Simpan Profil" terlebih dahulu sebelum menghubungkan kode.');
      return;
    }
    setPairLoading(true);
    setPairError(null);
    try {
      const res = await linkCoupleWithCode(storedUser, code);
      setStoredUser((prev) =>
        prev ? { ...prev, coupleId: res.coupleId, partnerUid: res.partnerUid } : prev,
      );
      setRoom((r) => ({ ...r, coupleId: res.coupleId }));
      soundEngine.playRomanticChime();
      setScreen('game');
    } catch (err) {
      setPairError(err instanceof Error ? err.message : 'Gagal menghubungkan kode.');
    } finally {
      setPairLoading(false);
    }
  };

  const syncPlayerAndRoom = (
    pPatch: Partial<MemberState>,
    rPatch?: Partial<CoupleRoomState>,
  ) => {
    setPlayer((prev) => ({ ...prev, ...pPatch }));
    if (rPatch) {
      setRoom((prev) => {
        const next = { ...prev, ...rPatch };
        if (next.communicationLevel <= 0 || next.romanticLevel <= 0) {
          next.communicationLevel = 0;
          next.romanticLevel = 0;
          next.status = 'broken';
        }
        return next;
      });
    }
    if (mode === 'online' && room.coupleId !== 'solo_room' && onlineUid) {
      pushMemberStatePatch(room.coupleId, onlineUid, pPatch).catch(() => {});
      if (rPatch) pushCoupleRoomPatch(room.coupleId, rPatch).catch(() => {});
    }
  };

  const startDrivingTrip = (
    purpose: DrivingSession['purpose'],
    destination: SceneLocationId,
    together: boolean,
    customLabel?: string,
  ) => {
    const askDest = together && !customLabel && (purpose === 'ngedate' || purpose === 'antar');
    setNavTarget(destination);
    setCityMapOpen(false);
    setDriving({
      active: true,
      purpose,
      origin: player.location,
      destination,
      destinationLabel: customLabel || LOCATION_LABELS[destination],
      progress: 0,
      speed: VEHICLE_CATALOG[player.vehicleTier].maxSpeed * 0.55,
      fuel: driving.fuel < 20 ? 45 : driving.fuel,
      laneOffset: 0,
      pitStopTriggered: 'none',
      pitStopResolved: false,
      together,
      dialogueIndex: 0,
      dateChoiceMade: !askDest,
    });
    if (askDest) {
      window.setTimeout(() => {
        addBubble('partner', partnerRef.current?.nickname || 'Ayang', 'Mau kemana nih?', 'love');
      }, 650);
    }
  };

  const maybeTriggerSiPelupa = (loc: SceneLocationId) => {
    const pelupaTarget =
      player.personality === 'pelupa'
        ? player
        : partner?.personality === 'pelupa'
          ? partner
          : null;
    if (!pelupaTarget || loc === 'rumah') return;
    if (Math.random() > 0.52) return;

    const item = FORGOTTEN_ITEMS[Math.floor(Math.random() * FORGOTTEN_ITEMS.length)];
    soundEngine.playChatNotif();
    setActivePrompt({
      id: `lupa_${Date.now()}`,
      kind: 'forgot',
      title: `Kejadian Si Pelupa: ${item} Tertinggal!`,
      detail: `${pelupaTarget.nickname} baru sadar ${item} ketinggalan di rumah! Mau anterin / ambilin atau ngomel?`,
      itemName: item,
    });
  };

  const handleDailyAction = (
    action:
      | 'kerja'
      | 'istirahat'
      | 'pilates'
      | 'yoga'
      | 'berenang'
      | 'lari'
      | 'kafe_sendiri'
      | 'kafe_teman'
      | 'minta_antar',
  ) => {
    interactedTodayRef.current = true;
    if (action === 'kerja') {
      if (player.energy < 20) {
        addBubble('player', player.nickname, 'Aduh capek banget, istirahat dulu ah.', 'alert');
        return;
      }
      const gaji = 125000;
      const keTabungan = 40000;
      const kePribadi = gaji - keTabungan;
      syncPlayerAndRoom(
        {
          location: 'kantor',
          activityLabel: 'Kerja shift produktif',
          energy: Math.max(0, player.energy - 22),
          personalMoney: player.personalMoney + kePribadi,
          totalEarned: player.totalEarned + gaji,
          companionType: 'none',
        },
        {
          sharedSavings: room.sharedSavings + keTabungan,
          gameHour: Math.min(22.5, room.gameHour + 2.2),
        },
      );
      soundEngine.playCoin();
      addBubble(
        'player',
        player.nickname,
        `Kerja beres! +Rp 85rb dompet & +Rp 40rb tabungan bersama.`,
        'normal',
      );
      // In solo mode, if player is cowok & working, maybe AI cewek asks for pickup!
      if (mode === 'solo' && partner && partner.role === 'cewek' && Math.random() < 0.45) {
        window.setTimeout(() => {
          soundEngine.playPhoneRing();
          setActivePrompt({
            id: `pick_${Date.now()}`,
            kind: 'pickup',
            title: `${partner.nickname} Minta Dijemput!`,
            detail: `${partner.nickname} lagi selesai dari Kafe & minta dijemput sekarang.`,
          });
        }, 1200);
      }
      return;
    }

    if (action === 'istirahat') {
      syncPlayerAndRoom(
        {
          location: 'rumah',
          activityLabel: 'Istirahat santai di hunian',
          energy: Math.min(100, player.energy + 35),
          mood: Math.min(100, player.mood + 12),
          companionType: 'none',
        },
        { gameHour: Math.min(22.5, room.gameHour + 1.2) },
      );
      addBubble('player', player.nickname, 'Enaknya rebahan sambil dengerin lagu santai~');
      return;
    }

    if (action === 'pilates' || action === 'yoga' || action === 'berenang' || action === 'lari') {
      const targetLoc: SceneLocationId =
        action === 'pilates' || action === 'yoga' ? 'pilates' : 'taman';
      const labelMap = {
        pilates: 'Latihan Pilates di studio',
        yoga: 'Sesi Yoga menenangkan',
        berenang: 'Berenang santai',
        lari: 'Lari pagi di taman kota',
      };
      syncPlayerAndRoom(
        {
          location: targetLoc,
          activityLabel: labelMap[action],
          mood: Math.min(100, player.mood + 16),
          energy: Math.max(10, player.energy - 12),
          companionType: 'none',
        },
        { gameHour: Math.min(22.5, room.gameHour + 1.4) },
      );
      addBubble('player', player.nickname, `Segar banget abis ${labelMap[action].toLowerCase()}!`);
      maybeTriggerSiPelupa(targetLoc);
      return;
    }

    if (action === 'kafe_sendiri' || action === 'kafe_teman') {
      const isFriend = action === 'kafe_teman';
      const restrictiveRule =
        Boolean(partner?.noOppositeSexFriends) || player.noOppositeSexFriends;
      const companion: MemberState['companionType'] = !isFriend
        ? 'none'
        : restrictiveRule
          ? 'sesama'
          : Math.random() > 0.45
            ? 'sesama'
            : 'lawan';

      // Check jealousy rule impact
      let romDelta = 0;
      let nextPartnerNgambek = partner?.isNgambek || false;
      let nextReason = partner?.ngambekReason || '';
      if (isFriend && partner && partner.jealousyLevel > 65 && messages.length < 2) {
        romDelta = -5;
        nextPartnerNgambek = true;
        nextReason = 'Pergi nongkrong tanpa ngabarin dulu';
        setPartner((pt) =>
          pt
            ? {
                ...pt,
                isNgambek: true,
                ngambekReason: nextReason,
                mood: Math.max(20, pt.mood - 20),
              }
            : pt,
        );
        addBubble(
          'partner',
          partner.nickname,
          'Kok pergi nggak ngabarin aku dulu sih? Aku cemburu tau!',
          'ngambek',
        );
      }

      syncPlayerAndRoom(
        {
          location: 'kafe',
          activityLabel: isFriend
            ? companion === 'sesama'
              ? 'Nongkrong bareng teman sesama jenis'
              : 'Nongkrong bareng teman'
            : 'Me-time santai di kafe',
          mood: Math.min(100, player.mood + 15),
          companionType: companion,
        },
        {
          romanticLevel: Math.max(0, room.romanticLevel + romDelta),
          gameHour: Math.min(22.5, room.gameHour + 1.5),
        },
      );

      if (nextPartnerNgambek && mode === 'online' && partner && room.coupleId !== 'solo_room') {
        pushMemberStatePatch(room.coupleId, partner.uid, {
          isNgambek: true,
          ngambekReason: nextReason,
        }).catch(() => {});
      }

      addBubble(
        'player',
        player.nickname,
        isFriend
          ? restrictiveRule
            ? 'Nongkrong sama teman sesama jenis aja biar ayang tenang.'
            : 'Seru banget nongkrong di kafe!'
          : 'Ngopi santai sambil lihat suasana kafe.',
      );
      maybeTriggerSiPelupa('kafe');
      return;
    }

    if (action === 'minta_antar') {
      if (mode === 'online' && partner && room.coupleId !== 'solo_room') {
        createCoupleEvent(room.coupleId, {
          fromUid: player.uid,
          toUid: partner.uid,
          type: 'pickup_request',
          title: `${player.nickname} Minta Diantar / Dijemput!`,
          detail: `${player.nickname} mau keluar ke Kafe dan minta ditemani atau dijemput sekarang.`,
        }).catch(() => {});
        addBubble('player', player.nickname, `Udah kirim permintaan antar ke HP ${partner.nickname}!`);
      } else {
        startDrivingTrip('antar', 'kafe', true);
      }
    }
  };

  const handleResolvePrompt = (choice: string) => {
    if (!activePrompt) return;
    interactedTodayRef.current = true;
    const pKind = activePrompt.kind;
    setActivePrompt(null);

    if (pKind === 'out_choice') {
      if (choice === 'sendiri') handleDailyAction('kafe_sendiri');
      if (choice === 'teman') handleDailyAction('kafe_teman');
      if (choice === 'diantar') handleDailyAction('minta_antar');
      return;
    }

    if (pKind === 'pickup') {
      if (choice === 'jemput') {
        syncPlayerAndRoom({}, { romanticLevel: Math.min(100, room.romanticLevel + 8) });
        startDrivingTrip('jemput', 'kafe', true);
      } else if (choice === 'driver') {
        soundEngine.playRomanticChime();
        setPartner((pt) =>
          pt
            ? {
                ...pt,
                companionType: 'driver',
                activityLabel: 'Dijaga Driver Pribadi menuju rumah',
              }
            : pt,
        );
        syncPlayerAndRoom(
          {},
          {
            romanticLevel: Math.min(100, room.romanticLevel + 4),
            communicationLevel: Math.min(100, room.communicationLevel + 4),
          },
        );
        addBubble(
          'player',
          player.nickname,
          'Aku lagi kerja, udah aku kirimin Driver Pribadi biar kamu aman di jalan!',
          'love',
        );
      } else {
        setPartner((pt) =>
          pt
            ? {
                ...pt,
                isNgambek: true,
                ngambekReason: 'Nggak bisa jemput pas lagi butuh',
                mood: Math.max(15, pt.mood - 22),
              }
            : pt,
        );
        syncPlayerAndRoom(
          {},
          {
            romanticLevel: Math.max(0, room.romanticLevel - 8),
            communicationLevel: Math.max(0, room.communicationLevel - 8),
          },
        );
        addBubble(
          'partner',
          partner?.nickname || 'Ayang',
          'Yaudah deh aku pulang sendiri... agak kesel sih.',
          'ngambek',
        );
      }
      return;
    }

    if (pKind === 'forgot') {
      if (choice === 'anterin') {
        soundEngine.playRomanticChime();
        syncPlayerAndRoom(
          {},
          {
            romanticLevel: Math.min(100, room.romanticLevel + 9),
            communicationLevel: Math.min(100, room.communicationLevel + 5),
          },
        );
        startDrivingTrip('anter_barang', 'rumah', true);
      } else {
        setPartner((pt) =>
          pt
            ? {
                ...pt,
                isNgambek: true,
                ngambekReason: 'Dimarahin pas lagi lupa bawa barang',
                mood: Math.max(10, pt.mood - 25),
              }
            : pt,
        );
        syncPlayerAndRoom(
          {},
          {
            romanticLevel: Math.max(0, room.romanticLevel - 10),
            communicationLevel: Math.max(0, room.communicationLevel - 10),
          },
        );
        addBubble(
          'partner',
          partner?.nickname || 'Ayang',
          'Namanya juga lupa, nggak usah ngomel gitu dong! Aku ngambek nih.',
          'ngambek',
        );
      }
      return;
    }

    if (pKind === 'evening') {
      if (choice === 'date') {
        syncPlayerAndRoom(
          {},
          {
            romanticLevel: Math.min(100, room.romanticLevel + 7),
            communicationLevel: Math.min(100, room.communicationLevel + 5),
          },
        );
        startDrivingTrip('ngedate', 'kafe', true);
      } else {
        handleDailyAction('istirahat');
      }
    }
  };

  const handleResolveIncomingEvent = async (
    ev: CoupleEvent,
    resolution: 'accept' | 'decline' | 'driver' | 'antar_barang' | 'marah',
  ) => {
    interactedTodayRef.current = true;
    const statusMap: Record<typeof resolution, CoupleEvent['status']> = {
      accept: 'accepted',
      decline: 'declined',
      driver: 'driver_sent',
      antar_barang: 'accepted',
      marah: 'declined',
    };
    if (mode === 'online' && room.coupleId !== 'solo_room') {
      await resolveCoupleEvent(room.coupleId, ev.id, statusMap[resolution]);
    }
    if (ev.type === 'pickup_request') {
      if (resolution === 'accept') {
        syncPlayerAndRoom({}, { romanticLevel: Math.min(100, room.romanticLevel + 8) });
        startDrivingTrip('jemput', 'kafe', true);
      } else if (resolution === 'driver') {
        syncPlayerAndRoom({}, { romanticLevel: Math.min(100, room.romanticLevel + 4) });
        pushChatMsg(
          player.uid,
          player.nickname,
          'Sayang, aku kirim orang kepercayaan / driver pribadi buat jemput kamu ya!',
          'system',
        );
      } else if (partner && room.coupleId !== 'solo_room') {
        pushMemberStatePatch(room.coupleId, partner.uid, {
          isNgambek: true,
          ngambekReason: 'Nggak bisa jemput',
        }).catch(() => {});
      }
    } else if (ev.type === 'forgot_item') {
      if (resolution === 'antar_barang') {
        syncPlayerAndRoom({}, { romanticLevel: Math.min(100, room.romanticLevel + 9) });
        startDrivingTrip('anter_barang', 'rumah', true);
      } else if (partner && room.coupleId !== 'solo_room') {
        pushMemberStatePatch(room.coupleId, partner.uid, {
          isNgambek: true,
          ngambekReason: 'Diomelin pas lupa barang',
        }).catch(() => {});
        syncPlayerAndRoom(
          {},
          {
            romanticLevel: Math.max(0, room.romanticLevel - 10),
            communicationLevel: Math.max(0, room.communicationLevel - 10),
          },
        );
      }
    } else if (ev.type === 'date_invite') {
      if (resolution === 'accept') {
        const dest = (ev.itemName as SceneLocationId) || 'kafe';
        syncPlayerAndRoom(
          {},
          {
            romanticLevel: Math.min(100, room.romanticLevel + 7),
            communicationLevel: Math.min(100, room.communicationLevel + 5),
          },
        );
        startDrivingTrip('ngedate', dest, true);
      } else {
        pushChatMsg(
          player.uid,
          player.nickname,
          'Maaf ya ayang, nanti kita atur ulang jadwal ketemuannya!',
          'chat',
        );
      }
    }
  };

  const handleSendMessage = (rawText: string, kind: ChatMessage['kind'] = 'chat') => {
    interactedTodayRef.current = true;
    const clean = filterProfanity(rawText);
    pushChatMsg(player.uid, player.nickname, clean, kind);
    syncPlayerAndRoom(
      {},
      { communicationLevel: Math.min(100, room.communicationLevel + 3) },
    );

    if (mode === 'solo' && partner) {
      window.setTimeout(() => {
        soundEngine.playChatNotif();
        const reply = generateAiPartnerReply(clean, partner, player, room.gameHour);
        pushChatMsg(partner.uid, partner.nickname, reply, 'chat');
        addBubble('partner', partner.nickname, reply, partner.isNgambek ? 'ngambek' : 'normal');
      }, 650);
    }
  };

  const handleSendGoFood = (itemName: string, price: number, isFav: boolean) => {
    if (player.personalMoney < price) return;
    interactedTodayRef.current = true;
    const romBonus = isFav ? 14 : 6;
    const commBonus = isFav ? 8 : 4;

    syncPlayerAndRoom(
      { personalMoney: player.personalMoney - price },
      {
        romanticLevel: Math.min(100, room.romanticLevel + romBonus),
        communicationLevel: Math.min(100, room.communicationLevel + commBonus),
      },
    );

    if (isFav) soundEngine.playRomanticChime();

    if (partner) {
      const cured = partner.isNgambek;
      setPartner((pt) =>
        pt
          ? {
              ...pt,
              mood: Math.min(100, pt.mood + (isFav ? 32 : 16)),
              energy: Math.min(100, pt.energy + 25),
              isNgambek: isFav ? false : pt.isNgambek,
              ngambekReason: isFav ? '' : pt.ngambekReason,
            }
          : pt,
      );

      if (mode === 'online' && room.coupleId !== 'solo_room') {
        pushMemberStatePatch(room.coupleId, partner.uid, {
          mood: Math.min(100, partner.mood + (isFav ? 32 : 16)),
          energy: Math.min(100, partner.energy + 25),
          isNgambek: isFav ? false : partner.isNgambek,
          ngambekReason: isFav ? '' : partner.ngambekReason,
        }).catch(() => {});
      }

      const msg = isFav
        ? `Yeay! Makasih udah GoFood-in ${itemName} favoritku!! ${cured ? 'Aku nggak jadi ngambek deh 🥺💕' : 'Sayang banget sama kamu!'}`
        : `Makasih banyak ya udah kirimin ${itemName} lewat GoFood!`;

      pushChatMsg(player.uid, player.nickname, `Mengirim GoFood-in: ${itemName}`, 'gofood');
      if (mode === 'solo') {
        window.setTimeout(() => {
          soundEngine.playChatNotif();
          pushChatMsg(partner.uid, partner.nickname, msg, 'chat');
          addBubble('partner', partner.nickname, msg, 'love');
        }, 700);
      }
    }
  };

  const handleTransferToPartner = (amount: number, sendReceipt = true) => {
    if (amount <= 0 || amount > player.personalMoney) return;
    interactedTodayRef.current = true;
    syncPlayerAndRoom(
      { personalMoney: player.personalMoney - amount },
      { romanticLevel: Math.min(100, room.romanticLevel + 5) },
    );
    if (partner) {
      setPartner((pt) => (pt ? { ...pt, personalMoney: pt.personalMoney + amount } : pt));
      if (mode === 'online' && room.coupleId !== 'solo_room') {
        pushMemberStatePatch(room.coupleId, partner.uid, {
          personalMoney: partner.personalMoney + amount,
        }).catch(() => {});
      }
    }
    pushChatMsg(
      player.uid,
      player.nickname,
      sendReceipt
        ? `STRUK_TRANSFER|${amount}|BCA • 1234 5678 90|${partner?.nickname || 'Ayangg'} ♡`
        : `Kirim uang jajan Rp ${amount.toLocaleString('id-ID')} buat kamu ❤️`,
      'transfer',
    );
    if (mode === 'solo' && partner) {
      window.setTimeout(() => {
        soundEngine.playChatNotif();
        const reply = sendReceipt
          ? `Wihhh bukti transfernya udah masuk nihh!! Makasih banyak ayangg ${player.nickname} 🥺💕`
          : `Wah masuk transferannya!! Makasih banyak ya ayang ${player.nickname} 🥺`;
        pushChatMsg(partner.uid, partner.nickname, reply, 'chat');
        addBubble('partner', partner.nickname, reply, 'love');
      }, 650);
    }
  };

  const handleDepositSharedSavings = (amount: number) => {
    if (amount <= 0 || amount > player.personalMoney) return;
    interactedTodayRef.current = true;
    syncPlayerAndRoom(
      { personalMoney: player.personalMoney - amount },
      {
        sharedSavings: room.sharedSavings + amount,
        romanticLevel: Math.min(100, room.romanticLevel + 4),
      },
    );
    pushChatMsg(
      player.uid,
      player.nickname,
      `Nabung Rp ${amount.toLocaleString('id-ID')} ke Tabungan Bersama kita!`,
      'system',
    );
  };

  const handleQuickRequest = (type: 'kopi' | 'jemput' | 'makan') => {
    const textMap = {
      kopi: `Ayang mau ${player.favoriteDrink} / boba dong 🥺`,
      jemput: 'Nanti jemput aku ya kalau udah selesai!',
      makan: 'Transferin buat makan siang ya ayang~',
    };
    handleSendMessage(textMap[type], 'quick');
    if (type === 'jemput' && mode === 'online' && partner && room.coupleId !== 'solo_room') {
      createCoupleEvent(room.coupleId, {
        fromUid: player.uid,
        toUid: partner.uid,
        type: 'pickup_request',
        title: `${player.nickname} Minta Dijemput!`,
        detail: `${player.nickname} lagi di luar dan minta dijemput sekarang.`,
      }).catch(() => {});
    }
  };

  const handleCallAction = (_callMode: 'audio' | 'video', topic: string) => {
    interactedTodayRef.current = true;
    syncPlayerAndRoom(
      {},
      {
        communicationLevel: Math.min(100, room.communicationLevel + 7),
        romanticLevel: Math.min(100, room.romanticLevel + 5),
      },
    );
    addBubble('player', player.nickname, topic, 'love');
    if (mode === 'solo' && partner) {
      const reply = `Seneng banget denger suara kamu. ${generateAiPartnerReply(topic, partner, player, room.gameHour)}`;
      addBubble('partner', partner.nickname, reply, 'love');
    }
  };

  const handleBujukAction = (method: 'maaf' | 'gombal' | 'vc' | 'gofood_fav') => {
    if (!partner) return;
    interactedTodayRef.current = true;
    if (method === 'gofood_fav') {
      handleSendGoFood(partner.favoriteFood, 35000, true);
      return;
    }

    const melt = method === 'vc' || method === 'maaf' || Math.random() > 0.25;
    if (melt) {
      setPartner((pt) =>
        pt
          ? {
              ...pt,
              isNgambek: false,
              ngambekReason: '',
              mood: Math.min(100, pt.mood + 26),
            }
          : pt,
      );
      if (mode === 'online' && room.coupleId !== 'solo_room') {
        pushMemberStatePatch(room.coupleId, partner.uid, {
          isNgambek: false,
          ngambekReason: '',
          mood: Math.min(100, partner.mood + 26),
        }).catch(() => {});
      }
      syncPlayerAndRoom(
        {},
        {
          romanticLevel: Math.min(100, room.romanticLevel + 8),
          communicationLevel: Math.min(100, room.communicationLevel + 8),
        },
      );
      const line =
        method === 'gombal'
          ? 'Ih apaan sih gombal banget wkwk... yaudah deh maafin!'
          : 'Oke deh aku maafin, lain kali jangan gitu lagi ya ayang 🥺';
      addBubble('partner', partner.nickname, line, 'love');
      pushChatMsg(partner.uid, partner.nickname, line, 'chat');
    }
  };

  const handlePitStopChoice = (choice: 'mampir' | 'lanjut') => {
    const pit = driving.pitStopTriggered;
    if (choice === 'mampir') {
      if (pit === 'warung') {
        if (player.personalMoney >= 20000) {
          syncPlayerAndRoom(
            {
              personalMoney: player.personalMoney - 20000,
              mood: Math.min(100, player.mood + 14),
              energy: Math.min(100, player.energy + 18),
            },
            { romanticLevel: Math.min(100, room.romanticLevel + 5) },
          );
          addBubble('player', player.nickname, 'Jajan pinggir jalan dulu, enaknya!');
        }
      } else if (pit === 'spbu') {
        if (player.personalMoney >= 30000) {
          syncPlayerAndRoom({ personalMoney: player.personalMoney - 30000 });
          setDriving((d) => ({ ...d, fuel: 100, pitStopResolved: true }));
          addBubble('player', player.nickname, 'Isi bensin penuh di SPBU, lanjut gas!');
          return;
        }
      }
    }
    setDriving((d) => ({ ...d, pitStopResolved: true }));
  };

  const handleUpgradeVehicle = (tier: VehicleTier) => {
    const info = VEHICLE_CATALOG[tier];
    if (player.personalMoney < info.price || player.totalEarned < info.unlockEarned) return;
    syncPlayerAndRoom({
      vehicleTier: tier,
      personalMoney: player.personalMoney - info.price,
    });
    addBubble('player', player.nickname, `Yeay! Sekarang punya ${info.label}!`, 'love');
  };

  const handleSelectHousing = (
    tier: HousingTier,
    liveTogether: boolean,
    priority: TimePriority,
  ) => {
    if (liveTogether && room.romanticLevel < 80) {
      addBubble(
        'player',
        player.nickname,
        'Level Romantis harus minimal 80% dulu untuk tinggal bareng!',
        'alert',
      );
      return;
    }
    const info = HOUSING_CATALOG[tier];
    if (liveTogether && room.sharedSavings < info.cost && room.housingTier !== tier) return;
    const nextSavings =
      liveTogether && room.housingTier !== tier
        ? room.sharedSavings - info.cost
        : room.sharedSavings;
    syncPlayerAndRoom(
      { location: 'rumah' },
      {
        housingTier: tier,
        livingTogether: liveTogether,
        timePriority: priority,
        sharedSavings: nextSavings,
      },
    );
    if (liveTogether && partner && mode === 'solo') {
      setPartner((pt) =>
        pt ? { ...pt, location: 'rumah', activityLabel: 'Baru pindah tinggal bareng!' } : pt,
      );
    }
    addBubble(
      'player',
      player.nickname,
      liveTogether
        ? `Kita resmi tinggal bareng di ${info.label}!`
        : `Prioritas waktu diatur: ${priority === 'pasangan' ? 'Lebih sering bareng pasangan' : 'Seimbang teman & pasangan'}.`,
      'love',
    );
  };

  const handleSpatialAction = (id: NearbyInteractable['id']) => {
    interactedTodayRef.current = true;
    if (id === 'kasur') {
      setSleepAlarmOpen(true);
      return;
    }
    if (id === 'pintu') {
      setCharacterPose('idle');
      setCityMapOpen(true);
      return;
    }
    if (id === 'sofa') {
      setCharacterPose('sit');
      syncPlayerAndRoom({
        activityLabel: 'Duduk santai di sofa ruang tamu',
        energy: Math.min(100, player.energy + 18),
        mood: Math.min(100, player.mood + 10),
      });
      addBubble('player', player.nickname, 'Duduk santai di sofa empuk sambil ngecek HP~');
      return;
    }
    if (id === 'meja') {
      if (player.location === 'kantor' || player.activityPath === 'kerja') {
        handleDailyAction('kerja');
      } else {
        syncPlayerAndRoom(
          {
            activityLabel: 'Santai pakai laptop di meja',
            mood: Math.min(100, player.mood + 10),
            energy: Math.max(10, player.energy - 8),
          },
          { gameHour: Math.min(22.5, room.gameHour + 0.8) },
        );
        addBubble('player', player.nickname, 'Nonton video lucu & baca berita di laptop.');
      }
      return;
    }
    if (id === 'pilates_mat') {
      handleDailyAction('pilates');
      return;
    }
    if (id === 'kafe_bar') {
      if (player.personalMoney >= 25000) {
        syncPlayerAndRoom(
          {
            personalMoney: player.personalMoney - 25000,
            mood: Math.min(100, player.mood + 18),
            energy: Math.min(100, player.energy + 15),
          },
          { gameHour: Math.min(22.5, room.gameHour + 0.9) },
        );
        soundEngine.playCoin();
        addBubble('player', player.nickname, 'Enak banget ngopi santai di kafe ini!');
      } else {
        addBubble('player', player.nickname, 'Uang dompet pas-pasan, duduk nikmati suasana aja deh.', 'alert');
      }
      return;
    }
    if (id === 'jogging') {
      handleDailyAction('lari');
      return;
    }
    if (id === 'warung_jajan') {
      if (player.personalMoney >= 20000) {
        syncPlayerAndRoom({
          personalMoney: player.personalMoney - 20000,
          mood: Math.min(100, player.mood + 15),
          energy: Math.min(100, player.energy + 20),
        });
        soundEngine.playCoin();
        addBubble('player', player.nickname, 'Jajan gorengan & es teh manis anget!');
      }
      return;
    }
    if (id === 'spbu_pompa') {
      if (player.personalMoney >= 30000) {
        syncPlayerAndRoom({ personalMoney: player.personalMoney - 30000 });
        setDriving((d) => ({ ...d, fuel: 100 }));
        soundEngine.playCoin();
        addBubble('player', player.nickname, 'Bensin udah terisi penuh 100%!');
      }
      return;
    }
    if (id === 'pasangan' && partner) {
      if (partner.isNgambek) {
        setPhoneModalTab('bujuk');
        return;
      }
      soundEngine.playRomanticChime();
      syncPlayerAndRoom(
        { mood: Math.min(100, player.mood + 14) },
        {
          romanticLevel: Math.min(100, room.romanticLevel + 6),
          communicationLevel: Math.min(100, room.communicationLevel + 5),
        },
      );
      addBubble('player', player.nickname, `Seneng banget ketemu langsung sama ${partner.nickname} 💕`, 'love');
      addBubble(
        'partner',
        partner.nickname,
        `Hehe aku juga seneng ketemu kamu ${player.nickname}! Jangan lupa jaga kesehatan ya 🥰`,
        'love',
      );
    }
  };

  const handleDriveToLocation = (loc: SceneLocationId) => {
    setNavTarget(loc);
    if (loc === 'rumah') {
      startDrivingTrip('pulang', 'rumah', false);
    } else if (loc === 'kafe') {
      startDrivingTrip('ngedate', 'kafe', false);
    } else {
      startDrivingTrip('antar', loc, false);
    }
  };

  const handleInvitePartnerToLocation = (loc: SceneLocationId) => {
    if (!room.livingTogether && loc === 'rumah') {
      addBubble(
        'player',
        player.nickname,
        'Belum tinggal bareng (butuh Romantis 80%). Ketemuan di Kafe, Taman, atau Rumah Pasangan aja yuk!',
        'alert',
      );
      return;
    }
    interactedTodayRef.current = true;
    setNavTarget(loc);
    const label = LOCATION_LABELS[loc];

    if (mode === 'online' && partner && room.coupleId !== 'solo_room') {
      createCoupleEvent(room.coupleId, {
        fromUid: player.uid,
        toUid: partner.uid,
        type: 'date_invite',
        title: `${player.nickname} Ajak Ketemuan di ${label}!`,
        detail: `${player.nickname} ngajak kamu ketemuan langsung di ${label}. Terima ajakan sekarang?`,
        itemName: loc,
      }).catch(() => {});
      pushChatMsg(
        player.uid,
        player.nickname,
        `Ayang, yuk ketemuan di ${label} sekarang!`,
        'quick',
      );
      addBubble('player', player.nickname, `Udah ngajak ${partner.nickname} ketemuan di ${label}!`);
      return;
    }

    // Solo AI Mode
    if (partner?.isNgambek) {
      addBubble(
        'partner',
        partner.nickname,
        'Aku masih agak kesel nih... bujuk dulu dong di HP baru kita jalan!',
        'ngambek',
      );
      return;
    }

    const aiTargetLoc: SceneLocationId = loc === 'rumah_pasangan' ? 'rumah' : loc;
    setPartner((pt) =>
      pt
        ? {
            ...pt,
            location: aiTargetLoc,
            activityLabel: `Lagi nunggu kamu di ${label}`,
          }
        : pt,
    );
    syncPlayerAndRoom(
      {},
      {
        communicationLevel: Math.min(100, room.communicationLevel + 4),
        romanticLevel: Math.min(100, room.romanticLevel + 4),
      },
    );
    addBubble(
      'partner',
      partner?.nickname || 'Ayang',
      `Oke ayang! Aku berangkat ke ${label} sekarang ya, ketemu di sana! 💕`,
      'love',
    );
    if (player.location !== loc) {
      startDrivingTrip(loc === 'kafe' ? 'ngedate' : 'antar', loc, loc === 'kafe' || loc === 'taman');
    }
  };

  const handleConfirmSleep = (withAlarm: boolean) => {
    setSleepAlarmOpen(false);
    setCharacterPose('sleep');
    addBubble(
      'player',
      player.nickname,
      withAlarm
        ? 'Pasang alarm jam 07.00 dulu, selamat malam~ 💤'
        : 'Tidur nyenyak tanpa alarm ah~ 💤',
    );
    if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    sleepTimerRef.current = window.setTimeout(() => {
      const wakeHour = withAlarm ? 7.0 : 9.4;
      setCharacterPose('idle');
      syncPlayerAndRoom(
        {
          energy: 100,
          mood: Math.min(100, playerRef.current.mood + 16),
          activityLabel: withAlarm ? 'Bangun pagi tepat waktu' : 'Baru bangun agak kesiangan',
        },
        {
          dayCount: roomRef.current.dayCount + 1,
          gameHour: wakeHour,
        },
      );
      soundEngine.playRomanticChime();
      addBubble(
        'player',
        playerRef.current.nickname,
        withAlarm
          ? 'Pagi cerah! Alarm jam 07.00 bunyi tepat waktu ☀️'
          : 'Aduh kesiangan jam 09.24 soalnya tadi nggak pasang alarm 😅',
        withAlarm ? 'love' : 'alert',
      );
    }, 2300);
  };

  const handleSelectDateDestination = (opt: DateDestinationOption) => {
    const viralPick = VIRAL_SPOTS[Math.floor(Math.random() * VIRAL_SPOTS.length)];
    const finalLabel = opt.id === 'viral' ? viralPick.name : opt.spotTitle;
    const finalLoc = opt.id === 'viral' ? viralPick.targetLoc : opt.sceneLoc;
    setNavTarget(finalLoc);
    setDriving((d) => ({
      ...d,
      destination: finalLoc,
      destinationLabel: finalLabel,
      dateChoiceMade: true,
    }));
    addBubble('player', player.nickname, `Kita ke ${finalLabel} yuk ayang!`, 'love');
    window.setTimeout(() => {
      addBubble(
        'partner',
        partner?.nickname || 'Ayang',
        `Gasss! Aku seneng banget diajak ke ${finalLabel} 🥰✨`,
        'love',
      );
    }, 550);
  };

  const handleReportBump = (bump: FurnitureBumpEvent) => {
    setBumpEvent(null);
    handleSendMessage(bump.reportText, 'chat');
  };

  const handleRestartAfterBreakup = async () => {
    if (mode === 'online' && storedUser) {
      await resetBrokenCoupleUser(storedUser.uid, storedUser.pairCode);
      setStoredUser((prev) => (prev ? { ...prev, coupleId: '', partnerUid: '' } : prev));
      setScreen('creator');
    } else {
      setScreen('auth');
    }
  };

  const pendingIncomingEvents = events.filter(
    (e) => e.toUid === player.uid && e.status === 'pending',
  );

  return (
    <ErrorBoundary>
      <div className="relative h-[100dvh] w-screen overflow-hidden">
        {screen === 'auth' && (
          <AuthScreen
            loading={authLoading}
            errorMsg={authError}
            onGoogleLogin={handleGoogleLogin}
            onStartSoloDemo={handleStartSoloDemo}
          />
        )}

        {screen === 'creator' && (
          <CharacterCreator
            mode={mode}
            initialConfig={storedUser || undefined}
            myPairCode={storedUser?.pairCode}
            isPaired={Boolean(storedUser?.coupleId)}
            pairLoading={pairLoading}
            pairError={pairError}
            onPairWithCode={handlePairWithCode}
            onSaveProfile={handleSaveCharacter}
            onBackToAuth={async () => {
              if (mode === 'online') await signOutAccount();
              setScreen('auth');
            }}
          />
        )}

        {screen === 'game' && (
          <>
            <div ref={canvasMountRef} className="fixed inset-0 z-0" />

            <HudOverlay
              player={player}
              partner={partner}
              room={room}
              pose={characterPose}
              driving={driving}
              bubbles={bubbles}
              pendingEvents={pendingIncomingEvents}
              activePrompt={activePrompt}
              nearbyInteractable={nearbyInteractable}
              bumpEvent={bumpEvent}
              viralSpot={viralSpot}
              navTarget={navTarget}
              muted={audioSettings.muted}
              onToggleMute={() => {
                const nextMuted = !audioSettings.muted;
                soundEngine.updateSettings({ muted: nextMuted });
                setAudioSettings(soundEngine.getSettings());
              }}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenCityMap={() => setCityMapOpen(true)}
              onOpenPhone={(tab) => setPhoneModalTab(tab)}
              onJoystickMove={(x, y) => {
                joystickMoveRef.current = { x, y };
                pushCombinedWalkInput();
              }}
              onTriggerSpatialAction={handleSpatialAction}
              onStandUp={() => setCharacterPose('idle')}
              onReportBump={handleReportBump}
              onDismissBump={() => setBumpEvent(null)}
              onAcceptViralSpot={(spot) => {
                setViralSpot(null);
                interactedTodayRef.current = true;
                pushChatMsg(
                  player.uid,
                  player.nickname,
                  `Ayangg ke ${spot.name} yuk lagi hits banget nih~ ✨`,
                  'quick',
                );
                if (mode === 'online' && partner && room.coupleId !== 'solo_room') {
                  createCoupleEvent(room.coupleId, {
                    fromUid: player.uid,
                    toUid: partner.uid,
                    type: 'date_invite',
                    title: `Tempat Viral: ${spot.name}!`,
                    detail: `${player.nickname} ngajak ke ${spot.name} (${spot.subtitle}). Gass?`,
                    itemName: spot.targetLoc,
                  }).catch(() => {});
                  addBubble('player', player.nickname, `Ngajak ${partner.nickname} ke ${spot.name}!`);
                } else {
                  addBubble(
                    'partner',
                    partner?.nickname || 'Ayang',
                    `Gasss lah!! Aku juga pengen ke ${spot.name} nihhh 🥺✨`,
                    'love',
                  );
                  startDrivingTrip('ngedate', spot.targetLoc, true, spot.name);
                }
              }}
              onDismissViralSpot={() => setViralSpot(null)}
              onSelectDateDestination={handleSelectDateDestination}
              onResolvePrompt={handleResolvePrompt}
              onResolveIncomingEvent={handleResolveIncomingEvent}
              onDriveInput={(input) => {
                if (input.gas !== undefined) driveControlsRef.current.gas = input.gas;
                if (input.brake !== undefined) driveControlsRef.current.brake = input.brake;
                if (input.left !== undefined) driveControlsRef.current.left = input.left;
                if (input.right !== undefined) driveControlsRef.current.right = input.right;
                if (input.horn) soundEngine.playHorn(player.vehicleTier === 'mobil');
              }}
              onPitStopChoice={handlePitStopChoice}
              onUpgradeVehicle={handleUpgradeVehicle}
              onSelectHousing={handleSelectHousing}
            />

            {sleepAlarmOpen && (
              <SleepAlarmModal
                onConfirm={handleConfirmSleep}
                onClose={() => setSleepAlarmOpen(false)}
              />
            )}

            {cityMapOpen && (
              <CityMapModal
                player={player}
                partner={partner}
                livingTogether={room.livingTogether}
                navTarget={navTarget}
                onSetNavTarget={(loc) => setNavTarget(loc)}
                onDriveToLocation={handleDriveToLocation}
                onInvitePartnerToLocation={handleInvitePartnerToLocation}
                onClose={() => setCityMapOpen(false)}
              />
            )}

            {phoneModalTab && (
              <PhoneModal
                initialTab={phoneModalTab}
                player={player}
                partner={partner}
                room={room}
                messages={messages}
                onSendMessage={handleSendMessage}
                onSendGoFood={handleSendGoFood}
                onTransferToPartner={handleTransferToPartner}
                onDepositSharedSavings={handleDepositSharedSavings}
                onQuickRequest={handleQuickRequest}
                onStartPhoneCall={() => {
                  setPhoneModalTab(null);
                  setActivePhoneCall(true);
                }}
                onCallAction={handleCallAction}
                onBujukAction={handleBujukAction}
                onClose={() => setPhoneModalTab(null)}
              />
            )}

            {activePhoneCall && (
              <PhoneCallOverlay
                partner={partner}
                onSelectReply={(replyText) => {
                  interactedTodayRef.current = true;
                  syncPlayerAndRoom(
                    {},
                    {
                      communicationLevel: Math.min(100, room.communicationLevel + 6),
                      romanticLevel: Math.min(100, room.romanticLevel + 4),
                    },
                  );
                  addBubble('player', player.nickname, replyText, 'love');
                  if (mode === 'solo') {
                    const aiReply = generateCallReplyText(replyText, partner);
                    window.setTimeout(() => {
                      soundEngine.playChatNotif();
                      addBubble('partner', partner?.nickname || 'Ayang', aiReply, 'love');
                    }, 450);
                  } else {
                    pushChatMsg(player.uid, player.nickname, `📞 ${replyText}`, 'chat');
                  }
                }}
                onSwitchToVideoCall={() => {
                  setActivePhoneCall(false);
                  setPhoneModalTab('call');
                }}
                onEndCall={() => setActivePhoneCall(false)}
              />
            )}

            {settingsOpen && (
              <GraphicsAudioModal
                quality={graphicsQuality}
                audio={audioSettings}
                timeSpeed={timeSpeed}
                myPairCode={storedUser?.pairCode}
                isOnlineMode={mode === 'online'}
                onChangeQuality={(q) => {
                  setGraphicsQuality(q);
                  saveGraphicsQuality(q);
                  sceneRef.current?.applyQuality(q);
                }}
                onChangeAudio={(next) => {
                  soundEngine.updateSettings(next);
                  setAudioSettings(soundEngine.getSettings());
                }}
                onChangeTimeSpeed={(s) => setTimeSpeed(s)}
                onSkipToEvening={() => {
                  eveningPromptedDayRef.current = 0;
                  setRoom((r) => ({ ...r, gameHour: 17.05 }));
                }}
                onLeaveGame={async () => {
                  setSettingsOpen(false);
                  if (mode === 'online') await signOutAccount();
                  setScreen('auth');
                }}
                onClose={() => setSettingsOpen(false)}
              />
            )}

            {room.status === 'broken' && (
              <BreakupRecapModal
                room={room}
                player={player}
                partner={partner}
                onRestart={handleRestartAfterBreakup}
              />
            )}
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}
