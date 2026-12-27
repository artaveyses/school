import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BottomSheet, Host } from '@expo/ui';
import { Task, useSchoolStore } from './src/store';
import { api, BookRow as BookRecord, HomeworkRow as HomeworkRecord, LessonRow as LessonRecord } from './src/api';
import * as SecureStore from 'expo-secure-store';
import { useQuery } from '@tanstack/react-query';
import { Href, useRouter } from 'expo-router';

type Tab = 'Главная' | 'Домашка' | 'Расписание' | 'Учебники' | 'Профиль';
const ink = '#17203B', muted = '#7A8199', blue = '#5369F8', paper = '#FFFFFF', bg = '#F5F6FA';
const week = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];

const localISODate = (value: Date) => `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
function dueDateFor(label: string) {
  const date = new Date();
  if (label === 'Завтра') date.setDate(date.getDate() + 1);
  else if (label === 'Пятница') date.setDate(date.getDate() + ((5 - date.getDay() + 7) % 7));
  return localISODate(date);
}
function dueLabel(dateText: string) {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateText}T00:00:00`);
  const delta = Math.round((target.getTime() - today.getTime()) / 86400000);
  if (delta === 0) return 'Сегодня';
  if (delta === 1) return 'Завтра';
  return new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(target);
}
const mapHomework = (x: HomeworkRecord): Task => ({ id: String(x.id), subject: x.subject, description: x.description, due: dueLabel(x.due_date), dueDate: x.due_date, done: x.completed });
const mapLesson = (x: LessonRecord) => ({ id: String(x.id), weekday: x.weekday, subject: x.subject, time: x.starts_at ?? '08:30' });
const mapBook = (x: BookRecord) => ({ id: String(x.id), subject: x.subject, title: x.title, author: x.author, grade: x.grade });
const numericId = (id: string) => /^\d+$/.test(id) ? Number(id) : null;

async function syncSchoolData(base: string, token: string) {
  const state = useSchoolStore.getState();
  let [remoteTasks, remoteLessons, remoteBooks] = await Promise.all([api.homework(base, token), api.lessons(base, token), api.books(base, token)]);
  await Promise.all([
    ...state.tasks.map(async (item) => {
      const id = numericId(item.id);
      const remote = id === null ? remoteTasks.find(row => row.subject === item.subject && row.description === item.description && row.due_date === (item.dueDate ?? dueDateFor(item.due))) : remoteTasks.find(row => row.id === id);
      const body = { subject: item.subject, description: item.description, due_date: item.dueDate ?? dueDateFor(item.due), completed: item.done };
      if (remote && (remote.subject !== body.subject || remote.description !== body.description || remote.due_date !== body.due_date || remote.completed !== body.completed)) {
        const updated = await api.updateHomework(base, token, remote.id, body);
        if (id === null) state.replaceTask(item.id, mapHomework(updated));
      } else if (remote && id === null) state.replaceTask(item.id, mapHomework(remote));
      else if (!remote) {
        const created = await api.addHomework(base, token, body);
        state.replaceTask(item.id, mapHomework(created));
      }
    }),
    ...state.lessons.map(async (item) => {
      const id = numericId(item.id);
      const remote = id === null ? remoteLessons.find(row => row.weekday === item.weekday && row.subject === item.subject && row.starts_at === item.time) : remoteLessons.find(row => row.id === id);
      const body = { weekday: item.weekday, position: 1, subject: item.subject, starts_at: item.time };
      if (remote && (remote.weekday !== body.weekday || remote.subject !== body.subject || remote.starts_at !== body.starts_at)) {
        const updated = await api.updateLesson(base, token, remote.id, body);
        if (id === null) state.replaceLesson(item.id, mapLesson(updated));
      } else if (remote && id === null) state.replaceLesson(item.id, mapLesson(remote));
      else if (!remote) {
        const created = await api.addLesson(base, token, body);
        state.replaceLesson(item.id, mapLesson(created));
      }
    }),
    ...state.books.map(async (item, index) => {
      const id = numericId(item.id ?? '');
      const remote = id === null ? remoteBooks.find(row => row.subject === item.subject && row.title === item.title && row.author === item.author && row.grade === item.grade) : remoteBooks.find(row => row.id === id);
      const body = { subject: item.subject, title: item.title, author: item.author, grade: item.grade };
      if (remote && (remote.subject !== body.subject || remote.title !== body.title || remote.author !== body.author || remote.grade !== body.grade)) {
        const updated = await api.updateBook(base, token, remote.id, body);
        if (id === null) state.updateBook(index, mapBook(updated));
      } else if (remote && id === null) state.updateBook(index, mapBook(remote));
      else if (!remote) {
        const created = await api.addBook(base, token, body);
        state.updateBook(index, mapBook(created));
      }
    }),
  ]);
  [remoteTasks, remoteLessons, remoteBooks] = await Promise.all([api.homework(base, token), api.lessons(base, token), api.books(base, token)]);
  return [remoteTasks, remoteLessons, remoteBooks] as const;
}

