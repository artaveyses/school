from datetime import date, datetime, timedelta, timezone
from typing import Optional
import os

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, String, Text, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker, Session
from openai import OpenAI

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./school_headquarters.db")
SECRET_KEY = os.getenv("JWT_SECRET", "local-development-only-change-this-secret")
engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
pwd = CryptContext(schemes=["bcrypt"], deprecated="auto")
auth = HTTPBearer()

class Base(DeclarativeBase): pass

class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(100))
    password_hash: Mapped[str] = mapped_column(String(255))

class Homework(Base):
    __tablename__ = "homework"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    subject: Mapped[str] = mapped_column(String(120))
    description: Mapped[str] = mapped_column(Text())
    due_date: Mapped[date] = mapped_column(Date())
    completed: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class Lesson(Base):
    __tablename__ = "schedule_lessons"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    weekday: Mapped[int] = mapped_column(Integer)
    position: Mapped[int] = mapped_column(Integer, default=1)
    subject: Mapped[str] = mapped_column(String(120))
    starts_at: Mapped[Optional[str]] = mapped_column(String(5), nullable=True)

class Textbook(Base):
    __tablename__ = "textbooks"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    subject: Mapped[str] = mapped_column(String(120))
    title: Mapped[str] = mapped_column(String(200))
    author: Mapped[str] = mapped_column(String(160), default="")
    grade: Mapped[str] = mapped_column(String(20), default="")

class AIRequest(Base):
    __tablename__ = "ai_requests"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(40))
    prompt: Mapped[str] = mapped_column(Text())
    answer: Mapped[str] = mapped_column(Text())
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

