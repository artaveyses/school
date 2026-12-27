export type AuthResult = { access_token: string; token_type: 'bearer'; name: string };
export type HomeworkRow = { id: number; subject: string; description: string; due_date: string; completed: boolean };
export type LessonRow = { id: number; weekday: number; position: number; subject: string; starts_at: string | null };
export type BookRow = { id: number; subject: string; title: string; author: string; grade: string };

async function request<T>(baseUrl: string, path: string, token?: string | null, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  let response: Response;
  try {
    response = await fetch(`${baseUrl.replace(/\/$/, '')}${path}`, { ...init, headers });
  } catch {
    throw new Error('Сервер недоступен. Проверь адрес и подключение к Wi-Fi.');
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.detail ?? `Ошибка сервера (${response.status})`);
  return payload as T;
}

export const api = {
  register: (base: string, email: string, password: string, name: string) => request<AuthResult>(base, '/auth/register', null, { method: 'POST', body: JSON.stringify({ email, password, name }) }),
  login: (base: string, email: string, password: string) => request<AuthResult>(base, '/auth/login', null, { method: 'POST', body: JSON.stringify({ email, password }) }),
  homework: (base: string, token: string) => request<HomeworkRow[]>(base, '/homework', token),
  addHomework: (base: string, token: string, item: Omit<HomeworkRow, 'id'>) => request<HomeworkRow>(base, '/homework', token, { method: 'POST', body: JSON.stringify(item) }),
  updateHomework: (base: string, token: string, id: number, item: Omit<HomeworkRow, 'id'>) => request<HomeworkRow>(base, `/homework/${id}`, token, { method: 'PATCH', body: JSON.stringify(item) }),
  deleteHomework: (base: string, token: string, id: number) => request<{ deleted: boolean }>(base, `/homework/${id}`, token, { method: 'DELETE' }),
  lessons: (base: string, token: string) => request<LessonRow[]>(base, '/schedule', token),
  addLesson: (base: string, token: string, item: Omit<LessonRow, 'id'>) => request<LessonRow>(base, '/schedule', token, { method: 'POST', body: JSON.stringify(item) }),
  updateLesson: (base: string, token: string, id: number, item: Omit<LessonRow, 'id'>) => request<LessonRow>(base, `/schedule/${id}`, token, { method: 'PATCH', body: JSON.stringify(item) }),
  deleteLesson: (base: string, token: string, id: number) => request<{ deleted: boolean }>(base, `/schedule/${id}`, token, { method: 'DELETE' }),
  books: (base: string, token: string) => request<BookRow[]>(base, '/textbooks', token),
  addBook: (base: string, token: string, item: Omit<BookRow, 'id'>) => request<BookRow>(base, '/textbooks', token, { method: 'POST', body: JSON.stringify(item) }),
  updateBook: (base: string, token: string, id: number, item: Omit<BookRow, 'id'>) => request<BookRow>(base, `/textbooks/${id}`, token, { method: 'PATCH', body: JSON.stringify(item) }),
  deleteBook: (base: string, token: string, id: number) => request<{ deleted: boolean }>(base, `/textbooks/${id}`, token, { method: 'DELETE' }),
};
