// ==========================================
// Profile API — Use Case: Manage User Profile
// ==========================================

import type { Profile } from '@/types';
import { apiFetch } from './client';

export async function fetchProfile(): Promise<Profile | null> {
  const res = await apiFetch<Profile>('/api/v1/profile');
  return res.data || null;
}

export async function updateProfile(data: { username?: string; avatar?: string }): Promise<Profile | null> {
  const res = await apiFetch<Profile>('/api/v1/profile', {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return res.data || null;
}
