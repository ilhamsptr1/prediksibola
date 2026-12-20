import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Home, List, Star, TrendingUp, Newspaper, Search, Sun, Moon, X } from 'lucide-react';
import NotificationBell from './NotificationBell';
import { usePredictions } from '../context/PredictionContext';
import { useFavorites } from '../context/FavoritesContext';
import { useTheme } from '../context/ThemeContext';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import './Navbar.css';

/* Custom geometric Prediksi Bola brand mark */
const BrandMark = () => (
  <svg width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="brand-mark-svg">
    <rect width="28" height="28" rx="7" fill="var(--fm-green)" />
    <path
      d="M7 8.5h8.2c2.7 0 4.6 1.6 4.6 4.1 0 2.5-1.9 4.1-4.6 4.1H11v3.8H7V8.5Z"
      fill="#03130A"
    />
    <path d="M11 11.4v2.4h3.6c.9 0 1.5-.45 1.5-1.2s-.6-1.2-1.5-1.2H11Z" fill="var(--fm-green)" />
    <circle cx="19.8" cy="19.3" r="2.2" fill="#03130A" />
  </svg>
);

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { allMatches } = usePredictions();
  const { count: favCount } = useFavorites();
  const { theme, toggleTheme } = useTheme();

  const urlQuery = searchParams.get('q') || '';
  const [searchText, setSearchText] = useState(urlQuery);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    setSearchText(urlQuery);
  }, [urlQuery]);

  const navItems = [
    { path: '/',            label: 'Jadwal',   icon: <Home size={19} /> },
    { path: '/standings',   label: 'Klasemen', icon: <List size={19} /> },
    { path: '/favorites',   label: 'Favorit',  icon: <Star size={19} />, badge: favCount || null },
    { path: '/news',        label: 'Berita',   icon: <Newspaper size={19} /> },
    { path: '/leaderboard', label: 'FIFA',     icon: <TrendingUp size={19} /> },
  ];

  const handleNavClick = async () => {
    setMobileSearchOpen(false);
    try {
      if (window.Capacitor?.isNativePlatform()) {
        await Haptics.impact({ style: ImpactStyle.Light });
      }
    } catch {
      // ignore
    }
  };

  const handleSearchChange = (value) => {
    setSearchText(value);
    if (location.pathname === '/') {
      if (value.trim()) {
        setSearchParams({ q: value }, { replace: true });
      } else {
        setSearchParams({}, { replace: true });
      }
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchText.trim();
    if (location.pathname !== '/') {
      navigate(q ? `/?q=${encodeURIComponent(q)}` : '/');
    }
    setMobileSearchOpen(false);
  };

  const clearSearch = () => {
    setSearchText('');
    if (location.pathname === '/') {
      setSearchParams({}, { replace: true });
    }
  };

  return (
    <>
      <header className="fm-header">
        <div className="fm-header-inner">
          <div className="fm-header-left">
            <Link to="/" className="fm-brand" onClick={handleNavClick}>
              <BrandMark />
              <span className="fm-brand-name">
                PREDIKSI BOLA<span className="fm-brand-dot">.</span>
              </span>
            </Link>

            <form className="fm-header-search" onSubmit={handleSearchSubmit} role="search">
              <Search size={15} className="fm-header-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="fm-header-search-input"
                placeholder="Cari tim..."
                value={searchText}
                onChange={(e) => handleSearchChange(e.target.value)}
                aria-label="Cari tim atau pertandingan"
              />
              {searchText && (
                <button
                  type="button"
                  className="fm-header-search-clear"
                  onClick={clearSearch}
                  aria-label="Hapus pencarian"
                >
                  <X size={13} />
                </button>
              )}
            </form>
          </div>

          <nav className="fm-desktop-nav" aria-label="Navigasi utama">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={handleNavClick}
                  className={`fm-desktop-link${isActive ? ' active' : ''}`}
                >
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span className="fm-desktop-badge">{item.badge > 9 ? '9+' : item.badge}</span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="fm-header-actions">
            <button
              type="button"
              className="fm-icon-btn fm-mobile-search-toggle"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Cari tim"
              aria-expanded={mobileSearchOpen}
            >
              {mobileSearchOpen ? <X size={18} /> : <Search size={18} />}
            </button>

            <button
              type="button"
              className="fm-icon-btn"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap'}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <NotificationBell matches={allMatches || []} />
          </div>
        </div>

        {mobileSearchOpen && (
          <div className="fm-mobile-search-drawer">
            <form className="fm-mobile-search-form" onSubmit={handleSearchSubmit}>
              <Search size={15} className="fm-header-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="fm-header-search-input"
                placeholder="Cari nama tim..."
                value={searchText}
                onChange={(e) => handleSearchChange(e.target.value)}
                autoFocus
                aria-label="Cari nama tim"
              />
              {searchText && (
                <button
                  type="button"
                  className="fm-header-search-clear"
                  onClick={clearSearch}
                  aria-label="Hapus pencarian"
                >
                  <X size={14} />
                </button>
              )}
            </form>
          </div>
        )}
      </header>

      <nav className="fm-mobile-bottom-nav" aria-label="Navigasi bawah">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={handleNavClick}
              className={`fm-bottom-tab${isActive ? ' active' : ''}`}
            >
              <span className="fm-bottom-tab-icon">
                {item.icon}
                {item.badge > 0 && (
                  <span className="fm-bottom-badge">{item.badge > 9 ? '9+' : item.badge}</span>
                )}
              </span>
              <span className="fm-bottom-tab-label">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );
};

export default Navbar;
