import { useEffect, useRef, useState } from 'react';
import { AddDialog } from './components/AddDialog';
import { FocusDialog } from './components/FocusDialog';
import { Navigation } from './components/Navigation';
import { Notifications } from './components/Notifications';
import { QuestionFlow } from './components/QuestionFlow';
import { useLanguage } from './i18n/LanguageContext';
import { CalendarPage } from './pages/CalendarPage';
import { HabitsPage } from './pages/HabitsPage';
import { LoginPage } from './pages/LoginPage';
import { MorePage } from './pages/MorePage';
import { TasksPage } from './pages/TasksPage';
import { TodayPage } from './pages/TodayPage';
import { WORK } from './areas';
import { createChangeQueue } from './changeQueue';
import { dayToEnd, weekToEnd, weekToPlan } from './dates';
import { DAY, FLOWS } from './flows';
import { isRunning } from './focus';
import { useFlows } from './useFlows';
import { useFocus } from './useFocus';
import { usePage } from './usePage';
import { useToday } from './useToday';
import {
  createTodo,
  deleteTodo,
  fetchCurrentUser,
  fetchSyncStatus,
  fetchTodos,
  logout,
  saveFocusSession,
  syncGoogleTasks,
  updateTodo
} from './api';

const MAX_TITLE_LENGTH = 20;