const tabRoutes: Record<Tab, Href> = { 'Главная': '/', 'Домашка': '/homework', 'Расписание': '/schedule', 'Учебники': '/books', 'Профиль': '/profile' };

export default function App({ initialTab = 'Главная' }: { initialTab?: Tab }) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const router = useRouter();
  const navigate = (next: Tab) => { setTab(next); router.replace(tabRoutes[next]); };
  const tasks = useSchoolStore(state => state.tasks);
  const storeAdd = useSchoolStore(state => state.add);
  const storeToggle = useSchoolStore(state => state.toggle);
  const storeUpdateTask = useSchoolStore(state => state.updateTask);
  const storeReplaceTask = useSchoolStore(state => state.replaceTask);
  const storeRemove = useSchoolStore(state => state.remove);
  const lessons = useSchoolStore(state => state.lessons);
  const storeAddLesson = useSchoolStore(state => state.addLesson);
  const storeUpdateLesson = useSchoolStore(state => state.updateLesson);
  const storeReplaceLesson = useSchoolStore(state => state.replaceLesson);
  const storeRemoveLesson = useSchoolStore(state => state.removeLesson);
  const apiBaseUrl = useSchoolStore(state => state.apiBaseUrl);
  const accessToken = useSchoolStore(state => state.accessToken);
  const userName = useSchoolStore(state => state.userName);
  const setApiBaseUrl = useSchoolStore(state => state.setApiBaseUrl);
  const setSession = useSchoolStore(state => state.setSession);
  const clearSession = useSchoolStore(state => state.clearSession);
  const clearLocalData = useSchoolStore(state => state.clearLocalData);
  const replaceTasks = useSchoolStore(state => state.replaceTasks);
  const replaceBooks = useSchoolStore(state => state.replaceBooks);
  const replaceLessons = useSchoolStore(state => state.replaceLessons);
  const [modal, setModal] = useState(false);
  const [modalMode, setModalMode] = useState<'homework' | 'book' | 'schedule'>('homework');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [due, setDue] = useState('Завтра');
  const [editingTask, setEditingTask] = useState<string | null>(null);
  const books = useSchoolStore(state => state.books);
  const storeAddBook = useSchoolStore(state => state.addBook);
  const storeUpdateBook = useSchoolStore(state => state.updateBook);
  const storeRemoveBook = useSchoolStore(state => state.removeBook);
  const [bookSubject, setBookSubject] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookGrade, setBookGrade] = useState('');
  const [editingBook, setEditingBook] = useState<number | null>(null);
  const [lessonSubject, setLessonSubject] = useState('');
  const [lessonTime, setLessonTime] = useState('08:30');
  const [lessonDay, setLessonDay] = useState(0);
  const [editingLesson, setEditingLesson] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [serverAddress, setServerAddress] = useState(apiBaseUrl);
  const [weekOffset, setWeekOffset] = useState(0);
  const [homeworkFilter, setHomeworkFilter] = useState('Все');
  const remaining = tasks.filter(x => !x.done).length;
  const completed = tasks.filter(x => x.done).length;
  const overdue = tasks.filter(x => !x.done && (x.dueDate ?? dueDateFor(x.due)) < localISODate(new Date())).length;
  const shownTasks = tasks.filter(x => homeworkFilter === 'Все' || (homeworkFilter === 'Готово' ? x.done : !x.done && x.due === homeworkFilter));
  const today = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());

  const remoteQuery = useQuery({
    queryKey: ['school-data', apiBaseUrl, accessToken],
    queryFn: () => syncSchoolData(apiBaseUrl, accessToken!),
    enabled: Boolean(accessToken),
    staleTime: 30_000,
  });
  useEffect(() => {
    if (!remoteQuery.data) return;
    const [remoteTasks, remoteLessons, remoteBooks] = remoteQuery.data;
    replaceTasks(remoteTasks.map(mapHomework)); replaceLessons(remoteLessons.map(mapLesson)); replaceBooks(remoteBooks.map(mapBook));
  }, [remoteQuery.data, replaceBooks, replaceLessons, replaceTasks]);
  useEffect(() => {
    if (remoteQuery.error) Alert.alert('Нет связи с сервером', remoteQuery.error.message);
  }, [remoteQuery.error]);

  const signIn = async (register: boolean) => {
    if (!email.trim() || password.length < 8) { Alert.alert('Проверь данные', 'Введи почту и пароль не короче 8 символов.'); return; }
    setAuthBusy(true);
    try {
      const base = (serverAddress.trim() || apiBaseUrl).replace(/\/$/, '');
      const result = register ? await api.register(base, email.trim(), password, displayName.trim() || 'Ученик') : await api.login(base, email.trim(), password);
      if (register) {
        await Promise.all([
          ...tasks.map(item => api.addHomework(base, result.access_token, { subject: item.subject, description: item.description, due_date: item.dueDate ?? dueDateFor(item.due), completed: item.done })),
          ...lessons.map(item => api.addLesson(base, result.access_token, { weekday: item.weekday, position: 1, subject: item.subject, starts_at: item.time })),
          ...books.map(item => api.addBook(base, result.access_token, { subject: item.subject, title: item.title, author: item.author, grade: item.grade })),
        ]);
      } else {
        const [remoteTasks, remoteLessons, remoteBooks] = await Promise.all([api.homework(base, result.access_token), api.lessons(base, result.access_token), api.books(base, result.access_token)]);
        await Promise.all([
          ...tasks.filter(item => !remoteTasks.some(row => row.subject === item.subject && row.description === item.description && row.due_date === (item.dueDate ?? dueDateFor(item.due)))).map(item => api.addHomework(base, result.access_token, { subject: item.subject, description: item.description, due_date: item.dueDate ?? dueDateFor(item.due), completed: item.done })),
          ...lessons.filter(item => !remoteLessons.some(row => row.weekday === item.weekday && row.subject === item.subject && row.starts_at === item.time)).map(item => api.addLesson(base, result.access_token, { weekday: item.weekday, position: 1, subject: item.subject, starts_at: item.time })),
          ...books.filter(item => !remoteBooks.some(row => row.subject === item.subject && row.title === item.title && row.author === item.author && row.grade === item.grade)).map(item => api.addBook(base, result.access_token, { subject: item.subject, title: item.title, author: item.author, grade: item.grade })),
        ]);
      }
      await SecureStore.setItemAsync('school-headquarters-auth-token', result.access_token);
      setApiBaseUrl(base);
      setSession(result.access_token, result.name);
    } catch (error) { Alert.alert(register ? 'Не удалось создать аккаунт' : 'Не удалось войти', error instanceof Error ? error.message : 'Повтори попытку.'); }
    finally { setAuthBusy(false); }
  };
  const signOut = async () => {
    await SecureStore.deleteItemAsync('school-headquarters-auth-token');
    clearSession(); clearLocalData();
  };

  const addTask = () => {
    if (!subject.trim() || !description.trim()) { Alert.alert('Заполни задание', 'Укажи предмет и текст домашнего задания.'); return; }
    const old = tasks.find(x => x.id === editingTask);
    const item = { id: editingTask ?? `local-${Date.now()}`, subject: subject.trim(), description: description.trim(), due, dueDate: old?.due === due ? old.dueDate : dueDateFor(due), done: old?.done ?? false };
    if (editingTask) {
      storeUpdateTask(item);
      const id = numericId(item.id);
      if (accessToken && id !== null) api.updateHomework(apiBaseUrl, accessToken, id, { subject: item.subject, description: item.description, due_date: item.dueDate ?? dueDateFor(due), completed: item.done }).catch(error => Alert.alert('Не удалось синхронизировать', error.message));
    } else {
      storeAdd(item);
      if (accessToken) api.addHomework(apiBaseUrl, accessToken, { subject: item.subject, description: item.description, due_date: item.dueDate ?? dueDateFor(due), completed: false }).then(remote => storeReplaceTask(item.id, mapHomework(remote))).catch(error => Alert.alert('Сохранено на устройстве', `Сервер не принял задание: ${error.message}`));
    }
    setEditingTask(null); setSubject(''); setDescription(''); setDue('Завтра'); setModal(false);
  };
  const openTask = (task: Task) => { setEditingTask(task.id); setSubject(task.subject); setDescription(task.description); setDue(task.due); setModalMode('homework'); setModal(true); };
  const addBook = () => {
    if (!bookSubject.trim() || !bookTitle.trim()) { Alert.alert('Заполни учебник', 'Укажи предмет и название.'); return; }
    const item = { subject: bookSubject.trim(), title: bookTitle.trim(), author: bookAuthor.trim(), grade: bookGrade.trim() };
    if (editingBook !== null) {
      storeUpdateBook(editingBook, item);
      const id = numericId(books[editingBook]?.id ?? '');
      if (accessToken && id !== null) api.updateBook(apiBaseUrl, accessToken, id, item).catch(error => Alert.alert('Не удалось синхронизировать', error.message));
    } else {
      storeAddBook(item);
      if (accessToken) api.addBook(apiBaseUrl, accessToken, item).then(remote => storeUpdateBook(books.length, mapBook(remote))).catch(error => Alert.alert('Сохранено на устройстве', `Сервер не принял учебник: ${error.message}`));
    }
    setEditingBook(null); setBookSubject(''); setBookTitle(''); setBookAuthor(''); setBookGrade(''); setModal(false);
  };
  const openBook = (index?: number) => {
    const found = index === undefined ? undefined : books[index];
    setEditingBook(index ?? null); setBookSubject(found?.subject ?? ''); setBookTitle(found?.title ?? ''); setBookAuthor(found?.author ?? ''); setBookGrade(found?.grade ?? '');
    setModalMode('book'); setModal(true);
  };
  const saveLesson = () => {
    if (!lessonSubject.trim() || !/^([01]\d|2[0-3]):[0-5]\d$/.test(lessonTime)) { Alert.alert('Проверь данные', 'Введи предмет и время в формате ЧЧ:ММ.'); return; }
    const item = { id: editingLesson ?? `local-${Date.now()}`, weekday: lessonDay, subject: lessonSubject.trim(), time: lessonTime };
    const body = { weekday: item.weekday, position: 1, subject: item.subject, starts_at: item.time };
    if (editingLesson) {
      storeUpdateLesson(item);
      const id = numericId(editingLesson);
      if (accessToken && id !== null) api.updateLesson(apiBaseUrl, accessToken, id, body).catch(error => Alert.alert('Не удалось синхронизировать', error.message));
    } else {
      storeAddLesson(item);
      if (accessToken) api.addLesson(apiBaseUrl, accessToken, body).then(remote => storeReplaceLesson(item.id, mapLesson(remote))).catch(error => Alert.alert('Сохранено на устройстве', `Сервер не принял урок: ${error.message}`));
    }
    setLessonSubject(''); setLessonTime('08:30'); setEditingLesson(null); setModal(false);
  };
  const openLesson = (id?: string) => {
    const found = id ? lessons.find(x => x.id === id) : undefined;
    setEditingLesson(found?.id ?? null); setLessonSubject(found?.subject ?? ''); setLessonTime(found?.time ?? '08:30'); setLessonDay(found?.weekday ?? 0);
    setModalMode('schedule'); setModal(true);
  };
  const toggle = (id: string) => {
    const old = tasks.find(x => x.id === id); if (!old) return;
    const item = { ...old, done: !old.done }; storeToggle(id);
    const remoteId = numericId(id);
    if (accessToken && remoteId !== null) api.updateHomework(apiBaseUrl, accessToken, remoteId, { subject: item.subject, description: item.description, due_date: item.dueDate ?? dueDateFor(item.due), completed: item.done }).catch(error => Alert.alert('Не удалось синхронизировать', error.message));
  };
  const remove = (id: string) => Alert.alert('Удалить задание?', 'Это действие нельзя отменить.', [{ text: 'Отмена', style: 'cancel' }, { text: 'Удалить', style: 'destructive', onPress: () => {
    const remoteId = numericId(id);
    if (accessToken && remoteId !== null) api.deleteHomework(apiBaseUrl, accessToken, remoteId).then(() => storeRemove(id)).catch(error => Alert.alert('Не удалось удалить', error.message)); else storeRemove(id);
  } }]);
  const removeLesson = (id: string, name: string) => Alert.alert('Удалить урок?', name, [{ text: 'Отмена', style: 'cancel' }, { text: 'Удалить', style: 'destructive', onPress: () => {
    const remoteId = numericId(id);
    if (accessToken && remoteId !== null) api.deleteLesson(apiBaseUrl, accessToken, remoteId).then(() => storeRemoveLesson(id)).catch(error => Alert.alert('Не удалось удалить', error.message)); else storeRemoveLesson(id);
  } }]);
  const removeBook = (index: number) => Alert.alert('Удалить учебник?', 'Убрать его из списка?', [{ text: 'Отмена', style: 'cancel' }, { text: 'Удалить', style: 'destructive', onPress: () => {
    const remoteId = numericId(books[index]?.id ?? '');
    if (accessToken && remoteId !== null) api.deleteBook(apiBaseUrl, accessToken, remoteId).then(() => storeRemoveBook(index)).catch(error => Alert.alert('Не удалось удалить', error.message)); else storeRemoveBook(index);
  } }]);

  return <SafeAreaView style={s.safe}><StatusBar barStyle="dark-content" />
    <View style={s.top}><View><Text style={s.brand}>Школьный штаб</Text><Text style={s.date}>{today}</Text></View><View style={s.avatar}><Text style={s.avatarText}>А</Text></View></View>
    <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
      {tab === 'Главная' && <>
        <Text style={s.greeting}>Привет, {userName.split(' ')[0] || 'ученик'} 👋</Text><Text style={s.subtitle}>Твой день под контролем</Text>
        <View style={s.statsRow}><View style={[s.statCard, { backgroundColor: '#EEF0FF' }]}><Text style={s.statNumber}>{remaining}</Text><Text style={s.statLabel}>осталось сделать</Text></View><View style={[s.statCard, { backgroundColor: '#E8F8F1' }]}><Text style={[s.statNumber, { color: '#29946C' }]}>{completed}</Text><Text style={s.statLabel}>уже выполнено</Text></View></View>
        <Section title="Ближайшие уроки" action="Расписание" onPress={() => navigate('Расписание')} />
        <View style={s.card}>{lessons.filter(x => x.weekday === ((new Date().getDay() + 6) % 7)).slice(0, 3).map((x, i) => <LessonRow key={x.id} time={x.time} name={x.subject} room={`Урок ${i + 1}`} tint={['#EEF0FF', '#FFF2E9', '#E8F8F1'][i % 3]} />)}{lessons.every(x => x.weekday !== ((new Date().getDay() + 6) % 7)) && <Text style={s.taskDue}>На сегодня уроки не добавлены</Text>}</View>
        <Section title="Скоро сдать" action="Все задания" onPress={() => navigate('Домашка')} />
        {remaining === 0 && <Text style={s.note}>Ближайших сроков нет. Добавь задание, чтобы увидеть его здесь.</Text>}
        {tasks.filter(x => !x.done).slice(0, 2).map(x => <TaskCard key={x.id} task={x} onToggle={() => toggle(x.id)} onEdit={() => openTask(x)} onDelete={() => remove(x.id)} />)}
        <Pressable onPress={() => { setEditingTask(null); setSubject(''); setDescription(''); setDue('Завтра'); setModalMode('homework'); setModal(true); }} style={s.addLarge}><Text style={s.plus}>＋</Text><Text style={s.addLargeText}>Добавить домашку</Text></Pressable>
      </>}
      {tab === 'Домашка' && <><PageTitle title="Моя домашка" caption={`${remaining} задания ждут тебя`} /><View style={s.filterRow}>{['Все', 'Сегодня', 'Завтра', 'Готово'].map(x => <Pressable key={x} onPress={() => setHomeworkFilter(x)} style={[s.filter, homeworkFilter === x && s.filterActive]}><Text style={[s.filterText, homeworkFilter === x && s.filterTextActive]}>{x}</Text></Pressable>)}</View>{shownTasks.length ? shownTasks.map(x => <TaskCard key={x.id} task={x} onToggle={() => toggle(x.id)} onEdit={() => openTask(x)} onDelete={() => remove(x.id)} />) : <Text style={s.note}>Здесь пока пусто.</Text>}<Pressable onPress={() => { setEditingTask(null); setSubject(''); setDescription(''); setModalMode('homework'); setModal(true); }} style={s.primaryBtn}><Text style={s.primaryText}>＋  Добавить задание</Text></Pressable></>}
      {tab === 'Расписание' && <><PageTitle title="Расписание" caption="Твоя учебная неделя" /><View style={s.weekNav}><Pressable onPress={() => setWeekOffset(x => x - 1)}><Text style={s.navArrow}>‹</Text></Pressable><Text style={s.weekLabel}>{weekOffset === 0 ? 'Эта неделя' : `${Math.abs(weekOffset)} нед. ${weekOffset < 0 ? 'назад' : 'вперёд'}`}</Text><Pressable onPress={() => setWeekOffset(x => x + 1)}><Text style={s.navArrow}>›</Text></Pressable></View>{week.map((day, i) => <View key={day} style={s.dayCard}><Text style={s.dayName}>{day}</Text>{lessons.filter(x => x.weekday === i).map(x => <Pressable key={x.id} onPress={() => openLesson(x.id)} onLongPress={() => removeLesson(x.id, x.subject)} style={s.lessonLine}><Text style={s.lessonTime}>{x.time}</Text><Text style={s.lessonName}>{x.subject}</Text><Text style={s.chevron}>›</Text></Pressable>)}{lessons.every(x => x.weekday !== i) && <Text style={s.taskDue}>Уроков пока нет</Text>}</View>)}<Pressable onPress={() => openLesson()} style={s.primaryBtn}><Text style={s.primaryText}>＋  Добавить урок</Text></Pressable></>}
      {tab === 'Учебники' && <><PageTitle title="Мои учебники" caption="Все материалы в одном месте" />{books.map((x, i) => <View key={`${x.title}${i}`} style={s.bookCard}><View style={s.bookIcon}><Text style={{ fontSize: 24 }}>📘</Text></View><View style={{ flex: 1 }}><Text style={s.taskSubject}>{x.subject}{x.grade ? ` · ${x.grade}` : ''}</Text><Text style={s.taskText}>{x.title}</Text><Text style={s.taskDue}>{x.author || 'Автор не указан'}</Text></View><Pressable onPress={() => Alert.alert('Действия с учебником', undefined, [{ text: 'Изменить', onPress: () => openBook(i) }, { text: 'Удалить', style: 'destructive', onPress: () => removeBook(i) }, { text: 'Отмена', style: 'cancel' }])}><Text style={s.more}>•••</Text></Pressable></View>)}<Pressable onPress={() => openBook()} style={s.primaryBtn}><Text style={s.primaryText}>＋  Добавить учебник</Text></Pressable><Text style={s.note}>Поиск решений показывает только подтверждённые совпадения. Автоматический поиск источников пока не подключён.</Text></>}
      {tab === 'Профиль' && <><PageTitle title="Статистика" caption="Твой прогресс в учёбе" /><View style={s.heroStat}><Text style={s.heroPercent}>{tasks.length ? Math.round(completed / tasks.length * 100) : 0}%</Text><Text style={s.heroCaption}>заданий выполнено</Text></View><View style={s.card}><StatRow label="Всего заданий" value={`${tasks.length}`} /><StatRow label="Выполнено" value={`${completed}`} /><StatRow label="Осталось" value={`${remaining}`} /><StatRow label="Просрочено" value={`${overdue}`} /></View><Text style={s.sectionTitle}>По предметам</Text>{Array.from(new Set(tasks.map(x => x.subject))).map(x => <View key={x} style={s.subjectStat}><Text style={s.taskSubject}>{x}</Text><Text style={s.taskDue}>{tasks.filter(t => t.subject === x && t.done).length}/{tasks.filter(t => t.subject === x).length} выполнено</Text></View>)}<View style={[s.card, { padding: 16, marginTop: 22 }]}><Text style={s.sectionTitle}>Синхронизация</Text><Text style={s.taskDue}>Укажи адрес backend. На iPhone введи LAN IP компьютера, например http://192.168.1.25:8000.</Text><TextInput value={serverAddress} onChangeText={setServerAddress} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="http://192.168.1.25:8000" placeholderTextColor="#A0A5B5" style={[s.input, { marginTop: 12 }]} />{accessToken ? <><Text style={s.taskSubject}>{userName || 'Вход выполнен'}</Text><Pressable style={s.primaryBtn} onPress={() => { const next = serverAddress.trim() || apiBaseUrl; if (next !== apiBaseUrl) setApiBaseUrl(next); else void remoteQuery.refetch(); }}><Text style={s.primaryText}>Синхронизировать</Text></Pressable><Pressable style={s.cancelBtn} onPress={signOut}><Text style={s.cancelText}>Выйти</Text></Pressable></> : <><TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="Электронная почта" placeholderTextColor="#A0A5B5" style={[s.input, { marginTop: 10 }]} /><TextInput value={password} onChangeText={setPassword} secureTextEntry placeholder="Пароль · от 8 символов" placeholderTextColor="#A0A5B5" style={[s.input, { marginTop: 9 }]} /><TextInput value={displayName} onChangeText={setDisplayName} placeholder="Имя для регистрации" placeholderTextColor="#A0A5B5" style={[s.input, { marginTop: 9 }]} /><Pressable disabled={authBusy} style={s.primaryBtn} onPress={() => signIn(false)}><Text style={s.primaryText}>{authBusy ? 'Подключаюсь…' : 'Войти'}</Text></Pressable><Pressable disabled={authBusy} style={s.cancelBtn} onPress={() => signIn(true)}><Text style={s.action}>Создать аккаунт</Text></Pressable></>}</View></>}
    </ScrollView>
    <View style={s.tabBar}>{(['Главная', 'Домашка', 'Расписание', 'Учебники', 'Профиль'] as Tab[]).map((x, i) => <Pressable key={x} onPress={() => navigate(x)} style={s.tabItem}><Text style={[s.tabIcon, tab === x && s.tabIconActive]}>{['⌂', '✓', '▦', '▤', '◉'][i]}</Text><Text style={[s.tabLabel, tab === x && s.tabLabelActive]}>{x}</Text></Pressable>)}</View>
    <Host><BottomSheet isPresented={modal} onDismiss={() => setModal(false)} snapPoints={['half', 'full']} containerColor={bg}><View style={s.sheet}><View style={s.sheetHandle} /><Text style={s.sheetTitle}>{modalMode === 'homework' ? editingTask ? 'Изменить задание' : 'Новое задание' : modalMode === 'book' ? 'Новый учебник' : editingLesson ? 'Изменить урок' : 'Новый урок'}</Text>{modalMode === 'homework' ? <><Text style={s.inputLabel}>Предмет</Text><TextInput value={subject} onChangeText={setSubject} placeholder="Например, алгебра" placeholderTextColor="#A0A5B5" style={s.input} /><Text style={s.inputLabel}>Что задали?</Text><TextInput value={description} onChangeText={setDescription} placeholder="Напиши задание своими словами" placeholderTextColor="#A0A5B5" style={[s.input, s.multi]} multiline /><Text style={s.inputLabel}>Срок</Text><View style={s.filterRow}>{['Сегодня', 'Завтра', 'Пятница'].map(x => <Pressable key={x} onPress={() => setDue(x)} style={[s.filter, due === x && s.filterActive]}><Text style={[s.filterText, due === x && s.filterTextActive]}>{x}</Text></Pressable>)}</View><Pressable style={s.primaryBtn} onPress={addTask}><Text style={s.primaryText}>{editingTask ? 'Сохранить изменения' : 'Сохранить задание'}</Text></Pressable></> : modalMode === 'book' ? <><Text style={s.inputLabel}>Предмет</Text><TextInput value={bookSubject} onChangeText={setBookSubject} placeholder="Например, алгебра" placeholderTextColor="#A0A5B5" style={s.input} /><Text style={s.inputLabel}>Название</Text><TextInput value={bookTitle} onChangeText={setBookTitle} placeholder="Название учебника" placeholderTextColor="#A0A5B5" style={s.input} /><Text style={s.inputLabel}>Автор</Text><TextInput value={bookAuthor} onChangeText={setBookAuthor} placeholder="Автор (необязательно)" placeholderTextColor="#A0A5B5" style={s.input} /><Text style={s.inputLabel}>Класс</Text><TextInput value={bookGrade} onChangeText={setBookGrade} placeholder="Например, 11 класс" placeholderTextColor="#A0A5B5" style={s.input} /><Pressable style={s.primaryBtn} onPress={addBook}><Text style={s.primaryText}>Сохранить учебник</Text></Pressable></> : <><Text style={s.inputLabel}>Предмет</Text><TextInput value={lessonSubject} onChangeText={setLessonSubject} placeholder="Название урока" placeholderTextColor="#A0A5B5" style={s.input} /><Text style={s.inputLabel}>День недели</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.filterRow}>{week.map((name, i) => <Pressable key={name} onPress={() => setLessonDay(i)} style={[s.filter, lessonDay === i && s.filterActive]}><Text style={[s.filterText, lessonDay === i && s.filterTextActive]}>{name.slice(0, 2)}</Text></Pressable>)}</ScrollView><Text style={s.inputLabel}>Начало урока · ЧЧ:ММ</Text><TextInput value={lessonTime} onChangeText={setLessonTime} keyboardType="numbers-and-punctuation" placeholder="08:30" placeholderTextColor="#A0A5B5" style={s.input} /><Pressable style={s.primaryBtn} onPress={saveLesson}><Text style={s.primaryText}>Сохранить урок</Text></Pressable></>}<Pressable onPress={() => setModal(false)} style={s.cancelBtn}><Text style={s.cancelText}>Отмена</Text></Pressable></View></BottomSheet></Host>
  </SafeAreaView>;
}

