import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
    displayName: string;
    picture?: string;
  };
}

/**
 * Express middleware verifying Firebase ID tokens from Authorization Bearer headers.
 * Rejects missing, malformed, or expired tokens with HTTP 401.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.uid || !decoded.email) {
      res.status(401).json({ error: 'Invalid authentication token.' });
      return;
    }
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      displayName: decoded.name || decoded.email.split('@')[0],
      picture: decoded.picture,
    };
    next();
  } catch (error) {
    console.error('[auth] Token verification failed:', error instanceof Error ? error.message : 'Unknown error');
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}
