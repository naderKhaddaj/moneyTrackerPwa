import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { SessionUser } from "@/types";
import { db } from "./firebase";

export class UnauthorizedError extends Error {
  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

const JWT_SECRET = process.env.JWT_SECRET;
const SESSION_COOKIE = "mt_session";
const TOKEN_TTL_DAYS = 15;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined. Add it to your environment variables.");
}

export function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

type SessionClaims = {
  userId: string;
  email: string;
};

function signToken(user: SessionUser) {
  const payload: SessionClaims = { userId: user.id, email: user.email };
  return jwt.sign(payload, JWT_SECRET!, { expiresIn: `${TOKEN_TTL_DAYS}d` });
}

function decodeToken(token: string): SessionClaims | null {
  try {
    return jwt.verify(token, JWT_SECRET!) as SessionClaims;
  } catch (error) {
    return null;
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TOKEN_TTL_DAYS * 24 * 60 * 60,
  };
}

export function attachAuthCookie(response: NextResponse, user: SessionUser) {
  const token = signToken(user);
  response.cookies.set(SESSION_COOKIE, token, cookieOptions());
}

export function clearAuthCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
}

function readTokenFromRequest(request?: NextRequest) {
  if (request) {
    return request.cookies.get(SESSION_COOKIE)?.value || null;
  }

  const store = cookies();
  return store.get(SESSION_COOKIE)?.value || null;
}

export async function getSessionUser(request?: NextRequest): Promise<SessionUser | null> {
  const token = readTokenFromRequest(request);
  if (!token) return null;

  const payload = decodeToken(token);
  if (!payload?.userId) return null;

  if (!payload.email) {
    const snapshot = await db.collection("users").doc(payload.userId).get();
    if (!snapshot.exists) {
      return null;
    }
    const data = snapshot.data();
    return { id: snapshot.id, email: data?.email };
  }

  return { id: payload.userId, email: payload.email };
}

export async function requireSessionUser(request?: NextRequest) {
  const user = await getSessionUser(request);
  if (!user) {
    throw new UnauthorizedError();
  }
  return user;
}

export function respondWithSession(user: SessionUser, body: unknown, init?: ResponseInit) {
  const response = NextResponse.json(body, init);
  attachAuthCookie(response, user);
  return response;
}

export function respondLoggedOut(body?: unknown, init?: ResponseInit) {
  const response = NextResponse.json(body ?? { success: true }, init);
  clearAuthCookie(response);
  return response;
}
