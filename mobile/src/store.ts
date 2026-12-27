import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Task = { id: string; subject: string; description: string; due: string; done: boolean };
export type Book = { subject: string; title: string; author: string; grade: string };
export type Lesson = { id: string; weekday: number; subject: string; time: string };
type Store = {
  tasks: Task[];
  books: Book[];
  lessons: Lesson[];
  add: (task: Task) => void;
  toggle: (id: string) => void;
  updateTask: (task: Task) => void;
  remove: (id: string) => void;
  addBook: (book: Book) => void;
  updateBook: (index: number, book: Book) => void;
  removeBook: (index: number) => void;
  addLesson: (lesson: Lesson) => void;
  updateLesson: (lesson: Lesson) => void;
  removeLesson: (id: string) => void;
};

export const useSchoolStore = create<Store>()(persist((set) => ({
  tasks: [],
  books: [],
  lessons: [],
  add: (task) => set((state) => ({ tasks: [task, ...state.tasks] })),
  toggle: (id) => set((state) => ({ tasks: state.tasks.map((task) => task.id === id ? { ...task, done: !task.done } : task) })),
  updateTask: (task) => set((state) => ({ tasks: state.tasks.map((item) => item.id === task.id ? task : item) })),
  remove: (id) => set((state) => ({ tasks: state.tasks.filter((task) => task.id !== id) })),
  addBook: (book) => set((state) => ({ books: [...state.books, book] })),
  updateBook: (index, book) => set((state) => ({ books: state.books.map((item, n) => n === index ? book : item) })),
  removeBook: (index) => set((state) => ({ books: state.books.filter((_, n) => n !== index) })),
  addLesson: (lesson) => set((state) => ({ lessons: [...state.lessons, lesson].sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)) })),
  updateLesson: (lesson) => set((state) => ({ lessons: state.lessons.map((item) => item.id === lesson.id ? lesson : item).sort((a, b) => a.weekday - b.weekday || a.time.localeCompare(b.time)) })),
  removeLesson: (id) => set((state) => ({ lessons: state.lessons.filter((lesson) => lesson.id !== id) })),
}), { name: 'school-headquarters-v1', storage: createJSONStorage(() => AsyncStorage) }));
