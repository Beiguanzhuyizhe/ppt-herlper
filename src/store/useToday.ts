import { useEffect, useState } from 'react';
import dayjs from 'dayjs';
import { useStore } from './useStore';
import { summary } from '../learning/data';

export function useToday() {
  const state = useStore();
  const [, setMinute] = useState(0);
  useEffect(() => {
    const refresh = () => setMinute(i => i + 1);
    const timer = setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const today = dayjs().format('YYYY-MM-DD');
  return { today, todayStats: summary(state, today) };
}
