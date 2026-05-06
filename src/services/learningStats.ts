import dayjs from 'dayjs';
import { useStore, LearningSession } from '../store/useStore';

export function recordSession(
  course: string,
  durationMinutes: number,
  termsLearned: number,
  quizzesTaken: number = 0,
  quizzesCorrect: number = 0
) {
  const session: LearningSession = {
    date: dayjs().format('YYYY-MM-DD'),
    startTime: dayjs().subtract(durationMinutes, 'minute').format('HH:mm'),
    endTime: dayjs().format('HH:mm'),
    durationMinutes,
    termsLearned,
    quizzesTaken,
    quizzesCorrect,
    course,
  };
  useStore.getState().addSession(session);
}

export function getWeeklyStats() {
  const sessions = useStore.getState().sessions;
  const last7Days = Array.from({ length: 7 }, (_, i) =>
    dayjs().subtract(6 - i, 'day').format('YYYY-MM-DD')
  );

  return last7Days.map((date) => {
    const daySessions = sessions.filter((s) => s.date === date);
    return {
      date,
      duration: daySessions.reduce((a, s) => a + s.durationMinutes, 0),
      terms: daySessions.reduce((a, s) => a + s.termsLearned, 0),
    };
  });
}
