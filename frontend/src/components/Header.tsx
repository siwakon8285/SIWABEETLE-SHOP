'use client';

import Link from 'next/link';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import { useAuth } from '@/hooks/useAuth';
import { useRouter, usePathname } from 'next/navigation';
import CartSidebar from './CartSidebar';
import Image from 'next/image';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  fetchProducts,
  fetchAppNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from '@/lib/api';
import { supabase } from '@/lib/supabase';
import {
  formatCustomerNotification,
  getCustomerApiErrorMessage,
} from '@/lib/customer-messages';
import type { Product, AppNotification } from '@/types';
import { CATEGORY_LABELS } from '@/types';
import EmptyState from '@/components/shared/EmptyState';

export default function Header() {
  const { cartCount, isCartOpen, setIsCartOpen } = useCart();
  const { wishlist } = useWishlist();
  const { user, profile } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const userId = user?.id;
  const profileRole = profile?.role;

  // Search
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [results, setResults] = useState<Product[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const [avatarError, setAvatarError] = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState('');
  const notifRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter(n => !n.is_read).length;

  // Load notifications on auth
  const loadNotifications = useCallback(async () => {
    if (!userId) return;
    setNotifLoading(true);
    setNotifError('');
    try {
      const data = await fetchAppNotifications();
      setNotifications(data);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      setNotifError(getCustomerApiErrorMessage(message, 'โหลดการแจ้งเตือนไม่สำเร็จ กรุณาลองใหม่'));
    } finally {
      setNotifLoading(false);
    }
  }, [userId]); // Use primitive ID to prevent infinite fetch loop

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      setNotifOpen(false);
      setNotifError('');
      return;
    }
    loadNotifications();
  }, [userId, loadNotifications]);

  // Supabase Realtime subscription
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel('notifications-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications' },
        (payload) => {
          const newNotif = payload.new as AppNotification;
          // For users: only show their own notifications
          // For admins: only show admin notifications (user_id IS NULL)
          const isAdmin = profileRole === 'admin';
          if (isAdmin && newNotif.user_id === null) {
            setNotifications(prev => [newNotif, ...prev]);
          } else if (!isAdmin && newNotif.user_id === userId) {
            setNotifications(prev => [newNotif, ...prev]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, profileRole]);

  // Close notification dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [notifOpen]);

  const handleNotifClick = async (notif: AppNotification) => {
    try {
      if (!notif.is_read) {
        await markNotificationAsRead(notif.id);
        setNotifications(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n));
      }
      setNotifOpen(false);
      router.push(profileRole === 'admin' ? '/admin/orders' : '/profile?open=orders');
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      setNotifError(getCustomerApiErrorMessage(message, 'อัปเดตการแจ้งเตือนไม่สำเร็จ กรุณาลองใหม่'));
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadCount === 0) return;
    try {
      await markAllNotificationsAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : '';
      setNotifError(getCustomerApiErrorMessage(message, 'อัปเดตการแจ้งเตือนไม่สำเร็จ กรุณาลองใหม่'));
    }
  };

  const toggleNotifications = () => {
    const nextOpen = !notifOpen;
    setNotifOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications();
    }
  };

  // Reset avatar error when profile changes
  useEffect(() => { setAvatarError(false); }, [profile?.avatar]);

  useEffect(() => {
    fetchProducts().then(p => setAllProducts(p));
  }, []);

  useEffect(() => {
    if (searchOpen) setTimeout(() => inputRef.current?.focus(), 50);
    else { setQuery(''); setResults([]); }
  }, [searchOpen]);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const q = query.toLowerCase();
    setResults(allProducts.filter(p => p.name.toLowerCase().includes(q)).slice(0, 6));
  }, [query, allProducts]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    if (searchOpen) document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [searchOpen]);

  const goToProduct = (id: number) => {
    setSearchOpen(false);
    setQuery('');
    
    // Dispatch reset event so that homepage category filter is reset to 'all'
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('resetFilter'));
    }

    // Instead of navigating to product detail, scroll to it on the home page
    if (pathname === '/') {
      setTimeout(() => {
        const el = document.getElementById(`product-${id}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.classList.add('transition-all', 'duration-300', 'shadow-[0_0_30px_rgba(139,195,74,0.5)]', 'scale-105');
          setTimeout(() => {
            el.classList.remove('shadow-[0_0_30px_rgba(139,195,74,0.5)]', 'scale-105');
          }, 1500);
        }
      }, 100);
    } else {
      router.push(`/?scrollTo=${id}`);
    }
  };

  // Handle scrollTo param after navigation
  useEffect(() => {
    if (pathname === '/') {
      const params = new URLSearchParams(window.location.search);
      const scrollId = params.get('scrollTo');
      if (scrollId) {
        setTimeout(() => {
          const el = document.getElementById(`product-${scrollId}`);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.classList.add('transition-all', 'duration-300', 'shadow-[0_0_30px_rgba(139,195,74,0.5)]', 'scale-105');
            setTimeout(() => {
              el.classList.remove('shadow-[0_0_30px_rgba(139,195,74,0.5)]', 'scale-105');
            }, 1500);
          }
          // Clean URL
          window.history.replaceState({}, '', '/');
        }, 500);
      }
    }
  }, [pathname]);

  return (
    <>
      <header className="main-header">
        <div className="nav-content">
          <Link href="/" className="logo">
            <i className="fa-solid fa-beetle"></i>
            <span>SIWABEETLES</span>
          </Link>

          <div className="nav-actions">
            {/* Search */}
            <div ref={searchRef} className="relative">
              <button className="nav-btn" title="ค้นหาสินค้า" onClick={() => setSearchOpen(!searchOpen)}>
                <i className="fa-solid fa-magnifying-glass"></i>
              </button>

              {/* Dropdown */}
              {searchOpen && (
                <div className="absolute top-[calc(100%+10px)] right-0 w-[340px] max-sm:fixed max-sm:top-[60px] max-sm:left-[10px] max-sm:right-[10px] max-sm:w-auto animate-search-dropdown z-[100]">
                  {/* Input */}
                  <div className="flex items-center gap-[10px] bg-[#0a1a0f]/95 backdrop-blur-[20px] border border-light-moss/30 rounded-xl px-[14px] py-[10px] shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
                    <i className="fa-solid fa-magnifying-glass text-light-moss text-[0.9rem] shrink-0"></i>
                    <input ref={inputRef} type="text" value={query} onChange={e => setQuery(e.target.value)}
                      placeholder="ค้นหาสินค้า..."
                      className="flex-1 bg-transparent border-none outline-none text-white text-[0.9rem]"
                      onKeyDown={e => {
                        if (e.key === 'Escape') setSearchOpen(false);
                        if (e.key === 'Enter' && query.trim()) {
                          setSearchOpen(false);
                          
                          if (typeof window !== 'undefined') {
                            window.dispatchEvent(new Event('resetFilter'));
                          }
                          
                          const text = query.trim();
                          setQuery('');
                          router.push(`/?search=${encodeURIComponent(text)}`);
                        }
                      }} />
                    {query && (
                      <button onClick={() => setQuery('')}
                        className="bg-transparent border-none text-white/40 cursor-pointer text-[0.8rem]">
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    )}
                  </div>

                  {/* Results */}
                  {results.length > 0 && (
                    <div className="mt-[6px] bg-[#0a1a0f]/95 backdrop-blur-[20px] border border-light-moss/20 rounded-xl overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.4)]">
                      {results.map((p, i) => (
                        <button key={p.id} onClick={() => goToProduct(p.id)}
                          className={`flex items-center gap-[10px] w-full px-[14px] py-[10px] bg-transparent border-none cursor-pointer transition-colors duration-150 text-left text-white hover:bg-light-moss/10 ${i < results.length - 1 ? 'border-b border-white/5' : ''}`}
                        >
                          <Image src={p.image || '/images/placeholder.png'} alt={p.name}
                            width={36} height={36}
                            className="object-cover rounded-[6px] shrink-0 w-auto h-auto" />
                          <div className="flex-1 min-w-0">
                            <div className="text-[0.82rem] font-semibold truncate">{p.name}</div>
                            <div className="text-[0.7rem] opacity-45">{CATEGORY_LABELS[p.category] || p.category}</div>
                          </div>
                          <span className="text-dappled-gold font-bold text-[0.8rem] shrink-0">{p.price.toLocaleString()}฿</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* No results */}
                  {query.trim() && results.length === 0 && (
                    <div className="mt-[6px]">
                      <EmptyState
                        icon="🔍"
                        title="ไม่พบสินค้าที่ค้นหา"
                        description="ลองค้นหาด้วยคำอื่น"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Wishlist */}
            <Link href="/wishlist" className="nav-btn" title="รายการโปรด">
              <i className="fa-solid fa-heart"></i>
              {wishlist.length > 0 && <span className="badge">{wishlist.length}</span>}
            </Link>

            {/* Notifications */}
            {user && (
              <div ref={notifRef} className="relative">
                <button className="nav-btn relative" title="การแจ้งเตือน" onClick={toggleNotifications}>
                  <i className="fa-solid fa-bell"></i>
                  {unreadCount > 0 && (
                    <span className="badge bg-red-500 animate-bell-pulse">{unreadCount}</span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute top-[calc(100%+10px)] right-0 w-[360px] bg-[#0a1a0f]/97 flex-col backdrop-blur-[20px] border border-light-moss/25 rounded-[14px] shadow-[0_15px_40px_rgba(0,0,0,0.6)] z-[100] overflow-hidden max-sm:fixed max-sm:top-[60px] max-sm:left-[10px] max-sm:right-[10px] max-sm:w-auto animate-search-dropdown">
                    <div className="px-4 py-[14px] border-b border-light-moss/15 flex justify-between items-center">
                      <span className="font-bold text-[0.9rem]">🔔 การแจ้งเตือน</span>
                      <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                          <span className="bg-red-500/20 text-red-500 px-2 py-0.5 rounded-xl text-[0.7rem] font-semibold">
                            {unreadCount} ใหม่
                          </span>
                        )}
                        {unreadCount > 0 && (
                          <button
                            type="button"
                            onClick={handleMarkAllNotificationsRead}
                            className="bg-transparent border-none text-light-moss text-[0.72rem] font-semibold cursor-pointer hover:text-white"
                          >
                            อ่านทั้งหมด
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-[360px] overflow-y-auto">
                      {notifLoading ? (
                        <div className="p-8 text-center opacity-60">
                          <i className="fa-solid fa-circle-notch fa-spin text-2xl block mb-2"></i>
                          <p className="text-[0.8rem]">กำลังโหลด</p>
                        </div>
                      ) : notifError ? (
                        <div className="p-8 text-center text-red-300">
                          <i className="fa-solid fa-triangle-exclamation text-2xl block mb-2"></i>
                          <p className="text-[0.8rem]">{notifError}</p>
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="p-8 text-center opacity-40">
                          <i className="fa-regular fa-bell-slash text-2xl block mb-2"></i>
                          <p className="text-[0.8rem]">ยังไม่มีการแจ้งเตือน</p>
                        </div>
                      ) : (
                        notifications.slice(0, 20).map((notif) => {
                          const displayNotif = formatCustomerNotification(notif);
                          return (
                          <button
                            key={notif.id}
                            onClick={() => handleNotifClick(notif)}
                            className={`flex gap-[10px] w-full px-4 py-3 border-none border-b border-white/5 cursor-pointer text-left text-white transition-colors duration-150 ${notif.is_read ? 'bg-transparent hover:bg-transparent' : 'bg-light-moss/10 hover:bg-light-moss/15'}`}
                          >
                            <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${notif.is_read ? 'bg-transparent shadow-none' : 'bg-light-moss shadow-[0_0_8px_rgba(139,195,74,0.5)]'}`} />
                            <div className="flex-1 min-w-0">
                              <div className={`text-[0.82rem] mb-0.5 ${notif.is_read ? 'font-normal' : 'font-semibold'}`}>{displayNotif.title}</div>
                              <div className="text-[0.75rem] opacity-60 truncate">{displayNotif.message}</div>
                              <div className="text-[0.65rem] opacity-35 mt-1">
                                {new Date(notif.created_at).toLocaleString('th-TH', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' })}
                              </div>
                            </div>
                          </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Profile / Login */}
            <Link href={user ? '/profile' : '/auth/login'} prefetch={false} className="nav-btn" title={user ? 'โปรไฟล์' : 'เข้าสู่ระบบ'}>
              {user && profile?.avatar && profile.avatar.length > 20 && !avatarError ? (
                <Image
                  src={profile.avatar}
                  alt="Profile"
                  width={32}
                  height={32}
                  className="w-full h-full rounded-lg object-cover max-w-[32px] max-h-[32px]"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <i className="fa-solid fa-user"></i>
              )}
            </Link>

            {/* Cart */}
            <button className="nav-btn cart-btn" onClick={() => setIsCartOpen(true)} title="ตะกร้า">
              <i className="fa-solid fa-basket-shopping"></i>
              {cartCount > 0 && <span className="badge">{cartCount}</span>}
            </button>
          </div>
        </div>
      </header>

      <CartSidebar open={isCartOpen} onClose={() => setIsCartOpen(false)} />
    </>
  );
}
