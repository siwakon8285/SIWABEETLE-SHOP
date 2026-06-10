import axios from 'axios';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { getSecureItem, setSecureItem, deleteSecureItem } from '../storage/secureStorage';
import { supabase } from '../supabase/client';

// ใช้ local network IP สำหรับ Android Emulator
// หรือ localhost สำหรับ iOS Simulator / Web
const getBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }
  
  if (Platform.OS === 'android' && __DEV__) {
    // 10.0.2.2 คือ IP ที่ชี้ไปยัง localhost ของคอมพิวเตอร์หลัก สำหรับ Android Emulator
    return 'http://10.0.2.2:8080';
  }
  
  return 'http://localhost:8080';
};

export const apiClient = axios.create({
  baseURL: getBaseUrl(),
  timeout: 10000,
});

// Request interceptor — แนบ token ทุก request อัตโนมัติ
apiClient.interceptors.request.use(async (config) => {
  const token = await getSecureItem('access_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// กำหนด flag ป้องกันการ refresh ซ้ำซ้อน
let isRefreshing = false;
interface QueueItem {
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}

let failedQueue: QueueItem[] = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach(prom => {
    if (error) {
      prom.reject(error);
    } else if (token) {        // ← เพิ่ม null check
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

// Response interceptor — จัดการ 401 (token หมดอายุ) และ Network Retry
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // 1. Network Retry Strategy: Retry 1 ครั้งสำหรับ network error เท่านั้น (ไม่มี response)
    if (!error.response && !originalRequest._retryNetwork) {
      originalRequest._retryNetwork = true;
      return apiClient(originalRequest);
    }

    // 2. Refresh Token Rotation (401 Unauthorized)
    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise(function(resolve, reject) {
          failedQueue.push({ resolve, reject });
        }).then(token => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return apiClient(originalRequest);
        }).catch(err => {
          return Promise.reject(err);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const refreshToken = await getSecureItem('refresh_token');
        if (!refreshToken) throw new Error('No refresh token');

        // ลอง refresh token ผ่าน Supabase Auth
        const { data, error: refreshError } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
        
        if (refreshError || !data.session) throw refreshError || new Error('Refresh failed');

        // บันทึก token ใหม่
        await setSecureItem('access_token', data.session.access_token);
        await setSecureItem('refresh_token', data.session.refresh_token);

        apiClient.defaults.headers.common['Authorization'] = `Bearer ${data.session.access_token}`;
        originalRequest.headers.Authorization = `Bearer ${data.session.access_token}`;

        processQueue(null, data.session.access_token);
        return apiClient(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Refresh ล้มเหลว ลบ token และ redirect ไป login
        await deleteSecureItem('access_token');
        await deleteSecureItem('refresh_token');
        
        // ใช้ setTimeout ป้องกัน race condition ใน React Navigation state update
        setTimeout(() => {
          router.replace('/(auth)/login');
        }, 0);
        
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);
