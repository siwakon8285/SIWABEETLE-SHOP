'use client';

import Link from 'next/link';
import { useCart } from '@/hooks/useCart';
import { useWishlist } from '@/hooks/useWishlist';
import { useAuth } from '@/hooks/useAuth';
import { useRouter, usePathname } from 'next/navigation';
import CartSidebar from './CartSidebar';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { fetchProducts } from '@/lib/api';
import type { Product } from '@/types';
import { CATEGORY_LABELS } from '@/types';

export default function Header() {
  const { cartCount } = useCart();
  const { wishlist } = useWishlist();
  const { user, profile } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [cartOpen, setCartOpen] = useState(false);

  // Search
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [results, setResults] = useState<Product[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const [avatarError, setAvatarError] = useState(false);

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
    
    // Always dispatch resetFilter event to ensure the target product is visible on homepage
    window.dispatchEvent(new Event('resetFilter'));

    setTimeout(() => {
      // If we're on the homepage, scroll to the product card
      if (pathname === '/') {
        const el = document.getElementById(`product-${id}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // Flash highlight
          el.style.transition = 'box-shadow 0.3s, transform 0.3s';
          el.style.boxShadow = '0 0 30px rgba(139,195,74,0.5)';
          el.style.transform = 'scale(1.03)';
          setTimeout(() => {
            el.style.boxShadow = '';
            el.style.transform = '';
          }, 1500);
          return;
        }
      }
      
      // If not on homepage or card not found yet, push route and scroll param
      router.push(`/?scrollTo=${id}`);
    }, 50); // wait for React to re-render the filtered list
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
            el.style.transition = 'box-shadow 0.3s, transform 0.3s';
            el.style.boxShadow = '0 0 30px rgba(139,195,74,0.5)';
            el.style.transform = 'scale(1.03)';
            setTimeout(() => {
              el.style.boxShadow = '';
              el.style.transform = '';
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
            <div ref={searchRef} style={{ position: 'relative' }}>
              <button className="nav-btn" title="ค้นหาสินค้า" onClick={() => setSearchOpen(!searchOpen)}>
                <i className="fa-solid fa-magnifying-glass"></i>
              </button>

              {/* Dropdown */}
              {searchOpen && (
                <div className="search-dropdown" style={{ animation: 'searchDropDown 0.2s ease-out', zIndex: 100 }}>
                  {/* Input */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px',
                    background: 'rgba(10,26,15,0.95)', backdropFilter: 'blur(20px)',
                    border: '1px solid rgba(139,195,74,0.3)', borderRadius: '12px', padding: '10px 14px',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
                    <i className="fa-solid fa-magnifying-glass" style={{ color: 'var(--light-moss)', fontSize: '0.9rem', flexShrink: 0 }}></i>
                    <input ref={inputRef} type="text" value={query} onChange={e => setQuery(e.target.value)}
                      placeholder="ค้นหาสินค้า..."
                      style={{ flex: 1, background: 'none', border: 'none', outline: 'none',
                        color: 'var(--white)', fontSize: '0.9rem', fontFamily: 'inherit' }}
                      onKeyDown={e => { if (e.key === 'Escape') setSearchOpen(false); }} />
                    {query && (
                      <button onClick={() => setQuery('')}
                        style={{ background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', cursor: 'pointer', fontSize: '0.8rem' }}>
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    )}
                  </div>

                  {/* Results */}
                  {results.length > 0 && (
                    <div style={{ marginTop: '6px', background: 'rgba(10,26,15,0.95)', backdropFilter: 'blur(20px)',
                      border: '1px solid rgba(139,195,74,0.2)', borderRadius: '12px', overflow: 'hidden',
                      boxShadow: '0 10px 30px rgba(0,0,0,0.4)' }}>
                      {results.map((p, i) => (
                        <button key={p.id} onClick={() => goToProduct(p.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: '10px', width: '100%', padding: '10px 14px',
                            background: 'transparent', border: 'none',
                            borderBottom: i < results.length - 1 ? '1px solid rgba(255,255,255,0.04)' : 'none',
                            cursor: 'pointer', transition: 'background 0.15s', textAlign: 'left',
                            color: 'var(--white)', fontFamily: 'inherit' }}
                          onMouseEnter={e => (e.currentTarget.style.background = 'rgba(139,195,74,0.1)')}
                          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}>
                          <Image src={p.image || '/images/placeholder.png'} alt={p.name}
                            width={36} height={36}
                            style={{ objectFit: 'cover', borderRadius: '6px', flexShrink: 0, width: 'auto', height: 'auto' }} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</div>
                            <div style={{ fontSize: '0.7rem', opacity: 0.45 }}>{CATEGORY_LABELS[p.category] || p.category}</div>
                          </div>
                          <span style={{ color: 'var(--dappled-gold)', fontWeight: 700, fontSize: '0.8rem', flexShrink: 0 }}>{p.price.toLocaleString()}฿</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* No results */}
                  {query.trim() && results.length === 0 && (
                    <div style={{ marginTop: '6px', background: 'rgba(10,26,15,0.95)', backdropFilter: 'blur(20px)',
                      border: '1px solid rgba(139,195,74,0.2)', borderRadius: '12px', padding: '20px',
                      textAlign: 'center', boxShadow: '0 10px 30px rgba(0,0,0,0.4)' }}>
                      <p style={{ opacity: 0.4, fontSize: '0.85rem' }}>ไม่พบสินค้า "{query}"</p>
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

            {/* Profile / Login */}
            <Link href={user ? '/profile' : '/auth/login'} prefetch={false} className="nav-btn" title={user ? 'โปรไฟล์' : 'เข้าสู่ระบบ'}>
              {user && profile?.avatar && profile.avatar.length > 20 && !avatarError ? (
                <Image
                  src={profile.avatar}
                  alt="Profile"
                  width={32}
                  height={32}
                  style={{ width: '100%', height: '100%', borderRadius: '8px', objectFit: 'cover', maxWidth: '32px', maxHeight: '32px' }}
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <i className="fa-solid fa-user"></i>
              )}
            </Link>

            {/* Cart */}
            <button className="nav-btn cart-btn" onClick={() => setCartOpen(true)} title="ตะกร้า">
              <i className="fa-solid fa-basket-shopping"></i>
              {cartCount > 0 && <span className="badge">{cartCount}</span>}
            </button>
          </div>
        </div>
      </header>

      <CartSidebar open={cartOpen} onClose={() => setCartOpen(false)} />

      <style>{`
        .search-dropdown {
          position: absolute;
          top: calc(100% + 10px);
          right: 0;
          width: 340px;
        }
        @media (max-width: 640px) {
          .search-dropdown {
            position: fixed;
            top: 60px;
            left: 10px;
            right: 10px;
            width: auto;
          }
        }
        @keyframes searchDropDown {
          from { opacity: 0; transform: translateY(-8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
}
