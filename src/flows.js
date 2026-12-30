import {
  choosePriorities, chooseWeekPriorities, fetchDayReview, fetchWeekReview, saveDayReview, saveWeekReview,
} from './api';
import { chosenForWeek, chosenTasks, withChosen, withChosenForWeek } from './tasks';

// How the answers and the most important tasks are kept for a day, and for a week by its Monday.
export const DAY = {
  readAnswers: fetchDayReview,
  saveAnswers: saveDayReview,
  saveChoice: choosePriorities,
  chosen: chosenTasks,
  withChosen,
};

export const WEEK = {
  readAnswers: fetchWeekReview,
  saveAnswers: saveWeekReview,
  saveChoice: chooseWeekPriorities,
  chosen: chosenForWeek,
  withChosen: withChosenForWeek,
};

// Short series of questions, one at a time. name is the answer's name on the server. Habits are
// ticked off for the day, and only asked about if the person has any. A question of the type "tasks" is about the most important tasks, and always comes last. They are chosen for the day or week
// that comes daysAhead after the one the questions are about. If it has begun before the person gets that
// far, titleNow and movesNow are used.
export const FLOWS = {
  startDay: {
    scope: DAY,
    title: 'startDay.open',
    finished: 'startDay.finished',
    daysAhead: 0,
    questions: [
      { type: 'text', name: 'gratitude', title: 'startDay.gratitude' },
      { type: 'text', name: 'intention', title: 'startDay.intention' },
    ],
  },
  endDay: {
    scope: DAY,
    title: 'endDay.open',
    finished: 'endDay.finished',
    daysAhead: 1,
    questions: [
      { type: 'score', name: 'score', title: 'endDay.score.title' },
      { type: 'mood', name: 'mood', title: 'endDay.mood.title' },
      { type: 'habits', title: 'endDay.habits' },
      { type: 'text', name: 'memory', title: 'endDay.memory' },
      {
        type: 'tasks',
        title: 'endDay.tomorrow.title',
        titleNow: 'choose.title',
        hint: 'choose.hint',
        moves: 'endDay.tomorrow.moves',
        movesNow: 'choose.moves',
      },
    ],
  },
  planWeek: {
    scope: WEEK,
    title: 'planWeek.open',
    finished: 'planWeek.finished',
    daysAhead: 0,
    questions: [
      { type: 'text', name: 'intention', title: 'planWeek.intention' },
      { type: 'tasks', title: 'planWeek.tasks.title', hint: 'planWeek.tasks.hint', moves: 'planWeek.tasks.moves' },
    ],
  },
  endWeek: {
    scope: WEEK,
    title: 'endWeek.open',
    finished: 'endWeek.finished',
    daysAhead: 7,
    questions: [
      { type: 'text', name: 'wins', title: 'endWeek.wins' },
      { type: 'text', name: 'lessons', title: 'endWeek.lessons' },
      { type: 'tasks', title: 'endWeek.tasks.title', titleNow: 'endWeek.tasks.titleNow', hint: 'endWeek.tasks.hint' },
    ],
  },
};
