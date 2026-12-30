import dayjs from 'dayjs';
import type { LearningSession } from './data';

// Keep fractions until the daily total is displayed. Calendar midnights can be 23 or 25 hours apart.
export function readingSegments(course: string, from: number, until: number, additions: number[]): LearningSession[] {
  const segments: LearningSession[] = [];
  for (let at = from; at < until;) {
    const start = dayjs(at);
    const end = dayjs(Math.min(until, start.add(1, 'day').startOf('day').valueOf()));
    const seconds = (end.valueOf() - at) / 1000;
    segments.push({
      date: start.format('YYYY-MM-DD'), startTime: start.format('YYYY-MM-DD HH:mm:ss'),
      endTime: end.format('YYYY-MM-DD HH:mm:ss'), course,
      durationSeconds: seconds, durationMinutes: seconds / 60,
      termsLearned: additions.filter(t => t >= at && t < end.valueOf()).length,
      quizzesTaken: 0, quizzesCorrect: 0,
    });
    at = end.valueOf();
  }
  return segments;
}
