import bcrypt from "bcrypt";
import { eq } from "drizzle-orm";
import { users, sessions } from "../drizzle/schema";
import { getDb, getUserByUsername } from "./db";
import { nanoid } from "nanoid";

export function sanitizeUser<T extends Record<string, any> | null | undefined>(
  user: T
): T extends null | undefined ? T : Omit<NonNullable<T>, "passwordHash"> {
  if (!user) return user as any;
  const { passwordHash: _omitted, ...safeUser } = user;
  return safeUser as any;
}

const SALT_ROUNDS = 10;
const SESSION_DURATION = 30 * 24 * 60 * 60 * 1000; // 30 días en milisegundos
export const INTERNAL_ADMIN_USERNAME = process.env.ADMIN_USERNAME || "criss";
export const INTERNAL_ADMIN_PASSWORD_HASH = "$2b$10$DN4RRhZwd.QLDkfjLQuaAeXlPfsJl7WWaJOkXz.deuMDINmIh0XBO";

/**
 * Hash una contraseña con bcrypt
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, SALT_ROUNDS);
}

/**
 * Verifica una contraseña contra su hash
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

// Las funciones de usuario se importan de ./db para centralizar el modo demo

// Almacenamiento en memoria para modo demo
const MOCK_SESSIONS = new Map<string, { userId: number; expiresAt: Date }>();

/**
 * Crea una sesión para un usuario
 */
export async function createSession(userId: number): Promise<string> {
  const db = await getDb();
  const sessionId = nanoid();
  const expiresAt = new Date(Date.now() + SESSION_DURATION);

  if (!db) {
    console.log("[Auth] Demo Mode: Storing session in memory:", sessionId);
    MOCK_SESSIONS.set(sessionId, { userId, expiresAt });
    return sessionId;
  }

  await db.insert(sessions).values({
    id: sessionId,
    userId,
    expiresAt,
  });

  return sessionId;
}

/**
 * Obtiene una sesión válida
 */
export async function getSession(sessionId: string) {
  const db = await getDb();
  
  // Primero buscar en el mock (modo demo)
  const mockSession = MOCK_SESSIONS.get(sessionId);
  if (mockSession) {
    if (mockSession.expiresAt < new Date()) {
      MOCK_SESSIONS.delete(sessionId);
      return undefined;
    }
    return mockSession;
  }

  if (!db) return undefined;

  const result = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  if (result.length === 0) return undefined;

  const session = result[0];

  // Verificar que no haya expirado
  if (new Date(session.expiresAt) < new Date()) {
    // Eliminar sesión expirada
    await db.delete(sessions).where(eq(sessions.id, sessionId));
    return undefined;
  }

  return session;
}

/**
 * Elimina una sesión
 */
export async function deleteSession(sessionId: string) {
  const db = await getDb();
  
  MOCK_SESSIONS.delete(sessionId);

  if (!db) return;

  await db.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function authenticateUser(username: string, password: string) {
  console.log(`[Auth] Attempt: username="${username}"`);
  const user = await getUserByUsername(username);

  // Si el usuario existe en la base de datos y tiene contraseña, usarlo a él
  if (user && user.passwordHash) {
    const isValid = await verifyPassword(password, user.passwordHash);
    if (isValid) {
      return user;
    }
  }

  // Administrador interno (cuando no hay DATABASE_URL configurada)
  if (!process.env.DATABASE_URL && username.trim() === INTERNAL_ADMIN_USERNAME) {
    const valid = process.env.ADMIN_PASSWORD
      ? password === process.env.ADMIN_PASSWORD
      : await verifyPassword(password, INTERNAL_ADMIN_PASSWORD_HASH);
    if (valid) {
      console.log("[Auth] Internal admin authenticated");
      return {
        id: 999,
        username: INTERNAL_ADMIN_USERNAME,
        passwordHash: "",
        name: process.env.ADMIN_NAME || "Administrador Principal",
        role: "admin" as const,
        openId: "demo_admin",
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignedIn: new Date(),
        email: process.env.ADMIN_EMAIL || "criss@vitalia.local",
        loginMethod: "traditional"
      };
    }
  }

  return null;
}
