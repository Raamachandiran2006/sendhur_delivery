'use client';

import { useState, useEffect } from 'react';
import type { Timestamp } from 'firebase/firestore';
import { Timer } from 'lucide-react';

interface ElapsedTimeTimerProps {
  startTime: Timestamp;
}

const ElapsedTimeTimer = ({ startTime }: ElapsedTimeTimerProps) => {
  const [elapsedTime, setElapsedTime] = useState('00:00');

  useEffect(() => {
    if (!startTime) return;

    const start = startTime.toDate();

    const calculateElapsedTime = () => {
      const now = new Date();
      const difference = now.getTime() - start.getTime();

      if (difference < 0) {
        return '00:00';
      }

      const totalSeconds = Math.floor(difference / 1000);
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = totalSeconds % 60;

      return `${String(minutes).padStart(2, '0')}:${String(
        seconds
      ).padStart(2, '0')}`;
    };

    setElapsedTime(calculateElapsedTime());

    const timerId = setInterval(() => {
      setElapsedTime(calculateElapsedTime());
    }, 1000);

    return () => clearInterval(timerId);
  }, [startTime]);

  return (
    <div className="flex items-center justify-end gap-1 text-muted-foreground">
      <Timer className="h-4 w-4" />
      <span className="font-mono text-base">{elapsedTime}</span>
    </div>
  );
};

export default ElapsedTimeTimer;