function App() {
  const { t, locale, errorText, formatClock } = useLanguage();
  const page = usePage();
  const today = useToday();
  const [currentUser, setCurrentUser] = useState(null);
  const [syncStatus, setSyncStatus] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [tasks, setTasks] = useState(null); // null until the first list has arrived
  const [notifications, setNotifications] = useState([]);
  const [calendarVersion, setCalendarVersion] = useState(0); // goes up when something was added to the calendar
  const isSignedIn = Boolean(currentUser?.authenticated);
  const [changes] = useState(createChangeQueue);
  const flows = useFlows();
  const lastLoad = useRef(0);

  useEffect(() => {
    loadCurrentUser();
  }, []);

  useEffect(() => {
    if (isSignedIn) {
      loadTasks();
      loadSyncStatus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn]);

  useEffect(() => {
    if (notifications.length === 0) return undefined;
    const timer = setTimeout(() => {
      setNotifications(prev => prev.slice(1));
    }, 5000);
    return () => clearTimeout(timer);
  }, [notifications]);

  const addNotification = (message, type = 'info') => {
    // The same message is shown once. Otherwise ticking off a few tasks on a phone covers the page.
    setNotifications(prev => [
      ...prev.filter(notification => notification.message !== message),
      { id: `${Date.now()}-${Math.random()}`, message, type },
    ]);
  };

  const removeNotification = (id) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
  };

  const session = useFocus({
    tasks,
    saveSession: async (finished) => {
      const { todoId, focusSessions } = await changes.save(finished.todoId, () => saveFocusSession(finished));
      setTasks(prev => prev && prev.map(task => (task.id === todoId ? { ...task, focusSessions } : task)));
    },
    onSaveFailed: () => addNotification(t('focus.notSaved'), 'error'),
  });

  const focusTask = tasks?.find(task => task.id === session.focus?.todoId);

  const clock = isRunning(session.focus) ? formatClock(session.left) : null;
  useEffect(() => {
    // For someone who works in another window.
    document.title = clock ? `${clock} · ${t('app.title')}` : t('app.title');
  }, [clock, t]);

  const loadCurrentUser = async () => {
    try {
      setCurrentUser(await fetchCurrentUser());
    } catch (error) {
      console.error('Failed to load current user:', error);
      setCurrentUser({ authenticated: false });
    } finally {
      setIsAuthLoading(false);
    }
  };

  const loadSyncStatus = async () => {
    try {
      setSyncStatus(await fetchSyncStatus());
    } catch (error) {
      console.error('Failed to load sync status:', error);
      setSyncStatus(null);
    }
  };

  const loadTasks = async () => {
    const load = ++lastLoad.current;
    try {
      const loaded = await changes.read(fetchTodos);
      if (load !== lastLoad.current) return;
      setTasks(loaded);
      session.keepOnlyFor(loaded);
    } catch (error) {
      console.error('Failed to load todos:', error);
      setTasks(prev => prev ?? []);
      addNotification(t('tasks.errors.load'), 'error');
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (error) {
      console.error('Failed to log out:', error);
      // The session may be gone already. If not, the person has to know that they are still signed in.
      const user = await fetchCurrentUser().catch(() => null);
      if (user?.authenticated !== false) {
        addNotification(t('auth.logoutFailed'), 'error');
        return;
      }
    }
    setCurrentUser({ authenticated: false });
    setTasks(null);
    setSyncStatus(null);
    session.cancel();
    flows.forgetAll();
    window.location.hash = '';
  };

  const handleSync = async () => {
    try {
      setIsSyncing(true);
      await changes.allSaved(); // A task on its way out of Google would look deleted there.
      const result = await syncGoogleTasks();
      addNotification(
        t('sync.done', { imported: result.importedCount || 0, updated: result.updatedCount || 0 }),
        'success'
      );
      await loadTasks();
      await loadSyncStatus();
    } catch (error) {
      console.error('Failed to sync Google Tasks:', error);
      addNotification(errorText('sync.error', error.response?.data?.message), 'error');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleToggle = async (id, completed) => {
    const setCompleted = (value) => {
      setTasks(prev => prev && prev.map(task => (task.id === id ? { ...task, completed: value } : task)));
    };

    try {
      if (!completed) session.endFor(id, true);
      setCompleted(!completed);
      await changes.save(id, () => updateTodo(id, { completed: !completed }));
      addNotification(t(completed ? 'tasks.markedNotDone' : 'tasks.markedDone'), 'success');
    } catch (error) {
      console.error('Failed to toggle todo:', error);
      setCompleted(completed);
      addNotification(t('tasks.errors.update'), 'error');
    }
  };

  const handleDelete = async (id) => {
    const description = tasks.find(task => task.id === id)?.description || '';
    try {
      setTasks(prev => prev.filter(task => task.id !== id));
      await changes.save(id, () => deleteTodo(id));
      session.endFor(id, false);
      const title = description.length > MAX_TITLE_LENGTH ? `${description.slice(0, MAX_TITLE_LENGTH)}...` : description;
      addNotification(t('tasks.removed', { title }), 'info');
    } catch (error) {
      console.error('Failed to delete todo:', error);
      loadTasks();
      addNotification(t('tasks.errors.remove'), 'error');
    }
  };

  const handleAreaChange = async (id, area) => {
    try {
      const { completed } = tasks.find(task => task.id === id);
      const saved = await changes.save(id, () => updateTodo(id, { completed, area }));
      setTasks(prev => prev && prev.map(task => (
        task.id === id ? { ...task, area: saved.area, syncStatus: saved.syncStatus } : task
      )));
      addNotification(t(saved.area === WORK ? 'area.changedToWork' : 'area.changedToPrivate'), 'success');
    } catch (error) {
      console.error('Failed to change area:', error);
      loadTasks(); // The answer can be lost although the change was saved.
      addNotification(errorText('tasks.errors.update', error.response?.data?.message), 'error');
    }
  };

  // period is a day, or the Monday of a week. The answer says if the choice was saved. If not, the person
  // can try again without choosing from the start.
  const handleChoose = async (scope, period, todoIds, message) => {
    try {
      // Any task can lose or get a place, so changes to all of them wait for this one.
      const chosen = await changes.save(tasks.map(task => task.id), () => scope.saveChoice(period, todoIds));
      setTasks(prev => prev && scope.withChosen(prev, chosen, period));
      addNotification(message, 'success');
      return true;
    } catch (error) {
      console.error('Failed to choose the most important tasks:', error);
      loadTasks(); // The answer can be lost although the choice was saved.
      addNotification(errorText('choose.error', error.response?.data?.message), 'error');
      return false;
    }
  };

  // Always about today, also when an answer from yesterday is left: this is what the day begins with.
  const startDay = () => flows.show('startDay', today);
  const endDay = () => flows.showNext('endDay', dayToEnd());

  // todoIds are the most important tasks for target, or null if that choice is not changed.
  const finishFlow = async (kind, period, target, todoIds) => {
    const { scope, finished } = FLOWS[kind];
    if (todoIds && !(await handleChoose(scope, target, todoIds, t(finished)))) return false;
    if (!todoIds) addNotification(t(finished), 'success');
    flows.finish(kind, period);
    return true;
  };

  if (isAuthLoading) {
    return <p className="flex min-h-screen items-center justify-center p-6 text-zinc-600">{t('app.loadingProfile')}</p>;
  }

  if (!isSignedIn) return <LoginPage />;

  const taskActions = { onToggle: handleToggle, onDelete: handleDelete, onAreaChange: handleAreaChange, isSyncing };

  const isAnswering = flows.isAnyShown && Boolean(tasks);
  // The time can run out while the person does something else. The clock then waits until that is done.
  const isFocusShown = session.isShown && !isAdding && !isAnswering && Boolean(focusTask);

  return (
    <>
      <Notifications notifications={notifications} onRemove={removeNotification} />

      {/* While the dialog is open, nothing behind it can be reached with the keyboard or a screen reader. */}
      <div inert={isAdding || isAnswering || isFocusShown ? '' : undefined} className="md:flex">
        <Navigation page={page} onAdd={() => setIsAdding(true)} />
        <main className="min-w-0 max-w-6xl flex-1 px-5 pb-32 pt-5 md:px-11 md:pb-16 md:pt-9">
          {!tasks && !['more', 'habits'].includes(page) && <p className="text-zinc-600">{t('tasks.loading')}</p>}
          {tasks && page === 'today' && (
            <TodayPage
              today={today}
              tasks={tasks}
              taskActions={taskActions}
              onChoose={todoIds => handleChoose(DAY, today, todoIds, t('choose.saved'))}
              isAnswering={isAnswering}
              isStartingDay={flows.isBegun('startDay', today)}
              onStartDay={startDay}
              onEndDay={endDay}
              calendarVersion={calendarVersion}
              session={session}
            />
          )}
          {tasks && page === 'calendar' && (
            <CalendarPage
              today={today}
              tasks={tasks}
              calendarVersion={calendarVersion}
              isAnswering={isAnswering}
              onPlanWeek={monday => flows.show('planWeek', monday)}
              onEndWeek={monday => flows.show('endWeek', monday)}
            />
          )}
          {tasks && page === 'tasks' && (
            <TasksPage today={today} tasks={tasks} taskActions={taskActions} onSync={handleSync} isSyncing={isSyncing} />
          )}
          {page === 'habits' && <HabitsPage today={today} isHidden={isAnswering} addNotification={addNotification} />}
          {page === 'more' && (
            <MorePage
              user={currentUser}
              syncStatus={syncStatus}
              canAnswer={Boolean(tasks)}
              onStartDay={startDay}
              onEndDay={endDay}
              onPlanWeek={() => flows.showNext('planWeek', weekToPlan(today, locale))}
              onEndWeek={() => flows.showNext('endWeek', weekToEnd(today, locale))}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {tasks && flows.begun.map(flow => (
        <QuestionFlow
          key={`${flow.kind} ${flow.period}`}
          kind={flow.kind}
          period={flow.period}
          isOpen={flows.isShown(flow)}
          today={today}
          tasks={tasks}
          onFinish={finishFlow}
          onClose={flows.hide}
          onUnsavedChange={flows.setUnsaved}
          addNotification={addNotification}
        />
      ))}

      {isFocusShown && (
        <FocusDialog
          session={session}
          task={focusTask}
          onDone={() => (focusTask.completed ? session.cancel() : handleToggle(focusTask.id, false))}
        />
      )}

      <AddDialog
        isOpen={isAdding}
        onClose={() => setIsAdding(false)}
        onCreate={createTodo}
        onApproved={() => {
          loadTasks();
          loadSyncStatus();
          setCalendarVersion(previous => previous + 1);
        }}
        addNotification={addNotification}
      />
    </>
  );
}

export default App;
