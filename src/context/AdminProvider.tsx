'use client';

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useFirestore } from '@/firebase';
import { collection, query, where, onSnapshot, FirestoreError } from 'firebase/firestore';

interface AdminContextType {
  isRinging: boolean;
  hasUnseenOrder: boolean;
  playRingtone: () => void;
  stopRingtone: () => void;
}

const AdminContext = createContext<AdminContextType | undefined>(undefined);

export const AdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const db = useFirestore();
  const [isRinging, setIsRinging] = useState(false);
  const [hasUnseenOrder, setHasUnseenOrder] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  
  useEffect(() => {
    // Initialize Audio on the client side
    if (typeof window !== 'undefined' && !audioRef.current) {
      audioRef.current = new Audio('/ringtone.mp3');
      audioRef.current.loop = true;
    }
  }, []);

  useEffect(() => {
    if (!db) return;

    const q = query(
      collection(db, 'orders'),
      where('status', '==', 'PLACED'),
      where('isSeen', '==', false)
    );

    const unsubscribe = onSnapshot(q, (querySnapshot) => {
        const hasNew = !querySnapshot.empty;
        setHasUnseenOrder(hasNew);
        if (!hasNew && audioRef.current && !audioRef.current.paused) {
          audioRef.current.pause();
          setIsRinging(false);
        }
    },
    (error: FirestoreError) => {
        console.error("Error fetching unseen orders:", error);
    });

    return () => unsubscribe();
  }, [db]);
  
  const playRingtone = useCallback(() => {
    if (audioRef.current && audioRef.current.paused) {
      audioRef.current.play().catch(e => console.error("Audio play failed:", e));
      setIsRinging(true);
    }
  }, []);

  const stopRingtone = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsRinging(false);
  }, []);
  
  return (
    <AdminContext.Provider value={{ isRinging, hasUnseenOrder, playRingtone, stopRingtone }}>
      {children}
    </AdminContext.Provider>
  );
};

export const useAdmin = () => {
  const context = useContext(AdminContext);
  if (context === undefined) {
    throw new Error('useAdmin must be used within an AdminProvider');
  }
  return context;
};
