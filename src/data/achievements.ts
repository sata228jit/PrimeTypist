import { Achievement } from '../types';

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_step',
    title: 'First Step',
    description: 'Complete your first typing lesson or test.',
    icon: 'Footprints',
    unlocked: false,
  },
  {
    id: 'speed_10',
    title: '10 WPM',
    description: 'Reach a typing speed of 10 WPM.',
    icon: 'Zap',
    unlocked: false,
  },
  {
    id: 'speed_30',
    title: '30 WPM',
    description: 'Reach a typing speed of 30 WPM.',
    icon: 'Flame',
    unlocked: false,
  },
  {
    id: 'speed_50',
    title: '50 WPM',
    description: 'Reach an elite typing speed of 50 WPM.',
    icon: 'Award',
    unlocked: false,
  },
  {
    id: 'accuracy_master',
    title: 'Accuracy Master',
    description: 'Complete a test or lesson with 98% or higher accuracy.',
    icon: 'Target',
    unlocked: false,
  },
  {
    id: 'practice_champion',
    title: 'Practice Champion',
    description: 'Maintain a 7-day practice streak.',
    icon: 'Calendar',
    unlocked: false,
  },
  {
    id: 'speed_runner',
    title: 'Speed Runner',
    description: 'Complete a high-speed typing test above 45 WPM.',
    icon: 'Trophy',
    unlocked: false,
  },
  {
    id: 'share_achievement',
    title: 'Proud Typist',
    description: 'Copy and share your typing test achievement summary.',
    icon: 'Share2',
    unlocked: false,
  },
];