app = FastAPI(title="Школьный штаб API", version="0.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

def db_session():
    db = SessionLocal()
    try: yield db
    finally: db.close()

def token_for(user: User):
    return jwt.encode({"sub": str(user.id), "exp": datetime.now(timezone.utc) + timedelta(days=14)}, SECRET_KEY, algorithm="HS256")

def current_user(creds: HTTPAuthorizationCredentials = Depends(auth), db: Session = Depends(db_session)) -> User:
    try: user_id = int(jwt.decode(creds.credentials, SECRET_KEY, algorithms=["HS256"])["sub"])
    except (JWTError, ValueError, KeyError): raise HTTPException(status_code=401, detail="Требуется войти")
    user = db.get(User, user_id)
    if not user: raise HTTPException(status_code=401, detail="Пользователь не найден")
    return user

class Credentials(BaseModel): email: str; password: str = Field(min_length=8); name: str = "Ученик"
class HomeworkIn(BaseModel): subject: str; description: str; due_date: date; completed: bool = False
class HomeworkOut(HomeworkIn): id: int; model_config = ConfigDict(from_attributes=True)
class LessonIn(BaseModel): weekday: int = Field(ge=0, le=6); position: int = 1; subject: str; starts_at: Optional[str] = None
class LessonOut(LessonIn): id: int; model_config = ConfigDict(from_attributes=True)
class TextbookIn(BaseModel): subject: str; title: str; author: str = ""; grade: str = ""
class TextbookOut(TextbookIn): id: int; model_config = ConfigDict(from_attributes=True)
class AIIn(BaseModel): question: str = Field(min_length=2, max_length=8000)
class HomeworkDraftIn(BaseModel): text: str = Field(min_length=2, max_length=4000)

@app.get("/health")
def health(): return {"status": "ok", "service": "school-headquarters-api"}

@app.post("/auth/register")
def register(body: Credentials, db: Session = Depends(db_session)):
    if db.scalar(select(User).where(User.email == body.email.lower())): raise HTTPException(409, "Email уже зарегистрирован")
    user = User(email=body.email.lower(), name=body.name.strip() or "Ученик", password_hash=pwd.hash(body.password))
    db.add(user); db.commit(); db.refresh(user)
    return {"access_token": token_for(user), "token_type": "bearer", "name": user.name}

@app.post("/auth/login")
def login(body: Credentials, db: Session = Depends(db_session)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not user or not pwd.verify(body.password, user.password_hash): raise HTTPException(401, "Неверная почта или пароль")
    return {"access_token": token_for(user), "token_type": "bearer", "name": user.name}

@app.get("/auth/me")
def who_am_i(user: User = Depends(current_user)):
    return {"id": user.id, "email": user.email, "name": user.name}

@app.get("/homework", response_model=list[HomeworkOut])
def list_homework(user: User = Depends(current_user), db: Session = Depends(db_session)):
    return db.scalars(select(Homework).where(Homework.user_id == user.id).order_by(Homework.due_date)).all()

@app.post("/homework", response_model=HomeworkOut)
def add_homework(body: HomeworkIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = Homework(user_id=user.id, **body.model_dump()); db.add(item); db.commit(); db.refresh(item); return item

@app.patch("/homework/{item_id}", response_model=HomeworkOut)
def update_homework(item_id: int, body: HomeworkIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = db.scalar(select(Homework).where(Homework.id == item_id, Homework.user_id == user.id))
    if not item: raise HTTPException(404, "Задание не найдено")
    for key, value in body.model_dump().items(): setattr(item, key, value)
    db.commit(); db.refresh(item); return item

@app.delete("/homework/{item_id}")
def delete_homework(item_id: int, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = db.scalar(select(Homework).where(Homework.id == item_id, Homework.user_id == user.id))
    if not item: raise HTTPException(404, "Задание не найдено")
    db.delete(item); db.commit(); return {"deleted": True}

@app.get("/schedule", response_model=list[LessonOut])
def list_lessons(user: User = Depends(current_user), db: Session = Depends(db_session)):
    return db.scalars(select(Lesson).where(Lesson.user_id == user.id).order_by(Lesson.weekday, Lesson.position)).all()

@app.post("/schedule", response_model=LessonOut)
def add_lesson(body: LessonIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = Lesson(user_id=user.id, **body.model_dump()); db.add(item); db.commit(); db.refresh(item); return item

@app.patch("/schedule/{lesson_id}", response_model=LessonOut)
def update_lesson(lesson_id: int, body: LessonIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = db.scalar(select(Lesson).where(Lesson.id == lesson_id, Lesson.user_id == user.id))
    if not item: raise HTTPException(404, "Урок не найден")
    for key, value in body.model_dump().items(): setattr(item, key, value)
    db.commit(); db.refresh(item); return item

@app.delete("/schedule/{lesson_id}")
def delete_lesson(lesson_id: int, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = db.scalar(select(Lesson).where(Lesson.id == lesson_id, Lesson.user_id == user.id))
    if not item: raise HTTPException(404, "Урок не найден")
    db.delete(item); db.commit(); return {"deleted": True}

@app.get("/textbooks", response_model=list[TextbookOut])
def list_textbooks(user: User = Depends(current_user), db: Session = Depends(db_session)):
    return db.scalars(select(Textbook).where(Textbook.user_id == user.id)).all()

@app.post("/textbooks", response_model=TextbookOut)
def add_textbook(body: TextbookIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = Textbook(user_id=user.id, **body.model_dump()); db.add(item); db.commit(); db.refresh(item); return item

@app.patch("/textbooks/{book_id}", response_model=TextbookOut)
def update_textbook(book_id: int, body: TextbookIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = db.scalar(select(Textbook).where(Textbook.id == book_id, Textbook.user_id == user.id))
    if not item: raise HTTPException(404, "Учебник не найден")
    for key, value in body.model_dump().items(): setattr(item, key, value)
    db.commit(); db.refresh(item); return item

@app.delete("/textbooks/{book_id}")
def delete_textbook(book_id: int, user: User = Depends(current_user), db: Session = Depends(db_session)):
    item = db.scalar(select(Textbook).where(Textbook.id == book_id, Textbook.user_id == user.id))
    if not item: raise HTTPException(404, "Учебник не найден")
    db.delete(item); db.commit(); return {"deleted": True}

@app.get("/stats")
def stats(user: User = Depends(current_user), db: Session = Depends(db_session)):
    rows = db.scalars(select(Homework).where(Homework.user_id == user.id)).all()
    done = sum(x.completed for x in rows)
    return {"total": len(rows), "completed": done, "remaining": len(rows)-done,
            "overdue": sum(not x.completed and x.due_date < date.today() for x in rows),
            "completion_percent": round(done * 100 / len(rows)) if rows else 0}

@app.post("/ai/explain")
def explain(body: AIIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    key = os.getenv("OPENAI_API_KEY")
    if not key: raise HTTPException(503, "ИИ пока не настроен: добавьте OPENAI_API_KEY в серверное окружение")
    try:
        client = OpenAI(api_key=key)
        result = client.responses.create(model=os.getenv("OPENAI_MODEL", "gpt-4.1-mini"), instructions="Ты школьный помощник. Объясняй по-русски простыми словами и по шагам. Не выдумывай исходные данные.", input=body.question)
        answer = result.output_text
    except Exception as exc:
        raise HTTPException(502, "Сервис ИИ временно недоступен") from exc
    db.add(AIRequest(user_id=user.id, kind="explain", prompt=body.question, answer=answer)); db.commit()
    return {"answer": answer}

@app.post("/ai/homework-draft")
def homework_draft(body: HomeworkDraftIn, user: User = Depends(current_user), db: Session = Depends(db_session)):
    key = os.getenv("OPENAI_API_KEY")
    if not key: raise HTTPException(503, "ИИ пока не настроен: добавьте OPENAI_API_KEY в серверное окружение")
    lessons = db.scalars(select(Lesson).where(Lesson.user_id == user.id).order_by(Lesson.weekday, Lesson.position)).all()
    schedule = "; ".join(f"{['понедельник','вторник','среда','четверг','пятница','суббота','воскресенье'][x.weekday]}: {x.subject}" for x in lessons) or "расписание не добавлено"
    try:
        result = OpenAI(api_key=key).responses.create(
            model=os.getenv("OPENAI_MODEL", "gpt-4.1-mini"),
            instructions="Разбери сообщение школьника и верни только JSON: {subject, description, due_date, needs_clarification}. Дата ISO YYYY-MM-DD. Если предмет не ясен или даты нет и расписание не позволяет уверенно определить срок, поставь needs_clarification=true. Ничего не сохраняй.",
            input=f"Сегодня: {date.today().isoformat()}\nРасписание: {schedule}\nСообщение: {body.text}",
            text={"format": {"type": "json_object"}},
        )
        draft = result.output_text
    except Exception as exc:
        raise HTTPException(502, "Не удалось разобрать задание") from exc
    db.add(AIRequest(user_id=user.id, kind="homework-draft", prompt=body.text, answer=draft)); db.commit()
    return {"draft": draft, "requires_confirmation": True}
