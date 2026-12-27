import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Task = { id: string; subject: string; description: string; due: string; dueDate?: string; done: boolean };
export type Book = { id?: string; subject: string; title: string; author: string; grade: string };
export type Lesson = { id: string; weekday: number; subject: string; time: string };
type Store = {
  tasks: Task[];
  books: Book[];
  lessons: Lesson[];
  apiBaseUrl: string;
  accessToken: string | null;
  userName: string;
  add: (task: Task) => void;
  toggle: (id: string) => void;
  updateTask: (task: Task) => void;
  replaceTask: (oldId: string, task: Task) => void;
  remove: (id: string) => void;
  addBook: (book: Book) => void;
  updateBook: (index: number, book: Book) => void;
  removeBook: (index: number) => void;
  addLesson: (lesson: Lesson) => void;
  updateLesson: (lesson: Lesson) => void;
  replaceLesson: (oldId: string, lesson: Lesson) => void;
  removeLesson: (id: string) => void;
  replaceTasks: (tasks: Task[]) => void;
  replaceBooks: (books: Book[]) => void;
  replaceLessons: (lessons: Lesson[]) => void;
  setApiBaseUrl: (url: string) => void;
  setSession: (token: string, name: string) => void;
  clearSession: () => void;
  clearLocalData: () => void;
};

export const useSchoolStore = create<Store>()(persist((set) => ({
  tasks: [],
  books: [],
  lessons: [],
  apiBaseUrl: 'http://127.0.0.1:8000',
  accessToken: null,
  userName: '',
  add: (task) => set((state) => ({ tasks: [task, ...state.tasks] })),
  toggle: (id) => set((state) => ({ tasks: state.tasks.map((task) => task.id === id ? { ...task, done: !task.done } : task) })),
  updateTask: (task) => set((state) => ({ tasks: state.tasks.map((item) => item.id === task.id ? task : item) })),
  replaceTask: (oldId, task) => set((state) => ({ tasks: state.tasks.map((item) => item.id === oldId ? task : item) })),
  remove: (id) => set((state) => ({ tasks: state.tasks.filter((task) => task.id !== id) })),
  addBook: (book) => set((state) => ({ books: [...state.books, book] })),
  updateBook: (index, book) => set((state) => ({ books: state.books.map((item, n) => n === index ? book : item) })),
  removeBook: (index) => set((state) => ({ books: state.books.filter((_, n) => n !== index) })),
  addLesson: (lesson) => set((state) => ({ lessons: [...state.lessons, lesson].sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)) })),
  updateLesson: (lesson) => set((state) => ({ lessons: state.lessons.map((item) => item.id === lesson.id ? lesson : item).sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)) })),
  replaceLesson: (oldId, lesson) => set((state) => ({ lessons: state.lessons.map((item) => item.id === oldId ? lesson : item).sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)) })),
  removeLesson: (id) => set((state) => ({ lessons: state.lessons.filter((lesson) => lesson.id !== id) })),
  replaceTasks: (tasks) => set({ tasks }),
  replaceBooks: (books) => set({ books }),
  replaceLessons: (lessons) => set({ lessons }),
  setApiBaseUrl: (apiBaseUrl) => set({ apiBaseUrl: apiBaseUrl.replace(/\/$/, '') }),
  setSession: (accessToken, userName) => set({ accessToken, userName }),
  clearSession: () => set({ accessToken: null, userName: '' }),
  clearLocalData: () => set({ tasks: [], books: [], lessons: [] }),
}), {
  name: 'school-headquarters-v1',
  storage: createJSONStorage(() => AsyncStorage),
  partialize: (state) => ({
    tasks: state.tasks,
    books: state.books,
    lessons: state.lessons,
    apiBaseUrl: state.apiBaseUrl,
    userName: state.userName,
  }) as Store,
}));