function PageTitle({ title, caption }: { title: string; caption: string }) { return <View style={{ marginBottom: 22 }}><Text style={s.pageTitle}>{title}</Text><Text style={s.subtitle}>{caption}</Text></View>; }
function Section({ title, action, onPress }: { title: string; action: string; onPress: () => void }) { return <View style={s.sectionHeader}><Text style={s.sectionTitle}>{title}</Text><Pressable onPress={onPress}><Text style={s.action}>{action}  ›</Text></Pressable></View>; }
function LessonRow({ time, name, room, tint }: { time: string; name: string; room: string; tint: string }) { return <View style={s.lessonRow}><View style={[s.lessonBadge, { backgroundColor: tint }]}><Text style={s.lessonBadgeText}>{time}</Text></View><View style={{ flex: 1 }}><Text style={s.lessonName}>{name}</Text><Text style={s.lessonRoom}>{room}</Text></View><Text style={s.chevron}>›</Text></View>; }
function TaskCard({ task, onToggle, onEdit, onDelete }: { task: Task; onToggle: () => void; onEdit: () => void; onDelete: () => void }) { return <View style={[s.taskCard, task.done && { opacity: 0.72 }]}><Pressable onPress={onToggle} style={[s.check, task.done && s.checked]}><Text style={s.checkText}>{task.done ? '✓' : ''}</Text></Pressable><View style={{ flex: 1 }}><Text style={s.taskSubject}>{task.subject}</Text><Text style={s.taskText}>{task.description}</Text><Text style={s.taskDue}>{task.done ? 'Выполнено' : `Сдать · ${task.due}`}</Text></View><Pressable onPress={() => Alert.alert('Действия с заданием', undefined, [{ text: 'Изменить', onPress: onEdit }, { text: 'Удалить', style: 'destructive', onPress: onDelete }, { text: 'Отмена', style: 'cancel' }])} hitSlop={12}><Text style={s.more}>•••</Text></Pressable></View>; }
function StatRow({ label, value }: { label: string; value: string }) { return <View style={s.statRow}><Text style={s.lessonRoom}>{label}</Text><Text style={s.statValue}>{value}</Text></View>; }

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: bg }, top: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, brand: { color: ink, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 }, date: { color: muted, fontSize: 12, marginTop: 3, textTransform: 'capitalize' }, avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: '#E9ECFF', alignItems: 'center', justifyContent: 'center' }, avatarText: { color: blue, fontWeight: '700', fontSize: 16 }, body: { paddingHorizontal: 20, paddingTop: 13, paddingBottom: 28 }, greeting: { color: ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.8 }, subtitle: { color: muted, fontSize: 14, marginTop: 4 }, statsRow: { flexDirection: 'row', gap: 12, marginTop: 23, marginBottom: 27 }, statCard: { flex: 1, borderRadius: 20, padding: 17 }, statNumber: { color: blue, fontSize: 29, fontWeight: '800' }, statLabel: { color: muted, fontSize: 12, marginTop: 4 }, sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 4 }, sectionTitle: { color: ink, fontSize: 17, fontWeight: '700' }, action: { color: blue, fontSize: 12, fontWeight: '600' }, card: { backgroundColor: paper, borderRadius: 20, paddingHorizontal: 15, paddingVertical: 5, marginBottom: 24 }, lessonRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 11, gap: 12 }, lessonBadge: { borderRadius: 11, paddingHorizontal: 9, paddingVertical: 8 }, lessonBadgeText: { color: ink, fontSize: 11, fontWeight: '700' }, lessonName: { color: ink, fontSize: 14, fontWeight: '600' }, lessonRoom: { color: muted, fontSize: 12, marginTop: 3 }, chevron: { color: '#B1B6C5', fontSize: 22 }, taskCard: { backgroundColor: paper, padding: 15, borderRadius: 18, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }, check: { width: 23, height: 23, borderRadius: 12, borderWidth: 1.5, borderColor: '#C9CEDB', alignItems: 'center', justifyContent: 'center' }, checked: { backgroundColor: '#39B987', borderColor: '#39B987' }, checkText: { color: paper, fontWeight: '800', fontSize: 13 }, taskSubject: { color: ink, fontSize: 14, fontWeight: '700' }, taskText: { color: '#4C5369', fontSize: 13, marginTop: 4 }, taskDue: { color: muted, fontSize: 11, marginTop: 6 }, more: { color: '#A1A7B7', fontSize: 13, paddingHorizontal: 3, letterSpacing: 1 }, addLarge: { borderRadius: 17, backgroundColor: '#E9ECFF', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingVertical: 14, marginTop: 7 }, plus: { color: blue, fontSize: 20, fontWeight: '600', marginRight: 7 }, addLargeText: { color: blue, fontSize: 14, fontWeight: '700' }, tabBar: { backgroundColor: paper, flexDirection: 'row', justifyContent: 'space-around', paddingTop: 9, paddingBottom: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E8EAF0' }, tabItem: { alignItems: 'center', gap: 3, minWidth: 55 }, tabIcon: { fontSize: 20, color: '#A2A8B8', height: 23 }, tabIconActive: { color: blue }, tabLabel: { fontSize: 9, color: '#969CAD', fontWeight: '500' }, tabLabelActive: { color: blue, fontWeight: '700' }, pageTitle: { color: ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }, filterRow: { flexDirection: 'row', gap: 8, marginBottom: 15, flexWrap: 'wrap' }, filter: { paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#EAECF2', borderRadius: 15 }, filterActive: { backgroundColor: blue }, filterText: { color: muted, fontSize: 12, fontWeight: '600' }, filterTextActive: { color: paper }, primaryBtn: { backgroundColor: blue, borderRadius: 15, alignItems: 'center', padding: 15, marginTop: 12 }, primaryText: { color: paper, fontWeight: '700', fontSize: 14 }, weekNav: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 17, paddingHorizontal: 8 }, navArrow: { color: blue, fontSize: 30 }, weekLabel: { color: ink, fontWeight: '700', fontSize: 15 }, dayCard: { backgroundColor: paper, borderRadius: 17, padding: 15, marginBottom: 10 }, dayName: { color: ink, fontWeight: '700', fontSize: 15, marginBottom: 9 }, lessonLine: { flexDirection: 'row', gap: 15, paddingVertical: 6 }, lessonTime: { color: muted, width: 45, fontSize: 12 }, bookCard: { backgroundColor: paper, borderRadius: 18, padding: 15, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }, bookIcon: { width: 48, height: 56, borderRadius: 12, backgroundColor: '#F0F1FF', alignItems: 'center', justifyContent: 'center' }, note: { color: muted, fontSize: 12, lineHeight: 18, marginTop: 18 }, heroStat: { backgroundColor: '#E9ECFF', alignItems: 'center', padding: 25, borderRadius: 20, marginBottom: 16 }, heroPercent: { color: blue, fontSize: 42, fontWeight: '800' }, heroCaption: { color: muted, fontSize: 13, marginTop: 5 }, statRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E8EAF0' }, statValue: { color: ink, fontWeight: '700' }, subjectStat: { backgroundColor: paper, borderRadius: 14, padding: 15, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, scrim: { flex: 1, backgroundColor: '#11182766', justifyContent: 'flex-end' }, sheet: { backgroundColor: bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 27 }, sheetHandle: { width: 38, height: 4, backgroundColor: '#D5D8E0', borderRadius: 2, alignSelf: 'center', marginBottom: 18 }, sheetTitle: { color: ink, fontSize: 23, fontWeight: '800', marginBottom: 18 }, inputLabel: { color: ink, fontWeight: '600', fontSize: 12, marginBottom: 7, marginTop: 10 }, input: { backgroundColor: paper, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 12, color: ink, fontSize: 14 }, multi: { minHeight: 82, textAlignVertical: 'top' }, cancelBtn: { alignItems: 'center', padding: 13 }, cancelText: { color: muted, fontWeight: '600' },
});

